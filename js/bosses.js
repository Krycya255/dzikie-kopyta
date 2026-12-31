// Nowe zdarzenia i BOSSOWIE. Boss to zdarzenie z polem boss: true (patrz opis w events.js).
//
// Boss galopuje przed graczem, którego sobie upatrzył. Ataki losuje gospodarz (attacks) i rozsyła
// jako strefy na drodze ('batk'), a każdy gracz sam sprawdza, czy zdążył uciec albo zrobić unik.
'use strict';

Object.assign(EVENTS, {
  noon: {
    name: 'Samo południe', icon: '🕛', hint: 'Wszyscy pojedynkują się naraz. Czekaj na sygnał!', dur: 9,
    plan: C => { const o = C.order.map(r => r.id), p = []; for (let i = 0; i + 1 < o.length; i += 2) p.push([o[i + 1], o[i]]); return { p, sig: r1(rand(1.4, 3.6)) }; },
    start(ev) { ev.p.p.forEach(([a, b], i) => { const r = G.racers.get(a), v = G.racers.get(b); if (r && v && G.canDuel(r) && G.canDuel(v)) G.startDuel({ tg: b, id: 'n' + ev.id + '-' + i, at: ev.t0 + 1, sig: ev.p.sig }, r); }); },
    update() {},
  },
  stampede: {
    name: 'Bizony pod prąd', icon: '🐂', hint: 'Znajdź lukę w stadzie!', dur: 15,
    plan: C => ({ w: [0, 1, 2].map(i => [r1(0.6 + i * 3.6), r1(C.order[0].progress + C.order[0].speed * i * 3.6 + 125), r1(rand(-0.62, 0.62) * C.track.hw)]) }),
    start(ev) {
      const g = new GB(), c = ['#3d2a1e', '#4d3626', '#33231a'];
      g.add(loft([[-1.5, 1.1, 0.35, 0.4], [-0.7, 1.25, 0.6, 0.65], [0.2, 1.5, 0.75, 0.9], [0.9, 1.45, 0.6, 0.75], [1.35, 1.2, 0.35, 0.45]], 12, 4), (x, y, z) => pick2(c, x, y, z)); g.rock(0.52, '#241812', 0, 1.05, 1.55, [0.9, 1.1, 1], 3);
      for (const s of [-1, 1]) { g.cone(0.1, 0.5, 6, '#e6dcc0', s * 0.52, 1.5, 1.5, 0, 0, -s * 0.5); g.ico(0.06, '#ff5a2a', s * 0.3, 1.2, 1.95); for (const z of [-0.95, 0.85]) g.cyl(0.13, 0.1, 1, 7, '#241812', s * 0.38, 0.45, z); }
      const geo = g.geo(1), T = G.world.track, rd = rng(ev.seed); ev.b = [];
      for (const [t, s, gap] of ev.p.w) for (let row = 0; row < 2; row++) for (let lat = -T.hw - 1; lat <= T.hw + 1; lat += 2.3) { const l = lat + rd() * 0.7; if (Math.abs(l - gap) < 3) continue; const o = new THREE.Mesh(geo, MATH); o.castShadow = true; o.visible = false; ev.group.add(o); ev.b.push({ t, s: s + row * 5 + rd() * 2, lat: l, o, ph: rd() * 6 }); }
      Sfx.play('rumble');
    },
    update(ev, L) {
      const T = G.world.track; let near = null;
      for (const b of ev.b) {
        const u = L - b.t; b.o.visible = u > 0 && u < 9; if (!b.o.visible) continue; b.now = b.s - u * 17; const p = T.at(b.now, b.lat), k = L * 11 + b.ph; near = p;
        b.o.position.set(p.x, p.y + Math.abs(Math.sin(k)) * 0.35, p.z); b.o.rotation.set(Math.sin(k) * 0.12, p.h + Math.PI, 0); if (Math.random() < 0.2) G.world.parts.emit(p.x, p.y + 0.3, p.z, rand(-1, 1), 2, rand(-1, 1), 0.8, 0.6, pick(G.world.map.road));
        for (const h of G.mine()) if (h.track === T && h.alt < 1.7 && Math.hypot(h.x - p.x, h.z - p.z) < 1.7) G.hurt(h, 'spin', 'spotkanie ze stadem bizonów');
      }
      if (near && Math.floor(L * 1.5) !== ev.n) { ev.n = Math.floor(L * 1.5); Sfx.at('rumble', near.x, near.z); G.shakeAt(near.x, near.z, 0.4); }
    },
  },
  train: {
    name: 'Pociąg widmo', icon: '🚂', hint: 'Nie wjeżdżaj na czerwone tory!', dur: 17,
    plan: C => ({ c: [0, 1, 2, 3].map(i => { const t = 1.6 + i * 3.4, r = pickRacer(C, 0); return [r1(t), r1(r.progress + r.speed * (t + 1.9) + rand(-6, 16)), Math.random() < 0.5 ? -1 : 1]; }) }),
    start(ev) {
      const g = new GB(), l = new GB(), c = '#2b3138', c2 = '#454e58';
      g.cyl(1.05, 1.05, 4.4, 16, c, 0, 1.9, 1.6, Math.PI / 2); g.cyl(0.35, 0.3, 1.1, 12, c2, 0, 3.3, 3); g.cyl(0.55, 0.36, 0.4, 12, c2, 0, 3.95, 3); g.box(2.3, 2.6, 2, c2, 0, 2.3, -1.6); g.box(2.7, 0.18, 2.5, c, 0, 3.65, -1.6); g.cone(1.2, 1.5, 4, '#6e2b22', 0, 0.75, 4.4, 1.1, Math.PI / 4);
      for (let k = 1; k <= 3; k++) { const z = -1.4 - k * 5.4; g.box(2.4, 2.4, 4.8, k % 2 ? '#4d2a2a' : '#2f4046', 0, 2, z); g.box(2.6, 0.2, 5, c, 0, 3.3, z); for (const s of [-1, 1]) for (let j = -1; j <= 1; j++) l.box(0.06, 0.8, 0.9, '#7dffd2', s * 1.21, 2.3, z + j * 1.5); }
      for (let z = 3; z > -20; z -= 1.8) for (const s of [-1, 1]) g.cyl(0.55, 0.55, 0.2, 14, c2, s * 1.05, 0.55, z, 0, 0, Math.PI / 2); l.ico(0.4, '#d8fff0', 0, 2, 3.95, 1, 1);
      const a = g.geo(0.7), b = l.geo(), T = G.world.track, st = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); ev.geos = [a, b, st];
      ev.c = ev.p.c.map(([t, s, d]) => { const p = T.at(s, 0), o = new THREE.Group(); o.add(new THREE.Mesh(a, METAL), new THREE.Mesh(b, GLOW)); o.visible = false; const z = new THREE.Mesh(st, new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false })); z.scale.set((T.hw + 6) * 2, 1, 4); z.position.set(p.x, p.y + 0.2, p.z); z.rotation.y = p.h; z.visible = false; ev.group.add(o, z); return { t, s, d, p, o, z, bell: 0 }; });
    },
    update(ev, L) {
      const T = G.world.track; for (const c of ev.c) {
        const u = L - c.t; c.z.visible = u > 0 && u < 2.9; c.o.visible = u > 0.9 && u < 4.2; if (!c.z.visible && !c.o.visible) continue; c.z.material.opacity = 0.35 + 0.3 * Math.sin(L * 14); if (u > c.bell * 0.3 && c.bell < 6) { c.bell++; Sfx.at('bell2', c.p.x, c.p.z); } if (!c.horn && u > 0.9) { c.horn = 1; Sfx.at('train', c.p.x, c.p.z); }
        const head = c.d * (58 - (u - 0.9) * 48), hx = Math.cos(c.p.h), hz = -Math.sin(c.p.h); c.o.position.set(c.p.x + hx * head, c.p.y, c.p.z + hz * head); c.o.rotation.y = Math.atan2(-hx * c.d, -hz * c.d); if (c.o.visible) G.world.parts.emit(c.o.position.x, c.p.y + 4.4, c.o.position.z, rand(-1, 1), 4, rand(-1, 1), 1, 0.9, pick(['#9fb8b4', '#5f7370']));
        for (const h of G.mine()) { if (h.track !== T) continue; const ds = G.gap(h.progress, c.s), lt = h.lat * c.d, a = head * c.d - 4.5, b = a + 24.5; if (c.o.visible && Math.abs(ds) < 1.9 && lt > a && lt < b && h.alt < 3.6) G.hurt(h, 'blast', 'potrącenie przez pociąg widmo'); }
      }
    },
    end(ev) { ev.geos.forEach(g => g.dispose()); },
  },
  moon: {
    name: 'Księżycowa grawitacja', icon: '🌕', hint: 'Skacz, szybuj i rób salta', dur: 15, plan: () => ({}), start() {}, update(ev, L) { G.lowG = L < 14 ? 0.36 : 1; }, end() { G.lowG = 1; },
  },
  gold: {
    name: 'Gorączka złota', icon: '💰', hint: 'Zbieraj monety!', dur: 17,
    plan: C => { const o = C.order, a = o[o.length - 1].progress + 40, b = o[0].progress + 420; return { c: Array.from({ length: 60 }, () => [r1(rand(a, b)), r1(rand(-0.9, 0.9) * C.track.hw)]) }; },
    start(ev) { const g = new GB(); g.cyl(0.6, 0.6, 0.14, 18, '#ffc938', 0, 0, 0, Math.PI / 2); g.cyl(0.4, 0.4, 0.17, 18, '#e09f16', 0, 0, 0, Math.PI / 2); ev.geo = g.geo(0.6); ev.c = ev.p.c.map(([s, lat], i) => { const o = new THREE.Mesh(ev.geo, METAL); ev.group.add(o); return { ...G.world.track.at(s, lat), o, d: (i % 12) * 0.12 }; }); Sfx.play('win'); },
    update(ev, L) { const me = G.my(); for (const c of ev.c) { if (c.got) continue; c.o.position.set(c.x, c.y + 0.95 + Math.max(0, 1 - (L - c.d)) ** 2 * 40, c.z); c.o.rotation.y = L * 3 + c.d; c.o.visible = L < 16.5; if (me && me.track === G.world.track && L > c.d + 1 && me.alt < 2 && Math.hypot(me.x - c.x, me.z - c.z) < 1.6 + me.S.magnet) { c.got = true; c.o.visible = false; me.coins++; Sfx.play('coin'); } } },
    end(ev) { ev.geo.dispose(); },
  },
  storm: {
    name: 'Burza piaskowa', icon: '⚡', hint: 'Piorun uderza tam, gdzie świeci krąg', dur: 17,
    plan: C => ({ z: Array.from({ length: 22 }, (_, i) => { const t = 1.5 + i * 0.62, r = pickRacer(C, 0); return [r1(t), r1(r.progress + r.speed * (t + 1.4) + rand(-3, 12)), r1(clamp(r.lat + rand(-4, 4), -C.track.hw, C.track.hw))]; }) }),
    start(ev) { ev.i = 0; ev.bolts = []; Sfx.play('wind'); },
    update(ev, L, dt) {
      G.world.dust = smooth(0, 2, L) * (1 - smooth(14.5, 17, L)); const me = G.my(), W = G.world; if (me) for (let k = 0; k < 3; k++) W.parts.emit(me.x + rand(-16, 16), me.y + rand(0, 6), me.z + rand(-16, 16), 16, rand(-1, 1), 7, 0.7, 0.16, pick(W.map.road)); if (Math.floor(L) !== ev.w) { ev.w = Math.floor(L); Sfx.play('wind', 0.5); }
      while (ev.i < ev.p.z.length && ev.p.z[ev.i][0] <= L) { const [, s, lat] = ev.p.z[ev.i++]; G.addZone({ s, lat, hw: 2.7, hl: 2.7, d: 1.4, dmg: 30, round: true }, 'storm', 'storm'); ev.bolts.push({ at: L + 1.4, ...W.track.at(s, lat) }); }
      ev.bolts = ev.bolts.filter(b => { if (L < b.at) return true; if (!b.o) { const g = new GB(); let x = 0, z = 0; for (let y = 0; y < 60; y += 5) { const nx = rand(-3, 3) * (y / 60 + 0.3), nz = rand(-3, 3) * (y / 60 + 0.3); g.box(0.28, 5.4, 0.28, '#dfeaff', (x + nx) / 2, y + 2.5, (z + nz) / 2, Math.atan2(nz - z, 5), 0, -Math.atan2(nx - x, 5)); x = nx; z = nz; } b.o = new THREE.Mesh(g.geo(), GLOW); b.o.position.set(b.x, b.y, b.z); ev.group.add(b.o); } b.o.visible = Math.random() < 0.7; if (L > b.at + 0.28) { b.o.removeFromParent(); b.o.geometry.dispose(); return false; } return true; });
    },
    end() { G.world.dust = 0; },
  },
  blood: {
    name: 'Krwawy księżyc', icon: '🩸', hint: 'Broń rani prawie dwa razy mocniej', dur: 20, plan: () => ({}), start() { G.moon = true; Sfx.play('ghost'); }, update() {}, end() { G.moon = false; },
  },
});

// ---------------------------------------------------------------------------
/** Macka z segmentów; swing(t) nią porusza. */
function makeTentacle(len, r, col, col2) {
  const root = new THREE.Group(), seg = []; let p = root; const n = 9; for (let i = 0; i < n; i++) { const a = r * (1 - i / n) + 0.05, b = r * (1 - (i + 1) / n) + 0.04, g = new GB(); g.cyl(b, a, len / n * 1.12, 10, (x, y, z) => pick2([col, col2, shade(col, -0.15)], x, y, z), 0, len / n / 2, 0); g.ico(a * 0.28, '#d98aa8', 0, len / n * 0.5, a * 0.85, [1, 1, 0.5], 1); const o = new THREE.Group(); o.position.y = i ? len / n : 0; const m = new THREE.Mesh(g.geo(1), SLIME); m.castShadow = true; o.add(m); p.add(o); seg.push(o); p = o; }
  return { root, swing(t, k = 0.22, c = 0) { seg.forEach((s, i) => { s.rotation.x = c + Math.sin(t * 2.1 - i * 0.6) * k; s.rotation.z = Math.cos(t * 1.6 - i * 0.5) * k; }); } };
}
const SLIME = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }), { scale: 0.7, bump: 0.05, amp: 0.5 }); SLIME.shared = true;

const BOSSES = {
  ash: {
    name: 'Sędzia Popiołów', icon: '⚖️', hint: 'Boss! Strzelaj, tnij i uciekaj z czerwonych pól', style: 'fire', R: 3.4, hpk: 1.1,
    build(B) {
      const H = B.horse = new HorseModel({ coat: '#2b2725', mane: '#ff6a1a', skin: 'ash', head: 1.05, leg: 1.1 }, 'bare'); H.root.scale.setScalar(2.5); B.o.add(H.root);
      const k = new THREE.Group(); k.position.set(0, 1.72, -0.05); H.body.add(k); const g = new GB(), l = new GB(), a = '#34302f', b = '#4b4442', gold = '#8a6a2e';
      const up = (rings, seg, col, x, y, z, rx = 0, ry = 0, rz = 0) => g.add(loft(rings, seg, 3), col, M(x, y, z, rx, ry, rz).multiply(M(0, 0, 0, -Math.PI / 2)));
      up([[-0.1, 0, 0.26, 0.2], [0.2, 0, 0.2, 0.16], [0.55, 0, 0.32, 0.22], [0.75, 0, 0.24, 0.16]], 14, a, 0, 0, 0); g.cyl(0.24, 0.27, 0.1, 14, gold, 0, 0.12, 0); for (let i = 0; i < 3; i++) g.box(0.4 - i * 0.06, 0.05, 0.05, b, 0, 0.32 + i * 0.13, 0.2);
      for (const s of [-1, 1]) { g.rock(0.21, b, s * 0.38, 0.7, 0, [1.2, 0.8, 1.1], 4); g.cone(0.06, 0.34, 6, gold, s * 0.5, 0.86, 0, 0, 0, -s * 0.5); up([[-0.5, 0, 0.09, 0.1], [0, 0, 0.13, 0.13]], 10, a, s * 0.3, 0.05, 0.1, 1.1, s * 0.6); up([[-0.55, 0, 0.1, 0.12], [0, 0, 0.12, 0.12]], 10, b, s * 0.58, -0.2, 0.42); }
      up([[-0.12, 0, 0.12, 0.13], [0.1, 0, 0.16, 0.18], [0.28, 0, 0.13, 0.14], [0.36, 0, 0.04, 0.05]], 14, a, 0, 0.96, 0.03); for (let i = 0; i < 7; i++) { const q = (i / 6 - 0.5) * 2.6; g.cone(0.035, 0.36, 5, gold, Math.sin(q) * 0.15, 1.32, 0.03 + Math.cos(q) * 0.1, Math.cos(q) * 0.2, 0, -Math.sin(q) * 0.5); }
      l.box(0.2, 0.03, 0.03, '#ff7a1a', 0, 0.99, 0.2); for (let i = 0; i < 12; i++) l.box(0.02, 0.1 + hash2(i, 1) * 0.12, 0.02, '#ff5a12', (hash2(i, 2) - 0.5) * 0.4, 0.2 + hash2(i, 3) * 0.45, 0.215, 0, 0, hash2(i, 4) * 2);
      for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * 0.8, h = 1 + hash2(i, 6) * 0.7; g.box(0.12, h, 0.03, i % 2 ? '#3a1512' : '#27100f', x, 0.75 - h / 2, -0.24 - h * 0.18, 0.35, 0, 0); }
      k.add(g.mesh(METAL, 0.9), new THREE.Mesh(l.geo(), GLOW)); B.arm = new THREE.Group(); B.arm.position.set(-0.42, 0.66, 0.02); k.add(B.arm); const h = new GB(), e = new GB(); h.cyl(0.09, 0.1, 0.6, 10, b, 0, -0.28, 0); h.cyl(0.035, 0.035, 2.1, 8, '#2a1c14', 0, -0.55, 0.55, Math.PI / 2); h.cyl(0.3, 0.3, 0.85, 14, '#3c3634', 0, -0.55, 1.55, 0, 0, Math.PI / 2); for (const s of [-1, 1]) h.cyl(0.34, 0.34, 0.12, 14, gold, s * 0.36, -0.55, 1.55, 0, 0, Math.PI / 2); for (let i = 0; i < 7; i++) e.box(0.02, 0.02, 0.3, '#ff7a1a', (i - 3) * 0.08, -0.25, 1.55); B.arm.add(h.mesh(METAL, 0.8), new THREE.Mesh(e.geo(), GLOW));
    },
    anim(B, dt, sp) { B.horse.update(dt, Math.max(14, sp)); const a = B.act; B.arm.rotation.x = a > 0 ? lerp(-2.7, 0.35, smooth(0.35, 0.05, a)) : damp(B.arm.rotation.x, -1.3 + Math.sin(B.t * 2) * 0.1, 5, dt); for (let i = 0; i < 2; i++) G.world.parts.emit(B.x + rand(-1.5, 1.5), B.y + rand(1, 7), B.z + rand(-1.5, 1.5), rand(-1, 1), rand(1, 4), rand(-1, 1), 0.9, 0.2, pick(['#ff7a1a', '#ff5a12', '#3a3533'])); },
    attacks: { sweep: (f, T) => { const s = Math.abs(f.lat) > 1 ? Math.sign(f.lat) : Math.random() < 0.5 ? -1 : 1; return [{ s: f.at(1.2), lat: s * T.hw / 2, hw: T.hw / 2 + 0.4, hl: 5, d: 1.2 }]; }, slam: f => [0, 1, 2].map(i => ({ s: f.at(1.15 + i * 0.45), lat: f.lat + rand(-1.5, 1.5), hw: 3, hl: 3, d: 1.15 + i * 0.45, round: 1 })), wave: (f, T) => [{ s: f.at(1) + 48, lat: 0, hw: T.hw + 2, hl: 0.9, d: 1, v: -13, life: 3, jump: 1 }] },
  },
  dreamer: {
    name: 'Ta, Która Śni pod Saloonem', icon: '👁️', hint: 'Boss! Nie daj się złapać mackom ani spojrzeniu', style: 'deep', R: 4.2, hpk: 1,
    build(B) {
      const g = new GB(), e = new GB(), c = ['#4a2a52', '#63386a', '#38203f']; g.rock(3, (x, y, z) => pick2(c, x, y, z), 0, 0, 0, [1.1, 0.95, 1], 6, 4); for (let i = 0; i < 26; i++) { const a = hash2(i, 1) * TAU, q = hash2(i, 2) * 2 - 1, k = Math.sqrt(1 - q * q), x = Math.cos(a) * k * 2.75, y = q * 2.3, z = Math.sin(a) * k * 2.5; if (z > 1.4 && Math.hypot(x, y) < 1.7) continue; const r = 0.16 + hash2(i, 3) * 0.3; g.ico(r, '#e9dcc0', x, y, z, 1, 2); g.ico(r * 0.55, '#8f1a10', x * 1.06, y * 1.06, z * 1.06, 1, 1); g.ico(r * 0.28, '#0c0508', x * 1.12, y * 1.12, z * 1.12, 1, 1); }
      for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; g.cone(0.13, 0.62, 6, '#d9cfae', Math.cos(a) * 1.65, Math.sin(a) * 1.65, 2.5, 1.2 * Math.sin(a), 1.2 * -Math.cos(a), 0); } B.o.add(B.core = new THREE.Group()); B.core.position.y = 6.2; B.core.add(g.mesh(SLIME, 1.1));
      const w = new GB(); w.ico(1.45, '#e8dcc4', 0, 0, 0, 1, 4); B.eye = new THREE.Group(); B.eye.position.z = 1.95; B.eye.add(w.mesh(SLIME, 2)); e.cyl(0.72, 0.72, 0.1, 24, '#ffae1f', 0, 0, 1.28, Math.PI / 2); e.cyl(0.6, 0.6, 0.12, 24, '#e04a12', 0, 0, 1.31, Math.PI / 2); const pu = new GB(); pu.cyl(0.4, 0.4, 0.14, 20, '#050203', 0, 0, 1.36, Math.PI / 2, 0, 0); pu.box(0.16, 1.05, 0.05, '#050203', 0, 0, 1.4); B.eye.add(new THREE.Mesh(e.geo(), GLOW), pu.mesh(SLIME)); B.core.add(B.eye);
      B.tn = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU, t = makeTentacle(6.2 + (i % 3), 0.62, c[i % 3], c[(i + 1) % 3]); t.root.position.set(Math.cos(a) * 1.9, -1.5, Math.sin(a) * 1.8); t.root.rotation.order = 'YXZ'; t.root.rotation.set(2.45, Math.PI / 2 - a, 0); t.ph = i; B.core.add(t.root); return t; });
    },
    anim(B, dt) { B.core.position.y = 6.2 + Math.sin(B.t * 1.4) * 0.5; B.core.rotation.y = Math.PI; for (const t of B.tn) t.swing(B.t * (B.act > 0 ? 2.2 : 1) + t.ph, B.act > 0 ? 0.32 : 0.2, -0.05); const m = G.my(); if (m) { const a = Math.atan2(m.x - B.x, m.z - B.z) - B.o.rotation.y - Math.PI; B.eye.rotation.y = damp(B.eye.rotation.y, clamp(angDiff(a, 0), -0.7, 0.7), 5, dt); B.eye.rotation.x = 0.2; } if (Math.random() < 0.6) G.world.parts.emit(B.x + rand(-3, 3), B.y + rand(1, 8), B.z + rand(-3, 3), 0, -3, 0, 0.8, 0.25, pick(['#8a4a96', '#3b1c45', '#b45cff'])); },
    attacks: { grasp: (f, T) => Array.from({ length: 6 }, (_, i) => ({ s: f.at(1.25) + rand(-4, 9), lat: i ? rand(-1, 1) * T.hw : f.lat, hw: 2.1, hl: 2.1, d: 1.25 + i * 0.07, round: 1 })), gaze: (f, T, p2) => (p2 ? [f.lat, f.lat > 0 ? f.lat - 5.5 : f.lat + 5.5] : [f.lat]).map(lat => ({ s: f.at(1.2) + 6, lat, hw: 1.7, hl: 21, d: 1.2 })), wall: (f, T) => { const gap = rand(-0.7, 0.7) * T.hw, a = -T.hw - 1, b = T.hw + 1; return [[a, gap - 2.2], [gap + 2.2, b]].filter(q => q[1] - q[0] > 1).map(([x, y]) => ({ s: f.at(1.45), lat: (x + y) / 2, hw: (y - x) / 2, hl: 2.6, d: 1.45 })); } },
  },
  beast: {
    name: 'Wielebny Bestia', icon: '🦌', hint: 'Boss! Przeskakuj fale wycia i przetaczaj się pod pazurami', style: 'beast', R: 3.6, hpk: 1.05,
    build(B) {
      const H = B.horse = new HorseModel({ coat: '#2c2420', mane: '#120d0b', skin: 'beast', head: 1.35, leg: 1.35, fat: 1.15 }, 'bare'); H.root.scale.setScalar(2.45); B.o.add(H.root); const g = new GB(), bn = '#cbbd9c';
      const br = (x, y, z, dx, dy, dz, len, r, dep, s) => { const n = 4; for (let i = 0; i < n; i++) { const ex = x + dx * len / n, ey = y + dy * len / n, ez = z + dz * len / n, o = new THREE.Object3D(); o.position.set((x + ex) / 2, (y + ey) / 2, (z + ez) / 2); o.lookAt(ex, ey, ez); o.updateMatrix(); const rr = r * (1 - i / n * 0.5); g.add(new THREE.CylinderGeometry(rr * 0.8, rr, len / n * 1.2, 7), shade(bn, -i * 0.04), o.matrix.multiply(M(0, 0, 0, Math.PI / 2))); x = ex; y = ey; z = ez; dx += s * (hash2(i, dep) - 0.35) * 0.4; dy += 0.16; if (dep && i > 0) br(x, y, z, dx * 0.4 + s * (i % 2 ? 0.5 : -0.2), 0.8, i % 2 ? 0.4 : -0.3, len * 0.42, rr * 0.6, dep - 1, s); } };
      for (const s of [-1, 1]) br(s * 0.1, 0.2, 0, s * 0.75, 0.6, -0.25, 1.15, 0.05, 2, s); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.cone(0.016, 0.1, 4, '#efe6cc', s * 0.085, -0.13, 0.32 + i * 0.045, Math.PI); H.head.add(g.mesh(MATH, 0.9));
      const r = new GB(); for (let i = 0; i < 22; i++) { const u = i / 21; r.cone(0.09, 0.6 + hash2(i, 2) * 0.4, 5, i % 3 ? '#191311' : '#2c2420', (hash2(i, 5) - 0.5) * 0.34, 1.95 - Math.abs(u - 0.6) * 0.5, u * 1.7 - 0.95, -1.1); } r.cyl(0.42, 0.5, 0.16, 16, '#efe9dc', 0, 1.72, 0.86, 1.05); r.box(0.16, 0.05, 0.12, '#141012', 0, 1.5, 1.24, 1.05); for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; r.box(0.24, 0.9 + hash2(i, 8) * 0.4, 0.03, '#171214', s * 0.45, 1.05, (Math.floor(i / 2) / 4 - 0.5) * 1.3, 0, Math.PI / 2, s * 0.1); } H.body.add(r.mesh(MATH, 0.8));
    },
    anim(B, dt, sp) { B.horse.update(dt, Math.max(18, sp), { height: 0 }); const a = B.act; B.jy = a > 0 && B.kind === 'leap' ? Math.sin(clamp(1 - a / 1.2, 0, 1) * Math.PI) * 9 : 0; B.horse.neck.rotation.x += a > 0 ? -0.35 : 0; if (Math.random() < 0.5) G.world.parts.emit(B.x, B.y + 6, B.z, rand(-1, 1), 0, rand(-1, 1), 0.7, 0.2, '#8f1210'); },
    attacks: { leap: f => [{ s: f.at(1.2), lat: f.lat * 0.6, hw: 5.4, hl: 5.4, d: 1.2, round: 1 }], claws: (f, T) => { const d = Math.random() < 0.5 ? 1 : -1; return [-1, 0, 1].map((k, i) => ({ s: f.at(1 + i * 0.36), lat: k * d * T.hw * 0.66, hw: T.hw * 0.34, hl: 6, d: 1 + i * 0.36 })); }, howl: (f, T, p2) => (p2 ? [0, 1] : [0]).map(i => ({ s: f.at(1) + 44 + i * 24, lat: 0, hw: T.hw + 2, hl: 0.9, d: 1, v: -14, life: 4, jump: 1 })) },
  },
};
for (const id in BOSSES) EVENTS['boss_' + id] = { ...BOSSES[id], boss: true, dur: 46, plan: C => ({ f: C.order[0].id }), start: ev => G.bossStart(ev, id), update: (ev, L, dt) => G.bossUpdate(ev, L, dt), end: () => { G.boss = null; if (G.world) G.world.lamp.intensity = 0; if (G.state === 'race') Sfx.song = 'race'; } };
const BOSS_KEYS = Object.keys(EVENTS).filter(k => EVENTS[k].boss), EVENT_KEYS = Object.keys(EVENTS).filter(k => !EVENTS[k].boss);

Object.assign(G, {
  bossStart(ev, id) {
    const D = BOSSES[id], T = this.world.track, f = this.racers.get(ev.p.f) || this.order()[0], B = this.boss = { ev, id, D, name: D.name, R: D.R, focus: f.id, o: new THREE.Group(), alive: true, t: 0, act: 0, next: 3.2, s: f.progress + 90, lat: 0, dmg: new Map(), by: null };
    B.max = B.hp = Math.round((300 + 75 * this.racers.size) * D.hpk); D.build(B); ev.group.add(B.o); const p = T.at(B.s, 0); Object.assign(B, { x: p.x, y: p.y, z: p.z, vx: 0, vz: 0 }); Sfx.song = 'boss'; HUD.boss(B); this.prompt(D.name.toUpperCase());
  },
  bossUpdate(ev, L, dt) {
    const B = this.boss; if (!B || B.ev !== ev) return; const T = this.world.track; B.t += dt; if (B.act > 0) B.act -= dt;
    let f = this.racers.get(B.focus); if (!f || f.fin !== null || f.track !== T) f = this.order().find(r => r.fin === null && r.track === T) || f; if (!f) return;
    if (B.alive) {
      const leave = L > 42, want = f.progress + (leave ? 260 : 21 + Math.sin(B.t * 0.7) * 5), s0 = B.s; B.s = damp(B.s, want, Math.abs(want - B.s) > 60 ? 3 : 1.7, dt); B.lat = damp(B.lat, Math.sin(B.t * 0.55) * T.hw * 0.55, 2, dt); B.sp = (B.s - s0) / Math.max(dt, 0.001);
      if (leave && !B.gone) { B.gone = true; HUD.toast(B.name + ' znika w mroku'); }
      if (Net.isHost && !leave) { B.next -= dt; if (B.next <= 0) this.bossAttack(B); }
    } else { B.dead += dt; B.sp = 0; B.o.position.y -= dt * 2.6; B.o.rotation.z += dt * 0.35; const k = B.dead; for (let i = 0; i < 5; i++) this.world.parts.put(B.x + rand(-3, 3), B.y + rand(0, 8), B.z + rand(-3, 3), rand(-3, 3), rand(3, 10), rand(-3, 3), 1.1, 0.4, pick(['#ffb01f', '#ff5a12', '#ffffff', '#6b0b0a'])); if (k > 2.6) ev.t0 = -1e6; return; }
    const p = T.at(B.s, B.lat); if (dt > 0) { B.vx = damp(B.vx, (p.x - B.x) / dt, 6, dt); B.vz = damp(B.vz, (p.z - B.z) / dt, 6, dt); } B.x = p.x; B.y = p.y; B.z = p.z; B.jy = 0; B.D.anim(B, dt, clamp(B.sp, 0, 45)); B.o.position.set(p.x, p.y + B.jy, p.z); B.o.rotation.y = p.h; const l = this.world.lamp, bk = B.id === 'dreamer' ? 5 : 4; l.color.set({ ash: '#ff7a2a', dreamer: '#b06aff', beast: '#ff4a3a' }[B.id]); l.position.set(p.x - p.tx * bk + p.tz * 5, p.y + 9, p.z - p.tz * bk - p.tx * 5); l.intensity = 420 + Math.sin(B.t * 9) * 50; if (Math.random() < 0.004) Sfx.at('roar', B.x, B.z);
  },
  /** Tylko gospodarz: losuje cel i atak. */
  bossAttack(B) {
    const T = this.world.track, l = this.order().filter(r => r.fin === null && r.track === T && !r.duel && Math.abs(r.progress - B.s) < 170), hum = l.filter(r => !r.bot), f = hum.length && Math.random() < 0.6 ? pick(hum) : pick(l.length ? l : this.order()); if (!f) return;
    const p2 = B.hp < B.max / 2, k = pick(Object.keys(B.D.attacks).filter(q => q !== B.kind)), z = B.D.attacks[k]({ lat: f.lat, at: d => f.progress + f.speed * d }, T, p2).map(q => { const o = {}; for (const n in q) o[n] = Math.round(q[n] * 100) / 100; return o; });
    B.next = p2 ? rand(2, 2.8) : rand(2.9, 3.9); const m = { t: 'batk', f: f.id, k, z }; Net.broadcast(m); this.onBossMsg(m);
  },
  onBossMsg(m) {
    const B = this.boss; if (!B) return;
    if (m.t === 'bdead') { if (B.alive) this.bossDie(B, m.by); return; }
    if (!B.alive || !Array.isArray(m.z)) return; B.focus = m.f; B.act = 1.2; B.kind = m.k; Sfx.at('roar', B.x, B.z); for (const z of m.z.slice(0, 10)) if (z && ['s', 'lat', 'hw', 'hl', 'd'].every(k => isNum(z[k]))) this.addZone({ ...z, dmg: 32 }, 'boss', B.D.style);
  },
  bossDamage(r, d) { if (this.boss?.alive) this.act({ k: 'bhit', r: r.id, d: Math.round(d * r.S.boss) }); },
  onBossHit(a, r) {
    const B = this.boss; if (!B?.alive || !isNum(a.d)) return; const d = clamp(a.d, 0, 260); B.hp = Math.max(1, B.hp - d); B.dmg.set(r.id, (B.dmg.get(r.id) || 0) + d);
    const mine = r.id === this.me; if (mine || Math.random() < 0.4) FloatText.add(String(d), mine ? '#ffd95e' : '#d0ab87', B.x + rand(-2, 2), B.y + 5 + rand(0, 3), B.z, mine ? 2.2 : 1.4); if (mine) { this.addStyle(25, 'Cios w bossa'); HUD.marker(); }
    B.raw = (B.raw ?? B.max) - d; if (Net.isHost && B.raw <= 0) { const m = { t: 'bdead', by: r.id }; Net.broadcast(m); this.onBossMsg(m); }
  },
  bossDie(B, by) {
    B.alive = false; B.hp = 0; B.dead = 0; for (const z of this.zones) if (z.by === 'boss') disposeTree(z.o); this.zones = this.zones.filter(z => z.by !== 'boss'); Sfx.play('roar'); Sfx.play('victory'); this.shake = 1; HUD.felled(B.name);
    const top = [...B.dmg.entries()].sort((a, b) => b[1] - a[1]); top.forEach(([id], i) => { const r = this.racers.get(id); if (!r?.owned || r.fin !== null) return; r.boost = Math.max(r.boost, i ? 2 : 3); if (id === this.me) { r.coins += i ? 8 : 14; this.addStyle(i ? 300 : 500, i ? 'Boss pokonany' : 'Pogromca bossa'); } }); const t = this.racers.get(top[0]?.[0]); if (t) HUD.toast('Najwięcej obrażeń: ' + t.name);
  },
});
