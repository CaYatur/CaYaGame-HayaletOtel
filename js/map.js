/* Hayalet Otel: tohumdan kat planı. Hücreler 1 metre; duvarlar hücre kenarlarında, eşyalar tam hücrelerde durur. */
(function (root) {
  'use strict';
  const K = root.K, HO = root.HO || (root.HO = {});

  // Eşya: [en, boy, dolap mı]. "yer" m: ortada da durabilir, d: duvara yaslanır.
  const F = { yatak: [2, 2, 'd'], dolap: [1, 1, 'd'], masa: [2, 1, 'm'], sandik: [1, 1, 'd'], raf: [2, 1, 'd'], koltuk: [1, 1, 'd'], saksi: [1, 1, 'd'], ocak: [2, 1, 'd'], tezgah: [2, 1, 'm'], makine: [1, 1, 'd'], kazan: [2, 2, 'd'], boru: [1, 1, 'd'], kuvet: [2, 1, 'd'], lavabo: [1, 1, 'd'], piyano: [2, 1, 'd'], kitaplik: [2, 1, 'd'], yemek: [2, 1, 'm'], ayna: [1, 1, 'd'], valiz: [1, 1, 'd'], sepet: [1, 1, 'd'] };
  const TYPES = {
    suit: ['yatak', 'dolap', 'sandik', 'koltuk', 'ayna', 'valiz'], oda: ['yatak', 'dolap', 'sandik', 'valiz'], mutfak: ['ocak', 'tezgah', 'raf', 'dolap', 'lavabo'], camasir: ['makine', 'makine', 'makine', 'sepet', 'dolap', 'raf'],
    kutuphane: ['kitaplik', 'kitaplik', 'masa', 'koltuk', 'dolap', 'kitaplik'], kazan: ['kazan', 'boru', 'raf', 'dolap', 'sandik'], hamam: ['kuvet', 'lavabo', 'dolap', 'sepet', 'saksi'], salon: ['piyano', 'yemek', 'koltuk', 'saksi', 'dolap', 'yemek'], depo: ['raf', 'raf', 'sandik', 'valiz', 'dolap', 'sepet'],
  };
  const TEK = ['mutfak', 'camasir', 'kutuphane', 'kazan', 'hamam', 'salon', 'depo'];

  function build(seed, size) {
    const R = new K.Rng(K.hashStr('otel' + seed + size)), big = size === 'buyuk', W = big ? 32 : 26, H = big ? 22 : 14, N = W * H, cell = new Int8Array(N).fill(-1), rooms = [];
    const add = (type, x, z, w, h) => { const id = rooms.length; rooms.push({ id, type, x, z, w, h, cx: x + w / 2, cz: z + h / 2, doors: [] }); for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) cell[j * W + i] = id; return id; };
    const split = (a, b, first) => { const out = []; let x = a; if (first) { out.push(first); x += first; } while (b - x > 0) { let w = 4 + R.int(4); if (b - x - w < 4) w = b - x > 7 ? Math.ceil((b - x) / 2) : b - x; out.push(w); x += w; } return out; };
    add('koridor', 0, 6, W, 2); if (big) { add('koridor', 0, 14, W, 2); add('koridor', 0, 8, 2, 6); add('koridor', W - 2, 8, 2, 6); }
    const kor = new Set(rooms.map((r) => r.id)); let lobi = -1; const rows = big ? [[0, W, 0, 6], [2, W - 2, 8, 6], [0, W, 16, 6]] : [[0, W, 0, 6], [0, W, 8, 6]], put = [];
    rows.forEach(([a, b, z, h], ri) => { const last = ri === rows.length - 1; let ws = split(a, b, last ? 9 : 0), x = a, li = 0; if (last) { const rest = ws.slice(1); li = R.int(rest.length + 1); rest.splice(li, 0, 9); ws = rest; } ws.forEach((w, i) => { if (last && i === li) lobi = add('lobi', x, z, w, h); else put.push(add('oda', x, z, w, h)); x += w; }); });
    const tek = R.shuffle(TEK), wide = R.shuffle(put); wide.forEach((id, i) => { rooms[id].type = i < Math.min(tek.length, put.length - 3) ? tek[i] : rooms[id].w > 5 ? 'suit' : 'oda'; }); let no = 101; for (const r of rooms) if (r.type === 'oda' || r.type === 'suit') r.no = no++;
    if (!rooms.some((r) => r.type === 'kazan')) rooms[wide[0]].type = 'kazan';

    // Kapılar: [x, z] kapının ortası; v=1 ise duvar dikey (x sabit)
    const doors = [], V = new Int16Array((W + 1) * H), Z = new Int16Array(W * (H + 1)), at = (x, z) => (x < 0 || z < 0 || x >= W || z >= H ? -1 : cell[z * W + x]);
    for (let z = 0; z < H; z++) for (let x = 0; x <= W; x++) { const a = at(x - 1, z), b = at(x, z); if (a !== b && !(kor.has(a) && kor.has(b))) V[z * (W + 1) + x] = 1; }
    for (let z = 0; z <= H; z++) for (let x = 0; x < W; x++) { const a = at(x, z - 1), b = at(x, z); if (a !== b && !(kor.has(a) && kor.has(b))) Z[z * W + x] = 1; }
    const door = (x, z, v, a, b) => { const id = doors.length; doors.push({ id, x: v ? x : x + 0.5, z: v ? z + 0.5 : z, cx: x, cz: z, v, a, b }); if (v) V[z * (W + 1) + x] = 2 + id; else Z[z * W + x] = 2 + id; rooms[a].doors.push(id); rooms[b].doors.push(id); };
    for (const r of rooms) { if (kor.has(r.id)) continue; const up = r.z > 0 && kor.has(at(r.x + 1, r.z - 1)), dn = r.z + r.h < H && kor.has(at(r.x + 1, r.z + r.h)); const mk = (z, o) => { const x = r.id === lobi ? r.x + 4 : r.x + 1 + R.int(r.w - 2); door(x, z, 0, r.id, at(x, o)); }; if (up && dn) { const f = R.next() < 0.5, both = R.next() < 0.6; if (f || both) mk(r.z, r.z - 1); if (!f || both) mk(r.z + r.h, r.z + r.h); } else if (up) mk(r.z, r.z - 1); else mk(r.z + r.h, r.z + r.h); }
    for (const r of rooms) { if (kor.has(r.id) || r.id === lobi) continue; const q = at(r.x + r.w, r.z + 2); if (q >= 0 && q !== lobi && !kor.has(q) && R.next() < 0.4) door(r.x + r.w, r.z + 1 + R.int(r.h - 2), 1, r.id, q); }

    // Eşyalar: kapı önleri boş kalır, odanın boş hücreleri hep birbirine bağlıdır
    const solid = new Int16Array(N), furn = [], keep = new Uint8Array(N);
    for (const d of doors) { keep[d.cz * W + d.cx] = 1; if (d.v) keep[d.cz * W + d.cx - 1] = 1; else keep[(d.cz - 1) * W + d.cx] = 1; }
    const linked = (r) => { const s = []; let n = 0; for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) if (!solid[z * W + x]) { n++; if (!s.length) s.push(z * W + x); } const seen = new Set(s); while (s.length) { const c = s.pop(), x = c % W, z = (c - x) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = x + a, j = z + b, k = j * W + i; if (i >= r.x && j >= r.z && i < r.x + r.w && j < r.z + r.h && !solid[k] && !seen.has(k)) { seen.add(k); s.push(k); } } } return seen.size === n && n > 5; };
    const place = (r, k, x, z, w, h, o) => { const id = furn.length; for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) { if (i < r.x || j < r.z || i >= r.x + r.w || j >= r.z + r.h || solid[j * W + i] || keep[j * W + i]) return null; } for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) solid[j * W + i] = id + 1; if (!linked(r)) { for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) solid[j * W + i] = 0; return null; } const f = Object.assign({ id, k, room: r.id, x: x + w / 2, z: z + h / 2, w, h, a: 0 }, o); furn.push(f); return f; };
    const L = rooms[lobi], lt = big || L.z > 6 ? L.z + L.h - 1 : L.z, stands = []; // rafların durduğu duvar koridorun karşısında
    for (let i = 0; i < 7; i++) { const f = place(L, 'stant', L.x + 1 + i, lt, 1, 1, { a: Math.PI }); if (f) { f.n = stands.length; stands.push(f); } }
    const cay = place(L, 'cay', L.x, L.z + 1, 1, 1, { a: Math.PI / 2 }), zil = place(L, 'resepsiyon', L.x + L.w - 2, L.z + 2, 1, 2, { a: -Math.PI / 2 }); place(L, 'koltuk', L.x, L.z + 3, 1, 1, { a: Math.PI / 2 }); place(L, 'saksi', L.x + L.w - 1, L.z, 1, 1, {});
    for (const r of rooms) { const list = TYPES[r.type]; if (!list) continue; for (const k of list) { const [fw, fh, y] = F[k]; for (let t = 0; t < 26; t++) { const s = R.int(4), turn = s % 2 === 1, w = turn ? fh : fw, h = turn ? fw : fh; let x, z; if (y === 'm') { x = r.x + 1 + R.int(Math.max(1, r.w - 1 - w)); z = r.z + 1 + R.int(Math.max(1, r.h - 1 - h)); } else { x = s === 1 ? r.x : s === 3 ? r.x + r.w - w : r.x + R.int(r.w - w + 1); z = s === 0 ? r.z : s === 2 ? r.z + r.h - h : r.z + R.int(r.h - h + 1); } if (place(r, k, x, z, w, h, { a: [0, Math.PI / 2, Math.PI, -Math.PI / 2][s] })) break; } } }
    for (const r of rooms) if (kor.has(r.id)) for (let t = 0; t < 3; t++) { const x = r.x + R.int(r.w), z = r.h > 2 ? r.z + R.int(r.h) : r.z + R.int(2) * (r.h - 1); if (r.h > 2) continue; if (!keep[r.z * W + x] && !keep[(r.z + 1) * W + x] && !keep[z * W + x]) place(r, t ? 'saksi' : 'dolap', x, z, 1, 1, { a: z === r.z ? 0 : Math.PI }); }
    const M = { seed, size, W, H, cell, rooms, doors, V, Z, solid, furn, lobi, kor, stands, cay, zil, box: rooms.find((r) => r.type === 'kazan').id };
    M.room = (x, z) => at(Math.floor(x), Math.floor(z));
    M.free = (r) => { const o = []; for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) if (!solid[z * W + x] && !keep[z * W + x]) o.push([x + 0.5, z + 0.5]); return o; };
    M.edgeV = (x, z) => (z < 0 || z >= H || x < 0 || x > W ? 1 : V[z * (W + 1) + x]); M.edgeZ = (x, z) => (x < 0 || x >= W || z < 0 || z > H ? 1 : Z[z * W + x]);
    return M;
  }

  /** İki nokta arasında duvar ya da kapalı kapı var mı (hücre hücre yürür). */
  function sees(M, open, ax, az, bx, bz) {
    let x = Math.floor(ax), z = Math.floor(az); const ex = Math.floor(bx), ez = Math.floor(bz), dx = bx - ax, dz = bz - az, sx = Math.sign(dx), sz = Math.sign(dz); let tx = dx ? (sx > 0 ? x + 1 - ax : ax - x) / Math.abs(dx) : 9, tz = dz ? (sz > 0 ? z + 1 - az : az - z) / Math.abs(dz) : 9; const qx = dx ? 1 / Math.abs(dx) : 9, qz = dz ? 1 / Math.abs(dz) : 9;
    for (let i = 0; i < 80 && (x !== ex || z !== ez); i++) { let e; if (tx < tz) { e = M.edgeV(sx > 0 ? x + 1 : x, z); x += sx; tx += qx; } else { e = M.edgeZ(x, sz > 0 ? z + 1 : z); z += sz; tz += qz; } if (e === 1 || e > 1 && !open[e - 2]) return false; }
    return true;
  }

  /** Hedeften geriye doğru uzaklık haritası; kapılar kapalı da olsa yol sayılır (az pahalı). */
  function field(M, tx, tz) {
    const { W, H, solid } = M, D = new Uint16Array(W * H).fill(65535), q = [Math.floor(tz) * W + Math.floor(tx)]; D[q[0]] = 0;
    for (let h = 0; h < q.length; h++) { const c = q[h], x = c % W, z = (c - x) / W, d = D[c] + 1; const go = (e, k) => { if (e !== 1 && D[k] === 65535 && !solid[k]) { D[k] = d; q.push(k); } }; if (x > 0) go(M.edgeV(x, z), c - 1); if (x < W - 1) go(M.edgeV(x + 1, z), c + 1); if (z > 0) go(M.edgeZ(x, z), c - W); if (z < H - 1) go(M.edgeZ(x, z + 1), c + W); }
    return D;
  }
  /** Uzaklık haritasında bir sonraki hücrenin ortası. */
  function next(M, D, x, z) {
    const { W, H } = M, i = Math.floor(x), j = Math.floor(z), c = j * W + i; let b = D[c], o = null; const t = (e, a, k, n) => { if (e !== 1 && D[k] < b) { b = D[k]; o = [a + 0.5, n + 0.5, e]; } };
    if (i > 0) t(M.edgeV(i, j), i - 1, c - 1, j); if (i < W - 1) t(M.edgeV(i + 1, j), i + 1, c + 1, j); if (j > 0) t(M.edgeZ(i, j), i, c - W, j - 1); if (j < H - 1) t(M.edgeZ(i, j + 1), i, c + W, j + 1); return o;
  }

  /** Daireyi duvar, kapalı kapı ve eşyadan dışarı iter. */
  function collide(M, open, p, r) {
    const X = Math.floor(p.x), Zc = Math.floor(p.z), push = (x0, z0, x1, z1) => { const cx = K.clamp(p.x, x0, x1), cz = K.clamp(p.z, z0, z1); let dx = p.x - cx, dz = p.z - cz; const d = Math.hypot(dx, dz); if (d >= r) return; if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else { const l = p.x - x0, R = x1 - p.x, u = p.z - z0, b = z1 - p.z, m = Math.min(l, R, u, b); if (m === l) p.x = x0 - r; else if (m === R) p.x = x1 + r; else if (m === u) p.z = z0 - r; else p.z = z1 + r; } };
    for (let z = Zc - 1; z <= Zc + 1; z++) for (let x = X - 1; x <= X + 1; x++) { if (x >= 0 && z >= 0 && x < M.W && z < M.H && M.solid[z * M.W + x]) push(x + 0.06, z + 0.06, x + 0.94, z + 0.94); }
    const shut = (e) => e === 1 || e > 1 && !open[e - 2]; for (let z = Zc - 1; z <= Zc + 1; z++) for (let x = X - 1; x <= X + 2; x++) if (shut(M.edgeV(x, z))) push(x - 0.08, z, x + 0.08, z + 1); for (let z = Zc - 1; z <= Zc + 2; z++) for (let x = X - 1; x <= X + 1; x++) if (shut(M.edgeZ(x, z))) push(x, z - 0.08, x + 1, z + 0.08);
  }

  Object.assign(HO, { build, sees, field, next, collide, FURN: F });
  if (typeof module === 'object' && module.exports) module.exports = HO;
})(typeof window !== 'undefined' ? window : globalThis);
