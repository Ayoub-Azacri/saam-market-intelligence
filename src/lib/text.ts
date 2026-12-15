export function normalizeLink(value: unknown): string {
  const raw = String(value || '').trim();
  const parts = raw.match(/^(?:https?:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/[^\s?#<>"\\]*)?(?:[?#][^\s]*)?$/i);
  if (!parts) return '';
  const host = parts[1].toLowerCase();
  if (!/\.[a-z]{2,63}$/.test(host) || /\.(?:local|localhost|internal|test|invalid|example|onion|lan|home|corp)$/.test(host)) return '';
  const path = parts[2] || '';
  if (/%(?:0[0-9a-f]|1[0-9a-f]|7f|2f|5c)/i.test(path)) return '';
  const scheme = /^http:\/\//i.test(raw) ? 'http://' : 'https://';
  return scheme + host + path;
}
export const splitLinks = (text: unknown): string[] => String(text || '').trim().split(/[\s,;]+/).filter(Boolean);
export const linksFrom = (website: unknown, social: unknown): string[] =>
  [...new Set([website, ...splitLinks(social)].map(normalizeLink).filter(Boolean))].slice(0, 4);

/** Ligne propre : sans caractères de contrôle ni chevrons, espaces réduits, longueur bornée. */
export const clean = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

export const esc = (value: unknown): string =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** Pseudo-texte (azerty, test, aaaa...) : refusé avant tout appel payant. */
export function unreadable(value: unknown): boolean {
  const raw = String(value || '').trim();
  if (!raw) return false;
  const folded = raw.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const words = folded.match(/\p{L}+/gu) || [];
  if (!words.length) return true;
  return words.every(
    (word) =>
      /^(?:test\d*|asdf.*|qwerty.*|azerty.*|zxcv.*|sd[fgh].*|jkl.*|blabla.*|xxx.*|lorem|ipsum|(.)\1{3,})$/u.test(word) ||
      (/^[a-z]{6,}$/.test(word) && !/[aeiouy]/.test(word)),
  );
}

/** Rejette les adresses de profils personnels : le site ne lit que des pages d'entreprise. */
export function isPersonalProfile(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (/(^|\.)linkedin\.com$/.test(host)) return !/^\/(company|school|showcase)\//i.test(u.pathname);
    return false;
  } catch {
    return false;
  }
}
