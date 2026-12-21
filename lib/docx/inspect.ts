import crypto from "node:crypto";
import JSZip from "jszip";
import { DOMParser, type Element } from "@xmldom/xmldom";
import type {
  DocxParagraphPreview,
  DocxStructurePreview,
  DocxTablePreview,
} from "@/lib/docx/types";
export { suggestInitialFieldMapping } from "./auto-map.ts";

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
      sampleRows: gridRows.slice(1, 20),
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
