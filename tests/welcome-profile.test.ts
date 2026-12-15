import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, fileLimit, fileSchema, limits, previewText, profileSchema, sizes, suggestionInput, tones, values } from '../src/lib/welcome-profile';

const profile = { ...blank, company: 'Atelier du Levant', context: 'Nous aidons les petits commerces à démarrer en ligne.', size: sizes[1], tone: tones[0] };

test('le profil complète les réponses obligatoires et refuse les champs non autorisés', () => {
  assert.ok(profileSchema.safeParse(profile).success);
  assert.ok(!profileSchema.safeParse(blank).success);
  assert.ok(!profileSchema.safeParse({ ...profile, user_id: 'un autre compte' }).success);
  assert.ok(!profileSchema.safeParse({ ...profile, values: ['hors liste'] }).success);
  assert.ok(!profileSchema.safeParse({ ...profile, limits: [limits[0], limits[0]] }).success);
  assert.ok(!profileSchema.safeParse({ ...profile, competitors: ['En interne', 'en interne'] }).success);
});

test('les fichiers ne dépassent pas la taille prévue et restent des textes Markdown', () => {
  assert.ok(fileSchema.safeParse({ name: 'contexte.MD', text: '# Notes\nUn exemple.' }).success);
  for (const file of [{ name: '../notes.md', text: 'Notes' }, { name: 'notes.html', text: 'Notes' }, { name: 'notes.md', text: '  ' }, { name: 'notes.md', text: '\u0001' }, { name: 'notes.md', text: 'é'.repeat(fileLimit) }]) {
    assert.ok(!fileSchema.safeParse(file).success);
  }
});

test('les suggestions ne reçoivent que les réponses utiles et les aperçus varient avec le choix', () => {
  const { company, context, audience, size, files } = profile;
  assert.ok(suggestionInput.safeParse({ company, context, audience, size, files }).success);
  assert.ok(!suggestionInput.safeParse({ company, context, audience, size, files, instructions: 'Non requis' }).success);
  assert.notEqual(previewText(profile, 6), previewText({ ...profile, tone: tones[2] }, 6));
  assert.notEqual(previewText({ ...profile, values: [values[0]] }, 7), previewText({ ...profile, values: [values[1]] }, 7));
});

test('chaque question a un aperçu avant la saisie', () => {
  const examples = Array.from({ length: Object.keys(blank).length }, (_, step) => previewText(blank, step));
  assert.equal(new Set(examples).size, examples.length);
  assert.match(previewText(profile, 0), /Atelier du Levant/);
  assert.match(previewText(profile, 1), /petits commerces/);
});
