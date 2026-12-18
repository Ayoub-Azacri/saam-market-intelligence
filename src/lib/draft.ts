// @ts-nocheck
// Port fidèle d'un nœud de code du workflow n8n « Founder Post Agent · Carnet éditorial (VF) » du 20/11/2026.
// Les règles et les prompts sont repris tels quels : les modifier doit passer par les tests (tests/*.test.ts).
import { detectLanguageMismatch } from './language';
export function parseDraft(base0, text) {
const __r = (() => {
const base = base0;
const spec = base.spec;
const s = base.selection;
const NL = String.fromCharCode(10);
const problems = [];
const clean = value => String(value || '').replace(/[\[(]\s*(?:(?:sources?|passages?|réf(?:érences?)?\.?)[\s:]+)?S\d+\s*-\s*P\d+(?:\s*[,;]\s*S\d+\s*-\s*P\d+)*\s*[\])]/gi, '').replace(/ +([.,])/g, '$1').trim();
let d = null;
const raw = String(text || '');
try {
  const a = raw.indexOf('{');
  const b = raw.lastIndexOf('}');
  d = JSON.parse(raw.slice(a, b + 1));
} catch (e) { problems.push('Model output is not valid JSON.'); }
let draft = null;
if (d) {
  let sections = (Array.isArray(d.sections) ? d.sections : []).filter((x) => x && x.key).map((x) => ({ key: String(x.key), heading: clean(x.heading), body: clean(x.body) }));
  const byKey = {};
  sections.forEach((x) => { byKey[x.key] = x; });
  spec.req.forEach((k) => { if (!byKey[k] || !byKey[k].body.trim()) problems.push('Missing required section: ' + k); });
  const allowed = s.format === 'LinkedIn post + image' ? ['hook', 'body', 'cta', 'hashtags'] : spec.req.concat(spec.opt);
  sections = allowed.map((key) => byKey[key]).filter(Boolean);
  if (spec.maxLen) sections.forEach((x) => { if (x.body.length > spec.maxLen) problems.push('Section ' + x.key + ' exceeds ' + spec.maxLen + ' characters.'); });
  const evidence = new Map(base.evidence.map((entry) => [entry.id, entry]));
  const sources = [];
  const cited = new Set();
  for (const source of Array.isArray(d.sources) ? d.sources : []) {
    const entry = evidence.get(String(source?.evidenceId || '').trim());
    const claim = String(source?.claim || '').trim();
    if (!entry || !claim) {
      problems.push('A claim references an unknown source passage.');
      continue;
    }
    const key = entry.url + '\n' + entry.excerpt + '\n' + claim.toLowerCase().replace(/\s+/g, ' ');
    if (cited.has(key)) continue;
    cited.add(key);
    sources.push({ claim, supportingExcerpt: entry.excerpt, url: entry.url, evidenceId: entry.id });
  }
  if (!sources.length) problems.push('No verifiable source passage was selected.');
  const assetInstructions = String(d.assetInstructions || '');
  if (s.format === 'LinkedIn post + image' && !assetInstructions.trim()) problems.push('Image instructions are missing.');
  const fr = /^fr(en(ch|çais))?$/i.test(s.language);
  const newsletterLabels = fr ? {subject_line:'Objet',preheader:'Pré-en-tête',opening:'Introduction',main_story:'À la une',cta:'À suivre'} : {subject_line:'Subject',preheader:'Preheader',opening:'Introduction',main_story:'Main story',cta:'Next step'};
  const social = ['LinkedIn post','LinkedIn post + image','X thread'].includes(s.format);
  if (s.format === 'Newsletter') sections = sections.map(x => ({...x,heading:newsletterLabels[x.key]}));
  if (s.format === 'LinkedIn carousel') sections = sections.map(section => ({...section, heading:'', body:section.body.replace(/\s+/g,' ')}));
  let draftText = sections.map(x => (!social && x.heading ? x.heading + NL : '') + x.body).join(NL + NL);
  if ((s.format === 'LinkedIn post' || s.format === 'LinkedIn post + image') && !/#[\p{L}\p{N}_]{2,}/u.test(draftText)) {
    const p = base.ctx?.profile || {};
    const rawTerms = [
      ...(Array.isArray(p.keywords) ? p.keywords : String(p.keywords || '').split(/[,;]+/)),
      ...String(p.industry || '').split(/[,;/]+/),
      ...String(p.topics || '').split(/[,;]+/),
    ];
    const toTag = (raw) => {
      const words = String(raw || '').trim().split(/[\s\-']+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(w => w.length >= 2).slice(0, 3);
      if (!words.length) return '';
      const camel = words.map(w => w[0].toUpperCase() + w.slice(1)).join('');
      return camel.length >= 2 && camel.length <= 28 ? '#' + camel : '';
    };
    const seen = new Set();
    const tags = [];
    for (const term of rawTerms) {
      const tag = toTag(term);
      const normKey = tag.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (tag && !seen.has(normKey)) { seen.add(normKey); tags.push(tag); }
      if (tags.length >= 4) break;
    }
    const defaults = fr ? ['#LinkedInB2B', '#VeilleSectorielle', '#Entrepreneuriat'] : ['#B2B', '#MarketWatch', '#Founders'];
    for (const dTag of defaults) {
      if (tags.length >= 3) break;
      const normKey = dTag.toLowerCase();
      if (!seen.has(normKey)) { seen.add(normKey); tags.push(dTag); }
    }
    const tagLine = tags.slice(0, 5).join(' ');
    sections.push({ key: 'hashtags', heading: '', body: tagLine });
    draftText = draftText ? draftText + NL + NL + tagLine : tagLine;
  }
  if (s.format === 'X thread') draftText = sections.map((x, i) => (i + 1) + '/ ' + x.body).join(NL + NL);
  const ttl = clean(d.title) || (sections.length ? sections[0].heading : '') || (s.format === 'LinkedIn post + image' ? (sections.find(x=>x.key==='hook')?.body || s.angle?.hook || (fr ? 'Publication LinkedIn' : 'LinkedIn post')) : s.format);
  draft = { format: s.format, language: s.language, title: s.format === 'Newsletter' ? (sections.find(x=>x.key==='subject_line')?.body || ttl) : ttl, draftText: draftText, sections: sections, assetInstructions: assetInstructions, sources: sources };
}
return { json: Object.assign({}, base, { draft_ok: problems.length === 0, problems: problems, draft: draft, phase: 'draft' }) };
})();

// GUARD_V2: remove invented quotes and article-date-as-event-date
try {
  const J = __r && __r.json;
  if (J && J.draft && Array.isArray(J.draft.sections)) {
    const b = base0;
    const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const evText = norm((b.evidence || []).map(e => e.excerpt).join(' ') + ' ' + (b.authorizedArticles || []).map(a => a.text || '').join(' '));
    const months = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
    const pubDates = (b.authorizedArticles || []).map(a => a.publishedDate).filter(Boolean).map(d => new Date(d)).filter(d => !isNaN(d));
    const warnings = [];
    // Extension par rapport au workflow : les formes composées (« a affirmé un expert ») sont aussi détectées.
    const verbs = '(?:(?:a|ont)\\s+)?(?:explique|expliquent|expliqué|déclare|déclaré|affirme|affirmé|souligne|souligné|précise|précisé|indique|indiqué|rappelle|rappelé|estime|estimé|assure|assuré|confie|confié|ajoute|ajouté|selon)';
    const fix = body => {
      body = String(body || '');
      body = body.replace(/\s*—\s*/g, ', ');
      body = body.replace(/\s*\((?:source|sources|réf\.?|référence)\)/gi, '');
      let t = String(body || '');
      t = t.replace(/(^|\n)[ \t]*(Opinion|Avis|Point de vue)[ \t]*:[ \t]*/gi, '$1');
      t = t.replace(/[«“"]\s*([^«»“”"]{8,400}?)\s*[»”"]/g, (m, inner) => {
        if (evText.includes(norm(inner))) return m;
        warnings.push('Citation retirée car absente de la source : ' + inner.slice(0, 60));
        return inner;
      });
      t = t.replace(new RegExp(',?\\s*' + verbs + '\\s+(?:le|la|l’|l\'|les|un|une)?\\s*(?:fondat\\w*|dirig\\w*|PDG|CEO|porte-parole|responsable|expert\\w*)[^.!?]{0,80}', 'gi'), m => { warnings.push('Attribution retirée : ' + m.trim().slice(0, 60)); return ''; });
      const isFr = /^fr(en(ch|çais))?$/i.test(String(b.selection?.language || ''));
      for (const d0 of pubDates) {
        for (const off of [-1, 0, 1]) {
          const d = new Date(d0.getTime() + off * 86400000);
          const day = d.getUTCDate(), mo = months[d.getUTCMonth()], y = d.getUTCFullYear();
          const moRe = mo.replace(/e/g, '[eé]').replace(/u/g, '[uû]');
          const re = new RegExp('(?:depuis le|dès le|à partir du|le)\\s+(?:' + day + (day === 1 ? '|1er' : '') + ')\\s+' + moRe + '\\s+' + y + ',?\\s*', 'i');
          if (re.test(t)) { t = t.replace(re, isFr ? 'Récemment, ' : 'Recently, '); warnings.push('Date de publication de l’article retirée : ce n’est pas forcément la date de l’événement.'); }
        }
      }
      return t.replace(/[ \t]+([.,;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
    };
    J.draft.sections = J.draft.sections.map(s => ({ ...s, body: fix(s.body) }));
    if (typeof J.draft.draftText === 'string') { const w0 = warnings.length; J.draft.draftText = fix(J.draft.draftText); warnings.length = w0; }
    const langCheck = detectLanguageMismatch(J.draft.draftText || '', b.selection?.language);
    if (!langCheck.ok && langCheck.warning) warnings.push(langCheck.warning);
    if (warnings.length) J.review_warnings = warnings;
  }
} catch (e) {}
return __r;
}

export function checkLinks($json) {
const j = $json;
const auth = {};
j.authorizedUrls.forEach((u) => { auth[u] = true; });
const texts = [j.draft.draftText, j.draft.assetInstructions];
j.draft.sections.forEach((x) => { texts.push(x.heading); texts.push(x.body); });
j.draft.sources.forEach((x) => { texts.push(x.claim); texts.push(x.supportingExcerpt); });
const found = [];
texts.forEach((t) => {
  const m = String(t || '').match(/https?:\/\/[^\s)<>"'\]]+/g) || [];
  m.forEach((u) => found.push(u.replace(/[.,;:!?]+$/, '')));
});
j.draft.sources.forEach((x) => found.push(x.url));
const unverified = [];
found.forEach((u) => { if (!auth[u] && unverified.indexOf(u) < 0) unverified.push(u); });
const warnings = [];
if (unverified.length) warnings.push('Unverified link(s) outside the sources authorised for this angle: ' + unverified.join(', '));
if (j.selection.doubtfulIds.length) warnings.push('The draft relies on article(s) with an unverified publication date (confirmed by the founder at checkpoint 1): ' + j.selection.doubtfulIds.join(', '));
return { json: Object.assign({}, j, { link_check: { ok: unverified.length === 0, unverified: unverified, warnings: warnings } }) };
}
