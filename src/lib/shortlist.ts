// @ts-nocheck
// Port fidèle d'un nœud de code du workflow n8n « Founder Post Agent · Carnet éditorial (VF) » du 20/11/2026.
// Les règles et les prompts sont repris tels quels : les modifier doit passer par les tests (tests/*.test.ts).
export function parseShortlist(base0, text) {
const __r = (() => {
const base = base0;
const ctx = base.ctx;
const usable = base.articles.filter((a) => a.eligible);
const byId = {};
usable.forEach((a) => { byId[a.articleId] = a; });
const problems = [];
let parsed = null;
const raw = String(text || '');
try {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  const payload = raw.slice(s,e+1);
  try { parsed=JSON.parse(payload); }
  catch { parsed=JSON.parse(payload.replace(/(\}\s*\]\s*\}\s*,\s*)("label"\s*:)/g,'$1{$2')); }
} catch (err) { problems.push('Model output is not valid JSON'); }
if (Array.isArray(parsed?.stories) && !parsed.stories.length && Array.isArray(parsed.angles) && !parsed.angles.length) {
  return { json: { ctx, valid: false, problems: ['NO_RELEVANT_NEWS'], shortlist: { stories: [], angles: [] }, articles: [] } };
}
let stories = [];
const angles = [];
if (parsed) {
  const maxStories = usable.length === 1 ? 1 : 2;
  const seenIds = {};
  (Array.isArray(parsed.stories) ? parsed.stories : []).forEach((s) => {
    if (!s || !byId[s.articleId]) { problems.push('Invented article id in stories: ' + (s && s.articleId)); return; }
    if (seenIds[s.articleId]) return;
    seenIds[s.articleId] = true;
    stories.push(s);
  });
  if (stories.length > maxStories) stories = stories.slice(0, maxStories);
  if (!stories.length) problems.push('No valid shortlisted story');
  const shortIds = {};
  stories.forEach((s) => { shortIds[s.articleId] = true; });
  const rawAngles = Array.isArray(parsed.angles) ? parsed.angles : [];
  ['A', 'B', 'C'].forEach((label) => {
    const a = rawAngles.find((x) => x && x.label === label);
    if (!a) return;
    const good = [];
    (Array.isArray(a.articleRefs) ? a.articleRefs : []).forEach((r) => {
      if (!r || !byId[r.articleId]) { problems.push('Angle ' + label + ' cites an invented article id: ' + (r && r.articleId)); return; }
      if (!shortIds[r.articleId] || good.some(ref => ref.articleId === r.articleId)) return;
      const art = byId[r.articleId];
      good.push({ articleId: art.articleId, title: art.title, url: art.url, domain: art.domain, publishedDate: art.publishedDate, dateStatus: art.dateStatus, textSource: art.textSource, explanation: String(r.explanation || '') });
    });
    if (!good.length) return;
    angles.push({ label: label, hook: String(a.hook || ''), stance: String(a.stance || ''), articleRefs: good });
  });
}
stories = stories.map((s) => {
  const art = byId[s.articleId];
  return { articleId: s.articleId, headline: String(s.headline || art.title), summary: String(s.summary || ''), doubts: String(s.doubts || ''), title: art.title, url: art.url, domain: art.domain, publishedDate: art.publishedDate, dateStatus: art.dateStatus };
});
const allowedFormats = ["LinkedIn post", "LinkedIn post + image", "LinkedIn carousel", "Blog article", "Newsletter", "One-pager PDF"];
const candidate = parsed?.formatRecommendation;
const completeReason = value => {
 const text=String(value??'').trim().replace(/\s+/g,' ');
 const match=text.match(/^.{1,169}?[.!?](?=\s|$)/);
 return match ? match[0] : '';
};
const reason=completeReason(candidate?.reason);
const formatRecommendation = allowedFormats.includes(candidate?.format)
  ? {format:candidate.format,reason}
  : null;
function clean(value) {
  return String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function tokens(value) {
  const stop=new Set('avec pour dans sont votre notre cette vous plus nous leur mais sans chez les des une aux par sur the and for that with from this how your about'.split(' '));
  return [...new Set(clean(value).split(' ').filter(w=>w && !stop.has(w)))].sort();
}
function alike(a,b) {
  const A=new Set(a), B=new Set(b);
  const n=[...A].filter(x=>B.has(x)).length;
  return n>=3 && n/(A.size+B.size-n)>=0.67;
}
function sameAngle(a,b) {
  return !!clean(a) && (clean(a)===clean(b) || alike(tokens(a),tokens(b)));
}
const rawAngleCount=angles.filter(a=>a.hook.trim()).length;
let historyMatches=0;
const fresh=[];
for(const a of angles) {
 const namedOffer=t=>[...String(t||'').toLowerCase().matchAll(/(allemand|anglais|français|espagnol|italien) médical/gu)].map(m=>m[1]);
 const offer=namedOffer(ctx.profile.positioning);
 if(offer.length && namedOffer(a.hook+' '+a.stance).some(lang=>!offer.includes(lang))) continue;
 if (!(ctx.trigger === 'manual' && !ctx.persist) && (ctx.history||[]).some(h=>sameAngle(a.hook,h.angle)||sameAngle(a.hook,h.title))) {historyMatches++;continue;}
 if(!a.hook.trim() || fresh.some(b=>sameAngle(a.hook,b.hook))) continue;
 fresh.push(a);
}
angles.splice(0,angles.length,...fresh);
if (!angles.length && !problems.length) problems.push(historyMatches && historyMatches===rawAngleCount ? 'NO_FRESH_ANGLE' : 'No usable angle');
const used = {};
angles.forEach((a) => a.articleRefs.forEach((r) => { used[r.articleId] = true; }));
const articles = usable.filter((a) => used[a.articleId]);
return { json: { ctx: ctx, valid: problems.length === 0, problems: problems, shortlist: { stories: stories, angles: angles, formatRecommendation }, articles: articles } };
})();

// CLAIMS_V2: strip legal-compliance, sanction and tax-benefit promises the model adds despite the rules
try {
  const one = Array.isArray(__r) ? (__r[0] || {}) : __r;
  const S = one && one.json && one.json.shortlist;
  if (S && Array.isArray(S.angles)) {
    const pats = [
      /(?:la\s+)?conformité\s+(?:légale|réglementaire)\s*(?:\([^)]*\))?\s*et\s+/gi,
      /,?\s*(?:et\s+)?(?:de\s+|à\s+)?(?:rester|être|se mettre|se rendre)\s+(?:en\s+)?conformes?\b[^,.;]*/gi,
      /,?\s*(?:et\s+)?(?:de\s+|à\s+)?(?:se\s+)?conformer\b[^,.;]*/gi,
      /,?\s*(?:et\s+)?(?:d'|d’)?évit(?:er|ez)\s+(?:les\s+|des\s+)?(?:sanctions|amendes|pénalités)\b[^,.;]*/gi,
      /,?\s*(?:et\s+)?(?:en\s+)?maximis\w*\s+[^,.;]*fiscal\w*[^,.;]*/gi,
      /,?\s*(?:et\s+)?[^,.;]*(?:avantages?|déductions?|réductions?)\s+fiscal\w*[^,.;]*/gi
    ];
    // Correction par rapport au workflow n8n : l'espace avant « : ; ! ? » est correct en français et n'est plus supprimé,
    // et la note n'est ajoutée que si une promesse a réellement été retirée.
    const hit = t => pats.some(re => new RegExp(re.source, 'i').test(String(t || '')));
    const clean = t => { let s = String(t || ''); for (const re of pats) s = s.replace(re, ''); return s.replace(/\s+([.,])/g, '$1').replace(/\s{2,}/g, ' ').trim(); };
    S.angles = S.angles.map(a => {
      const removed = hit(a.hook) || hit(a.stance);
      const out = { ...a, hook: clean(a.hook), stance: clean(a.stance) };
      if (removed) out.stance = (out.stance ? out.stance + ' ' : '') + '(Promesse de conformité ou d’avantage fiscal retirée : l’outil ne la garantit pas.)';
      return out;
    }).filter(a => a.hook);
  }
} catch (e) {}
return __r;
}
