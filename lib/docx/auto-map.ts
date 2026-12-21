import type {
  DocxFieldMapping,
  DocxParagraphPreview,
  DocxStructurePreview,
  DocxTablePreview,
  FieldTarget,
  ProfileAutoMatchDetails,
} from "./types.ts";

type SimpleFieldKey =
  | "student_name"
  | "student_number"
  | "school"
  | "course_section"
  | "year_level"
  | "section"
  | "company_name"
  | "company_address"
  | "department"
  | "report_date"
  | "company_supervisor";

function targetKey(target: FieldTarget): string {
  if (target.kind === "table_cell") {
    return `tbl:${target.tableIndex}:r${target.rowIndex}:c${target.colIndex}`;
  }
  if (target.kind === "paragraph") {
    return `p:${target.paragraphIndex}`;
  }
  return `sr:${target.searchText}`;
}

function findCellByLabel(
  tables: DocxTablePreview[],
  pattern: RegExp,
  usedTargets: Set<string>
): Extract<FieldTarget, { kind: "table_cell" }> | null {
  for (const tbl of tables) {
    const allRows = [tbl.headerRow, ...tbl.sampleRows];
    for (let r = 0; r < allRows.length; r += 1) {
      const row = allRows[r];
      for (let c = 0; c < row.length; c += 1) {
        const cellText = row[c] ?? "";
        if (!pattern.test(cellText)) continue;

        let candidate: Extract<FieldTarget, { kind: "table_cell" }> | null =
          null;

        // If the label ends with ":" and there is a value cell to the right, map to the right cell
        if (c + 1 < row.length && cellText.trim().endsWith(":")) {
          candidate = {
            kind: "table_cell",
            tableIndex: tbl.index,
            rowIndex: r,
            colIndex: c + 1,
          };
        } else {
          const colonIdx = cellText.indexOf(":");
          if (colonIdx > 0) {
            candidate = {
              kind: "table_cell",
              tableIndex: tbl.index,
              rowIndex: r,
              colIndex: c,
              prefixLabel: cellText.slice(0, colonIdx + 1) + " ",
            };
          } else if (c + 1 < row.length) {
            candidate = {
              kind: "table_cell",
              tableIndex: tbl.index,
              rowIndex: r,
              colIndex: c + 1,
            };
          }
        }

        if (candidate && !usedTargets.has(targetKey(candidate))) {
          return candidate;
        }
      }
    }
  }
  return null;
}

function findParagraphByLabel(
  paragraphs: DocxParagraphPreview[],
  pattern: RegExp,
  usedTargets: Set<string>
): Extract<FieldTarget, { kind: "paragraph" }> | null {
  for (const p of paragraphs) {
    if (!pattern.test(p.text)) continue;

    const colonIdx = p.text.indexOf(":");
    const candidate: Extract<FieldTarget, { kind: "paragraph" }> =
      colonIdx > 0
        ? {
            kind: "paragraph",
            paragraphIndex: p.index,
            prefixLabel: p.text.slice(0, colonIdx + 1) + " ",
          }
        : { kind: "paragraph", paragraphIndex: p.index };

    if (!usedTargets.has(targetKey(candidate))) {
      return candidate;
    }
  }
  return null;
}

function findTargetByExistingValue(
  structure: DocxStructurePreview,
  rawValue: string | null | undefined,
  usedTargets: Set<string>
): FieldTarget | null {
  const value = rawValue?.trim();
  if (!value || value.length < 3) return null;
  const needle = value.toLowerCase();

  for (const tbl of structure.tables) {
    const allRows = [tbl.headerRow, ...tbl.sampleRows];
    for (let r = 0; r < allRows.length; r += 1) {
      const row = allRows[r];
      for (let c = 0; c < row.length; c += 1) {
        const cellText = (row[c] ?? "").trim();
        if (!cellText.toLowerCase().includes(needle)) continue;

        const colonIdx = cellText.indexOf(":");
        const candidate: Extract<FieldTarget, { kind: "table_cell" }> =
          colonIdx > 0 && !cellText.slice(0, colonIdx).toLowerCase().includes(needle)
            ? {
                kind: "table_cell",
                tableIndex: tbl.index,
                rowIndex: r,
                colIndex: c,
                prefixLabel: cellText.slice(0, colonIdx + 1) + " ",
              }
            : {
                kind: "table_cell",
                tableIndex: tbl.index,
                rowIndex: r,
                colIndex: c,
              };

        if (!usedTargets.has(targetKey(candidate))) {
          return candidate;
        }
      }
    }
  }

  for (const p of structure.paragraphs) {
    if (!p.text.toLowerCase().includes(needle)) continue;
    const colonIdx = p.text.indexOf(":");
    const candidate: Extract<FieldTarget, { kind: "paragraph" }> =
      colonIdx > 0 && !p.text.slice(0, colonIdx).toLowerCase().includes(needle)
        ? {
            kind: "paragraph",
            paragraphIndex: p.index,
            prefixLabel: p.text.slice(0, colonIdx + 1) + " ",
          }
        : { kind: "paragraph", paragraphIndex: p.index };

    if (!usedTargets.has(targetKey(candidate))) {
      return candidate;
    }
  }

  return null;
}

/**
 * Produces an automatic initial field mapping from extracted DOCX structure,
 * matching both standard OJT template labels and any available student profile details.
 */
export function suggestInitialFieldMapping(
  structure: DocxStructurePreview,
  profile?: ProfileAutoMatchDetails | null
): DocxFieldMapping {
  const mapping: DocxFieldMapping = {};
  const usedTargets = new Set<string>();

  const assignTarget = (key: SimpleFieldKey, target: FieldTarget | null) => {
    if (!target) return false;
    const id = targetKey(target);
    if (usedTargets.has(id)) return false;
    usedTargets.add(id);
    mapping[key] = target;
    return true;
  };

  const mapField = (
    key: SimpleFieldKey,
    pattern: RegExp,
    existingValue?: string | null
  ) => {
    const cell = findCellByLabel(structure.tables, pattern, usedTargets);
    if (assignTarget(key, cell)) return;

    const para = findParagraphByLabel(structure.paragraphs, pattern, usedTargets);
    if (assignTarget(key, para)) return;

    const byValue = findTargetByExistingValue(
      structure,
      existingValue,
      usedTargets
    );
    assignTarget(key, byValue);
  };

  // Match more specific labels first so they don't collide with broader labels
  mapField(
    "student_number",
    /\b(student\s*(no\.?|number|id)|id\s*(no\.?|number))\b/i,
    profile?.student_number
  );
  mapField(
    "student_name",
    /(^\s*name\s*:?\s*$|\b(student\s*name|trainee\s*name|name\s*of\s*(student|trainee)|intern\s*name|full\s*name)\b)/i,
    profile?.full_name
  );
  mapField(
    "school",
    /\b(school|university|college|institution|campus)\b/i,
    profile?.school
  );
  mapField(
    "course_section",
    /\b(course\s*(&|and|\/)?\s*(year\s*(&|and|\/)?\s*)?section|course\s*(&|and|\/)?\s*program|program\s*(&|and|\/)?\s*section|course|program)\b/i,
    profile?.course
  );
  mapField(
    "year_level",
    /\b(year\s*level|yr\.?\s*level|year)\b/i,
    profile?.year_level
  );
  mapField(
    "section",
    /\b(section|block|class\s*section)\b/i,
    profile?.section
  );
  mapField(
    "company_address",
    /\b(company\s*address|office\s*address|host\s*address|address)\b/i,
    profile?.company_address
  );
  mapField(
    "company_supervisor",
    /\b(company\s*supervisor|ojt\s*supervisor|trainee\s*supervisor|supervisor|mentor|immediate\s*head)\b/i,
    profile?.supervisor_name
  );
  mapField(
    "company_name",
    /\b(company\s*name|host\s*training|training\s*establishment|organization|agency|employer|company(?!\s*(address|supervisor)))\b/i,
    profile?.company_name
  );
  mapField(
    "department",
    /\b(department|division|assigned\s*unit|unit)\b/i,
    profile?.department
  );
  mapField("report_date", /\b(report\s*date|date\s*of\s*report|date)\b/i);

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
