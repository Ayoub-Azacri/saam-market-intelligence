export function cleanText(value: unknown): string {
  return String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
const STOP = new Set('avec pour dans sont votre notre cette vous plus nous leur mais sans chez les des une aux par sur the and for that with from this how your about'.split(' '));
export function tokens(value: unknown): string[] {
  return [...new Set(cleanText(value).split(' ').filter((w) => w && !STOP.has(w)))].sort();
}
export function alike(a: string[], b: string[]): boolean {
  const A = new Set(a), B = new Set(b);
  const n = [...A].filter((x) => B.has(x)).length;
  return n >= 3 && n / (A.size + B.size - n) >= 0.67;
}
export function sameAngle(a: unknown, b: unknown): boolean {
  return !!cleanText(a) && (cleanText(a) === cleanText(b) || alike(tokens(a), tokens(b)));
}
