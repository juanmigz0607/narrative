import crypto from "node:crypto";
import JSZip from "jszip";
import { DOMParser, type Element } from "@xmldom/xmldom";
import type {
  DocxFieldMapping,
  DocxParagraphPreview,
  DocxStructurePreview,
  DocxTablePreview,
} from "@/lib/docx/types";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

export const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const MAX_DOCX_SIZE_BYTES = 25 * 1024 * 1024; // 25 MiB

export function isZipMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function getDirectChildrenByLocalName(
  parent: Element,
  localName: string
): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const node = parent.childNodes[i];
    if (node.nodeType === 1) {
      const el = node as Element;
      const name = el.localName || el.nodeName.replace(/^.*:/, "");
      if (name === localName) {
        result.push(el);
      }
    }
  }
  return result;
}

export function extractElementText(el: Element): string {
  const texts = el.getElementsByTagNameNS(WORD_NS, "t");
  const parts: string[] = [];
  for (let i = 0; i < texts.length; i += 1) {
    parts.push(texts[i].textContent ?? "");
  }
  return parts.join("").replace(/\s+/g, " ").trim();
}

export async function inspectDocxBuffer(bytes: Uint8Array): Promise<{
  sha256: string;
  structure: DocxStructurePreview;
}> {
  if (!isZipMagicBytes(bytes)) {
    throw new Error("Uploaded file is not a valid DOCX (ZIP) archive.");
  }

  const zip = await JSZip.loadAsync(bytes);
  const documentEntry = zip.file("word/document.xml");
  const contentTypesEntry = zip.file("[Content_Types].xml");

  if (!documentEntry || !contentTypesEntry) {
    throw new Error(
      "Uploaded file is missing required Word OOXML entries (word/document.xml or [Content_Types].xml)."
    );
  }

  const documentXml = await documentEntry.async("string");
  const doc = new DOMParser().parseFromString(documentXml, "application/xml");
  const body = doc.getElementsByTagNameNS(WORD_NS, "body")[0];

  if (!body) {
    throw new Error("Could not locate <w:body> inside word/document.xml.");
  }

  const warnings: string[] = [];
  if (
    doc.getElementsByTagNameNS(WORD_NS, "txbxContent").length > 0 ||
    documentXml.includes("v:textbox")
  ) {
    warnings.push(
      "Document contains floating text boxes (txbxContent/VML). Text inside floating boxes may require manual review after export."
    );
  }

  const paragraphs: DocxParagraphPreview[] = [];
  const tables: DocxTablePreview[] = [];
  let hasPageBreak = false;

  const bodyParagraphs = getDirectChildrenByLocalName(body, "p");
  bodyParagraphs.forEach((p, index) => {
    const text = extractElementText(p);
    const pStyle = p.getElementsByTagNameNS(WORD_NS, "pStyle")[0];
    const styleId = pStyle?.getAttribute("w:val") ?? null;
    const hasDrawing =
      p.getElementsByTagNameNS(WORD_NS, "drawing").length > 0 ||
      p.getElementsByTagNameNS(WORD_NS, "pict").length > 0;
    const brs = p.getElementsByTagNameNS(WORD_NS, "br");
    for (let i = 0; i < brs.length; i += 1) {
      if (brs[i].getAttribute("w:type") === "page") {
        hasPageBreak = true;
      }
    }
    paragraphs.push({
      index,
      text: text.slice(0, 220),
      styleId,
      hasDrawing,
    });
  });

  const bodyTables = getDirectChildrenByLocalName(body, "tbl");
  bodyTables.forEach((tbl, index) => {
    const rows = getDirectChildrenByLocalName(tbl, "tr");
    const gridRows: string[][] = rows.map((tr) =>
      getDirectChildrenByLocalName(tr, "tc").map((tc) =>
        extractElementText(tc).slice(0, 120)
      )
    );
    const colCount = gridRows.reduce((max, r) => Math.max(max, r.length), 0);
    tables.push({
      index,
      rowCount: gridRows.length,
      colCount,
      headerRow: gridRows[0] ?? [],
      sampleRows: gridRows.slice(1, 5),
    });
  });

  const fileNames = Object.keys(zip.files);
  const headerFiles = fileNames
    .filter((f) => /^word\/header\d*\.xml$/i.test(f))
    .sort();
  const footerFiles = fileNames
    .filter((f) => /^word\/footer\d*\.xml$/i.test(f))
    .sort();
  const mediaFiles = fileNames
    .filter((f) => /^word\/media\/.+$/i.test(f))
    .sort();

  return {
    sha256: sha256Hex(bytes),
    structure: {
      paragraphs,
      tables,
      headerFiles,
      footerFiles,
      mediaFiles,
      hasPageBreak,
      warnings,
    },
  };
}

function findCellByLabel(
  tables: DocxTablePreview[],
  pattern: RegExp
): { tableIndex: number; rowIndex: number; colIndex: number; prefixLabel?: string } | null {
  for (const tbl of tables) {
    const allRows = [tbl.headerRow, ...tbl.sampleRows];
    for (let r = 0; r < allRows.length; r += 1) {
      const row = allRows[r];
      for (let c = 0; c < row.length; c += 1) {
        const cellText = row[c] ?? "";
        if (pattern.test(cellText)) {
          // If the next cell in the same row exists and looks like a value cell, map to next cell
          if (c + 1 < row.length && cellText.trim().endsWith(":")) {
            return { tableIndex: tbl.index, rowIndex: r, colIndex: c + 1 };
          }
          const colonIdx = cellText.indexOf(":");
          if (colonIdx > 0) {
            return {
              tableIndex: tbl.index,
              rowIndex: r,
              colIndex: c,
              prefixLabel: cellText.slice(0, colonIdx + 1) + " ",
            };
          }
          if (c + 1 < row.length) {
            return { tableIndex: tbl.index, rowIndex: r, colIndex: c + 1 };
          }
        }
      }
    }
  }
  return null;
}

function findParagraphByLabel(
  paragraphs: DocxParagraphPreview[],
  pattern: RegExp
): { paragraphIndex: number; prefixLabel?: string } | null {
  for (const p of paragraphs) {
    if (pattern.test(p.text)) {
      const colonIdx = p.text.indexOf(":");
      if (colonIdx > 0) {
        return {
          paragraphIndex: p.index,
          prefixLabel: p.text.slice(0, colonIdx + 1) + " ",
        };
      }
      return { paragraphIndex: p.index };
    }
  }
  return null;
}

/**
 * Produces a best-effort initial field mapping suggestion from extracted DOCX structure.
 * Users can inspect and refine every mapped target before saving.
 */
export function suggestInitialFieldMapping(
  structure: DocxStructurePreview
): DocxFieldMapping {
  const mapping: DocxFieldMapping = {};

  const mapSimpleField = (
    key:
      | "student_name"
      | "course_section"
      | "company_name"
      | "company_address"
      | "report_date"
      | "company_supervisor",
    pattern: RegExp
  ) => {
    const cell = findCellByLabel(structure.tables, pattern);
    if (cell) {
      mapping[key] = { kind: "table_cell", ...cell };
      return;
    }
    const para = findParagraphByLabel(structure.paragraphs, pattern);
    if (para) {
      mapping[key] = { kind: "paragraph", ...para };
    }
  };

  mapSimpleField("student_name", /\b(student\s*name|trainee\s*name|name\s*of\s*student)\b/i);
  mapSimpleField("course_section", /\b(course|program|section|year\s*(&|and)\s*section)\b/i);
  mapSimpleField("company_name", /\b(company\s*name|host\s*training|organization|agency)\b/i);
  mapSimpleField("company_address", /\b(company\s*address|office\s*address|address)\b/i);
  mapSimpleField("report_date", /\b(report\s*date|date)\b/i);
  mapSimpleField("company_supervisor", /\b(supervisor|mentor|immediate\s*head)\b/i);

  // Detect Daily Log table by header keywords
  for (const tbl of structure.tables) {
    const headers = tbl.headerRow.map((h) => h.toLowerCase());
    const actCol = headers.findIndex((h) =>
      /(activit|task|work\s*done|description)/i.test(h)
    );
    if (actCol >= 0) {
      const timeCol = headers.findIndex((h) => /(time|hour|duration)/i.test(h));
      const toolsCol = headers.findIndex((h) =>
        /(tool|software|equipment)/i.test(h)
      );
      const narrativeCol = headers.findIndex(
        (h, idx) =>
          idx !== actCol &&
          /(narrative|description|details|remarks|output)/i.test(h)
      );
      mapping.daily_log_table = {
        tableIndex: tbl.index,
        startRowIndex: 1,
        activityCol: actCol,
        timeCol: timeCol >= 0 ? timeCol : null,
        toolsCol: toolsCol >= 0 ? toolsCol : null,
        narrativeCol: narrativeCol >= 0 ? narrativeCol : null,
      };
      break;
    }
  }

  // Detect Daily Insights / Learning paragraph
  const insightsIdx = structure.paragraphs.findIndex((p) =>
    /(insight|learning|reflection|key\s*takeaway)/i.test(p.text)
  );
  if (insightsIdx >= 0) {
    const nextIdx =
      insightsIdx + 1 < structure.paragraphs.length
        ? insightsIdx + 1
        : insightsIdx;
    mapping.daily_insights = { kind: "paragraph", paragraphIndex: nextIdx };
  }

  // Detect Photo Documentation area
  const photoHeadingIdx = structure.paragraphs.findIndex((p) =>
    /(photo\s*documentation|picture|activity\s*photo|attachment)/i.test(p.text)
  );
  if (photoHeadingIdx >= 0) {
    mapping.photo_area = {
      kind: "paragraph_anchor",
      paragraphIndex: photoHeadingIdx,
      captionMode: "below_photo",
      maxWidthInches: 2.8,
      maxHeightInches: 2.0,
    };
  }

  return mapping;
}
