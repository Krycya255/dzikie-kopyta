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
  ice: { paint: () => (x, y, z) => pick2(['#a9def2', '#d9f4ff', '#7fc4e6'], x, y, z), mat: () => hideMat({ roughness: 0.12, transparent: true, opacity: 0.88, emissive: 0x0b2a3a }) },
  robot: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#e0a020' : Math.abs(Math.sin(z * 7 + y * 3)) < 0.16 ? '#39e0ff' : pick2(['#8e989f', '#a5afb5', '#79838a'], x, y, z)), mat: () => hideMat({ roughness: 0.32, metalness: 0.85 }) },
  skeleton: { paint: () => (x, y, z, p) => (p === 'hoof' || p === 'head' ? '#efe8d4' : (p === 'body' ? (Math.sin(z * 17) > 0.25 && y > 0.98) || y > 1.6 : p === 'leg' ? Math.abs(Math.sin(y * 6)) > 0.45 : Math.sin(z * 22) > 0) ? '#efe8d4' : '#17131a') },
  neon: { paint: () => (x, y, z, p) => (p === 'hoof' ? '#ffffff' : Math.sin(z * 9 + y * 6) > 0.2 ? '#ff2bd0' : '#1cf2e2'), mat: () => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.5, 1.5) }) },
  lava: { paint: () => (x, y, z, p) => { const n = noise2(x * 5 + 20, z * 4 + y * 5 + 7); return p === 'hoof' ? '#ffb01f' : n > 0.62 ? '#ffb01f' : n > 0.5 ? '#ff4a0a' : '#241310'; }, mat: () => hideMat({ emissive: 0x5a1600 }) },
  ghost: { paint: () => (x, y, z) => pick2(['#e8f6ff', '#cfe8ff', '#ffffff'], x, y, z), mat: () => hideMat({ emissive: 0x33506a, transparent: true, opacity: 0.5 }) },
  gold: { paint: () => (x, y, z) => pick2(['#ffcf3f', '#f2b01e', '#ffe07a'], x, y, z), mat: () => hideMat({ roughness: 0.24, metalness: 1, emissive: 0x2a1800 }) },
  galaxy: { paint: () => (x, y, z) => { const h = hash2(x * 97, z * 113 + y * 71); return h > 0.93 ? '#ffffff' : h > 0.86 ? '#ff9ff0' : noise2(x * 3 + 5, z * 2.4 + y * 2) > 0.5 ? '#4b1f8f' : '#160a3d'; }, mat: () => hideMat({ roughness: 0.4, emissive: 0x1a0a3a }) },
  disco: { paint: () => (x, y, z) => pick2(['#ffffff', '#bdbdbd', '#8d8d8d'], x, y, z), mat: () => hideMat({ roughness: 0.2, metalness: 0.7 }), tick: (m, t) => { m.color.setHSL((t * 0.35) % 1, 0.9, 0.6); m.emissive.setHSL((t * 0.35) % 1, 0.9, 0.12); } },
};
const mixHex = (a, b, t) => { const c = new THREE.Color(a); c.lerp(new THREE.Color(b), t); return '#' + c.getHexString(); };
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

/** Broń konia: szabla w zębach, rewolwery i obrzyny po obu bokach siodła. */
function buildWeapons(head, body, f) {
  const st = '#c3cad0', W = {}; let g = new GB();
  g.cyl(0.03, 0.03, 0.3, 8, '#3a2214', 0, 0, 0, Math.PI / 2); g.box(0.05, 0.26, 0.05, '#b58a35', 0, 0, 0.17); g.box(0.035, 0.09, 1.25, st, 0, 0, 0.82); g.cone(0.055, 0.2, 4, st, 0, 0, 1.54, Math.PI / 2); W.sword = g.mesh(METAL); W.sword.position.set(0, -0.12, 0.64); head.add(W.sword);
  const pair = draw => { const o = new THREE.Group(); for (const s of [-1, 1]) { const q = new GB(); draw(q); const m = q.mesh(METAL); m.position.set(s * (0.44 * f + 0.1), 1.45, 0.3); o.add(m); } body.add(o); return o; };
  W.gun = pair(q => { q.box(0.07, 0.08, 0.6, '#5a6067', 0, 0.03, 0.34); q.cyl(0.08, 0.08, 0.17, 8, '#474c52', 0, 0, 0.06, Math.PI / 2); q.box(0.06, 0.26, 0.1, '#5b3520', 0, -0.14, -0.08, 0.4); });
  W.shot = pair(q => { for (const k of [-1, 1]) q.cyl(0.045, 0.045, 0.95, 8, '#4a5056', k * 0.047, 0.03, 0.42, Math.PI / 2); q.box(0.11, 0.09, 0.26, '#6b4025', 0, -0.04, 0.4); q.box(0.09, 0.13, 0.42, '#5b3520', 0, -0.06, -0.2, 0.25); });
  for (const k in W) W[k].visible = false; return W;
}
const MATH = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), { scale: 1.6, bump: 0.008, amp: 0.3 });
const METAL = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.75 }), { scale: 1.6, bump: 0.004, amp: 0.25 });
for (const m of [MATH, METAL]) m.shared = true;

class HorseModel {
  /** mode: false = koń gracza, true = koniobandyta */
  constructor(look, mode = false) {
    const l = this.look = cleanLook(look), S = SKINS[l.skin], paint = S.paint(l), bandit = mode;
    this.skinMat = S.mat ? S.mat() : hideMat();
    this.tick = S.tick; this.phase = Math.random() * 6; this.t = Math.random() * 10; this.spinA = 0;
    const part = p => (x, y, z) => paint(x, y, z, p);
    const add = (parent, g, mat, cr = 1) => { if (!g.p.length) return null; const m = g.mesh(mat || MATH, cr); parent.add(m); return m; };
    const grp = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
    this.root = new THREE.Group();
    this.tilt = grp(this.root, 0, 0, 0);
    const lift = (l.leg - 1) * 1.05;
    const B = this.body = grp(this.tilt, 0, lift, 0); this.lift = lift;
    // tułów
    const f = l.fat, g = new GB();
    g.add(loft([[-1.02, 1.32, 0.16, 0.2], [-0.82, 1.32, 0.35 * f, 0.4], [-0.3, 1.24, 0.38 * f, 0.4 * lerp(1, f, 0.6)], [0.3, 1.23, 0.37 * f, 0.41 * lerp(1, f, 0.6)], [0.7, 1.31, 0.33 * lerp(1, f, 0.6), 0.42], [0.96, 1.42, 0.17, 0.26]], 16, 6), part('body'));
    for (const s of [-1, 1]) { g.add(loft([[-0.42, 0, 0.08, 0.1], [-0.1, 0, 0.17, 0.26], [0.2, 0, 0.16, 0.24], [0.42, 0, 0.06, 0.1]], 10, 3), part('body'), M(s * 0.17 * lerp(1, f, 0.8), 1.22, -0.68, 1.35)); g.add(loft([[-0.4, 0, 0.07, 0.09], [-0.05, 0, 0.13, 0.2], [0.3, 0, 0.08, 0.13]], 10, 3), part('body'), M(s * 0.17 * lerp(1, f, 0.5), 1.22, 0.62, 1.3)); }
    add(B, g, this.skinMat);

    // siodło
    const e = new GB(), top = 1.24 + 0.4 * lerp(1, f, 0.6);
    if (!bandit) {
      e.box(0.8 * f, 0.36, 0.86, l.rider, 0, top - 0.17, -0.02);
      e.box(0.42, 0.12, 0.6, l.saddle, 0, top + 0.05, -0.02); e.box(0.4, 0.2, 0.1, l.saddle, 0, top + 0.13, -0.34); e.box(0.1, 0.18, 0.1, '#e0b23f', 0, top + 0.16, 0.28);
    } else {
      e.box(0.84 * f, 0.1, 0.2, '#3b2413', 0, top - 0.1, 0.35);
      for (const s of [-1, 1]) { const x = s * (0.42 * f + 0.1); e.box(0.09, 0.09, 0.8, '#70777d', x, 1.42, 0.65); e.cyl(0.1, 0.1, 0.2, 7, '#4a5055', x, 1.4, 0.32, Math.PI / 2); e.box(0.08, 0.26, 0.12, '#6b3f1f', x, 1.28, 0.18, 0.3); }
    }
    add(B, e);

    // szyja + głowa
    this.neck = grp(B, 0, 1.46, 0.72); this.neck.rotation.x = -0.9;
    const n = new GB();
    n.add(loft([[-0.16, 0, 0.2, 0.32], [0.4, 0, 0.16, 0.25], [0.98, 0, 0.12, 0.18]], 14, 5), part('neck'));
    add(this.neck, n, this.skinMat);
    const mane = new GB();
    for (let i = 0; i < 26; i++) { const u = i / 25, sd = (i % 3 - 1); mane.cone(0.055, 0.42 - Math.abs(u - 0.5) * 0.2, 4, shade(l.mane, (i % 4) * 0.045 - 0.05), sd * 0.07, 0.33 - u * 0.15 - Math.abs(sd) * 0.05, -0.02 + u * 0.98, -0.55 - hash2(i, 3) * 0.4, 0, -sd * 1.5 - (hash2(i, 7) - 0.5) * 0.5); }
    if (bandit) { mane.cyl(0.21, 0.27, 0.16, 7, '#b3261e', 0, 0, 0.74, Math.PI / 2); mane.box(0.2, 0.05, 0.28, '#b3261e', 0, -0.27, 0.72); }
    add(this.neck, mane);

    const H = this.head = grp(this.neck, 0, 0.03, 0.98); H.rotation.x = 1.28; H.scale.setScalar(l.head);
    const h = new GB();
    h.add(loft([[-0.17, 0, 0.11, 0.14], [0.06, 0.01, 0.17, 0.2], [0.42, -0.03, 0.11, 0.13], [0.66, -0.04, 0.115, 0.12], [0.74, -0.05, 0.08, 0.08]], 14, 5), part('head')); h.add(loft([[-0.12, -0.08, 0.13, 0.13], [0.1, -0.1, 0.12, 0.13], [0.3, -0.08, 0.07, 0.08]], 10, 3), part('head'));
    for (const s of [-1, 1]) h.cone(0.05, 0.22, 7, (x, y, z) => paint(x, y, z, 'head'), s * 0.1, 0.26, -0.08, -0.2, 0, -s * 0.2);
    add(H, h, this.skinMat);
    const x = new GB(), glow = l.skin === 'skeleton' || l.skin === 'lava';
    for (const s of [-1, 1]) {
      x.ico(0.052, glow ? '#ff3a1f' : '#2a1812', s * 0.135, 0.07, 0.13, 1, 2); x.ico(0.013, '#ffffff', s * 0.178, 0.092, 0.152, 1, 1);
      x.ico(0.024, '#120c0a', s * 0.065, 0.005, 0.71, [1, 1.3, 0.8], 1);
      if (bandit) x.box(0.05, 0.05, 0.2, '#120c0a', s * 0.15, 0.17, 0.12, 0.25);
    }
    for (let i = 0; i < 5; i++) x.cone(0.04, 0.3, 4, shade(l.mane, (i % 3) * 0.05), (i - 2) * 0.022, 0.17, 0.1 + (i % 2) * 0.03, 1.9, (i - 2) * 0.15); if (!bandit) { const br = '#3a2214'; for (const z of [0.36, 0.02]) x.add(new THREE.TorusGeometry(z > 0.1 ? 0.135 : 0.19, 0.014, 5, 14), br, M(0, -0.02, z, 0, 0, 0)); for (const s of [-1, 1]) { x.box(0.014, 0.03, 0.36, br, s * 0.158, -0.02, 0.19, 0, s * 0.16); x.ico(0.025, '#c9a24a', s * 0.135, -0.03, 0.36, 1, 1); } }
    if (bandit) x.add(loft([[0.3, -0.05, 0.16, 0.18], [0.76, -0.07, 0.14, 0.14]], 7), '#b3261e');
    add(H, x);
    const hat = new GB(); HATS[l.hat](hat);
    const hm = add(H, hat); if (hm) { hm.position.set(0, 0.2, -0.04); hm.rotation.x = -0.15; }

    // ogon
    this.tail = grp(B, 0, 1.52, -0.98);
    const tg = new GB(); tg.add(loft([[-0.95, 0, 0.04, 0.05], [-0.55, 0, 0.13, 0.13], [-0.1, 0, 0.09, 0.09], [0.08, 0, 0.05, 0.05]], 9, 4), (x, y, z) => shade(l.mane, noise2(x * 30, y * 30 + z * 2) * 0.16 - 0.08)); add(this.tail, tg);

    // nogi
    const up = new GB(), lo = new GB(); // GB maluje przed przesunięciem, więc y liczymy od biodra
    up.add(loft([[-0.1, 0, 0.13, 0.17], [0.3, 0, 0.1, 0.12], [0.58, 0, 0.075, 0.085]], 12, 4), part('leg'), M(0, 0, 0, Math.PI / 2));
    lo.add(loft([[-0.07, 0, 0.05, 0.06], [0, 0, 0.078, 0.09], [0.1, 0, 0.052, 0.06], [0.32, 0, 0.045, 0.052], [0.4, 0, 0.068, 0.075], [0.45, 0, 0.055, 0.065]], 10, 4), (x, y, z) => paint(x, y - 0.55, z, 'leg'), M(0, 0, 0, Math.PI / 2));
    lo.cyl(0.07, 0.108, 0.13, 12, part('hoof'), 0, -0.48, 0.02);
    const ug = up.geo(1.1), lg = lo.geo(0.9);
    this.legs = [[-1, -0.72], [1, -0.72], [-1, 0.66], [1, 0.66]].map(([s, z]) => {
      const u = grp(this.tilt, s * 0.2 * lerp(1, f, 0.7), 1.09 + lift, z); u.scale.y = l.leg;
      const m = new THREE.Mesh(ug, this.skinMat); m.castShadow = true; u.add(m);
      const lw = grp(u, 0, -0.55, 0), m2 = new THREE.Mesh(lg, this.skinMat); m2.castShadow = true; lw.add(m2);
      return { u, lw };
    });

    // broń, skrzydła do szybowania, aura
    if (!mode) {
      this.weapons = buildWeapons(H, B, f);
      this.wings = [-1, 1].map(s => { const w = new GB(), c = shade(l.saddle, -0.3), P = [[0, 0, 0.5], [1.5, 0.35, 0.35], [2.5, 0.1, -0.35], [1.7, 0, -0.55], [0.9, -0.05, -0.7], [0, -0.05, -0.6]].map(p => [p[0] * s, p[1], p[2]]); for (let i = 1; i < P.length - 1; i++) { w.tri(P[0], P[i], P[i + 1], shade(c, i * 0.05)); w.tri(P[0], P[i + 1], P[i], shade(c, i * 0.05)); } for (const i of [1, 2, 3, 4]) { const p = P[i], L = Math.hypot(...p.map((v, k) => v - P[0][k])); const o = new THREE.Object3D(); o.position.set((p[0]) / 2, (p[1]) / 2 + 0.03, (p[2] + 0.5) / 2); o.lookAt(p[0], p[1] + 0.03, p[2]); o.scale.set(0.05, 0.05, L); o.updateMatrix(); w.add(new THREE.BoxGeometry(1, 1, 1), '#3a2214', o.matrix); } const m = w.mesh(MATH); m.position.set(s * 0.3, top - 0.1, -0.1); m.scale.setScalar(0.001); m.visible = false; B.add(m); return m; });
      this.aura = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); this.aura.position.y = 1.35; this.aura.visible = false; this.tilt.add(this.aura);
    }    // miękki cień pod koniem (widoczny też bez cieni 3D)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), softMat({ color: 0x000000, opacity: 0.5 }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.scale.set(0.7, 1.3, 1); this.root.add(this.blob);
  }

  /** speed w jednostkach/s; o: { air, spin, lean, pitch, yaw, height, star } */
  update(dt, speed, o = {}) {
    this.t += dt;
    const k = clamp(Math.abs(speed) / 30, 0, 1.3), amp = o.air ? 0.35 : 0.12 + k * 0.72;
    this.phase += dt * (speed > 0.5 ? 5 + k * 13 : 0);
    const run = speed > 0.5 || o.air, ph = this.phase, off = [0, 0.5, 2.7, 3.2];
    this.legs.forEach((L, i) => {
      const s = Math.sin(ph + off[i]), back = i < 2; if (o.slide) { L.u.rotation.x = damp(L.u.rotation.x, back ? -1.1 : -1.35, 20, dt); L.lw.rotation.x = damp(L.lw.rotation.x, back ? 1.5 : 0.2, 20, dt); return; }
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
    this.spinA = o.spin ? this.spinA + dt * 13 : damp(this.spinA % TAU > Math.PI ? this.spinA % TAU - TAU : this.spinA % TAU, 0, 10, dt);
    this.tilt.rotation.set(damp(this.tilt.rotation.x, o.pitch || 0, 9, dt), this.spinA + (this.yaw = damp(this.yaw || 0, o.yaw || 0, 8, dt)), damp(this.lz || 0, o.lean || 0, 8, dt), 'YXZ'); this.lz = this.tilt.rotation.z;
    // unik: beczka w bok, wślizg albo salto (trik)
    const T = this.tilt.position; T.set(0, 0, 0);
    if (o.roll) { const a = o.roll * TAU * o.rollDir; this.tilt.rotation.z += -a; T.x = -1.2 * Math.sin(a); T.y = 1.2 - 1.2 * Math.cos(a) + Math.sin(o.roll * Math.PI) * 0.5; const c = Math.cos(this.tilt.rotation.y), s = Math.sin(this.tilt.rotation.y); T.z = -T.x * s; T.x *= c; }
    else if (o.trick) { const a = -o.trick * TAU; this.tilt.rotation.x += a; T.y = 1.2 - 1.2 * Math.cos(a); T.z = -1.2 * Math.sin(a); }
    if (o.slide) { T.y -= 0.42; this.tilt.rotation.x -= 0.2; }
    if (this.weapons) {
      for (const k in this.weapons) this.weapons[k].visible = k === o.weapon; const W = this.weapons, sw = o.swing || 0, side = o.side || 1;
      if (sw > 0 && o.weapon === 'sword') { const u = lerp(1, -1, smooth(0.05, 0.75, 1 - sw)) * side; W.sword.rotation.y = u * 1.9; this.neck.rotation.y = u * 0.5; this.neck.rotation.x += 0.25; }
      else { W.sword.rotation.y = damp(W.sword.rotation.y, -1.75 * side, 10, dt); this.neck.rotation.y = damp(this.neck.rotation.y, 0, 12, dt); }
      for (const k of ['gun', 'shot']) { const q = o.weapon === k ? sw * sw : 0; W[k].position.z = -0.22 * q; W[k].rotation.x = -0.06 * q; }
      const g = this.gl = damp(this.gl || 0, o.glide ? 1 : 0, 12, dt); this.wings.forEach((w, i) => { w.visible = g > 0.03; w.scale.setScalar(Math.max(0.001, g)); w.rotation.z = (i ? 1 : -1) * (Math.sin(this.t * 5) * 0.07 + 0.08); });
      this.aura.visible = !!o.aura; if (o.aura) this.aura.material.color.set(o.aura);
    }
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
