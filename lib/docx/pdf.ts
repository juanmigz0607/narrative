import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

async function resolveSofficeBinary(): Promise<string | null> {
  const candidates = [
    process.env.LIBREOFFICE_PATH?.trim(),
    "soffice",
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
    "/usr/bin/soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ].filter((v): v is string => Boolean(v));

  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ["--version"], { timeout: 5000 });
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

/**
 * Converts an already-generated working-copy DOCX buffer into PDF using LibreOffice
 * headless mode so the exact Word layout is preserved (never rebuilt from HTML).
 */
export async function convertDocxBufferToPdf(
  docxBuffer: Uint8Array,
  baseName = "report"
): Promise<{ pdfBuffer: Uint8Array | null; error: string | null }> {
  const soffice = await resolveSofficeBinary();
  if (!soffice) {
    return {
      pdfBuffer: null,
      error:
        "LibreOffice (soffice) is not installed on this server. Download the generated DOCX and export to PDF in Microsoft Word or install LibreOffice and set LIBREOFFICE_PATH.",
    };
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "autonarrate-pdf-"));
  const safeBase = baseName.replace(/[^a-zA-Z0-9_-]/g, "") || "report";
  const inputPath = path.join(tmpDir, `${safeBase}.docx`);
  const outputPath = path.join(tmpDir, `${safeBase}.pdf`);

  try {
    await fs.writeFile(inputPath, docxBuffer);
    await execFileAsync(
      soffice,
      ["--headless", "--convert-to", "pdf", "--outdir", tmpDir, inputPath],
      { timeout: 60000 }
    );
    const pdfBytes = await fs.readFile(outputPath);
    return { pdfBuffer: new Uint8Array(pdfBytes), error: null };
  } catch {
    return {
      pdfBuffer: null,
      error: "LibreOffice failed to convert the DOCX file to PDF.",
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
