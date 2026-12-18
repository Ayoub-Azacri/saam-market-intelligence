import test from 'node:test';
import assert from 'node:assert/strict';
import { parseShortlist } from '../src/lib/shortlist';
import { parseDraft, checkLinks } from '../src/lib/draft';
import { validateApproval, buildHistoryEntry, findDuplicate } from '../src/lib/approval';
import { buildDraftPrompt, SPECS } from '../src/lib/prompts';
import { buildSlides, carouselPdf } from '../src/lib/carousel';
import { documentPdf } from '../src/lib/pdf';

const profile = { startup_name: 'FactuFacile', competitors: [], language: 'French', positioning: 'Factures pour artisans' };
const ctx = { run_id: 'r1', trigger: 'manual', persist: false, history: [], profile };
const art = (id: string, over = {}) => ({ eligible: true, articleId: id, title: 'Titre ' + id, url: `https://presse.fr/${id}`, domain: 'presse.fr', publishedDate: '2026-12-10T00:00:00Z', dateStatus: 'ok', textSource: 'jina', text: 'x', ...over });
const base0 = { ctx, articles: [art('art-1'), art('art-2')] };
const shortlistJson = (o: any) => JSON.stringify(o);

test('sélection : liste vide = NO_RELEVANT_NEWS, jamais un contenu forcé', () => {
  const r = parseShortlist(base0, '{"stories":[],"angles":[]}').json;
  assert.equal(r.valid, false); assert.deepEqual(r.problems, ['NO_RELEVANT_NEWS']);
});
test('sélection : un identifiant d’article inventé est rejeté', () => {
  const r = parseShortlist(base0, shortlistJson({ stories: [{ articleId: 'art-99', headline: 'h', summary: 's', doubts: '' }], angles: [] })).json;
  assert.equal(r.valid, false);
  assert.ok(r.problems.some((p: string) => /Invented article id/.test(p)));
});
test('sélection : un angle valide passe, les références sont enrichies par le code', () => {
  const r = parseShortlist(base0, shortlistJson({ formatRecommendation: { format: 'LinkedIn post', reason: 'Un seul fait précis.' }, stories: [{ articleId: 'art-1', headline: 'h', summary: 's', doubts: '' }], angles: [{ label: 'A', hook: 'Le calendrier de la facture électronique change pour les artisans', stance: 'Préparez vos devis.', articleRefs: [{ articleId: 'art-1', explanation: 'date' }] }] })).json;
  assert.equal(r.valid, true);
  assert.equal(r.shortlist.angles[0].articleRefs[0].url, 'https://presse.fr/art-1');
  assert.equal(r.shortlist.formatRecommendation?.format, 'LinkedIn post');
});
test('sélection : les promesses de conformité et d’avantage fiscal sont retirées', () => {
  const r = parseShortlist(base0, shortlistJson({ stories: [{ articleId: 'art-1', headline: 'h', summary: 's', doubts: '' }], angles: [{ label: 'A', hook: 'Le calendrier change', stance: 'Gagnez du temps et évitez les sanctions pour être conforme.', articleRefs: [{ articleId: 'art-1', explanation: 'x' }] }] })).json;
  assert.ok(!/sanction/i.test(r.shortlist.angles[0].stance));
  assert.ok(/retirée/.test(r.shortlist.angles[0].stance));
});

test('sélection : un angle sans promesse n’est pas modifié, même avec une espace avant les deux-points', () => {
  const r = parseShortlist(base0, shortlistJson({ stories: [{ articleId: 'art-1', headline: 'h', summary: 's', doubts: '' }], angles: [{ label: 'A', hook: 'Factures en retard : un risque nouveau', stance: 'Préparer ses outils peut éviter la précipitation.', articleRefs: [{ articleId: 'art-1', explanation: 'x' }] }] })).json;
  assert.equal(r.shortlist.angles[0].hook, 'Factures en retard : un risque nouveau');
  assert.ok(!/retirée/.test(r.shortlist.angles[0].stance));
});

const sel = (format: string) => ({ format, language: 'French', angleLabel: 'A', angle: { hook: 'Le calendrier change', stance: 's' }, note: '', doubtfulIds: [] });
const authorized = [{ url: 'https://presse.fr/art-1', title: 'T', domain: 'presse.fr', publishedDate: '2026-12-10T00:00:00Z', text: 'Le ministère a publié le calendrier le 10 décembre. Les entreprises concernées devront préparer leurs outils. Le taux de 34 pour cent est cité par le rapport.' }];
const draftBase = (format: string) => buildDraftPrompt({ ctx, selection: sel(format), authorizedArticles: authorized });
const draftJson = (o: any) => JSON.stringify(o);

test('rédaction : une citation absente de la source est retirée et signalée', () => {
  const base = draftBase('LinkedIn post');
  const r = parseDraft(base, draftJson({ title: 'Calendrier', sections: [{ key: 'hook', heading: '', body: 'Le ministère publie le calendrier.' }, { key: 'body', heading: '', body: 'Le directeur a dit « nous allons tout simplifier pour vous » hier.' }], assetInstructions: '', sources: [{ claim: 'Calendrier publié', evidenceId: 'S1-P1' }] })).json;
  assert.equal(r.draft_ok, true);
  assert.ok(!r.draft.draftText.includes('«'));
  assert.ok(r.review_warnings.some((w: string) => /Citation retirée/.test(w)));
});
test('rédaction : une attribution à un expert au passé composé est retirée', () => {
  const base = draftBase('LinkedIn post');
  const r = parseDraft(base, draftJson({ title: 'T', sections: [{ key: 'hook', heading: '', body: 'Le calendrier est connu. Tout sera simple a affirmé un expert inconnu.' }, { key: 'body', heading: '', body: 'Corps.' }], sources: [{ claim: 'c', evidenceId: 'S1-P1' }] })).json;
  assert.ok(!/expert/.test(r.draft.draftText), r.draft.draftText);
  assert.ok(r.review_warnings.some((w: string) => /Attribution retirée/.test(w)));
});
test('rédaction : un tiret cadratin est remplacé et une section manquante bloque', () => {
  const base = draftBase('LinkedIn post');
  const ok = parseDraft(base, draftJson({ title: 'T', sections: [{ key: 'hook', heading: '', body: 'Un fait — précis.' }, { key: 'body', heading: '', body: 'Corps.' }], sources: [{ claim: 'c', evidenceId: 'S1-P1' }] })).json;
  assert.ok(!ok.draft.draftText.includes('—'));
  const missing = parseDraft(base, draftJson({ title: 'T', sections: [{ key: 'hook', heading: '', body: 'Seulement le début.' }], sources: [{ claim: 'c', evidenceId: 'S1-P1' }] })).json;
  assert.equal(missing.draft_ok, false);
  assert.ok(missing.problems.some((p: string) => /Missing required section: body/.test(p)));
});
test('rédaction : une preuve inconnue ou une sortie non JSON est refusée', () => {
  const base = draftBase('LinkedIn post');
  const bad = parseDraft(base, draftJson({ title: 'T', sections: [{ key: 'hook', body: 'a' }, { key: 'body', body: 'b' }], sources: [{ claim: 'c', evidenceId: 'S9-P9' }] })).json;
  assert.equal(bad.draft_ok, false);
  assert.equal(parseDraft(base, 'pas du json').json.draft_ok, false);
});
test('rédaction : la date de publication présentée comme date d’événement devient « Récemment »', () => {
  const base = draftBase('LinkedIn post');
  const r = parseDraft(base, draftJson({ title: 'T', sections: [{ key: 'hook', heading: '', body: 'Depuis le 10 décembre 2026, tout change.' }, { key: 'body', heading: '', body: 'Corps.' }], sources: [{ claim: 'c', evidenceId: 'S1-P1' }] })).json;
  assert.ok(/Récemment/.test(r.draft.draftText));
});
test('liens : un lien hors des sources autorisées est signalé', () => {
  const base = draftBase('LinkedIn post');
  const parsed = parseDraft(base, draftJson({ title: 'T', sections: [{ key: 'hook', heading: '', body: 'Voir https://pirate.example/x' }, { key: 'body', heading: '', body: 'Corps.' }], sources: [{ claim: 'c', evidenceId: 'S1-P1' }] })).json;
  const l = checkLinks(parsed).json.link_check;
  assert.equal(l.ok, false); assert.deepEqual(l.unverified, ['https://pirate.example/x']);
});

const state = (format: string, text: string, extra: any = {}) => ({ ctx, draft: { format, draftText: text, title: 'T', sources: [] }, spec: (SPECS as any)[format], authorizedUrls: ['https://presse.fr/art-1'], link_check: { unverified: [] }, ...extra });
test('validation : un texte vide ou un lien non autorisé bloque', () => {
  assert.equal(validateApproval(state('LinkedIn post', 'ok'), '').ok, false);
  const r = validateApproval(state('LinkedIn post', 'ok'), 'Texte https://pirate.example/x');
  assert.equal(r.ok, false); assert.ok(r.blocked.some((b) => /Unverified link/.test(b)));
  assert.equal(validateApproval(state('LinkedIn post', 'ok'), 'Texte propre.').ok, true);
});
test('validation : un carrousel doit avoir 3 blocs de 240 caractères maximum', () => {
  const three = 'Un.\n\nDeux.\n\nTrois.';
  assert.equal(validateApproval(state('LinkedIn carousel', three), three).ok, true);
  assert.equal(validateApproval(state('LinkedIn carousel', three), 'Un.\n\nDeux.').ok, false);
  assert.equal(validateApproval(state('LinkedIn carousel', three), ['a'.repeat(241), 'b', 'c'].join('\n\n')).ok, false);
});
test('validation : un PDF requis mais invalide bloque', () => {
  const s = state('One-pager PDF', 'texte', { pdf_status: 'failed', pdf_message: 'trop long' });
  assert.equal(validateApproval(s, 'texte').ok, false);
});
test('doublons : un texte déjà validé est refusé', () => {
  const a = buildHistoryEntry({ title: 'T', format: 'LinkedIn post' }, 'Le calendrier change pour les artisans du bâtiment', 'Le calendrier de la facture électronique change pour les artisans du bâtiment cette année.', 'run-1');
  const b = buildHistoryEntry({ title: 'T', format: 'LinkedIn post' }, 'Autre sujet totalement différent', 'Le calendrier de la facture électronique change pour les artisans du bâtiment cette année.', 'run-2');
  assert.ok(findDuplicate([{ ...a, at: '2026-12-01T00:00:00Z' }], b));
  const c = buildHistoryEntry({ title: 'C', format: 'LinkedIn post' }, 'Une chose sans rapport avec la précédente', 'Les tarifs des carburants baissent légèrement ce mois-ci pour les transporteurs régionaux.', 'run-3');
  assert.equal(findDuplicate([{ ...a, at: '2026-12-01T00:00:00Z' }], c), null);
});

test('carrousel : 3 diapositives SVG et un PDF de 3 pages', async () => {
  const slides = buildSlides('Le calendrier de la facture électronique est confirmé.\n\nLes artisans ont jusqu’en 2027 pour s’équiper.\n\nPréparez vos outils dès maintenant.', 'presse.fr');
  assert.equal(slides.length, 3);
  assert.ok(slides[2].svg.includes('Source : presse.fr') && slides[0].svg.includes('Suite'));
  const pdf = await carouselPdf(slides, 'presse.fr');
  assert.equal(pdf.ok, true);
  if (pdf.ok) assert.equal(String.fromCharCode(...pdf.bytes.slice(0, 4)), '%PDF');
  const typoSlides = buildSlides('Avengers – Doomsday : 300 M$ de budget.\n\nLes studios VFX s\u2019adaptent \u2192 plus de qualité\u2026\n\nHecat Studio garde un niveau\u2011IMAX.', 'presse.fr');
  const typoPdf = await carouselPdf(typoSlides, 'presse.fr');
  assert.equal(typoPdf.ok, true);
  assert.throws(() => buildSlides('Un.\n\nDeux.'));
});
test('PDF : les caractères non latins sont signalés, une fiche trop longue est refusée', async () => {
  const bad = await documentPdf('Titre', 'مرحبا', [], false);
  assert.equal(bad.ok, false);
  const long = await documentPdf('Titre', Array.from({ length: 200 }, (_, i) => 'Ligne numéro ' + i).join('\n'), [], true);
  assert.equal(long.ok, false);
  const ok = await documentPdf('Titre', 'Un paragraphe court.', [{ claim: 'c', url: 'https://presse.fr/a' }], true);
  assert.equal(ok.ok, true);
  const typo = await documentPdf('Titre', 'Point\u2011clé \u2192 résultat \u2726 propre\u200b.', [{ claim: 'c', url: 'https://presse.fr/a' }], true);
  assert.equal(typo.ok, true);
});
