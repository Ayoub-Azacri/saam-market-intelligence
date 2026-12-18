import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const MAP: Record<string, string> = {
  '’': "'", '‘': "'", '“': '"', '”': '"',
  '–': '-', '—': '-', '‑': '-', '‐': '-', '−': '-',
  '•': '-', '‣': '-', '▪': '-', '▸': '-', '✦': '*', '★': '*',
  '→': '->', '←': '<-', '↔': '<->', '✓': '[OK]', '✔': '[OK]',
  '\u00a0': ' ', '\u202f': ' ', '\u2009': ' ', '…': '...',
  '\u200b': '', '\u200c': '', '\u200d': '', '\ufeff': '',
};
export const normalizePdfText = (s: string) => Array.from(s).map((c) => MAP[c] ?? c).join('');
const norm = normalizePdfText;

export type PdfResult = { ok: true; bytes: Uint8Array; pages: number } | { ok: false; message: string };

/** Fiche PDF A4 : titre, texte validé, sources. `onePage` refuse un texte qui dépasse une page. */
export async function documentPdf(title: string, body: string, sources: { claim: string; url: string }[], onePage: boolean): Promise<PdfResult> {
  try {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const W = 595, H = 842, M = 48, maxW = W - 2 * M;
    let page = pdf.addPage([W, H]);
    let y = H - M;
    const line = (text: string, f = font, size = 10, color = rgb(0.1, 0.1, 0.15)) => {
      const words = norm(text).split(/\s+/);
      let cur = '';
      const flush = () => {
        if (y < M + size) { page = pdf.addPage([W, H]); y = H - M; }
        page.drawText(cur, { x: M, y, size, font: f, color });
        y -= size * 1.4; cur = '';
      };
      if (!text.trim()) { y -= size * 0.8; return; }
      for (const w of words) {
        const next = cur ? cur + ' ' + w : w;
        if (f.widthOfTextAtSize(next, size) > maxW && cur) { flush(); cur = w; } else cur = next;
      }
      if (cur) flush();
    };
    line(title, bold, 18); y -= 6;
    body.split(/\r?\n/).forEach((l) => line(l));
    y -= 8; line('Sources', bold, 11);
    sources.forEach((s, i) => line(`${i + 1}. ${s.claim.slice(0, 110)} - ${s.url}`, font, 8));
    const bytes = await pdf.save();
    const check = await PDFDocument.load(bytes);
    const pages = check.getPageCount();
    if (onePage && pages > 1) return { ok: false, message: 'Le texte dépasse une page : raccourcissez-le pour obtenir une fiche d’une page.' };
    return { ok: true, bytes, pages };
  } catch {
    return { ok: false, message: 'Certains caractères du texte ne peuvent pas être rendus en PDF (alphabet latin seulement).' };
  }
}
