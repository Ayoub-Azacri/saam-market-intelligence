import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRunEmail, linkedInPostUrl, nextTransitionFor } from '../src/lib/notifications';
import { slotFor } from '../src/lib/schedule';

test('notifications : transitions reminder_1 (+3h) -> reminder_2 (+1h) -> close -> done', () => {
  const t1 = nextTransitionFor('reminder_1');
  assert.equal(t1?.emailKind, 'reminder_1');
  assert.equal(t1?.nextStage, 'reminder_2');
  assert.equal(t1?.delayMs, 3 * 3600 * 1000);

  const t2 = nextTransitionFor('reminder_2');
  assert.equal(t2?.emailKind, 'reminder_2');
  assert.equal(t2?.nextStage, 'close');
  assert.equal(t2?.delayMs, 1 * 3600 * 1000);

  const t3 = nextTransitionFor('close');
  assert.equal(t3?.emailKind, null);
  assert.equal(t3?.nextStage, 'done');
  assert.equal(t3?.delayMs, null);

  assert.equal(nextTransitionFor('done'), null);
});

test('notifications : templates FR complets pour les 7 événements et URL LinkedIn', () => {
  const url = linkedInPostUrl('urn:li:share:12345');
  assert.equal(url, 'https://www.linkedin.com/feed/update/urn%3Ali%3Ashare%3A12345');

  const ready = buildRunEmail('angles_ready', { startupName: 'FactuFacile', runUrl: 'https://app.test/run/1?t=abc' });
  assert.match(ready.subject, /FactuFacile/);
  assert.match(ready.body, /Votre contenu est prêt/);
  assert.equal(ready.ctaLabel, 'Relire mon contenu');
  assert.equal(ready.ctaUrl, 'https://app.test/run/1?t=abc');

  const noNews = buildRunEmail('no_news', { startupName: 'FactuFacile', runUrl: 'https://app.test/run/1' });
  assert.match(noNews.subject, /Rien à publier cette fois/);
  assert.match(noNews.body, /Mieux vaut ne rien publier/);

  const failed = buildRunEmail('run_failed', { startupName: 'FactuFacile', runUrl: 'https://app.test/run/1', errorMessage: 'API indisponible' });
  assert.match(failed.subject, /pas abouti/i);
  assert.match(failed.body, /API indisponible/);

  const pub = buildRunEmail('published', { startupName: 'FactuFacile', runUrl: 'https://app.test/run/1', postUrl: url });
  assert.equal(pub.ctaUrl, url);

  const fail = buildRunEmail('publish_failed', { startupName: 'FactuFacile', runUrl: 'https://app.test/run/1', errorMessage: 'timeout' });
  assert.match(fail.body, /doublon/i);
  assert.match(fail.body, /timeout/);
});

test('slotFor avec fenêtre 15 min : accepte [09:00, 09:14] et refuse 09:15 (Paris)', () => {
  // Lundi 14 déc 2026 : 09:00 Paris = 08:00 UTC
  assert.equal(slotFor(new Date('2026-12-14T08:00:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k', ['09:00', '14:00'], 15).due, true);
  assert.equal(slotFor(new Date('2026-12-14T08:14:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k', ['09:00', '14:00'], 15).due, true);
  assert.equal(slotFor(new Date('2026-12-14T08:15:00Z'), 'Europe/Paris', [1, 4], '09:00', 'k', ['09:00', '14:00'], 15).due, false);
});

test('slotFor : fréquences mensuelle (jour 1-28) et date de fin respectée', () => {
  // 15 janv 2027 à 10:00 Paris = 09:00 UTC
  const monthlyDue = slotFor(new Date('2027-01-15T09:05:00Z'), 'Europe/Paris', [], '10:00', 'k', undefined, 15, { frequency: 'Monthly', dayOfMonth: 15, endDate: '2027-03-01' });
  assert.equal(monthlyDue.due, true);
  const monthlyWrongDay = slotFor(new Date('2027-01-16T09:05:00Z'), 'Europe/Paris', [], '10:00', 'k', undefined, 15, { frequency: 'Monthly', dayOfMonth: 15, endDate: '2027-03-01' });
  assert.equal(monthlyWrongDay.due, false);
  const expired = slotFor(new Date('2027-03-15T09:05:00Z'), 'Europe/Paris', [], '10:00', 'k', undefined, 15, { frequency: 'Monthly', dayOfMonth: 15, endDate: '2027-03-01' });
  assert.equal(expired.due, false);
});
