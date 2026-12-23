'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
// Girişi tarayıcısız çalıştırır: olaylar elle gönderilir, oyun kolu sahtedir.
function make(binds) {
  const on = {}, node = () => ({ style: {}, classList: { add() {}, remove() {} }, addEventListener() {}, appendChild() {}, get firstChild() { return node(); } }), pads = [], modes = [];
  const saat = { t: 0 }, win = { K: { el: node, clamp: (v, a, b) => Math.max(a, Math.min(b, v)) }, addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); } };
  new Function('window', 'navigator', 'requestAnimationFrame', 'performance', fs.readFileSync(path.join(__dirname, '../js/kit/input.js'), 'utf8'))(win, { getGamepads: () => pads }, () => {}, { now: () => (saat.t += 16) });
  const src = fs.readFileSync(path.join(__dirname, '../js/game.js'), 'utf8'), buttons = new Function('return [' + src.match(/\n    buttons: \[([\s\S]*?)\n    \],/)[1] + ']')();
  const q = new win.K.Input(node(), node(), buttons, { binds, unlock() {}, key: () => true, pause() {}, touchMode: (v) => modes.push(v) }); q.enabled = true;
  const ev = (t, code, o) => (on[t] || []).forEach((f) => f(Object.assign({ code, target: {}, preventDefault() {}, stopPropagation() {} }, o)));
  return { q, pads, modes, down: (c, o) => ev('keydown', c, o), up: (c) => ev('keyup', c), touch: () => ev('touchstart') };
}
const pad = (id, ...on) => ({ id, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: on.includes(i) })) });
const t = (k) => k;

const say = (q, n) => { let r; for (let i = 0; i < n; i++) r = q.read(); return r; };

test('klavye, sayı tuşları ve günlük', () => {
  const { q, down, up } = make(); for (const [c, b] of [['KeyE', 1], ['Enter', 1], ['KeyF', 2], ['ShiftLeft', 4], ['KeyQ', 16], ['KeyR', 8], ['KeyJ', 32]]) { down(c); assert.equal(q.read().b, b, c); up(c); assert.equal(q.read().b, 0, c); } down('KeyW'); down('KeyD'); const r = q.read(); assert.ok(r.z < 0 && r.x > 0);
});

test('atamalar yer değiştirir, bozuk kayıt varsayılana döner', () => {
  const { q, down } = make(); assert.ok(q.bind('kb1', 'use', 'KeyX')); down('KeyX'); assert.equal(q.read().b, 1); q.bind('kb1', 'tool', 'KeyQ'); assert.equal(q.map.kb1.swap, 'KeyF'); assert.equal(q.bind('kb1', 'use', 'Escape'), false); assert.deepEqual(make(JSON.parse(JSON.stringify(q.map))).q.map, q.map); for (const bad of [null, 5, { kb1: { use: 'KeyE', tool: 'KeyE' }, pad: { use: 'x' } }]) assert.deepEqual(make(bad).q.map, make().q.map);
});

test('oyun kolu ve aynı klavyede iki kişi', () => {
  const { q, pads } = make(); pads.push(pad('Xbox Wireless Controller', 0, 6)); assert.equal(q.read().b, 5); assert.equal(q.device, 'pad'); pads.length = 0; const k = make(); k.q.locals = 2; k.down('KeyW'); k.down('ArrowUp'); k.down('ShiftRight'); k.down('KeyE'); const [a, b] = k.q.readLocal(2); assert.deepEqual([a.z, a.b, b.z, b.b], [-1, 1, -1, 2]);
});
