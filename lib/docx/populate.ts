import JSZip from "jszip";
import {
  DOMParser,
  XMLSerializer,
  type Document,
  type Element,
} from "@xmldom/xmldom";
import type {
  DocxFieldMapping,
  DocxPhotoInput,
  DocxPopulateData,
  DocxPopulateResult,
  FieldTarget,
} from "@/lib/docx/types";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const R_ATTR_NS =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const WP_NS =
  "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
const A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const PIC_NS = "http://schemas.openxmlformats.org/drawingml/2006/picture";
const CT_NS = "http://schemas.openxmlformats.org/package/2006/content-types";
const IMAGE_REL_TYPE =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";

const EMU_PER_INCH = 914400;

function getDirectChildren(parent: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const node = parent.childNodes[i];
    if (node.nodeType === 1) {
      const el = node as Element;
      const name = el.localName || el.nodeName.replace(/^.*:/, "");
      if (name === localName) out.push(el);
    }
  }
  return out;
}

function getParagraphText(p: Element): string {
  const ts = p.getElementsByTagNameNS(WORD_NS, "t");
  let acc = "";
  for (let i = 0; i < ts.length; i += 1) {
    acc += ts[i].textContent ?? "";
  }
  return acc;
}

/**
 * Replaces text inside a <w:p> while preserving <w:pPr> (alignment, spacing)
 * and the first <w:r>'s <w:rPr> (font, size, bold, color).
 */
function setParagraphTextPreservingStyle(
  doc: Document,
  paragraph: Element,
  newText: string,
  prefixLabel?: string
) {
  const existingRuns = getDirectChildren(paragraph, "r");
  let templateRPr: Element | null = null;
  let labelRPr: Element | null = null;

  if (existingRuns.length > 0) {
    const firstRPr = getDirectChildren(existingRuns[0], "rPr")[0];
    if (firstRPr) {
      labelRPr = firstRPr.cloneNode(true) as Element;
      templateRPr = firstRPr.cloneNode(true) as Element;
    }
    if (existingRuns.length > 1) {
      const secondRPr = getDirectChildren(existingRuns[1], "rPr")[0];
      if (secondRPr) {
        templateRPr = secondRPr.cloneNode(true) as Element;
      }
    }
  }

  // Remove existing runs / hyperlinks / bookmarks? Keep <w:pPr> intact, remove only <w:r> and <w:hyperlink>
  for (let i = paragraph.childNodes.length - 1; i >= 0; i -= 1) {
    const child = paragraph.childNodes[i];
    if (child.nodeType === 1) {
      const el = child as Element;
      const name = el.localName || el.nodeName.replace(/^.*:/, "");
      if (name === "r" || name === "hyperlink") {
        paragraph.removeChild(child);
      }
    }
  }

  if (prefixLabel) {
    const labelRun = doc.createElementNS(WORD_NS, "w:r");
    if (labelRPr) labelRun.appendChild(labelRPr);
    const labelT = doc.createElementNS(WORD_NS, "w:t");
    labelT.setAttribute("xml:space", "preserve");
    labelT.appendChild(doc.createTextNode(prefixLabel));
    labelRun.appendChild(labelT);
    paragraph.appendChild(labelRun);
  }

  const lines = newText.split(/\r?\n/);
  const valueRun = doc.createElementNS(WORD_NS, "w:r");
  if (templateRPr) valueRun.appendChild(templateRPr);

  lines.forEach((line, idx) => {
    if (idx > 0) {
      valueRun.appendChild(doc.createElementNS(WORD_NS, "w:br"));
    }
    const t = doc.createElementNS(WORD_NS, "w:t");
    t.setAttribute("xml:space", "preserve");
    t.appendChild(doc.createTextNode(line));
    valueRun.appendChild(t);
  });

  paragraph.appendChild(valueRun);
}

function setCellTextPreservingStyle(
  doc: Document,
  cell: Element,
  newText: string,
  prefixLabel?: string
) {
  const paragraphs = getDirectChildren(cell, "p");
  if (paragraphs.length === 0) {
    const p = doc.createElementNS(WORD_NS, "w:p");
    cell.appendChild(p);
    setParagraphTextPreservingStyle(doc, p, newText, prefixLabel);
    return;
  }

  setParagraphTextPreservingStyle(doc, paragraphs[0], newText, prefixLabel);
  // Remove extra sample paragraphs inside the same cell so old sample content doesn't linger
  for (let i = paragraphs.length - 1; i >= 1; i -= 1) {
    cell.removeChild(paragraphs[i]);
  }
}

function applyFieldTarget(
  doc: Document,
  body: Element,
  fieldName: string,
  target: FieldTarget | null | undefined,
  value: string,
  appliedFields: string[],
  warnings: string[]
) {
  if (!target) return;

  if (target.kind === "paragraph") {
    const paragraphs = getDirectChildren(body, "p");
    const p = paragraphs[target.paragraphIndex];
    if (!p) {
      warnings.push(
        `Field "${fieldName}" mapped to paragraph #${target.paragraphIndex}, which was not found in the document.`
      );
      return;
    }
    setParagraphTextPreservingStyle(doc, p, value, target.prefixLabel);
    appliedFields.push(fieldName);
    return;
  }

  if (target.kind === "table_cell") {
    const tables = getDirectChildren(body, "tbl");
    const tbl = tables[target.tableIndex];
    if (!tbl) {
      warnings.push(
        `Field "${fieldName}" mapped to table #${target.tableIndex}, which was not found.`
      );
      return;
    }
    const rows = getDirectChildren(tbl, "tr");
    const row = rows[target.rowIndex];
    if (!row) {
      warnings.push(
        `Field "${fieldName}" mapped to table #${target.tableIndex} row #${target.rowIndex}, which was not found.`
      );
      return;
    }
    const cells = getDirectChildren(row, "tc");
    const cell = cells[target.colIndex];
    if (!cell) {
      warnings.push(
        `Field "${fieldName}" mapped to table #${target.tableIndex} cell (${target.rowIndex}, ${target.colIndex}), which was not found.`
      );
      return;
    }
    setCellTextPreservingStyle(doc, cell, value, target.prefixLabel);
    appliedFields.push(fieldName);
    return;
  }

  if (target.kind === "search_replace") {
    const needle = target.searchText.trim();
    if (!needle) return;
    const allParagraphs = doc.getElementsByTagNameNS(WORD_NS, "p");
    let replaced = false;
    for (let i = 0; i < allParagraphs.length; i += 1) {
      const p = allParagraphs[i];
      const text = getParagraphText(p);
      if (text.includes(needle)) {
        setParagraphTextPreservingStyle(doc, p, text.replace(needle, value));
        replaced = true;
      }
    }
    if (replaced) {
      appliedFields.push(fieldName);
    } else {
      warnings.push(
        `Field "${fieldName}" search text "${needle.slice(0, 40)}" was not found in the document.`
      );
    }
  }
}

/**
 * Reads pixel dimensions from PNG, JPEG, or WebP headers to preserve image aspect ratio.
 */
function readImageDimensions(
  bytes: Uint8Array,
  mimeType: DocxPhotoInput["mimeType"]
): { width: number; height: number } {
  const fallback = { width: 1200, height: 900 };

  if (mimeType === "image/png" && bytes.length >= 24) {
    const width =
      (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
    const height =
      (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
    if (width > 0 && height > 0) return { width, height };
  }

  if (mimeType === "image/jpeg" && bytes.length > 4) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      const len = (bytes[offset + 2] << 8) | bytes[offset + 3];
      if (
        marker === 0xc0 ||
        marker === 0xc1 ||
        marker === 0xc2
      ) {
        const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
        const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
        if (width > 0 && height > 0) return { width, height };
      }
      if (len < 2) break;
      offset += 2 + len;
    }
  }

  return fallback;
}

function fitToBoxEmu(
  pxW: number,
  pxH: number,
  maxWidthInches: number,
  maxHeightInches: number
): { cx: number; cy: number } {
  const ratio = pxW > 0 && pxH > 0 ? pxW / pxH : 4 / 3;
  let wIn = maxWidthInches;
  let hIn = wIn / ratio;
  if (hIn > maxHeightInches) {
    hIn = maxHeightInches;
    wIn = hIn * ratio;
  }
  return {
    cx: Math.round(wIn * EMU_PER_INCH),
    cy: Math.round(hIn * EMU_PER_INCH),
  };
}

function buildDrawingParagraph(
  doc: Document,
  relId: string,
  docPrId: number,
  name: string,
  cx: number,
  cy: number
): Element {
  const p = doc.createElementNS(WORD_NS, "w:p");
  const pPr = doc.createElementNS(WORD_NS, "w:pPr");
  const jc = doc.createElementNS(WORD_NS, "w:jc");
  jc.setAttribute("w:val", "center");
  pPr.appendChild(jc);
  p.appendChild(pPr);

  const r = doc.createElementNS(WORD_NS, "w:r");
  const drawing = doc.createElementNS(WORD_NS, "w:drawing");

  const inline = doc.createElementNS(WP_NS, "wp:inline");
  inline.setAttribute("distT", "0");
  inline.setAttribute("distB", "0");
  inline.setAttribute("distL", "0");
  inline.setAttribute("distR", "0");

  const extent = doc.createElementNS(WP_NS, "wp:extent");
  extent.setAttribute("cx", String(cx));
  extent.setAttribute("cy", String(cy));
  inline.appendChild(extent);

  const docPr = doc.createElementNS(WP_NS, "wp:docPr");
  docPr.setAttribute("id", String(docPrId));
  docPr.setAttribute("name", name);
  inline.appendChild(docPr);

  const cNvGraphicFramePr = doc.createElementNS(
    WP_NS,
    "wp:cNvGraphicFramePr"
  );
  const locks = doc.createElementNS(A_NS, "a:graphicFrameLocks");
  locks.setAttribute("noChangeAspect", "1");
  cNvGraphicFramePr.appendChild(locks);
  inline.appendChild(cNvGraphicFramePr);

  const graphic = doc.createElementNS(A_NS, "a:graphic");
  const graphicData = doc.createElementNS(A_NS, "a:graphicData");
  graphicData.setAttribute(
    "uri",
    "http://schemas.openxmlformats.org/drawingml/2006/picture"
  );

  const pic = doc.createElementNS(PIC_NS, "pic:pic");
  const nvPicPr = doc.createElementNS(PIC_NS, "pic:nvPicPr");
  const cNvPr = doc.createElementNS(PIC_NS, "pic:cNvPr");
  cNvPr.setAttribute("id", String(docPrId));
  cNvPr.setAttribute("name", name);
  nvPicPr.appendChild(cNvPr);
  nvPicPr.appendChild(doc.createElementNS(PIC_NS, "pic:cNvPicPr"));
  pic.appendChild(nvPicPr);

  const blipFill = doc.createElementNS(PIC_NS, "pic:blipFill");
  const blip = doc.createElementNS(A_NS, "a:blip");
  blip.setAttributeNS(R_ATTR_NS, "r:embed", relId);
  blipFill.appendChild(blip);
  const stretch = doc.createElementNS(A_NS, "a:stretch");
  stretch.appendChild(doc.createElementNS(A_NS, "a:fillRect"));
  blipFill.appendChild(stretch);
  pic.appendChild(blipFill);

  const spPr = doc.createElementNS(PIC_NS, "pic:spPr");
  const xfrm = doc.createElementNS(A_NS, "a:xfrm");
  const off = doc.createElementNS(A_NS, "a:off");
  off.setAttribute("x", "0");
  off.setAttribute("y", "0");
  const ext = doc.createElementNS(A_NS, "a:ext");
  ext.setAttribute("cx", String(cx));
  ext.setAttribute("cy", String(cy));
  xfrm.appendChild(off);
  xfrm.appendChild(ext);
  spPr.appendChild(xfrm);
  const prstGeom = doc.createElementNS(A_NS, "a:prstGeom");
  prstGeom.setAttribute("prst", "rect");
  prstGeom.appendChild(doc.createElementNS(A_NS, "a:avLst"));
  spPr.appendChild(prstGeom);
  pic.appendChild(spPr);

  graphicData.appendChild(pic);
  graphic.appendChild(graphicData);
  inline.appendChild(graphic);
  drawing.appendChild(inline);
  r.appendChild(drawing);
  p.appendChild(r);

  return p;
}

function buildCaptionParagraph(doc: Document, caption: string): Element {
  const p = doc.createElementNS(WORD_NS, "w:p");
  const pPr = doc.createElementNS(WORD_NS, "w:pPr");
  const jc = doc.createElementNS(WORD_NS, "w:jc");
  jc.setAttribute("w:val", "center");
  pPr.appendChild(jc);
  const spacing = doc.createElementNS(WORD_NS, "w:spacing");
  spacing.setAttribute("w:before", "40");
  spacing.setAttribute("w:after", "60");
  pPr.appendChild(spacing);
  p.appendChild(pPr);

  const r = doc.createElementNS(WORD_NS, "w:r");
  const rPr = doc.createElementNS(WORD_NS, "w:rPr");
  rPr.appendChild(doc.createElementNS(WORD_NS, "w:i"));
  const color = doc.createElementNS(WORD_NS, "w:color");
  color.setAttribute("w:val", "475569");
  rPr.appendChild(color);
  const sz = doc.createElementNS(WORD_NS, "w:sz");
  sz.setAttribute("w:val", "18"); // 9pt
  rPr.appendChild(sz);
  r.appendChild(rPr);

  const t = doc.createElementNS(WORD_NS, "w:t");
  t.setAttribute("xml:space", "preserve");
  t.appendChild(doc.createTextNode(caption));
  r.appendChild(t);
  p.appendChild(r);
  return p;
}

function ensureContentTypeExtension(
  ctDoc: Document,
  extension: string,
  contentType: string
) {
  const typesRoot = ctDoc.documentElement;
  if (!typesRoot) return;
  const defaults = ctDoc.getElementsByTagNameNS(CT_NS, "Default");
  for (let i = 0; i < defaults.length; i += 1) {
    if (
      defaults[i].getAttribute("Extension")?.toLowerCase() ===
      extension.toLowerCase()
    ) {
      return;
    }
  }
  const el = ctDoc.createElementNS(CT_NS, "Default");
  el.setAttribute("Extension", extension);
  el.setAttribute("ContentType", contentType);
  typesRoot.appendChild(el);
}

function nextRelationshipId(relsDoc: Document): number {
  const rels = relsDoc.getElementsByTagNameNS(REL_NS, "Relationship");
  let maxNum = 100;
  for (let i = 0; i < rels.length; i += 1) {
    const id = rels[i].getAttribute("Id") ?? "";
    const match = /^rId(\d+)$/i.exec(id);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return maxNum + 1;
}

function nextDocPrId(doc: Document): number {
  const nodes = doc.getElementsByTagNameNS(WP_NS, "docPr");
  let maxId = 1000;
  for (let i = 0; i < nodes.length; i += 1) {
    const n = Number(nodes[i].getAttribute("id") ?? "0");
    if (Number.isFinite(n)) maxId = Math.max(maxId, n);
  }
  return maxId + 1;
}

/**
 * Creates a working copy of the uploaded DOCX template in memory and surgically
 * populates only the mapped fields, daily log table, and photo documentation region.
 * The input templateBuffer is never modified.
 */
export async function populateOriginalDocx(
  templateBuffer: Uint8Array,
  mapping: DocxFieldMapping,
  data: DocxPopulateData
): Promise<DocxPopulateResult> {
  const zip = await JSZip.loadAsync(templateBuffer);
  const documentEntry = zip.file("word/document.xml");
  const contentTypesEntry = zip.file("[Content_Types].xml");

  if (!documentEntry || !contentTypesEntry) {
    throw new Error("Template is not a valid OOXML DOCX package.");
  }

  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  const doc = parser.parseFromString(
    await documentEntry.async("string"),
    "application/xml"
  );
  const body = doc.getElementsByTagNameNS(WORD_NS, "body")[0];
  if (!body) {
    throw new Error("Template word/document.xml is missing <w:body>.");
  }

  const appliedFields: string[] = [];
  const warnings: string[] = [];

  // 1. Metadata & Insights Fields
  applyFieldTarget(doc, body, "student_name", mapping.student_name, data.studentName, appliedFields, warnings);
  applyFieldTarget(doc, body, "student_number", mapping.student_number, data.studentNumber ?? "", appliedFields, warnings);
  applyFieldTarget(doc, body, "school", mapping.school, data.school ?? "", appliedFields, warnings);
  applyFieldTarget(doc, body, "course_section", mapping.course_section, data.courseSection, appliedFields, warnings);
  applyFieldTarget(doc, body, "year_level", mapping.year_level, data.yearLevel ?? "", appliedFields, warnings);
  applyFieldTarget(doc, body, "section", mapping.section, data.section ?? "", appliedFields, warnings);
  applyFieldTarget(doc, body, "company_name", mapping.company_name, data.companyName, appliedFields, warnings);
  applyFieldTarget(doc, body, "company_address", mapping.company_address, data.companyAddress, appliedFields, warnings);
  applyFieldTarget(doc, body, "department", mapping.department, data.department ?? "", appliedFields, warnings);
  applyFieldTarget(doc, body, "report_date", mapping.report_date, data.reportDate, appliedFields, warnings);
  applyFieldTarget(doc, body, "company_supervisor", mapping.company_supervisor, data.companySupervisor, appliedFields, warnings);
  applyFieldTarget(doc, body, "daily_insights", mapping.daily_insights, data.dailyInsights, appliedFields, warnings);

  // Keep Daily Insights paragraph intact (never cut mid-paragraph across pages)
  // and glue its preceding heading to it so both move cleanly to a new page if needed.
  if (mapping.daily_insights?.kind === "paragraph") {
    const bodyPs = getDirectChildren(body, "p");
    const insightsP = bodyPs[mapping.daily_insights.paragraphIndex];
    if (insightsP) {
      let insightsPPr = getDirectChildren(insightsP, "pPr")[0];
      if (!insightsPPr) {
        insightsPPr = doc.createElementNS(WORD_NS, "w:pPr");
        insightsP.insertBefore(insightsPPr, insightsP.firstChild);
      }
      if (getDirectChildren(insightsPPr, "keepLines").length === 0) {
        insightsPPr.appendChild(doc.createElementNS(WORD_NS, "w:keepLines"));
      }
      const prevHeadingP =
        mapping.daily_insights.paragraphIndex > 0
          ? bodyPs[mapping.daily_insights.paragraphIndex - 1]
          : null;
      if (prevHeadingP && getParagraphText(prevHeadingP).trim().length > 0) {
        let headPPr = getDirectChildren(prevHeadingP, "pPr")[0];
        if (!headPPr) {
          headPPr = doc.createElementNS(WORD_NS, "w:pPr");
          prevHeadingP.insertBefore(headPPr, prevHeadingP.firstChild);
        }
        if (getDirectChildren(headPPr, "keepNext").length === 0) {
          headPPr.appendChild(doc.createElementNS(WORD_NS, "w:keepNext"));
        }
      }
    }
  }

  // 2. Daily Log Table Population (preserves existing table borders, widths, and cell styles)
  if (mapping.daily_log_table && data.dailyLogEntries.length > 0) {
    const cfg = mapping.daily_log_table;
    const tables = getDirectChildren(body, "tbl");
    const tbl = tables[cfg.tableIndex];
    if (!tbl) {
      warnings.push(
        `Daily log table #${cfg.tableIndex} was not found in the template.`
      );
    } else {
      const existingRows = getDirectChildren(tbl, "tr");
      const prototypeRow = existingRows[cfg.startRowIndex];
      if (!prototypeRow) {
        warnings.push(
          `Daily log table #${cfg.tableIndex} start row #${cfg.startRowIndex} was not found.`
        );
      } else {
        data.dailyLogEntries.forEach((entry, idx) => {
          const targetRowIndex = cfg.startRowIndex + idx;
          let row = getDirectChildren(tbl, "tr")[targetRowIndex];
          if (!row) {
            row = prototypeRow.cloneNode(true) as Element;
            tbl.appendChild(row);
          }
          // Prevent daily log rows from splitting mid-sentence across pages
          let rowTrPr = getDirectChildren(row, "trPr")[0];
          if (!rowTrPr) {
            rowTrPr = doc.createElementNS(WORD_NS, "w:trPr");
            row.insertBefore(rowTrPr, row.firstChild);
          }
          if (getDirectChildren(rowTrPr, "cantSplit").length === 0) {
            rowTrPr.appendChild(doc.createElementNS(WORD_NS, "w:cantSplit"));
          }
          const cells = getDirectChildren(row, "tc");

          if (cells[cfg.activityCol]) {
            setCellTextPreservingStyle(doc, cells[cfg.activityCol], entry.activities);
          }
          if (
            cfg.timeCol !== null &&
            cfg.timeCol !== undefined &&
            cells[cfg.timeCol]
          ) {
            setCellTextPreservingStyle(doc, cells[cfg.timeCol], entry.time ?? "");
          }
          if (
            cfg.toolsCol !== null &&
            cfg.toolsCol !== undefined &&
            cells[cfg.toolsCol]
          ) {
            setCellTextPreservingStyle(doc, cells[cfg.toolsCol], entry.tools ?? "");
          }
          if (
            cfg.narrativeCol !== null &&
            cfg.narrativeCol !== undefined &&
            cells[cfg.narrativeCol]
          ) {
            setCellTextPreservingStyle(doc, cells[cfg.narrativeCol], entry.narrative ?? "");
          }
        });
        appliedFields.push("daily_log_table");
      }
    }
  }

  // 3. Photo Documentation Insertion (embeds images into word/media + relationships)
  if (mapping.photo_area && data.photos.length > 0) {
    const ctDoc = parser.parseFromString(
      await contentTypesEntry.async("string"),
      "application/xml"
    );
    const relsPath = "word/_rels/document.xml.rels";
    const relsEntry = zip.file(relsPath);
    const relsXml = relsEntry
      ? await relsEntry.async("string")
      : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"></Relationships>`;
    const relsDoc = parser.parseFromString(relsXml, "application/xml");

    let relCounter = nextRelationshipId(relsDoc);
    let docPrCounter = nextDocPrId(doc);

    // Choose balanced photo box dimensions so all photos fit cleanly on 1 page
    const isParagraphGrid = mapping.photo_area.kind === "paragraph_anchor";
    const photoCount = data.photos.length;
    const gridCols = !isParagraphGrid
      ? 2
      : photoCount <= 1
        ? 1
        : photoCount <= 6
          ? 2
          : 3;

    const autoMaxW =
      !isParagraphGrid
        ? (mapping.photo_area.maxWidthInches ?? 2.8)
        : photoCount <= 1
          ? 4.2
          : photoCount <= 2
            ? 2.9
            : photoCount <= 4
              ? 2.8
              : photoCount <= 6
                ? 2.6
                : 1.9;

    const autoMaxH =
      !isParagraphGrid
        ? (mapping.photo_area.maxHeightInches ?? 2.0)
        : photoCount <= 1
          ? 3.2
          : photoCount <= 2
            ? 2.6
            : photoCount <= 4
              ? 2.05
              : photoCount <= 6
                ? 1.5
                : 1.35;

    const maxW = autoMaxW;
    const maxH = autoMaxH;

    const preparedPhotos = data.photos.map((photo, index) => {
      const ext =
        photo.mimeType === "image/png"
          ? "png"
          : photo.mimeType === "image/webp"
            ? "webp"
            : "jpg";
      const mediaFileName = `autonarrate_photo_${index + 1}.${ext}`;
      zip.file(`word/media/${mediaFileName}`, photo.bytes);
      ensureContentTypeExtension(ctDoc, ext, photo.mimeType);

      const relId = `rId${relCounter++}`;
      const relEl = relsDoc.createElementNS(REL_NS, "Relationship");
      relEl.setAttribute("Id", relId);
      relEl.setAttribute("Type", IMAGE_REL_TYPE);
      relEl.setAttribute("Target", `media/${mediaFileName}`);
      relsDoc.documentElement?.appendChild(relEl);

      const dims = readImageDimensions(photo.bytes, photo.mimeType);
      const { cx, cy } = fitToBoxEmu(dims.width, dims.height, maxW, maxH);

      return {
        relId,
        docPrId: docPrCounter++,
        name: `Photo ${index + 1}`,
        caption: photo.caption,
        cx,
        cy,
      };
    });

    if (mapping.photo_area.kind === "table") {
      const cfg = mapping.photo_area;
      const tables = getDirectChildren(body, "tbl");
      const tbl = tables[cfg.tableIndex];
      if (!tbl) {
        warnings.push(
          `Photo documentation table #${cfg.tableIndex} was not found.`
        );
      } else {
        const cols = cfg.photoCols.length > 0 ? cfg.photoCols : [0];
        const captionOffset = cfg.captionRowOffset ?? 0;
        const rowStride = captionOffset > 0 ? captionOffset + 1 : 1;

        preparedPhotos.forEach((photo, idx) => {
          const groupIdx = Math.floor(idx / cols.length);
          const colSlot = cols[idx % cols.length];
          const targetRowIdx = cfg.startRowIndex + groupIdx * rowStride;
          const rows = getDirectChildren(tbl, "tr");
          const row = rows[targetRowIdx];
          if (!row) {
            warnings.push(
              `Photo #${idx + 1} exceeded available rows in photo table #${cfg.tableIndex}; review pagination.`
            );
            return;
          }
          const cell = getDirectChildren(row, "tc")[colSlot];
          if (!cell) {
            warnings.push(
              `Photo #${idx + 1} target cell (${targetRowIdx}, ${colSlot}) was not found.`
            );
            return;
          }

          // Clear old sample content inside this photo cell while keeping <w:tcPr>
          const oldPs = getDirectChildren(cell, "p");
          oldPs.forEach((p) => cell.removeChild(p));
          cell.appendChild(
            buildDrawingParagraph(
              doc,
              photo.relId,
              photo.docPrId,
              photo.name,
              photo.cx,
              photo.cy
            )
          );

          if (photo.caption) {
            if (captionOffset > 0 && rows[targetRowIdx + captionOffset]) {
              const capCell = getDirectChildren(
                rows[targetRowIdx + captionOffset],
                "tc"
              )[colSlot];
              if (capCell) {
                setCellTextPreservingStyle(doc, capCell, photo.caption);
              }
            } else {
              cell.appendChild(buildCaptionParagraph(doc, photo.caption));
            }
          }
        });
        appliedFields.push("photo_area");
      }
    } else if (mapping.photo_area.kind === "paragraph_anchor") {
      const cfg = mapping.photo_area;
      const bodyParagraphs = getDirectChildren(body, "p");
      const anchor = bodyParagraphs[cfg.paragraphIndex];
      if (!anchor) {
        warnings.push(
          `Photo documentation anchor paragraph #${cfg.paragraphIndex} was not found.`
        );
      } else {
        // Remove any standalone manual page-break paragraphs immediately preceding the
        // Photo Documentation heading and replace with a single clean pageBreakBefore
        // so there can never be a double page break (blank page).
        for (let pIdx = cfg.paragraphIndex - 1; pIdx >= 0; pIdx -= 1) {
          const candidateP = bodyParagraphs[pIdx];
          const text = getParagraphText(candidateP).trim();
          const hasDrawing =
            candidateP.getElementsByTagNameNS(WORD_NS, "drawing").length > 0 ||
            candidateP.getElementsByTagNameNS(WORD_NS, "pict").length > 0;
          const hasSectPr =
            candidateP.getElementsByTagNameNS(WORD_NS, "sectPr").length > 0;
          if (text.length > 0 || hasDrawing || hasSectPr) break;

          const brs = candidateP.getElementsByTagNameNS(WORD_NS, "br");
          let hasPageBreak = false;
          for (let i = 0; i < brs.length; i += 1) {
            if (brs[i].getAttribute("w:type") === "page") {
              hasPageBreak = true;
              break;
            }
          }
          if (hasPageBreak || text.length === 0) {
            body.removeChild(candidateP);
          }
        }

        let anchorPPr = getDirectChildren(anchor, "pPr")[0];
        if (!anchorPPr) {
          anchorPPr = doc.createElementNS(WORD_NS, "w:pPr");
          anchor.insertBefore(anchorPPr, anchor.firstChild);
        }
        if (getDirectChildren(anchorPPr, "pageBreakBefore").length === 0) {
          anchorPPr.appendChild(
            doc.createElementNS(WORD_NS, "w:pageBreakBefore")
          );
        }
        if (getDirectChildren(anchorPPr, "keepNext").length === 0) {
          anchorPPr.appendChild(doc.createElementNS(WORD_NS, "w:keepNext"));
        }

        // Build a clean, centered, borderless photo grid table so all photos fit on 1 page
        const gridTbl = doc.createElementNS(WORD_NS, "w:tbl");
        const tblPr = doc.createElementNS(WORD_NS, "w:tblPr");
        const tblW = doc.createElementNS(WORD_NS, "w:tblW");
        tblW.setAttribute("w:w", "5000");
        tblW.setAttribute("w:type", "pct");
        tblPr.appendChild(tblW);

        const jc = doc.createElementNS(WORD_NS, "w:jc");
        jc.setAttribute("w:val", "center");
        tblPr.appendChild(jc);

        const borders = doc.createElementNS(WORD_NS, "w:tblBorders");
        for (const side of [
          "top",
          "left",
          "bottom",
          "right",
          "insideH",
          "insideV",
        ]) {
          const b = doc.createElementNS(WORD_NS, `w:${side}`);
          b.setAttribute("w:val", "none");
          b.setAttribute("w:sz", "0");
          b.setAttribute("w:space", "0");
          b.setAttribute("w:color", "auto");
          borders.appendChild(b);
        }
        tblPr.appendChild(borders);

        const cellMar = doc.createElementNS(WORD_NS, "w:tblCellMar");
        for (const [side, val] of [
          ["top", "40"],
          ["bottom", "40"],
          ["left", "60"],
          ["right", "60"],
        ]) {
          const m = doc.createElementNS(WORD_NS, `w:${side}`);
          m.setAttribute("w:w", val);
          m.setAttribute("w:type", "dxa");
          cellMar.appendChild(m);
        }
        tblPr.appendChild(cellMar);
        gridTbl.appendChild(tblPr);

        const colWidthPct = String(Math.floor(5000 / gridCols));

        for (let i = 0; i < preparedPhotos.length; i += gridCols) {
          const tr = doc.createElementNS(WORD_NS, "w:tr");
          const trPr = doc.createElementNS(WORD_NS, "w:trPr");
          trPr.appendChild(doc.createElementNS(WORD_NS, "w:cantSplit"));
          tr.appendChild(trPr);

          for (let c = 0; c < gridCols; c += 1) {
            const tc = doc.createElementNS(WORD_NS, "w:tc");
            const tcPr = doc.createElementNS(WORD_NS, "w:tcPr");
            const tcW = doc.createElementNS(WORD_NS, "w:tcW");
            tcW.setAttribute("w:w", colWidthPct);
            tcW.setAttribute("w:type", "pct");
            tcPr.appendChild(tcW);
            const vAlign = doc.createElementNS(WORD_NS, "w:vAlign");
            vAlign.setAttribute("w:val", "top");
            tcPr.appendChild(vAlign);
            tc.appendChild(tcPr);

            const photo = preparedPhotos[i + c];
            if (photo) {
              tc.appendChild(
                buildDrawingParagraph(
                  doc,
                  photo.relId,
                  photo.docPrId,
                  photo.name,
                  photo.cx,
                  photo.cy
                )
              );
              if (cfg.captionMode !== "none" && photo.caption) {
                tc.appendChild(buildCaptionParagraph(doc, photo.caption));
              }
            } else {
              tc.appendChild(doc.createElementNS(WORD_NS, "w:p"));
            }

            tr.appendChild(tc);
          }

          gridTbl.appendChild(tr);
        }

        body.insertBefore(gridTbl, anchor.nextSibling);
        appliedFields.push("photo_area");
      }
    }

    zip.file("[Content_Types].xml", serializer.serializeToString(ctDoc));
    zip.file(relsPath, serializer.serializeToString(relsDoc));
  }

  // Pagination & overflow guidance warnings
  const totalNarrativeChars =
    data.dailyInsights.length +
    data.dailyLogEntries.reduce(
      (sum, e) => sum + e.activities.length + (e.narrative?.length ?? 0),
      0
    );
  if (totalNarrativeChars > 3500) {
    warnings.push(
      "Generated narrative is long (> 3,500 characters) and may expand beyond a two-page layout. Review pagination in Word or LibreOffice."
    );
  }
  if (data.photos.length > 6) {
    warnings.push(
      `${data.photos.length} photos were inserted. Verify page breaks in Word or LibreOffice.`
    );
  }

  // Maximize vertical spacing & eliminate blank pages:
  // 1) Collapse consecutive empty spacer paragraphs in <w:body> (preserving any with drawings, section breaks, or page breaks).
  const isRemovableEmptyParagraph = (el: Element): boolean => {
    const name = el.localName || el.nodeName.replace(/^.*:/, "");
    if (name !== "p") return false;
    if (getParagraphText(el).trim().length > 0) return false;
    if (
      el.getElementsByTagNameNS(WORD_NS, "drawing").length > 0 ||
      el.getElementsByTagNameNS(WORD_NS, "pict").length > 0 ||
      el.getElementsByTagNameNS(WORD_NS, "sectPr").length > 0
    ) {
      return false;
    }
    const brs = el.getElementsByTagNameNS(WORD_NS, "br");
    for (let i = 0; i < brs.length; i += 1) {
      if (brs[i].getAttribute("w:type") === "page") return false;
    }
    return true;
  };

  const allBodyChildren: Element[] = [];
  for (let i = 0; i < body.childNodes.length; i += 1) {
    const n = body.childNodes[i];
    if (n.nodeType === 1) allBodyChildren.push(n as Element);
  }

  let prevWasEmptyP = false;
  for (let i = 0; i < allBodyChildren.length; i += 1) {
    const el = allBodyChildren[i];
    if (isRemovableEmptyParagraph(el)) {
      if (prevWasEmptyP) {
        body.removeChild(el);
      } else {
        // Tighten single spacer paragraph height so it doesn't waste vertical space
        let pPr = getDirectChildren(el, "pPr")[0];
        if (!pPr) {
          pPr = doc.createElementNS(WORD_NS, "w:pPr");
          el.insertBefore(pPr, el.firstChild);
        }
        const existingSp = getDirectChildren(pPr, "spacing")[0];
        if (existingSp) pPr.removeChild(existingSp);
        const sp = doc.createElementNS(WORD_NS, "w:spacing");
        sp.setAttribute("w:before", "0");
        sp.setAttribute("w:after", "40");
        sp.setAttribute("w:line", "120");
        sp.setAttribute("w:lineRule", "exact");
        pPr.appendChild(sp);
        prevWasEmptyP = true;
      }
    } else {
      prevWasEmptyP = false;
    }
  }

  // 2) Strip trailing empty paragraphs right before <w:sectPr> to avoid blank trailing pages.
  // If the last content node before <w:sectPr> is a table, insert a single 1pt empty paragraph
  // (OOXML requires a paragraph after a table before sectPr, and 1pt prevents spilling to a blank page).
  const remainingChildren: Element[] = [];
  for (let i = 0; i < body.childNodes.length; i += 1) {
    const n = body.childNodes[i];
    if (n.nodeType === 1) remainingChildren.push(n as Element);
  }

  let sectPrEl: Element | null = null;
  for (let i = remainingChildren.length - 1; i >= 0; i -= 1) {
    const el = remainingChildren[i];
    const name = el.localName || el.nodeName.replace(/^.*:/, "");
    if (name === "sectPr") {
      sectPrEl = el;
      continue;
    }
    if (isRemovableEmptyParagraph(el)) {
      body.removeChild(el);
    } else {
      if (name === "tbl") {
        const tinyP = doc.createElementNS(WORD_NS, "w:p");
        const tinyPPr = doc.createElementNS(WORD_NS, "w:pPr");
        const tinySp = doc.createElementNS(WORD_NS, "w:spacing");
        tinySp.setAttribute("w:before", "0");
        tinySp.setAttribute("w:after", "0");
        tinySp.setAttribute("w:line", "20");
        tinySp.setAttribute("w:lineRule", "exact");
        tinyPPr.appendChild(tinySp);
        const tinyRPr = doc.createElementNS(WORD_NS, "w:rPr");
        const tinySz = doc.createElementNS(WORD_NS, "w:sz");
        tinySz.setAttribute("w:val", "2"); // 1pt
        tinyRPr.appendChild(tinySz);
        tinyPPr.appendChild(tinyRPr);
        tinyP.appendChild(tinyPPr);
        body.insertBefore(tinyP, sectPrEl);
      }
      break;
    }
  }

  zip.file("word/document.xml", serializer.serializeToString(doc));

  const outBytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
  });

  return {
    docxBuffer: outBytes,
    appliedFields,
    warnings,
  };
}
