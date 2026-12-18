import { randomUUID } from 'node:crypto';
import { db, must } from './db';
import { buildSearchBody, cloudflareImage, groqChat, jinaRead, tavilyExtract, tavilySearch } from './providers';
import { SYSTEM_DRAFT, SYSTEM_SHORTLIST, SYSTEM_SUGGEST, buildDraftPrompt, buildShortlistPrompt, buildSuggestPrompt, parseSuggestion } from './prompts';
import { checkArticle, groupArticles, type RawArticle } from './sources';
import { parseShortlist } from './shortlist';
import { checkLinks, parseDraft } from './draft';
import { readSelection, type SelectionInput } from './selection';
import { buildHistoryEntry, findDuplicate, validateApproval, type HistoryEntry } from './approval';
import { buildSlides, carouselPdf } from './carousel';
import { documentPdf } from './pdf';
import { SEARCH_WINDOW_DAYS } from './settings';
import { linksFrom, normalizeLink, splitLinks, clean } from './text';
import { decrypt } from './crypto';
import { track } from './access';
import * as li from './linkedin';
import { onAnglesReady, onNoNews, onPublishOutcome } from './notifications';

export const BAD_MODEL = 'Le modèle n’a pas produit de résultat exploitable. Relancez dans un instant.';

/** Étape 1 : lecture des pages publiques et suggestions de profil (« Voici ce que nous avons compris »). */
export async function suggestProfile(raw: { startup?: string; pitch?: string; website?: string; social?: string }) {
  const input = { startup: clean(raw.startup, 100), pitch: clean(raw.pitch, 320), website: clean(raw.website, 400), social: clean(raw.social, 1200) };
  const urls = linksFrom(input.website, input.social);
  const invalidLinks = [input.website, ...splitLinks(input.social)].filter(Boolean).some((v) => !normalizeLink(v));
  const results = urls.length ? await tavilyExtract(urls) : [];
  const sources = urls.map((url) => {
    const m = results.find((r: any) => String(r.url || '').replace(/\/$/, '') === url.replace(/\/$/, ''));
    const text = String(m?.raw_content || '').trim().slice(0, 3500);
    return text.length >= 100 ? { url, text } : null;
  }).filter(Boolean) as { url: string; text: string }[];
  const base = { input, urls, invalidLinks, sources };
  let text = '';
  if (input.startup || input.pitch || sources.length) {
    try { text = await groqChat({ system: SYSTEM_SUGGEST, user: buildSuggestPrompt(input, sources), temperature: 0.15 }); } catch { text = ''; }
  }
  return { ...parseSuggestion(text, base), consulted: sources.map((s) => s.url) };
}

async function history(profileKey: string): Promise<HistoryEntry[]> {
  const rows = must(await db().from('approved').select('entry, approved_at, run_id').eq('profile_key', profileKey).order('approved_at', { ascending: false }).limit(30), 'historique') as any[];
  return rows.map((r) => ({ ...r.entry, at: r.approved_at }));
}

export async function createRun(profileKey: string, profile: any, query: string, persist: boolean, trigger: 'manual' | 'scheduled', slotKey?: string): Promise<string> {
  const id = randomUUID();
  const ctx = { run_id: id, trigger, profile, query, slot_key: slotKey || '', persist, search_window: SEARCH_WINDOW_DAYS, started_at: new Date().toISOString() };
  void track(trigger === 'scheduled' ? 'run_scheduled' : 'run_started');
  must(await db().from('runs').insert({ id, profile_key: profileKey, trigger, status: 'running', state: { stage: 'searching', ctx }, slot_key: slotKey || null }), 'création du lancement');
  return id;
}
export async function saveState(id: string, status: string, state: any) {
  must(await db().from('runs').update({ status, state, updated_at: new Date().toISOString() }).eq('id', id), 'enregistrement');
}

/** Étapes 2 et 3 : recherche, tri des sources, sélection des angles. Durée typique : 20 à 45 s. */
export async function runSearch(run: any): Promise<{ status: 'awaiting_angle' | 'no_news' | 'failed'; message?: string }> {
  const ctx = run.state.ctx;
  const fail = async (message: string, stage: 'failed' | 'no_news' = 'failed') => {
    void track(stage === 'no_news' ? 'no_news' : 'run_failed');
    await saveState(run.id, stage, { ...run.state, stage, message });
    if (stage === 'no_news') await onNoNews(run).catch(() => {});
    return { status: stage, message };
  };
  try {
    ctx.history = await history(run.profile_key);
    const seen: string[] = ctx.trigger === 'manual' && !ctx.persist ? [] : (must(await db().from('seen_urls').select('url').eq('profile_key', run.profile_key), 'urls vues') as any[]).map((r) => r.url);
    let results: any[];
    try { results = await tavilySearch(buildSearchBody(ctx)); } catch { return fail('La recherche d’actualités est indisponible. Réessayez dans quelques minutes.'); }
    const raws: RawArticle[] = results.map((r, n) => ({
      articleId: 'art-' + (n + 1), url: String(r.url || '').trim(), title: String(r.title || '').trim(), publishedDate: r.published_date || r.publishedDate || '',
      rawContent: typeof r.raw_content === 'string' ? r.raw_content.slice(0, 12000) : '', excerpt: String(r.content || '').trim(), score: r.score === undefined ? null : r.score,
    }));
    // Économie : on ne lit par Jina que les pages qui ne sont pas déjà écartées pour une autre raison (audit, section 8).
    const probe = new Set<string>();
    const readable = raws.filter((a) => {
      const c = checkArticle({ article: a, seen, reader: null, nowMs: Date.now(), seenInRun: probe });
      return !c.reasons.some((r) => !/Aucun texte exploitable/.test(r));
    });
    const readers = new Map<string, any>();
    for (let i = 0; i < readable.length; i += 4) {
      await Promise.all(readable.slice(i, i + 4).map(async (a) => { readers.set(a.articleId, await jinaRead(a.url)); }));
    }
    const inRun = new Set<string>(), nowMs = Date.now();
    const checked = raws.map((a) => checkArticle({ article: a, seen, reader: readers.get(a.articleId) ?? null, nowMs, searchWindow: ctx.search_window, seenInRun: inRun }));
    const grouped = groupArticles(checked);
    if (!grouped.usable_count) return fail('Aucune actualité exploitable ces 30 derniers jours pour ce profil.', 'no_news');
    const promptBase = { ctx, articles: grouped.articles };
    let parsed: any = null;
    for (let attempt = 0; attempt < 2 && !(parsed && parsed.valid); attempt++) {
      const text = await groqChat({ system: SYSTEM_SHORTLIST, user: buildShortlistPrompt(promptBase), temperature: 0.2 });
      parsed = parseShortlist(promptBase, text).json;
      if (parsed.problems.includes('NO_RELEVANT_NEWS') || parsed.problems.includes('NO_FRESH_ANGLE')) break;
    }
    if (parsed.problems.includes('NO_RELEVANT_NEWS')) return fail('Aucune actualité ne concerne vraiment vos clients cette fois. Mieux vaut ne rien publier qu’un contenu forcé.', 'no_news');
    if (parsed.problems.includes('NO_FRESH_ANGLE')) return fail('Les angles trouvés ressemblent à des contenus déjà validés. Réessayez plus tard.', 'no_news');
    if (!parsed.valid) return fail(BAD_MODEL);
    const rows = parsed.articles.map((a: any) => ({ profile_key: run.profile_key, url: a.url }));
    if (rows.length) await db().from('seen_urls').upsert(rows, { onConflict: 'profile_key,url', ignoreDuplicates: true });
    await saveState(run.id, 'awaiting_angle', { stage: 'awaiting_angle', ctx, shortlist: parsed.shortlist, articles: parsed.articles });
    await onAnglesReady(run).catch(() => {});
    void track('angles_ready');
    return { status: 'awaiting_angle' };
  } catch (e: any) {
    return fail(e?.message?.startsWith('Variable') ? 'Le service n’est pas configuré.' : BAD_MODEL);
  }
}

/** Étapes 4 et 5 : choix humain, rédaction, contrôles automatiques après l'IA. */
export async function runDraft(run: any, input: SelectionInput) {
  const st = run.state;
  const sel: any = readSelection({ ctx: st.ctx, shortlist: st.shortlist, articles: st.articles }, input);
  if (sel.aborted) { await db().from('runs').delete().eq('id', run.id); return { aborted: true }; }
  if (!sel.valid) return { problems: sel.problems as string[] };
  const base: any = buildDraftPrompt({ ctx: sel.ctx, selection: sel.selection, authorizedArticles: sel.authorizedArticles });
  let parsed: any = null;
  for (let attempt = 0; attempt < 2 && !(parsed && parsed.draft_ok); attempt++) {
    const text = await groqChat({ system: SYSTEM_DRAFT, user: base.prompt, temperature: 0.6 });
    parsed = parseDraft(base, text).json;
  }
  if (!parsed.draft_ok) return { problems: ['Le brouillon n’a pas passé les contrôles : ' + parsed.problems.join(' ')] };
  const checked = checkLinks(parsed).json;
  const next: any = { ...st, stage: 'awaiting_approval', selection: sel.selection, draft: checked.draft, spec: base.spec, authorizedUrls: base.authorizedUrls, evidence: base.evidence, link_check: checked.link_check, review_warnings: checked.review_warnings || [] };
  delete next.authorizedArticles;
  if (sel.selection.format === 'LinkedIn post + image') {
    try {
      const b64 = await cloudflareImage(checked.draft.assetInstructions);
      if (b64) {
        await db().from('assets').delete().eq('run_id', run.id).eq('kind', 'image');
        must(await db().from('assets').insert({ run_id: run.id, kind: 'image', mime: b64.startsWith('iVBOR') ? 'image/png' : 'image/jpeg', filename: b64.startsWith('iVBOR') ? 'visuel.png' : 'visuel.jpg', data_b64: b64 }), 'image');
        next.image_status = 'generated';
      } else next.image_status = 'failed';
    } catch { next.image_status = 'failed'; }
  }
  if (base.spec.pdf) {
    const pdf = await documentPdf(checked.draft.title, checked.draft.draftText, checked.draft.sources, sel.selection.format === 'One-pager PDF');
    next.pdf_status = pdf.ok ? 'ok' : 'failed'; next.pdf_message = pdf.ok ? '' : pdf.message;
  }
  await saveState(run.id, 'awaiting_approval', next);
  void track('draft_ready');
  return { ok: true };
}

/** Étape 6 : validation humaine du texte final, contrôles, fabrication des fichiers. */
export async function runApprove(run: any, finalText: string) {
  const st = run.state;
  const approval = validateApproval(st, finalText);
  const blocked = [...approval.blocked];
  if (!blocked.length) {
    const entry = buildHistoryEntry(st.draft, st.selection.angle.hook, finalText, run.id);
    const dup = findDuplicate(await history(run.profile_key), entry);
    if (dup) blocked.push(dup);
    else {
      const next: any = { ...st, stage: 'approved', approval: { ...approval, ok: true, blocked: [] }, final_text: finalText };
      const domain = (() => { try { return new URL(st.authorizedUrls[0]).hostname.replace(/^www\./, ''); } catch { return ''; } })();
      const fmt = st.draft.format;
      await db().from('assets').delete().eq('run_id', run.id).neq('kind', 'image');
      if (fmt === 'LinkedIn carousel') {
        const slides = buildSlides(finalText, domain);
        next.slides = slides.map((s) => s.svg);
        const pdf = await carouselPdf(slides, domain);
        if (pdf.ok) must(await db().from('assets').insert({ run_id: run.id, kind: 'carousel_pdf', mime: 'application/pdf', filename: 'carrousel-linkedin.pdf', data_b64: Buffer.from(pdf.bytes).toString('base64') }), 'pdf');
        else next.carousel_pdf_message = pdf.message;
      } else if (st.spec.pdf) {
        const pdf = await documentPdf(st.draft.title, finalText, st.draft.sources, fmt === 'One-pager PDF');
        if (!pdf.ok) { blocked.push(pdf.message); }
        else must(await db().from('assets').insert({ run_id: run.id, kind: 'document_pdf', mime: 'application/pdf', filename: 'fiche.pdf', data_b64: Buffer.from(pdf.bytes).toString('base64') }), 'pdf');
      }
      if (!blocked.length) {
        must(await db().from('approved').upsert({ profile_key: run.profile_key, run_id: run.id, entry: entry }, { onConflict: 'run_id' }), 'historique');
        await saveState(run.id, 'approved', next);
        void track('approved');
        return { ok: true, blocked: [] as string[] };
      }
    }
  }
  return { ok: false, blocked };
}

export async function discardRun(run: any) { void track('discarded'); await db().from('runs').delete().eq('id', run.id); }

/** Publication LinkedIn : seulement un lancement approuvé, une seule fois par version, jamais en automatique. */
export async function publishRun(run: any, carnet: any) {
  if (carnet?.profile?.is_demo) throw new Error('Compte démo : la publication LinkedIn reste simulée, rien n’est publié.');
  const st = run.state;
  if (run.status !== 'approved' || !st.approval?.ok) throw new Error('Validez le contenu avant de publier.');
  const fmt = st.draft.format;
  if (!['LinkedIn post', 'LinkedIn post + image', 'LinkedIn carousel'].includes(fmt)) throw new Error('Ce format ne se publie pas sur LinkedIn : utilisez la remise manuelle.');
  const l = carnet.linkedin;
  if (!l?.token || !l?.sub) throw new Error('Connectez d’abord votre compte LinkedIn.');
  if (l.expires_at && Date.parse(l.expires_at) < Date.now()) throw new Error('La connexion LinkedIn a expiré : reconnectez votre compte.');
  const claim = await db().from('publications').insert({ run_id: run.id, version: st.approval.version });
  if (claim.error) throw new Error('Cette version a déjà été publiée (ou une publication est en cours).');
  try {
    const token = decrypt(l.token);
    const text = fmt === 'LinkedIn carousel' ? String(st.draft.title) : String(st.final_text);
    let postId = '';
    if (fmt === 'LinkedIn post') postId = await li.publishText(token, l.sub, text);
    else {
      const kind = fmt === 'LinkedIn carousel' ? 'carousel_pdf' : 'image';
      let a = must(await db().from('assets').select('data_b64, mime').eq('run_id', run.id).eq('kind', kind).maybeSingle(), 'fichier') as any;
      if (!a && fmt === 'LinkedIn carousel') {
        const domain = st.selection?.angle?.articleRefs?.[0]?.sourceDomain || '';
        const pdf = await carouselPdf(buildSlides(st.final_text, domain), domain);
        if (pdf.ok) {
          const data_b64 = Buffer.from(pdf.bytes).toString('base64');
          await db().from('assets').insert({ run_id: run.id, kind: 'carousel_pdf', mime: 'application/pdf', filename: 'carrousel-linkedin.pdf', data_b64 });
          a = { data_b64, mime: 'application/pdf' };
        }
      }
      if (!a) throw new Error('Le fichier à publier est introuvable.');
      const bytes = Uint8Array.from(Buffer.from(a.data_b64, 'base64'));
      postId = fmt === 'LinkedIn carousel' ? await li.publishDocument(token, l.sub, text, bytes, st.draft.title) : await li.publishImage(token, l.sub, text, bytes, a.mime, st.draft.assetInstructions || st.draft.title);
    }
    await db().from('publications').update({ post_id: postId }).eq('run_id', run.id).eq('version', st.approval.version);
    await saveState(run.id, 'published', { ...st, stage: 'published', post_id: postId });
    await onPublishOutcome(run, carnet, { ok: true, postId }).catch(() => {});
    void track('published');
    return { postId };
  } catch (e) {
    await db().from('publications').delete().eq('run_id', run.id).eq('version', st.approval.version); // permet de réessayer après un échec
    await onPublishOutcome(run, carnet, { ok: false, error: e instanceof Error ? e.message : 'Erreur de publication LinkedIn' }).catch(() => {});
    throw e;
  }
}

/** Vue envoyée au navigateur : sans texte brut des articles ni données internes. */
export function publicView(run: any) {
  const s = run.state || {};
  return {
    id: run.id, status: run.status, stage: s.stage, message: s.message || '', trigger: run.trigger, created_at: run.created_at,
    startup_name: s.ctx?.profile?.startup_name || '',
    shortlist: s.shortlist, articles: (s.articles || []).map((a: any) => ({ articleId: a.articleId, title: a.title, url: a.url, domain: a.domain, publishedDate: a.publishedDate, dateStatus: a.dateStatus })),
    selection: s.selection ? { angleLabel: s.selection.angleLabel, format: s.selection.format, language: s.selection.language, doubtfulIds: s.selection.doubtfulIds } : null,
    draft: s.draft ? { title: s.draft.title, format: s.draft.format, language: s.draft.language, draftText: s.draft.draftText, assetInstructions: s.draft.assetInstructions, sources: s.draft.sources } : null,
    review_warnings: s.review_warnings || [], link_check: s.link_check || null,
    image_status: s.image_status || null, pdf_status: s.pdf_status || null, pdf_message: s.pdf_message || '',
    approval: s.approval ? { ok: s.approval.ok, version: s.approval.version } : null, final_text: s.final_text || '', slides: s.slides || null,
    carousel_pdf_message: s.carousel_pdf_message || '', post_id: s.post_id || '',
  };
}
