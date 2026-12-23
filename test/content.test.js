'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../js/kit/core.js'); require('../js/map.js'); const HO = require('../js/sim.js');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tr = JSON.parse(read('locales/tr.json')), en = JSON.parse(read('locales/en.json')), m = JSON.parse(read('cayagame.json')), js = read('js/game.js'), code = js + read('js/view.js') + read('index.html');

test('iki dilde aynı anahtarlar var, boş metin yok', () => { assert.deepEqual(Object.keys(tr).sort(), Object.keys(en).sort()); for (const o of [tr, en]) for (const [k, v] of Object.entries(o)) assert.ok(String(v).trim(), k); });

test('kodun istediği metinler dosyada', () => {
  const keys = new Set(); for (const x of code.matchAll(/\bt\(\s*'([\w.]+\w)'/g)) keys.add(x[1]); for (const x of code.matchAll(/data-i18n="([\w.]+)"/g)) keys.add(x[1]);
  for (const [o, l] of Object.entries({ size: ['kucuk', 'buyuk'], diff: ['easy', 'normal', 'hard'], mod: ['yok', 'karanlik', 'tek'] })) for (const v of l) keys.add(`opt.${o}.${v}`).add(`opt.${o}.${v}.desc`); for (const n of [0, 1, 2, 3]) keys.add('opt.bots.' + n); for (const n of [1, 2]) keys.add('opt.locals.' + n);
  HO.TOOLS.forEach((k, i) => { keys.add('tool.' + k); if (i < 6) keys.add('ev.' + k); }); HO.OBJ.forEach((k) => keys.add('obj.' + k)); HO.GHOSTS.forEach((g) => keys.add('ghost.' + g.id).add(`ghost.${g.id}.habit`)); for (let i = 0; i < 6; i++) keys.add('radio.' + i); for (const k of ['bos', 'bolunme', 'ayin']) keys.add('bell.' + k); for (const k of ['cik', 'isik', 'sigorta', 'cay', 'zil', 'kaldir', 'koy', 'oku', 'saklan']) keys.add('act.' + k);
  for (const s of ['kucuk', 'buyuk']) for (let i = 1; i < 30; i++) for (const r of HO.build(i, s).rooms) keys.add('place.' + r.type); for (let i = 1; i < 8; i++) keys.add('night.' + i).add(`night.${i}.desc`); for (const k of ['use', 'tool', 'run', 'light', 'swap', 'book', 'move']) keys.add('btn.' + k); for (let i = 0; i < 8; i++) keys.add('look.' + i); for (const k of ['nights', 'evidence', 'solved', 'raised']) keys.add('look.need.' + k); for (const k of ['ok', 'down']) keys.add('state.' + k);
  for (const x of js.matchAll(/\['(goal|tools|hunt|ritual|keys)', (\d)\]/g)) for (let i = 1; i <= +x[2]; i++) keys.add(`help.${x[1]}.${i}`).add('help.' + x[1]);
  m.achievements.forEach((a) => keys.add('ach.' + a.id).add('ach.' + a.id + '.desc')); m.leaderboards.forEach((b) => keys.add('lb.' + b.id));
  assert.ok(keys.size > 90); assert.deepEqual([...keys].filter((k) => !(k in tr)), []);
});

test('cayagame.json kod ve dosyalarla uyumlu', () => {
  for (const f of [m.entry, m.media.icon, m.media.cover, ...m.media.screenshots, m.identity.defaultAvatar, m.descriptionFiles.tr, m.descriptionFiles.en]) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  const ids = [...js.match(/achievements: \[(.*?)\]/)[1].matchAll(/'([\w-]+)'/g)].map((x) => x[1]); assert.deepEqual(m.achievements.map((a) => a.id), ids);
  for (const b of m.leaderboards) assert.ok(js.includes(`{ id: '${b.id}', mine:`), b.id); for (const a of m.achievements) { assert.equal(a.name.tr, tr['ach.' + a.id]); assert.equal(a.description.en, en[`ach.${a.id}.desc`]); }
  assert.ok(m.summary.tr.length <= 200 && m.summary.en.length <= 200 && m.tags.length <= 8);
});

test('sitenin denetleyicisinden (varsa) geçer', { skip: !process.env.GAMECAYADEV_PATH && 'GAMECAYADEV_PATH verilmedi' }, () => {
  const { validate } = require(path.join(process.env.GAMECAYADEV_PATH, 'src/games/manifest.js')), files = new Set();
  (function walk(d) { for (const f of fs.readdirSync(d)) { if (f === '.git' || f === 'node_modules') continue; const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.add(path.relative(ROOT, p).split(path.sep).join('/')); } })(ROOT);
  const r = validate(m, { hasFile: (p) => files.has(p) }); assert.deepEqual(r.errors, []); assert.deepEqual(r.warnings, []);
});
