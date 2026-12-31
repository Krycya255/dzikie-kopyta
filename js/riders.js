// Wygląd czterech klas: rycerz, kowboj, samuraj i pirat z głębin, razem z ich bronią.
// Nowa klasa: dopisz ją w CLASS_IDS (data.js), CLASSES (classes.js) i dodaj tu wpis w OUTFITS.
'use strict';

/** Bryła z pierścieni [wysokość, przesunięcie w tył, rx, ry] ustawiona pionowo. */
const upLoft = (g, rings, seg, col, x, y, z, rx = 0, ry = 0, rz = 0) => g.add(loft(rings, seg, 3), col, M(x, y, z, rx, ry, rz).multiply(M(0, 0, 0, -Math.PI / 2)));
const STEEL = '#aab2ba', STEEL2 = '#8b949d', GOLD2 = '#d2a243', LEATHER = '#3a2214';

const OUTFITS = {
  rycerz: {
    skin: '#d99a6c', pants: STEEL2, boots: STEEL, sleeve: STEEL2, glove: STEEL,
    build(r, m, c, H) {
      const dk = shade(c, -0.35);
      for (const s of [-1, 1]) { r.rock(0.15, STEEL, s * 0.29, 0.53, 0.07, [1.15, 0.8, 1.1], 1, 2); r.box(0.2, 0.03, 0.26, GOLD2, s * 0.3, 0.47, 0.07, 0, 0, -s * 0.3); r.ico(0.075, STEEL, s * 0.44 * H, 0.03, 0.37, 1, 2); }
      // tunika z krzyżem na zbroi
      r.box(0.3, 0.46, 0.02, c, 0, 0.32, 0.2, 0.14); r.box(0.06, 0.32, 0.025, '#efe6d2', 0, 0.35, 0.21, 0.14); r.box(0.2, 0.06, 0.025, '#efe6d2', 0, 0.4, 0.215, 0.14); r.box(0.34, 0.5, 0.02, dk, 0, 0.3, -0.14, -0.05);
      // hełm garnczkowy z pióropuszem
      r.cyl(0.155, 0.165, 0.3, 18, STEEL, 0, 0.8, 0.09); r.cyl(0.13, 0.155, 0.05, 18, STEEL2, 0, 0.97, 0.09); r.box(0.25, 0.028, 0.06, '#0d0b0c', 0, 0.84, 0.23); r.box(0.035, 0.27, 0.03, GOLD2, 0, 0.79, 0.255); r.box(0.27, 0.03, 0.03, GOLD2, 0, 0.875, 0.245);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) r.box(0.014, 0.03, 0.012, '#0d0b0c', s * (0.055 + (i % 2) * 0.03), 0.72 + i * 0.022, 0.25); for (let i = 0; i < 8; i++) r.ico(0.075 - i * 0.004, i % 2 ? c : shade(c, 0.12), 0, 1.03 + Math.sin(i * 0.42) * 0.13, 0.1 - i * 0.062, [0.7, 1.1, 1], 1);
      // tarcza na lewym ramieniu
      const S = new GB(), sh = [[-0.24, 0.3], [0.24, 0.3], [0.26, 0], [0.14, -0.28], [0, -0.42], [-0.14, -0.28], [-0.26, 0]]; for (const [k, z, col] of [[1.12, 0, GOLD2], [1, 0.02, dk]]) for (let i = 0; i < 7; i++) { const a = sh[i], b = sh[(i + 1) % 7]; S.tri([0, 0, z + 0.05], [a[0] * k, a[1] * k, z], [b[0] * k, b[1] * k, z], col); S.tri([b[0] * k, b[1] * k, z], [a[0] * k, a[1] * k, z], [0, 0, -0.03], LEATHER); } S.box(0.07, 0.56, 0.03, '#efe6d2', 0, -0.02, 0.07); S.box(0.4, 0.07, 0.03, '#efe6d2', 0, 0.08, 0.07); const o = S.mesh(METAL); o.position.set(0.46, 0.3, 0.2); o.rotation.y = 1.15; o.scale.setScalar(1.25); m.rider.add(o);
    },
    /** Ładownik: kolorowa narzuta na konia. */
    horse(m, l, f, top) { const g = new GB(), c = l.rider, w = 0.42 * f + 0.05; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -0.95 + i * 0.22; if (i > 3 && i < 6) continue; g.box(0.03, 0.78 + (i % 2) * 0.12, 0.225, i % 2 ? c : '#efe6d2', s * (w - Math.abs(z) * 0.06), 1.06, z, 0, 0, s * 0.08); } g.box(w * 1.9, 0.04, 0.6, c, 0, top - 0.06, -0.68); g.box(w * 1.8, 0.05, 0.5, c, 0, top - 0.1, 0.62, 0.1); m.body.add(g.mesh(MATH)); const h = new GB(); h.box(0.17, 0.05, 0.62, STEEL, 0, 0.15, 0.34, 0.22); h.cone(0.035, 0.22, 6, GOLD2, 0, 0.29, 0.2, 0.5); for (const s of [-1, 1]) h.box(0.04, 0.17, 0.34, STEEL2, s * 0.155, 0.02, 0.3, 0, s * -0.16); m.head.add(h.mesh(METAL, 0.8)); },
  },
  kowboj: {
    skin: '#d99a6c', hair: '#3a2416', pants: '#2f3b52', boots: LEATHER, glove: '#4a2f1c',
    build(r, m, c, H) {
      const dk = shade(c, -0.4), hc = '#5a3a20'; r.box(0.1, 0.025, 0.03, '#3a2416', 0, 0.745, 0.222); r.cone(0.05, 0.07, 6, '#3a2416', 0, 0.68, 0.19, Math.PI);
      r.cyl(0.1, 0.16, 0.1, 12, '#a83228', 0, 0.61, 0.08); r.cone(0.11, 0.18, 4, '#a83228', 0, 0.53, 0.19, Math.PI + 0.2); for (const s of [-1, 1]) r.box(0.13, 0.42, 0.03, '#5a3a24', s * 0.13, 0.33, 0.165, 0.14, s * 0.25); r.box(0.4, 0.44, 0.03, '#5a3a24', 0, 0.33, -0.13, -0.04); r.cyl(0.035, 0.035, 0.015, 5, '#ffd95e', 0.12, 0.42, 0.2, Math.PI / 2);
      // rondo kapelusza zawinięte po bokach
      const B = new THREE.CylinderGeometry(0.34, 0.33, 0.025, 26, 1), p = B.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + x * x * 1.15); } r.add(B, hc, M(0, 0.89, 0.08)); r.cyl(0.1, 0.145, 0.19, 14, shade(hc, 0.06), 0, 1.0, 0.08); r.cyl(0.148, 0.15, 0.04, 14, dk, 0, 0.94, 0.08);
      for (const s of [-1, 1]) { r.box(0.05, 0.2, 0.09, LEATHER, s * 0.23, 0, 0.06, 0.25); r.box(0.035, 0.11, 0.05, '#6b3f1f', s * 0.23, 0.11, 0, 0.5); }
      // drugi rewolwer w lewej ręce i zwinięte lasso przy siodle
      const g = new GB(); g.box(0.045, 0.05, 0.32, '#5a6067', 0, 0, 0.16); g.box(0.04, 0.14, 0.06, '#5b3520', 0, -0.07, -0.02, 0.3); const o = g.mesh(METAL); o.position.set(0.2, 0.24, 0.55); m.rider.add(o); m.gun2 = o; const q = new GB(); for (let i = 0; i < 4; i++) q.add(new THREE.TorusGeometry(0.2, 0.022, 6, 18), i % 2 ? '#d9c08a' : '#c9ac72', M(i * 0.025, 0, 0, 0, Math.PI / 2 + (i - 2) * 0.06)); const L = q.mesh(MATH, 1); L.position.set(-0.52 * H, -0.12, -0.25); m.rider.add(L);
    },
    horse() {},
  },
  samuraj: {
    skin: '#e3b48f', pants: '#241f22', boots: '#1d191c', glove: '#26201f',
    build(r, m, c, H) {
      const dk = '#221c1e', lace = i => (i % 2 ? c : dk);
      for (let i = 0; i < 6; i++) { r.box(0.42 - i * 0.012, 0.055, 0.32, lace(i), 0, 0.47 - i * 0.062, 0.05 - i * 0.009, 0.14); r.box(0.425 - i * 0.012, 0.012, 0.325, GOLD2, 0, 0.445 - i * 0.062, 0.05 - i * 0.009, 0.14); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { r.box(0.23, 0.065, 0.3, lace(i), s * (0.3 + i * 0.024), 0.53 - i * 0.062, 0.07, 0, 0, -s * 0.22); r.box(0.2, 0.09, 0.26, lace(i + 1), s * (0.24 * H + i * 0.035), 0.06 - i * 0.075, 0.14, 0.2, 0, s * 0.3); }
      // maska i kabuto ze złotym półksiężycem
      upLoft(r, [[-0.115, -0.015, 0.09, 0.105], [-0.04, -0.012, 0.115, 0.13], [0.0, -0.01, 0.112, 0.125]], 14, '#6e1a18', 0, 0.79, 0.105); r.cone(0.04, 0.09, 6, '#8f2420', 0, 0.775, 0.25, 1.2); r.box(0.11, 0.018, 0.02, '#efe6d2', 0, 0.725, 0.245); for (const s of [-1, 1]) r.cone(0.025, 0.14, 5, '#efe6d2', s * 0.045, 0.74, 0.245, Math.PI * 0.85, 0, s * 1.1);
      r.add(new THREE.SphereGeometry(0.165, 20, 10, 0, TAU, 0, Math.PI / 2), dk, M(0, 0.86, 0.08, 0, 0, 0, [1, 1.05, 1.1])); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; r.box(0.012, 0.16, 0.012, GOLD2, Math.sin(a) * 0.13, 0.95, 0.08 + Math.cos(a) * 0.14, Math.cos(a) * -0.75, 0, Math.sin(a) * 0.75); } r.box(0.27, 0.02, 0.12, dk, 0, 0.875, 0.26, 0.3); r.ico(0.035, GOLD2, 0, 1.04, 0.08, 1, 1);
      for (let i = 0; i < 4; i++) r.add(new THREE.CylinderGeometry(0.19 + i * 0.035, 0.215 + i * 0.038, 0.055, 18, 1, true, Math.PI * 0.32, Math.PI * 1.36), lace(i), M(0, 0.86 - i * 0.05, 0.07));
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 5 * 1.35 + 0.12; r.box(0.045 - i * 0.005, 0.075, 0.018, '#ffd257', s * Math.sin(a) * 0.23, 1.19 - Math.cos(a) * 0.2, 0.25, 0, 0, s * (a + 0.0) + Math.PI / 2 * s); }
      // chorągiew na plecach (sashimono) i pochwa katany
      r.cyl(0.018, 0.018, 1.25, 8, '#2a2022', 0, 1.0, -0.2); const F = new GB(); F.box(0.4, 0.75, 0.015, c, 0.21, 0, 0); F.cyl(0.11, 0.11, 0.022, 20, '#efe6d2', 0.21, 0.08, 0, Math.PI / 2); const fl = F.mesh(MATH); fl.position.set(0, 1.25, -0.2); m.rider.add(fl); r.box(0.05, 0.06, 0.95, '#1a1416', 0.26, 0.06, -0.28, 0.35, 0.2);
    },
    horse(m, l, f, top) { const g = new GB(); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { g.cyl(0.012, 0.012, 0.34, 5, l.rider, s * (0.42 * f), 1.16, -0.95 + i * 0.09); g.ico(0.035, GOLD2, s * (0.42 * f), 0.98, -0.95 + i * 0.09, 1, 1); } g.box(0.74 * f, 0.05, 0.62, '#221c1e', 0, top - 0.04, -0.66); m.body.add(g.mesh(MATH)); },
  },
  pirat: {
    skin: '#7fa39b', pants: '#2c3a3a', boots: '#26302f', glove: '#5f857d',
    build(r, m, c, H) {
      const coat = mixHex(c, '#1f3636', 0.68), sl = '#7fa39b', sd = '#5f857d', bar = ['#c9c6ae', '#a9ae98', '#e0dcc6'];
      // płaszcz obrośnięty pąklami
      for (const s of [-1, 1]) { r.box(0.17, 0.52, 0.035, coat, s * 0.14, 0.3, 0.19, 0.12, s * 0.3); r.box(0.05, 0.48, 0.04, shade(coat, 0.18), s * 0.065, 0.3, 0.215, 0.12); for (let i = 0; i < 4; i++) r.cyl(0.018, 0.018, 0.02, 8, GOLD2, s * 0.09, 0.14 + i * 0.1, 0.225, Math.PI / 2); upLoft(r, [[-0.55, 0.12, 0.17, 0.1], [-0.2, 0.04, 0.17, 0.14], [0.1, 0, 0.13, 0.12]], 9, coat, s * 0.27 * H, 0.05, -0.12, 0, 0, s * 0.12); r.rock(0.13, shade(coat, 0.05), s * 0.27, 0.54, 0.05, [1.2, 0.75, 1.1], 3, 1); }
      for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; r.cone(0.028, 0.04, 6, bar[i % 3], s * (0.2 + hash2(i, 1) * 0.14), 0.05 + hash2(i, 2) * 0.55, 0.12 - hash2(i, 3) * 0.28, 0, 0, -s * 1.3); } r.add(new THREE.CylinderGeometry(0.2, 0.15, 0.2, 14, 1, true, Math.PI * 0.2, Math.PI * 1.6), coat, M(0, 0.66, 0.04));
      // głowa ośmiornicy: wielka potylica, mackowata broda
      r.rock(0.2, (x, y, z) => (hash2(x * 90, y * 90 + z * 50) > 0.86 ? shade(sl, 0.2) : sl), 0, 0.86, 0.02, [0.95, 0.95, 1.2], 2, 3); r.rock(0.16, sl, 0, 0.84, -0.17, [1, 1, 1.1], 5, 2); for (const s of [-1, 1]) { r.ico(0.034, '#f2e6b0', s * 0.066, 0.84, 0.222, 1, 2); r.ico(0.016, '#10181a', s * 0.066, 0.84, 0.25, 1, 1); r.box(0.085, 0.03, 0.05, sd, s * 0.068, 0.88, 0.222, 0.2, 0, -s * 0.3); }
      m.beard = []; for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, T = new GB(), L = 0.34 + (1 - Math.abs(u) * 1.6) * 0.2 + hash2(i, 5) * 0.08; for (let k = 0; k < 7; k++) { const q = k / 7; T.ico(0.043 * (1 - q * 0.65), k % 2 ? sl : sd, Math.sin(q * 3 + i) * 0.035, -q * L, 0.03 + Math.sin(q * 2.6) * 0.07, [1, 1.35, 1], 1); if (k % 2) T.ico(0.014, '#d8b6a6', Math.sin(q * 3 + i) * 0.035, -q * L, 0.065 + Math.sin(q * 2.6) * 0.07, 1, 0); } const o = T.mesh(SLIME, 2); o.position.set(u * 0.25, 0.755, 0.2 - Math.abs(u) * 0.12); m.rider.add(o); m.beard.push(o); }
      // trójgraniasty kapelusz z dwoma rogami jak u kraba
      const hc = '#22282a', B = new THREE.CylinderGeometry(0.36, 0.33, 0.035, 30, 1), p = B.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), d = Math.hypot(x, z); if (d > 0.1) { const k = 0.82 + 0.3 * Math.max(0, Math.cos(a * 3)); p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, p.getY(i) + (1 - Math.max(0, Math.cos(a * 3))) * 0.13); } } r.add(B, hc, M(0, 0.97, 0.04)); r.cyl(0.13, 0.17, 0.16, 14, shade(hc, 0.05), 0, 1.04, 0.03); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) r.cone(0.05 - i * 0.007, 0.13, 6, i % 2 ? '#6c5a4c' : '#83705e', s * (0.2 + i * 0.055), 1.07 + i * i * 0.017, 0.02, 0, 0, -s * (1.25 - i * 0.24)); for (let i = 0; i < 9; i++) r.cone(0.026, 0.035, 6, bar[i % 3], Math.cos(i * 2.1) * 0.16, 1.06 + (i % 3) * 0.03, 0.03 + Math.sin(i * 2.1) * 0.16);
      // lewa ręka to kleszcze kraba, prawa noga to szczudło
      const K = new GB(), k1 = '#a8503a', k2 = '#8b3f2f'; K.rock(0.13, k1, 0, 0, 0, [1, 0.8, 1.3], 4, 2); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.cone(0.075 - i * 0.012, 0.16, 7, i % 2 ? k1 : k2, s * (0.06 + Math.sin(i * 0.8) * 0.05), 0.01, 0.15 + i * 0.085, Math.PI / 2, 0, -s * (0.5 - i * 0.35)); for (let i = 0; i < 5; i++) K.cone(0.022, 0.035, 5, bar[i % 3], (i - 2) * 0.045, 0.1, 0.02 + (i % 2) * 0.05); const o = K.mesh(SLIME, 1); o.position.set(0.23, 0.2, 0.52); o.scale.setScalar(1.35); m.rider.add(o);
      r.cyl(0.035, 0.03, 0.34, 9, '#7a5b3c', -0.44 * H, -0.5, 0.33); r.cyl(0.05, 0.05, 0.05, 10, '#8a7a55', -0.44 * H, -0.34, 0.33);
    },
    horse(m, l, f) { const g = new GB(), bar = ['#c9c6ae', '#a9ae98', '#e0dcc6']; for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, a = hash2(i, 7) * 1.4 - 0.2; g.cone(0.04, 0.05, 6, bar[i % 3], s * Math.cos(a) * 0.39 * f, 1.25 + Math.sin(a) * 0.38, -0.85 + hash2(i, 8) * 1.6, 0, 0, -s * (1.57 - a)); } for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; g.box(0.03, 0.4 + hash2(i, 4) * 0.5, 0.07, i % 3 ? '#2f5a45' : '#3f7a58', s * 0.42 * f, 1.1, -0.8 + i * 0.13, 0, 0, s * 0.1); } m.body.add(g.mesh(MATH)); },
  },
};

/** Buduje jeźdźca na koniu m. Zwraca modele broni trzymanych w prawej ręce. */
function buildRider(m, l, f, top) {
  const O = OUTFITS[l.cls], r = new GB(), a = new GB(), c = l.rider, H = lerp(1, f, 0.7), metal = l.cls === 'rycerz', up = (...q) => upLoft(...q), body = l.cls === 'pirat' ? mixHex(c, '#1f3636', 0.6) : l.cls === 'samuraj' ? '#2b2427' : metal ? STEEL2 : c;
  for (const s of [-1, 1]) {
    up(r, [[-0.02, 0, 0.1, 0.11], [0.26, 0, 0.1, 0.1], [0.5, 0, 0.075, 0.08]], 10, O.pants, s * 0.14 * H, 0.05, 0.02, 1.35, s * 0.75, 0); if (l.cls === 'pirat' && s < 0) { up(r, [[-0.32, 0, 0.055, 0.06], [0.03, 0, 0.08, 0.08]], 8, O.pants, s * 0.44 * H, 0, 0.32); continue; }
    up(r, [[-0.5, 0, 0.05, 0.06], [-0.2, 0, 0.075, 0.085], [0.03, 0, 0.08, 0.08]], 10, O.pants, s * 0.44 * H, 0, 0.32); r.box(0.13, 0.12, 0.3, shade(O.boots, -0.2), s * 0.44 * H, -0.52, 0.38); up(r, [[-0.5, 0, 0.075, 0.08], [-0.2, 0, 0.09, 0.1]], 10, O.boots, s * 0.44 * H, 0, 0.32);
  }
  up(r, [[0, 0, 0.19, 0.14], [0.16, 0, 0.17, 0.125], [0.36, 0, 0.22, 0.16], [0.5, 0, 0.21, 0.13], [0.58, 0, 0.09, 0.08]], 14, body, 0, 0.02, 0, 0.14); r.cyl(0.18, 0.2, 0.09, 14, LEATHER, 0, 0.09, 0.01); r.box(0.09, 0.08, 0.04, '#c9a24a', 0, 0.09, 0.15);
  const arm = O.sleeve || body; up(r, [[-0.3, 0, 0.055, 0.06], [0, 0, 0.075, 0.08]], 10, arm, 0.25, 0.5, 0.07, -0.55, 0, 0.12); up(r, [[-0.28, 0, 0.04, 0.045], [0, 0, 0.055, 0.06]], 10, arm, 0.28, 0.25, 0.22, -1.35, 0, -0.3); if (l.cls !== 'pirat') r.ico(0.06, O.glove, 0.2, 0.2, 0.5, 1, 2);
  if (l.cls === 'kowboj' || l.cls === 'samuraj') {
    r.cyl(0.06, 0.07, 0.14, 12, O.skin, 0, 0.62, 0.07); up(r, [[-0.13, 0.015, 0.065, 0.075], [-0.07, 0, 0.095, 0.115], [0.04, 0, 0.115, 0.13], [0.14, 0.01, 0.105, 0.12], [0.2, 0.015, 0.05, 0.06]], 16, O.skin, 0, 0.79, 0.1); r.cone(0.028, 0.08, 6, shade(O.skin, -0.08), 0, 0.79, 0.235, 0.25);
    for (const s of [-1, 1]) { r.ico(0.017, '#150e0c', s * 0.045, 0.82, 0.215, 1, 1); r.box(0.045, 0.012, 0.015, '#231610', s * 0.047, 0.853, 0.22, 0, 0, s * 0.12); r.ico(0.03, O.skin, s * 0.115, 0.79, 0.09, [0.5, 1, 0.8], 1); } if (O.hair) up(r, [[-0.1, 0.052, 0.09, 0.08], [0.02, 0.042, 0.125, 0.125], [0.14, 0.017, 0.12, 0.13]], 14, O.hair, 0, 0.8, 0.09);
  }
  O.build(r, m, c, H); O.horse(m, l, f, top); m.rider.add(r.mesh(metal ? METAL : MATH, 1));
  up(a, [[-0.27, 0, 0.058, 0.062], [0.02, 0, 0.08, 0.085]], 10, arm, 0, 0, 0); up(a, [[-0.27, 0, 0.042, 0.046], [0, 0, 0.056, 0.06]], 10, arm, 0, -0.25, 0.01, -0.25); a.ico(0.06, O.glove, 0, -0.52, 0.08, 1, 2); m.arm.add(a.mesh(metal ? METAL : MATH, 1));
  const hand = new THREE.Group(), W = {}; hand.position.set(0, -0.53, 0.09); m.arm.add(hand); for (const k of CLASSES[l.cls].weapons) { const g = new GB(); WEAPON_MODELS[k](g); W[k] = g.mesh(METAL, 0.6); W[k].visible = false; hand.add(W[k]); } return W;
}
/** Ostrza leżą wzdłuż +Z, lufy wzdłuż -Y. */
const WEAPON_MODELS = {
  long(g) { g.box(0.05, 0.095, 1.45, '#cfd6dc', 0, 0, 0.9); g.box(0.056, 0.03, 1.2, '#98a2ab', 0, 0, 0.8); g.cone(0.065, 0.2, 4, '#cfd6dc', 0, 0, 1.7, Math.PI / 2, 0, 0); g.box(0.06, 0.42, 0.06, GOLD2, 0, 0, 0.16); g.cyl(0.03, 0.03, 0.3, 9, LEATHER, 0, 0, 0, Math.PI / 2); g.ico(0.05, GOLD2, 0, 0, -0.17, 1, 2); },
  lance(g) { g.cyl(0.03, 0.045, 3.6, 10, (x, y, z) => (Math.floor((z + x * 2 + y * 2) * 3) % 2 ? '#efe6d2' : '#a8322a'), 0, 0, 1.1, Math.PI / 2); g.cone(0.07, 0.4, 8, '#cfd6dc', 0, 0, 3.05, Math.PI / 2); g.cone(0.17, 0.3, 14, STEEL, 0, 0, 0.25, Math.PI / 2); g.box(0.02, 0.3, 0.5, '#a8322a', 0, -0.17, 2.5); },
  gun(g) { g.box(0.05, 0.36, 0.055, '#5a6067', 0, -0.2, 0.06); g.cyl(0.055, 0.055, 0.12, 10, '#474c52', 0, -0.06, 0.05); g.box(0.045, 0.07, 0.17, '#5b3520', 0, 0.02, -0.06, 0.4); },
  shot(g) { for (const s of [-1, 1]) g.cyl(0.035, 0.035, 0.72, 10, '#4a5056', s * 0.036, -0.4, 0.06); g.box(0.08, 0.3, 0.1, '#5b3520', 0, 0.02, 0.02); g.box(0.09, 0.16, 0.08, '#6b4025', 0, -0.32, 0.03); },
  katana(g) { for (let i = 0; i < 9; i++) { const u = i / 9; g.box(0.022, 0.062 - u * 0.012, 0.155, i % 2 ? '#dde4ea' : '#e8eef2', 0, u * u * 0.14, 0.2 + i * 0.14, -u * 0.22); } g.cone(0.03, 0.14, 4, '#e8eef2', 0, 0.16, 1.5, Math.PI / 2 - 0.25); g.cyl(0.085, 0.085, 0.025, 16, GOLD2, 0, 0, 0.11, Math.PI / 2); for (let i = 0; i < 6; i++) g.box(0.04, 0.052, 0.06, i % 2 ? '#1a1416' : '#8f2420', 0, 0, 0.06 - i * 0.058); },
  bow(g) { for (let i = -7; i <= 7; i++) { const u = i / 7; g.box(0.04, 0.05, 0.19, i % 3 ? '#5a2a1c' : '#1d1517', 0, -0.32 + (1 - u * u) * 0.36 - 0.36, u * 1.15 + 0.1, u * 0.62); } g.box(0.008, 0.008, 2.3, '#efe6d2', 0, -0.68 + 0.36, 0.1); g.cyl(0.012, 0.012, 1, 6, '#caa46a', 0, -0.4, 0.06); g.cone(0.03, 0.1, 5, '#cfd6dc', 0, -0.95, 0.06, Math.PI); },
  cutlass(g) { for (let i = 0; i < 8; i++) { const u = i / 8; g.box(0.03, 0.07 + u * 0.05, 0.16, i % 2 ? '#9fb3a6' : '#8aa094', 0, u * u * 0.2, 0.2 + i * 0.13, -u * 0.38); } g.cone(0.06, 0.2, 4, '#9fb3a6', 0, 0.22, 1.27, Math.PI / 2 - 0.5); g.add(new THREE.TorusGeometry(0.12, 0.022, 7, 14, Math.PI), GOLD2, M(0, 0, 0.02, 0, Math.PI / 2, -Math.PI / 2)); g.cyl(0.028, 0.028, 0.22, 9, LEATHER, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) g.cone(0.025, 0.035, 5, '#c9c6ae', 0.02, 0.05, 0.25 + i * 0.16, 0, 0, -1.3); },
  flint(g) { g.cyl(0.035, 0.045, 0.52, 12, '#7d6a3e', 0, -0.32, 0.06); g.cyl(0.062, 0.04, 0.08, 12, GOLD2, 0, -0.58, 0.06); g.box(0.06, 0.3, 0.08, '#4a2f1c', 0, -0.12, 0.02); g.box(0.055, 0.08, 0.2, '#4a2f1c', 0, 0.05, -0.08, 0.6); g.ico(0.045, GOLD2, 0, 0.11, -0.17, 1, 1); g.box(0.03, 0.09, 0.05, '#8a9299', 0.03, 0, 0.12, 0.5); },
};
const SLIME = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }), { scale: 1.8, bump: 0.008, amp: 0.4 }); SLIME.shared = true;
