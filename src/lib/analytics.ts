import { FORMAT_LABELS } from './settings';

export type AnalyticsRunRow = {
  id: string;
  status: string;
  created_at: string;
  updated_at?: string | null;
  state?: any;
};

export type AnalyticsFeedbackRow = {
  rating?: string | null;
  created_at?: string | null;
};

export type AnalyticsSummary = {
  days: number;
  totals: {
    runs: number;
    generated: number;
    validated: number;
    published: number;
    avgValidationMinutes: number | null;
  };
  weekly: { weekKey: string; label: string; generated: number; validated: number; published: number }[];
  formats: { format: string; label: string; count: number }[];
  topSources: { domain: string; url: string; count: number }[];
  timeSaved: { oui: number; unPeu: number; non: number; total: number };
};

function isoWeekKey(date: Date): { key: string; label: string } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - day + 1); // Lundi de la semaine
  const key = d.toISOString().slice(0, 10);
  const label = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
  return { key, label };
}

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/** Agrège les données internes d'un profil sur la fenêtre demandée (7, 30 ou 90 jours). */
export function computeAnalytics(
  runs: AnalyticsRunRow[],
  feedbackRows: AnalyticsFeedbackRow[],
  days = 30,
  now = new Date()
): AnalyticsSummary {
  const safeDays = days === 7 || days === 90 ? days : 30;
  const cutoffMs = now.getTime() - safeDays * 86400 * 1000;

  const filteredRuns = (runs || []).filter((r) => {
    const t = Date.parse(r.created_at || '');
    return Number.isFinite(t) && t >= cutoffMs;
  });

  let generated = 0;
  let validated = 0;
  let published = 0;
  const validationDurations: number[] = [];
  const weekMap = new Map<string, { weekKey: string; label: string; generated: number; validated: number; published: number }>();
  const formatMap = new Map<string, number>();
  const sourceMap = new Map<string, { domain: string; url: string; count: number }>();

  for (const r of filteredRuns) {
    const isGen = ['awaiting_approval', 'approved', 'published'].includes(r.status);
    const isVal = ['approved', 'published'].includes(r.status);
    const isPub = r.status === 'published';
    if (isGen) generated++;
    if (isVal) validated++;
    if (isPub) published++;

    const created = new Date(r.created_at);
    const wk = isoWeekKey(created);
    const bucket = weekMap.get(wk.key) || { weekKey: wk.key, label: wk.label, generated: 0, validated: 0, published: 0 };
    if (isGen) bucket.generated++;
    if (isVal) bucket.validated++;
    if (isPub) bucket.published++;
    weekMap.set(wk.key, bucket);

    if (isVal && r.updated_at) {
      const diffMin = (Date.parse(r.updated_at) - Date.parse(r.created_at)) / 60000;
      if (Number.isFinite(diffMin) && diffMin >= 0 && diffMin <= 60 * 24 * 30) {
        validationDurations.push(diffMin);
      }
    }

    const fmt = r.state?.draft?.format || r.state?.selection?.format;
    if (fmt && isGen) {
      formatMap.set(fmt, (formatMap.get(fmt) || 0) + 1);
    }

    const srcs: { url?: string }[] = Array.isArray(r.state?.draft?.sources)
      ? r.state.draft.sources
      : Array.isArray(r.state?.articles)
        ? r.state.articles
        : [];
    const seenDomainsInRun = new Set<string>();
    for (const s of srcs) {
      if (!s?.url) continue;
      const domain = hostOf(s.url);
      if (!domain || seenDomainsInRun.has(domain)) continue;
      seenDomainsInRun.add(domain);
      const existing = sourceMap.get(domain);
      if (existing) existing.count++;
      else sourceMap.set(domain, { domain, url: s.url, count: 1 });
    }
  }

  const weekly = [...weekMap.values()].sort((a, b) => a.weekKey.localeCompare(b.weekKey));
  const formats = [...formatMap.entries()]
    .map(([format, count]) => ({ format, label: FORMAT_LABELS[format] || format, count }))
    .sort((a, b) => b.count - a.count);
  const topSources = [...sourceMap.values()].sort((a, b) => b.count - a.count).slice(0, 8);

  const avgValidationMinutes = validationDurations.length
    ? Math.round(validationDurations.reduce((acc, v) => acc + v, 0) / validationDurations.length)
    : null;

  const filteredFb = (feedbackRows || []).filter((f) => {
    if (!f.created_at) return true;
    const t = Date.parse(f.created_at);
    return !Number.isFinite(t) || t >= cutoffMs;
  });
  let oui = 0;
  let unPeu = 0;
  let non = 0;
  for (const f of filteredFb) {
    if (f.rating === 'oui') oui++;
    else if (f.rating === 'un-peu') unPeu++;
    else if (f.rating === 'non') non++;
  }

  return {
    days: safeDays,
    totals: { runs: filteredRuns.length, generated, validated, published, avgValidationMinutes },
    weekly,
    formats,
    topSources,
    timeSaved: { oui, unPeu, non, total: oui + unPeu + non },
  };
}
