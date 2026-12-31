// CHAOTYCZNE ZDARZENIA. Każde zdarzenie to jeden wpis w EVENTS:
//
//   name, icon, hint   - co widzi gracz na banerze
//   dur                - czas trwania w sekundach
//   plan(C)            - liczy TYLKO gospodarz: losuje parametry i zwraca zwykłe dane (idą przez sieć).
//                        C.order = konie, C.near(k) = wolne miejsce do k metrów przed losowym koniem
//   start(ev)          - każdy gracz: buduje modele, dodaje je do ev.group
//   update(ev, L, dt)  - każdy gracz, co klatkę; L = sekundy od początku zdarzenia
//   end(ev)            - sprzątanie dodatkowych rzeczy (ev.group usuwa się samo)
//
// Ataki "celowane" zapisują id konia i odchylenie, a miejsce liczy aim() w chwili ostrzeżenia.
// Trafienia sprawdzaj tylko dla G.mine(), np. G.hurt(r, 'spin', 'opis', obrażenia).
// Rodzaje trafień: 'spin' (bączek), 'blast' (wybuch), 'twist' (tornado), 'trip' (potknięcie), 'burn'.
// Test: w lobby zaznacz "Tryb testowy" i podczas meczu wciśnij T.
'use strict';

/** Losowy koń, z lekką przewagą dla tych na czele. */
function pickRacer(C, bias = 0) { const l = C.order; return l[Math.floor(Math.pow(Math.random(), 1 + bias) * l.length)]; }
/** Gdzie ten koń będzie za t sekund (plus odchylenie w przód i w bok). */
function aim(id, t, f = 0, l = 0) { const r = G.racers.get(id); if (!r || Hell.is(r.x) || r.duel || r.lifted) return null; const s = Math.sin(r.h), c = Math.cos(r.h), x = r.x + r.vx * t + s * f + c * l, z = r.z + r.vz * t + c * f - s * l; return { x, z, y: Land.y(x, z), h: r.h, r }; }
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const land = h => !Hell.is(h.x) && !h.lift && !h.duel;

const EVENTS = {
  ufo: {
    name: 'Porwanie przez UFO', icon: '🛸', hint: 'Uciekaj ze światła!', dur: 17,
    plan: C => ({ ids: times(3, () => [pickRacer(C).id, Math.round(rand(0, 6) * 10) / 10]) }),
    start(ev) {
      const g = new GB(), l = new GB(); g.cyl(2.2, 5.2, 1.2, 28, '#8fa0ab', 0, 0.6, 0); g.cyl(5.2, 2.4, 1, 28, '#5d6d79', 0, -0.5, 0); g.cyl(5.35, 5.35, 0.25, 28, '#3c4852', 0, 0, 0);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; l.ico(0.36, ['#ffe14d', '#ff5fa2', '#7dffb2'][i % 3], Math.cos(a) * 4.4, 0.45, Math.sin(a) * 4.4); } l.ico(1.9, '#4fae86', 0, 1.4, 0, [1, 0.8, 1], 3);
      ev.ship = new THREE.Group(); ev.ship.add(g.mesh(METAL, 0.6), new THREE.Mesh(l.geo(), GLOW)); ev.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 4.2, 15, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#8dffc4', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ev.beam.position.y = -7.8; ev.ship.add(ev.beam);
      ev.ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 4.2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8dffc4', transparent: true, opacity: 0.8 })); ev.group.add(ev.ship, ev.ring); const t = G.racers.get(ev.p.ids[0][0]) || G.order()[0]; ev.x = t.x + 60; ev.z = t.z + 60; ev.y = t.y + 60;
    },
    update(ev, L, dt) {
      const seg = clamp(Math.floor((L - 1.2) / 5), 0, 2), u = L - 1.2 - seg * 5, r = G.racers.get(ev.p.ids[seg][0]), leaving = L > 16, ok = r && !Hell.is(r.x) && !r.duel && !leaving;
      if (ok) { const lifted = r.lifted, k = lifted ? 14 : u > 2.2 ? 1.6 : 3; ev.x = damp(ev.x + (lifted ? 0 : r.vx * dt), r.x, k, dt); ev.z = damp(ev.z + (lifted ? 0 : r.vz * dt), r.z, k, dt); ev.gy = damp(ev.gy ?? r.y, r.y - r.alt, 5, dt); ev.y = damp(ev.y, ev.gy + 15, 3, dt); } else ev.y += dt * (leaving ? 60 : 3);
      const hot = ok && u > 1.7 && u < 3.1; ev.ship.position.set(ev.x, ev.y, ev.z); ev.ship.rotation.y = L * 1.6; ev.ship.rotation.z = Math.sin(L * 2) * 0.09; ev.ring.position.set(ev.x, Land.y(ev.x, ev.z) + 0.3, ev.z); ev.ring.visible = ok && u > 0.6; ev.beam.visible = ok && u > 1; ev.beam.material.opacity = hot || r?.lifted ? 0.2 : 0.08 + Math.sin(L * 22) * 0.03; ev.ring.material.color.set(hot ? '#ff5f5f' : '#8dffc4');
      if (Math.floor(L * 2.5) !== ev.beep && ok) { ev.beep = Math.floor(L * 2.5); Sfx.at('ufo', ev.x, ev.z); }
      if (ok && u > 2.4 && ev.w !== seg) { ev.w = seg; for (const h of G.mine()) if (Math.hypot(h.x - ev.x, h.z - ev.z) < 6) G.threat(h, 0.6); }
      if (ok && u >= 3 && ev.done !== seg) { ev.done = seg; Sfx.at('boost', ev.x, ev.z); for (const h of G.mine()) if (land(h) && !G.safe(h) && Math.hypot(h.x - ev.x, h.z - ev.z) < 3.6) { if (G.iframe(h)) { G.onPerfect(h); continue; } const a = ev.p.ids[seg][1], s = G.world.spot(clamp(h.x + Math.sin(a) * 90, -360, 360), clamp(h.z + Math.cos(a) * 90, -360, 360), 3); h.lift = { t: 0, d: 2.6, x0: h.x, z0: h.z, x1: s.x, z1: s.z }; h.grind = null; Sfx.at('neigh', h.x, h.z); G.act({ k: 'say', r: h.id, m: 'porwanie przez UFO' }); } }
    },
  },

  meteor: {
    name: 'Deszcz meteorytów', icon: '☄️', hint: 'Omijaj czerwone kręgi', dur: 17,
    plan: C => ({ m: times(38, i => [r1(1 + i * 0.36), pickRacer(C).id, r1(rand(-10, 16)), r1(rand(-16, 16))]) }),
    start(ev) { const g = new GB(); g.rock(1.5, (x, y) => (y > 0.4 ? '#ff7a12' : '#4a332c'), 0, 0, 0, [1, 1, 1], 5, 2); ev.geo = g.geo(); ev.i = 0; ev.list = []; },
    update(ev, L) {
      const W = G.world; while (ev.i < ev.p.m.length && ev.p.m[ev.i][0] <= L) { const [, id, f, l] = ev.p.m[ev.i++], p = aim(id, 1.7, f, l); if (!p) continue; const o = new THREE.Mesh(ev.geo, GLOW), m = { ...p, o, t: L }; ev.group.add(o); ev.list.push(m); G.addZone({ x: p.x, z: p.z, r: 3.6, d: 1.8, dmg: 26, msg: 'trafienie meteorytem', done: () => { m.end = 1; o.removeFromParent(); W.explode(p.x, p.y, p.z, 1.1); Sfx.at('boom', p.x, p.z); G.shakeAt(p.x, p.z, 0.7); } }); }
      for (const m of ev.list) if (!m.end) { const k = Math.max(0, 1 - (L - m.t) / 1.8); m.o.position.set(m.x + k * 30, m.y + k * 62, m.z + k * 18); m.o.rotation.set(L * 5, L * 4, 0); W.parts.emit(m.o.position.x, m.o.position.y, m.o.position.z, rand(-1, 1), 3, rand(-1, 1), 0.6, 1, pick(['#ffcf2e', '#ff7a12', '#5a4a44'])); }
    },
    end(ev) { ev.geo.dispose(); },
  },

  bandits: {
    name: 'Napad koniobandytów', icon: '🤠', hint: 'Pokonaj ich, dają punkty i monety', dur: 26,
    plan: C => ({ ids: C.order.slice().sort(() => Math.random() - 0.5).slice(0, 5).map(r => r.id) }),
    start(ev) {
      ev.b = ev.p.ids.map((id, i) => {
        const m = new HorseModel({ coat: ['#1f1a1a', '#3a2418', '#4a4440', '#2a1a22'][i % 4], mane: '#0d0a0a', skin: 'plain', hat: 'cowboy', head: 1.15 }, true); ev.group.add(m.root); const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, opacity: 0.8 })), b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), new THREE.MeshBasicMaterial({ color: '#ffe9a0' })); ev.group.add(line, b); line.visible = b.visible = false;
        const r = G.racers.get(id), h = (r?.h || 0) + 2.5 + i, x = (r?.x || 0) + Math.sin(h) * 45, z = (r?.z || 0) + Math.cos(h) * 45, n = { key: ev.id + '-' + i, id, m, line, b, x, z, y: Land.y(x, z), vx: 0, vz: 0, h, hp: 55, R: 1.4, side: i % 2 ? 1 : -1, shot: -1, hit: -1, name: 'Koniobandyta', pts: PTS.npc, die() { G.world.parts.burst(n.x, n.y + 1.5, n.z, 26, 9, 1, 0.4, ['#a31612', '#3a2418', '#ffc938']); m.root.visible = line.visible = b.visible = false; Sfx.at('neigh', n.x, n.z); } }; G.npcs.push(n); return n;
      }); Sfx.play('neigh');
    },
    update(ev, L, dt) {
      ev.b.forEach((b, i) => {
        if (b.dead) return; const r = G.racers.get(b.id), ok = r && land(r); b.line.visible = b.b.visible = false; b.m.root.visible = true; let tx = b.x, tz = b.z;
        if (ok && L < 24) { const s = Math.sin(r.h), c = Math.cos(r.h); tx = r.x + s * 5 + c * b.side * 8; tz = r.z + c * 5 - s * b.side * 8; } else { tx = b.x + Math.sin(b.h) * 30; tz = b.z + Math.cos(b.h) * 30; }
        const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz) || 1, v = Math.min(38, d * 2.2); b.vx = damp(b.vx, dx / d * v, 4, dt); b.vz = damp(b.vz, dz / d * v, 4, dt); b.x += b.vx * dt; b.z += b.vz * dt; const p = G.world.push(b.x, b.z, 1.2); if (p) { b.x += p.x; b.z += p.z; } b.y = G.world.ground(b.x, b.z); const sp = Math.hypot(b.vx, b.vz); if (sp > 3) b.h += angDiff(Math.atan2(b.vx, b.vz), b.h) * Math.min(1, 8 * dt);
        b.m.root.position.set(b.x, b.y, b.z); b.m.root.rotation.y = b.h; b.m.update(dt, sp); if (Math.random() < 0.4) b.m.trail(G.world.parts, b.x, b.y, b.z, sp, dt); if (!ok) return;
        // celowanie -> strzał -> trafienie; po ustaleniu celu można jeszcze uskoczyć
        const u = L - 3 - i * 0.45; if (u < 0 || L > 23) return; const n = Math.floor(u / 2.3), c = u - n * 2.3, S = Math.sin(r.h), C = Math.cos(r.h); if (c < 0.4) b.aim = [0, 0]; else if (b.aim) { if (b.warn !== n) { b.warn = n; b.lock = { x: r.x + r.vx * 0.7, z: r.z + r.vz * 0.7 }; if (Math.hypot(r.x - b.x, r.z - b.z) < 40) G.threat(r, 0.75); } }
        if (!b.aim || Math.hypot(r.x - b.x, r.z - b.z) > 40) return; const a = c < 0.4 || !b.lock ? { x: r.x + S, z: r.z + C } : b.lock, y = Land.y(a.x, a.z) + 1.3, dist = Math.hypot(a.x - b.x, a.z - b.z);
        if (c < 0.8) { b.line.visible = true; b.line.position.set((b.x + a.x) / 2, (b.y + 1.3 + y) / 2, (b.z + a.z) / 2); b.line.lookAt(a.x, y, a.z); b.line.scale.z = dist; b.line.material.opacity = c < 0.4 ? 0.35 : 0.9; }
        else if (c < 1.15) { if (b.shot !== n) { b.shot = n; Sfx.at('shot', b.x, b.z); G.world.parts.burst(b.x, b.y + 1.4, b.z, 6, 5, 0.3, 0.3, ['#ffe9a0', '#ff9a2b'], 0); } const k = (c - 0.8) / 0.35; b.b.visible = true; b.b.position.set(lerp(b.x, a.x, k), lerp(b.y + 1.3, y, k), lerp(b.z, a.z, k)); } else if (b.hit !== n && b.lock) { b.hit = n; if (r.owned && r.alt < 1.4 && Math.hypot(r.x - b.lock.x, r.z - b.lock.z) < 1.9) G.damage(r, 15, 'npc'); }
      });
    },
    end(ev) { G.npcs = G.npcs.filter(n => !ev.b.includes(n)); for (const b of ev.b) b.m.dispose(); },
  },

  tornado: {
    name: 'Tornado', icon: '🌪️', hint: 'Wciąga wszystko w pobliżu', dur: 24,
    plan: C => ({ ...C.near(110), h: r1(rand(0, 6)), ph: r1(rand(0, 6)) }),
    start(ev) { ev.rings = []; const c = G.world.map.night ? ['#6b7099', '#565b80'] : ['#c9a06c', '#a87f50']; for (let i = 0; i < 9; i++) { const g = new GB(), r = 1.2 + i * i * 0.13 + i * 0.4; g.add(new THREE.CylinderGeometry(r * 1.25, r, 2.8, 24, 1, true), (x, y, z) => c[hash2(x * 9, z * 9) > 0.5 ? 0 : 1]); const m = new THREE.Mesh(g.geo(), detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }), { scale: 0.2, bump: 0.3, amp: 0.9 })); m.position.y = 1 + i * 2.5; ev.group.add(m); ev.rings.push(m); } },
    update(ev, L, dt) {
      const a = ev.p.h, w = Math.sin(L * 0.7 + ev.p.ph) * 22, x = ev.p.x + Math.sin(a) * (L * 8 - 90) + Math.cos(a) * w, z = ev.p.z + Math.cos(a) * (L * 8 - 90) - Math.sin(a) * w, y = Land.y(x, z), sc = smooth(0, 1.5, L) * (1 - smooth(22, 24, L)); ev.group.position.set(x, y, z); ev.group.scale.setScalar(Math.max(0.01, sc));
      ev.rings.forEach((m, i) => { m.rotation.y = -L * (9 - i * 0.6); m.position.x = Math.sin(L * 2.4 + i * 0.5) * i * 0.17; m.position.z = Math.cos(L * 2 + i * 0.5) * i * 0.17; }); for (let k = 0; k < 2; k++) { const q = Math.random() * TAU, R = rand(2, 8); G.world.parts.emit(x + Math.cos(q) * R, y + rand(0, 4), z + Math.sin(q) * R, -Math.sin(q) * 11, rand(3, 9), Math.cos(q) * 11, 0.9, 0.4, pick(['#c9a06c', '#8a5a33', '#e2c79a'])); } if (Math.floor(L * 1.6) !== ev.w) { ev.w = Math.floor(L * 1.6); Sfx.at('wind', x, z); }
      if (sc > 0.6) for (const h of G.mine()) { if (!land(h) || h.star > 0 || h.peace) continue; const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz) || 1; if (d < 24) { const f = (1 - d / 24) * 8 * dt; h.x += dx / d * f; h.z += dz / d * f; } if (d < 4.4 && h.inv <= 0) G.hurt(h, 'twist', 'lot w tornadzie', 18); }
    },
  },

  quake: {
    name: 'Trzęsienie ziemi', icon: '🌋', hint: 'Skacz tuż przed wstrząsem', dur: 15.5,
    plan: C => ({ b: times(16, i => [r1(0.8 + i * 0.75), pickRacer(C).id, r1(rand(8, 40)), r1(rand(-12, 12))]) }),
    start(ev) { ev.shock = [2.8, 5.4, 8, 10.6, 13.2]; ev.n = ev.w = ev.i = 0; const g = new GB(); g.rock(2.05, (x, y) => shade('#8a5638', y > 0.4 ? 0.1 : -0.25), 0, 0, 0, [1.05, 0.95, 1], 3); ev.geo = g.geo(0.9); ev.b = []; },
    update(ev, L) {
      G.shake = Math.max(G.shake, 0.13); const W = G.world; if (ev.w === ev.n && ev.n < 5 && L > ev.shock[ev.n] - 0.62) { ev.w++; G.prompt('SKACZ!'); Sfx.play('tick'); for (const h of G.mine()) if (h.bot && Math.random() < 0.6) h.ai.jumpAt = G.t + 0.45; }
      if (ev.n < 5 && L > ev.shock[ev.n]) { ev.n++; G.shake = 1.1; Sfx.play('rumble'); for (const h of G.racers.values()) if (!Hell.is(h.x)) W.parts.burst(h.x, h.y - h.alt, h.z, 8, 6, 0.7, 0.4, W.road, 14); for (const h of G.mine()) if (land(h) && !h.grind && h.alt < 0.2) G.hurt(h, 'trip', '', 6); }
      while (ev.i < ev.p.b.length && ev.p.b[ev.i][0] <= L) { const [t, id, f, l] = ev.p.b[ev.i++], p = aim(id, 1, f, l); if (!p || W.push(p.x, p.z, 2)) continue; const o = new THREE.Mesh(ev.geo, MAT); o.castShadow = true; ev.group.add(o); ev.b.push({ x: p.x, y: p.y, z: p.z, o, t }); }
      for (const b of ev.b) { const u = L - b.t; b.o.position.set(b.x, b.y + 1.1 + Math.max(0, 1 - u) ** 1.5 * 34, b.z); b.o.rotation.set(Math.min(u, 1) * 3, b.t, 0); if (!b.down && u >= 1) { b.down = true; Sfx.at('thud', b.x, b.z); W.parts.burst(b.x, b.y, b.z, 12, 8, 0.6, 0.5, W.road); } if (u > 0.85) for (const h of G.mine()) if (land(h) && h.alt < 2 && Math.hypot(h.x - b.x, h.z - b.z) < 2.5 && G.hurt(h, 'spin', 'czołówka z głazem', 14)) h.vx = h.vz = h.speed = 0; }
    },
    end(ev) { ev.geo.dispose(); },
  },

  flood: {
    name: 'Potop piwny', icon: '🍺', hint: 'Łap kufle i surfuj na falach', dur: 22,
    plan: C => ({ w: times(7, i => [r1(0.8 + i * 2.1), pickRacer(C).id, r1(rand(-0.4, 0.4))]), m: times(26, () => C.near(90)) }),
    start(ev) { const k = new GB(); HATS.mug(k); ev.geo = k.geo(); ev.i = 0; ev.mugs = ev.p.m.map(p => { const o = new THREE.Mesh(ev.geo, MAT); o.castShadow = true; o.scale.setScalar(4); ev.group.add(o); return { ...p, y: Land.y(p.x, p.z), o }; }); Sfx.play('pour'); },
    update(ev, L) {
      while (ev.i < ev.p.w.length && ev.p.w[ev.i][0] <= L) { const [, id, a] = ev.p.w[ev.i++], p = aim(id, 0, -26); if (p) { G.addWave({ ride: true, w: 15, life: 7, v: 44, x: p.x, z: p.z, h: p.h + a, col: '#c97f12', foam: '#fff4d6' }); Sfx.at('wave', p.x, p.z); } }
      const sc = 4 * smooth(0, 1, L) * (1 - smooth(21, 22, L)); for (const m of ev.mugs) { m.o.visible = !m.got; if (m.got) continue; m.o.scale.setScalar(Math.max(0.01, sc)); m.o.position.set(m.x, m.y + 0.2 + Math.sin(L * 2 + m.x) * 0.15, m.z); m.o.rotation.y = L; if (L > 1) for (const h of G.mine()) if (h.alt < 2.5 && Math.hypot(h.x - m.x, h.z - m.z) < 2.2) { m.got = true; h.boost = Math.max(h.boost, 1.6); h.drunk = 5; h.hp = Math.min(h.maxHp, h.hp + 20); if (h.id === G.me) { Sfx.play('gulp'); G.prompt('NA ZDROWIE!'); } break; } }
    },
    end(ev) { ev.geo.dispose(); },
  },

  boars: {
    name: 'Atak dzików', icon: '🐗', hint: 'Przeskakuj je!', dur: 18,
    plan: C => ({ g: times(8, i => [r1(1 + i * 1.8), pickRacer(C).id, Math.random() < 0.5 ? -1 : 1]) }),
    start(ev) {
      const g = new GB(), c = '#5b4334'; g.add(loft([[-0.85, 0.75, 0.3, 0.32], [-0.2, 0.8, 0.45, 0.45], [0.4, 0.85, 0.42, 0.46], [0.85, 0.72, 0.27, 0.3], [1.2, 0.6, 0.13, 0.14]], 12, 3), (x, y) => (y > 1.05 ? '#33251d' : c)); for (const s of [-1, 1]) { g.cone(0.06, 0.34, 6, '#f3ead0', s * 0.2, 0.7, 1.05, 0.2, 0, -s * 0.5); g.cone(0.1, 0.25, 6, '#33251d', s * 0.2, 1.12, 0.6); g.ico(0.06, '#ff3a1f', s * 0.2, 0.88, 0.86); for (const z of [-0.5, 0.45]) g.box(0.15, 0.5, 0.16, '#33251d', s * 0.24, 0.25, z); } for (let i = 0; i < 5; i++) g.cone(0.08, 0.35, 5, '#1f1612', 0, 1.3, -0.5 + i * 0.25, -0.4); ev.geo = g.geo(1); ev.rd = rng(ev.seed); ev.b = []; ev.i = 0;
    },
    update(ev, L, dt) {
      while (ev.i < ev.p.g.length && ev.p.g[ev.i][0] <= L) { const [, id, d] = ev.p.g[ev.i++], p = aim(id, 1.7, 6); if (!p) continue; Sfx.at('oink', p.x, p.z); for (let k = 0; k < 6; k++) { const o = new THREE.Mesh(ev.geo, MATH), v = 13 + ev.rd() * 3, f = (k - 2.5) * 2.6 + ev.rd(); o.castShadow = true; ev.group.add(o); ev.b.push({ x: p.x + Math.sin(p.h) * f, z: p.z + Math.cos(p.h) * f, h: p.h - d * Math.PI / 2, t: L + 1.7 + ev.rd() * 0.5, v, o, ph: ev.rd() * 6 }); } }
      for (const b of ev.b) {
        if (b.fly) { b.fly += dt; b.o.position.y += (12 - b.fly * 26) * dt; b.o.rotation.x += dt * 9; if (b.fly > 2) b.o.visible = false; continue; } const u = (L - b.t) * b.v; if (u > 34) { b.o.visible = false; continue; } const x = b.x + Math.sin(b.h) * u, z = b.z + Math.cos(b.h) * u; b.o.position.set(x, Land.y(x, z) + Math.abs(Math.sin(L * 13 + b.ph)) * 0.25, z); b.o.rotation.set(Math.sin(L * 13 + b.ph) * 0.14, b.h, 0); if (Math.random() < 0.3) G.world.parts.emit(x, b.o.position.y + 0.2, z, rand(-1, 1), 1.4, rand(-1, 1), 0.6, 0.35, pick(G.world.road));
        for (const h of G.mine()) if (land(h) && Math.hypot(h.x - x, h.z - z) < 1.55 && h.alt < 0.95) { if (h.star > 0 || h.whirl > 0 || G.hurt(h, 'spin', 'spotkanie z dzikiem', 12)) b.fly = 0.01; } else if (h.bot && !b.j && Math.hypot(h.x - x, h.z - z) < 7) { b.j = 1; if (Math.random() < 0.5) h.ai.jumpAt = G.t + 0.05; }
      }
    },
    end(ev) { ev.geo.dispose(); },
  },

  rift: {
    name: 'Wyrwa do piekła', icon: '🔥', hint: 'Skrót za punkty i monety. Skacz nad kulami ognia!', dur: 32,
    plan: C => { const a = C.near(80); let b = C.near(120), k = 0; while (Math.hypot(a.x - b.x, a.z - b.z) < 110 && k++ < 20) { const q = Math.random() * TAU; b = { x: clamp(a.x + Math.sin(q) * 170, -330, 330), z: clamp(a.z + Math.cos(q) * 170, -330, 330) }; const s = G.world.spot(b.x, b.z, 7); b = { x: r1(s.x), z: r1(s.z) }; } return { a, b, h: r1(rand(0, 6)) }; },
    start(ev) {
      const rd = rng(ev.seed), mk = (p, c1, c2, c3) => { const o = new THREE.Group(), g = new GB(), l = new GB(); l.cyl(3, 3, 0.4, 24, c1, 0, 0.05, 0); l.cyl(2.1, 2.1, 0.4, 24, c2, 0, 0.1, 0); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; g.cone(0.5 + rd() * 0.4, 1.1 + rd() * 0.9, 6, '#2c1512', Math.cos(q) * 3.4, 0.25, Math.sin(q) * 3.4, Math.sin(q) * 0.5, 0, -Math.cos(q) * 0.5); } const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 2.5, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: c3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.y = 30; o.add(g.mesh(), new THREE.Mesh(l.geo(), GLOW), m); o.position.set(p.x, Land.y(p.x, p.z), p.z); ev.group.add(o); return o; };
      ev.a = mk(ev.p.a, '#ff5a12', '#ffd23f', '#ff4a12'); ev.b = mk(ev.p.b, '#2fae6a', '#b8ffd6', '#7dffb2'); const t = nameSprite('PIEKŁO', '#ff8a1f'); t.scale.multiplyScalar(2.4); t.position.y = 6; ev.a.add(t); Sfx.play('rumble');
    },
    update(ev, L) { const k = smooth(0, 1, L) * (1 - smooth(31, 32, L)), A = ev.p.a; ev.a.scale.setScalar(Math.max(0.01, k)); ev.b.scale.setScalar(Math.max(0.01, k)); if (Math.random() < 0.7) G.world.parts.emit(A.x + rand(-2, 2), ev.a.position.y + 0.3, A.z + rand(-2, 2), rand(-1, 1), rand(4, 9), rand(-1, 1), 0.8, 0.55, pick(['#ffcf2e', '#ff7a12', '#e02a0a'])); if (k > 0.8) for (const h of G.mine()) if (land(h) && !h.hell && h.alt < 1.4 && !(h.hellCd > G.t) && Math.hypot(h.x - A.x, h.z - A.z) < 3.1) G.enterHell(h, { ...ev.p.b, h: ev.p.h }); },
  },

  stampede: {
    name: 'Stado bizonów', icon: '🐂', hint: 'Znajdź lukę w stadzie!', dur: 17,
    plan: C => ({ w: times(4, i => [r1(0.6 + i * 3.2), pickRacer(C).id, r1(rand(-8, 8))]) }),
    start(ev) {
      const g = new GB(), c = ['#3d2a1e', '#4d3626', '#33231a']; g.add(loft([[-1.5, 1.1, 0.35, 0.4], [-0.7, 1.25, 0.6, 0.65], [0.2, 1.5, 0.75, 0.9], [0.9, 1.45, 0.6, 0.75], [1.35, 1.2, 0.35, 0.45]], 12, 4), (x, y, z) => pick2(c, x, y, z)); g.rock(0.52, '#241812', 0, 1.05, 1.55, [0.9, 1.1, 1], 3); for (const s of [-1, 1]) { g.cone(0.1, 0.5, 8, '#e6dcc0', s * 0.52, 1.5, 1.5, 0, 0, -s * 0.5); g.ico(0.06, '#ff5a2a', s * 0.3, 1.2, 1.95); for (const z of [-0.95, 0.85]) g.cyl(0.13, 0.1, 1, 8, '#241812', s * 0.38, 0.45, z); } ev.geo = g.geo(1); ev.rd = rng(ev.seed); ev.b = []; ev.i = 0; Sfx.play('rumble');
    },
    update(ev, L) {
      while (ev.i < ev.p.w.length && ev.p.w[ev.i][0] <= L) { const [t, id, gap] = ev.p.w[ev.i++], p = aim(id, 0, 95); if (!p) continue; for (let row = 0; row < 2; row++) for (let l = -17; l <= 17; l += 2.5) { const q = l + ev.rd() * 0.7; if (Math.abs(q - gap) < 3.2) continue; const o = new THREE.Mesh(ev.geo, MATH); o.castShadow = true; ev.group.add(o); ev.b.push({ t, x: p.x + Math.cos(p.h) * q + Math.sin(p.h) * (row * 5 + ev.rd() * 2), z: p.z - Math.sin(p.h) * q + Math.cos(p.h) * (row * 5 + ev.rd() * 2), h: p.h + Math.PI, o, ph: ev.rd() * 6 }); } }
      let near = null; for (const b of ev.b) { const u = L - b.t; b.o.visible = u < 9; if (!b.o.visible) continue; const x = b.x + Math.sin(b.h) * u * 18, z = b.z + Math.cos(b.h) * u * 18, k = L * 11 + b.ph; near = { x, z }; b.o.position.set(x, Land.y(x, z) + Math.abs(Math.sin(k)) * 0.35, z); b.o.rotation.set(Math.sin(k) * 0.12, b.h, 0); if (Math.random() < 0.15) G.world.parts.emit(x, b.o.position.y + 0.3, z, rand(-1, 1), 2, rand(-1, 1), 0.8, 0.6, pick(G.world.road)); for (const h of G.mine()) if (land(h) && !h.grind && h.alt < 1.7 && Math.hypot(h.x - x, h.z - z) < 1.7) G.hurt(h, 'spin', 'spotkanie ze stadem bizonów', 20); }
      if (near && Math.floor(L * 1.5) !== ev.n) { ev.n = Math.floor(L * 1.5); Sfx.at('rumble', near.x, near.z); G.shakeAt(near.x, near.z, 0.4); }
    },
    end(ev) { ev.geo.dispose(); },
  },

  train: {
    name: 'Pociąg widmo', icon: '🚂', hint: 'Zjedź z czerwonego pasa!', dur: 19,
    plan: C => ({ c: times(5, i => [r1(1.2 + i * 2.8), pickRacer(C).id, r1(rand(-0.6, 0.6) + (Math.random() < 0.5 ? 1.57 : -1.57))]) }),
    start(ev) {
      const g = new GB(), l = new GB(), c = '#2b3138', c2 = '#454e58'; g.cyl(1.05, 1.05, 4.4, 20, c, 0, 1.9, 1.6, Math.PI / 2); g.cyl(0.35, 0.3, 1.1, 14, c2, 0, 3.3, 3); g.cyl(0.55, 0.36, 0.4, 14, c2, 0, 3.95, 3); g.box(2.3, 2.6, 2, c2, 0, 2.3, -1.6); g.box(2.7, 0.18, 2.5, c, 0, 3.65, -1.6); g.cone(1.2, 1.5, 4, '#6e2b22', 0, 0.75, 4.4, 1.1, Math.PI / 4); for (let z = 3; z > -4; z -= 1.8) for (const s of [-1, 1]) g.cyl(0.55, 0.55, 0.2, 16, c2, s * 1.05, 0.55, z, 0, 0, Math.PI / 2); l.ico(0.4, '#d8fff0', 0, 2, 3.95, 1, 1);
      const w = new GB(), wl = new GB(); w.box(2.4, 2.4, 4.8, '#4d2a2a', 0, 2, 0); w.box(2.6, 0.2, 5, c, 0, 3.3, 0); for (const s of [-1, 1]) { for (let j = -1; j <= 1; j++) wl.box(0.06, 0.8, 0.9, '#7dffd2', s * 1.21, 2.3, j * 1.5); for (const z of [-1.6, 1.6]) w.cyl(0.55, 0.55, 0.2, 16, c2, s * 1.05, 0.55, z, 0, 0, Math.PI / 2); } ev.geos = [g.geo(0.7), l.geo(), w.geo(0.7), wl.geo()]; ev.c = []; ev.i = 0;
    },
    update(ev, L) {
      while (ev.i < ev.p.c.length && ev.p.c[ev.i][0] <= L) {
        const [t, id, a] = ev.p.c[ev.i++], p = aim(id, 1.9, 3); if (!p) continue; const h = p.h + a, s = Math.sin(h), c = Math.cos(h), pos = [], P = (d, w) => { const x = p.x + s * d + c * w, z = p.z + c * d - s * w; return [x, Land.y(x, z) + 0.25, z]; }; for (let d = -44; d < 44; d += 4) { const q = [P(d, -2.2), P(d, 2.2), P(d + 4, 2.2), P(d + 4, -2.2)]; pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const z = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false, side: THREE.DoubleSide })), cars = times(4, k => { const o = new THREE.Group(); o.add(new THREE.Mesh(ev.geos[k ? 2 : 0], METAL), new THREE.Mesh(ev.geos[k ? 3 : 1], GLOW)); o.children[0].castShadow = true; o.visible = false; ev.group.add(o); return o; }); ev.group.add(z); ev.c.push({ t, x: p.x, z: p.z, s, c, h, z0: z, cars, bell: 0 });
      }
      for (const c of ev.c) {
        const u = L - c.t; c.z0.visible = u < 2.9; if (u > 4.4) { c.cars.forEach(o => { o.visible = false; }); continue; } c.z0.material.opacity = 0.35 + 0.3 * Math.sin(L * 14); if (u > c.bell * 0.3 && c.bell < 6) { c.bell++; Sfx.at('bell2', c.x, c.z); } if (!c.horn && u > 0.9) { c.horn = 1; Sfx.at('train', c.x, c.z); }
        const head = (u - 0.9) * 48 - 52; c.cars.forEach((o, k) => { const d = head - (k ? 4.4 + k * 5.2 - 2.6 : 0), x = c.x + c.s * d, z = c.z + c.c * d, y = Land.y(x, z), y2 = Land.y(x + c.s * 2, z + c.c * 2); o.visible = u > 0.9 && Math.abs(d) < 46; if (!o.visible) return; o.position.set(x, y, z); o.rotation.set(-Math.atan2(y2 - y, 2), c.h, 0, 'YXZ'); if (!k) G.world.parts.emit(x, y + 4.4, z, rand(-1, 1), 4, rand(-1, 1), 1, 0.9, pick(['#9fb8b4', '#5f7370'])); });
        for (const h of G.mine()) { if (!land(h)) continue; const dx = h.x - c.x, dz = h.z - c.z, f = dx * c.s + dz * c.c, l = Math.abs(dx * c.c - dz * c.s); if (l < 2.4 && Math.abs(f) < 46) { if (!c.wd && u > 1.3 && head > f - 30) { c.wd = 1; G.threat(h, clamp((f - head) / 48, 0.1, 0.7)); } if (u > 0.9 && f < head + 4.8 && f > head - 20 && h.alt < 3.6 && l < 1.9) G.hurt(h, 'blast', 'potrącenie przez pociąg widmo', 34); } }
      }
    },
    end(ev) { ev.geos.forEach(g => g.dispose()); },
  },

  moon: { name: 'Księżycowa grawitacja', icon: '🌕', hint: 'Skacz, szybuj i rób salta', dur: 18, plan: () => ({}), start() {}, update(ev, L) { G.lowG = L < 17 ? 0.36 : 1; }, end() { G.lowG = 1; } },

  gold: {
    name: 'Gorączka złota', icon: '💰', hint: 'Z nieba lecą monety!', dur: 20,
    plan: C => ({ c: C.order.flatMap(r => times(9, () => { const f = rand(10, 75), l = rand(-14, 14), s = Math.sin(r.h), c = Math.cos(r.h); return [r1(r.x + r.vx * 2 + s * f + c * l), r1(r.z + r.vz * 2 + c * f - s * l)]; })) }),
    start(ev) { const g = new GB(); g.cyl(0.6, 0.6, 0.14, 18, '#ffc938', 0, 0, 0, Math.PI / 2); g.cyl(0.4, 0.4, 0.17, 18, '#e09f16', 0, 0, 0, Math.PI / 2); ev.geo = g.geo(0.6); ev.c = ev.p.c.map(([x, z], i) => { const o = new THREE.Mesh(ev.geo, METAL); ev.group.add(o); return { x, z, y: Land.y(x, z), o, d: (i % 12) * 0.12 }; }); Sfx.play('win'); },
    update(ev, L) { for (const c of ev.c) { if (c.got) continue; c.o.position.set(c.x, c.y + 0.95 + Math.max(0, 1 - (L - c.d)) ** 2 * 40, c.z); c.o.rotation.y = L * 3 + c.d; c.o.visible = L < 19.5; if (L > c.d + 1) for (const h of G.mine()) if (h.alt < 2 && Math.hypot(h.x - c.x, h.z - c.z) < 1.6 + h.S.magnet) { c.got = true; c.o.visible = false; h.coins++; if (h.id === G.me) Sfx.play('coin'); break; } } },
    end(ev) { ev.geo.dispose(); },
  },

  storm: {
    name: 'Burza piaskowa', icon: '⚡', hint: 'Piorun uderza tam, gdzie świeci krąg', dur: 18,
    plan: C => ({ z: times(26, i => [r1(1.5 + i * 0.55), pickRacer(C).id, r1(rand(-4, 8)), r1(rand(-6, 6))]) }),
    start(ev) { ev.i = 0; ev.bolts = []; Sfx.play('wind'); },
    update(ev, L) {
      const W = G.world, me = G.my(); W.dust = smooth(0, 2, L) * (1 - smooth(15.5, 18, L)) * 0.75; if (me) for (let k = 0; k < 3; k++) W.parts.emit(me.x + rand(-16, 16), me.y + rand(0, 6), me.z + rand(-16, 16), 16, rand(-1, 1), 7, 0.7, 0.16, pick(W.road)); if (Math.floor(L) !== ev.w) { ev.w = Math.floor(L); Sfx.play('wind', 0.5); }
      while (ev.i < ev.p.z.length && ev.p.z[ev.i][0] <= L) { const [, id, f, l] = ev.p.z[ev.i++], p = aim(id, 1.3, f, l); if (p) G.addZone({ x: p.x, z: p.z, r: 3, d: 1.4, dmg: 24, col: '#7fb4ff', msg: 'porażenie piorunem', done: () => { const g = new GB(); let x = 0, z = 0; for (let y = 0; y < 60; y += 5) { const nx = rand(-3, 3) * (y / 60 + 0.3), nz = rand(-3, 3) * (y / 60 + 0.3); g.box(0.28, 5.4, 0.28, '#dfeaff', (x + nx) / 2, y + 2.5, (z + nz) / 2, Math.atan2(nz - z, 5), 0, -Math.atan2(nx - x, 5)); x = nx; z = nz; } const o = new THREE.Mesh(g.geo(), GLOW); o.position.set(p.x, p.y, p.z); W.scene.add(o); ev.bolts.push({ o, at: G.t + 0.28 }); Sfx.at('boom', p.x, p.z); W.parts.burst(p.x, p.y + 0.5, p.z, 16, 11, 0.5, 0.25, ['#dfeaff', '#7fb4ff']); G.shakeAt(p.x, p.z, 0.5); } }); }
      ev.bolts = ev.bolts.filter(b => { b.o.visible = Math.random() < 0.7; if (G.t > b.at) { disposeTree(b.o); return false; } return true; });
    },
    end(ev) { G.world.dust = 0; ev.bolts.forEach(b => disposeTree(b.o)); },
  },

  blood: { name: 'Krwawy księżyc', icon: '🩸', hint: 'Broń rani dużo mocniej', dur: 25, plan: () => ({}), start() { G.moon = true; Sfx.play('ghost'); }, update() {}, end() { G.moon = false; } },
};
