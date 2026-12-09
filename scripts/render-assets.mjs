/**
 * A megosztási kép (public/og.png) és az iOS-ikon (public/apple-touch-icon.png) előállítása.
 * Futtatás: npm run assets. A betűk a helyi @fontsource csomagokból jönnek, hálózat nem kell.
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const font = (pkg, file) => pathToFileURL(join(root, 'node_modules/@fontsource', pkg, 'files', file)).href;
const favicon = await readFile(join(root, 'public/favicon.svg'), 'utf8');

const fonts = `
  @font-face { font-family: Zilla; font-weight: 700; src: url(${font('zilla-slab', 'zilla-slab-latin-700-normal.woff2')}); unicode-range: U+0000-00FF; }
  @font-face { font-family: Zilla; font-weight: 700; src: url(${font('zilla-slab', 'zilla-slab-latin-ext-700-normal.woff2')}); unicode-range: U+0100-024F; }
  @font-face { font-family: Sans; font-weight: 600; src: url(${font('source-sans-3', 'source-sans-3-latin-600-normal.woff2')}); unicode-range: U+0000-00FF; }
  @font-face { font-family: Sans; font-weight: 600; src: url(${font('source-sans-3', 'source-sans-3-latin-ext-600-normal.woff2')}); unicode-range: U+0100-024F; }
`;

const oils = ['#f4d468', '#ecbd3d', '#df9f2a', '#c78323', '#a5651d', '#7d4818', '#563112'];

const og = `<!doctype html><html lang="hu"><head><meta charset="utf-8"><style>
  ${fonts}
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; background: #0e3b27; color: #eef3ef; font-family: Sans; }
  .wrap { position: relative; display: grid; grid-template-columns: 1fr 340px; gap: 48px; height: 622px; padding: 64px 72px; }
  .brand { display: flex; align-items: center; gap: 16px; font-family: Zilla; font-size: 34px; }
  .brand svg { width: 56px; height: 56px; }
  h1 { margin-top: 64px; font-family: Zilla; font-size: 66px; line-height: 1.05; letter-spacing: -0.02em; }
  h1 > span { display: block; }
  .used { color: #e9b98a; }
  .fresh-mark { background: linear-gradient(#ecbd3d, #ecbd3d) 0 94% / 100% 7px no-repeat; }
  .used-mark { background: linear-gradient(#a5651d, #a5651d) 0 94% / 100% 7px no-repeat; }
  .meta { position: absolute; left: 72px; bottom: 56px; font-size: 28px; color: #b9c8bf; }
  .meta b { color: #eef3ef; }
  .shelf { align-self: center; display: flex; align-items: flex-end; gap: 12px; padding-bottom: 12px; border-bottom: 4px solid rgba(238,243,239,.3); }
  .vial { position: relative; flex: 1; height: 300px; border: 3px solid rgba(238,243,239,.5); border-top: 0; border-radius: 4px 4px 30px 30px; overflow: hidden; }
  .vial::before { content: ''; position: absolute; top: 0; left: -3px; right: -3px; height: 8px; border-radius: 4px; background: rgba(238,243,239,.55); z-index: 1; }
  .vial::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 74%; background: var(--c); }
  .strip { position: absolute; left: 0; right: 0; bottom: 0; display: flex; height: 8px; }
  .strip i { flex: 1; }
</style></head><body>
  <div class="wrap">
    <div>
      <div class="brand">${favicon}<span>Neptun Olaj</span></div>
      <h1><span>Hozzuk a <span class="fresh-mark">friss olajat</span>.</span><span class="used">Visszük a <span class="used-mark">használtat</span>.</span></h1>
    </div>
    <div class="shelf">${oils.map((c) => `<span class="vial" style="--c:${c}"></span>`).join('')}</div>
  </div>
  <p class="meta"><b>+36 1 269 2216</b> · neptunolaj.hu</p>
  <div class="strip">${oils.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
</body></html>`;

const touch = `<!doctype html><html><head><meta charset="utf-8"><style>
  * { margin: 0; } body { width: 180px; height: 180px; background: #fff; display: grid; place-items: center; }
  svg { width: 150px; height: 150px; } svg rect { stroke: none; }
</style></head><body>${favicon}</body></html>`;

const dir = await mkdtemp(join(tmpdir(), 'neptun-assets-'));
const browser = await chromium.launch();
try {
  for (const [name, html, width, height] of [
    ['og.png', og, 1200, 630],
    ['apple-touch-icon.png', touch, 180, 180],
  ]) {
    const file = join(dir, `${name}.html`);
    await writeFile(file, html);
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(file).href);
    await page.evaluate('document.fonts.ready');
    await page.screenshot({ path: join(root, 'public', name) });
    await page.close();
    process.stdout.write(`public/${name}\n`);
  }
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
