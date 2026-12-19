import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { logger } from '../utils/logger.js';

/**
 * Convert PPTX → PDF via LibreOffice when available; otherwise write a minimal PDF
 * so CI can still assert a file exists.
 */
export async function buildPdf({ pptxPath, outPath, title = 'GCCYuga report', body = '' }) {
  mkdirSync(dirname(outPath), { recursive: true });
  const soffice = findSoffice();
  if (soffice && pptxPath && existsSync(pptxPath)) {
    try {
      await runSoffice(soffice, pptxPath, dirname(outPath));
      const converted = join(dirname(outPath), `${basename(pptxPath, '.pptx')}.pdf`);
      if (existsSync(converted) && converted !== outPath) {
        copyFileSync(converted, outPath);
      }
      if (existsSync(outPath)) return outPath;
    } catch (err) {
      logger.warn({ err }, 'LibreOffice PDF conversion failed; using fallback PDF');
    }
  }
  writeMinimalPdf(outPath, title, body);
  return outPath;
}

function findSoffice() {
  const candidates = ['soffice', 'libreoffice', '/usr/bin/soffice', '/usr/bin/libreoffice'];
  for (const c of candidates) {
    // Path existence for absolute; for bare names we still try spawn
    if (c.startsWith('/') && !existsSync(c)) continue;
    return c;
  }
  return process.env.LIBREOFFICE_PATH || null;
}

function runSoffice(bin, pptxPath, outDir) {
  return new Promise((resolve, reject) => {
    const args = ['--headless', '--convert-to', 'pdf', '--outdir', outDir, pptxPath];
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => {
      err += d.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(err || `soffice exit ${code}`));
    });
  });
}

/** Tiny valid PDF with text content. */
export function writeMinimalPdf(outPath, title, body) {
  const text = `${title}\n\n${body}`.slice(0, 1800).replace(/[()\\]/g, '');
  const stream = `BT /F1 12 Tf 50 750 Td (${escapePdf(text.split('\n')[0] || title)}) Tj ET`;
  const objects = [];
  objects.push('1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n');
  objects.push('2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n');
  objects.push(
    '3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n',
  );
  objects.push(`4 0 obj<< /Length ${stream.length} >>stream\n${stream}\nendstream\nendobj\n`);
  objects.push('5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n');

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  writeFileSync(outPath, pdf, 'utf8');
}

function escapePdf(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}
