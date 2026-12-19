import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import PptxGenJS from 'pptxgenjs';

/**
 * Build a 16–20 slide PPTX from detailed report JSON + engine numbers.
 * @returns {Promise<string>} absolute path
 */
export async function buildPptx({ reportId, companyName, summaryMd, detailed, totals, outPath }) {
  mkdirSync(dirname(outPath), { recursive: true });
  const pptx = new PptxGenJS();
  pptx.author = 'GCCYuga';
  pptx.title = `${companyName} — GCC proposal`;

  const addTitle = (slide, title, subtitle) => {
    slide.addText(title, {
      x: 0.5,
      y: 0.4,
      w: 9,
      h: 0.6,
      fontSize: 22,
      bold: true,
      color: '0B1F33',
    });
    if (subtitle) {
      slide.addText(subtitle, { x: 0.5, y: 1.0, w: 9, h: 0.4, fontSize: 12, color: '445566' });
    }
  };

  // 1 cover
  {
    const s = pptx.addSlide();
    s.addText('GCCYuga', { x: 0.5, y: 1.5, w: 9, h: 0.4, fontSize: 14, color: '667788' });
    s.addText(companyName, { x: 0.5, y: 2.1, w: 9, h: 0.7, fontSize: 28, bold: true, color: '0B1F33' });
    s.addText('Global Capability Centre proposal', {
      x: 0.5,
      y: 2.9,
      w: 9,
      h: 0.4,
      fontSize: 16,
      color: '334455',
    });
  }

  // 2 numbers band
  {
    const s = pptx.addSlide();
    addTitle(s, 'At a glance', 'Calculated figures — not AI-written');
    const cards = [
      [`${totals.toIndia ?? '—'}`, 'Roles in India'],
      [`US$${fmtM(totals.savingK)} m`, 'Saving a year'],
      [`${Math.round(Number(totals.savingPct || 0))}%`, 'Lower cost on roles moved'],
      [`${sitesLabel(totals.sites)}`, 'India sites'],
    ];
    cards.forEach((c, i) => {
      const x = 0.5 + (i % 4) * 2.35;
      s.addText(c[0], { x, y: 1.8, w: 2.2, h: 0.6, fontSize: 20, bold: true, color: '0B1F33' });
      s.addText(c[1], { x, y: 2.4, w: 2.2, h: 0.4, fontSize: 11, color: '556677' });
    });
  }

  // summary slide
  {
    const s = pptx.addSlide();
    addTitle(s, 'Executive summary');
    s.addText(stripMd(summaryMd).slice(0, 1200), {
      x: 0.5,
      y: 1.2,
      w: 9,
      h: 4,
      fontSize: 12,
      color: '223344',
      valign: 'top',
    });
  }

  const sections = detailed?.sections || [];
  for (const sec of sections.slice(0, 12)) {
    const s = pptx.addSlide();
    addTitle(s, `${sec.num}. ${sec.title}`);
    s.addText(stripMd(sec.markdown || '').slice(0, 1400), {
      x: 0.5,
      y: 1.2,
      w: 9,
      h: 4.2,
      fontSize: 12,
      color: '223344',
      valign: 'top',
    });
  }

  // ensure at least 16 slides
  while (pptx.slides.length < 16) {
    const s = pptx.addSlide();
    addTitle(s, 'Appendix', 'Additional planning notes');
    s.addText('Estimates only — not financial advice. Validate every TO VALIDATE item before deciding.', {
      x: 0.5,
      y: 1.5,
      w: 9,
      h: 1,
      fontSize: 12,
      color: '445566',
    });
  }

  // closing
  {
    const s = pptx.addSlide();
    addTitle(s, 'Next step', '3–4 week validation');
    s.addText(
      'Confirm scope, costs and city pair with your team. Designed by Meark · Estimates only · not financial advice.',
      { x: 0.5, y: 1.5, w: 9, h: 1, fontSize: 14, color: '334455' },
    );
  }

  await pptx.writeFile({ fileName: outPath });
  return outPath;
}

function fmtM(savingK) {
  if (savingK == null) return '—';
  return (Number(savingK) / 1000).toFixed(1);
}

function sitesLabel(sites) {
  if (sites === 2) return '2 cities';
  if (sites === 1) return '1 city';
  return 'Partner';
}

function stripMd(md) {
  return String(md || '')
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\n{3,}/g, '\n\n');
}
