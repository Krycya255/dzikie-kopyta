// Model konia: skóry, czapki, smugi spod kopyt, animacja galopu.
'use strict';

/**
 * Skóra: paint(look) zwraca funkcję (x, y, z, część) => kolor.
 * Część to 'body' | 'neck' | 'head' | 'leg' | 'hoof'. mat = materiał (domyślnie matowy).
 */
const SKINS = {
  plain: { paint: l => (x, y, z, p) => (p === 'hoof' ? '#2a211c' : l.coat) },
  socks: { paint: l => (x, y, z, p) => (p === 'hoof' ? '#2a211c' : p === 'leg' && y < -0.62 ? '#f3ead9' : p === 'head' && y > 0.02 && Math.abs(x) < 0.09 ? '#f3ead9' : l.coat) },
  patch: { paint: l => (x, y, z, p) => (p === 'hoof' ? '#2a211c' : noise2(x * 2.4 + 9, z * 2.1 + y * 2.2 + 4) > 0.52 ? '#f3ead9' : l.coat) },
  dapple: { paint: l => (x, y, z, p) => (p === 'hoof' ? '#333' : shade(l.coat, hash2(x * 50, z * 50 + y * 90) > 0.6 ? 0.28 : -0.05)) },
  cow: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#3a2d28' : noise2(x * 2.8 + 3, z * 2.6 + y * 3) > 0.55 ? '#1d1a19' : '#f6f1e8') },
  zebra: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#1b1b1b' : Math.sin((p === 'leg' ? y * 26 : z * 19 + Math.abs(x) * 4)) > 0.05 ? '#1b1b1b' : '#f5f2ea') },
  tiger: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#1b1b1b' : p !== 'leg' && y < 1.05 && p === 'body' ? '#f7e6c8' : Math.sin((p === 'leg' ? y * 24 : z * 17 + Math.abs(x) * 7)) > 0.45 ? '#20130c' : '#e8791e') },
  ice: { paint: () => (x, y, z) => pick2(['#a9def2', '#d9f4ff', '#7fc4e6'], x, y, z), mat: () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0xffffff, transparent: true, opacity: 0.88, emissive: 0x0b2a3a }) },
  robot: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#e0a020' : Math.abs(Math.sin(z * 7 + y * 3)) < 0.16 ? '#39e0ff' : pick2(['#8e989f', '#a5afb5', '#79838a'], x, y, z)), mat: () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x99aabb }) },
  skeleton: { paint: () => (x, y, z, p) => (p === 'hoof' || p === 'head' ? '#efe8d4' : (p === 'body' ? (Math.sin(z * 17) > 0.25 && y > 0.98) || y > 1.6 : p === 'leg' ? Math.abs(Math.sin(y * 6)) > 0.45 : Math.sin(z * 22) > 0) ? '#efe8d4' : '#17131a') },
  neon: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#ffffff' : Math.sin(z * 9 + y * 6) > 0.2 ? '#ff2bd0' : '#1cf2e2'), mat: () => new THREE.MeshBasicMaterial({ vertexColors: true }) },
  lava: { paint: () => (x, y, z, p) => { const n = noise2(x * 5 + 20, z * 4 + y * 5 + 7); return p === 'hoof' ? '#ffb01f' : n > 0.62 ? '#ffb01f' : n > 0.5 ? '#ff4a0a' : '#241310'; }, mat: () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a1200 }) },
  ghost: { paint: () => (x, y, z) => pick2(['#e8f6ff', '#cfe8ff', '#ffffff'], x, y, z), mat: () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x33506a, transparent: true, opacity: 0.5 }) },
  gold: { paint: () => (x, y, z) => pick2(['#ffcf3f', '#f2b01e', '#ffe07a'], x, y, z), mat: () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 120, specular: 0xfff0a0, emissive: 0x4a2c00 }) },
  galaxy: { paint: () => (x, y, z) => { const h = hash2(x * 97, z * 113 + y * 71); return h > 0.93 ? '#ffffff' : h > 0.86 ? '#ff9ff0' : noise2(x * 3 + 5, z * 2.4 + y * 2) > 0.5 ? '#4b1f8f' : '#160a3d'; }, mat: () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a0a3a }) },
  disco: { paint: () => (x, y, z) => pick2(['#ffffff', '#bdbdbd', '#8d8d8d'], x, y, z), mat: () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 100, specular: 0xffffff }), tick: (m, t) => { m.color.setHSL((t * 0.35) % 1, 0.9, 0.6); m.emissive.setHSL((t * 0.35) % 1, 0.9, 0.12); } },
};
function pick2(arr, x, y, z) { return arr[Math.floor(hash2(x * 83 + y * 31, z * 71 + y * 17) * arr.length)]; }
function shade(hex, k) { const c = new THREE.Color(hex); c.lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)); return '#' + c.getHexString(); }

/** Czapki rysowane na czubku głowy konia (0,0,0 = między uszami). */
const HATS = {
  none: () => {},
  cowboy: g => { g.cyl(0.36, 0.36, 0.04, 9, '#6b4020', 0, 0.02, 0); g.cyl(0.15, 0.2, 0.22, 7, '#7a4a26', 0, 0.14, 0); g.cyl(0.205, 0.21, 0.05, 7, '#d9a02b', 0, 0.06, 0); },
  party: g => { g.cone(0.17, 0.5, 7, (x, y) => (Math.sin(y * 32) > 0 ? '#ff4f8b' : '#ffe14d'), 0, 0.25, 0); g.ico(0.07, '#ffffff', 0, 0.52, 0); },
  sombrero: g => { g.cyl(0.62, 0.5, 0.07, 11, '#d9a441', 0, 0.02, 0); g.cyl(0.64, 0.63, 0.05, 11, '#c0392b', 0, 0.07, 0); g.cone(0.2, 0.42, 8, (x, y) => (y > 0.18 && y < 0.3 ? '#2f7d4f' : '#d9a441'), 0, 0.24, 0); },
  flower: g => { for (let i = 0; i < 6; i++) g.ico(0.09, '#ff7ab0', Math.cos(i / 6 * TAU) * 0.13 + 0.14, 0.1, Math.sin(i / 6 * TAU) * 0.13); g.ico(0.08, '#ffd84a', 0.14, 0.14, 0); },
  tophat: g => { g.cyl(0.32, 0.32, 0.04, 10, '#1d1a22', 0, 0.02, 0); g.cyl(0.21, 0.19, 0.42, 10, '#26222d', 0, 0.23, 0); g.cyl(0.2, 0.2, 0.07, 10, '#a8322a', 0, 0.08, 0); },
  viking: g => { g.cyl(0.08, 0.23, 0.2, 8, '#8c959c', 0, 0.1, 0); for (const s of [-1, 1]) { g.cone(0.07, 0.24, 6, '#efe3c4', s * 0.29, 0.12, 0, 0, 0, -s * 1.2); g.cone(0.05, 0.22, 6, '#efe3c4', s * 0.4, 0.25, 0, 0, 0, -s * 0.2); } },
  mug: g => { g.cyl(0.17, 0.17, 0.34, 8, '#e9a21b', 0, 0.18, 0); for (let i = 0; i < 6; i++) g.ico(0.09, '#fffaf0', Math.cos(i) * 0.1, 0.38, Math.sin(i) * 0.1); g.box(0.05, 0.22, 0.05, '#d8d2c2', 0.27, 0.18, 0); g.box(0.12, 0.05, 0.05, '#d8d2c2', 0.21, 0.28, 0); g.box(0.12, 0.05, 0.05, '#d8d2c2', 0.21, 0.08, 0); },
  unicorn: g => g.cone(0.07, 0.7, 6, (x, y) => ['#ffd6f5', '#d6f0ff', '#fff3b8'][Math.floor(y * 12) % 3] || '#fff3b8', 0, 0.3, 0.12, 0.35),
  devil: g => { for (const s of [-1, 1]) { g.cone(0.07, 0.3, 6, '#c01d1d', s * 0.13, 0.14, 0.02, 0.1, 0, -s * 0.35); } },
  ufo: g => { g.cyl(0.14, 0.42, 0.1, 10, '#8fa0ab', 0, 0.42, 0); g.cyl(0.42, 0.18, 0.08, 10, '#6c7c88', 0, 0.33, 0); g.ico(0.15, '#7dffb2', 0, 0.5, 0); for (let i = 0; i < 6; i++) g.ico(0.04, '#ffe14d', Math.cos(i / 6 * TAU) * 0.37, 0.4, Math.sin(i / 6 * TAU) * 0.37); },
  crown: g => { g.cyl(0.21, 0.19, 0.12, 8, '#ffc62e', 0, 0.07, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.cone(0.06, 0.16, 4, '#ffd95e', Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17); g.ico(0.025, i % 2 ? '#e0344a' : '#35a7e0', Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.2); } },
};

/** Smugi: kolory, unoszenie, rozmiar. */
const TRAILS = {
  dust: { col: ['#cda877', '#b98e5c', '#dcc094'], up: 1, size: 0.26, rate: 0.5 },
  leaves: { col: ['#e3c04a', '#c79a2c', '#f2dc85'], up: 3, size: 0.16, rate: 0.8 },
  hearts: { col: ['#ff5f9a', '#ff9cc2', '#ff2f6d'], up: 2, size: 0.24, rate: 0.8 },
  bubbles: { col: ['#f5b52a', '#fff6dd', '#e8920c'], up: 3.4, size: 0.2, rate: 1 },
  snow: { col: ['#ffffff', '#cfeeff', '#9fdcff'], up: 1.8, size: 0.2, rate: 1 },
  toxic: { col: ['#7dff3a', '#38c91c', '#c8ff5e'], up: 2, size: 0.28, rate: 0.9 },
  fire: { col: ['#ffcf2e', '#ff7a12', '#e02a0a'], up: 3.2, size: 0.34, rate: 1.1 },
  volt: { col: ['#5ff2ff', '#ffffff', '#4a7dff'], up: 4.5, size: 0.17, rate: 1.2 },
  cash: { col: ['#ffd23f', '#fff0a0', '#e09a10'], up: 4, size: 0.2, rate: 1.1 },
  rainbow: { col: ['#ff3b3b', '#ff9a2b', '#ffe83b', '#3bdc5a', '#3b9bff', '#a34bff'], up: 0.6, size: 0.34, rate: 1.5 },
};

class HorseModel {
  constructor(look, bandit = false) {
    const l = this.look = cleanLook(look), S = SKINS[l.skin], paint = S.paint(l);
    this.skinMat = S.mat ? S.mat() : new THREE.MeshLambertMaterial({ vertexColors: true });
    this.tick = S.tick; this.phase = Math.random() * 6; this.t = Math.random() * 10; this.spinA = 0;
    const part = p => (x, y, z) => paint(x, y, z, p);
    const add = (parent, g, mat) => { if (!g.p.length) return null; const m = g.mesh(mat); parent.add(m); return m; };
    const grp = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
    this.root = new THREE.Group();
    this.tilt = grp(this.root, 0, 0, 0);
    const lift = (l.leg - 1) * 1.05;
    const B = this.body = grp(this.tilt, 0, lift, 0); this.lift = lift;

    // tułów
    const f = l.fat, g = new GB();
    g.add(loft([[-1.02, 1.32, 0.16, 0.2], [-0.82, 1.32, 0.35 * f, 0.4], [-0.3, 1.24, 0.38 * f, 0.4 * lerp(1, f, 0.6)], [0.3, 1.23, 0.37 * f, 0.41 * lerp(1, f, 0.6)], [0.7, 1.31, 0.33 * lerp(1, f, 0.6), 0.42], [0.96, 1.42, 0.17, 0.26]], 8, 3), part('body'));
    add(B, g, this.skinMat);

    // siodło
    const e = new GB(), top = 1.24 + 0.4 * lerp(1, f, 0.6);
    if (!bandit) {
      e.box(0.8 * f, 0.36, 0.72, shade(l.saddle, -0.25), 0, top - 0.17, -0.02);
      e.box(0.42, 0.12, 0.6, l.saddle, 0, top + 0.05, -0.02); e.box(0.4, 0.2, 0.1, l.saddle, 0, top + 0.13, -0.34); e.box(0.1, 0.18, 0.1, '#e0b23f', 0, top + 0.16, 0.28);
    } else {
      e.box(0.84 * f, 0.1, 0.2, '#3b2413', 0, top - 0.1, 0.35);
      for (const s of [-1, 1]) { const x = s * (0.42 * f + 0.1); e.box(0.09, 0.09, 0.8, '#70777d', x, 1.42, 0.65); e.cyl(0.1, 0.1, 0.2, 7, '#4a5055', x, 1.4, 0.32, Math.PI / 2); e.box(0.08, 0.26, 0.12, '#6b3f1f', x, 1.28, 0.18, 0.3); }
    }
    add(B, e);

    // szyja + głowa
    this.neck = grp(B, 0, 1.46, 0.72); this.neck.rotation.x = -0.9;
    const n = new GB();
    n.add(loft([[-0.16, 0, 0.2, 0.32], [0.4, 0, 0.16, 0.25], [0.98, 0, 0.12, 0.18]], 7, 3), part('neck'));
    add(this.neck, n, this.skinMat);
    const mane = new GB();
    for (let i = 0; i < 6; i++) mane.box(0.09, 0.2, 0.2, i % 2 ? l.mane : shade(l.mane, 0.08), (i % 2 - 0.5) * 0.04, 0.32 - i * 0.026, 0.05 + i * 0.17, 0.25);
    if (bandit) { mane.cyl(0.21, 0.27, 0.16, 7, '#b3261e', 0, 0, 0.74, Math.PI / 2); mane.box(0.2, 0.05, 0.28, '#b3261e', 0, -0.27, 0.72); }
    add(this.neck, mane);

    const H = this.head = grp(this.neck, 0, 0.03, 0.98); H.rotation.x = 1.28; H.scale.setScalar(l.head);
    const h = new GB();
    h.add(loft([[-0.17, 0, 0.11, 0.14], [0.06, 0.01, 0.17, 0.2], [0.42, -0.03, 0.11, 0.13], [0.66, -0.04, 0.115, 0.12], [0.74, -0.05, 0.08, 0.08]], 7, 2), part('head'));
    for (const s of [-1, 1]) h.cone(0.06, 0.22, 4, (x, y, z) => paint(x, y, z, 'head'), s * 0.1, 0.26, -0.08, -0.2, 0, -s * 0.2);
    add(H, h, this.skinMat);
    const x = new GB(), glow = l.skin === 'skeleton' || l.skin === 'lava';
    for (const s of [-1, 1]) {
      x.ico(0.075, glow ? '#ff3a1f' : '#ffffff', s * 0.145, 0.07, 0.12); x.ico(0.045, '#120c0a', s * 0.19, 0.075, 0.15);
      x.box(0.03, 0.03, 0.03, '#120c0a', s * 0.06, 0.03, 0.72);
      if (bandit) x.box(0.05, 0.05, 0.2, '#120c0a', s * 0.15, 0.17, 0.12, 0.25);
    }
    x.box(0.1, 0.12, 0.24, l.mane, 0, 0.22, 0.02, 0.4);
    if (bandit) x.add(loft([[0.3, -0.05, 0.16, 0.18], [0.76, -0.07, 0.14, 0.14]], 7), '#b3261e');
    add(H, x);
    const hat = new GB(); HATS[l.hat](hat);
    const hm = add(H, hat); if (hm) { hm.position.set(0, 0.2, -0.04); hm.rotation.x = -0.15; }

    // ogon
    this.tail = grp(B, 0, 1.52, -0.98);
    const tg = new GB(); tg.add(loft([[-0.95, 0, 0.04, 0.05], [-0.55, 0, 0.13, 0.13], [-0.1, 0, 0.09, 0.09], [0.08, 0, 0.05, 0.05]], 5), l.mane); add(this.tail, tg);

    // nogi
    const up = new GB(), lo = new GB(); // GB maluje przed przesunięciem, więc y liczymy od biodra
    up.add(loft([[-0.1, 0, 0.13, 0.17], [0.3, 0, 0.1, 0.12], [0.58, 0, 0.075, 0.085]], 6, 2), part('leg'), M(0, 0, 0, Math.PI / 2));
    lo.add(loft([[-0.05, 0, 0.075, 0.085], [0.44, 0, 0.055, 0.06]], 6, 3), (x, y, z) => paint(x, y - 0.55, z, 'leg'), M(0, 0, 0, Math.PI / 2));
    lo.cyl(0.075, 0.11, 0.13, 6, part('hoof'), 0, -0.48, 0.02);
    const ug = up.geo(), lg = lo.geo();
    this.legs = [[-1, -0.72], [1, -0.72], [-1, 0.66], [1, 0.66]].map(([s, z]) => {
      const u = grp(this.tilt, s * 0.2 * lerp(1, f, 0.7), 1.09 + lift, z); u.scale.y = l.leg;
      const m = new THREE.Mesh(ug, this.skinMat); m.castShadow = true; u.add(m);
      const lw = grp(u, 0, -0.55, 0), m2 = new THREE.Mesh(lg, this.skinMat); m2.castShadow = true; lw.add(m2);
      return { u, lw };
    });

    // jeździec
    if (!bandit) {
      this.rider = grp(B, 0, top + 0.12, -0.05);
      const r = new GB(), sk = '#e2a679';
      for (const s of [-1, 1]) { r.box(0.17, 0.18, 0.5, '#34466b', s * 0.26 * lerp(1, f, 0.6), 0.02, 0.16, 0.3, 0, 0); r.box(0.14, 0.46, 0.16, '#34466b', s * 0.4 * lerp(1, f, 0.8), -0.24, 0.32); r.box(0.16, 0.12, 0.28, '#4a2a14', s * 0.4 * lerp(1, f, 0.8), -0.48, 0.38); }
      r.box(0.42, 0.52, 0.27, l.rider, 0, 0.32, 0.02, 0.18); r.box(0.44, 0.08, 0.3, '#4a2a14', 0, 0.09, -0.02);
      for (const s of [-1, 1]) { r.box(0.13, 0.42, 0.13, l.rider, s * 0.26, 0.38, 0.2, -0.95); r.box(0.11, 0.11, 0.11, sk, s * 0.2, 0.25, 0.44); }
      r.cyl(0.13, 0.17, 0.09, 6, '#d9433a', 0, 0.6, 0.07); r.box(0.26, 0.27, 0.26, sk, 0, 0.77, 0.09); r.box(0.18, 0.06, 0.05, '#4a2a14', 0, 0.7, 0.235);
      for (const s of [-1, 1]) r.box(0.04, 0.05, 0.03, '#1b1210', s * 0.06, 0.81, 0.225);
      r.cyl(0.32, 0.32, 0.04, 9, '#5a3820', 0, 0.91, 0.08); r.cyl(0.13, 0.17, 0.19, 7, '#6a4527', 0, 1.02, 0.08); r.cyl(0.175, 0.178, 0.04, 7, l.rider, 0, 0.95, 0.08);
      add(this.rider, r);
    }
    // miękki cień pod koniem (widoczny też bez cieni 3D)
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.95, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.scale.set(0.7, 1.3, 1); this.root.add(this.blob);
  }

  /** speed w jednostkach/s; o: { air, spin, lean, pitch, yaw, height, star } */
  update(dt, speed, o = {}) {
    this.t += dt;
    const k = clamp(Math.abs(speed) / 30, 0, 1.3), amp = o.air ? 0.35 : 0.12 + k * 0.72;
    this.phase += dt * (speed > 0.5 ? 5 + k * 13 : 0);
    const run = speed > 0.5 || o.air, ph = this.phase, off = [0, 0.5, 2.7, 3.2];
    this.legs.forEach((L, i) => {
      const s = Math.sin(ph + off[i]), back = i < 2;
      const a = o.air ? (back ? 0.75 : -0.85) : run ? s * amp : 0;
      const b = o.air ? (back ? 0.4 : 1.1) : run ? Math.max(0, Math.cos(ph + off[i])) * amp * 1.5 : 0;
      L.u.rotation.x = damp(L.u.rotation.x, a, 22, dt); L.lw.rotation.x = damp(L.lw.rotation.x, b, 22, dt);
    });
    const bob = run && !o.air ? Math.sin(ph + 0.8) : 0;
    this.body.position.y = this.lift + bob * 0.09 * k;
    this.body.rotation.x = bob * 0.05 * k;
    this.neck.rotation.x = -0.9 + (run ? Math.sin(ph + 1.9) * 0.13 * k + k * 0.24 : Math.sin(this.t * 1.3) * 0.05);
    this.tail.rotation.x = run ? -0.35 + k * 0.2 + Math.sin(ph) * 0.1 : -1.05 + Math.sin(this.t * 2) * 0.08;
    this.tail.rotation.y = Math.sin(this.t * (run ? 7 : 2.2)) * 0.22;
    if (this.rider) { this.rider.position.y = this.riderY ??= this.rider.position.y; this.rider.position.y += Math.max(0, -bob) * 0.12 * k; this.rider.rotation.x = k * 0.2; }
    this.spinA = o.spin ? this.spinA + dt * 13 : damp(this.spinA % TAU > Math.PI ? this.spinA % TAU - TAU : this.spinA % TAU, 0, 10, dt);
    this.tilt.rotation.set(damp(this.tilt.rotation.x, o.pitch || 0, 9, dt), this.spinA + (this.yaw = damp(this.yaw || 0, o.yaw || 0, 8, dt)), damp(this.tilt.rotation.z, o.lean || 0, 8, dt), 'YXZ');
    this.blob.position.y = 0.06 - (o.height || 0); this.blob.visible = (o.height || 0) < 14;
    this.tick?.(this.skinMat, this.t);
    if (o.star !== this.star) { this.star = o.star; if (this.skinMat.emissive && !this.tick) { this.em ??= this.skinMat.emissive.clone(); if (!o.star) this.skinMat.emissive.copy(this.em); } }
    if (o.star && this.skinMat.emissive && !this.tick) this.skinMat.emissive.setHSL((this.t * 1.4) % 1, 0.9, 0.35);
  }

  trail(parts, x, y, z, speed, dt, strong) {
    const T = TRAILS[this.look.fx], c = Math.min(1, speed / 25) * T.rate * (strong ? 2.2 : 1) * dt * 34;
    for (let n = Math.floor(c + Math.random()); n > 0; n--) parts.put(x + rand(-0.4, 0.4), y + 0.15, z + rand(-0.4, 0.4), rand(-1, 1), rand(0.3, 1) * T.up, rand(-1, 1), rand(0.4, 0.9), T.size * (strong ? 1.4 : 1), pick(T.col), this.look.fx === 'dust' ? 0 : 1);
  }
  dispose() { disposeTree(this.root); }
}
