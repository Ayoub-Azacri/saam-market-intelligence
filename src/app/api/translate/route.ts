import { NextRequest, NextResponse } from 'next/server';
import { limitIp } from '@/lib/access';
import {
  MAX_TRANSLATE_BATCH,
  MAX_TRANSLATE_CHARS_PER_ITEM,
  MAX_TRANSLATE_TOTAL_CHARS,
  translateWithDeepl,
} from '@/lib/deepl';
import { UI_LOCALES, type UiLocale } from '@/lib/i18n';

export const maxDuration = 20;

function isUiLocale(value: unknown): value is UiLocale {
  return UI_LOCALES.some((item) => item.code === value);
}

export async function POST(req: NextRequest) {
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite === 'cross-site') {
    return NextResponse.json({ error: 'Origine non autorisée.' }, { status: 403 });
  }

  const limited = await limitIp(req, 'translate', 40);
  if (limited) return limited;

  try {
    const body = (await req.json().catch(() => null)) as { target?: unknown; texts?: unknown } | null;
    if (!body || !isUiLocale(body.target) || !Array.isArray(body.texts)) {
      return NextResponse.json({ error: 'Paramètres de traduction invalides.' }, { status: 400 });
    }

    const texts: string[] = [];
    let totalChars = 0;
    for (const raw of body.texts.slice(0, MAX_TRANSLATE_BATCH)) {
      const clean = typeof raw === 'string' ? raw.slice(0, MAX_TRANSLATE_CHARS_PER_ITEM) : '';
      if (totalChars + clean.length > MAX_TRANSLATE_TOTAL_CHARS) break;
      totalChars += clean.length;
      texts.push(clean);
    }

    const result = await translateWithDeepl(texts, body.target);
    return NextResponse.json({
      translations: result.translations,
      cachedCount: result.cachedCount,
      apiCount: result.apiCount,
      provider: process.env.DEEPL_API_KEY ? 'deepl' : 'fallback',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur de traduction.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
