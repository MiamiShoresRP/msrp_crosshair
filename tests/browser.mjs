import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const htmlRoot = path.join(root, 'html');
const shots = '/opt/cursor/artifacts';
const logo = path.join(htmlRoot, 'assets', 'logo.png');
fs.mkdirSync(shots, { recursive: true });

const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = path.normalize(path.join(htmlRoot, decodeURIComponent(url.pathname)));
  if (!file.startsWith(htmlRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end('missing');
    return;
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(8765, '127.0.0.1', resolve));

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
await page.setRequestInterception(true);
page.on('request', (request) => {
  const url = request.url();
  if (url.includes('diesel-test-crosshair')) {
    request.respond({
      status: 200,
      contentType: 'image/png',
      headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
      body: fs.readFileSync(logo),
    });
    return;
  }
  if (url.includes('missing-crosshair')) {
    request.respond({ status: 404, contentType: 'text/plain', body: 'missing' });
    return;
  }
  request.continue();
});

const fail = (message) => {
  throw new Error(message);
};
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('diesel_crosshair_state_v1')));
const pixels = (id) => page.evaluate((canvasId) => {
  const canvas = document.getElementById(canvasId);
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let count = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 16) count += 1;
  return count;
}, id);
const shot = (name) => page.screenshot({ path: path.join(shots, name), fullPage: false });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  await page.evaluateOnNewDocument(() => {
    if (!sessionStorage.getItem('diesel-test-ready')) {
      localStorage.clear();
      sessionStorage.setItem('diesel-test-ready', '1');
    }
  });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#app:not(.hidden) #pageTitle');
  await page.waitForFunction(() => document.querySelectorAll('#libraryGrid canvas').length >= 30 || document.querySelector('#pageTitle')?.textContent === 'Dashboard');
  if (pageErrors.length) fail(pageErrors.join('\n'));

  const title = await page.$eval('#pageTitle', (node) => node.textContent);
  if (title !== 'Dashboard') fail('Dashboard did not open, got ' + title);
  const logoBox = await page.$eval('.brand-logo', (img) => ({ w: img.naturalWidth, h: img.naturalHeight, complete: img.complete }));
  if (!logoBox.complete || logoBox.w < 100) fail('Logo did not load');
  await shot('crosshair-dashboard.png');

  const pages = [
    ['library', 'Crosshair library'],
    ['customize', 'Customize'],
    ['images', 'Custom images'],
    ['presets', 'Presets'],
    ['settings', 'Settings'],
    ['dashboard', 'Dashboard'],
  ];
  for (const [id, heading] of pages) {
    await page.click(`.nav-btn[data-page="${id}"]`);
    await page.waitForFunction((expected) => document.querySelector('#pageTitle').textContent === expected, {}, heading);
  }
  await shot('crosshair-dashboard.png');

  await page.click('.nav-btn[data-page="library"]');
  await page.waitForSelector('#libraryGrid .style-card');
  const styleCount = await page.$$eval('#libraryGrid .style-card', (nodes) => nodes.length);
  if (styleCount < 30) fail('Expected 30+ styles, saw ' + styleCount);
  const blank = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#libraryGrid canvas')];
    return cards.filter((canvas) => {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 16) count += 1;
      return count < 4;
    }).length;
  });
  if (blank) fail(blank + ' library previews drew nothing');
  await shot('crosshair-library.png');

  await page.type('#librarySearch', 'valorant');
  await page.waitForFunction(() => document.querySelectorAll('#libraryGrid .style-card').length === 2);
  const names = await page.$$eval('.style-name', (nodes) => nodes.map((node) => node.textContent));
  if (names.includes('Hexagon')) fail('Search leaked an unrelated style');
  await page.click('#librarySearch', { clickCount: 3 });
  await page.keyboard.press('Backspace');
  await page.click('#libraryChips [data-category="circle"]');
  await page.waitForFunction(() => document.querySelector('[data-style="circle"]') && !document.querySelector('[data-style="hexagon"]'));
  await page.click('#libraryChips [data-category="all"]');

  await page.click('[data-action="fav-style"][data-style="hexagon"]');
  await page.waitForFunction(() => {
    const raw = localStorage.getItem('diesel_crosshair_state_v1');
    return raw && JSON.parse(raw).favoriteStyles.includes('hexagon');
  });
  await page.click('#libraryChips [data-category="favorites"]');
  await page.waitForFunction(() => document.querySelectorAll('#libraryGrid .style-card').length === 1);
  await page.click('#libraryChips [data-category="all"]');

  const before = await pixels('previewCanvas');
  await page.click('[data-action="select-style"][data-style="hexagon"]');
  await page.waitForFunction(() => document.querySelector('#metaStyle').textContent === 'Hexagon');
  const afterHex = await pixels('previewCanvas');
  if (afterHex < 20) fail('Hexagon preview is empty');
  if (before === afterHex) fail('Selecting a style did not change the preview');

  await page.click('.nav-btn[data-page="customize"]');
  await page.waitForSelector('[data-slider="thickness"] input');
  await shot('crosshair-customize.png');
  await page.$eval('[data-slider="thickness"] input', (input) => {
    input.value = '8';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click('[data-toggle="centerDot"]');
  await page.click('[data-toggle="useSeparateColors"]');
  await page.waitForSelector('[data-color-row="colorArms"]:not([hidden])');
  await page.click('[data-toggle="glow"]');
  await page.waitForSelector('[data-slider="glowStrength"]:not([hidden])');
  await page.$eval('[data-hex="color"]', (input) => {
    input.value = '#00ffaa';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(200);
  let state = await saved();
  if (state.profiles.universal.thickness !== 8) fail('Thickness was not saved');
  if (state.profiles.universal.centerDot !== true) fail('Center dot was not saved');
  if (state.profiles.universal.useSeparateColors !== true) fail('Separate colors were not saved');
  if (state.profiles.universal.glow !== true) fail('Glow was not saved');
  if (state.profiles.universal.color !== '#00FFAA') fail('Hex color was not saved: ' + state.profiles.universal.color);
  const dotted = await pixels('previewCanvas');
  if (dotted < 20) fail('Customized preview is empty');

  await page.click('#savePresetBtn');
  await page.waitForSelector('#modal:not(.hidden) #nameField');
  await page.$eval('#nameField', (input) => { input.value = 'Range night'; });
  await page.click('#modalOk');
  await page.waitForFunction(() => !document.querySelector('#modal:not(.hidden)'));
  await page.click('.nav-btn[data-page="presets"]');
  await page.waitForFunction(() => document.body.textContent.includes('Range night'));
  await shot('crosshair-presets.png');

  const presetId = await page.$eval('[data-action="rename-preset"]', (node) => node.dataset.id);
  await page.click(`[data-action="rename-preset"][data-id="${presetId}"]`);
  await page.waitForSelector('#modal:not(.hidden) input');
  await page.$eval('#modalExtra input', (input) => { input.value = 'Harbor'; });
  await page.click('#modalOk');
  await page.waitForFunction(() => document.body.textContent.includes('Harbor') && !document.body.textContent.includes('Range night'));

  await page.click(`[data-action="duplicate-preset"][data-id="${presetId}"]`);
  await page.waitForFunction(() => document.querySelectorAll('.preset').length === 2);
  await page.click(`[data-action="fav-preset"][data-id="${presetId}"]`);
  await page.waitForFunction(() => {
    const data = JSON.parse(localStorage.getItem('diesel_crosshair_state_v1'));
    return data.presets.some((preset) => preset.id === document.querySelector('[data-action="fav-preset"].on, .preset .star.on')?.dataset?.id || preset.favorite);
  });

  await page.click('.nav-btn[data-page="library"]');
  await page.click('[data-action="select-style"][data-style="dot"]');
  await page.waitForFunction(() => document.querySelector('#metaStyle').textContent === 'Dot');
  await page.click('.nav-btn[data-page="presets"]');
  await page.click(`[data-action="load-preset"][data-id="${presetId}"]`);
  await page.waitForFunction(() => document.querySelector('#metaStyle').textContent === 'Hexagon');

  await page.click(`[data-action="export-preset"][data-id="${presetId}"]`);
  await page.waitForSelector('#modal textarea');
  const exported = await page.$eval('#modal textarea', (node) => node.value);
  if (!exported.includes('"format": "diesel_crosshair"') || !exported.includes('Harbor')) fail('Export JSON is incomplete');
  await page.click('#modalCancel');

  const copyId = await page.evaluate((keep) => {
    const button = [...document.querySelectorAll('[data-action="delete-preset"]')].find((node) => node.dataset.id !== keep);
    return button.dataset.id;
  }, presetId);
  await page.click(`[data-action="delete-preset"][data-id="${copyId}"]`);
  await page.click('#modalOk');
  await page.waitForFunction(() => document.querySelectorAll('.preset').length === 1);

  await page.click('#presetImport');
  await page.waitForSelector('#modal textarea');
  await page.$eval('#modal textarea', (node) => { node.value = '{ not json'; });
  await page.click('#modalOk');
  await page.waitForFunction(() => document.querySelector('#modal .form-error')?.textContent.includes('not valid JSON'));
  const pack = JSON.stringify({
    format: 'diesel_crosshair',
    preset: { name: 'Imported dot', crosshair: { style: 'circle', color: '#FF6A1A' } },
  });
  await page.$eval('#modal textarea', (node, value) => { node.value = value; }, pack);
  await page.click('#modalOk');
  await page.waitForFunction(() => document.body.textContent.includes('Imported dot'));

  await page.click('.nav-btn[data-page="images"]');
  await shot('crosshair-images.png');
  const badUrls = [
    ['http://i.imgur.com/a.png', 'HTTPS'],
    ['https://127.0.0.1/a.png', 'private'],
    ['https://files.example.com/notes.txt', 'direct PNG'],
    ['https://r2.fivemanage.com/image/missing-crosshair', 'Could not load'],
  ];
  for (const [url, snippet] of badUrls) {
    await page.$eval('#imageUrl', (input, value) => { input.value = value; }, url);
    await page.click('#imageAdd');
    await page.waitForFunction((needle) => (document.querySelector('#imageError')?.textContent || '').toLowerCase().includes(needle.toLowerCase()), {}, snippet);
  }
  await page.$eval('#imageName', (input) => { input.value = 'Server mark'; });
  await page.$eval('#imageUrl', (input) => { input.value = 'https://r2.fivemanage.com/image/diesel-test-crosshair.png'; });
  await page.click('#imageAdd');
  await page.waitForFunction(() => document.body.textContent.includes('Server mark'));
  await page.click('[data-action="use-image"]');
  await page.waitForFunction(() => document.querySelector('#metaStyle').textContent === 'Custom image');
  await page.waitForFunction(() => !document.querySelector('#previewNote').textContent.toLowerCase().includes('failed'));
  if (await pixels('previewCanvas') < 20) fail('Custom image did not draw');
  await page.$eval('#imageGrid input[data-key="size"]', (input) => {
    input.value = '96';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(200);
  state = await saved();
  if (state.profiles.universal.imageSize !== 96) fail('Image size was not saved');
  if (!state.images.length) fail('Image record missing');

  await page.click('.nav-btn[data-page="settings"]');
  await shot('crosshair-settings.png');
  const commands = await page.$eval('#keyList', (node) => node.textContent);
  if (!commands.includes('/crosshair') || !commands.includes('/crosshairtoggle') || !commands.includes('/crosshairreset') || !commands.includes('F6')) {
    fail('Keybind help is missing: ' + commands);
  }
  await page.click('#page-settings [data-setting="universal"]');
  await page.click('#page-settings [data-action="edit-target"][data-target="rifle"]');
  await page.waitForFunction(() => document.querySelector('#pageTitle').textContent === 'Customize');
  await page.click('.nav-btn[data-page="library"]');
  await page.click('[data-action="select-style"][data-style="sniper"]');
  await page.click('.nav-btn[data-page="settings"]');
  await page.click('#page-settings [data-action="edit-target"][data-target="pistol"]');
  await page.click('.nav-btn[data-page="library"]');
  await page.click('[data-action="select-style"][data-style="square"]');
  await sleep(200);
  state = await saved();
  if (state.universal !== false) fail('Universal did not turn off');
  if (state.profiles.rifle.style !== 'sniper') fail('Rifle profile was overwritten: ' + state.profiles.rifle.style);
  if (state.profiles.pistol.style !== 'square') fail('Pistol profile was not saved');
  if (state.profiles.universal.style === 'square' && state.profiles.universal.imageUrl) {
    fail('Universal image profile was replaced by the pistol edit');
  }

  await page.click('.nav-btn[data-page="settings"]');
  await page.click('[data-action="copy-all"]');
  await sleep(150);
  state = await saved();
  if (state.profiles.rifle.style !== state.profiles.universal.style) fail('Copy universal did not reach rifles');

  await page.click('[data-action="reroll"]');
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((node) => node.textContent.includes('Turn on random')));
  await page.click('[data-setting="randomEnabled"]');
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((node) => node.textContent.includes('Rolled')));

  await page.click('.nav-btn[data-page="presets"]');
  const beforeReset = await page.$$eval('.preset', (nodes) => nodes.length);
  if (beforeReset < 1) fail('Presets disappeared');
  await page.click('.nav-btn[data-page="customize"]');
  await page.click('[data-action="reset-profile"]');
  await sleep(150);
  state = await saved();
  if (state.profiles[state.editorTarget].style !== 'classic') fail('Profile reset did not restore classic');
  if (!state.presets.length) fail('Profile reset deleted presets');

  await page.click('.nav-btn[data-page="settings"]');
  await page.click('[data-action="reset-all"]');
  await page.click('#modalOk');
  await page.waitForFunction(() => {
    const data = JSON.parse(localStorage.getItem('diesel_crosshair_state_v1') || '{}');
    return data.presets && data.presets.length === 0 && data.images && data.images.length === 0 && data.profiles?.universal?.style === 'classic';
  });

  await page.click('#enableSwitch');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#app.hidden');
  const hudHidden = await page.$eval('#hud', (node) => node.classList.contains('hidden'));
  if (!hudHidden) fail('Disabled crosshair stayed on the HUD');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#app:not(.hidden)');
  state = await saved();
  if (state.enabled !== false) fail('Enabled flag did not survive reload');
  if (state.profiles.universal.style !== 'classic') fail('Reset did not survive reload');
  await page.click('#enableSwitch');
  await sleep(150);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#hud').classList.contains('hidden'));
  if (await pixels('hudCanvas') < 10) fail('In-game crosshair canvas is empty');
  await shot('crosshair-hud.png');

  if (pageErrors.length) fail(pageErrors.join('\n'));
  console.log('browser checks passed');
} catch (error) {
  await page.screenshot({ path: path.join(shots, 'crosshair-failure.png') }).catch(() => {});
  console.error(pageErrors);
  throw error;
} finally {
  await browser.close();
  server.close();
}
