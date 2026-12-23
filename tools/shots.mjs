// Capture the 4 entry screenshots from the game's deterministic ?shot= scenes.
import { chromium } from '/home/hatch/workspace/tools/guanmo-studio/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('..', import.meta.url)), 'game');
const outDir = join(fileURLToPath(new URL('..', import.meta.url)), 'screenshots');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try {
    const data = await readFile(join(root, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': types[extname(path)] || 'text/html' }); res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', m => { if (m.type() === 'error') console.log('PAGE ERROR:', m.text()); });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
const shots = [['1-race.jpg','race'],['2-grid.jpg','grid'],['3-title.jpg','title'],['4-finish.jpg','finish']];
for (const [name, shot] of shots) {
  await page.goto(`http://localhost:${port}/index.html?shot=${shot}`);
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(outDir, name), type: 'jpeg', quality: 82 });
  console.log('shot', name);
}
// Playability smoke test: start a real race, hold Up, check the canvas changes.
await page.goto(`http://localhost:${port}/index.html`);
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(4200);
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(3500);
await page.keyboard.down('ArrowLeft'); await page.keyboard.down('ShiftLeft');
await page.waitForTimeout(450);
await page.keyboard.up('ShiftLeft'); await page.keyboard.up('ArrowLeft');
await page.waitForTimeout(1200);
await page.screenshot({ path: '/tmp/kart-playtest.jpg', type: 'jpeg', quality: 82 });
await page.keyboard.up('ArrowUp');
console.log('playtest done');
await browser.close(); server.close();
