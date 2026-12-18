import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodePendingLinkedin,
  encodePendingLinkedin,
  safeLinkedinReturnPath,
} from '../src/lib/linkedin-pending';

process.env.TOKEN_KEY = process.env.TOKEN_KEY || 'a'.repeat(64);

test('safeLinkedinReturnPath n’autorise que les routes internes prévues', () => {
  assert.equal(safeLinkedinReturnPath('/bienvenue'), '/bienvenue');
  assert.equal(safeLinkedinReturnPath('/carnet'), '/carnet');
  assert.equal(safeLinkedinReturnPath('/generer'), '/generer');
  assert.equal(safeLinkedinReturnPath('https://evil.example'), '/carnet');
  assert.equal(safeLinkedinReturnPath('//evil.example'), '/carnet');
  assert.equal(safeLinkedinReturnPath(''), '/carnet');
});

test('encodePendingLinkedin et decodePendingLinkedin conservent un jeton valide et rejettent les expirés', () => {
  const future = new Date(Date.now() + 3600_000).toISOString();
  const payload = { sub: 'li-123', name: 'Camille', token: 'enc-tok', expires_at: future };
  const encoded = encodePendingLinkedin(payload);
  const decoded = decodePendingLinkedin(encoded);
  assert.deepEqual(decoded, payload);

  const expired = encodePendingLinkedin({
    ...payload,
    expires_at: new Date(Date.now() - 10_000).toISOString(),
  });
  assert.equal(decodePendingLinkedin(expired), null);
  assert.equal(decodePendingLinkedin('not-a-valid-cipher'), null);
});
