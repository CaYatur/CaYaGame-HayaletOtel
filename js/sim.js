/* Hayalet Otel: oyuncular, aletler, kanıtlar, hayaletin davranışı, av ve ayin. 60 Hz sabit adım; kararları yalnız yetkili taraf verir. */
(function (root) {
  'use strict';
  const K = root.K, HO = root.HO, { STEP, clamp } = K;
  const B = { use: 1, tool: 2, run: 4, light: 8, swap: 16 }, REACH = 1.25, RAD = 0.28;
  const TOOLS = ['olcer', 'termo', 'mor', 'radyo', 'defter', 'kamera', 'tutsu']; // ilk altısı aynı sıradaki kanıtı bulur
  const OBJ = ['mum', 'tuz', 'can', 'mektup', 'anahtar', 'kolye'];

  /*
   * Otelin eski sakinleri. ev: üç kanıt, avH: avın başlayabildiği akıl sınırı, hiz: av hızı, ayin: gereken üç eşya.
   * Huylar: kapi (kapılarla oynar), firlat (eşya atar), takip (tek kişiye takılır), sabir (kısa ve sık av), isik (ışıkta yavaşlar),
   * soguk (ışıkları söndürür), ses (koşanı uzaktan duyar), kilik (avda bir oyuncuya benzer), utangac (kalabalıkta susar), gocer (odasını değiştirir)
   */
  const GHOSTS = [
    { id: 'kapici', ev: [0, 2, 4], avH: 50, hiz: 2.75, huy: 'kapi', ayin: [4, 2, 0] },
    { id: 'asci', ev: [0, 3, 4], avH: 55, hiz: 2.7, huy: 'firlat', ayin: [1, 0, 2] },
    { id: 'gelin', ev: [1, 2, 3], avH: 50, hiz: 2.8, huy: 'takip', ayin: [5, 3, 0] },
    { id: 'cocuk', ev: [0, 2, 5], avH: 62, hiz: 3.1, huy: 'sabir', ayin: [2, 5, 1] },
    { id: 'bekci', ev: [0, 1, 5], avH: 50, hiz: 3.0, huy: 'isik', ayin: [4, 0, 1] },
    { id: 'camasirci', ev: [1, 2, 4], avH: 48, hiz: 2.7, huy: 'soguk', ayin: [1, 3, 5] },
    { id: 'piyanist', ev: [3, 4, 5], avH: 50, hiz: 2.75, huy: 'ses', ayin: [2, 3, 4] },
    { id: 'ayna', ev: [2, 3, 5], avH: 48, hiz: 2.7, huy: 'kilik', ayin: [5, 0, 4] },
    { id: 'golge', ev: [1, 4, 5], avH: 38, hiz: 2.9, huy: 'utangac', ayin: [0, 1, 3] },
    { id: 'yolcu', ev: [0, 1, 3], avH: 50, hiz: 2.75, huy: 'gocer', ayin: [3, 4, 2] },
  ];
  const DIFF = {
    easy: { drain: 1.0, grace: 85, warn: 4.5, hunt: 17, gap: 48, hiz: 0.88, lives: 2, hide: 0, act: 1.15, thr: 0 },
    normal: { drain: 1.55, grace: 55, warn: 3.5, hunt: 23, gap: 36, hiz: 1, lives: 1, hide: 0, act: 1, thr: 12 },
    hard: { drain: 2.0, grace: 40, warn: 2.6, hunt: 29, gap: 26, hiz: 1.08, lives: 1, hide: 1, act: 0.9, thr: 18 },
  };
  const today = () => Math.max(1, Math.floor((Date.now() - Date.UTC(2026, 11, 22)) / 864e5));
  const NUM = ['x', 'z', 'h', 'san', 'st', 'act', 'cd', 'hb', 'bx', 'bz'], INT = ['t0', 't1', 'sel', 'fl', 'hide', 'dn', 'hold', 'lives', 'g', 'tea'];
  const near = (a, x, z, r) => (a.x - x) * (a.x - x) + (a.z - z) * (a.z - z) < r * r;

  class Sim {
    constructor(cfg, authority) {
      this.cfg = Object.assign({ mode: 'gece', size: 'kucuk', diff: 'normal', bots: 3, mod: 'yok', seed: 1, day: 0 }, cfg); this.authority = Boolean(authority); const c = this.cfg; if (c.day) c.seed = K.hashStr('gun' + c.day);
      this.D = DIFF[c.diff] || DIFF.normal; const M = this.map = HO.build(c.seed, c.size); this.rng = new K.Rng(c.seed ^ 0x51ab); const R = this.rng;
      this.tick = 0; this.time = 0; this.phase = 'countdown'; this.cd = 3; this.nid = 1; this.players = []; this.ev = []; this.open = M.doors.map(() => (R.next() < 0.45 ? 1 : 0)); this.lit = M.rooms.map(() => 0); this.lit[M.lobi] = 1; this.pw = c.mod === 'karanlik' ? 0 : 1; this.temp = M.rooms.map(() => 16);
      const rooms = M.rooms.filter((r) => !M.kor.has(r.id) && r.id !== M.lobi), L = M.rooms[M.lobi], far = rooms.filter((r) => Math.hypot(r.cx - L.cx, r.cz - L.cz) > 7), fav = R.pick(far.length ? far : rooms), kind = c.ghost >= 0 ? c.ghost : R.int(GHOSTS.length), s = R.pick(M.free(fav));
      this.g = { id: 9999, kind, fav: fav.id, x: s[0], z: s[1], h: 0, st: 0, t: 6, vis: 0, tx: s[0], tz: s[1], act: 14, to: 0, lx: 0, lz: 0, see: 0, hunts: 0, gap: this.D.grace, stun: 0, mask: 0, moved: 0 };
      this.secret = this.D.hide ? GHOSTS[kind].ev[R.int(3)] : -1; // zorda bir kanıt hiç görünmez
      this.shelf = [0, 1, 2, 3, 4, 5, 6]; this.ink = []; this.spots = []; this.books = []; this.found = 0; this.stage = 'ara'; this.pick = 0; this.wrong = 0; this.chan = 0; this.placed = []; this.circle = null; this.objs = []; this.won = false; this.burn = null; this.paths = {};
      const spots = R.shuffle(rooms.filter((r) => r.id !== fav.id)); OBJ.forEach((k, i) => { const r = spots[i % spots.length], q = R.pick(M.free(r)); this.objs.push({ k: i, x: q[0], z: q[1], by: 0, on: 0 }); });
    }
    emit(e, o) { this.ev.push(Object.assign({ e }, o)); }
    takeEvents() { const e = this.ev; this.ev = []; return e; }
    bodies() { return this.players.concat(this.g); }
    byId(id) { return this.players.find((p) => p.id === id); }
    get kind() { return GHOSTS[this.g.kind]; }
    get humans() { return this.players.filter((p) => !p.bot && !p.away); }
    setInput(pid, i) { const p = this.players.find((q) => q.pid === pid); if (p) { p.ix = i[0] / 100; p.iz = i[1] / 100; p.b = i[2] | 0; } }
    mk(o) { const L = this.map.rooms[this.map.lobi], n = this.players.length, id = this.nid++; return { id, pid: o.pid || 'b' + id, name: o.name || '', skin: o.skin || 0, bot: Boolean(o.bot), away: false, ix: 0, iz: 0, b: 0, pb: 0, x: L.cx - 1.2 + (n % 4) * 0.8, z: L.cz + 0.1 + (n > 3 ? 0.8 : 0), h: -Math.PI / 2, san: 100, st: 1, act: 0, cd: 0, hb: 0, bx: 0, bz: 0, t0: -1, t1: -1, sel: 0, fl: 1, hide: 0, dn: 0, hold: -1, lives: 1, g: 0, tea: 0, v: 0, ai: null }; }
    addPlayer(o) {
      if (o.keep) { const k = o.keep, q = this.byId(k.id); if (q && q.bot) { Object.assign(q, { pid: o.pid, name: o.name, skin: o.skin || 0, bot: false, away: false, ai: null }); return q; } }
      const b = this.players.length >= 4 ? this.players.find((p) => p.bot) : null; if (b) { Object.assign(b, { pid: o.pid, name: o.name, skin: o.skin || 0, bot: Boolean(o.bot), ai: null, g: 0 }); return b; }
      const p = this.mk(o); this.players.push(p); return p;
    }
    removePlayer(pid) { const p = this.players.find((q) => q.pid === pid); if (!p) return null; const k = Object.assign({}, p); Object.assign(p, { bot: true, pid: 'b' + p.id, away: false, ai: null, g: 0 }); return k; }
    begin() {
      const R = this.rng, used = new Set(this.players.map((p) => p.skin)), names = R.shuffle(K.BOT_NAMES), want = Math.min(4, this.players.length + (this.cfg.bots | 0)); let i = 0;
      while (this.players.length < want) { const free = [6, 7, 0, 1, 2, 3, 4, 5].filter((s) => !used.has(s)), skin = free[0]; used.add(skin); this.players.push(this.mk({ bot: true, skin, name: skin === 6 ? 'Tizemi' : skin === 7 ? 'Kovaru' : names[i++] })); }
      const alone = this.players.length === 1; for (const p of this.players) p.lives = alone ? this.D.lives : 1; this.slots = this.cfg.mod === 'tek' ? 1 : 2;
      this.emit('begin');
    }

    // ---------------------------------------------------------------- sorular (gösterge ve botlar da kullanır)
    held(p) { return p.sel ? p.t1 : p.t0; }
    room(p) { return this.map.room(p.x, p.z); }
    isLit(r) { return r >= 0 && this.pw && this.lit[r] && !(this.g.st >= 1); }
    lives(p) { return !p.dn; }
    has(i) { return this.kind.ev.includes(i) && this.secret !== i; }
    /** Eldeki aletin okuması: ölçer 0..5, termometre derece, öbürleri 0/1. */
    read(p) {
      const t = this.held(p), r = this.room(p); if (t === 0) { let v = 1; for (const s of this.spots) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 3) v = Math.max(v, d < 1.8 ? s.l : s.l - 1); } if (this.g.st === 2 && near(p, this.g.x, this.g.z, 8)) v = Math.max(v, 4); return v; }
      if (t === 1) return r < 0 ? 16 : this.temp[r]; if (t === 2) return this.ink.some((s) => this.lights(p, s.x, s.z, 3.4)) ? 1 : 0; if (t === 5) return this.orb(p) ? 1 : 0; return 0;
    }
    lights(p, x, z, d) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); return l < d && (l < 0.8 || (dx * Math.cos(p.h) + dz * Math.sin(p.h)) / l > 0.6); }
    orb(p) { return this.has(5) && this.room(p) === this.g.fav && !this.isLit(this.g.fav); }
    /** Oyuncunun önünde şu an ne yapılabilir: { k, ... } ya da null. */
    target(p) {
      if (p.hide) return { k: 'cik' }; if (p.dn) return null; const M = this.map, fx = p.x + Math.cos(p.h) * 0.55, fz = p.z + Math.sin(p.h) * 0.55; let best = null, bd = 9; const c = (x, z, r, o, bias = 0) => { const d = Math.hypot(x - fx, z - fz) + bias; if (d < r && d < bd) { bd = d; best = o; best.x = x; best.z = z; } };
      for (const q of this.players) if (q.dn && q !== p && q.lives >= 0 && this.g.st === 0) c(q.bx, q.bz, 1.3, { k: 'kaldir', id: q.id }, -0.5);
      if (this.stage === 'ayin' && this.circle) { if (p.hold >= 0) c(this.circle.x, this.circle.z, 1.5, { k: 'koy' }, -0.4); else if (this.placed.length === 3) c(this.circle.x, this.circle.z, 1.6, { k: 'oku' }, -0.4); }
      if (this.stage === 'ayin' && p.hold < 0) for (const o of this.objs) if (!o.by && !o.on && this.kind2().ayin.includes(o.k)) c(o.x, o.z, 1.2, { k: 'al', o: o.k }, -0.2);
      const f = M.furn, rm = this.room(p); for (const q of f) { if (q.room !== rm) continue; if (q.k === 'dolap') { if (!this.players.some((s) => s.hide === q.id + 1)) c(q.x, q.z, 1.15, { k: 'saklan', f: q.id }); } else if (q.k === 'stant') { if (this.shelf[q.n] >= 0 || this.held(p) >= 0) c(q.x, q.z, 1.2, { k: 'raf', n: q.n }); } else if (q.k === 'cay') { if (!p.tea) c(q.x, q.z, 1.3, { k: 'cay' }); } else if (q.k === 'resepsiyon') c(q.x, q.z, 1.6, { k: 'zil' }); }
      if (rm === M.box) { const q = f.find((s) => s.room === rm && s.k === 'kazan'); if (q) c(q.x, q.z, 1.8, { k: 'sigorta' }); }
      for (const d of M.doors) if (Math.abs(d.x - p.x) < 2 && Math.abs(d.z - p.z) < 2) { c(d.x, d.z, 1.1, { k: 'kapi', d: d.id }, 0.05); }
      if (rm >= 0 && !M.kor.has(rm)) { const s = this.sw(rm); if (s) c(s[0], s[1], 1.0, { k: 'isik', r: rm }, 0.02); }
      return best;
    }
    /** Odanın ışık düğmesi: ilk kapının yanında, oda tarafında. */
    sw(r) { const M = this.map, d = M.doors[M.rooms[r].doors[0]]; if (!d) return null; const q = M.rooms[r]; if (d.v) { const s = d.x === q.x ? 0.18 : -0.18; return [d.x + s, d.z + (d.cz + 1 < q.z + q.h ? 0.85 : -0.85)]; } const s = d.z === q.z ? 0.18 : -0.18; return [d.x + (d.cx + 1 < q.x + q.w ? 0.85 : -0.85), d.z + s]; }
    kind2() { return GHOSTS[this.pick ? this.pick - 1 : this.g.kind]; }
    /** Bulunan kanıtlara uyan hayaletler. */
    left(found = this.found) { return GHOSTS.map((_, i) => i).filter((i) => { for (let e = 0; e < 6; e++) if (found & (1 << e) && !GHOSTS[i].ev.includes(e)) return false; return true; }); }

    // ---------------------------------------------------------------- adım
    step() {
      this.tick++; if (this.phase === 'countdown') { this.cd -= STEP; if (this.cd <= 0) { this.phase = 'play'; this.emit('go'); } return; } if (this.phase !== 'play') return;
      this.time += STEP; if (this.authority) for (const p of this.players) if (p.bot || p.away) this.think(p);
      for (const p of this.players) this.move(p); if (!this.authority) { this.g.x += Math.cos(this.g.h) * (this.g.v || 0) * STEP; this.g.z += Math.sin(this.g.h) * (this.g.v || 0) * STEP; return; }
      for (const p of this.players) this.act(p); this.ghost(); this.world(); this.rules();
    }
    move(p) {
      if (p.hide) { p.v = 0; return; } let x = p.ix, z = p.iz; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const run = p.b & B.run && p.st > 0.02 && l > 0.3 && !p.dn, sp = p.dn ? 3.4 : run ? 3.75 : 2.35, m = Math.min(1, l); p.st = clamp(p.st + (run ? -STEP / 4.2 : STEP / (l > 0.3 ? 9 : 5)), 0, 1); if (run && p.st <= 0.02) p.st = -0.18;
      if (l > 0.12) p.h += K.angDiff(p.h, Math.atan2(z, x)) * 0.2; p.v = sp * m; p.x += x * sp * STEP; p.z += z * sp * STEP; const M = this.map; if (p.dn) { p.x = clamp(p.x, 0.3, M.W - 0.3); p.z = clamp(p.z, 0.3, M.H - 0.3); } else HO.collide(M, this.open, p, RAD);
    }
    act(p) {
      const press = p.b & ~p.pb; p.pb = p.b; p.g = (p.b >> 8) & 15; p.cd = Math.max(0, p.cd - STEP); if (press & B.light) { p.fl ^= 1; this.emit('fener', { id: p.id, p: p.pid }); } if (p.dn) { if (press & B.use && p.cd <= 0) { p.cd = 5; this.emit('fisilti', { id: p.id, x: p.x, z: p.z }); } return; }
      if (press & B.swap && this.slots > 1) { p.sel ^= 1; this.emit('degis', { id: p.id, p: p.pid }); } const t = this.target(p), hold = t && (t.k === 'kaldir' || t.k === 'oku') && p.b & B.use; if (!hold) p.act = Math.max(0, p.act - STEP * 2);
      if (hold) { if (t.k === 'kaldir') { p.act += STEP / 3.5; if (p.act >= 1) { p.act = 0; const q = this.byId(t.id); this.wake(q, q.bx, q.bz); this.emit('kaldir', { id: p.id, p: p.pid, to: q.id }); } } else { p.act = 0.01; this.chan += STEP / 26; } }
      else if (press & B.use && t) this.use(p, t); if (press & B.tool && !p.hide) this.tool(p); this.sense(p);
    }
    wake(p, x, z) { Object.assign(p, { dn: 0, x, z, san: Math.max(p.san, 35), hide: 0, hb: 0 }); }
    use(p, t) {
      const M = this.map, say = (e, o) => this.emit(e, Object.assign({ id: p.id, p: p.pid, x: p.x, z: p.z }, o));
      if (t.k === 'cik') { const f = M.furn[p.hide - 1]; p.hide = 0; p.hb = 0; p.x = p.bx; p.z = p.bz; say('dolap', { f: f.id, on: 0 }); }
      else if (t.k === 'saklan') { p.bx = p.x; p.bz = p.z; p.hide = t.f + 1; const f = M.furn[t.f]; p.x = f.x; p.z = f.z; p.h = Math.PI / 2 - f.a; p.st = Math.max(p.st, 0.6); if (this.g.st === 2 && near(p, this.g.x, this.g.z, 5) && HO.sees(M, this.open, this.g.x, this.g.z, p.bx, p.bz)) p.hb = -1; say('dolap', { f: t.f, on: 1 }); }
      else if (t.k === 'raf') { const k = p.sel ? 't1' : 't0', o = p[k]; p[k] = this.shelf[t.n]; this.shelf[t.n] = o; say('raf', { got: p[k] }); }
      else if (t.k === 'cay') { p.tea = 1; p.san = Math.min(100, p.san + 40); say('cay'); }
      else if (t.k === 'kapi') { const d = M.doors[t.d]; if (this.g.st === 2 && !this.open[t.d] && this.g.hunts && d.lock > this.time) { say('kilit', { d: t.d }); return; } if (this.open[t.d] && this.players.concat(this.g).some((q) => !q.dn && Math.abs(q.x - d.x) < 0.38 && Math.abs(q.z - d.z) < 0.38 && q !== this.g)) return; this.open[t.d] ^= 1; say('kapi', { d: t.d, on: this.open[t.d], x: d.x, z: d.z }); }
      else if (t.k === 'isik') { if (!this.pw) { say('olu'); return; } this.lit[t.r] ^= 1; say('isik', { r: t.r, on: this.lit[t.r] }); if (this.lit.filter(Boolean).length > 5 && this.pw) { this.pw = 0; this.emit('sigorta', { on: 0 }); } }
      else if (t.k === 'sigorta') { if (this.cfg.mod === 'karanlik') { say('olu'); return; } this.pw ^= 1; if (this.pw) this.lit = this.lit.map((v, i) => (i === M.lobi || i === M.box ? 1 : 0)); say('sigorta', { on: this.pw }); }
      else if (t.k === 'al') { const o = this.objs[t.o]; o.by = p.id; p.hold = o.k; say('al', { k: o.k }); }
      else if (t.k === 'koy') { const o = this.objs[p.hold]; o.by = 0; o.on = 1; this.placed.push(o.k); p.hold = -1; say('koy', { k: o.k, n: this.placed.length }); }
      else if (t.k === 'zil') this.bell(p);
    }
    /** Resepsiyon zili: günlükteki tahmin çoğunluksa ayin başlar. */
    bell(p) {
      if (this.stage !== 'ara') { this.emit('zil', { id: p.id, p: p.pid, r: 'ayin' }); return; } const H = this.humans.length ? this.humans : this.players, votes = {}; for (const q of H) if (q.g) votes[q.g] = (votes[q.g] || 0) + 1; const top = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0], g = this.humans.length ? +top || 0 : p.g;
      if (!g) { this.emit('zil', { id: p.id, p: p.pid, r: 'bos' }); return; } if (this.humans.length && votes[g] * 2 <= H.length) { this.emit('zil', { id: p.id, p: p.pid, r: 'bolunme' }); return; }
      this.pick = g; this.stage = 'ayin'; this.placed = []; this.chan = 0; const M = this.map, r = M.rooms[this.g.fav], c = M.free(r).sort((a, b) => Math.hypot(a[0] - r.cx, a[1] - r.cz) - Math.hypot(b[0] - r.cx, b[1] - r.cz))[0]; this.circle = { x: c[0], z: c[1] }; this.g.gap = Math.min(this.g.gap, 20); this.emit('ayin', { id: p.id, p: p.pid, g });
    }
    tool(p) {
      const k = this.held(p), r = this.room(p), say = (e, o) => this.emit(e, Object.assign({ id: p.id, p: p.pid, x: p.x, z: p.z }, o)); if (k < 0 || p.cd > 0) return;
      if (k === 3) { p.cd = 3.2; const close = r === this.g.fav || near(p, this.g.x, this.g.z, 4), ok = close && this.has(3) && !this.isLit(r) && this.g.st === 0 && this.rng.next() < 0.22; say('radyo', { ok: ok ? 1 : 0, w: this.rng.int(6) }); if (ok) this.mark(3, p); }
      else if (k === 4) { this.books.push({ x: p.x + Math.cos(p.h) * 0.5, z: p.z + Math.sin(p.h) * 0.5, r, t: this.rng.range(25, 60) * (this.cfg.diff === 'hard' ? 1.3 : 1), on: 0, by: p.id }); if (p.sel) p.t1 = -1; else p.t0 = -1; p.cd = 0.5; say('defter', { on: 1 }); }
      else if (k === 6) { if (p.sel) p.t1 = -1; else p.t0 = -1; this.burn = { x: p.x, z: p.z, t: 7 }; if (this.g.st >= 1 && near(p, this.g.x, this.g.z, 6)) { this.g.stun = 6.5; this.g.see = 0; say('tutsu', { ok: 1 }); } else { this.g.gap = Math.max(this.g.gap, 45); say('tutsu', { ok: 0 }); } }
    }
    mark(e, p) { if (this.found & (1 << e)) return; this.found |= 1 << e; this.emit('kanit', { k: e, id: p ? p.id : 0, p: p ? p.pid : '' }); }
    sense(p) {
      if (p.hide || this.g.st) return; const t = this.held(p); if (t === 0) { if (this.read(p) === 5) this.mark(0, p); } else if (t === 1) { if (this.read(p) < 0) this.mark(1, p); } else if (t === 2) { if (this.has(2) && this.read(p)) this.mark(2, p); } else if (t === 5) { if (this.orb(p)) { p.act = Math.min(0.99, p.act + STEP * 2 + STEP / 6); if (p.act >= 0.98) { p.act = 0; this.mark(5, p); } } }
      for (const b of this.books) if (b.on && near(p, b.x, b.z, 2)) this.mark(4, p); // yazıyı biri görmeli
      for (let i = this.books.length - 1; i >= 0; i--) { const b = this.books[i]; if (near(p, b.x, b.z, 0.7) && p.b & B.use && p.b & B.run && this.held(p) < 0) { if (p.sel) p.t1 = 4; else p.t0 = 4; this.books.splice(i, 1); } }
    }

    // ---------------------------------------------------------------- hayalet
    path(key, tx, tz) { const c = Math.floor(tz) * this.map.W + Math.floor(tx), o = this.paths[key]; if (o && o.c === c) return o.D; const D = HO.field(this.map, tx, tz); this.paths[key] = { c, D }; return D; }
    walk(o, key, tx, tz, sp) {
      const M = this.map; if (Math.floor(o.x) === Math.floor(tx) && Math.floor(o.z) === Math.floor(tz)) { const d = Math.hypot(tx - o.x, tz - o.z); if (d > 0.05) { o.h = Math.atan2(tz - o.z, tx - o.x); const s = Math.min(d, sp * STEP); o.x += Math.cos(o.h) * s; o.z += Math.sin(o.h) * s; } o.v = 0; return d < 0.3; }
      const n = HO.next(M, this.path(key, tx, tz), o.x, o.z); if (!n) { o.v = 0; return true; } if (n[2] > 1 && !this.open[n[2] - 2]) { if ((o.door = (o.door || 0) + STEP) < (this.kind.huy === 'kapi' ? 0.25 : 0.8)) { o.v = 0; return false; } o.door = 0; this.open[n[2] - 2] = 1; const d = M.doors[n[2] - 2]; this.emit('kapi', { d: d.id, on: 1, x: d.x, z: d.z, g: 1 }); }
      const a = Math.atan2(n[1] - o.z, n[0] - o.x); o.h += K.angDiff(o.h, a) * 0.25; const dx = n[0] - o.x, dz = n[1] - o.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, sp * STEP); o.x += dx / d * s; o.z += dz / d * s; o.v = sp; return false;
    }
    ghost() {
      const g = this.g, D = this.D, R = this.rng, k = this.kind, M = this.map, live = this.players.filter((p) => !p.dn); g.vis = Math.max(0, g.vis - STEP); g.gap = Math.max(0, g.gap - STEP);
      const avg = live.length ? live.reduce((a, p) => a + p.san, 0) / live.length : 0;
      if (g.st === 0) {
        g.t -= STEP; if (g.t <= 0) { const roam = R.next() < 0.22, r = roam ? R.pick(M.rooms) : M.rooms[g.fav], q = R.pick(M.free(r).concat([[g.x, g.z]])); g.tx = q[0]; g.tz = q[1]; g.t = R.range(5, 13); } this.walk(g, 'g', g.tx, g.tz, 1.5);
        g.act -= STEP; if (g.act <= 0) { g.act = R.range(7, 15) * D.act * (1 - Math.min(0.45, this.time / 1200)); this.haunt(avg); }
        if (k.huy === 'gocer' && !g.moved && this.time > 150 && this.stage === 'ara') { g.moved = 1; const o = M.rooms[g.fav], c = M.rooms.filter((r) => !M.kor.has(r.id) && r.id !== M.lobi && r.id !== g.fav).sort((a, b) => Math.hypot(a.cx - o.cx, a.cz - o.cz) - Math.hypot(b.cx - o.cx, b.cz - o.cz)); g.fav = c[0].id; this.emit('goc', {}); }
        const press = Math.max(0, this.time - 360) / 12, thr = k.avH + D.thr + press + (this.stage === 'ayin' ? 100 : 0); if (!g.gap && live.length && avg < thr && (this.tick % 60 === 0) && R.next() < (this.stage === 'ayin' ? 0.2 : k.huy === 'sabir' ? 0.16 : 0.1)) { g.st = 1; g.t = D.warn; g.v = 0; this.emit('uyari', {}); for (const d of M.doors) d.lock = 0; }
      } else if (g.st === 1) {
        g.t -= STEP; g.v = 0; if (g.t <= 0) { g.st = 2; g.hunts++; g.t = D.hunt * (k.huy === 'sabir' ? 0.65 : 1); g.to = 0; g.see = 0; const m = R.pick(live.length ? live : this.players); g.mask = k.huy === 'kilik' ? m.id : 0; if (k.huy === 'takip') { const t = live.slice().sort((a, b) => a.san - b.san)[0]; g.to = t ? t.id : 0; } this.emit('av', { mask: g.mask }); }
      } else {
        g.t -= STEP; g.stun = Math.max(0, g.stun - STEP); g.vis = 1; if (g.stun > 0) { g.v = 0; if (g.t <= 0) this.calm(); return; }
        let best = null, bd = 99; for (const p of live) { if (p.hide && p.hb >= 0) continue; const d = Math.hypot(p.x - g.x, p.z - g.z), loud = k.huy === 'ses' && p.b & B.run && p.v > 3 && d < 14; if (d < 15 && (loud || d < 1.6 || HO.sees(M, this.open, g.x, g.z, p.hide ? p.bx : p.x, p.hide ? p.bz : p.z))) { const w = d - (k.huy === 'takip' && p.id === g.to ? 6 : 0); if (w < bd) { bd = w; best = p; } } }
        const lit = this.pw && this.lit[M.room(g.x, g.z)]; let sp = k.hiz * D.hiz * (k.huy === 'isik' && lit ? 0.72 : 1) * (best ? 1 + Math.min(0.16, g.see * 0.02) : 0.86);
        if (best) { g.see += STEP; g.lx = best.hide ? best.bx : best.x; g.lz = best.hide ? best.bz : best.z; g.act = 5; const d = Math.hypot(g.lx - g.x, g.lz - g.z); if (Math.hypot(best.x - g.x, best.z - g.z) < 1.05 && (d < 0.75 || best.hide)) { this.grab(best); return; } if (d < 1.4 && HO.sees(M, this.open, g.x, g.z, g.lx, g.lz)) { const a = Math.atan2(g.lz - g.z, g.lx - g.x), s = Math.min(d, sp * STEP); g.h = a; g.x += Math.cos(a) * s; g.z += Math.sin(a) * s; g.v = sp; HO.collide(M, this.open, g, 0.2); } else this.walk(g, 'g', g.lx, g.lz, sp); }
        else { g.see = Math.max(0, g.see - STEP); if (g.act > 0) { g.act -= STEP; if (this.walk(g, 'g', g.lx, g.lz, sp)) g.act = 0; } else { if (this.walk(g, 'g', g.tx, g.tz, sp)) { const c = M.furn.filter((f) => f.k === 'dolap' && Math.hypot(f.x - g.x, f.z - g.z) < 12), r = R.next() < 0.35 && c.length ? M.rooms[R.pick(c).room] : R.pick(M.rooms), q = R.pick(M.free(r).concat([[g.x, g.z]])); g.tx = q[0]; g.tz = q[1]; } } }
        // Dolaptakini nefesinden duyar: yakınken alet düğmesini basılı tutan nefesini tutar
        for (const p of live) if (p.hide && p.hb >= 0) { const d = Math.hypot(p.x - g.x, p.z - g.z), hush = p.b & B.tool && p.st > 0; if (p.b & B.tool) p.st = Math.max(0, p.st - STEP / 6); else p.st = Math.min(1, p.st + STEP / 8); if (d < 3.2 && !hush) { p.hb += STEP * (d < 1.7 ? 0.75 : 0.3); if (p.hb >= 1) { p.hb = -1; this.emit('duydu', { id: p.id, p: p.pid }); } } else p.hb = Math.max(0, p.hb - STEP * 0.3); }
        if (g.t <= 0) this.calm();
      }
    }
    calm() { const g = this.g; g.st = 0; g.t = 1; g.act = 10; g.gap = this.D.gap * (this.kind.huy === 'sabir' ? 0.6 : 1) * (this.stage === 'ayin' ? 0.6 : 1); g.v = 0; g.mask = 0; g.vis = 0; g.stun = 0; const r = this.map.rooms[g.fav]; g.tx = r.cx; g.tz = r.cz; for (const p of this.players) p.hb = Math.max(0, p.hb); this.emit('bitti', {}); }
    grab(p) {
      const g = this.g; p.hide = 0; p.act = 0; if (p.hold >= 0) { const o = this.objs[p.hold]; Object.assign(o, { by: 0, x: p.bx && p.hb < 0 ? p.bx : p.x, z: p.bz && p.hb < 0 ? p.bz : p.z }); p.hold = -1; } if (p.hb < 0) { p.x = p.bx; p.z = p.bz; } p.hb = 0; p.bx = p.x; p.bz = p.z; p.dn = 1; p.san = Math.min(p.san, 40); this.emit('yakala', { id: p.id, p: p.pid, x: p.x, z: p.z }); g.stun = 2.4; g.see = 0;
      if (this.players.length === 1 && p.lives > 0) { p.lives--; const L = this.map.rooms[this.map.lobi]; this.wake(p, L.cx, L.cz); this.calm(); this.emit('uyan', { id: p.id, p: p.pid }); } else if (p.lives <= 0) p.lives = -1; else p.lives--;
    }
    haunt(avg) {
      const g = this.g, R = this.rng, M = this.map, k = this.kind, live = this.players.filter((p) => !p.dn && !p.hide), rm = M.room(g.x, g.z), close = live.filter((p) => near(p, g.x, g.z, 7)); if (k.huy === 'utangac' && close.length > 1 && R.next() < 0.75) return;
      const w = [['kapi', k.huy === 'kapi' ? 7 : 3], ['firlat', k.huy === 'firlat' ? 6 : 2], ['isik', k.huy === 'soguk' || k.huy === 'isik' ? 4 : 1.4], ['ses', k.huy === 'ses' ? 5 : 2], ['gorun', close.length ? 1.5 + (100 - avg) / 40 : 0], ['sigorta', this.pw && this.time > 90 ? 0.35 : 0]]; let s = R.next() * w.reduce((a, q) => a + q[1], 0), a = w[0][0]; for (const q of w) { if ((s -= q[1]) <= 0) { a = q[0]; break; } }
      let x = g.x, z = g.z; const touch = (tx, tz) => { this.spots.push({ x: tx, z: tz, t: 22, l: this.has(0) && R.next() < 0.3 ? 5 : 2 + R.int(3) }); if (this.has(2) && R.next() < 0.5) { this.ink.push({ x: tx, z: tz, t: 100 }); if (this.ink.length > 6) this.ink.shift(); } };
      if (a === 'kapi') { const d = M.doors.map((q) => [q, Math.hypot(q.x - x, q.z - z)]).filter((q) => q[1] < 6).sort((p, q) => p[1] - q[1])[0]; if (!d || this.players.some((p) => Math.hypot(p.x - d[0].x, p.z - d[0].z) < 0.6)) a = 'ses'; else { const q = d[0]; this.open[q.id] ^= 1; x = q.x; z = q.z; touch(x, z); this.emit('kapi', { d: q.id, on: this.open[q.id], x, z, g: 1 }); } }
      if (a === 'isik') { if (rm < 0 || !this.pw || !this.lit[rm]) a = 'firlat'; else { this.lit[rm] = 0; const q = this.sw(rm) || [x, z]; x = q[0]; z = q[1]; touch(x, z); this.emit('isik', { r: rm, on: 0, x, z, g: 1 }); } }
      if (a === 'firlat') { const f = M.furn.filter((q) => q.room === rm); const q = f.length ? R.pick(f) : { x, z }; x = q.x; z = q.z; touch(x, z); this.emit('firlat', { x, z, a: R.range(0, 6.28) }); for (const p of close) if (near(p, x, z, 3.5)) p.san = Math.max(0, p.san - 5); }
      if (a === 'ses') { this.spots.push({ x, z, t: 14, l: 2 }); this.emit('ses', { x, z, k: this.g.kind }); }
      if (a === 'gorun') { g.vis = 2.6; this.spots.push({ x, z, t: 22, l: this.has(0) && R.next() < 0.5 ? 5 : 3 }); this.emit('gorun', { x, z }); for (const p of close) if (HO.sees(M, this.open, g.x, g.z, p.x, p.z)) p.san = Math.max(0, p.san - 11); }
      if (a === 'sigorta') { this.pw = 0; this.emit('sigorta', { on: 0, g: 1 }); }
    }

    world() {
      const g = this.g; for (const l of [this.ink, this.spots]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].t -= STEP) <= 0) l.splice(i, 1); if (this.burn && (this.burn.t -= STEP) <= 0) this.burn = null;
      if (this.tick % 30 === 0) { const cold = this.has(1) ? -5 : 4, base = this.pw ? 16 : 11, F = this.map.rooms[g.fav], nb = new Set(); for (const d of F.doors) { const q = this.map.doors[d], o = q.a === g.fav ? q.b : q.a; if (!this.map.kor.has(o)) nb.add(o); } this.temp = this.temp.map((v, i) => v + ((i === g.fav ? cold : nb.has(i) ? 11 : base) - v) * 0.0065); }
      for (const b of this.books) if (!b.on && b.r === g.fav && g.st === 0 && this.has(4)) { b.t -= STEP; if (b.t <= 0) { b.on = 1; this.spots.push({ x: b.x, z: b.z, t: 20, l: this.has(0) ? 5 : 3 }); this.emit('yazdi', { x: b.x, z: b.z }); } }
      const day = this.D.drain; for (const p of this.players) if (!p.dn) { const r = this.room(p), lit = this.isLit(r); let d = p.hide ? 0.02 : lit ? (r === this.map.lobi ? -0.12 : 0) : p.fl ? 0.1 : 0.2; if (g.st === 2 && near(p, g.x, g.z, 6)) d += 0.6; if (d > 0 && !this.players.some((q) => q !== p && !q.dn && near(q, p.x, p.z, 5)) && this.players.length > 1) d *= 1.25; p.san = clamp(p.san - d * day * STEP, 0, 100); }
    }
    rules() {
      const live = this.players.filter((p) => !p.dn); if (!live.length || this.humans.length && this.players.length > 1 && this.humans.every((p) => p.dn && p.lives < 0) && !live.some((p) => p.bot)) { this.finish(false, 'hepsi'); return; }
      if (this.stage === 'ayin' && this.chan >= 1) { if (this.pick - 1 === this.g.kind) { this.finish(true, 'ok'); return; } this.wrong++; this.emit('yanlis', { g: this.pick, n: this.wrong }); if (this.wrong >= 2) { this.finish(false, 'yanlis'); return; } this.stage = 'ara'; this.pick = 0; this.chan = 0; this.placed = []; this.circle = null; for (const o of this.objs) if (o.on) { const q = this.rng.pick(this.map.free(this.rng.pick(this.map.rooms.filter((r) => !this.map.kor.has(r.id) && r.id !== this.map.lobi && r.id !== this.g.fav)))); Object.assign(o, { on: 0, by: 0, x: q[0], z: q[1] }); } for (const p of live) p.san = Math.max(0, p.san - 25); if (this.g.st === 0) { this.g.st = 1; this.g.t = this.D.warn; this.emit('uyari', {}); } }
    }
    finish(won, why) { this.won = won; this.why = why; this.phase = 'end'; this.g.st = 0; const alive = this.players.filter((p) => !p.dn).length; this.stars = won ? 1 + (this.wrong ? 0 : 1) + (alive === this.players.length ? 1 : 0) + (this.time < (this.cfg.size === 'buyuk' ? 600 : 480) ? 1 : 0) + (this.g.hunts <= 2 ? 1 : 0) : 0; this.emit('end', { won, why }); }

    // ---------------------------------------------------------------- botlar
    go(p, x, z, run) { const M = this.map, D = this.path('p' + p.id, x, z); p.b &= ~B.run; if (Math.hypot(x - p.x, z - p.z) < 0.35) { p.ix = p.iz = 0; return true; } const same = Math.floor(p.x) === Math.floor(x) && Math.floor(p.z) === Math.floor(z), n = same ? [x, z, 0] : HO.next(M, D, p.x, p.z); if (!n) { p.ix = p.iz = 0; return D[Math.floor(p.z) * M.W + Math.floor(p.x)] === 0; } if (n[2] > 1 && !this.open[n[2] - 2]) { this.open[n[2] - 2] = 1; const d = M.doors[n[2] - 2]; this.emit('kapi', { d: d.id, on: 1, x: d.x, z: d.z, id: p.id }); } const dx = n[0] - p.x, dz = n[1] - p.z, l = Math.hypot(dx, dz) || 1; p.ix = dx / l; p.iz = dz / l; if (run) p.b |= B.run; return false; }
    /** Eşyanın önündeki boş hücre. */
    front(f) { const M = this.map; let b = null, bd = 9; for (let z = Math.floor(f.z - f.h / 2) - 1; z <= f.z + f.h / 2; z++) for (let x = Math.floor(f.x - f.w / 2) - 1; x <= f.x + f.w / 2; x++) { if (x < 0 || z < 0 || x >= M.W || z >= M.H || M.solid[z * M.W + x] || M.cell[z * M.W + x] !== f.room) continue; const d = Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z); if (d < bd) { bd = d; b = [x + 0.5, z + 0.5]; } } return b; }
    think(p) {
      const M = this.map, g = this.g, R = this.rng, a = p.ai || (p.ai = { job: '', t: 0, x: 0, z: 0, r: -1, seen: {}, slow: R.range(0.4, 1.4) }); p.b = p.fl ? 0 : B.light; if (p.away && !p.bot) { p.ix = p.iz = 0; return; } if (p.dn) { p.ix = p.iz = 0; return; } a.t -= STEP;
      const press = (b) => { if (!(p.pb & b)) p.b |= b; }, face = (x, z) => { p.h += K.angDiff(p.h, Math.atan2(z - p.z, x - p.x)) * 0.3; };
      if (g.st >= 1) { // av: dolaba, olmazsa uzağa
        if (p.hide) { p.ix = p.iz = 0; if (near(p, g.x, g.z, 3.6) && p.st > 0.05) p.b |= B.tool; return; } if (g.st === 2 && near(p, g.x, g.z, 5) && g.stun <= 0) { for (const k of [0, 1]) if ((k ? p.t1 : p.t0) === 6) { if (p.sel !== k) press(B.swap); else press(B.tool); } }
        if (a.job !== 'kac') { const c = M.furn.filter((f) => f.k === 'dolap' && !this.players.some((q) => q !== p && (q.hide === f.id + 1 || q.ai && q.ai.job === 'kac' && q.ai.f === f.id))).map((f) => [f, Math.hypot(f.x - p.x, f.z - p.z) - 0.6 * Math.hypot(f.x - g.x, f.z - g.z)]).sort((x, y) => x[1] - y[1])[0]; a.job = 'kac'; a.f = c ? c[0].id : -1; }
        if (a.f >= 0) { const f = M.furn[a.f], q = this.front(f); if (q && this.go(p, q[0], q[1], true)) { face(f.x, f.z); const t = this.target(p); if (t && t.k === 'saklan') press(B.use); else if (this.players.some((s) => s.hide === f.id + 1)) a.job = ''; } } return;
      }
      if (p.hide) { p.ix = p.iz = 0; if (a.job === 'kac') { a.job = 'bekle'; a.t = R.range(0.8, 2.5); } if (a.t <= 0) press(B.use); return; } if (a.job === 'kac' || a.job === 'bekle') a.job = '';
      const down = this.players.find((q) => q.dn && q.lives >= 0 && !this.players.some((s) => s !== p && s.bot && s.ai && s.ai.job === 'kaldir' && s.ai.to === q.id)); if (down) { a.job = 'kaldir'; a.to = down.id; if (this.go(p, down.bx, down.bz, true) || near(p, down.bx, down.bz, 0.6)) { p.ix = p.iz = 0; p.b |= B.use; } return; } if (a.job === 'kaldir') a.job = '';
      if (p.san < 45 && !p.tea) { const q = this.front(M.cay); if (this.go(p, q[0], q[1])) { face(M.cay.x, M.cay.z); const t = this.target(p); if (t && t.k === 'cay') press(B.use); } return; }
      if (this.stage === 'ayin') {
        if (p.hold >= 0) { if (this.go(p, this.circle.x, this.circle.z, p.st > 0.5) || near(p, this.circle.x, this.circle.z, 0.8)) press(B.use); return; } const need = this.kind2().ayin.map((k) => this.objs[k]).filter((o) => !o.by && !o.on && !this.players.some((q) => q !== p && q.ai && q.ai.job === 'al' + o.k)).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0];
        if (need) { a.job = 'al' + need.k; if (this.go(p, need.x, need.z) || near(p, need.x, need.z, 0.6)) { const t = this.target(p); if (t && t.k === 'al') press(B.use); else face(need.x, need.z); } return; } a.job = 'oku'; const d = Math.hypot(this.circle.x - p.x, this.circle.z - p.z); if (d > 1) this.go(p, this.circle.x, this.circle.z); else { p.ix = p.iz = 0; face(this.circle.x, this.circle.z); if (this.placed.length === 3) p.b |= B.use; } return;
      }
      // Hazırlık: raftan eksik alet
      for (let s = 0; s < this.slots; s++) if ((s ? p.t1 : p.t0) < 0) { const want = this.shelf.map((t, n) => [t, n]).filter((q) => q[0] >= 0 && !(q[0] < 6 && this.found & (1 << q[0]))), st = want.length ? M.stands[want[(p.id + s * 3) % want.length][1]] : null, idle = this.humans.length && this.time < 25; if (st && !idle) { const q = this.front(st); if (this.go(p, q[0], q[1])) { face(st.x, st.z); if (p.sel !== s) press(B.swap); else { const t = this.target(p); if (t && t.k === 'raf' && this.shelf[t.n] >= 0) press(B.use); } } return; } }
      // Karar: kanıt yeterliyse zil
      const L = this.left(); if (!this.humans.length && (L.length === 1 || this.time > 330)) { p.b |= ((L[0] === undefined ? 0 : L[(this.wrong) % L.length]) + 1) << 8; const q = this.front(M.zil); if (this.go(p, q[0], q[1])) { face(M.zil.x, M.zil.z); const t = this.target(p); if (t && t.k === 'zil') press(B.use); } return; }
      // Aletle oda oda ara; soğuk ya da olay görülen oda herkese söylenir
      const cold = M.rooms.filter((r) => a.seen[r.id] && !M.kor.has(r.id)).sort((x, y) => a.seen[x.id] - a.seen[y.id])[0]; const rm = this.room(p); if (this.held(p) === 1 && rm >= 0 && this.tick % 30 === 0) a.seen[rm] = this.temp[rm]; if (!this.hint && cold && a.seen[cold.id] < 9.5) { this.hint = cold.id + 1; this.emit('ipucu', { id: p.id, r: cold.id }); } if (this.hint && this.time - (this.hintT || (this.hintT = this.time)) > 130) { this.hint = 0; this.hintT = 0; for (const q of this.players) if (q.ai) q.ai.seen = {}; }
      if (a.job !== 'ara' || a.t <= 0) { const h = this.hint ? M.rooms[this.hint - 1] : null, r = h && R.next() < 0.85 ? h : R.pick(M.rooms.filter((q) => q.id !== M.lobi && !M.kor.has(q.id))), q = R.pick(M.free(r)); a.job = 'ara'; a.x = q[0]; a.z = q[1]; a.r = r.id; a.t = R.range(9, 16); const o = p.sel ? p.t0 : p.t1; if (this.slots > 1 && o >= 0 && o < 6 && (!(this.found & (1 << o)) || this.found & (1 << Math.max(0, this.held(p)))) && (!h || R.next() < 0.6)) press(B.swap); }
      if (this.go(p, a.x, a.z)) { const k = this.held(p); if (this.lit[a.r] && this.pw && (k === 3 || k === 5) && this.hint === a.r + 1) this.lit[a.r] = 0; if (k === 3 && p.cd <= 0) press(B.tool); else if (k === 4 && this.hint === a.r + 1) press(B.tool); p.h += STEP * 0.9; }
    }

    // ---------------------------------------------------------------- ağ
    snapshot() {
      const r = K.r2, g = this.g, bits = (a) => a.reduce((s, v, i) => (v ? s | (i < 30 ? 1 << i : 0) : s), 0), hi = (a) => bits(a.slice(30)); return { cfg: this.cfg, k: this.tick, ph: this.phase, cd: r(this.cd), t: r(this.time), nid: this.nid, rs: this.rng.s, o: [bits(this.open), hi(this.open)], l: bits(this.lit), pw: this.pw, tm: this.temp.map((v) => Math.round(v * 10) / 10), sh: this.shelf, f: this.found, sg: this.stage, pk: this.pick, wr: this.wrong, ch: K.r3(this.chan), pl: this.placed, ci: this.circle, ob: this.objs.map((o) => [r(o.x), r(o.z), o.by, o.on]), ik: this.ink.map((s) => [r(s.x), r(s.z), Math.round(s.t)]), sp: this.spots.map((s) => [r(s.x), r(s.z), Math.round(s.t), s.l]), bk: this.books.map((b) => [r(b.x), r(b.z), b.r, r(b.t), b.on, b.by]), bu: this.burn && [r(this.burn.x), r(this.burn.z), r(this.burn.t)], w: this.won ? 1 : 0, why: this.why || '', st: this.stars || 0, sl: this.slots,
        g: [g.kind, g.fav, r(g.x), r(g.z), r(g.h), g.st, r(g.t), r(g.vis), r(g.tx), r(g.tz), r(g.act), g.to, r(g.gap), r(g.stun), g.mask, g.moved, g.hunts, r(g.v || 0)], p: this.players.map((p) => [p.id, p.pid, p.name, p.skin, p.bot ? 1 : 0, p.away ? 1 : 0, Math.round(p.ix * 100), Math.round(p.iz * 100), p.b].concat(NUM.map((k) => r(p[k])), INT.map((k) => p[k]))) };
    }
    compatible(s) { return s.cfg && s.cfg.seed === this.cfg.seed && s.cfg.size === this.cfg.size; }
    apply(s) {
      if (s.cfg.seed !== this.cfg.seed || s.cfg.size !== this.cfg.size) { this.cfg = s.cfg; this.map = HO.build(s.cfg.seed, s.cfg.size); this.paths = {}; } this.cfg = s.cfg; this.D = DIFF[s.cfg.diff] || DIFF.normal; Object.assign(this, { tick: s.k, phase: s.ph, cd: s.cd, time: s.t, nid: s.nid, pw: s.pw, temp: s.tm, shelf: s.sh.slice(), found: s.f, stage: s.sg, pick: s.pk, wrong: s.wr, chan: s.ch, placed: s.pl.slice(), circle: s.ci, won: Boolean(s.w), why: s.why, stars: s.st, slots: s.sl }); this.rng.s = s.rs; this.open = this.map.doors.map((_, i) => ((i < 30 ? s.o[0] >> i : s.o[1] >> (i - 30)) & 1)); this.lit = this.map.rooms.map((_, i) => (s.l >> i) & 1);
      this.objs = s.ob.map((o, k) => ({ k, x: o[0], z: o[1], by: o[2], on: o[3] })); this.ink = s.ik.map((o) => ({ x: o[0], z: o[1], t: o[2] })); this.spots = s.sp.map((o) => ({ x: o[0], z: o[1], t: o[2], l: o[3] })); this.books = s.bk.map((o) => ({ x: o[0], z: o[1], r: o[2], t: o[3], on: o[4], by: o[5] })); this.burn = s.bu ? { x: s.bu[0], z: s.bu[1], t: s.bu[2] } : null; const g = this.g;['kind', 'fav', 'x', 'z', 'h', 'st', 't', 'vis', 'tx', 'tz', 'act', 'to', 'gap', 'stun', 'mask', 'moved', 'hunts', 'v'].forEach((k, i) => { g[k] = s.g[i]; });
      const old = new Map(this.players.map((p) => [p.id, p])); this.players = s.p.map((a) => { const p = old.get(a[0]) || this.mk({}); [p.id, p.pid, p.name, p.skin] = a; p.bot = Boolean(a[4]); p.away = Boolean(a[5]); p.ix = a[6] / 100; p.iz = a[7] / 100; p.b = a[8]; NUM.forEach((k, i) => { p[k] = a[9 + i]; }); INT.forEach((k, i) => { p[k] = a[9 + NUM.length + i]; }); return p; }); this.nid = s.nid;
    }
  }
  Object.assign(HO, { Sim, B, TOOLS, OBJ, GHOSTS, DIFF, today, REACH });
  if (typeof module === 'object' && module.exports) module.exports = HO;
})(typeof window !== 'undefined' ? window : globalThis);
