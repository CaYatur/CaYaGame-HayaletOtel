'use strict';
// Gerçek ağ katmanı (js/kit/net.js) gecikmeli sahte bir odada çalışır.
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global; require('../js/kit/core.js'); require('../js/kit/net.js'); const K = global.K, HO = (require('../js/map.js'), require('../js/sim.js'));
const game = { normalize: (c) => Object.assign({ mode: 'gece', size: 'kucuk', diff: 'easy', mod: 'yok', bots: 3, day: 0 }, c), createSim: (c, a) => new HO.Sim(c, a), predictEvents: [], snapDist: 3 };

/** Gecikmeli oda; saat elle ilerler. */
class Room {
  constructor(lag) { this.lag = lag; this.now = 0; this.q = []; this.state = {}; this.peers = []; this.hostId = null; this.bytes = 0; }
  join(id) {
    const room = this, on = {}, G = { on: (e, f) => { (on[e] || (on[e] = [])).push(f); return () => { on[e] = on[e].filter((x) => x !== f); }; } }, peer = { id, name: id, connected: true, fire: (e, d) => (on[e] || []).slice().forEach((f) => f(d)) };
    G.rooms = {
      me: id, code: 'TEST', inRoom: true, info: {}, get isHost() { return room.hostId === id; }, get hostId() { return room.hostId; }, get state() { return room.state; }, get players() { return room.peers; }, setProps: async () => {}, leave: async () => {},
      setState: async (k, v) => { room.state[k] = v; room.peers.forEach((p) => p.fire('state', { key: k, value: v })); }, setMyState: async (k, v) => { room.state[`players.${id}.${k}`] = v; },
      send: async (d, o) => { const s = JSON.stringify(d); room.bytes = Math.max(room.bytes, s.length); room.peers.filter((p) => (o.to === 'host' ? p.id === room.hostId : p.id !== id)).forEach((p) => room.q.push({ t: room.now + room.lag, p, m: { from: id, data: JSON.parse(s) } })); },
    };
    if (!this.hostId) this.hostId = id; this.peers.push(peer); peer.net = new K.Net(G, game, {}); peer.net.enter(); this.peers.forEach((p) => { if (p !== peer) p.fire('player-join', peer); }); return peer;
  }
  leave(peer) { this.peers = this.peers.filter((p) => p !== peer); if (this.hostId === peer.id) { this.hostId = this.peers[0].id; this.peers.forEach((p) => p.fire('host')); } this.peers.forEach((p) => p.fire('player-leave', peer)); }
  run(ms, input = () => ({ x: 0, z: 0, b: 0 }), each) { for (let t = 0; t < ms; t += 16) { this.now += 16; const due = this.q.filter((m) => m.t <= this.now); this.q = this.q.filter((m) => m.t > this.now); due.forEach((m) => m.p.fire('message', m.m)); this.peers.forEach((p) => p.net.update(0.016, input(p.id, this.now))); if (each) each(); } }
}
const at = (net, pid) => net.sim.players.find((p) => p.pid === pid);

test('misafir akıcı yürür, host ile aynı oteli görür, tahmini ulaşır, host devri geceyi sürdürür', () => {
  const room = new Room(80), h = room.join('h'), c = room.join('c'); room.state['players.c.ready'] = true; assert.ok(h.net.startMatch()); const yuru = (id, t) => ({ x: Math.sin(t / 700 + (id === 'c' ? 1 : 0)), z: Math.cos(t / 900), b: (id === 'c' ? 5 : 3) << 8 }); room.run(4200, yuru); assert.equal(c.net.sim.phase, 'play');
  let jump = 0, last = null; room.run(4000, yuru, () => { const p = at(c.net, 'c'); if (last) jump = Math.max(jump, Math.hypot(p.rx - last[0], p.rz - last[1])); last = [p.rx, p.rz]; }); assert.ok(jump < 0.25, 'sıçrama ' + jump.toFixed(2)); room.run(700);
  const A = h.net.sim, C = c.net.sim, a = at(h.net, 'c'), b = at(c.net, 'c'); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.3); assert.deepEqual(C.map.doors, A.map.doors); assert.equal(C.g.kind, A.g.kind); assert.equal(C.g.fav, A.g.fav); room.run(400, yuru); assert.equal(at(h.net, 'c').g, 5); assert.equal(A.players.length, 4); assert.ok(room.bytes < 6000, room.bytes + ' bayt');
  A.g.st = 2; A.g.t = 9; A.open[0] ^= 1; const dd = A.open[0]; room.run(300); assert.equal(C.g.st, 2); assert.equal(c.net.sim.open[0], dd);
  room.leave(h); const tick = c.net.sim.tick; room.run(2000, yuru); assert.ok(c.net.isHost && c.net.sim.authority && c.net.sim.tick > tick + 100); assert.equal(c.net.sim.players.filter((p) => !p.bot).length, 1); assert.equal(c.net.sim.players.length, 4);
  const late = room.join('g'); room.run(900, yuru); assert.ok(late.net.sim && at(c.net, 'g') && at(late.net, 'g')); assert.equal(late.net.sim.players.length, 4); assert.deepEqual(late.net.sim.map.doors, c.net.sim.map.doors);
});
