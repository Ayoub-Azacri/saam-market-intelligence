import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearDeeplCache,
  resolveDeeplEndpoint,
  translateWithDeepl,
} from '../src/lib/deepl';

test('resolveDeeplEndpoint choisit api-free pour les clés :fx et api pour Pro', () => {
  assert.equal(resolveDeeplEndpoint('abc-123:fx'), 'https://api-free.deepl.com/v2/translate');
  assert.equal(resolveDeeplEndpoint('abc-123'), 'https://api.deepl.com/v2/translate');
});

test('translateWithDeepl appelle DeepL puis sert les requêtes suivantes depuis le cache mémoire', async () => {
  clearDeeplCache();
  let calls = 0;
  const mockFetch: typeof fetch = async (_url, init) => {
    calls++;
    const payload = JSON.parse(String(init?.body || '{}')) as { text: string[]; target_lang: string };
    return new Response(
      JSON.stringify({
        translations: payload.text.map((t) => ({ text: `[${payload.target_lang}] ${t}` })),
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const first = await translateWithDeepl(['Créer votre compte', 'Adresse e-mail'], 'en', {
    apiKey: 'demo-key:fx',
    fetchImpl: mockFetch,
  });
  assert.deepEqual(first.translations, ['[EN] Créer votre compte', '[EN] Adresse e-mail']);
  assert.equal(first.apiCount, 2);
  assert.equal(calls, 1);

  const second = await translateWithDeepl(['Créer votre compte', 'Adresse e-mail'], 'en', {
    apiKey: 'demo-key:fx',
    fetchImpl: mockFetch,
  });
  assert.deepEqual(second.translations, ['[EN] Créer votre compte', '[EN] Adresse e-mail']);
  assert.equal(second.apiCount, 0);
  assert.equal(second.cachedCount, 2);
  assert.equal(calls, 1);
});
