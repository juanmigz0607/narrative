import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface LibreOfficeDetectionResult {
  available: boolean;
  binaryPath: string | null;
  version: string | null;
}

function getCandidateBinaries(): string[] {
  const configured = process.env.LIBREOFFICE_PATH?.trim();
  if (configured) {
    return [configured];
  }

  return [
    "C:\\Program Files\\LibreOffice\\program\\soffice.com",
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.com",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
    "soffice",
    "/usr/bin/soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ];
}

export async function detectLibreOffice(): Promise<LibreOfficeDetectionResult> {
  const candidates = getCandidateBinaries();

  for (const candidate of candidates) {
    try {
      const { stdout, stderr } = await execFileAsync(candidate, ["--version"], {
        timeout: 15000,
      });
      const version = (stdout || stderr || "").trim() || null;
      return {
        available: true,
        binaryPath: candidate,
        version,
      };
    } catch {
      // Try next candidate
    }
  }

  return {
    available: false,
    binaryPath: null,
    version: null,
  };
}

function isPdfMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

/**
 * Converts an already-generated working-copy DOCX buffer into PDF using LibreOffice
 * headless mode with an isolated UserInstallation profile so the exact Word layout
 * is preserved (never rebuilt from HTML) and never locks against desktop LibreOffice.
 */
export async function convertDocxBufferToPdf(
  docxBuffer: Uint8Array,
  baseName = "report"
): Promise<{ pdfBuffer: Uint8Array | null; error: string | null }> {
  const detected = await detectLibreOffice();
  if (!detected.available || !detected.binaryPath) {
    return {
      pdfBuffer: null,
      error:
        "LibreOffice (soffice) is not installed or could not be found on this server. Download the generated DOCX and export to PDF in Microsoft Word, or install LibreOffice and set LIBREOFFICE_PATH.",
    };
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "autonarrate-pdf-"));
  const profileDir = path.join(tmpDir, "lo-profile");
  const safeBase = baseName.replace(/[^a-zA-Z0-9_-]/g, "") || "report";
  const inputPath = path.join(tmpDir, `${safeBase}.docx`);
  const outputPath = path.join(tmpDir, `${safeBase}.pdf`);

  try {
    await fs.mkdir(profileDir, { recursive: true });
    await fs.writeFile(inputPath, docxBuffer);

    const profileUrl = pathToFileURL(profileDir).href;
    await execFileAsync(
      detected.binaryPath,
      [
        `-env:UserInstallation=${profileUrl}`,
        "--headless",
        "--nologo",
        "--nodefault",
        "--nofirststartwizard",
        "--nolockcheck",
        "--norestore",
        "--convert-to",
        "pdf:writer_pdf_Export",
        "--outdir",
        tmpDir,
        inputPath,
      ],
      { timeout: 60000 }
    );

    const pdfBytes = new Uint8Array(await fs.readFile(outputPath));
    if (!isPdfMagicBytes(pdfBytes)) {
      return {
        pdfBuffer: null,
        error: "LibreOffice produced an invalid or empty PDF output.",
      };
    }

    return { pdfBuffer: pdfBytes, error: null };
  } catch (err) {
    const detail = err instanceof Error ? err.message : "";
    return {
      pdfBuffer: null,
      error: detail
        ? `LibreOffice failed to convert the DOCX file to PDF (${detail.slice(0, 160)}).`
        : "LibreOffice failed to convert the DOCX file to PDF.",
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
