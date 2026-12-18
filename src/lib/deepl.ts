import type { UiLocale } from '@/lib/i18n';

export const DEEPL_TARGET_MAP: Record<UiLocale, string> = {
  fr: 'FR',
  en: 'EN',
  es: 'ES',
  it: 'IT',
  de: 'DE',
};

export const MAX_TRANSLATE_BATCH = 60;
export const MAX_TRANSLATE_CHARS_PER_ITEM = 1200;
export const MAX_TRANSLATE_TOTAL_CHARS = 12000;
const MAX_CACHE_ENTRIES = 2500;

const memoryCache = new Map<string, string>();

export function resolveDeeplEndpoint(apiKey: string): string {
  return apiKey.trim().endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate';
}

export function clearDeeplCache() {
  memoryCache.clear();
}

function setCache(key: string, value: string) {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey !== undefined) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, value);
}

export async function translateWithDeepl(
  texts: string[],
  target: UiLocale,
  opts?: { apiKey?: string; fetchImpl?: typeof fetch },
): Promise<{ translations: string[]; cachedCount: number; apiCount: number }> {
  if (texts.length === 0) return { translations: [], cachedCount: 0, apiCount: 0 };
  if (target === 'fr') return { translations: [...texts], cachedCount: texts.length, apiCount: 0 };

  const targetLang = DEEPL_TARGET_MAP[target];
  const results = new Array<string>(texts.length);
  const missingTexts: string[] = [];
  const missingIndices: number[] = [];
  let cachedCount = 0;

  for (let i = 0; i < texts.length; i++) {
    const item = texts[i];
    if (!item || !item.trim()) {
      results[i] = item;
      cachedCount++;
      continue;
    }
    const cacheKey = `${targetLang}:${item}`;
    const hit = memoryCache.get(cacheKey);
    if (hit !== undefined) {
      results[i] = hit;
      cachedCount++;
    } else {
      missingTexts.push(item);
      missingIndices.push(i);
    }
  }

  if (missingTexts.length === 0) {
    return { translations: results, cachedCount, apiCount: 0 };
  }

  const apiKey = (opts?.apiKey ?? process.env.DEEPL_API_KEY ?? '').trim();
  if (!apiKey) {
    for (let j = 0; j < missingIndices.length; j++) {
      results[missingIndices[j]] = missingTexts[j];
    }
    return { translations: results, cachedCount, apiCount: 0 };
  }

  const endpoint = resolveDeeplEndpoint(apiKey);
  const fetcher = opts?.fetchImpl ?? fetch;
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `DeepL-Auth-Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: missingTexts,
      source_lang: 'FR',
      target_lang: targetLang,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    throw new Error(`DeepL API error (${response.status})`);
  }

  const json = (await response.json()) as { translations?: Array<{ text: string }> };
  const translated = json.translations || [];

  for (let j = 0; j < missingIndices.length; j++) {
    const out = translated[j]?.text ?? missingTexts[j];
    results[missingIndices[j]] = out;
    setCache(`${targetLang}:${missingTexts[j]}`, out);
  }

  return { translations: results, cachedCount, apiCount: missingTexts.length };
}
