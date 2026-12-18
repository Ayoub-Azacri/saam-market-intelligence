import test from 'node:test';
import assert from 'node:assert/strict';
import { store } from '../src/lib/client';

test('store.syncOwner isolates carnet codes across different accounts and preserves each owner on switch back', () => {
  const mem = new Map<string, string>();
  const prevStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
    removeItem: (k: string) => { mem.delete(k); },
  };
  try {
    // Legacy un-tagged carnet left over from old session
    mem.set('fpa.carnet', 'old_untagged_carnet_code_1111');
    store.syncOwner('user-new-email');
    assert.equal(store.carnet(), '', 'New user must not inherit legacy untagged carnet');

    // New user creates their own carnet
    store.setCarnet('new_user_carnet_2222');
    assert.equal(store.carnet(), 'new_user_carnet_2222');

    // Sign out clears active carnet while keeping per-user backup
    store.signOutClear();
    assert.equal(store.carnet(), '');

    // Another account signs in -> starts fresh
    store.syncOwner('user-second-account');
    assert.equal(store.carnet(), '');
    store.setCarnet('second_user_carnet_3333');

    // Original user signs back in -> restores their own carnet, not second user's
    store.syncOwner('user-new-email');
    assert.equal(store.carnet(), 'new_user_carnet_2222');
  } finally {
    (globalThis as any).localStorage = prevStorage;
  }
});
