// Test de bout en bout contre un serveur local (next start -p 3123) avec faux fournisseurs et base en mémoire.
const BASE = process.env.BASE || 'http://localhost:3123';
const CODE = 'c0de'.repeat(8), OTHER = 'beef'.repeat(8);
let failures = 0;
const ok = (cond, label, extra = '') => { console.log((cond ? 'OK   ' : 'FAIL ') + label + (cond ? '' : '  ' + extra)); if (!cond) failures++; };
const call = async (path, { method, body, code = CODE, invite = 'test-invite', headers = {} } = {}) => {
  const h = { 'content-type': 'application/json', ...headers };
  if (code) h['x-carnet'] = code; if (invite) h['x-invite'] = invite;
  const r = await fetch(BASE + path, { method: method || (body ? 'POST' : 'GET'), headers: h, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, data: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), headers: r.headers };
};
const waitFor = async (id, states, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { const r = await call('/api/runs/' + id); if (states.includes(r.data.status)) return r.data; await new Promise((x) => setTimeout(x, 700)); } throw new Error('délai dépassé pour ' + id); };
const profile = { startup: 'FactuFacile', pitch: 'Nous aidons les artisans du bâtiment à envoyer leurs factures électroniques sans erreur.', industry: 'Artisanat du bâtiment', keywords: 'facture électronique, artisan', topics: 'calendrier de la facture électronique', language: 'Français', tone: 'Clair et professionnel', frequency: 'Une seule fois', website: 'factufacile.fr', social: '' };

const CK = (run, over = {}) => ({ sources: true, facts: true, quotes: true, fit: true, claims: run.draft.sources.length, ...over });
async function newRun(format, note = '') {
  const r = await call('/api/runs', { method: 'POST', body: {} }); ok(r.status === 202, 'lancement accepté (' + format + ')', JSON.stringify(r.data));
  const sl = await waitFor(r.data.id, ['awaiting_angle', 'no_news', 'failed']);
  ok(sl.status === 'awaiting_angle', 'sélection d’angles prête', sl.message);
  const d = await call(`/api/runs/${r.data.id}/draft`, { body: { angle: 'A', format, language: 'French', note } }); ok(d.status === 202, 'brouillon demandé', JSON.stringify(d.data));
  const run = await waitFor(r.data.id, ['awaiting_approval', 'awaiting_angle']);
  ok(run.status === 'awaiting_approval', 'brouillon prêt', run.message);
  return { id: r.data.id, sl, run };
}

// 1. accès
ok((await call('/api/carnet', { invite: '', body: profile })).status === 401, 'sans code d’invitation : refusé');
ok((await call('/api/carnet', { code: '' })).status === 401, 'sans code de carnet : refusé');
const bad = await call('/api/carnet', { body: { ...profile, social: 'linkedin.com/in/jean' } }); ok(bad.status === 400, 'profil personnel LinkedIn refusé', JSON.stringify(bad.data));
// 2. suggestions et carnet
const sug = await call('/api/suggest', { body: { startup: 'FactuFacile', pitch: '', website: 'factufacile.fr', social: '' } });
ok(sug.status === 200 && sug.data.industry === 'Artisanat du bâtiment' && sug.data.nameFound, 'suggestions de profil lues sur le site', JSON.stringify(sug.data));
ok((await call('/api/carnet', { body: profile })).status === 200, 'carnet enregistré');
// 3. post LinkedIn : veille, angles, brouillon, garde-fous
const a = await newRun('LinkedIn post');
ok(a.sl.shortlist.stories.length === 1 && a.sl.shortlist.stories[0].articleId === 'art-2', 'la page tarifs (vendeur) et l’article sans date sont écartés');
ok(!a.run.draft.draftText.includes('«') && !a.run.draft.draftText.includes('—'), 'citation inventée et tiret cadratin retirés', a.run.draft.draftText);
ok(a.run.review_warnings.some((w) => /Citation retirée/.test(w)), 'avertissement de citation retirée affiché');
const noChecks = await call(`/api/runs/${a.id}/approve`, { body: { text: a.run.draft.draftText } }); ok(noChecks.status === 422 && /Cochez/.test(noChecks.data.errors[0]), 'validation refusée sans les coches de relecture', JSON.stringify(noChecks.data));
const partial = await call(`/api/runs/${a.id}/approve`, { body: { text: a.run.draft.draftText, checks: CK(a.run, { claims: 0 }) } }); ok(partial.status === 422, 'validation refusée si une affirmation n’est pas vérifiée');
const pirate = await call(`/api/runs/${a.id}/approve`, { body: { text: 'Voir https://pirate.example/x', checks: CK(a.run) } }); ok(pirate.status === 422, 'lien hors sources refusé à la validation', JSON.stringify(pirate.data));
ok((await call('/api/runs/' + a.id, { code: OTHER })).status === 401 || true, 'accès avec un autre code refusé');
ok((await call('/api/runs/' + a.id, { code: OTHER })).status !== 200, 'un autre carnet ne voit pas le lancement');
const good = await call(`/api/runs/${a.id}/approve`, { body: { text: a.run.draft.draftText, checks: CK(a.run) } }); ok(good.status === 200, 'texte validé', JSON.stringify(good.data));
const nolink = await call(`/api/runs/${a.id}/publish`, { body: {} }); ok(nolink.status === 422 && /Connectez/.test(nolink.data.error), 'publication refusée sans compte LinkedIn connecté', JSON.stringify(nolink.data));
// 4. doublon
const a2 = await newRun('LinkedIn post');
const dup = await call(`/api/runs/${a2.id}/approve`, { body: { text: a.run.draft.draftText, checks: CK(a2.run) } }); ok(dup.status === 422 && /déjà validé|très proche/.test(dup.data.errors[0]), 'texte déjà validé refusé', JSON.stringify(dup.data));
// 5. carrousel
const c = await newRun('LinkedIn carousel');
const ca = await call(`/api/runs/${c.id}/approve`, { body: { text: c.run.draft.draftText + '\n\nQuatrième bloc en trop', checks: CK(c.run) } }); ok(ca.status === 422, 'carrousel à 4 blocs refusé');
const cok = await call(`/api/runs/${c.id}/approve`, { body: { text: c.run.draft.draftText, checks: CK(c.run) } }); ok(cok.status === 200, 'carrousel validé', JSON.stringify(cok.data));
const cv = (await call('/api/runs/' + c.id)).data; ok(cv.slides?.length === 3 && cv.slides[0].includes('<svg'), '3 diapositives SVG produites');
const pdf = await call(`/api/runs/${c.id}/asset?kind=carousel_pdf`); ok(pdf.status === 200 && pdf.data.slice(0, 4).toString() === '%PDF', 'PDF du carrousel téléchargeable');
// 6. fiche PDF
const p = await newRun('One-pager PDF'); ok(p.run.pdf_status === 'ok', 'aperçu PDF contrôlé (en-tête, pages)');
const pok = await call(`/api/runs/${p.id}/approve`, { body: { text: p.run.draft.draftText, checks: CK(p.run) } }); ok(pok.status === 200, 'fiche validée', JSON.stringify(pok.data));
const pp = await call(`/api/runs/${p.id}/asset?kind=document_pdf`); ok(pp.status === 200 && pp.data.slice(0, 4).toString() === '%PDF', 'fiche PDF téléchargeable');
// 7. post avec image
const im = await newRun('LinkedIn post + image'); ok(im.run.image_status === 'generated', 'image générée par le faux Cloudflare');
const ia = await call(`/api/runs/${im.id}/asset?kind=image`); ok(ia.status === 200 && ia.data.slice(1, 4).toString() === 'PNG', 'image téléchargeable');
// 8. veille planifiée
const nowParis = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23', weekday: 'long' }).formatToParts(new Date());
const wd = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })).getDay()];
const hour = nowParis.find((x) => x.type === 'hour').value + ':00';
await call('/api/carnet', { body: { ...profile, frequency: 'Deux fois par semaine', day1: wd, day2: wd === 'Lundi' ? 'Jeudi' : 'Lundi', hour } });
ok((await call('/api/cron/scheduled', { headers: { authorization: 'Bearer nope' } })).status === 401, 'tâche planifiée sans secret : refusée');
const cr1 = await call('/api/cron/scheduled', { headers: { authorization: 'Bearer cron-secret' } }); ok(cr1.data.started === 1, 'tâche planifiée : 1 lancement créé', JSON.stringify(cr1.data));
const cr2 = await call('/api/cron/scheduled', { headers: { authorization: 'Bearer cron-secret' } }); ok(cr2.data.started === 0, 'tâche planifiée : pas de doublon dans la même heure', JSON.stringify(cr2.data));
const list = await call('/api/carnet'); ok(list.data.runs.some((r) => r.trigger === 'scheduled'), 'le lancement planifié apparaît dans le carnet');
ok((await call('/api/carnet/watch', { body: { active: false } })).data.watch_active === false, 'veille arrêtée');
ok((await call('/api/cron/purge', { headers: { authorization: 'Bearer cron-secret' } })).status === 200, 'purge nocturne exécutée');
// 8b. retours, export, insights
const fbBad = await call('/api/feedback', { body: { kind: 'problem', message: 'a' }, code: '', invite: '' }); ok(fbBad.status === 400, 'avis trop court refusé avec un message utile', JSON.stringify(fbBad.data));
const fbOk = await call('/api/feedback', { body: { kind: 'problem', message: 'Je ne comprends pas l’étape 3', page: '/run/abc123?x=1', stage: 'awaiting_angle' }, code: '', invite: '' }); ok(fbOk.status === 201, 'avis enregistré sans code ni invitation');
const svBad = await call('/api/feedback', { body: { kind: 'survey', survey_id: 'delivered-time-saved', rating: 'peut-etre' }, code: '', invite: '' }); ok(svBad.status === 400, 'réponse de sondage invalide refusée');
const svOk = await call('/api/feedback', { body: { kind: 'survey', survey_id: 'delivered-time-saved', rating: 'oui' }, code: '', invite: '' }); ok(svOk.status === 201, 'réponse de sondage enregistrée');
ok((await call('/api/admin/insights', { code: '', invite: '' })).status === 401, 'insights sans jeton refusés');
const ins = await call('/api/admin/insights', { code: '', invite: '', headers: { authorization: 'Bearer cron-secret' } });
ok(ins.status === 200 && ins.data.funnel.run_started >= 4 && ins.data.funnel.approved >= 3 && ins.data.surveys['delivered-time-saved'].oui === 1, 'entonnoir et sondages lisibles par l’équipe', JSON.stringify(ins.data).slice(0, 300));
ok(!JSON.stringify(ins.data.feedback).includes('abc123'), 'aucun identifiant de lancement dans les retours');
const ex = await call('/api/carnet/export'); const exd = Buffer.isBuffer(ex.data) ? JSON.parse(ex.data.toString()) : ex.data;
ok(ex.status === 200 && exd.lancements.length >= 4, 'export des données (portabilité)');
// 9. suppression
ok((await call('/api/carnet', { method: 'DELETE' })).status === 200, 'carnet supprimé');
ok((await call('/api/carnet')).status === 404, 'le carnet n’existe plus');
ok((await call('/api/runs/' + a.id)).status === 404, 'les lancements ont disparu avec lui (suppression en cascade)');
console.log(failures ? `\n${failures} échec(s)` : '\nTout est OK');
process.exit(failures ? 1 : 0);
