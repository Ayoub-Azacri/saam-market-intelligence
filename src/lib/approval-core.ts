// @ts-nocheck
// Port fidèle d'un nœud de code du workflow n8n « Founder Post Agent · Carnet éditorial (VF) » du 20/11/2026.
// Les règles et les prompts sont repris tels quels : les modifier doit passer par les tests (tests/*.test.ts).
export function validateApproval(st0, form) {
const st = st0;
const f = form;
const decision = String(f['Decision'] || '').trim();
const d = st.draft;
const original = d.draftText;
const finalText = Object.hasOwn(f, 'editedText')
  ? String(f.editedText ?? '')
  : String(f['Edited content (optional)'] || '').trim() || original;
const changed = finalText !== original;
const fmt = d.format;
const pdfFormat = Boolean(st.spec.pdf);
const blocked = [];
if (!['Valider le contenu'].includes(decision)) blocked.push('Choisissez une décision.');
if (!finalText.trim()) blocked.push('Ajoutez du texte dans l’éditeur avant de valider.');
const auth = {};
st.authorizedUrls.forEach((u) => { auth[u] = true; });
let unverified = [];
if (changed) {
  const found = (finalText.match(/https?:\/\/[^\s)<>"'\]]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, ''));
  found.forEach((u) => { if (!auth[u] && unverified.indexOf(u) < 0) unverified.push(u); });
} else {
  unverified = st.link_check.unverified || [];
}
if (unverified.length) blocked.push('Unverified link(s) not in the sources authorised for the chosen angle: ' + unverified.join(', '));
if (pdfFormat && !changed && st.pdf_status !== 'ok') blocked.push('The required PDF asset is missing or invalid: ' + (st.pdf_message || 'not rendered'));
if (fmt === 'LinkedIn carousel') {
  const slides = finalText.trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
  if (slides.length !== 3 || slides.some(slide => slide.length > 240 || /\S{35,}/u.test(slide))) {
    blocked.push('Le carrousel doit comporter trois blocs séparés par une ligne vide, de 240 caractères chacun au maximum.');
  }
}
const scheduleAt = null;
let route = 'manual';
if (fmt === 'Gated content (downloadable PDF)') route = 'gated';
else if (pdfFormat) route = 'manual';
let hash = 5381;
for (let i = 0; i < finalText.length; i++) { hash = ((hash * 33) ^ finalText.charCodeAt(i)) >>> 0; }
const version = 'v' + hash.toString(16);
const approval = { decision: decision, finalText: finalText, changed: changed, scheduleAt: scheduleAt, blocked: blocked, ok: blocked.length === 0, route: route, needsRegen: pdfFormat && changed && blocked.length === 0, version: version, assetId: 'gate-' + st.ctx.run_id + '-' + version };
return { json: Object.assign({}, st, { approval: approval, phase: 'approval', draft: Object.assign({}, d, { title: (d.format === 'Newsletter' && finalText.split(/\r?\n/).map(s=>s.trim()).find(s=>s && !/^(objet|subject)\s*:?$/i.test(s))) || d.title, draftText: finalText, originalDraftText: original }) }) };
}
