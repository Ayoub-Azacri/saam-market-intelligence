import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAnalytics } from '../src/lib/analytics';

test('analytics : agrège générés/validés/publiés, formats, délai moyen, top sources et filtre de période', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  const runs = [
    {
      id: '1',
      status: 'published',
      created_at: '2026-12-16T10:00:00Z',
      updated_at: '2026-12-16T10:30:00Z',
      state: { draft: { format: 'LinkedIn post', sources: [{ url: 'https://www.impots.gouv.fr/a' }] } },
    },
    {
      id: '2',
      status: 'approved',
      created_at: '2026-12-10T09:00:00Z',
      updated_at: '2026-12-10T10:00:00Z',
      state: { draft: { format: 'Newsletter', sources: [{ url: 'https://www.impots.gouv.fr/b' }, { url: 'https://www.lesechos.fr/c' }] } },
    },
    {
      id: '3',
      status: 'awaiting_approval',
      created_at: '2026-11-01T09:00:00Z',
      updated_at: '2026-11-01T09:10:00Z',
      state: { draft: { format: 'LinkedIn post', sources: [{ url: 'https://www.bfmtv.com/d' }] } },
    },
  ];
  const feedback = [
    { rating: 'oui', created_at: '2026-12-16T11:00:00Z' },
    { rating: 'un-peu', created_at: '2026-12-15T11:00:00Z' },
    { rating: 'non', created_at: '2026-10-01T11:00:00Z' },
  ];

  const a90 = computeAnalytics(runs, feedback, 90, now);
  assert.equal(a90.totals.generated, 3);
  assert.equal(a90.totals.validated, 2);
  assert.equal(a90.totals.published, 1);
  assert.equal(a90.totals.avgValidationMinutes, 45);
  assert.equal(a90.formats[0].format, 'LinkedIn post');
  assert.equal(a90.formats[0].count, 2);
  assert.equal(a90.topSources[0].domain, 'impots.gouv.fr');
  assert.equal(a90.topSources[0].count, 2);
  assert.equal(a90.timeSaved.oui, 1);
  assert.equal(a90.timeSaved.unPeu, 1);
  assert.equal(a90.timeSaved.non, 1);

  const a7 = computeAnalytics(runs, feedback, 7, now);
  assert.equal(a7.totals.generated, 1);
  assert.equal(a7.totals.published, 1);
  assert.equal(a7.timeSaved.non, 0);
});
