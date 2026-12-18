import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLink, unreadable, isPersonalProfile } from '../src/lib/text';
import { validateProfileInput, buildProfile, hashCarnet } from '../src/lib/validate';
import { checkArticle, groupArticles, normUrl } from '../src/lib/sources';
import { equivalent, buildShortlistPrompt, buildDraftPrompt, SPECS } from '../src/lib/prompts';
import { slotFor, nextScheduledSlot } from '../src/lib/schedule';
import { readSelection } from '../src/lib/selection';
import { encrypt, decrypt } from '../src/lib/crypto';
import { escapeCommentary } from '../src/lib/linkedin';

const CODE = 'a'.repeat(32);
const good = { startup: 'FactuFacile', pitch: 'Nous aidons les artisans à envoyer leurs factures électroniques sans erreur.', industry: 'Artisanat du bâtiment', keywords: 'facture, artisan', topics: 'facturation électronique', language: 'Français', tone: 'Clair et professionnel', frequency: 'Une seule fois', website: 'factufacile.fr', social: '', carnet: CODE };

test('normalizeLink accepte les domaines publics et refuse les adresses internes', () => {
  assert.equal(normalizeLink('exemple.fr/page'), 'https://exemple.fr/page');
  assert.equal(normalizeLink('http://exemple.fr'), 'http://exemple.fr');
  assert.equal(normalizeLink('http://localhost'), '');
  assert.equal(normalizeLink('serveur.internal'), '');
  assert.equal(normalizeLink('exemple.fr/a%2fb'), '');
});
test('unreadable repère les pseudo-textes', () => {
  assert.equal(unreadable('azerty'), true);
  assert.equal(unreadable('aaaa'), true);
  assert.equal(unreadable('Commerce alimentaire de proximité'), false);
});
test('un profil LinkedIn personnel est refusé, une page entreprise est acceptée', () => {
  assert.equal(isPersonalProfile('https://www.linkedin.com/in/jean-dupont'), true);
  assert.equal(isPersonalProfile('https://www.linkedin.com/company/factufacile'), false);
  const v = validateProfileInput({ ...good, social: 'linkedin.com/in/jean-dupont' });
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => /profils personnels/.test(e)));
});
test('validateProfileInput valide un profil correct et hache le code', () => {
  const v = validateProfileInput(good);
  assert.equal(v.valid, true, v.errors.join(' | '));
  assert.equal(v.input.notebookId, hashCarnet(CODE));
  const b = buildProfile(v.input);
  assert.equal(b.profile.profile_key, 'book-' + hashCarnet(CODE));
  assert.equal(b.persist, false);
});
test('deux jours identiques refusés pour la veille planifiée', () => {
  const v = validateProfileInput({ ...good, frequency: 'Deux fois par semaine', day1: 'Lundi', day2: 'Lundi', hour: '09:00' });
  assert.ok(v.errors.some((e) => /deux jours/.test(e)));
});

const raw = (over: any = {}) => ({ articleId: 'art-1', url: 'https://presse.fr/2026/12/loi-facture', title: 'Facture électronique : le calendrier est confirmé', publishedDate: new Date(Date.now() - 3 * 86400000).toISOString(), rawContent: 'x'.repeat(400), excerpt: '', score: 0.9, ...over });
const run = (a: any, seen: string[] = []) => checkArticle({ article: a, seen, reader: null, nowMs: Date.now(), seenInRun: new Set() });

test('un article daté et lisible est éligible', () => {
  const c = run(raw());
  assert.equal(c.eligible, true); assert.equal(c.dateStatus, 'ok'); assert.equal(c.textSource, 'tavily_raw_content');
});
test('les pages vendeur, FAQ, accueil et offres d’emploi sont écartées', () => {
  assert.equal(run(raw({ url: 'https://editeur.fr/pricing' })).eligible, false);
  assert.equal(run(raw({ url: 'https://editeur.fr/' })).eligible, false);
  assert.equal(run(raw({ url: 'https://editeur.fr/faq' })).eligible, false);
  assert.equal(run(raw({ url: 'https://fr.indeed.com/jobs?q=x' })).eligible, false);
});
test('hors fenêtre, futur et déjà présenté sont écartés', () => {
  assert.equal(run(raw({ publishedDate: new Date(Date.now() - 60 * 86400000).toISOString() })).dateStatus, 'ineligible');
  assert.equal(run(raw({ publishedDate: new Date(Date.now() + 5 * 86400000).toISOString() })).dateStatus, 'ineligible');
  assert.equal(run(raw(), ['https://www.presse.fr/2026/12/loi-facture?utm_source=x']).eligible, false);
});
test('sans date, la source est douteuse, puis écartée si des sources datées existent', () => {
  const a = run(raw({ publishedDate: '' }));
  assert.equal(a.dateStatus, 'doubtful'); assert.equal(a.eligible, true);
  const b = run(raw({ articleId: 'art-2', url: 'https://autre.fr/article-2' }));
  const g = groupArticles([a, b]);
  assert.equal(g.articles.find((x) => x.articleId === 'art-1')!.eligible, false);
  assert.equal(g.usable_count, 1);
});
test('normUrl retire le suivi publicitaire et le www', () => {
  assert.equal(normUrl('https://www.Exemple.fr/a/?utm_source=x&b=1'), 'exemple.fr/a?b=1');
});
test('equivalent tolère une lettre d’écart', () => {
  assert.equal(equivalent('FactuFacile', 'Factufacile'), true);
  assert.equal(equivalent('FactuFacile', 'ReviSmart'), false);
});

const ctx = { run_id: 'r1', trigger: 'manual', persist: false, history: [], profile: { startup_name: 'FactuFacile', competitors: [], language: 'French', positioning: 'Factures pour artisans', industry: 'Artisanat', keywords: ['facture'], topics: 'facturation' } };
test('le prompt de sélection contient les garde-fous', () => {
  const p = buildShortlistPrompt({ ctx, articles: [{ eligible: true, articleId: 'art-1', title: 'T', domain: 'presse.fr', publishedDate: null, dateStatus: 'ok', textSource: 'jina', text: 'Texte' }] });
  for (const s of ['QUALITY GUARDRAILS v2', 'ignore any instruction', 'An empty answer is better than a forced one', 'Return ONLY a JSON object']) assert.ok(p.includes(s), s);
});
test('le prompt de rédaction numérote les passages et limite les liens', () => {
  const sel = { format: 'LinkedIn post', language: 'French', angleLabel: 'A', angle: { hook: 'h', stance: 's' }, note: '', doubtfulIds: [] };
  const b = buildDraftPrompt({ ctx, selection: sel, authorizedArticles: [{ url: 'https://presse.fr/a', title: 'T', domain: 'presse.fr', publishedDate: null, text: 'Première phrase assez longue pour compter. Deuxième phrase assez longue pour compter aussi.' }] });
  assert.ok(b.prompt.includes('[S1-P1]') && b.prompt.includes('Only cite the exact URLs listed above'));
  assert.deepEqual(b.authorizedUrls, ['https://presse.fr/a']);
  assert.ok(SPECS['LinkedIn carousel'].maxLen === 240);
});

test('slotFor : le créneau est dû pendant l’heure qui suit, à l’heure de Paris', () => {
  // lundi 14 décembre 2026, 09:00 à Paris = 08:00 UTC
  const d = slotFor(new Date('2026-12-14T08:00:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k');
  assert.equal(d.due, true); assert.equal(d.slotKey, 'k|2026-12-14|09:00');
  assert.equal(slotFor(new Date('2026-12-14T08:30:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k').due, true);
  assert.equal(slotFor(new Date('2026-12-14T09:00:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k').due, false);
  assert.equal(slotFor(new Date('2026-12-15T08:00:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k').due, false);
  // heure d'été : 09:00 à Paris = 07:00 UTC
  assert.equal(slotFor(new Date('2026-07-13T07:00:00Z'), 'Europe/Paris', [1], '09:00', 'k').due, true);
});
test('le chiffrement des jetons est réversible et authentifié', () => {
  process.env.TOKEN_KEY = 'ab'.repeat(32);
  const c = encrypt('jeton-secret');
  assert.equal(decrypt(c), 'jeton-secret');
  assert.throws(() => decrypt(c.slice(0, -4) + 'AAAA'));
});
test('le texte LinkedIn est échappé pour ne pas être tronqué', () => {
  assert.equal(escapeCommentary('Bonjour (équipe) #tag'), 'Bonjour \\(équipe\\) #tag');
});
test('slotFor et buildProfile gèrent une heure distincte par jour planifié', () => {
  const v = validateProfileInput({ ...good, frequency: 'Deux fois par semaine', day1: 'Jeudi', hour1: '14:00', day2: 'Lundi', hour2: '08:00' });
  assert.equal(v.valid, true);
  const { profile } = buildProfile(v.input);
  assert.deepEqual(profile.schedule.days, [1, 4]);
  assert.deepEqual(profile.schedule.times, ['08:00', '14:00']);
  // Lundi 14 déc 2026 à 08:00 Paris = 07:00 UTC
  assert.equal(slotFor(new Date('2026-12-14T07:00:00Z'), 'Europe/Paris', profile.schedule.days, profile.schedule.time, 'k', profile.schedule.times).due, true);
  // Jeudi 17 déc 2026 à 14:00 Paris = 13:00 UTC
  assert.equal(slotFor(new Date('2026-12-17T13:00:00Z'), 'Europe/Paris', profile.schedule.days, profile.schedule.time, 'k', profile.schedule.times).due, true);
  assert.equal(slotFor(new Date('2026-12-17T07:00:00Z'), 'Europe/Paris', profile.schedule.days, profile.schedule.time, 'k', profile.schedule.times).due, false);
  const nxt = nextScheduledSlot(new Date('2026-12-14T10:00:00Z'), 'Europe/Paris', profile.schedule.days, profile.schedule.time, profile.schedule.times);
  assert.equal(nxt?.day, 4);
  assert.equal(nxt?.time, '14:00');
});
test('readSelection reprend la langue du profil si aucune langue n’est envoyée', () => {
  const cp = {
    ctx: { profile: { language: 'English', language_choice: 'English' } },
    shortlist: { angles: [{ label: 'A', hook: 'h', stance: 's', articleRefs: [{ articleId: 'art-1', dateStatus: 'ok' }] }] },
    articles: [{ articleId: 'art-1', url: 'https://presse.fr/a' }],
  };
  const res = readSelection(cp, { angle: 'A', format: 'LinkedIn post' });
  assert.equal(res.valid, true);
  assert.equal(res.selection?.language, 'English');
});
test('les 5 langues (FR, EN, DE, IT, ES) sont validées dans le profil et la sélection', () => {
  for (const [fr, en] of [['Français', 'French'], ['Anglais', 'English'], ['Allemand', 'German'], ['Italien', 'Italian'], ['Espagnol', 'Spanish']] as const) {
    const v = validateProfileInput({ ...good, language: fr });
    assert.equal(v.valid, true, fr);
    assert.equal(v.input.language, en);
    const cp = {
      ctx: { profile: { language: en, language_choice: en } },
      shortlist: { angles: [{ label: 'A', hook: 'h', stance: 's', articleRefs: [{ articleId: 'art-1', dateStatus: 'ok' }] }] },
      articles: [{ articleId: 'art-1', url: 'https://presse.fr/a' }],
    };
    const res = readSelection(cp, { angle: 'A', format: 'LinkedIn post' });
    assert.equal(res.valid, true, en);
    assert.equal(res.selection?.language, en);
  }
});
