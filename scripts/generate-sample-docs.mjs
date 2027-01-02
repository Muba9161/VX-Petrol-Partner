import fs from "node:fs/promises";
import path from "node:path";

function escapePdfText(text) {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/**
 * Builds a minimal, standards-compliant PDF 1.4 document with valid byte-offset
 * xref table and readable Helvetica text lines.
 */
function buildPdf14(lines) {
  const streamLines = [
    "BT",
    "/F1 13 Tf",
    "54 748 Td",
    "18 TL",
    ...lines.map((line, index) =>
      index === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`,
    ),
    "ET",
  ].join("\n");

  const streamLength = Buffer.byteLength(streamLines, "utf8");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamLines}\nendstream\nendobj\n`,
  ];

  const header = "%PDF-1.4\n";
  const offsets = [];
  let cursor = Buffer.byteLength(header, "utf8");

  for (const obj of objects) {
    offsets.push(cursor);
    cursor += Buffer.byteLength(obj, "utf8");
  }

  const xrefOffset = cursor;
  const xrefRows = [
    "0000000000 65535 f ",
    ...offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n `),
  ];

  const trailer =
    `xref\n0 ${objects.length + 1}\n` +
    `${xrefRows.join("\n")}\n` +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(header + objects.join("") + trailer, "utf8");
}

async function main() {
  const outDir = path.resolve(process.cwd(), ".local-storage", "samples");
  await fs.mkdir(outDir, { recursive: true });

  const pesoPdf = buildPdf14([
    "PETROLEUM AND EXPLOSIVES SAFETY ORGANISATION (PESO)",
    "FORM XIV - LICENCE TO STORE PETROLEUM IN TANK(S) AT RETAIL OUTLET",
    "Licence No: P/SC/MH/14/89421 (Sample Verification Copy)",
    "Entity Name: Shree Ganesh Fuels Private Limited",
    "Outlet: NH-48 Highway Service Station, Pune, Maharashtra 411045",
    "Class A & B Storage Capacity: 60 KL MS / 90 KL HSD",
    "Valid Until: 31 December 2029",
  ]);

  const omcLoiPdf = buildPdf14([
    "INDIAN OIL CORPORATION LIMITED - DEALERSHIP LETTER OF INTENT (LOI)",
    "Ref No: IOCL/WR/RETAIL/LOI/2026-4419 (Sample Verification Copy)",
    "Dealer Legal Name: Shree Ganesh Fuels Private Limited",
    "Site Location: Survey 112/4, NH-48 Bypass, Pune, Maharashtra 411045",
    "OMC Brand: IOCL | Products: MS, HSD, XP95, CNG",
    "Status: Active Dealership Agreement Executed",
  ]);

  const pesoPath = path.join(outDir, "sample-peso-license.pdf");
  const omcPath = path.join(outDir, "sample-omc-loi.pdf");

  await fs.writeFile(pesoPath, pesoPdf);
  await fs.writeFile(omcPath, omcLoiPdf);

  console.log(`Generated ${pesoPath} (${pesoPdf.length} bytes)`);
  console.log(`Generated ${omcPath} (${omcLoiPdf.length} bytes)`);
}

main().catch((err) => {
  console.error("Failed to generate sample PDFs:", err);
  process.exit(1);
});
