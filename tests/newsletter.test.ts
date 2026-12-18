import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBentoNewsletter } from '../src/lib/newsletter';

test('newsletter bento : HTML 600px, charte Newsjacking, échappement XSS et lien de désinscription', () => {
  const { html, plainText } = buildBentoNewsletter({
    title: 'Facturation électronique : <script>alert(1)</script> 45 % prêts',
    text: 'Les PME accélèrent leur passage à la facturation électronique avec 45 % des entreprises déjà équipées.\n\nLes cabinets doivent accompagner leurs clients sur le choix d’une plateforme agréée avant l’échéance.',
    company: 'FactuPilot',
    sources: [{ url: 'https://www.impots.gouv.fr/facturation-electronique' }],
    dateLabel: '17 décembre 2026',
  });

  assert.match(html, /width="600"/);
  assert.match(html, /#6b3fd4/);
  assert.match(html, /#efeafb/);
  assert.match(html, /#FF645B/);
  assert.match(html, /border-radius:24px/);
  assert.match(html, /Ce que ça change pour vous/);
  assert.match(html, /45 %/);
  assert.match(html, /impots\.gouv\.fr/);
  assert.match(html, /désinscrire/i);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /linear-gradient/i);
  assert.match(plainText, /FactuPilot/);
  assert.match(plainText, /https:\/\/www\.impots\.gouv\.fr\/facturation-electronique/);
});
