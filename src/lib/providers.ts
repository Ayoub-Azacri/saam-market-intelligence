/** Appels aux fournisseurs externes. Les clés viennent uniquement de l'environnement (jamais du code). */
// En développement uniquement : *_URL redirige un fournisseur vers un faux serveur (scripts/dev/mock-providers.mjs).
const TAVILY = () => process.env.TAVILY_URL || 'https://api.tavily.com';
const JINA = () => process.env.JINA_URL || 'https://r.jina.ai';
const GROQ = () => process.env.GROQ_URL || 'https://api.groq.com';
const MISTRAL = () => process.env.MISTRAL_URL || 'https://api.eu.mistral.ai';
const CLOUDFLARE = () => process.env.CLOUDFLARE_URL || 'https://api.cloudflare.com';
const env = (name: string, required = true): string => {
  const v = process.env[name] || '';
  if (!v && required) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
};

async function http(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 30000);
  try { return await fetch(url, { ...init, signal: ctrl.signal }); } finally { clearTimeout(t); }
}

/** Nouvelle tentative unique sur erreur réseau ou 5xx, jamais sur 429 (quota) : évite de doubler le coût d'un échec. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e: any) {
    if (e?.status === 429 || e?.status === 401 || e?.status === 400) throw e;
    await new Promise((r) => setTimeout(r, 800));
    return fn();
  }
}
class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

/** Port du corps de requête du nœud « 2. Search news (Tavily) ». */
export function buildSearchBody(ctx: { profile: any; query: string; search_window: number }) {
  const profile = ctx.profile;
  const topics = String(profile.topics || '').split(/[,;\n]+/).map((t: string) => t.trim()).filter(Boolean).slice(0, 3);
  const sector = String(profile.industry || '').replace(/^(logiciel|plateforme|software)\s+/i, '');
  const keywords = (profile.keywords || []).map((v: unknown) => String(v).trim()).filter(Boolean);
  const normalize = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const primary = topics[0] || '';
  const keyWords = (v: string) => new Set(normalize(v).match(/\p{L}{3,}/gu)?.map((w) => w.replace(/s$/, '')) || []);
  const core = keyWords(primary);
  const overlap = keywords.find((k: string) => [...keyWords(k)].some((w) => core.has(w)));
  const subject = primary.length >= 24 ? primary
    : overlap && overlap.length > primary.length ? overlap
    : primary && keywords.length ? primary + ' ' + keywords[0]
    : primary || keywords[0] || sector || ctx.query;
  const query = [subject, /^(French|Français)$/i.test(profile.language) ? 'actualités' : 'news'].filter(Boolean).join(' ').slice(0, 350);
  return {
    query, topic: 'news',
    start_date: new Date(Date.now() - ctx.search_window * 86400000).toISOString().slice(0, 10),
    max_results: 12,
    exclude_domains: ['tavily.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'youtube.com'],
    include_answer: false, search_depth: 'advanced', include_raw_content: 'text',
  };
}

export async function tavilySearch(body: unknown): Promise<any[]> {
  return withRetry(async () => {
    const r = await http(TAVILY() + '/search', { method: 'POST', timeoutMs: 30000, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env('TAVILY_API_KEY') }, body: JSON.stringify(body) });
    if (!r.ok) throw new ApiError('Recherche indisponible (' + r.status + ')', r.status);
    const j = await r.json();
    return Array.isArray(j.results) ? j.results : [];
  });
}

export async function tavilyExtract(urls: string[]): Promise<any[]> {
  if (!urls.length) return [];
  const r = await http(TAVILY() + '/extract', { method: 'POST', timeoutMs: 15000, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env('TAVILY_API_KEY') }, body: JSON.stringify({ urls, extract_depth: 'basic', format: 'text', timeout: 10 }) });
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j.results) ? j.results : [];
}

/** Lecture d'une page par Jina Reader ; renvoie null en cas d'échec (le texte Tavily prend alors le relais, et c'est journalisé par l'appelant). */
export async function jinaRead(url: string): Promise<{ publishedTime?: string; text?: string; content?: string; title?: string } | null> {
  if (!url.startsWith('https://')) return null;
  try {
    const headers: Record<string, string> = { Accept: 'application/json', 'X-Return-Format': 'text' };
    if (process.env.JINA_API_KEY) headers.Authorization = 'Bearer ' + process.env.JINA_API_KEY;
    const r = await http(JINA() + '/' + url, { headers, timeoutMs: 20000 });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.code === 429 ? null : j?.data || null;
  } catch { return null; }
}

export interface LlmConfig {
  provider: 'groq' | 'mistral_eu';
  endpoint: string;
  apiKey: string;
  model: string;
}

export function resolveLlmConfig(): LlmConfig {
  const provider = (process.env.LLM_PROVIDER || 'groq').toLowerCase() === 'mistral_eu' ? 'mistral_eu' : 'groq';
  if (provider === 'mistral_eu') {
    return {
      provider: 'mistral_eu',
      endpoint: MISTRAL() + '/v1/chat/completions',
      apiKey: env('MISTRAL_API_KEY'),
      model: process.env.MISTRAL_MODEL || 'mistral-small-latest',
    };
  }
  return {
    provider: 'groq',
    endpoint: GROQ() + '/openai/v1/chat/completions',
    apiKey: env('GROQ_API_KEY'),
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  };
}

export async function groqChat(opts: { system: string; user: string; temperature: number; model?: string }): Promise<string> {
  return withRetry(async () => {
    const cfg = resolveLlmConfig();
    const r = await http(cfg.endpoint, {
      method: 'POST', timeoutMs: 55000,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.apiKey },
      body: JSON.stringify({ model: opts.model || cfg.model, temperature: opts.temperature, messages: [{ role: 'system', content: opts.system }, { role: 'user', content: opts.user }] }),
    });
    if (!r.ok) throw new ApiError('Le modèle de langage est indisponible (' + r.status + ')', r.status);
    const j = await r.json();
    return String(j?.choices?.[0]?.message?.content || '');
  });
}

export async function cloudflareImage(prompt: string): Promise<string> {
  const r = await http(`${CLOUDFLARE()}/client/v4/accounts/${env('CLOUDFLARE_ACCOUNT_ID')}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
    method: 'POST', timeoutMs: 60000,
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env('CLOUDFLARE_API_TOKEN') },
    body: JSON.stringify({ prompt: prompt + ' Editorial illustration, no text, no logos.', steps: 4 }),
  });
  if (!r.ok) throw new ApiError('Le service d’image est indisponible (' + r.status + ')', r.status);
  const j = await r.json();
  return typeof j?.result?.image === 'string' ? j.result.image : '';
}
