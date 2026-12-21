import JSZip from "jszip";
import {
  DOMParser,
  XMLSerializer,
  type Document,
  type Element,
  type Node,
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
  p.appendChild(pPr);

  const r = doc.createElementNS(WORD_NS, "w:r");
  const rPr = doc.createElementNS(WORD_NS, "w:rPr");
  rPr.appendChild(doc.createElementNS(WORD_NS, "w:i"));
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
  applyFieldTarget(doc, body, "course_section", mapping.course_section, data.courseSection, appliedFields, warnings);
  applyFieldTarget(doc, body, "company_name", mapping.company_name, data.companyName, appliedFields, warnings);
  applyFieldTarget(doc, body, "company_address", mapping.company_address, data.companyAddress, appliedFields, warnings);
  applyFieldTarget(doc, body, "report_date", mapping.report_date, data.reportDate, appliedFields, warnings);
  applyFieldTarget(doc, body, "company_supervisor", mapping.company_supervisor, data.companySupervisor, appliedFields, warnings);
  applyFieldTarget(doc, body, "daily_insights", mapping.daily_insights, data.dailyInsights, appliedFields, warnings);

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

    const maxW = mapping.photo_area.maxWidthInches ?? 2.8;
    const maxH = mapping.photo_area.maxHeightInches ?? 2.0;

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
        let insertionRef: Node | null = anchor.nextSibling;
        for (const photo of preparedPhotos) {
          const imgP = buildDrawingParagraph(
            doc,
            photo.relId,
            photo.docPrId,
            photo.name,
            photo.cx,
            photo.cy
          );
          body.insertBefore(imgP, insertionRef);
          if (cfg.captionMode !== "none" && photo.caption) {
            const capP = buildCaptionParagraph(doc, photo.caption);
            body.insertBefore(capP, insertionRef);
          }
          insertionRef = imgP.nextSibling;
          if (cfg.captionMode !== "none" && photo.caption && insertionRef) {
            insertionRef = insertionRef.nextSibling;
          }
        }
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
