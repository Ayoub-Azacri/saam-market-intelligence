import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT, UI_LOCALES } from '../src/lib/i18n';

test('i18n : les 5 langues (FR, EN, ES, IT, DE) ont 100 % des clés traduites', () => {
  const frKeys = Object.keys(DICT.fr).sort();
  assert.equal(UI_LOCALES.length, 5);
  for (const { code } of UI_LOCALES) {
    const keys = Object.keys(DICT[code]).sort();
    assert.deepEqual(keys, frKeys, `Clés manquantes ou en trop pour ${code}`);
    for (const k of frKeys) {
      assert.ok(String((DICT[code] as any)[k]).trim().length > 0, `Valeur vide pour ${code}.${k}`);
    }
  }
});
