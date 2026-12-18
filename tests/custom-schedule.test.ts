import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProfile, validateProfileInput } from '../src/lib/validate';
import { nextScheduledSlot, slotFor } from '../src/lib/schedule';

const BASE = {
  startup: 'Newsjacking',
  pitch: 'Nous aidons les équipes marketing à transformer l’actualité en posts LinkedIn sourcés.',
  industry: 'SaaS B2B',
  keywords: 'veille, marketing, linkedin',
  topics: 'communication, contenu',
  language: 'Français',
  tone: 'Clair et professionnel',
  carnet: '0123456789abcdef0123456789abcdef',
};

test('fréquence Personnalisée accepte 3 jours choisis et les déclenche dans slotFor', () => {
  const res = validateProfileInput({
    ...BASE,
    frequency: 'Personnalisée',
    customDays: '1,3,5',
    hour1: '10:00',
    durationMonths: '2',
  });
  assert.equal(res.valid, true, res.errors.join(', '));
  assert.equal(res.input.frequency, 'Custom');
  assert.deepEqual(res.input.days, [1, 3, 5]);

  const built = buildProfile(res.input);
  assert.equal(built.persist, true);
  assert.deepEqual(built.profile.schedule.days, [1, 3, 5]);
  assert.deepEqual(built.profile.schedule.times, ['10:00', '10:00', '10:00']);

  // Mercredi 2026-12-16 à 10:05 Paris (UTC+1 -> 09:05Z)
  const wed = new Date('2026-12-16T09:05:00Z');
  const slot = slotFor(wed, 'Europe/Paris', built.profile.schedule.days, built.profile.schedule.time, built.profile.profile_key, built.profile.schedule.times, 15, { frequency: 'Custom' });
  assert.equal(slot.due, true);

  const next = nextScheduledSlot(wed, 'Europe/Paris', built.profile.schedule.days, built.profile.schedule.time, built.profile.schedule.times, { frequency: 'Custom' });
  assert.ok(next);
  assert.equal(next.day, 5); // Vendredi
});

test('fréquence Personnalisée refuse une sélection vide sans jour', () => {
  const res = validateProfileInput({
    ...BASE,
    frequency: 'Personnalisée',
    customDays: '',
    hour1: '09:00',
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('au moins un jour')));
});

test('Une seule fois planifiée à une date précise valide onceDate et déclenche slotFor exactement ce jour-là', () => {
  const res = validateProfileInput({
    ...BASE,
    frequency: 'Une seule fois',
    onceMode: 'scheduled',
    onceDate: '2026-12-22',
    hour1: '09:00',
  });
  assert.equal(res.valid, true, res.errors.join(', '));
  assert.equal(res.input.onceDate, '2026-12-22');

  const built = buildProfile(res.input);
  assert.equal(built.persist, true);
  assert.equal(built.profile.schedule.onceDate, '2026-12-22');

  const onTime = new Date('2026-12-22T08:05:00Z'); // 09:05 Paris
  const wrongDay = new Date('2026-12-23T08:05:00Z');
  const s1 = slotFor(onTime, 'Europe/Paris', [], '09:00', built.profile.profile_key, ['09:00'], 15, { frequency: 'Run once', onceDate: '2026-12-22' });
  const s2 = slotFor(wrongDay, 'Europe/Paris', [], '09:00', built.profile.profile_key, ['09:00'], 15, { frequency: 'Run once', onceDate: '2026-12-22' });
  assert.equal(s1.due, true);
  assert.equal(s2.due, false);

  const before = new Date('2026-12-20T08:00:00Z');
  const next = nextScheduledSlot(before, 'Europe/Paris', [], '09:00', ['09:00'], { frequency: 'Run once', onceDate: '2026-12-22' });
  assert.ok(next);
  assert.equal(next.time, '09:00');
});
