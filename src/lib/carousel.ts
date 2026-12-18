import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { normalizePdfText } from './pdf';
import { esc } from './text';

const wrap = (input: string, W = 30): string[] => {
  const lines: string[] = [];
  let line = '';
  for (const word of input.replace(/\s+/g, ' ').split(' ')) {
    if (line && (line + ' ' + word).length > W) { lines.push(line); line = word; }
    else line += (line ? ' ' : '') + word;
  }
  if (line) lines.push(line);
  return lines;
};

export function carouselBlocks(text: string): string[] {
  return text.trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
}

export type Slide = { svg: string; lines: string[]; fontSize: number; lineHeight: number; y0: number; index: number };

/** Port de la mise en page des diapositives du nœud « 6o » : 3 diapositives carrées 1080 x 1080. */
export function buildSlides(text: string, sourceDomain = ''): Slide[] {
  const blocks = carouselBlocks(text);
  if (blocks.length !== 3) throw new Error('Un carrousel doit contenir trois blocs séparés par une ligne vide.');
  return blocks.map((block, i) => {
    let FS = 54, LH = 70, lines = wrap(block, 28);
    if (lines.length > 10 || lines.some((l) => l.length > 32)) { FS = 46; LH = 58; lines = wrap(block, 34); }
    if (lines.length > 13 || lines.some((l) => l.length > 38)) throw new Error('La diapositive ' + (i + 1) + ' dépasse la capacité du gabarit.');
    const y0 = Math.max(300, Math.round(560 - (lines.length * LH) / 2));
    const foot = i < 2
      ? '<text x="974" y="960" text-anchor="end" font-family="sans-serif" font-size="30" font-weight="bold" fill="#c3a6ff">Suite →</text>'
      : sourceDomain ? '<text x="106" y="960" font-family="sans-serif" font-size="26" fill="#c3a6ff">Source : ' + esc(sourceDomain) + '</text>' : '';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="#f3f0ff"/><rect x="60" y="60" width="960" height="960" rx="56" fill="#211643"/><rect x="106" y="114" width="112" height="10" rx="5" fill="#c3a6ff"/><text x="106" y="205" font-family="sans-serif" font-size="32" font-weight="bold" fill="#c3a6ff">CARROUSEL · ' + (i + 1) + ' / 3</text><text font-family="sans-serif" font-size="' + FS + '" font-weight="bold" fill="#fff">' + lines.map((l, n) => '<tspan x="106" y="' + (y0 + n * LH) + '">' + esc(l) + '</tspan>').join('') + '</text>' + foot + '</svg>';
    return { svg, lines, fontSize: FS, lineHeight: LH, y0, index: i };
  });
}

/** PDF de 3 pages (Helvetica, alphabet latin). Renvoie ok:false si un caractère n'est pas pris en charge. */
export async function carouselPdf(slides: Slide[], sourceDomain = ''): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; message: string }> {
  try {
    const pdf = await PDFDocument.create();
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    for (const s of slides) {
      const page = pdf.addPage([1080, 1080]);
      page.drawRectangle({ x: 0, y: 0, width: 1080, height: 1080, color: rgb(0.95, 0.94, 1) });
      page.drawRectangle({ x: 60, y: 60, width: 960, height: 960, color: rgb(0.13, 0.09, 0.26) });
      page.drawRectangle({ x: 106, y: 957, width: 112, height: 9, color: rgb(0.76, 0.65, 1) });
      const lilac = rgb(0.76, 0.65, 1);
      page.drawText('CARROUSEL · ' + (s.index + 1) + ' / 3', { x: 106, y: 1080 - 205, size: 32, font: bold, color: lilac });
      s.lines.forEach((l, k) => {
        const cleanLine = normalizePdfText(l);
        const size = Math.min(s.fontSize, Math.floor(864 / Math.max(1, cleanLine.length * 0.88)));
        page.drawText(cleanLine, { x: 106, y: 1080 - (s.y0 + k * s.lineHeight), size, font: bold, color: rgb(1, 1, 1) });
      });
      if (s.index < 2) page.drawText('Suite', { x: 885, y: 1080 - 960, size: 30, font: bold, color: lilac });
      else if (sourceDomain) page.drawText('Source : ' + normalizePdfText(sourceDomain), { x: 106, y: 1080 - 960, size: 26, font: bold, color: lilac });
    }
    return { ok: true, bytes: await pdf.save() };
  } catch (e) {
    return { ok: false, message: 'Certains caractères du texte ne peuvent pas être rendus en PDF (alphabet latin seulement). Les diapositives restent téléchargeables en image.' };
  }
}
