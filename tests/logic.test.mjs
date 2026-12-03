import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Logic = require('../html/js/logic.js');
const Styles = require('../html/js/styles.js');

const allow = {};
Styles.STYLES.forEach((style) => {
  allow[style.id] = true;
});

const root = new URL('..', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8');

test('library has 30 or more unique styles', () => {
  assert.ok(Styles.STYLES.length >= 30);
  const ids = Styles.STYLES.map((style) => style.id);
  assert.equal(new Set(ids).size, ids.length);
  const categories = new Set(Styles.STYLES.map((style) => style.category));
  ['classic', 'dot', 'circle', 'tactical', 'geometric', 'minimal'].forEach((category) => {
    assert.ok(categories.has(category), category);
  });
});

test('style ids and targets match the Lua config', () => {
  const config = read('config.lua');
  const styles = [...config.match(/Config\.StyleIds = \{([\s\S]*?)\}/)[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  const targets = [...config.match(/Config\.Targets = \{([\s\S]*?)\}/)[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(styles, Styles.STYLES.map((style) => style.id));
  assert.deepEqual(targets, Logic.TARGETS);
});

test('every NUI call is registered in the client', () => {
  const app = read('html/js/app.js');
  const client = ['client/main.lua', 'client/state.lua', 'client/validate.lua'].map(read).join('\n');
  const calls = [...app.matchAll(/nui\('([^']+)'/g)].map((match) => match[1]);
  const registered = [...client.matchAll(/RegisterNUICallback\('([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(calls)].sort(), [...new Set(registered)].sort());
  assert.match(client, /RegisterCommand\(Config\.Command/);
  assert.match(client, /RegisterCommand\(Config\.ToggleCommand/);
  assert.match(client, /RegisterCommand\(Config\.ResetCommand/);
  assert.match(client, /RegisterKeyMapping\(Config\.Command/);
  assert.match(client, /RegisterKeyMapping\(Config\.ToggleCommand/);
  assert.match(client, /SetResourceKvp\(Config\.KvpKey/);
  assert.match(client, /HideHudComponentThisFrame\(14\)/);
});

test('defaults and clamps match the documented limits', () => {
  const crosshair = Logic.defaultCrosshair();
  assert.equal(crosshair.style, 'classic');
  assert.equal(crosshair.size, 11);
  assert.equal(crosshair.outline, true);
  assert.equal(crosshair.color, '#FFFFFF');
  assert.equal(crosshair.colorDot, '#FF6A1A');
  const clamped = Logic.validateCrosshair({
    style: 'not-a-style',
    size: 999,
    thickness: 0,
    gap: -5,
    length: 80,
    rotation: 900,
    opacity: 4,
    color: 'fff',
    dotSize: 100,
    imageSize: 1,
  }, allow);
  assert.equal(clamped.style, 'classic');
  assert.equal(clamped.size, 24);
  assert.equal(clamped.thickness, 1);
  assert.equal(clamped.gap, 0);
  assert.equal(clamped.length, 40);
  assert.equal(clamped.rotation, 360);
  assert.equal(clamped.opacity, 1);
  assert.equal(clamped.color, '#FFFFFF');
  assert.equal(clamped.dotSize, 16);
  assert.equal(clamped.imageSize, 12);
  const lua = read('client/validate.lua');
  ['clamp(source.size, 4, 24', 'clamp(source.thickness, 1, 12', 'clamp(source.gap, 0, 30', 'clamp(source.length, 1, 40', 'clamp(source.opacity, 0, 1'].forEach((snippet) => {
    assert.ok(lua.includes(snippet), snippet);
  });
});

test('image URLs are limited to public HTTPS images', () => {
  const accept = [
    'https://i.imgur.com/abcd.png',
    'https://r2.fivemanage.com/image/abcDEF123',
    'https://cdn.discordapp.com/attachments/1/2/cross.png',
    'https://example.com/files/mark.webp?size=large',
  ];
  const reject = [
    'http://i.imgur.com/abcd.png',
    'javascript:alert(1)',
    'https://127.0.0.1/a.png',
    'https://localhost/a.png',
    'https://10.0.0.8/a.png',
    'https://192.168.1.20/a.png',
    'https://user:pass@i.imgur.com/a.png',
    'https://evil.example/not-an-image.bmp',
    'file:///etc/passwd',
    'https://169.254.169.254/a.png',
  ];
  accept.forEach((url) => assert.equal(Logic.validateImageUrl(url).ok, true, url));
  reject.forEach((url) => assert.equal(Logic.validateImageUrl(url).ok, false, url));
});

test('import accepts a preset, a pack, and rejects garbage', () => {
  const state = Logic.defaultState();
  const preset = JSON.stringify({
    format: 'diesel_crosshair',
    preset: { name: '<script>Orange', crosshair: { style: 'valorant', color: '#ff6a1a', size: 500 } },
  });
  const imported = Logic.importData(preset, state, allow, { mode: 'merge' });
  assert.equal(imported.ok, true);
  assert.equal(imported.state.presets.length, 1);
  assert.equal(imported.state.presets[0].name, 'scriptOrange');
  assert.equal(imported.state.presets[0].crosshair.style, 'valorant');
  assert.equal(imported.state.presets[0].crosshair.size, 24);
  assert.equal(imported.state.presets[0].crosshair.color, '#FF6A1A');

  const pack = Logic.exportBundle(imported.state);
  const again = Logic.importData(JSON.stringify(pack), imported.state, allow, { mode: 'replace', includeSettings: true });
  assert.equal(again.ok, true);
  assert.equal(again.state.presets.length, 1);

  assert.equal(Logic.importData('{', state, allow).ok, false);
  assert.equal(Logic.importData('{"format":"other"}', state, allow).ok, false);
  assert.equal(Logic.importData('[]', state, allow).ok, false);

  const hostile = {
    format: 'diesel_crosshair',
    images: [{ name: 'bad', url: 'http://127.0.0.1/a.png' }, { name: 'good', url: 'https://i.imgur.com/good.png' }],
    presets: [{ name: 'ok', crosshair: { style: 'dot' } }],
  };
  const mixed = Logic.importData(JSON.stringify(hostile), state, allow, {});
  assert.equal(mixed.ok, true);
  assert.equal(mixed.state.images.length, 1);
  assert.equal(mixed.state.images[0].url, 'https://i.imgur.com/good.png');
  assert.match(mixed.summary, /Skipped/);
});

test('weapon profiles stay independent and random does not rewrite the save', () => {
  const state = Logic.defaultState();
  state.universal = false;
  state.profiles.rifle = Logic.validateCrosshair({ style: 'sniper', color: '#00FF00' }, allow);
  state.profiles.pistol = Logic.validateCrosshair({ style: 'dot', centerDot: true }, allow);
  assert.equal(Logic.effectiveProfile(state, 'rifle').style, 'sniper');
  assert.equal(Logic.effectiveProfile(state, 'pistol').style, 'dot');
  state.universal = true;
  assert.equal(Logic.effectiveProfile(state, 'rifle').style, 'classic');
  assert.equal(state.profiles.rifle.style, 'sniper');
});

test('search and favorites filter the library', () => {
  const found = Logic.filterStyles(Styles.STYLES, 'valorant', 'all', []);
  assert.ok(found.every((style) => style.name.toLowerCase().includes('valorant') || style.tags.includes('valorant')));
  assert.equal(found.length, 2);
  const fav = Logic.filterStyles(Styles.STYLES, '', 'favorites', ['hexagon']);
  assert.deepEqual(fav.map((style) => style.id), ['hexagon']);
  const tactical = Logic.filterStyles(Styles.STYLES, 'hexagon', 'tactical', []);
  assert.equal(tactical.length, 0);
});

test('state round-trip drops unknown and hostile fields', () => {
  const raw = Logic.defaultState();
  raw.enabled = false;
  raw.favoriteStyles = ['classic', 'nope', 'classic', 'dot'];
  raw.editorTarget = 'rifle';
  raw.previewBg = 'grid';
  raw.__proto__ = { polluted: true };
  const state = Logic.validateState(raw, allow);
  assert.equal(state.enabled, false);
  assert.deepEqual(state.favoriteStyles, ['classic', 'dot']);
  assert.equal(state.editorTarget, 'rifle');
  assert.equal(state.previewBg, 'grid');
  assert.equal(state.profiles.melee.style, 'classic');
  assert.equal(Object.prototype.polluted, undefined);
});
