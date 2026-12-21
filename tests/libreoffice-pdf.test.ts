import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import JSZip from "jszip";
import {
  inspectDocxBuffer,
  sha256Hex,
  suggestInitialFieldMapping,
} from "../lib/docx/inspect.ts";
import { populateOriginalDocx } from "../lib/docx/populate.ts";
import {
  convertDocxBufferToPdf,
  detectLibreOffice,
} from "../lib/docx/pdf.ts";

// Valid 1x1 solid blue PNG (visible when scaled in Word/LibreOffice)
const SAMPLE_PNG_BLUE = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
  0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0x60, 0x98, 0xf8, 0x0f,
  0x00, 0x01, 0x95, 0x01, 0x05, 0x59, 0x0a, 0x64, 0x0d, 0x00, 0x00, 0x00,
  0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

// Valid 1x1 solid teal PNG
const SAMPLE_PNG_TEAL = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
  0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0x60, 0xc8, 0xc0, 0x0f,
  0x00, 0x01, 0x49, 0x00, 0xe1, 0x3b, 0x66, 0x73, 0x98, 0x00, 0x00, 0x00,
  0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

async function buildTwoPageOjtTemplate(): Promise<Uint8Array> {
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
</Relationships>`
  );

  zip.file(
    "word/_rels/header1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLogo1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/school_logo.png"/>
</Relationships>`
  );

  zip.file("word/media/school_logo.png", SAMPLE_PNG_BLUE);

  zip.file(
    "word/header1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r>
      <w:drawing>
        <wp:inline distT="0" distB="0" distL="0" distR="0">
          <wp:extent cx="457200" cy="457200"/>
          <wp:docPr id="1" name="School Logo"/>
          <a:graphic>
            <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
              <pic:pic>
                <pic:nvPicPr><pic:cNvPr id="1" name="School Logo"/><pic:cNvPicPr/></pic:nvPicPr>
                <pic:blipFill><a:blip r:embed="rIdLogo1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
                <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="457200" cy="457200"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
              </pic:pic>
            </a:graphicData>
          </a:graphic>
        </wp:inline>
      </w:drawing>
    </w:r>
    <w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">  OFFICIAL OJT PRACTICUM DAILY NARRATIVE REPORT</w:t></w:r>
  </w:p>
</w:hdr>`
  );

  zip.file(
    "word/footer1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>OJT Practicum Form · Original Template Footer Preserved</w:t></w:r>
  </w:p>
</w:ftr>`
  );

  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>DAILY NARRATIVE REPORT</w:t></w:r></w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Student Name:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Student</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Report Date:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Date</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Course and Section:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Course</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Company Supervisor:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Supervisor</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Company Name:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Company</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Company Address:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample Address</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Daily Activity Log</w:t></w:r></w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Time</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Activities</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Tools/Software</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Narrative / Description</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>8:00 AM - 5:00 PM</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample activity</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample tool</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Sample narrative</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Daily Insights and Learning</w:t></w:r></w:p>
    <w:p><w:r><w:t>Sample insights paragraph.</w:t></w:r></w:p>
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t>Photo Documentation</w:t></w:r></w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>[Photo 1]</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>[Photo 2]</w:t></w:r></w:p></w:tc>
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

describe("Local LibreOffice DOCX-to-PDF integration", () => {
  it("detects local LibreOffice installation and reports version", async () => {
    const detected = await detectLibreOffice();
    assert.equal(detected.available, true, "Expected local LibreOffice to be detected");
    assert.ok(detected.binaryPath, "Expected non-empty binaryPath");
    assert.match(detected.version ?? "", /LibreOffice/i);
  });

  it("converts a populated working-copy DOCX to a valid multi-page PDF without modifying the original template", async () => {
    const originalBytes = await buildTwoPageOjtTemplate();
    const originalHash = sha256Hex(originalBytes);

    const { structure } = await inspectDocxBuffer(originalBytes);
    const mapping = {
      ...suggestInitialFieldMapping(structure),
      photo_area: {
        kind: "table" as const,
        tableIndex: 2,
        startRowIndex: 0,
        photoCols: [0, 1],
        captionRowOffset: 1,
        maxWidthInches: 2.6,
        maxHeightInches: 1.8,
      },
    };

    const { docxBuffer } = await populateOriginalDocx(originalBytes, mapping, {
      studentName: "Juan Dela Cruz",
      courseSection: "BSIT — 4th Year — 4-A",
      companyName: "Northstar Systems Inc.",
      companyAddress: "Makati City, Metro Manila",
      reportDate: "Dec 21, 2026",
      companySupervisor: "Engr. Maria Santos",
      dailyLogEntries: [
        {
          time: "8:00 AM - 5:00 PM",
          activities: "Workstation provisioning and network verification",
          tools: "VS Code, Git, LAN Tester",
          narrative:
            "I assisted the IT operations team in configuring two office workstations, verifying Ethernet connectivity, and documenting setup checklists.",
        },
      ],
      dailyInsights:
        "I learned how standardized provisioning checklists minimize configuration errors and improve onboarding turnaround time.",
      photos: [
        {
          bytes: SAMPLE_PNG_BLUE,
          mimeType: "image/png",
          fileName: "photo1.png",
          caption: "Figure 1. Morning workstation configuration.",
        },
        {
          bytes: SAMPLE_PNG_TEAL,
          mimeType: "image/png",
          fileName: "photo2.png",
          caption: "Figure 2. Network cable verification test.",
        },
      ],
    });

    // Confirm original template bytes are untouched
    assert.equal(sha256Hex(originalBytes), originalHash);

    const { pdfBuffer, error } = await convertDocxBufferToPdf(
      docxBuffer,
      "ojt-libreoffice-test"
    );
    assert.equal(error, null, `Unexpected conversion error: ${error}`);
    assert.ok(pdfBuffer && pdfBuffer.length > 1000, "Expected non-empty PDF output");
    assert.equal(
      new TextDecoder().decode(pdfBuffer.slice(0, 5)),
      "%PDF-",
      "Output must start with %PDF- magic header"
    );

    // Optional artifact output for visual page inspection when env var is set
    const dumpPath = process.env.AUTONARRATE_TEST_PDF_OUT?.trim();
    if (dumpPath) {
      await fs.mkdir(path.dirname(dumpPath), { recursive: true });
      await fs.writeFile(dumpPath, pdfBuffer);
    }
  });

  it("handles unavailable LibreOffice gracefully without throwing", async () => {
    const prev = process.env.LIBREOFFICE_PATH;
    process.env.LIBREOFFICE_PATH = "C:\\NonExistent\\LibreOffice\\soffice.com";
    try {
      const detected = await detectLibreOffice();
      assert.equal(detected.available, false);
      assert.equal(detected.binaryPath, null);

      const { pdfBuffer, error } = await convertDocxBufferToPdf(
        new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
        "missing-lo"
      );
      assert.equal(pdfBuffer, null);
      assert.match(error ?? "", /LibreOffice/i);
    } finally {
      if (prev === undefined) delete process.env.LIBREOFFICE_PATH;
      else process.env.LIBREOFFICE_PATH = prev;
    }
  });
});
