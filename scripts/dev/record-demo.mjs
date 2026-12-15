// Enregistre le parcours (faux fournisseurs, base en mémoire) puis applique un effet de zoom au montage (ffmpeg).
// Sortie : public/demo/demo.mp4, demo.webm, poster.jpg et demo.gif. Usage : node scripts/dev/record-demo.mjs
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3123';
const W = 1600, H = 900, OUT_W = 1280, OUT_H = 720;
const tmp = '/tmp/demo-rec'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
fs.mkdirSync('public/demo', { recursive: true });

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } }, locale: 'fr-FR' });
const page = await ctx.newPage();
const t0 = Date.now(); const now = () => (Date.now() - t0) / 1000;
await page.addInitScript(() => {
  localStorage.setItem('fpa.invite', 'test-invite');
  // Curseur visible dans la vidéo : un disque qui suit la souris, avec une onde au clic.
  const make = () => {
    if (document.getElementById('__cur')) return;
    const c = document.createElement('div'); c.id = '__cur';
    c.style.cssText = 'position:fixed;left:-50px;top:-50px;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(29,29,31,.78);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;transition:transform .12s ease';
    document.documentElement.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => { c.style.transform = 'scale(.7)'; }, true);
    addEventListener('mouseup', () => { c.style.transform = 'scale(1)'; }, true);
  };
  addEventListener('DOMContentLoaded', make); if (document.readyState !== 'loading') make();
});

const keys = [{ t: 0, z: 1, cx: W / 2, cy: H / 2 }];       // images clés du zoom : temps, facteur, centre
const wait = (ms) => page.waitForTimeout(ms);
let lastCursor = { x: W / 2, y: H / 2 };
async function center(loc) { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; }
async function glide(x, y, steps = 28) { await page.mouse.move(x, y, { steps }); lastCursor = { x, y }; }
async function zoom(loc, z = 1.5, hold = 1600) {
  await loc.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(250);
  const c = await center(loc);
  const t = now(); keys.push({ t, z: 1, cx: keys.at(-1).cx, cy: keys.at(-1).cy }, { t: t + 0.9, z, cx: Math.min(W - W / z / 2, Math.max(W / z / 2, c.x)), cy: Math.min(H - H / z / 2, Math.max(H / z / 2, c.y)) });
  await wait(900 + hold);
  const t2 = now(); keys.push({ t: t2, z, cx: keys.at(-1).cx, cy: keys.at(-1).cy }, { t: t2 + 0.8, z: 1, cx: W / 2, cy: H / 2 });
  await wait(800);
}
async function click(loc) { await loc.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(200); const c = await center(loc); await glide(c.x, c.y); await wait(250); await page.mouse.down(); await wait(90); await page.mouse.up(); await wait(350); }
async function type(loc, text) { await click(loc); await page.keyboard.type(text, { delay: 55 }); await wait(250); }

await page.goto(BASE + '/'); await wait(2200);
await click(page.getByRole('link', { name: 'Commencer' }).first()); await wait(1200);
await type(page.locator('#startup'), 'FactuFacile');
await type(page.locator('#website'), 'factufacile.fr');
await zoom(page.getByRole('note'), 1.45, 2000);                       // la notice RGPD
await click(page.getByRole('button', { name: 'Analyser mon entreprise' }));
await page.waitForSelector('text=Voici ce que nous avons compris'); await wait(900);
await zoom(page.locator('#industry2'), 1.5, 1500);
await click(page.getByRole('button', { name: 'Enregistrer et lancer la veille' }));
await page.waitForSelector('text=Choisissez votre angle', { timeout: 60000 }); await wait(1200);
await zoom(page.locator('label[for=angle-0]'), 1.5, 1400);
await click(page.locator('label[for=angle-0]')); await wait(500);
await click(page.getByRole('button', { name: 'Rédiger le brouillon' }));
await page.waitForSelector('text=Avant de valider', { timeout: 60000 }); await wait(1000);
await zoom(page.getByText('L’IA peut se tromper : relisez avant de valider'), 1.5, 1800);
const claim = page.locator('aside input[type=checkbox]').first();
await zoom(claim, 1.45, 800); await click(claim); await click(page.locator('aside input[type=checkbox]').nth(1)); await wait(400);
for (const cb of await page.locator('ul.checklist input[type=checkbox]').all()) { await click(cb); await wait(250); }
await zoom(page.locator('.progress-meter'), 1.5, 1200);
await click(page.getByRole('button', { name: 'Valider le contenu' }));
await page.waitForSelector('text=Texte validé', { timeout: 30000 }); await wait(1200);
await zoom(page.locator('pre.final'), 1.4, 1800);
await wait(1200);
const total = now();
await ctx.close(); await browser.close();

const webm = fs.readdirSync(tmp).find((f) => f.endsWith('.webm'));
const src = `${tmp}/${webm}`;
// Expressions ffmpeg : interpolation lissée (smoothstep) entre les images clés.
const kk = keys.filter((k, i) => i === 0 || k.t > keys[i - 1].t).concat({ ...keys.at(-1), t: total + 5 });
const interp = (field) => {
  let expr = String(kk.at(-1)[field]);
  for (let i = kk.length - 2; i >= 0; i--) {
    const a = kk[i], b = kk[i + 1], u = `clip((t-${a.t.toFixed(3)})/${Math.max(0.001, b.t - a.t).toFixed(3)},0,1)`;
    expr = `if(lt(t,${b.t.toFixed(3)}),${a[field]}+(${b[field]}-${a[field]})*${u}*${u}*(3-2*${u}),${expr})`;
  }
  return expr;
};
const Z = interp('z'), CX = interp('cx'), CY = interp('cy');
const vf = `scale=w='trunc(${W}*(${Z})/2)*2':h='trunc(${H}*(${Z})/2)*2':eval=frame:flags=bicubic,` +
  `crop=${W}:${H}:x='max(0,min(iw-${W},(${CX})*(${Z})-${W / 2}))':y='max(0,min(ih-${H},(${CY})*(${Z})-${H / 2}))',scale=${OUT_W}:${OUT_H}:flags=lanczos,fps=25,format=yuv420p`;
const run = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
run(['-i', src, '-vf', vf, '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-movflags', '+faststart', '-an', '-t', String(total), 'public/demo/demo.mp4.tmp.mp4']);
fs.renameSync('public/demo/demo.mp4.tmp.mp4', 'public/demo/demo.mp4');
run(['-i', 'public/demo/demo.mp4', '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-row-mt', '1', '-an', 'public/demo/demo.webm.tmp.webm']);
fs.renameSync('public/demo/demo.webm.tmp.webm', 'public/demo/demo.webm');
run(['-ss', '1.0', '-i', 'public/demo/demo.mp4', '-frames:v', '1', '-q:v', '3', 'public/demo/poster.jpg']);
run(['-i', 'public/demo/demo.mp4', '-vf', 'fps=7,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', 'public/demo/demo.gif.tmp.gif']);
fs.renameSync('public/demo/demo.gif.tmp.gif', 'public/demo/demo.gif');
for (const f of ['demo.mp4', 'demo.webm', 'demo.gif', 'poster.jpg']) console.log(f, (fs.statSync('public/demo/' + f).size / 1024).toFixed(0) + ' Ko');
console.log('durée', total.toFixed(1), 's');
