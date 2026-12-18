/** Lightweight deterministic FR/EN language consistency check for generated drafts. */

const FRENCH_MARKERS = new Set([
  'le', 'la', 'les', 'des', 'une', 'un', 'dans', 'pour', 'avec', 'sur',
  'est', 'sont', 'mais', 'pas', 'plus', 'qui', 'que', 'aux', 'ces', 'cette',
  'leur', 'leurs', 'nous', 'vous', 'entreprises', 'doivent', 'selon', 'aussi',
]);

const ENGLISH_MARKERS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'have', 'has',
  'will', 'their', 'they', 'your', 'about', 'should', 'would', 'into', 'every',
  'market', 'founders', 'companies', 'team', 'updates', 'build', 'track',
]);

export type SupportedLang = 'French' | 'English' | 'Other';

export function normalizeTargetLanguage(language: string | undefined): SupportedLang {
  const raw = String(language || '').trim();
  if (/^fr(en(ch|çais))?$/i.test(raw)) return 'French';
  if (/^en(glish|glais)?$/i.test(raw)) return 'English';
  return 'Other';
}

export interface LanguageCheckResult {
  ok: boolean;
  expected: SupportedLang;
  detected: SupportedLang;
  warning: string | null;
}

export function detectLanguageMismatch(text: string, targetLanguage: string | undefined): LanguageCheckResult {
  const expected = normalizeTargetLanguage(targetLanguage);
  if (expected === 'Other') {
    return { ok: true, expected, detected: 'Other', warning: null };
  }

  const tokens = String(text || '')
    .toLowerCase()
    .match(/\p{L}{2,}/gu) || [];

  if (tokens.length < 8) {
    return { ok: true, expected, detected: expected, warning: null };
  }

  let frScore = 0;
  let enScore = 0;
  for (const token of tokens) {
    if (FRENCH_MARKERS.has(token)) frScore += 1;
    if (ENGLISH_MARKERS.has(token)) enScore += 1;
    if (/[àâçéèêëîïôùûüœ]/.test(token)) frScore += 0.5;
  }

  const detected: SupportedLang =
    frScore > enScore + 1.5 ? 'French'
      : enScore > frScore + 1.5 ? 'English'
        : expected;

  const ok = detected === expected;
  const warning = ok
    ? null
    : `Language mismatch detected: expected ${expected}, text appears to be ${detected}.`;

  return { ok, expected, detected, warning };
}
