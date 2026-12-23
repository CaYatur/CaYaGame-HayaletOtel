'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
require('../js/kit/core.js'); require('../js/map.js'); const HO = require('../js/sim.js');
const start = (c, n = 1) => { const s = new HO.Sim(Object.assign({ seed: 5, size: 'kucuk', diff: 'normal', bots: 0 }, c), true); for (let i = 0; i < n; i++) s.addPlayer({ pid: 'p' + i, name: 'p' + i }); s.begin(); s.phase = 'play'; s.cd = 0; s.time = 1; return s; };
const ev = (s, k) => s.takeEvents().filter((e) => !k || e.e === k);

test('her kanıt üçlüsü tek hayaleti gösterir', () => { const keys = HO.GHOSTS.map((g) => g.ev.slice().sort().join()); assert.equal(new Set(keys).size, 10); assert.equal(new Set(HO.GHOSTS.map((g) => g.id)).size, 10); });

test('aynı tohum aynı geceyi verir', () => { const f = () => { const s = new HO.Sim({ seed: 42, bots: 3 }, true); s.begin(); for (let i = 0; i < 4000; i++) s.step(); return JSON.stringify(s.snapshot()); }; assert.equal(f(), f()); });

test('zil: tahmin yoksa çalmaz, çoğunluk ister, iki yanlış geceyi bitirir', () => {
  const s = start({}, 3); s.takeEvents(); s.bell(s.players[0]); assert.equal(ev(s, 'zil')[0].r, 'bos'); const k = s.g.kind, bad = ((k + 1) % 10) + 1; s.players[0].g = bad; s.players[1].g = k + 1; s.bell(s.players[0]); assert.equal(ev(s, 'zil')[0].r, 'bolunme');
  s.players.forEach((p) => { p.g = k + 1; }); s.bell(s.players[0]); assert.equal(s.stage, 'ayin'); assert.equal(s.pick, k + 1); assert.ok(s.circle);
});

test('botlar her otel ve zorlukta geceyi bitirir', () => { let won = 0, n = 0; for (const size of ['kucuk', 'buyuk']) for (const diff of ['easy', 'normal', 'hard']) for (let i = 1; i <= 3; i++) { const s = new HO.Sim({ seed: i * 131, size, diff, bots: 4 }, true); s.begin(); for (let k = 0; k < 60 * 1200 && s.phase !== 'end'; k++) { s.step(); s.takeEvents(); } assert.equal(s.phase, 'end', `${size} ${diff} ${i}`); n++; if (s.won) won++; } assert.ok(won >= n * 0.65, won + '/' + n); });

test('yakalanan ruh olur ve kaldırılabilir', () => {
  const s = start({ diff: 'easy' }, 2), [a, b] = s.players; s.g.st = 2; s.g.t = 30; s.g.x = a.x + 0.2; s.g.z = a.z; for (let i = 0; i < 240 && !a.dn; i++) s.step(); assert.ok(a.dn, 'yakalamadı'); s.g.st = 0; s.g.gap = 999; s.g.x = s.g.z = 2; b.x = a.bx; b.z = a.bz; b.dn = 0; for (let i = 0; i < 60 * 12 && a.dn; i++) { s.setInput('p1', [0, 0, 1]); s.step(); } assert.equal(a.dn, 0);
});

test('elektrik kesik ve tek el ayarları işler', () => { const d = start({ mod: 'karanlik' }); assert.equal(d.pw, 0); const t = start({ mod: 'tek' }); assert.equal(t.slots, 1); });

test('anlık görüntü yazılıp okununca gece aynıdır', () => { const s = start({ size: 'buyuk' }, 3); for (let i = 0; i < 3000; i++) s.step(); const n = JSON.parse(JSON.stringify(s.snapshot())), c = new HO.Sim(s.cfg, false); c.apply(n); assert.deepEqual(JSON.parse(JSON.stringify(c.snapshot())), n); });
