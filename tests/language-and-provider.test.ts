import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguageMismatch } from '../src/lib/language';
import { resolveLlmConfig } from '../src/lib/providers';
import { buildDraftPrompt, buildShortlistPrompt } from '../src/lib/prompts-core';
import { parseDraft } from '../src/lib/draft';

test('resolveLlmConfig defaults to Groq and switches to Mistral EU when LLM_PROVIDER=mistral_eu', () => {
  const prev = { ...process.env };
  try {
    delete process.env.LLM_PROVIDER;
    process.env.GROQ_API_KEY = 'g-key';
    delete process.env.GROQ_URL;
    const groq = resolveLlmConfig();
    assert.equal(groq.provider, 'groq');
    assert.equal(groq.endpoint, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(groq.apiKey, 'g-key');

    process.env.LLM_PROVIDER = 'mistral_eu';
    process.env.MISTRAL_API_KEY = 'm-key';
    delete process.env.MISTRAL_URL;
    const mistral = resolveLlmConfig();
    assert.equal(mistral.provider, 'mistral_eu');
    assert.equal(mistral.endpoint, 'https://api.eu.mistral.ai/v1/chat/completions');
    assert.equal(mistral.apiKey, 'm-key');
  } finally {
    process.env = prev;
  }
});

test('detectLanguageMismatch catches French text in English target and English text in French target', () => {
  const frInEn = detectLanguageMismatch(
    'Les entreprises doivent mettre en place une veille avec leurs équipes pour suivre les nouvelles règles.',
    'English',
  );
  assert.equal(frInEn.ok, false);
  assert.equal(frInEn.detected, 'French');

  const enInFr = detectLanguageMismatch(
    'Founders should build a repeatable process with their team to track market updates every week.',
    'French',
  );
  assert.equal(enInFr.ok, false);
  assert.equal(enInFr.detected, 'English');

  const cleanEn = detectLanguageMismatch(
    'Founders should build a repeatable process with their team to track market updates every week.',
    'English',
  );
  assert.equal(cleanEn.ok, true);

  const cleanFr = detectLanguageMismatch(
    'Les entreprises doivent mettre en place une veille avec leurs équipes pour suivre les nouvelles règles.',
    'Français',
  );
  assert.equal(cleanFr.ok, true);
});

test('prompts enforce strict single-language output', () => {
  const shortlist = buildShortlistPrompt({
    ctx: {
      trigger: 'manual',
      persist: false,
      history: [],
      profile: { startup_name: 'SAAM', competitors: ['CompA'], language: 'English' },
    },
    articles: [
      { articleId: 'A1', eligible: true, title: 'News', domain: 'example.com', publishedDate: '2026-12-10', dateStatus: 'ok', textSource: 'jina', text: 'Un article en français sur le marché.' },
    ],
  });
  assert.match(shortlist, /STRICT LANGUAGE RULE/i);

  const draftBase = buildDraftPrompt({
    ctx: { history: [], profile: { startup_name: 'SAAM', language: 'English' } },
    selection: {
      format: 'LinkedIn post',
      language: 'English',
      angleLabel: 'A',
      angle: { hook: 'Hook', stance: 'Stance' },
      note: '',
    },
    authorizedArticles: [
      { url: 'https://example.com/news', title: 'News', domain: 'example.com', publishedDate: '2026-12-10', text: 'A real verified passage about the market update for founders.' },
    ],
  });
  assert.match(draftBase.prompt, /STRICT LANGUAGE RULE/i);
});

test('parseDraft uses English Recently replacement and flags language mix in review_warnings', () => {
  const base = {
    spec: { req: ['hook', 'body'], opt: ['cta'] },
    selection: { format: 'LinkedIn post', language: 'English', angle: { hook: 'H' }, doubtfulIds: [] },
    evidence: [{ id: 'S1-P1', excerpt: 'A verified market update.', url: 'https://example.com/a' }],
    authorizedArticles: [{ url: 'https://example.com/a', publishedDate: '2026-12-10', text: 'A verified market update.' }],
    authorizedUrls: ['https://example.com/a'],
  };
  const payload = JSON.stringify({
    title: 'Market update',
    sections: [
      { key: 'hook', heading: '', body: 'Le 10 décembre 2026, les entreprises doivent suivre cette règle avec leurs équipes.' },
      { key: 'body', heading: '', body: 'Les fondateurs doivent adapter leur stratégie pour rester compétitifs dans le secteur.' },
    ],
    assetInstructions: '',
    sources: [{ claim: 'Market update', evidenceId: 'S1-P1' }],
  });
  const res = parseDraft(base, payload);
  assert.equal(res.json.draft.sections[0].body.startsWith('Recently, '), true);
  assert.ok(
    (res.json.review_warnings || []).some((w: string) => /langue|language/i.test(w)),
    'Expected language mismatch warning',
  );
});

test('buildDraftPrompt requests 3 to 5 targeted hashtags for LinkedIn posts only', () => {
  const mk = (format: string) =>
    buildDraftPrompt({
      ctx: { history: [], profile: { startup_name: 'SAAM', industry: 'Fintech', keywords: ['facturation'], language: 'Français' } },
      selection: {
        format,
        language: 'Français',
        angleLabel: 'A',
        angle: { hook: 'Accroche', stance: 'Position' },
        note: '',
      },
      authorizedArticles: [
        { url: 'https://example.com/news', title: 'Actu', domain: 'example.com', publishedDate: '2026-12-10', text: 'Passage vérifié sur la réforme.' },
      ],
    }).prompt;

  assert.match(mk('LinkedIn post'), /HASHTAGS:.*3 to 5/i);
  assert.match(mk('LinkedIn post + image'), /HASHTAGS:.*3 to 5/i);
  assert.doesNotMatch(mk('Newsletter'), /HASHTAGS:/i);
});

test('parseDraft preserves hashtags section and adds fallback hashtags when LLM omits them', () => {
  const base = {
    ctx: { profile: { industry: 'Fintech', keywords: ['facturation électronique', 'PME'], topics: 'réforme fiscale' } },
    spec: { req: ['hook', 'body'], opt: ['cta', 'hashtags'] },
    selection: { format: 'LinkedIn post', language: 'Français', angle: { hook: 'H' }, doubtfulIds: [] },
    evidence: [{ id: 'S1-P1', excerpt: 'Réforme 2026 confirmée.', url: 'https://example.com/a' }],
    authorizedArticles: [{ url: 'https://example.com/a', publishedDate: '2026-12-10', text: 'Réforme 2026 confirmée.' }],
    authorizedUrls: ['https://example.com/a'],
  };

  const withSection = parseDraft(base, JSON.stringify({
    title: 'Réforme',
    sections: [
      { key: 'hook', heading: '', body: 'La réforme arrive.' },
      { key: 'body', heading: '', body: 'Les PME doivent préparer leurs outils.' },
      { key: 'hashtags', heading: '', body: '#Fintech #FacturationElectronique #PME' },
    ],
    assetInstructions: '',
    sources: [{ claim: 'Réforme', evidenceId: 'S1-P1' }],
  }));
  assert.match(withSection.json.draft.draftText, /#Fintech #FacturationElectronique #PME/);

  const withoutTags = parseDraft(base, JSON.stringify({
    title: 'Réforme',
    sections: [
      { key: 'hook', heading: '', body: 'La réforme arrive.' },
      { key: 'body', heading: '', body: 'Les PME doivent préparer leurs outils.' },
    ],
    assetInstructions: '',
    sources: [{ claim: 'Réforme', evidenceId: 'S1-P1' }],
  }));
  const tags = withoutTags.json.draft.draftText.match(/#[\p{L}\p{N}_]{2,}/gu) || [];
  assert.ok(tags.length >= 3 && tags.length <= 5, `Expected 3-5 fallback hashtags, got: ${tags.join(' ')}`);
});
