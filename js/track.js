// Trasy i świat: definicje map, geometria toru, teren, dekoracje.
'use strict';

// Nowa mapa = nowy wpis tutaj. pts to punkty pętli [x, z, wysokość]; start jest w pierwszym punkcie,
// a jazda idzie w kolejności punktów. Trzymaj co najmniej ~60 jednostek odstępu między odcinkami.
const MAPS = [
  {
    id: 'kanion', name: 'Kanion Sępa', desc: 'Czerwone skały, długie łuki i hopki', seed: 11, hw: 8.5,
    pts: [[0, -150, 0], [70, -160, 0], [140, -130, 3], [165, -60, 8], [115, -5, 12], [120, 60, 9], [170, 110, 4], [130, 172, 0], [50, 165, 0], [5, 105, 4], [-45, 85, 8], [-90, 130, 12], [-155, 120, 9], [-175, 50, 4], [-125, 0, 1], [-135, -70, 0], [-80, -130, 0]],
    sky: ['#3f86c9', '#f6d9a8'], fog: ['#eec796', 130, 470], ground: ['#cf7f45', '#b9653a', '#dd9458'], road: ['#e8bb82', '#dfae74', '#efc794'],
    sun: ['#ffe2b0', 4.6, [100, 74, 66]], hemi: ['#cfe4ff', '#c17a48', 0.35], look: { tint: [1.03, 1, 0.94], sat: 0.86, expo: 0.82, rays: 0.5 }, hill: 20, night: false,
  },
  {
    id: 'miasto', name: 'Miasteczko Dwa Kopyta', desc: 'Główna ulica z saloonem o zachodzie słońca', seed: 23, hw: 8.5,
    pts: [[0, -100, 0], [80, -100, 0], [150, -90, 0], [185, -30, 3], [140, 22, 6], [72, 8, 7], [15, 40, 5], [40, 102, 2], [112, 112, 0], [135, 172, 0], [60, 205, 3], [-30, 185, 7], [-75, 122, 9], [-60, 50, 7], [-112, 8, 4], [-182, 20, 2], [-215, -42, 0], [-160, -100, 0], [-80, -100, 0]],
    sky: ['#4b3a78', '#ff9d57'], fog: ['#e58d5c', 120, 440], ground: ['#b8894f', '#a5763f', '#c79a5e'], road: ['#d9b27c', '#cda36c', '#e2bf8d'],
    sun: ['#ff9a4d', 5, [-120, 38, -46]], hemi: ['#d6a8c8', '#8a5a3a', 0.4], look: { tint: [1.05, 0.98, 0.92], sat: 0.88, expo: 0.88, rays: 0.8 }, hill: 12, night: false,
  },
  {
    id: 'cmentarz', name: 'Nocny Cmentarz', desc: 'Księżyc, nagrobki, latarnie i stara kopalnia', seed: 37, hw: 8,
    pts: [[0, -172, 0], [88, -162, 2], [125, -92, 6], [68, -45, 9], [78, 18, 6], [150, 22, 2], [192, 82, 0], [140, 142, 0], [60, 112, 4], [0, 142, 8], [-60, 192, 10], [-130, 162, 7], [-122, 92, 3], [-60, 50, 0], [-68, -10, 0], [-140, -20, 4], [-182, -80, 7], [-130, -142, 4], [-60, -135, 0]],
    sky: ['#0b1030', '#3a3f7a'], fog: ['#23284f', 70, 330], ground: ['#484d54', '#3b4046', '#585e60'], road: ['#75706e', '#67625f', '#868079'],
    sun: ['#a9bcff', 2.6, [70, 62, -80]], hemi: ['#7f8fe0', '#3a3350', 0.9], look: { tint: [0.92, 1, 1.1], sat: 0.8, expo: 1.15, rays: 0.6 }, hill: 16, night: true,
  },
];

class Track {
  constructor(pts, { closed = true, hw = 8, step = 2, y0 = 0 } = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[2] + y0, p[1])), closed, 'centripetal');
    curve.arcLengthDivisions = 1500;
    this.len = curve.getLength(); this.closed = closed; this.hw = hw;
    this.n = Math.round(this.len / step); this.ds = this.len / this.n;
    this.x = []; this.y = []; this.z = []; this.tx = []; this.tz = [];
    const cnt = closed ? this.n : this.n + 1;
    for (let i = 0; i < cnt; i++) { const p = curve.getPointAt(Math.min(1, i / this.n)); this.x.push(p.x); this.y.push(p.y); this.z.push(p.z); }
    this.cnt = cnt;
    for (let i = 0; i < cnt; i++) {
      const a = this.idx(i - 1), b = this.idx(i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1;
      this.tx.push(dx / l); this.tz.push(dz / l);
    }
    this.ramps = [];
  }
  idx(i) { return this.closed ? ((i % this.n) + this.n) % this.n : clamp(i, 0, this.cnt - 1); }
  wrap(s) { return this.closed ? ((s % this.len) + this.len) % this.len : clamp(s, 0, this.len); }
  /** Punkt na torze: s = dystans od startu, lat = odchylenie w lewo od środka. */
  at(s, lat = 0) {
    s = this.wrap(s);
    const f = s / this.ds, i = this.idx(Math.floor(f)), j = this.idx(i + 1), t = f - Math.floor(f);
    const tx = lerp(this.tx[i], this.tx[j], t), tz = lerp(this.tz[i], this.tz[j], t);
    return { x: lerp(this.x[i], this.x[j], t) + tz * lat, y: lerp(this.y[i], this.y[j], t), z: lerp(this.z[i], this.z[j], t) - tx * lat, tx, tz, h: Math.atan2(tx, tz) };
  }
  /** Najbliższe miejsce na torze; hint = poprzedni indeks (szukamy lokalnie). */
  locate(x, z, hint = -1) {
    let bi = 0, bd = Infinity;
    const lo = hint < 0 ? 0 : hint - 14, hi = hint < 0 ? this.cnt - 1 : hint + 14;
    for (let k = lo; k <= hi; k++) { const i = this.idx(k), d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const dx = x - this.x[bi], dz = z - this.z[bi], tx = this.tx[bi], tz = this.tz[bi];
    const along = dx * tx + dz * tz, s = this.wrap(bi * this.ds + along), lat = dx * tz - dz * tx;
    const p = this.at(s);
    return { i: bi, s, lat, y: p.y, tx: p.tx, tz: p.tz, past: along };
  }
  dist(x, z) { let b = Infinity, bi = 0; for (let i = 0; i < this.cnt; i += 2) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < b) { b = d; bi = i; } } return [Math.sqrt(b), bi]; }
  slope(s) { return (this.at(s + 2).y - this.at(s - 2).y) / 4; }

  /** Pas geometrii wzdłuż toru: cols = [[lat, dy], ...], color(j, i) => hex */
  ribbon(cols, color, i0 = 0, i1 = this.closed ? this.n : this.cnt - 1, soft = false) {
    const g = new GB(), P = (i, j) => { const k = this.idx(i), [lat, dy] = cols[j]; return [this.x[k] + this.tz[k] * lat, this.y[k] + dy, this.z[k] - this.tx[k] * lat]; };
    for (let i = i0; i < i1; i++) for (let j = 0; j < cols.length - 1; j++) {
      const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
      if (soft) { const A = color(j, i, a), B = color(j + 1, i, b), C = color(j + 1, i + 1, c), D = color(j, i + 1, d); g.triC(a, d, b, A, D, B); g.triC(b, d, c, B, D, C); continue; }
      g.tri(a, d, b, color(j, i * 2)); g.tri(b, d, c, color(j, i * 2 + 1));
    }
    return g;
  }
}

class World {
  constructor(mapId, quality = 'high') {
    const m = this.map = MAPS.find(k => k.id === mapId) || MAPS[0];
    this.scene = new THREE.Scene(); this.r = rng(m.seed); this.high = quality !== 'low'; this.anim = [];
    const T = this.track = new Track(m.pts, { hw: m.hw });
    this.look = mkLook({ ...m.look, tint: new THREE.Vector3(...m.look.tint), sun: new THREE.Vector3(...m.sun[2]).normalize() }); this.blood = 0;
    this.fogBlood = { color: new THREE.Color('#3a0d0c'), near: 40, far: 330 };
    this.fogMain = { color: new THREE.Color(m.fog[0]), near: m.fog[1], far: m.fog[2] };
    this.fogHell = { color: new THREE.Color('#5a0f08'), near: 15, far: 130 };
    this.scene.fog = new THREE.Fog(this.fogMain.color.clone(), m.fog[1], m.fog[2]);
    this.scene.background = this.fogMain.color.clone();
    this.sun = new THREE.DirectionalLight(m.sun[0], m.sun[1]); this.sunDir = new THREE.Vector3(...m.sun[2]).normalize();
    if (this.high) {
      this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
      Object.assign(this.sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });
    }
    this.hemi = new THREE.HemisphereLight(m.hemi[0], m.hemi[1], m.hemi[2]);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.parts = new Particles(this.high ? 1100 : 500); this.scene.add(this.parts.mesh);
    this._sky(); this._terrain(); this._road(); this._pickups();
    this._common(); this['_' + m.id](); this._hell();
    this.shake = 0; this.flashes = []; this.lamp = new THREE.PointLight('#ff6a2a', 0, 60, 1.6); this.scene.add(this.lamp);
  }

  _sky() {
    const m = this.map; this.sky = skyMesh(m.sky[0], m.sky[1], m.fog[0], this.sunDir, { night: m.night, sun: m.sun[0], clouds: m.night ? 0.5 : 0.58 });
    this.env = skyEnvironment(this.sky, m.ground[0]); this.scene.environment = this.env.texture; this.scene.add(this.sky);
  }
  height(x, z) {
    const m = this.map, T = this.track, [d, i] = T.dist(x, z), hw = T.hw;
    const k = smooth(hw + 13, hw + 60, d), n = noise2(x * 0.018 + m.seed, z * 0.018) * m.hill + noise2(x * 0.06, z * 0.06 + m.seed) * m.hill * 0.25;
    return lerp(T.y[i] - 1.1, n + 1, k);
  }
  _terrain() {
    const N = this.high ? 110 : 80, S = 640, g = new GB(), H = [], m = this.map, st = S / N;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H.push(this.height(i * st - S / 2, j * st - S / 2));
    const P = (i, j) => [i * st - S / 2, H[j * (N + 1) + i], j * st - S / 2], K = [], hAt = (i, j) => H[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const sl = Math.hypot(hAt(i + 1, j) - hAt(i - 1, j), hAt(i, j + 1) - hAt(i, j - 1)) / (2 * st), n = noise2(i * 0.23 + 7, j * 0.23); K.push(mixHex(mixHex(m.ground[1], m.ground[2], n), shade(m.ground[1], -0.45), smooth(0.35, 0.95, sl))); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), q = j * (N + 1) + i, A = K[q], B = K[q + 1], C = K[q + N + 2], D = K[q + N + 1];
      g.triC(a, d, b, A, D, B); g.triC(b, d, c, B, D, C);
    }    const t = g.mesh(MAT, 3); t.castShadow = false; this.scene.add(t);
    const sk = new THREE.Mesh(new THREE.CircleGeometry(900, 20), new THREE.MeshStandardMaterial({ color: m.ground[1], roughness: 1 })); sk.rotation.x = -Math.PI / 2; sk.position.y = -3; this.scene.add(sk);
  }
  _road() {
    const T = this.track, m = this.map, w = T.hw;
    const cols = [[-w - 14, -4], [-w - 9, -0.04], [-w - 5, 0.05], [-w - 1.5, 0.06]]; for (let k = -4; k <= 4; k++) cols.push([k / 4 * w, -0.05 * Math.cos(k / 4 * Math.PI)]); cols.push([w + 1.5, 0.06], [w + 5, 0.05], [w + 9, -0.04], [w + 14, -4]);
    const g = T.ribbon(cols, (j, i, p) => { const n = noise2(p[0] * 0.21, p[2] * 0.21), n2 = noise2(p[0] * 0.05 + 40, p[2] * 0.05), l = Math.abs(cols[j][0]), gr = mixHex(m.ground[1], m.ground[2], n); if (l > w + 1) return gr; const rd = mixHex(m.road[1], m.road[2], n * 0.7 + n2 * 0.4), rut = Math.exp(-((l - w * 0.42) ** 2) * 0.5) * 0.2; return mixHex(shade(rd, -rut - n2 * 0.12), gr, smooth(w - 2.2, w + 1, l + (n - 0.5) * 3) * 0.85); }, 0, T.n, true);
    const r = g.mesh(MAT, 1.2); r.castShadow = false; this.scene.add(r);
    for (let v = 0; v < 3; v++) { const k = new GB(); k.rock(0.55, (x, y) => shade(m.ground[1], y > 0.1 ? 0.1 : -0.28), 0, 0, 0, [1.3, 0.7, 1.1], v + 3, 1); const L = []; for (let i = v; i < T.n; i += this.high ? 3 : 6) for (const s of [-1, 1]) { const p = T.at(i * T.ds + hash2(i, s) * 1.5, s * (w + 0.3 + hash2(s, i) * 1.1)); L.push({ x: p.x, y: p.y, z: p.z, ry: hash2(i, 4) * 6, s: 0.22 + hash2(i, s + 9) ** 2 * 0.65 }); } this.inst(k.geo(0.9), L); }
    // kępy trawy
    const bl = new GB(), gc = m.night ? ['#39465a', '#4d5a74'] : ['#8d8340', '#b7a55a']; for (let k = 0; k < 9; k++) { const a = k * 2.4, R = 0.1 + hash2(k, 1) * 0.28, h = 0.45 + hash2(k, 2) * 0.55, x = Math.cos(a) * R, z = Math.sin(a) * R, u = [Math.cos(a + 1.5) * 0.045, Math.sin(a + 1.5) * 0.045], tip = [x + Math.cos(a) * h * 0.45, h, z + Math.sin(a) * h * 0.45], d = shade(gc[0], -0.5); bl.triC([x - u[0], 0, z - u[1]], [x + u[0], 0, z + u[1]], tip, d, d, gc[1]); bl.triC([x + u[0], 0, z + u[1]], [x - u[0], 0, z - u[1]], tip, d, d, gc[1]); }
    this.inst(bl.geo(), this.scatter(this.high ? 2600 : 500, 0.4, 42, 0.7, 1.9).map(p => ({ ...p, y: p.y + 0.3 })), MAT, false);
    const f = new GB(), wood = m.night ? '#4a4458' : '#8a5a33';
    f.box(0.26, 1.5, 0.26, wood, 0, 0.6, 0); f.box(0.12, 0.2, 5.9, shade(wood, 0.12), 0, 1.05, 2.9, 0.02); f.box(0.12, 0.2, 5.9, shade(wood, 0.05), 0, 0.55, 2.9, -0.02);
    const L = []; for (let s = 0; s < T.len - 3; s += 5.8) for (const d of [-1, 1]) { const a = T.at(s, d * (w + 8.2)), b = T.at(s + 5.8, d * (w + 8.2)); L.push({ x: a.x, y: a.y, z: a.z, ry: Math.atan2(b.x - a.x, b.z - a.z), sz: Math.hypot(b.x - a.x, b.z - a.z) / 5.8 }); }
    this.inst(f.geo(), L);

    // linia startu i brama
    const c = new GB(), n = 12;
    for (let r2 = 0; r2 < 2; r2++) for (let k = 0; k < n; k++) { const p = T.at(r2 * 1.1, (k - n / 2 + 0.5) * (w * 2 / n)); c.box(w * 2 / n, 0.05, 1.1, (k + r2) % 2 ? '#1f1a18' : '#f6efe0', p.x, p.y + 0.05, p.z, 0, p.h); }
    this.scene.add(c.mesh());
    const p = T.at(0), gate = new THREE.Group(); gate.position.set(p.x, p.y, p.z); gate.rotation.y = p.h;
    const b = new GB(); for (const s of [-1, 1]) { b.cyl(0.4, 0.5, 9, 7, '#7a4b28', s * (w + 1.6), 4.5, 0); b.cyl(0.55, 0.55, 0.5, 7, '#5a3519', s * (w + 1.6), 8.8, 0); for (let k = 0; k < 3; k++) b.cyl(0.75, 0.75, 1.3, 8, '#e2bd55', s * (w + 3.4 + (k % 2) * 1.5), 0.75 + (k > 1 ? 1.4 : 0), 0.3, 0, 0, Math.PI / 2); }
    b.box(w * 2 + 5, 0.5, 0.5, '#8a5a33', 0, 8.2, 0); gate.add(b.mesh());
    const sg = signMesh('DZIKIE KOPYTA', 13, 2.2, { bg: '#a8322a' }); sg.position.set(0, 6.8, -0.35); sg.rotation.y = Math.PI; gate.add(sg);
    this.scene.add(gate);
  }

  inst(geo, list, mat = MAT, shadow = true) {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, 0, 'YXZ'); const s = p.s || 1; o.scale.set(s, s * (p.sy || 1), s * (p.sz || 1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = shadow; m.receiveShadow = shadow; this.scene.add(m); return m;
  }
  /** Losowe miejsca poza torem w odległości min..max od jego brzegu. */
  scatter(n, min, max, smin = 0.8, smax = 1.3) {
    const out = [], T = this.track, r = this.r; if (!this.high) n = Math.round(n * 0.55);
    for (let k = 0; k < n * 6 && out.length < n; k++) {
      const p = T.at(r() * T.len, (r() < 0.5 ? -1 : 1) * (T.hw + min + r() * (max - min)));
      if (T.dist(p.x, p.z)[0] < T.hw + min - 1) continue;
      out.push({ x: p.x, y: this.height(p.x, p.z) - 0.35, z: p.z, ry: r() * TAU, s: lerp(smin, smax, r()) });
    }
    return out;
  }

  _pickups() {
    const T = this.track, r = this.r;
    this.crates = []; this.coins = []; this.pads = []; this.rings = []; this.rails = []; this.fx = []; T.ramps = [];
    const g = new GB(); g.box(1.5, 1.5, 1.5, '#b9792f', 0, 0, 0); for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) { g.box(0.22, 1.62, 0.22, '#6e4218', a, 0, b); g.box(1.62, 0.22, 0.22, '#6e4218', 0, a, b); g.box(0.22, 0.22, 1.62, '#6e4218', a, b, 0); }
    const cg = g.geo(), q = new THREE.PlaneGeometry(1.1, 1.1);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '56px "Alfa Slab One", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff2c2'; x.fillText('?', 32, 36);
    const qt = new THREE.CanvasTexture(c); qt.colorSpace = THREE.SRGBColorSpace; const qm = new THREE.MeshBasicMaterial({ map: qt, transparent: true });
    for (const f of [0.1, 0.33, 0.56, 0.8]) for (const k of [-0.66, -0.22, 0.22, 0.66]) {
      const s = f * T.len, p = T.at(s, k * T.hw), o = new THREE.Group(); o.add(new THREE.Mesh(cg, MAT)); o.children[0].castShadow = true;
      for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(q, qm); m.rotation.y = j * Math.PI / 2; m.position.set(Math.sin(j * Math.PI / 2) * 0.77, 0, Math.cos(j * Math.PI / 2) * 0.77); o.add(m); }
      o.position.set(p.x, p.y + 1.3, p.z); this.scene.add(o); this.crates.push({ s, lat: k * T.hw, x: p.x, y: p.y, z: p.z, o, off: 0 });
    }
    const coin = new GB(); coin.cyl(0.5, 0.5, 0.14, 10, '#ffc938', 0, 0, 0, Math.PI / 2); coin.cyl(0.32, 0.32, 0.18, 8, '#e09f16', 0, 0, 0, Math.PI / 2); const kg = coin.geo();
    for (const f of [0.05, 0.2, 0.28, 0.44, 0.5, 0.66, 0.73, 0.9]) { const lat = (r() - 0.5) * T.hw, dl = (r() - 0.5) * 1.4; for (let k = 0; k < 5; k++) { const p = T.at(f * T.len + k * 3.4, lat + dl * k), o = new THREE.Mesh(kg, MAT); o.position.set(p.x, p.y + 0.95, p.z); this.scene.add(o); this.coins.push({ x: p.x, y: p.y, z: p.z, o, off: 0 }); } }
    const pg = new GB(); pg.box(4.4, 0.06, 4.6, '#6b2f16', 0, 0.05, 0); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) pg.box(1.9, 0.06, 0.6, k % 2 ? '#ffd23f' : '#ff8a1f', s * 0.72, 0.1, -1.3 + k * 1.4, 0, s * 0.7);
    const pgeo = pg.geo();
    for (const f of [0.15, 0.39, 0.62, 0.86]) { const lat = (r() - 0.5) * T.hw, s = f * T.len, p = T.at(s, lat), o = new THREE.Mesh(pgeo, GLOW); o.position.set(p.x, p.y + 0.02, p.z); o.rotation.y = p.h; this.scene.add(o); this.pads.push({ s, lat, x: p.x, y: p.y, z: p.z }); }
    const rail = new GB(), wd = this.map.night ? '#5a5068' : '#7d5230'; for (const [f, k] of [[0.42, -0.5], [0.84, 0.5], [0.6, 0.62]]) { const s0 = f * T.len, len = 38, lat = k * T.hw; this.rails.push({ s: s0, len, lat }); for (let d = 0; d < len; d += 1.9) { const a = T.at(s0 + d, lat), b = T.at(s0 + d + 1.9, lat), ry = Math.atan2(b.x - a.x, b.z - a.z), L = Math.hypot(b.x - a.x, b.z - a.z); rail.box(0.16, 0.12, L + 0.06, '#aab2b8', (a.x + b.x) / 2, (a.y + b.y) / 2 + 1.12, (a.z + b.z) / 2, -Math.atan2(b.y - a.y, L), ry, 0); if (d % 3.8 < 0.1) rail.box(0.2, 1.1, 0.2, wd, a.x, a.y + 0.55, a.z, 0, ry); } } this.scene.add(rail.mesh(METAL));
    const hoop = new THREE.TorusGeometry(2.3, 0.14, 8, 28), hm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.35) }); this.hoop = (s, lat, y) => { const p = T.at(s, lat), o = new THREE.Mesh(hoop, hm); o.position.set(p.x, p.y + y, p.z); o.rotation.y = p.h; this.scene.add(o); this.rings.push({ x: p.x, y: p.y + y, z: p.z }); };
    for (const f of [0.24, 0.47, 0.7]) {
      const s = f * T.len, R = { s, len: 7, lat: (r() - 0.5) * 5, w: 3.6, h: 1.9 }; T.ramps.push(R); this.hoop(s + 20, R.lat, 5.1); this.hoop(s + 38, R.lat, 4.2);
      const p = T.at(s, R.lat), g2 = new GB(), a = Math.atan2(R.h, R.len);
      for (let k = 0; k < 7; k++) g2.box(R.w * 2, 0.22, 0.95, k % 2 ? '#a5682f' : '#bb7a3b', 0, R.h * (k + 0.5) / 7 - 0.1, k + 0.5, -a);
      for (const sd of [-1, 1]) { g2.box(0.3, R.h, 0.3, '#5f3a1a', sd * (R.w - 0.3), R.h / 2 - 0.2, R.len - 0.4); g2.box(0.25, 0.35, 7.2, '#e2533a', sd * R.w, R.h / 2, 3.5, -a); }
      const o = g2.mesh(); o.position.set(p.x, p.y, p.z); o.rotation.y = T.at(s + 3.5).h; this.scene.add(o);
    }
  }

  _common() {
    const night = this.map.night, r = this.r;
    // kaktusy, kamienie, krzaki
    if (!night) {
      const c = new GB(), gr = '#4f8a48', g2 = '#5d9c52'; c.cyl(0.42, 0.5, 4.2, 14, (x, y) => (y > 0.4 ? g2 : gr), 0, 2, 0); c.ico(0.42, g2, 0, 4.1, 0);
      for (const [s, y, h] of [[1, 1.7, 1.5], [-1, 2.3, 1.1]]) { c.cyl(0.24, 0.24, 1, 6, gr, s * 0.8, y, 0, 0, 0, Math.PI / 2); c.cyl(0.24, 0.26, h, 6, g2, s * 1.25, y + h / 2 - 0.1, 0); c.ico(0.24, g2, s * 1.25, y + h - 0.1, 0); }
      this.inst(c.geo(1.1), this.scatter(130, 10, 75, 0.7, 1.5));
      const b = new GB(); for (let i = 0; i < 5; i++) b.cone(0.3, 1.1, 4, i % 2 ? '#a89a4a' : '#8f8a3e', Math.cos(i * 1.3) * 0.35, 0.4, Math.sin(i * 1.3) * 0.35, Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5);
      this.inst(b.geo(), this.scatter(150, 9.2, 45, 0.7, 1.4), MAT, false);
    }
    const k = new GB(), rc = this.map.ground[1]; k.rock(1.35, (x, y) => shade(rc, y > 0.5 ? 0.1 : -0.25), 0, 0.5, 0, [1.2, 0.85, 1], 2); k.rock(0.75, shade(rc, -0.1), 1.3, 0.25, 0.4, [1, 0.8, 1], 5);
    this.inst(k.geo(0.8), this.scatter(110, 10, 80, 0.6, 2.4));
    // toczące się krzaki i sępy (albo nietoperze)
    const tw = new GB(); for (let i = 0; i < 5; i++) tw.add(new THREE.TorusGeometry(0.7, 0.07, 3, 7), night ? '#5a5470' : '#a07a42', M(0, 0, 0, i * 0.7, i * 1.1, 0)); const tg = tw.geo();
    for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(tg, MAT), s0 = r() * this.track.len, v = 3 + r() * 3, ph = r() * 9; this.scene.add(o); this.anim.push(t => { const q = this.track.at(s0, Math.sin(t * v * 0.05 + ph) * (this.track.hw + 6)); o.position.set(q.x, q.y + 0.7 + Math.abs(Math.sin(t * 2.4 + ph)) * 0.7, q.z); o.rotation.set(t * 2, 0, t * 3); }); }
    for (let i = 0; i < 6; i++) { const o = new THREE.Group(), w = []; for (const s of [-1, 1]) { const q = new GB(); q.box(2.2, 0.08, 0.8, '#1d1717', s * 1.1, 0, 0); const m = q.mesh(); m.castShadow = false; o.add(m); w.push([m, s]); } const q = new GB(); q.box(0.5, 0.35, 1.6, '#241c1c', 0, 0, 0); q.box(0.2, 0.2, 0.4, '#c9584a', 0, 0.05, 0.9); o.add(q.mesh()); this.scene.add(o); const cx = (r() - 0.5) * 260, cz = (r() - 0.5) * 260, R = 20 + r() * 25, y = 34 + r() * 18, ph = r() * 6; this.anim.push(t => { const a = t * 0.25 + ph; o.position.set(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R); o.rotation.set(0, -a, 0.3, 'YXZ'); for (const [m, s] of w) m.rotation.z = Math.sin(t * 3 + ph) * 0.35 * s; }); }
  }

  /** Skalny ostaniec z warstwami i pęknięciami. */
  butte(g, x, y, z, R, H, cols, seed) {
    const seg = this.high ? 30 : 16, rows = this.high ? 18 : 10, V = [], C = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const v = j / rows, a = (i % seg) / seg * TAU, cx = Math.cos(a), cz = Math.sin(a), ledge = Math.floor(v * 4.2) / 4.2, n = noise2(cx * 1.6 + seed, cz * 1.6 + 9) * 0.55 + noise2(cx * 5 + seed, cz * 5 + v * 1.2) * 0.3 + noise2(cx * 13 + seed, cz * 13 + v * 5) * 0.12, r = R * (1.12 - ledge * 0.3 - v * 0.08) * (0.62 + n * 0.75) * (j === rows ? 0.86 : 1); V.push([x + cx * r, y + v * H + noise2(cx * 3 + seed, cz * 3) * (j === rows ? H * 0.12 : 1.5), z + cz * r]); const s = v * 9 + noise2(cx * 2, cz * 2 + seed) * 1.4; C.push(shade(mixHex(cols[Math.floor(s) % cols.length], cols[(Math.floor(s) + 1) % cols.length], s % 1), (n - 0.62) * 0.55)); }
    const w = seg + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * w + i, b = a + 1, c = b + w, d = a + w; g.triC(V[a], V[d], V[b], C[a], C[d], C[b]); g.triC(V[b], V[d], V[c], C[b], C[d], C[c]); }
    const top = [x, y + H * 1.04, z], tc = shade(cols[2 % cols.length], 0.12); for (let i = 0; i < seg; i++) { const a = rows * w + i; g.triC(V[a], top, V[a + 1], C[a], tc, C[a + 1]); }
  }
  mesas(n, cols, rmin = 14, rmax = 34) {
    const g = new GB(), T = this.track, r = this.r; let c = 0;
    for (let k = 0; k < 400 && c < n; k++) {
      const x = (r() - 0.5) * 600, z = (r() - 0.5) * 600, R = lerp(rmin, rmax, r()); if (T.dist(x, z)[0] < T.hw + 14 + R * 1.45) continue; c++;
      this.butte(g, x, this.height(x, z) - 6, z, R * 1.2, 22 + r() * 44, cols, k + 1);
    }
    this.scene.add(g.mesh(MAT, 0.75));
  }
  _kanion() {
    this.mesas(34, ['#a8492c', '#c4623a', '#d98350', '#b9552f']);
    // skalne łuki nad drogą
    for (const f of [0.31, 0.77]) { const T = this.track, p = T.at(f * T.len), g = new GB(), R = T.hw + 13; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI, s = 6.5 - Math.sin(a) * 2; g.rock(s * 1.25, (x, y) => ['#a8492c', '#c4623a', '#b8573a'][Math.floor(Math.abs(y + hash2(i, 2)) / 2.6) % 3], Math.cos(a) * R, Math.sin(a) * 21, (hash2(i, 5) - 0.5) * 2, [0.85, 0.95, 1.1], i + 1, 3); } const m = g.mesh(MAT, 0.8); m.position.set(p.x, p.y - 1, p.z); m.rotation.y = p.h; this.scene.add(m); }
    this.camp(0.45); this.camp(0.9);
  }
  /** Obóz: wóz, namiot, ognisko. */
  camp(f) {
    const T = this.track, s = f * T.len, side = hash2(f * 100, 3) > 0.5 ? 1 : -1, p = T.at(s, side * (T.hw + 16)), g = new GB();
    g.base = M(p.x, this.height(p.x, p.z), p.z, 0, p.h);
    g.box(2.4, 0.5, 4.6, '#8a5a33', 0, 1.3, 0); g.add(new THREE.CylinderGeometry(1.4, 1.4, 4.2, 9, 1, false, 0, Math.PI), '#efe6d2', M(0, 1.7, 0, Math.PI / 2, Math.PI / 2, 0)); for (const a of [-1.3, 1.3]) for (const b of [-1.6, 1.6]) g.add(new THREE.TorusGeometry(0.8, 0.13, 4, 9), '#5a3519', M(a, 0.8, b, 0, Math.PI / 2));
    g.cone(2.4, 3.2, 5, '#d8c49a', 6, 1.4, 4); g.cone(0.4, 1.3, 5, '#ff8a1f', 3.4, 0.6, -3); for (let i = 0; i < 4; i++) g.cyl(0.13, 0.13, 1.5, 5, '#5a3519', 3.4, 0.2, -3, 1.4, i * 0.8, 0);
    this.scene.add(g.mesh());
  }

  house(g, s, lat, w, h, d, col, sign, signs) {
    const T = this.track, p = T.at(s, lat), ry = p.h + (lat > 0 ? -Math.PI / 2 : Math.PI / 2), y = p.y - 0.3, trim = shade(col, 0.35), dk = shade(col, -0.45);
    g.base = M(p.x, y, p.z, 0, ry);
    g.box(w, h, d, (x, yy) => shade(col, (Math.floor(yy * 1.6) % 2) * 0.05), 0, h / 2, -d / 2); g.box(w + 0.5, h + 2.4, 0.35, col, 0, h / 2 + 1.2, 0); g.box(w + 0.9, 0.35, 0.7, trim, 0, h + 2.5, 0.1);
    g.box(w + 0.4, 0.3, 2.6, '#8f6a42', 0, 0.35, 1.4); g.box(w + 0.6, 0.18, 2.9, dk, 0, 3.7, 1.4, 0.12); for (const a of [-1, -0.33, 0.33, 1]) g.box(0.2, 3.4, 0.2, trim, a * (w / 2 - 0.2), 2, 2.5);
    g.box(1.5, 2.5, 0.15, '#3a2213', 0, 1.7, 0.2); g.box(0.08, 2.4, 0.18, trim, 0, 1.7, 0.22);
    for (const a of [-1, 1]) { g.box(1.5, 1.4, 0.15, '#ffd98a', a * w * 0.31, 2.1, 0.18); g.box(0.1, 1.4, 0.2, dk, a * w * 0.31, 2.1, 0.2); if (h > 6) { g.box(1.3, 1.5, 0.15, '#ffd98a', a * w * 0.28, 5.6, 0.18); g.box(0.1, 1.5, 0.2, dk, a * w * 0.28, 5.6, 0.2); } }
    if (sign) { const m = signMesh(sign, w * 0.8, 1.5, { bg: dk }); m.position.set(0, h + 1.1, 0.25); const o = new THREE.Group(); o.position.set(p.x, y, p.z); o.rotation.y = ry; o.add(m); signs.push(o); }
  }
  _miasto() {
    this.mesas(16, ['#7d4a4a', '#9a5a4c', '#b56d52', '#8a4f4a'], 12, 26);
    const T = this.track, g = new GB(), signs = [], r = this.r;
    const names = ['SALOON', 'BANK', 'SZERYF', 'HOTEL', 'TRUMNY', 'STAJNIA', 'POCZTA', 'FRYZJER', 'PIWO', 'KOWAL', 'APTEKA', 'KASYNO', 'LOMBARD', 'KUŹNIA'], cols = ['#a5563c', '#7d8a6a', '#b98a4e', '#6f7f93', '#94664a', '#a8493f', '#8a7a5a']; let n = 0;
    for (let s = -118; s < 142; s += 15.5) for (const sd of [-1, 1]) { if (Math.abs(s) < 9) continue; this.house(g, s, sd * (T.hw + 11.6), 11 + r() * 2.4, r() > 0.45 ? 7.2 : 4.8, 9, cols[n % 7], names[n % names.length], signs); n++; }
    g.base = null; this.scene.add(g.mesh(), ...signs);
    this.tower(0.3); this.tower(0.68); this.camp(0.52);
    // beczki i skrzynie przed domami
    const b = new GB(); b.cyl(0.5, 0.5, 1.2, 8, '#94602f', 0, 0.6, 0); b.cyl(0.54, 0.54, 0.12, 8, '#4a4a4a', 0, 0.35, 0); b.cyl(0.54, 0.54, 0.12, 8, '#4a4a4a', 0, 0.9, 0);
    const L = []; for (let s = -115; s < 140; s += 7) { const p = T.at(s, (r() < 0.5 ? -1 : 1) * (T.hw + 8.9)); L.push({ ...p, s: 0.9 + r() * 0.3 }); } this.inst(b.geo(), L.map(p => ({ x: p.x, y: p.y, z: p.z, s: p.s })));
  }
  tower(f) {
    const T = this.track, p = T.at(f * T.len, T.hw + 17), g = new GB(); g.base = M(p.x, this.height(p.x, p.z) - 0.4, p.z);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.4, 9, 0.4, '#6e4526', a * 2, 4.5, b * 2); g.box(5, 0.3, 5, '#8a5a33', 0, 9, 0); g.cyl(2.5, 2.5, 4, 10, (x, y) => (Math.abs(y - 10.2) < 0.4 || Math.abs(y - 12.6) < 0.4 ? '#55585c' : '#a06a3a'), 0, 11.2, 0); g.cone(3, 1.8, 10, '#7a3a2a', 0, 14, 0);
    this.scene.add(g.mesh());
  }
  _cmentarz() {
    this.mesas(20, ['#39415e', '#454e70', '#323a55', '#4d5880'], 12, 28);
    const st = new GB(); st.box(1.2, 1.5, 0.35, '#8f97ad', 0, 0.75, 0); st.cyl(0.6, 0.6, 0.35, 9, '#9aa2b8', 0, 1.5, 0, Math.PI / 2); st.box(1.6, 0.25, 1.1, '#737b92', 0, 0.12, 0.2); st.box(0.6, 0.08, 0.05, '#4b5267', 0, 1.35, 0.19); st.box(0.08, 0.6, 0.05, '#4b5267', 0, 1.3, 0.19);
    const cr = new GB(); cr.box(0.28, 2.3, 0.28, '#6f6480', 0, 1.1, 0); cr.box(1.4, 0.28, 0.28, '#6f6480', 0, 1.6, 0);
    this.inst(st.geo(), this.scatter(150, 9.5, 40, 0.8, 1.5).map(p => ({ ...p, y: p.y + 0.2, rx: (this.r() - 0.5) * 0.3 }))); this.inst(cr.geo(), this.scatter(80, 9.5, 45, 0.8, 1.4).map(p => ({ ...p, rx: (this.r() - 0.5) * 0.4 })));
    const t = new GB(), tc = '#2c2636'; t.cyl(0.25, 0.5, 4, 6, tc, 0, 2, 0); for (let i = 0; i < 6; i++) { const a = i * 1.1; t.add(new THREE.CylinderGeometry(0.05, 0.18, 2.8, 5), tc, M(0, 2.6 + i * 0.3, 0, 0, a, 0).multiply(M(0.85, 0.9, 0, 0, 0, -0.8))); }
    this.inst(t.geo(), this.scatter(90, 11, 70, 0.9, 2.1));
    // latarnie i dynie przy drodze
    const T = this.track, l = new GB(), gl = new GB(), pk = new GB(); l.box(0.2, 4, 0.2, '#2a2433', 0, 2, 0); l.box(0.2, 0.2, 1.1, '#2a2433', 0, 3.9, 0.45); l.cone(0.4, 0.3, 4, '#2a2433', 0, 3.75, 0.9); gl.box(0.4, 0.5, 0.4, '#ffc65c', 0, 3.4, 0.9);
    pk.ico(0.6, '#ff8a1f', 0, 0.45, 0, [1, 0.8, 1], 1); pk.cyl(0.07, 0.1, 0.3, 5, '#5b7a35', 0, 1, 0); const A = [], B = [];
    for (let s = 6, i = 0; s < T.len; s += 24, i++) { const d = i % 2 ? 1 : -1, p = T.at(s, d * (T.hw + 7.6)); A.push({ x: p.x, y: p.y, z: p.z, ry: p.h - d * Math.PI / 2 }); const q = T.at(s + 9, -d * (T.hw + 7.4)); B.push({ x: q.x, y: q.y, z: q.z, ry: i, s: 0.8 + hash2(i, 1) * 0.7 }); }
    this.inst(l.geo(), A); this.inst(gl.geo(), A, GLOW, false); this.inst(pk.geo(), B, GLOW, false);
    // plamy światła pod latarniami
    const sp = new THREE.PlaneGeometry(12, 12); sp.rotateX(-Math.PI / 2); this.inst(sp, A.map(p => ({ x: p.x + Math.sin(p.ry) * 2, y: p.y + 0.09, z: p.z + Math.cos(p.ry) * 2 })), softMat({ color: '#ff9a3a', opacity: 0.55, blending: THREE.AdditiveBlending }), false);
    // kopalnia: drewniane bramy nad drogą
    const mg = new GB(); for (let k = 0; k < 7; k++) { const p = T.at(0.52 * T.len + k * 7); mg.base = M(p.x, p.y, p.z, 0, p.h); const w = T.hw + 2; mg.box(0.7, 8, 0.7, '#5a4358', -w, 4, 0); mg.box(0.7, 8, 0.7, '#5a4358', w, 4, 0); mg.box(w * 2 + 2, 0.8, 0.8, '#6b5068', 0, 8, 0); mg.box(0.5, 3, 0.5, '#6b5068', -w + 1, 7, 0, 0, 0, -0.8); mg.box(0.5, 3, 0.5, '#6b5068', w - 1, 7, 0, 0, 0, 0.8); } this.scene.add(mg.mesh());
  }

  /** Piekielny skrót: osobny tor pod mapą. Wjeżdża się tam przez wyrwę (zdarzenie 'rift'). */
  _hell() {
    const T = this.hell = new Track([[0, -8, 0], [0, 20, 0], [9, 55, 0], [-8, 95, 0], [6, 130, 0], [0, 165, 0]], { closed: false, hw: 5.5, y0: -300 });
    const G = this.hellGroup = new THREE.Group(), g = T.ribbon([[-6.5, -4], [-5.5, 0], [-2, 0.05], [2, 0.05], [5.5, 0], [6.5, -4]], (j, i) => ['#3b1512', '#4a1c16', '#2c0f0e'][Math.floor(hash2(i, j) * 3)]);
    const r = rng(666);
    for (let i = 0; i < 70; i++) { const s = r() * T.len, d = (r() < 0.5 ? -1 : 1) * (11 + r() * 45), p = T.at(s, d); g.cone(1.5 + r() * 3, 8 + r() * 26, 5, r() < 0.5 ? '#2a0d0c' : '#3d1411', p.x, -300, p.z, 0, r(), 0); }
    for (let i = 0; i < 40; i++) { const p = T.at(r() * T.len, (r() - 0.5) * 60); g.cone(1 + r() * 3, 8 + r() * 14, 5, '#1f0908', p.x, -262, p.z, Math.PI, 0, 0); }
    const m = g.mesh(MAT, 0.8); m.castShadow = false; G.add(m);
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(260, 330, 26, 33), new THREE.MeshBasicMaterial({ color: '#ff5a12' })); lava.rotation.x = -Math.PI / 2; lava.position.set(0, -302.4, 80); G.add(lava);
    const lg = new GB(); for (let i = 0; i < 160; i++) { const x = (r() - 0.5) * 160, z = r() * 200 - 20; lg.cyl(1 + r() * 4, 1 + r() * 4, 0.1, 6, r() < 0.5 ? '#ffb01f' : '#c92a08', x, -302.3, z); } G.add(new THREE.Mesh(lg.geo(), GLOW));
    // ogniste kule krążące w poprzek
    const fb = new GB(); fb.ico(1.15, (x, y) => (y > 0.2 ? '#ffe14d' : '#ff6a12'), 0, 0, 0, 1, 1); const fg = fb.geo();
    this.fire = [38, 58, 76, 95, 112, 130].map((s, i) => { const o = new THREE.Mesh(fg, GLOW); G.add(o); return { s, v: 1.5 + (i % 3) * 0.35, ph: i * 1.9, o, lat: 0 }; });
    const eg = new GB(); eg.add(new THREE.TorusGeometry(4.6, 0.6, 5, 12), '#7dffb2', M(0, 3.4, 0)); this.hellExit = new THREE.Mesh(eg.geo(), GLOW); const e = T.at(T.len - 6); this.hellExit.position.set(e.x, e.y, e.z); this.hellExit.rotation.y = e.h; G.add(this.hellExit);
    G.visible = false; this.scene.add(G);
  }

  explode(x, y, z, size = 1) {
    this.parts.burst(x, y + 0.5, z, Math.round(26 * size), 13 * size, 0.9, 0.7 * size, ['#ffcf2e', '#ff7a12', '#e02a0a', '#4a3a33'], 10);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.8), transparent: true, opacity: 0.8 })); m.position.set(x, y + 0.5, z); this.scene.add(m); this.flashes.push({ m, t: 0, s: 5.5 * size });
  }

  update(t, dt, cam, inHell) {
    for (const f of this.anim) f(t);
    for (const c of this.crates) { if (c.off > 0) c.off -= dt; c.o.visible = c.off <= 0; c.o.rotation.y = t * 1.4 + c.s; c.o.position.y = c.y + 1.35 + Math.sin(t * 2.4 + c.lat) * 0.18; }
    for (const c of this.coins) { if (c.off > 0) c.off -= dt; c.o.visible = c.off <= 0; c.o.rotation.y = t * 3; }
    for (const f of this.fire) { f.lat = Math.sin(t * f.v + f.ph) * 4.8; if (inHell) { const p = this.hell.at(f.s, f.lat); f.o.position.set(p.x, p.y + 0.6, p.z); f.o.rotation.set(t * 4, t * 3, 0); } }
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.t += dt * 3.2; f.m.scale.setScalar(f.s * Math.sqrt(f.t)); f.m.material.opacity = 0.8 * (1 - f.t); if (f.t >= 1) { disposeTree(f.m); this.flashes.splice(i, 1); } }
    this.fx = this.fx.filter(f => f(dt)); this.parts.update(dt);
    this.hellGroup.visible = inHell; this.sky.visible = !inHell; this.sky.position.copy(cam.position); this.hellExit.rotation.z = t; this.sky.material.uniforms.t.value = t; this.sky.material.uniforms.blood.value = this.blood;
    const F = inHell ? this.fogHell : this.fogMain; const B = inHell ? 0 : this.blood; this.scene.fog.color.copy(F.color).lerp(this.fogBlood.color, B); this.scene.fog.near = lerp(F.near, this.fogBlood.near, B); this.scene.fog.far = lerp(F.far, this.fogBlood.far, B) * (inHell ? 1 : 1 - (this.dust || 0) * 0.78); this.scene.fog.near *= 1 - (this.dust || 0) * 0.9; this.scene.background.copy(this.scene.fog.color); this.sun.color.set(this.map.sun[0]).lerp(_col.set('#ff3a24'), B * 0.8); this.sun.intensity = this.map.sun[1] * (1 - B * 0.35); const tn = this.map.look.tint; this.look.tint.set(tn[0] * (1 + B * 0.2), tn[1] * (1 - B * 0.12), tn[2] * (1 - B * 0.3)); this.look.rays = this.map.look.rays * (1 - B * 0.6);
  }
  sunAt(p) { this.sun.position.copy(p).addScaledVector(this.sunDir, 110); this.sun.target.position.copy(p); }
  dispose() { this.env?.dispose(); for (const c of [...this.scene.children]) disposeTree(c); this.sun.shadow.map?.dispose(); }
}
