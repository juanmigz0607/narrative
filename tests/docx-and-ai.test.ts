import assert from "node:assert/strict";
import { describe, it } from "node:test";
import JSZip from "jszip";
import {
  inspectDocxBuffer,
  sha256Hex,
  suggestInitialFieldMapping,
} from "../lib/docx/inspect.ts";
import { populateOriginalDocx } from "../lib/docx/populate.ts";
import {
  DeepSeekNarrativeProvider,
  DeepSeekVisionProvider,
} from "../lib/ai/deepseek.ts";

// Minimal valid 1x1 PNG
const SAMPLE_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
  0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
  0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d, 0xb0, 0x00, 0x00, 0x00,
  0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

// Minimal valid JPEG
const SAMPLE_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

/**
 * Builds a realistic two-page OJT Daily Narrative Report DOCX fixture with:
 * - Embedded school logo (word/media/school_logo.png)
 * - Header & footer XML
 * - Metadata table (Student Name, Course & Section, Company, Address, Date, Supervisor)
 * - Daily Log table (Activities, Time, Tools/Software, Narrative)
 * - Daily Insights and Learning paragraph
 * - Explicit page break to Page 2
 * - Photo Documentation 2-column table with caption row
 */
async function buildSampleOjtDocxFixture(): Promise<Uint8Array> {
  const zip = new JSZip();

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/school_logo.png"/>
</Relationships>`
  );

  zip.file("word/media/school_logo.png", SAMPLE_PNG);

  zip.file(
    "word/header1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:r><w:t>OFFICIAL UNIVERSITY OJT DAILY NARRATIVE REPORT</w:t></w:r></w:p>
</w:hdr>`
  );

  zip.file(
    "word/footer1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:r><w:t>Form OJT-2026 · Confidential Student Log</w:t></w:r></w:p>
</w:ftr>`
  );

  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>OJT DAILY NARRATIVE REPORT</w:t></w:r></w:p>
    <w:tbl>
      <w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Student Name:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Sample Student</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Report Date:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Jan 1, 2026</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Course and Section:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>BSIT 4-A</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Company Supervisor:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Supervisor</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Company Name:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Company</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Company Address:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:t>Sample Address</w:t></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Activities</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Time</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Tools/Software</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Narrative / Description</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Sample activity row</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>8:00 AM - 5:00 PM</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample tool</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample narrative text</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Daily Insights and Learning</w:t></w:r></w:p>
    <w:p><w:r><w:t>Sample insights paragraph here.</w:t></w:r></w:p>
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Photo Documentation</w:t></w:r></w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>[Photo 1 Slot]</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>[Photo 2 Slot]</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>[Caption 1]</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>[Caption 2]</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rId1"/>
      <w:footerReference w:type="default" r:id="rId2"/>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({ type: "uint8array" });
}

describe("Original DOCX OOXML preservation & population", () => {
  it("inspects structure, suggests mappings, preserves original logos/headers/footers/layout, and keeps original immutable", async () => {
    const originalBytes = await buildSampleOjtDocxFixture();
    const hashBefore = sha256Hex(originalBytes);

    const { structure } = await inspectDocxBuffer(originalBytes);
    assert.equal(structure.tables.length, 3);
    assert.equal(structure.mediaFiles.length, 1);
    assert.equal(structure.headerFiles.length, 1);
    assert.equal(structure.footerFiles.length, 1);
    assert.equal(structure.hasPageBreak, true);

    const suggested = suggestInitialFieldMapping(structure);
    assert.equal(suggested.student_name?.kind, "table_cell");
    assert.equal(suggested.daily_log_table?.tableIndex, 1);

    // Map photo documentation explicitly to Table #2 (2 photo columns, caption row offset 1)
    const mapping = {
      ...suggested,
      photo_area: {
        kind: "table" as const,
        tableIndex: 2,
        startRowIndex: 0,
        photoCols: [0, 1],
        captionRowOffset: 1,
        maxWidthInches: 2.8,
        maxHeightInches: 2.0,
      },
    };

    const result = await populateOriginalDocx(originalBytes, mapping, {
      studentName: "Maria Clara Reyes",
      courseSection: "BSIT — 4th Year — 4-A",
      companyName: "TechNova Solutions Inc.",
      companyAddress: "Makati City, Philippines",
      reportDate: "Dec 21, 2026",
      companySupervisor: "Engr. Jose Rizal",
      dailyLogEntries: [
        {
          activities: "Assisted with workstation setup and network testing",
          time: "8:00 AM - 5:00 PM",
          tools: "VS Code, LAN Tester",
          narrative:
            "I assisted the IT team in configuring two new workstations and verifying network connectivity across the office floor.",
        },
      ],
      dailyInsights:
        "I learned structured cable verification procedures and the importance of documenting ticket outcomes clearly.",
      photos: [
        {
          bytes: SAMPLE_PNG,
          mimeType: "image/png",
          fileName: "setup.png",
          caption: "Figure 1. Workstation setup during morning shift.",
        },
        {
          bytes: SAMPLE_JPEG,
          mimeType: "image/jpeg",
          fileName: "testing.jpg",
          caption: "Figure 2. Network cable verification.",
        },
      ],
    });

    // 1. Original DOCX buffer is 100% immutable
    assert.equal(sha256Hex(originalBytes), hashBefore);

    // 2. Inspect generated working-copy DOCX
    const outZip = await JSZip.loadAsync(result.docxBuffer);
    const logoBytes = await outZip.file("word/media/school_logo.png")?.async("uint8array");
    assert.ok(logoBytes, "Original school logo was lost");
    assert.equal(sha256Hex(logoBytes), sha256Hex(SAMPLE_PNG));

    const headerXml = await outZip.file("word/header1.xml")?.async("string");
    const footerXml = await outZip.file("word/footer1.xml")?.async("string");
    assert.match(headerXml ?? "", /OFFICIAL UNIVERSITY OJT DAILY NARRATIVE REPORT/);
    assert.match(footerXml ?? "", /Form OJT-2026/);

    const docXml = await outZip.file("word/document.xml")?.async("string");
    assert.ok(docXml);
    // Preserved borders, margins, page break
    assert.match(docXml, /w:tblBorders/);
    assert.match(docXml, /w:pgMar/);
    assert.match(docXml, /w:type="page"/);
    // Populated fields
    assert.match(docXml, /Maria Clara Reyes/);
    assert.match(docXml, /TechNova Solutions Inc\./);
    assert.match(docXml, /Engr\. Jose Rizal/);
    assert.match(docXml, /Assisted with workstation setup/);
    assert.match(docXml, /structured cable verification procedures/);
    // Inserted photos + captions
    assert.ok(outZip.file("word/media/autonarrate_photo_1.png"));
    assert.ok(outZip.file("word/media/autonarrate_photo_2.jpg"));
    assert.match(docXml, /Figure 1\. Workstation setup during morning shift\./);
    assert.match(docXml, /Figure 2\. Network cable verification\./);

    const relsXml = await outZip.file("word/_rels/document.xml.rels")?.async("string");
    assert.match(relsXml ?? "", /media\/autonarrate_photo_1\.png/);
    assert.match(relsXml ?? "", /media\/autonarrate_photo_2\.jpg/);

    const ctXml = await outZip.file("[Content_Types].xml")?.async("string");
    assert.match(ctXml ?? "", /Extension="jpg"/);
  });

  it("flags pagination warning when a very long narrative is inserted without breaking XML", async () => {
    const originalBytes = await buildSampleOjtDocxFixture();
    const { structure } = await inspectDocxBuffer(originalBytes);
    const mapping = suggestInitialFieldMapping(structure);

    const longNarrative = "I performed supervised testing and documentation. ".repeat(90);
    const result = await populateOriginalDocx(originalBytes, mapping, {
      studentName: "Maria Clara Reyes",
      courseSection: "BSIT 4-A",
      companyName: "TechNova",
      companyAddress: "Makati",
      reportDate: "Dec 21, 2026",
      companySupervisor: "Engr. Rizal",
      dailyLogEntries: [
        {
          activities: "Extended debugging",
          time: "8:00 AM - 5:00 PM",
          tools: "VS Code",
          narrative: longNarrative,
        },
      ],
      dailyInsights: "Detailed reflection on testing methodology.",
      photos: [],
    });

    assert.ok(
      result.warnings.some((w) => /two-page layout/i.test(w)),
      "Expected pagination manual-review warning for long narrative"
    );
    // Verify generated DOCX can still be re-inspected cleanly
    const rechecked = await inspectDocxBuffer(result.docxBuffer);
    assert.equal(rechecked.structure.tables.length, 3);
  });

  it("automatically matches extended student profile details (student number, school, year, section, department)", () => {
    const structure = {
      paragraphs: [
        { index: 0, text: "OJT Daily Narrative Report", styleId: "Title", hasDrawing: false },
        { index: 1, text: "Juan Miguel M. Padre", styleId: null, hasDrawing: false },
      ],
      tables: [
        {
          index: 0,
          rowCount: 7,
          colCount: 2,
          headerRow: ["Student Number:", ""],
          sampleRows: [
            ["School / University:", ""],
            ["Course:", ""],
            ["Year Level:", ""],
            ["Section:", ""],
            ["Department:", ""],
            ["Company Name:", ""],
          ],
        },
      ],
      headerFiles: [],
      footerFiles: [],
      mediaFiles: [],
      hasPageBreak: false,
      warnings: [],
    };

    const mapping = suggestInitialFieldMapping(structure, {
      full_name: "Juan Miguel M. Padre",
      student_number: "230113923",
      school: "BESTLINK COLLEGE OF THE PHILIPPINES",
      course: "BSIT",
      year_level: "4th year",
      section: "42006",
      department: "IT Operations",
      company_name: "Acme Systems Inc.",
    });

    assert.deepEqual(mapping.student_name, { kind: "paragraph", paragraphIndex: 1 });
    assert.deepEqual(mapping.student_number, { kind: "table_cell", tableIndex: 0, rowIndex: 0, colIndex: 1 });
    assert.deepEqual(mapping.school, { kind: "table_cell", tableIndex: 0, rowIndex: 1, colIndex: 1 });
    assert.deepEqual(mapping.course_section, { kind: "table_cell", tableIndex: 0, rowIndex: 2, colIndex: 1 });
    assert.deepEqual(mapping.year_level, { kind: "table_cell", tableIndex: 0, rowIndex: 3, colIndex: 1 });
    assert.deepEqual(mapping.section, { kind: "table_cell", tableIndex: 0, rowIndex: 4, colIndex: 1 });
    assert.deepEqual(mapping.department, { kind: "table_cell", tableIndex: 0, rowIndex: 5, colIndex: 1 });
    assert.deepEqual(mapping.company_name, { kind: "table_cell", tableIndex: 0, rowIndex: 6, colIndex: 1 });
  });
});

describe("DeepSeek NarrativeProvider & VisionProvider", () => {
  it("generates Zod-validated first-person academic JSON with deepseek-flash and flags missing info", async () => {
    let capturedModel = "";
    let capturedSystem = "";

    const mockFetch: typeof fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body ?? "{}"));
      capturedModel = payload.model;
      capturedSystem = payload.messages[0].content;

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  activities: ["Assisted in configuring office workstations"],
                  time: null,
                  tools_software: ["VS Code"],
                  narrative:
                    "On this reporting date, I assisted the IT support team in configuring office workstations using VS Code.",
                  daily_insights:
                    "I learned how standardized setup checklists reduce configuration errors.",
                  suggested_photo_captions: [
                    {
                      image_id: "img-1",
                      caption: "Workstation configuration setup.",
                    },
                  ],
                  image_observations: [
                    {
                      image_id: "img-1",
                      observation: "A desktop monitor and keyboard are visible.",
                      confirmed_by_student: true, // Provider must force this to false if unverified!
                    },
                  ],
                  missing_information_flags: [
                    "Shift time (start and end time) was not provided.",
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const provider = new DeepSeekNarrativeProvider({
      apiKey: "test-key",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-flash",
      fetchImpl: mockFetch,
    });

    const res = await provider.generateNarrative({
      report: {
        id: "rep-1",
        report_date: "2026-12-21",
        activities: "helped setup office pc with vs code",
        work_time: "",
        tools_used: "VS Code",
        problems_encountered: "",
        learnings: "checklists reduce mistakes",
        observations: "",
      },
      studentProfile: null,
      template: null,
      images: [{ id: "img-1", file_name: "pc.png", caption: "" }],
      verifiedObservations: [],
      perspective: "first-person",
      register: "formal-academic",
    });

    assert.equal(capturedModel, "deepseek-flash");
    assert.match(capturedSystem, /NEVER invent tasks/i);
    assert.equal(res.structured.time, null);
    assert.equal(res.structured.missing_information_flags.length, 1);
    // Server-side guard forces unverified visual observations to confirmed_by_student: false
    assert.equal(res.structured.image_observations[0].confirmed_by_student, false);
  });

  it("parses visual observations via VisionProvider with verifiedByStudent = false", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  observations: [
                    {
                      image_id: "img-1",
                      summary: "A network switch with ethernet cables is visible.",
                      detected_activities: [],
                      detected_tools: ["Network switch"],
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const vision = new DeepSeekVisionProvider({
      apiKey: "test-key",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-flash",
      fetchImpl: mockFetch,
    });

    const out = await vision.analyzeImages({
      reportId: "rep-1",
      images: [
        {
          imageId: "img-1",
          signedUrl: "https://example.com/signed.png",
          mimeType: "image/png",
          studentCaption: "",
        },
      ],
    });

    assert.equal(out.observations.length, 1);
    assert.equal(out.observations[0].verifiedByStudent, false);
  });
});
