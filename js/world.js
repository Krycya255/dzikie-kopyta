// Świat 3D: teren, morze, budynki, dekoracje, przeszkody i rzeczy do zbierania.
// Nowa lokacja = wpis w LOCS (land.js) + funkcja _id() tutaj, która stawia budynki.
'use strict';

class World {
  constructor(timeId, quality = 'high') {
    const m = this.map = TIMES.find(k => k.id === timeId) || TIMES[0]; Land.build();
    this.scene = new THREE.Scene(); this.r = rng(77); this.high = quality !== 'low'; this.anim = [];
    this.look = mkLook({ ...m.look, tint: new THREE.Vector3(...m.look.tint), sun: new THREE.Vector3(...m.sun[2]).normalize() }); this.blood = 0; this.dust = 0;
    this.fogBlood = { color: new THREE.Color('#3a0d0c'), near: 40, far: 380 };
    this.fogMain = { color: new THREE.Color(m.fog[0]), near: m.fog[1], far: m.fog[2] };
    this.fogHell = { color: new THREE.Color('#5a0f08'), near: 15, far: 130 };
    this.scene.fog = new THREE.Fog(this.fogMain.color.clone(), m.fog[1], m.fog[2]); this.scene.background = this.fogMain.color.clone();
    this.sun = new THREE.DirectionalLight(m.sun[0], m.sun[1]); this.sunDir = new THREE.Vector3(...m.sun[2]).normalize();
    if (this.high) {
      this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
      Object.assign(this.sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });
    }
    this.hemi = new THREE.HemisphereLight(m.hemi[0], m.hemi[1], m.hemi[2]); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.parts = new Particles(this.high ? 1100 : 500); this.scene.add(this.parts.mesh);
    this.hash = new Map(); this.solids = []; this.slabs = []; this.shops = []; this.boards = []; this.signs = []; this.lamps = [];
    this.crates = []; this.coins = []; this.pads = []; this.rings = []; this.rails = []; this.fx = []; this.flashes = [];
    this.road = m.night ? ['#75706e', '#67625f', '#868079'] : ['#dcb078', '#c99a62', '#e6c08a'];
    this._sky(); this._terrain(); this._sea();
    for (const l of LOCS) { this.loc = l; this.g = new GB(); this['_' + l.id](l); this.g.base = null; this.scene.add(this.g.mesh(MAT, 0.7)); this._board(l); }
    this.scene.add(...this.signs); this._mesas(); this._pickups(); this._nature(); this._hell();
  }

  // ----- teren ---------------------------------------------------------------
  _sky() {
    const m = this.map; this.sky = skyMesh(m.sky[0], m.sky[1], m.fog[0], this.sunDir, { night: m.night, sun: m.sun[0], clouds: m.night ? 0.5 : 0.58 });
    this.env = skyEnvironment(this.sky, '#a9764a'); this.scene.environment = this.env.texture; this.scene.add(this.sky);
  }
  groundColor(x, z, h, slope) {
    const n = noise2(x * 0.05 + 7, z * 0.05), n2 = noise2(x * 0.21, z * 0.21), nt = this.map.night; let c = mixHex('#c08350', '#b06c40', n);
    for (const l of LOCS) { const d = Math.hypot(x - l.x, z - l.z), k = 1 - smooth(l.r, l.r + 95, d); if (k > 0) c = mixHex(c, mixHex(l.ground[0], l.ground[1], n2), k); }
    c = mixHex(c, '#d8c294', smooth(1.4, -0.4, h)); c = mixHex(c, '#6a4433', smooth(0.34, 0.8, slope));
    const rd = Land.road(x, z) + (n2 - 0.5) * 3; if (rd < 8.5) c = mixHex(mixHex(this.road[1], this.road[2], n2), c, smooth(4.5, 8, rd));
    return nt ? mixHex(shade(c, -0.42), '#48506a', 0.42) : c;
  }
  _terrain() {
    const n = Land.N + 1, st = Land.st, S = Land.S, H = Land.H, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), ix = [], at = (i, j) => H[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
    const map = this.mini = document.createElement('canvas'); map.width = map.height = n; const mc = map.getContext('2d'), im = mc.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, x = i * st - S / 2, z = j * st - S / 2, h = H[q], slope = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * st); pos.set([x, h, z], q * 3); _col.set(this.groundColor(x, z, h, slope)); col.set([_col.r, _col.g, _col.b], q * 3);
      // mapka: obrócona o 180°, tak jak rysuje ją HUD
      const c = h < WATER_Y ? [52, 104, 122] : [_col.r, _col.g, _col.b].map(v => Math.pow(v, 0.4545) * 255 * (this.map.night ? 1.5 : 0.95)); im.data.set([...c, 255], ((n - 1 - j) * n + n - 1 - i) * 4);
      if (i < n - 1 && j < n - 1) ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
    }
    mc.putImageData(im, 0, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    const t = new THREE.Mesh(g, MAT); t.receiveShadow = true; this.scene.add(t);
  }
  _sea() {
    const night = this.map.night, g = new THREE.PlaneGeometry(760, 760, 76, 76).rotateX(-Math.PI / 2), m = new THREE.MeshStandardMaterial({ color: night ? '#1d3346' : '#2f7d84', roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.86, flatShading: true });
    m.onBeforeCompile = s => { s.uniforms.uT = this.seaT = { value: 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sin(position.x * 0.11 + uT * 1.3) * 0.22 + sin(position.z * 0.17 - uT * 1.1) * 0.18;'); };
    const w = this.sea = new THREE.Mesh(g, m); w.position.set(SEA.x - 60, WATER_Y, SEA.z + 60); w.receiveShadow = true; this.scene.add(w);
  }
  /** Wysokość podłoża; y = obecna wysokość konia (ważna przy pomostach). */
  ground(x, z, y = 1e9) {
    if (Hell.is(x)) return Hell.y; let h = Land.y(x, z); this.slab = null;
    for (const s of this.slabs) { const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz > s.R2) continue; const d = dx * s.s + dz * s.c, l = dx * s.c - dz * s.s; if (d < 0 || d > s.len || Math.abs(l) > s.w) continue; const top = s.y0 + s.h * d / s.len; if (top > h && y > top - 1.3 - s.h * 0.1) { h = top; this.slab = s; } }
    return h;
  }
  wet(x, z) { return !Hell.is(x) && Land.y(x, z) < WATER_Y - 0.4; }

  // ----- przeszkody ------------------------------------------------------------
  solid(o) {
    o.R = o.r || Math.hypot(o.hw, o.hd); this.solids.push(o); const C = 40;
    for (let i = Math.floor((o.x - o.R - 3) / C); i <= Math.floor((o.x + o.R + 3) / C); i++) for (let j = Math.floor((o.z - o.R - 3) / C); j <= Math.floor((o.z + o.R + 3) / C); j++) { const k = i * 1000 + j, l = this.hash.get(k); if (l) l.push(o); else this.hash.set(k, [o]); }
  }
  boxSolid(x, z, hw, hd, ry, h = 9) { this.solid({ x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry), h }); }
  near(x, z) { return this.hash.get(Math.floor(x / 40) * 1000 + Math.floor(z / 40)) || NONE; }
  /** Wypycha punkt (promień r) z przeszkód. Zwraca wektor wypchnięcia albo null. */
  push(x, z, r, y = -99) {
    let px = 0, pz = 0;
    for (const o of this.near(x, z)) {
      const dx = x + px - o.x, dz = z + pz - o.z; if (o.h !== undefined && y > Land.y(o.x, o.z) + o.h) continue;
      if (o.r) { const d = Math.hypot(dx, dz), k = o.r + r - d; if (k > 0) { px += dx / (d || 1) * k; pz += dz / (d || 1) * k; } continue; }
      const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ax = o.hw + r - Math.abs(lx), az = o.hd + r - Math.abs(lz); if (ax <= 0 || az <= 0) continue;
      const ux = ax < az ? Math.sign(lx || 1) * ax : 0, uz = ax < az ? 0 : Math.sign(lz || 1) * az; px += ux * o.c + uz * o.s; pz += -ux * o.s + uz * o.c;
    }
    return px || pz ? { x: px, z: pz } : null;
  }
  free(x, z, r) { return Math.hypot(x, z) < LAND_R - r && !this.push(x, z, r); }
  /** Wolne miejsce blisko punktu. */
  spot(x, z, r = 4, dry = true) { for (let k = 0; k < 60; k++) { const a = k * 2.4, d = k * 1.6, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (this.free(X, Z, r) && !(dry && this.wet(X, Z))) return { x: X, z: Z }; } return { x: 0, z: 0 }; }

  // ----- narzędzia do stawiania --------------------------------------------------
  /** Dużo kopii jednego modelu, podzielone na kawałki mapy, żeby karta rysowała tylko widoczne. */
  inst(geo, list, mat = MAT, shadow = true) {
    const cells = new Map(), o = new THREE.Object3D(); for (const p of list) { const k = Math.floor(p.x / 180) + ',' + Math.floor(p.z / 180); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
    for (const l of cells.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, 0, 'YXZ'); o.scale.setScalar(p.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = shadow; this.scene.add(m); }
  }
  /** Losowe miejsca. o: { rd: min. odległość od drogi, in: id lokacji, pad: margines od lokacji, col: promień przeszkody, ok(x,z) } */
  scatter(n, { rd = 9, near = null, pad = 6, col = 0, s = [0.8, 1.3], ok = null, sink = 0.3 } = {}) {
    const out = [], r = this.r, L = near && locById(near); if (!this.high && !col) n = Math.round(n * 0.4);
    for (let k = 0; k < n * 8 && out.length < n; k++) {
      const a = r() * TAU, d = Math.sqrt(r()) * (L ? L.r + 60 : LAND_R + 4), x = (L ? L.x : 0) + Math.cos(a) * d, z = (L ? L.z : 0) + Math.sin(a) * d, sc = lerp(s[0], s[1], r()), y = Land.y(x, z);
      if (y < 0.2 || Land.road(x, z) < rd || (!L && pad !== null && LOCS.some(l => Math.hypot(x - l.x, z - l.z) < l.r + pad)) || (ok && !ok(x, z)) || this.push(x, z, 1 + col * sc)) continue;
      if (col) this.solid({ x, z, r: col * sc, h: 5 * sc }); out.push({ x, y: y - sink, z, ry: r() * TAU, s: sc });
    }
    return out;
  }
  sign(text, x, y, z, ry, w, h, o) { const m = signMesh(text, w, h, o); m.position.set(x, y, z); m.rotation.y = ry; this.signs.push(m); }
  at(l, x, z, ry = 0) { return { x: l.x + x, z: l.z + z, ry }; }
  shop(id, x, z) {
    const y = this.ground(x, z), S = SHOPS[id], o = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: new THREE.Color(S.color).multiplyScalar(1.8), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); o.position.set(x, y + 0.14, z); o.scale.setScalar(3.6); this.scene.add(o);
    const t = nameSprite(S.name, '#ffe2a0'); t.position.set(x, y + 4.6, z); t.scale.multiplyScalar(1.5); this.scene.add(t); this.shops.push({ id, x, z, y, o, loc: this.loc.id }); this.anim.push(q => { o.material.opacity = 0.55 + Math.sin(q * 3 + x) * 0.25; });
  }
  /** Drewniany dom z szyldem. Przód patrzy w stronę ry. */
  house(x, z, ry, w, h, d, col, sign, shop) {
    const g = this.g, y = Land.y(x, z) - 0.3, trim = shade(col, 0.35), dk = shade(col, -0.45), s = Math.sin(ry), c = Math.cos(ry); g.base = M(x, y, z, 0, ry);
    g.box(w, h, d, (X, Y) => shade(col, (Math.floor(Y * 1.6) % 2) * 0.05), 0, h / 2, -d / 2); g.box(w + 0.5, h + 2.4, 0.35, col, 0, h / 2 + 1.2, 0); g.box(w + 0.9, 0.35, 0.7, trim, 0, h + 2.5, 0.1); g.box(w + 0.4, 0.3, d + 0.4, dk, 0, h + 0.1, -d / 2);
    g.box(w + 0.4, 0.3, 2.6, '#8f6a42', 0, 0.35, 1.4); g.box(w + 0.6, 0.18, 2.9, dk, 0, 3.7, 1.4, 0.12); for (const a of [-1, -0.33, 0.33, 1]) g.box(0.2, 3.4, 0.2, trim, a * (w / 2 - 0.2), 2, 2.5);
    g.box(1.5, 2.5, 0.15, '#3a2213', 0, 1.7, 0.2); g.box(0.08, 2.4, 0.18, trim, 0, 1.7, 0.22);
    for (const a of [-1, 1]) { g.box(1.5, 1.4, 0.15, '#ffd98a', a * w * 0.31, 2.1, 0.18); g.box(0.1, 1.4, 0.2, dk, a * w * 0.31, 2.1, 0.2); if (h > 6) { g.box(1.3, 1.5, 0.15, '#ffd98a', a * w * 0.28, 5.6, 0.18); g.box(0.1, 1.5, 0.2, dk, a * w * 0.28, 5.6, 0.2); } }
    if (sign) this.sign(sign, x + s * 0.25, y + h + 1.1, z + c * 0.25, ry, w * 0.8, 1.5, { bg: dk });
    this.boxSolid(x - s * (d / 2 - 1), z - c * (d / 2 - 1), w / 2 + 0.2, d / 2 + 1, ry, h + 3); if (shop) this.shop(shop, x + s * 7, z + c * 7);
  }
  tower(x, z) {
    const g = this.g; g.base = M(x, Land.y(x, z) - 0.4, z); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.4, 9, 0.4, '#6e4526', a * 2, 4.5, b * 2); g.box(5, 0.3, 5, '#8a5a33', 0, 9, 0);
    g.cyl(2.5, 2.5, 4, 14, (X, y) => (Math.abs(y - 10.2) < 0.4 || Math.abs(y - 12.6) < 0.4 ? '#55585c' : '#a06a3a'), 0, 11.2, 0); g.cone(3, 1.8, 14, '#7a3a2a', 0, 14, 0); this.solid({ x, z, r: 2.6 });
  }
  /** Tablica ogłoszeń: tu bierze się i oddaje przesyłki. */
  _board(l) {
    const y = this.ground(l.x, l.z), g = new GB(), o = new THREE.Group(); for (const s of [-1, 1]) g.box(0.25, 4, 0.25, '#5a3a22', s * 1.6, 2, 0); g.box(3.6, 2.1, 0.18, '#8a5a33', 0, 2.8, 0); g.box(4, 0.2, 0.8, '#5a3a22', 0, 4, 0, 0.2);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) g.box(0.55, 0.65, 0.03, ['#f3e6c4', '#e6d2a0', '#fff3d6'][i % 3], (i % 4 - 1.5) * 0.8, 3.2 - Math.floor(i / 4) * 0.85, s * 0.11, 0, 0, (hash2(i, 3) - 0.5) * 0.3);
    o.add(g.mesh()); o.position.set(l.x, y, l.z); o.rotation.y = 0.5; const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd23f').multiplyScalar(1.7), transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })); ring.scale.setScalar(6.5); ring.position.set(l.x, y + 0.15, l.z); this.scene.add(o, ring);
    this.solid({ x: l.x, z: l.z, r: 1.2, h: 4.4 }); this.boards.push({ id: l.id, x: l.x, z: l.z, y, ring });
  }
  slabBox(x, z, ry, w, len, y0, h = 0) { this.slabs.push({ x, z, s: Math.sin(ry), c: Math.cos(ry), w, len, y0, h, R2: (len + w) ** 2 }); }

  // ----- lokacje ----------------------------------------------------------------
  _miasto(l) {
    const cols = ['#a5563c', '#7d8a6a', '#b98a4e', '#6f7f93', '#94664a', '#a8493f', '#8a7a5a'], P = Math.PI;
    [['HOTEL', -48, 1], ['SALOON', -31.5, 1, 'saloon'], ['BANK', -15, 1], ['KASYNO', 15, 1, 'casino'], ['APTEKA', 31.5, 1], ['FRYZJER', 48, 1], ['TRUMNY', -48, -1], ['KOWAL', -31.5, -1, 'smith'], ['SZERYF', -15, -1], ['POCZTA', 15, -1], ['LOMBARD', 31.5, -1], ['STAJNIA', 48, -1]].forEach(([n, x, s, shop], i) => this.house(l.x + x, l.z - s * 19, s > 0 ? 0 : P, 12.5, i % 3 === 0 || shop ? 7.2 : 4.8, 10, cols[i % 7], n, shop));
    this.tower(-62, 34); this.tower(60, -38); const b = new GB(); b.cyl(0.5, 0.5, 1.2, 12, '#94602f', 0, 0.6, 0); b.cyl(0.54, 0.54, 0.12, 12, '#4a4a4a', 0, 0.35, 0); b.cyl(0.54, 0.54, 0.12, 12, '#4a4a4a', 0, 0.9, 0);
    const L = []; for (const [x, z] of [[-39, 15], [-40.4, 15.4], [23, 15], [24, 14.4], [40, -15], [-23, -15], [-22, -14.5], [55, 12]]) { L.push({ x, y: Land.y(x, z), z }); this.solid({ x, z, r: 0.6, h: 1.3 }); } this.inst(b.geo(0.9), L);
  }
  _port(l) {
    this.house(l.x + 20, l.z - 22, -0.6, 14, 6, 10, '#5d6f6b', 'POD KRAKENEM', 'tavern'); this.house(l.x + 30, l.z + 12, -1.7, 10, 4.4, 8, '#7a6a52', 'SIECI'); this.house(l.x - 6, l.z - 34, 0.2, 10, 4.4, 8, '#6a7c86', 'ŻAGLE');
    const g = this.g, a = Math.atan2(SEA.x - l.x, SEA.z - l.z), s = Math.sin(a), c = Math.cos(a), x0 = l.x + s * 18, z0 = l.z + c * 18; g.base = M(x0, 0, z0, 0, a);
    for (let i = 0; i < 36; i++) g.box(8, 0.22, 1.9, shade('#7d5f42', (hash2(i, 2) - 0.5) * 0.25), 0, 1.05, i * 2 + 1); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) g.cyl(0.35, 0.4, 6.5, 9, '#4a3626', q * 3.8, -0.6, i * 8 + 3); this.slabBox(x0, z0, a, 4, 72, 1.16); this.slabBox(x0 - s * 5, z0 - c * 5, a, 4, 5, Land.y(x0 - s * 5, z0 - c * 5), 1.16 - Land.y(x0 - s * 5, z0 - c * 5));
    // wrak galeonu
    const wx = l.x + s * 62 + c * 26, wz = l.z + c * 62 - s * 26; g.base = M(wx, -2.2, wz, 0.08, a + 0.7, 0.22); g.add(loft([[-13, 5, 2.6, 2.6], [-9, 3, 4.2, 3.6], [0, 2.4, 4.8, 3.4], [9, 3, 3.4, 3.2], [15, 5, 0.4, 1.6]], 14, 4), (X, Y) => shade('#4b382b', (Math.floor(Y * 1.8) % 2) * 0.12)); g.box(6.5, 2.6, 6, '#5a4434', 0, 7, -10); for (const [z, h] of [[-6, 17], [4, 20]]) { g.cyl(0.25, 0.4, h, 10, '#3a2a1e', 0, h / 2 + 3, z); g.cyl(0.14, 0.14, 11, 8, '#3a2a1e', 0, h - 1, z, 0, 0, 1.57); g.box(8.5, 6, 0.06, '#8f9a8c', 0, h - 4.4, z + 0.3, 0.12); } for (let i = 0; i < 4; i++) g.ico(0.5, '#7dffb2', 3.9 - i * 0.06, 6.6, -12 + i * 1.6); this.solid({ x: wx, z: wz, r: 7 });
    for (const [x, z] of [[-10, 12], [12, 6], [-20, -8]]) { const X = l.x + x, Z = l.z + z; g.base = M(X, Land.y(X, Z), Z, 0, x); g.box(1.6, 1.3, 1.6, '#8a6a45', 0, 0.6, 0); g.box(1.1, 1, 1.1, '#7a5a38', 0.4, 1.7, 0.1, 0, 0.5); this.solid({ x: X, z: Z, r: 1.3, h: 2.2 }); }
  }
  _zamek(l) {
    const g = this.g, st = ['#8b8778', '#7d796b', '#989484'], y = l.y - 0.5, R = 40, brick = (X, Y, Z) => pick2(st, Math.floor(X * 0.7), Math.floor(Y), Math.floor(Z * 0.7));
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, x = l.x + Math.sin(a) * R, z = l.z + Math.cos(a) * R; if ([1, 4, 8, 10].includes(i)) continue; const h = i % 3 ? 8 : 5.5; g.base = M(x, y, z, 0, a); g.add(new THREE.BoxGeometry(21, h, 2.6, 10, 5, 1), brick, M(0, h / 2, 0)); for (let k = -4; k <= 4; k++) if (hash2(i, k) > 0.2) g.box(1.3, 1.2, 2.6, st[(k + 9) % 3], k * 2.25, h + 0.6, 0); this.boxSolid(x, z, 10.5, 1.3, a, h + 1); }
    for (let i = 0; i < 12; i += 2) { const a = i / 12 * TAU + (i % 4 ? 0 : 0), x = l.x + Math.sin(a) * R, z = l.z + Math.cos(a) * R, h = 12 + hash2(i, 9) * 5; if (i === 2 || i === 8) continue; g.base = M(x, y, z); g.add(new THREE.CylinderGeometry(3.6, 4, h, 18, 7), brick, M(0, h / 2, 0)); for (let k = 0; k < 9; k++) g.box(1.2, 1.2, 1.2, st[k % 3], Math.sin(k / 9 * TAU) * 3.4, h + 0.6, Math.cos(k / 9 * TAU) * 3.4, 0, k / 9 * TAU); if (i % 4 === 0) { g.cyl(0.1, 0.1, 6, 6, '#4a3626', 0, h + 3, 0); g.box(3.2, 1.8, 0.06, '#7d1f1a', 1.6, h + 5, 0); } this.solid({ x, z, r: 4 }); }
    // donżon ze zbrojownią
    const kx = l.x + 8, kz = l.z - 18; g.base = M(kx, y, kz); g.add(new THREE.BoxGeometry(16, 17, 11, 8, 10, 6), brick, M(0, 8.5, 0)); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) g.box(1.6, 1.4, 1.4, st[k % 3], -6.8 + k * 2.7, 17.7, s * 4.9); g.box(3, 4.6, 0.3, '#3a2616', 0, 2.8, 5.6); for (const s of [-1, 1]) { g.box(1.8, 6, 0.1, '#8f1f1c', s * 4.6, 9, 5.65); g.box(0.9, 0.9, 0.12, '#e0b23f', s * 4.6, 10, 5.7, 0, 0, 0.78); g.box(0.7, 1.9, 0.2, '#ffcf7a', s * 2, 12.6, 5.55); } this.sign('ZBROJOWNIA', kx, y + 6.3, kz + 5.8, 0, 6, 1.2, { bg: '#2b2723' }); this.boxSolid(kx, kz, 8, 5.5, 0, 18); this.shop('armory', kx, kz + 11);
  }
  _dojo(l) {
    const g = this.g, red = '#b03423', dk = '#2a2224'; const torii = (x, z, ry, s = 1) => { g.base = M(l.x + x, Land.y(l.x + x, l.z + z) - 0.2, l.z + z, 0, ry, 0, s); for (const q of [-1, 1]) { g.cyl(0.38, 0.46, 7.4, 14, red, q * 4, 3.7, 0, 0, 0, q * 0.035); g.cyl(0.62, 0.7, 0.7, 14, dk, q * 4.1, 0.35, 0); this.solid({ x: l.x + x + Math.cos(ry) * q * 4.1 * s, z: l.z + z - Math.sin(ry) * q * 4.1 * s, r: 0.7 }); } g.box(9.4, 0.5, 0.5, red, 0, 5.9, 0); g.box(11.6, 0.55, 0.9, red, 0, 7.4, 0); g.box(12.2, 0.3, 1.2, dk, 0, 7.85, 0); for (const q of [-1, 1]) g.box(1.6, 0.3, 1.2, dk, q * 6.4, 8.05, 0, 0, 0, q * 0.35); };
    const a = Math.atan2(-l.x - 70, -l.z), sx = Math.sin(a), sz = Math.cos(a); for (const k of [28, 40, 52]) torii(sx * k, sz * k, a, 1.15);
    // pagoda
    const px = l.x - sx * 24, pz = l.z - sz * 24, y = Land.y(px, pz); g.base = M(px, y - 0.4, pz, 0, a); g.box(17, 1.4, 17, '#8a867a', 0, 0.7, 0);
    for (let k = 0; k < 4; k++) { const w = 11.5 - k * 2.3, Y = 1.4 + k * 4.6; g.box(w, 3.2, w, '#e8dcc4', 0, Y + 1.6, 0); for (const q of [-1, 1]) for (const p of [-1, 1]) g.cyl(0.3, 0.3, 3.2, 10, red, q * w / 2, Y + 1.6, p * w / 2); for (const p of [-1, 1]) for (let i = -1; i <= 1; i++) g.box(1.2, 1.7, 0.1, k ? '#ffd98a' : '#c9a06a', i * w * 0.27, Y + 1.5, p * (w / 2 + 0.02)); const e = w * 0.5 + 3; g.add(new THREE.CylinderGeometry(w * 0.42, e * 1.36, 1.6, 4, 1), '#37424a', M(0, Y + 4, 0, 0, Math.PI / 4)); for (const q of [-1, 1]) for (const p of [-1, 1]) g.cone(0.35, 1.7, 5, '#37424a', q * e * 0.95, Y + 3.6, p * e * 0.95, p * 0.8, 0, -q * 0.8); }
    g.cone(0.3, 4, 8, '#d9a441', 0, 21.4, 0); this.boxSolid(px, pz, 8.5, 8.5, a, 22); this.shop('tea', px + sx * 13, pz + sz * 13);
    // wiśnie i kamienne latarnie
    const t = new GB(), pk = ['#f2a9c0', '#e88fae', '#f7c4d3']; t.cyl(0.3, 0.55, 3.6, 10, '#4a342c', 0, 1.8, 0, 0.06, 0, 0.1); for (let i = 0; i < 4; i++) t.cyl(0.1, 0.2, 2.6, 7, '#4a342c', Math.cos(i * 1.6) * 0.9, 4, Math.sin(i * 1.6) * 0.9, Math.sin(i * 1.6) * 0.8, 0, -Math.cos(i * 1.6) * 0.8); for (let i = 0; i < 9; i++) t.rock(1.35, (x, Y, z) => pick2(pk, x, Y, z), Math.cos(i * 2.4) * (1 + i * 0.16), 4.6 + (i % 3) * 0.75, Math.sin(i * 2.4) * (1 + i * 0.16), [1.2, 0.75, 1.2], i, 2); this.inst(t.geo(0.9), this.scatter(46, { near: 'dojo', rd: 8, col: 0.55, s: [0.9, 1.6], ok: (x, z) => Math.hypot(x - l.x, z - l.z) > 14 }));
    const s = new GB(); s.cyl(0.5, 0.6, 0.3, 8, '#8a867a', 0, 0.15, 0); s.cyl(0.2, 0.25, 1.4, 8, '#97938a', 0, 1, 0); s.box(0.8, 0.7, 0.8, '#ffd98a', 0, 2, 0); s.cone(0.95, 0.6, 4, '#7d796f', 0, 2.65, 0, 0, 0.78); const L = []; for (const k of [20, 34, 46]) for (const q of [-1, 1]) { const x = l.x + sx * k + sz * q * 7, z = l.z + sz * k - sx * q * 7; L.push({ x, y: Land.y(x, z), z, ry: a }); this.solid({ x, z, r: 0.6, h: 3 }); } this.inst(s.geo(0.7), L); this.petals = { x: l.x, y: l.y, z: l.z };
  }
  _kopalnia(l) {
    const g = this.g; this.tower(l.x - 20, l.z + 22); this.house(l.x - 4, l.z - 30, 0, 13, 5.4, 9, '#7a5a42', 'SKŁAD DYNAMITU', 'mine'); const x = l.x + 30, z = l.z + 8, y = Land.y(x, z);
    g.base = null; g.rock(15, (X, Y) => ['#8f4a33', '#a35a3e', '#7d4030'][Math.floor(Math.abs(Y) / 3) % 3], x + 8, y + 1, z, [1, 1, 1.3], 4, 4); this.solid({ x: x + 9, z, r: 15 }); g.base = M(x - 9, y, z, 0, -Math.PI / 2); g.box(7, 7, 4, '#120c0a', 0, 3.2, -2.2); for (const q of [-1, 1]) g.box(0.9, 7.4, 0.9, '#6b4a30', q * 3.6, 3.6, 0.4); g.box(9, 1, 1, '#7d5838', 0, 7.4, 0.4); this.sign('SREBRO', x - 10.2, y + 8.7, z, -Math.PI / 2, 6, 1.4, {});
    g.base = M(x - 9, y, z, 0, -Math.PI / 2); for (let i = 0; i < 14; i++) g.box(3, 0.12, 0.4, '#5a3f2a', 0, 0.08, 1 + i * 1.6); for (const q of [-1, 1]) g.box(0.12, 0.16, 23, '#9aa2a8', q * 0.9, 0.2, 12); for (const k of [6, 13]) { g.box(2.2, 1.3, 2.8, '#5d6469', 0, 1.2, k); g.rock(1, '#c3cad0', 0, 1.9, k, [0.9, 0.6, 1.2], k); for (const q of [-1, 1]) for (const p of [-1, 1]) g.cyl(0.35, 0.35, 0.16, 12, '#33383c', q * 1, 0.45, k + p * 0.9, 0, 0, 1.57); this.solid({ x: x - 9 - k, z, r: 1.7, h: 2.4 }); }
    const s = new GB(); s.rock(0.9, (X, Y) => (Y > 0.2 ? '#dfe6ea' : '#8d6a58'), 0, 0.4, 0, [1, 1.2, 1], 7, 1); s.cone(0.25, 1.2, 5, '#eef6fa', 0.4, 1, 0.2, 0.3, 0, -0.4); this.inst(s.geo(0.6), this.scatter(40, { near: 'kopalnia', rd: 8, s: [0.6, 1.6] }));
  }
  _cmentarz(l) {
    const g = this.g, w = '#4d4a55'; this.house(l.x - 24, l.z - 18, 0.8, 9, 5, 9, '#4a4058', 'WIEDŹMA', 'witch'); const x = l.x + 24, z = l.z - 24; g.base = M(x, Land.y(x, z), z, 0, -0.6); g.box(9, 7, 13, '#6f6a72', 0, 3.4, -6); g.add(new THREE.CylinderGeometry(0.4, 7.2, 4.4, 4, 1), '#38323f', M(0, 9, -6, 0, Math.PI / 4)); g.box(3.6, 12, 3.6, '#79747c', 0, 6, 1); g.cone(3.1, 6, 4, '#38323f', 0, 15, 1, 0, Math.PI / 4); g.box(0.25, 2.2, 0.25, '#d9a441', 0, 19, 1); g.box(1.2, 0.25, 0.25, '#d9a441', 0, 19.3, 1); g.box(1.9, 3.4, 0.2, '#241c1a', 0, 1.9, 2.85); g.cyl(1, 1, 0.2, 18, '#ffb35c', 0, 7.6, 2.8, Math.PI / 2); this.boxSolid(x + 2.4, z - 4, 6, 9, -0.6, 14);
    const st = new GB(); st.box(1.2, 1.5, 0.35, '#8f97ad', 0, 0.75, 0); st.cyl(0.6, 0.6, 0.35, 14, '#9aa2b8', 0, 1.5, 0, Math.PI / 2); st.box(1.6, 0.25, 1.1, '#737b92', 0, 0.12, 0.2); st.box(0.6, 0.08, 0.05, '#4b5267', 0, 1.35, 0.19); st.box(0.08, 0.6, 0.05, '#4b5267', 0, 1.3, 0.19); const cr = new GB(); cr.box(0.28, 2.3, 0.28, '#6f6480', 0, 1.1, 0); cr.box(1.4, 0.28, 0.28, '#6f6480', 0, 1.6, 0); const ok = (X, Z) => Math.hypot(X - l.x, Z - l.z) > 13 && Math.hypot(X - l.x, Z - l.z) < l.r + 16;
    this.inst(st.geo(), this.scatter(75, { near: 'cmentarz', rd: 8, s: [0.9, 1.4], ok, sink: 0.1 }).map(p => ({ ...p, rx: (this.r() - 0.5) * 0.3 }))); this.inst(cr.geo(), this.scatter(40, { near: 'cmentarz', rd: 8, ok }).map(p => ({ ...p, rx: (this.r() - 0.5) * 0.4 })));
    const f = new GB(), t = new GB(), tc = '#3a313c'; f.box(0.12, 2, 0.12, w, 0, 1, 0); f.box(3.1, 0.1, 0.08, w, 1.5, 1.7, 0); f.box(3.1, 0.1, 0.08, w, 1.5, 0.5, 0); for (let i = 1; i < 6; i++) f.cone(0.07, 1.9, 4, w, i * 0.5, 1, 0); const L = []; for (let i = 0; i < 106; i++) { const a = i / 106 * TAU, X = l.x + Math.sin(a) * 52, Z = l.z + Math.cos(a) * 52; if (Land.road(X, Z) > 8) L.push({ x: X, y: Land.y(X, Z) - 0.1, z: Z, ry: a }); } this.inst(f.geo(), L);
    t.cyl(0.25, 0.5, 4, 9, tc, 0, 2, 0); for (let i = 0; i < 6; i++) { const a = i * 1.1; t.add(new THREE.CylinderGeometry(0.05, 0.18, 2.8, 6), tc, M(0, 2.6 + i * 0.3, 0, 0, a, 0).multiply(M(0.85, 0.9, 0, 0, 0, -0.8))); } this.inst(t.geo(0.9), this.scatter(30, { near: 'cmentarz', rd: 8, col: 0.5, s: [1, 2], ok }));
  }
  _rancho(l) {
    const g = this.g; this.house(l.x - 22, l.z - 12, 1.1, 13, 5, 9, '#a8493f', 'BAR POD BIZONEM', 'bar'); const x = l.x + 24, z = l.z + 16, y = Land.y(x, z); g.base = M(x, y, z, 0, -2.2); g.box(15, 7.5, 18, (X, Y) => shade('#9a3a2c', (Math.floor(X * 1.2) % 2) * 0.08), 0, 3.7, 0); for (const s of [-1, 1]) { g.box(6.4, 0.4, 19.6, '#4a3a33', s * 5.7, 8.9, 0, 0, 0, -s * 0.75); g.box(5.4, 0.4, 19.6, '#54433a', s * 1.9, 11.7, 0, 0, 0, -s * 0.32); } g.box(5, 5.6, 0.3, '#f0e4cc', 0, 2.8, 9.1); g.box(4.3, 4.9, 0.36, '#7d2f24', 0, 2.8, 9.1); g.box(0.4, 6.4, 0.4, '#f0e4cc', 0, 2.8, 9.15, 0, 0, 0.72); g.box(0.4, 6.4, 0.4, '#f0e4cc', 0, 2.8, 9.15, 0, 0, -0.72); this.boxSolid(x, z, 7.5, 9, -2.2, 12);
    const f = new GB(), wd = '#8a5a33'; f.box(0.26, 1.7, 0.26, wd, 0, 0.7, 0); f.box(5.9, 0.2, 0.12, shade(wd, 0.12), 2.9, 1.25, 0); f.box(5.9, 0.2, 0.12, wd, 2.9, 0.7, 0); const L = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, X = l.x + 6 + Math.sin(a) * 17, Z = l.z + 44 + Math.cos(a) * 17; if (i % 6) { L.push({ x: X, y: Land.y(X, Z), z: Z, ry: a }); this.boxSolid(X + Math.cos(a) * 2.9, Z - Math.sin(a) * 2.9, 2.9, 0.15, a, 1.2); } } this.inst(f.geo(), L);
    const h = new GB(); h.cyl(1.1, 1.1, 1.8, 16, '#dcb84e', 0, 1.1, 0, 0, 0, 1.57); h.cyl(0.5, 0.5, 1.84, 12, '#b9963c', 0, 1.1, 0, 0, 0, 1.57); this.inst(h.geo(0.8), this.scatter(26, { near: 'rancho', rd: 9, col: 1, s: [0.9, 1.4], sink: 0.1, ok: (X, Z) => Math.hypot(X - l.x, Z - l.z) > 18 }));
  }

  // ----- skały, rośliny ------------------------------------------------------------
  /** Skalny ostaniec z warstwami i pęknięciami. */
  butte(g, x, y, z, R, H, cols, seed) {
    const seg = this.high ? 26 : 14, rows = this.high ? 14 : 8, V = [], C = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const v = j / rows, a = (i % seg) / seg * TAU, cx = Math.cos(a), cz = Math.sin(a), ledge = Math.floor(v * 4.2) / 4.2, n = noise2(cx * 1.6 + seed, cz * 1.6 + 9) * 0.55 + noise2(cx * 5 + seed, cz * 5 + v * 1.2) * 0.3 + noise2(cx * 13 + seed, cz * 13 + v * 5) * 0.12, r = R * (1.12 - ledge * 0.3 - v * 0.08) * (0.62 + n * 0.75) * (j === rows ? 0.86 : 1); V.push([x + cx * r, y + v * H + noise2(cx * 3 + seed, cz * 3) * (j === rows ? H * 0.12 : 1.5), z + cz * r]); const s = v * 9 + noise2(cx * 2, cz * 2 + seed) * 1.4; C.push(shade(mixHex(cols[Math.floor(s) % cols.length], cols[(Math.floor(s) + 1) % cols.length], s % 1), (n - 0.62) * 0.55)); }
    const w = seg + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * w + i, b = a + 1, c = b + w, d = a + w; g.triC(V[a], V[d], V[b], C[a], C[d], C[b]); g.triC(V[b], V[d], V[c], C[b], C[d], C[c]); }
    const top = [x, y + H * 1.04, z], tc = shade(cols[2 % cols.length], 0.12); for (let i = 0; i < seg; i++) { const a = rows * w + i; g.triC(V[a], top, V[a + 1], C[a], tc, C[a + 1]); }
  }
  _mesas() {
    const g = new GB(), r = this.r, cols = this.map.night ? ['#39415e', '#454e70', '#323a55', '#4d5880'] : ['#a8492c', '#c4623a', '#d98350', '#b9552f']; let c = 0;
    for (let k = 0; k < 900 && c < 46; k++) { const inn = c < 32, a = r() * TAU, d = inn ? Math.sqrt(r()) * 405 : 455 + r() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d, R = inn ? 7 + r() * 13 : 24 + r() * 22; if (Land.y(x, z) < 1 || Land.road(x, z) < R * 1.35 + 12 || LOCS.some(l => Math.hypot(x - l.x, z - l.z) < l.r + R * 1.3 + 14) || this.push(x, z, R * 1.5 + 9)) continue; c++; let y0 = Land.y(x, z); const y1 = y0; for (let q = 0; q < 24; q++) { const b = q / 24 * TAU; for (const f of [0.7, 1.35]) y0 = Math.min(y0, Land.y(x + Math.cos(b) * R * f, z + Math.sin(b) * R * f)); } this.butte(g, x, y0 - 5, z, R, (inn ? 18 + r() * 30 : 45 + r() * 50) + y1 - y0, cols, k + 1); this.solid({ x, z, r: R * 1.08 }); }
    this.scene.add(g.mesh(MAT, 0.75));
  }
  _nature() {
    const night = this.map.night, desert = (x, z) => noise2(x * 0.012 + 40, z * 0.012) > 0.36, c = new GB(), gr = night ? '#33503f' : '#4f8a48', g2 = night ? '#3e5e4a' : '#5d9c52';
    c.cyl(0.42, 0.5, 4.2, 14, (x, y) => (y > 0.4 ? g2 : gr), 0, 2, 0); c.ico(0.42, g2, 0, 4.1, 0, 1, 1); for (const [s, y, h] of [[1, 1.7, 1.5], [-1, 2.3, 1.1]]) { c.cyl(0.24, 0.24, 1, 8, gr, s * 0.8, y, 0, 0, 0, Math.PI / 2); c.cyl(0.24, 0.26, h, 8, g2, s * 1.25, y + h / 2 - 0.1, 0); c.ico(0.24, g2, s * 1.25, y + h - 0.1, 0, 1, 1); }
    this.inst(c.geo(1.1), this.scatter(190, { col: 0.5, s: [0.7, 1.6], ok: desert }));
    const k = new GB(), rc = night ? '#4a4a5c' : '#a5653f'; k.rock(1.35, (x, y) => shade(rc, y > 0.5 ? 0.1 : -0.25), 0, 0.5, 0, [1.2, 0.85, 1], 2); k.rock(0.75, shade(rc, -0.1), 1.3, 0.25, 0.4, [1, 0.8, 1], 5); this.inst(k.geo(0.8), this.scatter(150, { col: 1.3, s: [0.7, 2.6] }));
    const b = new GB(); for (let i = 0; i < 5; i++) b.cone(0.3, 1.1, 4, i % 2 ? '#a89a4a' : '#8f8a3e', Math.cos(i * 1.3) * 0.35, 0.4, Math.sin(i * 1.3) * 0.35, Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5); this.inst(b.geo(), this.scatter(420, { rd: 7, s: [0.7, 1.5] }), MAT, false);
    const bl = new GB(), gc = night ? ['#39465a', '#4d5a74'] : ['#8d8340', '#b7a55a']; for (let i = 0; i < 9; i++) { const a = i * 2.4, R = 0.1 + hash2(i, 1) * 0.28, h = 0.45 + hash2(i, 2) * 0.55, x = Math.cos(a) * R, z = Math.sin(a) * R, u = [Math.cos(a + 1.5) * 0.045, Math.sin(a + 1.5) * 0.045], tip = [x + Math.cos(a) * h * 0.45, h, z + Math.sin(a) * h * 0.45], d = shade(gc[0], -0.5); bl.triC([x - u[0], 0, z - u[1]], [x + u[0], 0, z + u[1]], tip, d, d, gc[1]); bl.triC([x + u[0], 0, z + u[1]], [x - u[0], 0, z - u[1]], tip, d, d, gc[1]); }
    this.inst(bl.geo(), this.scatter(9000, { rd: 5.5, pad: -20, s: [0.8, 2.1], sink: 0.05, ok: (x, z) => noise2(x * 0.03, z * 0.03 + 60) > 0.4 }), MAT, false);
    // latarnie przy drogach nocą
    if (night) { const l = new GB(), gl = new GB(), A = []; l.box(0.2, 4, 0.2, '#2a2433', 0, 2, 0); l.box(0.2, 0.2, 1.1, '#2a2433', 0, 3.9, 0.45); l.cone(0.4, 0.3, 4, '#2a2433', 0, 3.75, 0.9); gl.box(0.4, 0.5, 0.4, '#ffc65c', 0, 3.4, 0.9); for (const R of ROADS) for (let s = 20, i = 0; s < R.len - 10; s += 34, i++) { const p = R.at(s / R.len), d = i % 2 ? 1 : -1, x = p.x + p.tz * d * 7.5, z = p.z - p.tx * d * 7.5; if (this.push(x, z, 1)) continue; A.push({ x, y: Land.y(x, z), z, ry: Math.atan2(p.tx, p.tz) - d * Math.PI / 2 }); this.solid({ x, z, r: 0.25, h: 4 }); } this.inst(l.geo(), A); this.inst(gl.geo(), A, GLOW, false); const sp = new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2); this.inst(sp, A.map(p => ({ x: p.x + Math.sin(p.ry) * 2, y: p.y + 0.2, z: p.z + Math.cos(p.ry) * 2 })), softMat({ color: '#ff9a3a', opacity: 0.5, blending: THREE.AdditiveBlending }), false); }
    // sępy
    for (let i = 0; i < 6; i++) { const o = new THREE.Group(), w = [], r = this.r; for (const s of [-1, 1]) { const q = new GB(); q.box(2.2, 0.08, 0.8, '#1d1717', s * 1.1, 0, 0); const m = q.mesh(); m.castShadow = false; o.add(m); w.push([m, s]); } const q = new GB(); q.box(0.5, 0.35, 1.6, '#241c1c', 0, 0, 0); q.box(0.2, 0.2, 0.4, '#c9584a', 0, 0.05, 0.9); o.add(q.mesh()); this.scene.add(o); const cx = (r() - 0.5) * 500, cz = (r() - 0.5) * 500, R = 20 + r() * 25, y = 40 + r() * 18, ph = r() * 6; this.anim.push(t => { const a = t * 0.25 + ph; o.position.set(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R); o.rotation.set(0, -a, 0.3, 'YXZ'); for (const [m, s] of w) m.rotation.z = Math.sin(t * 3 + ph) * 0.35 * s; }); }
  }

  // ----- rzeczy do zbierania i zabawy ---------------------------------------------------
  _pickups() {
    const r = this.r, g = new GB(); g.box(1.5, 1.5, 1.5, '#b9792f', 0, 0, 0); for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) { g.box(0.22, 1.62, 0.22, '#6e4218', a, 0, b); g.box(1.62, 0.22, 0.22, '#6e4218', 0, a, b); g.box(0.22, 0.22, 1.62, '#6e4218', a, b, 0); }
    const cg = g.geo(), q = new THREE.PlaneGeometry(1.1, 1.1), c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '56px "Alfa Slab One", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff2c2'; x.fillText('?', 32, 36); const qt = new THREE.CanvasTexture(c); qt.colorSpace = THREE.SRGBColorSpace; const qm = new THREE.MeshBasicMaterial({ map: qt, transparent: true });
    const crate = (X, Z) => { if (this.push(X, Z, 1.5) || this.wet(X, Z)) return; const o = new THREE.Group(), y = Land.y(X, Z); o.add(new THREE.Mesh(cg, MAT)); o.children[0].castShadow = true; for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(q, qm); m.rotation.y = j * Math.PI / 2; m.position.set(Math.sin(j * Math.PI / 2) * 0.77, 0, Math.cos(j * Math.PI / 2) * 0.77); o.add(m); } this.scene.add(o); this.crates.push({ x: X, y, z: Z, o, off: 0 }); };
    const coin = new GB(); coin.cyl(0.5, 0.5, 0.14, 16, '#ffc938', 0, 0, 0, Math.PI / 2); coin.cyl(0.32, 0.32, 0.18, 14, '#e09f16', 0, 0, 0, Math.PI / 2); const kg = coin.geo(0.6), addCoin = (X, Z) => { if (this.push(X, Z, 1) || this.wet(X, Z)) return; const o = new THREE.Mesh(kg, MAT), y = Land.y(X, Z); o.position.set(X, y + 0.95, Z); this.scene.add(o); this.coins.push({ x: X, y, z: Z, o, off: 0 }); };
    const pg = new GB(); pg.box(4.4, 0.06, 4.6, '#6b2f16', 0, 0.05, 0); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) pg.box(1.9, 0.06, 0.6, k % 2 ? '#ffd23f' : '#ff8a1f', s * 0.72, 0.1, -1.3 + k * 1.4, 0, s * 0.7); const pgeo = pg.geo();
    const hoop = new THREE.TorusGeometry(2.4, 0.14, 8, 28), hm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.35) }), wd = this.map.night ? '#5a5068' : '#7d5230', rail = new GB();
    ROADS.forEach((R, ri) => {
      if (R.len < 150) return; const side = (p, l) => [p.x + p.tz * l, p.z - p.tx * l];
      for (const u of [0.22, 0.5, 0.78]) { const p = R.at(u); for (const l of [-2.6, 2.6]) crate(...side(p, l)); }
      for (const u of [0.12, 0.32, 0.6, 0.88]) { const l = (r() - 0.5) * 7, dl = (r() - 0.5) * 1.2; for (let k = 0; k < 5; k++) addCoin(...side(R.at(u + k * 3.4 / R.len), l + dl * k)); }
      for (const u of [0.28, 0.67]) { const p = R.at(u), [X, Z] = side(p, (r() - 0.5) * 6), o = new THREE.Mesh(pgeo, GLOW), y = Land.y(X, Z), h = Math.atan2(p.tx, p.tz); o.position.set(X, y + 0.05, Z); o.rotation.set(-Math.atan((Land.y(X + p.tx * 2, Z + p.tz * 2) - Land.y(X - p.tx * 2, Z - p.tz * 2)) / 4), h, 0, 'YXZ'); this.scene.add(o); this.pads.push({ x: X, y, z: Z }); }
      // rampa z dwiema obręczami
      { const p = R.at(0.42), dir = ri % 2 ? 1 : -1, tx = p.tx * dir, tz = p.tz * dir, h = Math.atan2(tx, tz), [X, Z] = side(p, 3), y = Land.y(X, Z), H = 2, L = 7, w = 3.4, a = Math.atan2(H, L), G2 = new GB(); for (let k = 0; k < 7; k++) G2.box(w * 2, 0.22, 0.95, k % 2 ? '#a5682f' : '#bb7a3b', 0, H * (k + 0.5) / 7 - 0.1, k + 0.5, -a); for (const s of [-1, 1]) { G2.box(0.3, H + 1, 0.3, '#5f3a1a', s * (w - 0.3), H / 2 - 0.7, L - 0.4); G2.box(0.25, 0.35, 7.2, '#e2533a', s * w, H / 2, 3.5, -a); } const o = G2.mesh(); o.position.set(X, y, Z); o.rotation.y = h; this.scene.add(o); this.slabs.push({ x: X, z: Z, s: Math.sin(h), c: Math.cos(h), w, len: L, y0: y, h: H, ramp: true, R2: 130 });
        for (const [d, e] of [[21, 5.2], [38, 4.3]]) { const hx = X + tx * d, hz = Z + tz * d; if (this.push(hx, hz, 3)) continue; const t = new THREE.Mesh(hoop, hm), hy = Math.max(Land.y(hx, hz) + 2.6, y + e); t.position.set(hx, hy, hz); t.rotation.y = h; this.scene.add(t); this.rings.push({ x: hx, y: hy, z: hz }); } }
      // szyna do ślizgania obok drogi
      { const pts = []; for (let k = 0; k <= 22; k++) { const [X, Z] = side(R.at(0.55 + k * 2 / R.len), ri % 3 ? 8.5 : -8.5); pts.push([X, Land.y(X, Z) + 1.25, Z]); } if (!pts.some(p => this.push(p[0], p[2], 1.5) || this.wet(p[0], p[2]))) { this.rails.push(pts); for (let k = 0; k < 22; k++) { const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = Math.atan2(b[0] - a[0], b[2] - a[2]); rail.box(0.16, 0.12, L + 0.06, '#aab2b8', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.1, (a[2] + b[2]) / 2, -Math.atan2(b[1] - a[1], L), ry, 0); if (k % 2 === 0) rail.box(0.2, 1.4, 0.2, wd, a[0], a[1] - 0.8, a[2], 0, ry); } } }
    });
    this.scene.add(rail.mesh(METAL)); for (let k = 0; k < 26; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 380, X = Math.cos(a) * d, Z = Math.sin(a) * d; if (k % 3) for (let i = 0; i < 6; i++) addCoin(X + Math.cos(i / 6 * TAU) * 3, Z + Math.sin(i / 6 * TAU) * 3); else crate(X, Z); }
  }

  /** Piekielny skrót: ścieżka nad lawą. Wjeżdża się tam przez wyrwę (zdarzenie 'rift'). */
  _hell() {
    const G = this.hellGroup = new THREE.Group(), g = new GB(), r = rng(666), P = (z, l, y) => [Hell.cx(z) + l, Hell.y + y, z], cols = [[-6.5, -4], [-5.5, 0], [-2, 0.03], [2, 0.03], [5.5, 0], [6.5, -4]], C = () => ['#3b1512', '#4a1c16', '#2c0f0e'][Math.floor(r() * 3)];
    for (let z = -8; z < Hell.len; z += 2.5) for (let j = 0; j < 5; j++) { const a = P(z, ...cols[j]), b = P(z, ...cols[j + 1]), c = P(z + 2.5, ...cols[j + 1]), d = P(z + 2.5, ...cols[j]); g.tri(a, d, b, C()); g.tri(b, d, c, C()); }
    for (let i = 0; i < 70; i++) { const z = r() * Hell.len; g.cone(1.5 + r() * 3, 8 + r() * 26, 7, r() < 0.5 ? '#2a0d0c' : '#3d1411', Hell.cx(z) + (r() < 0.5 ? -1 : 1) * (12 + r() * 45), Hell.y, z, 0, r(), 0); } for (let i = 0; i < 40; i++) { const z = r() * Hell.len; g.cone(1 + r() * 3, 8 + r() * 14, 7, '#1f0908', Hell.cx(z) + (r() - 0.5) * 60, Hell.y + 38, z, Math.PI, 0, 0); }
    const m = g.mesh(MAT, 0.8); m.castShadow = false; G.add(m); const lava = new THREE.Mesh(new THREE.PlaneGeometry(260, 330), new THREE.MeshBasicMaterial({ color: '#ff5a12' })); lava.rotation.x = -Math.PI / 2; lava.position.set(HELL_X, Hell.y - 2.4, 80); G.add(lava);
    const lg = new GB(); for (let i = 0; i < 160; i++) lg.cyl(1 + r() * 4, 1 + r() * 4, 0.1, 9, r() < 0.5 ? '#ffb01f' : '#c92a08', HELL_X + (r() - 0.5) * 160, Hell.y - 2.3, r() * 200 - 20); G.add(new THREE.Mesh(lg.geo(), GLOW));
    const fb = new GB(); fb.ico(1.15, (x, y) => (y > 0.2 ? '#ffe14d' : '#ff6a12'), 0, 0, 0, 1, 1); const fg = fb.geo(); this.fire = Hell.fire.map(f => { const o = new THREE.Mesh(fg, GLOW); G.add(o); return { ...f, o, x: 0 }; });
    const eg = new GB(); eg.add(new THREE.TorusGeometry(4.6, 0.6, 8, 24), '#7dffb2', M(0, 3.4, 0)); const e = this.hellExit = new THREE.Mesh(eg.geo(), GLOW); e.position.set(Hell.cx(Hell.len - 6), Hell.y, Hell.len - 6); G.add(e); G.visible = false; this.scene.add(G);
  }

  explode(x, y, z, size = 1) {
    this.parts.burst(x, y + 0.5, z, Math.round(26 * size), 13 * size, 0.9, 0.7 * size, ['#ffcf2e', '#ff7a12', '#e02a0a', '#4a3a33'], 10);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.8), transparent: true, opacity: 0.8 })); m.position.set(x, y + 0.5, z); this.scene.add(m); this.flashes.push({ m, t: 0, s: 5.5 * size });
  }
  update(t, dt, cam, inHell) {
    for (const f of this.anim) f(t); if (this.seaT) this.seaT.value = t; const cx = cam.position.x, cz = cam.position.z, far = o => Math.abs(o.x - cx) + Math.abs(o.z - cz) > 330;
    for (const c of this.crates) { if (c.off > 0) c.off -= dt; if (!(c.o.visible = c.off <= 0 && !far(c))) continue; c.o.rotation.y = t * 1.4 + c.x; c.o.position.set(c.x, c.y + 1.35 + Math.sin(t * 2.4 + c.z) * 0.18, c.z); }
    for (const c of this.coins) { if (c.off > 0) c.off -= dt; if ((c.o.visible = c.off <= 0 && !far(c))) c.o.rotation.y = t * 3; }
    const p = this.petals; if (p && Math.hypot(cx - p.x, cz - p.z) < 130) this.parts.emit(cx + rand(-20, 20), p.y + rand(4, 11), cz + rand(-20, 20), rand(1, 3), -1.4, rand(-1, 1), 3, 0.13, pick(['#f2a9c0', '#f7c4d3', '#e88fae']));
    for (const f of this.fire) { f.x = Hell.cx(f.z) + Math.sin(t * f.v + f.ph) * 4.8; if (inHell) { f.o.position.set(f.x, Hell.y + 0.6, f.z); f.o.rotation.set(t * 4, t * 3, 0); } }
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.t += dt * 3.2; f.m.scale.setScalar(f.s * Math.sqrt(f.t)); f.m.material.opacity = 0.8 * (1 - f.t); if (f.t >= 1) { disposeTree(f.m); this.flashes.splice(i, 1); } }
    this.fx = this.fx.filter(f => f(dt)); this.parts.update(dt); this.hellGroup.visible = inHell; this.sky.visible = !inHell; this.sky.position.copy(cam.position); this.hellExit.rotation.z = t; this.sky.material.uniforms.t.value = t; this.sky.material.uniforms.blood.value = this.blood;
    const F = inHell ? this.fogHell : this.fogMain, B = inHell ? 0 : this.blood, D = this.dust || 0, fog = this.scene.fog; fog.color.copy(F.color).lerp(this.fogBlood.color, B); fog.near = lerp(F.near, this.fogBlood.near, B) * (1 - D * 0.9); fog.far = lerp(F.far, this.fogBlood.far, B) * (inHell ? 1 : 1 - D * 0.8); this.scene.background.copy(fog.color);
    this.sun.color.set(this.map.sun[0]).lerp(_col.set('#ff3a24'), B * 0.8); this.sun.intensity = this.map.sun[1] * (1 - B * 0.35); const tn = this.map.look.tint; this.look.tint.set(tn[0] * (1 + B * 0.2), tn[1] * (1 - B * 0.12), tn[2] * (1 - B * 0.3)); this.look.rays = this.map.look.rays * (1 - B * 0.6);
  }
  sunAt(p) { this.sun.position.copy(p).addScaledVector(this.sunDir, 110); this.sun.target.position.copy(p); }
  dispose() { this.env?.dispose(); for (const c of [...this.scene.children]) disposeTree(c); this.sun.shadow.map?.dispose(); }
}
const NONE = [], RING = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
