// Parcours complet avec captures (bureau 1440 et téléphone 390) dans /tmp/shots. Contrôle aussi erreurs JS et débordement horizontal.
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3123';
fs.mkdirSync('/tmp/shots', { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const problems = [];
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(name + ' erreur JS : ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(name + ' console : ' + m.text()); });
  await page.addInitScript(() => localStorage.setItem('fpa.invite', 'test-invite'));
  const shot = async (n) => { await page.waitForTimeout(350); await page.screenshot({ path: `/tmp/shots/${name}-${n}.png`, fullPage: true }); const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (w > 1) problems.push(`${name} ${n} : débordement horizontal de ${w}px`); };
  await page.goto(BASE + '/'); await shot('1-accueil');
  // erreur volontaire : champs vides
  await page.fill('#invite', 'mauvais-code'); await page.click('text=Analyser mon entreprise');
  await page.waitForSelector('[role=alert]'); await shot('1b-erreur');
  await page.fill('#invite', 'test-invite'); await page.fill('#startup', 'FactuFacile'); await page.fill('#website', 'factufacile.fr');
  await page.click('text=Analyser mon entreprise');
  await page.waitForSelector('text=Voici ce que nous avons compris'); await shot('2-profil');
  await page.click('text=Enregistrer et lancer la veille');
  await page.waitForSelector('text=Choisissez votre angle', { timeout: 60000 });
  await page.click('label[for=angle-0]'); await shot('4-angles');
  await page.click('text=Rédiger le brouillon');
  await page.waitForSelector('text=Avant de valider', { timeout: 60000 }); await shot('5-brouillon');
  for (const cb of await page.locator('input[type=checkbox]').all()) { await cb.check(); }
  await shot('5b-coches');
  await page.click('text=Valider le contenu');
  await page.waitForSelector('text=Texte validé', { timeout: 30000 }); await shot('6-remise');
  await page.goto(BASE + '/carnet'); await page.waitForSelector('text=Mes contenus'); await shot('7-carnet');
  await page.goto(BASE + '/confidentialite'); await shot('8-confidentialite');
  await page.goto(BASE + '/page-inconnue'); await shot('9-introuvable');
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join('\n') : 'Aucun problème détecté');
process.exit(problems.length ? 1 : 0);
