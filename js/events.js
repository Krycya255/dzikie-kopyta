// CHAOTYCZNE ZDARZENIA. Każde zdarzenie to jeden wpis w EVENTS:
//
//   name, icon, hint   - co widzi gracz na banerze
//   dur                - czas trwania w sekundach
//   plan(C)            - liczy TYLKO gospodarz: losuje parametry i zwraca zwykłe dane (idą przez sieć)
//   start(ev)          - każdy gracz: buduje modele, dodaje je do ev.group
//   update(ev, L, dt)  - każdy gracz, co klatkę; L = sekundy od początku zdarzenia
//   end(ev)            - sprzątanie dodatkowych rzeczy (ev.group usuwa się samo)
//
// Trafienia sprawdzaj tylko dla G.mine() (moje konie i boty gospodarza), np. G.hurt(r, 'spin').
// Rodzaje trafień: 'spin' (bączek), 'blast' (wybuch), 'twist' (tornado), 'trip' (potknięcie), 'shot', 'burn'.
// Test: w lobby zaznacz "Tryb testowy" i podczas wyścigu wciśnij T. Bossowie i reszta zdarzeń są w bosses.js.
'use strict';

const r1 = v => Math.round(v * 10) / 10;
/** Losowy koń, z lekką przewagą dla tych na czele. */
function pickRacer(C, bias = 0.5) { const l = C.order; return l[Math.floor(Math.pow(Math.random(), 1 + bias) * l.length)]; }

const EVENTS = {
  ufo: {
    name: 'Porwanie przez UFO', icon: '🛸', hint: 'Uciekaj ze światła!', dur: 17,
    plan: C => ({ ids: [0, 1, 2].map(() => pickRacer(C).id) }),
    start(ev) {
      const g = new GB(), l = new GB();
      g.cyl(2.2, 5.2, 1.2, 28, '#8fa0ab', 0, 0.6, 0); g.cyl(5.2, 2.4, 1, 28, '#5d6d79', 0, -0.5, 0); g.cyl(5.35, 5.35, 0.25, 28, '#3c4852', 0, 0, 0);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; l.ico(0.36, ['#ffe14d', '#ff5fa2', '#7dffb2'][i % 3], Math.cos(a) * 4.4, 0.45, Math.sin(a) * 4.4); }
      l.ico(1.9, '#4fae86', 0, 1.4, 0, [1, 0.8, 1], 3);
      ev.ship = new THREE.Group(); ev.ship.add(g.mesh(METAL, 0.6), new THREE.Mesh(l.geo(), GLOW));
      ev.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 4.2, 15, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#8dffc4', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ev.beam.position.y = -7.8; ev.ship.add(ev.beam);
      ev.ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 4.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8dffc4', transparent: true, opacity: 0.8 }));
      ev.group.add(ev.ship, ev.ring);
      const t = G.racers.get(ev.p.ids[0]) || G.order()[0]; ev.x = t.x + 60; ev.z = t.z + 60; ev.y = t.y + 60;
    },
    update(ev, L, dt) {
      const seg = clamp(Math.floor((L - 1.2) / 5), 0, 2), u = L - 1.2 - seg * 5, r = G.racers.get(ev.p.ids[seg]), leaving = L > 16;
      const ok = r && r.track === G.world.track && !leaving;
      if (ok) { const lifted = r.lifted, k = lifted ? 14 : u > 2.2 ? 1.6 : 3; ev.x = damp(ev.x + (lifted ? 0 : r.vx * dt), r.x, k, dt); ev.z = damp(ev.z + (lifted ? 0 : r.vz * dt), r.z, k, dt); ev.gy = damp(ev.gy ?? r.y, r.y - r.alt, 5, dt); ev.y = damp(ev.y, ev.gy + 15, 3, dt); }
      else ev.y += dt * (leaving ? 60 : 3);
      const hot = ok && u > 1.7 && u < 3.1;
      ev.ship.position.set(ev.x, ev.y, ev.z); ev.ship.rotation.y = L * 1.6; ev.ship.rotation.z = Math.sin(L * 2) * 0.09;
      ev.ring.position.set(ev.x, (ev.gy ?? 0) + 0.15, ev.z); ev.ring.visible = ok && u > 0.6;
      ev.beam.visible = ok && u > 1; ev.beam.material.opacity = hot || r?.lifted ? 0.2 : 0.08 + Math.sin(L * 22) * 0.03;
      ev.ring.material.color.set(hot ? '#ff5f5f' : '#8dffc4');
      if (Math.floor(L * 2.5) !== ev.beep && ok) { ev.beep = Math.floor(L * 2.5); Sfx.at('ufo', ev.x, ev.z); }
      // jedno szarpnięcie po ostrzeżeniu: wtedy trzeba być w uniku albo poza kręgiem
      if (ok && u > 2.4 && ev.w !== seg) { ev.w = seg; for (const h of G.mine()) if (Math.hypot(h.x - ev.x, h.z - ev.z) < 6) G.threat(h, 0.6); }
      if (ok && u >= 3 && ev.done !== seg) { ev.done = seg; Sfx.at('boost', ev.x, ev.z); for (const h of G.mine()) if (h.track === G.world.track && !G.safe(h) && Math.hypot(h.x - ev.x, h.z - ev.z) < 3.6) {
        if (G.iframe(h)) { G.onPerfect(h); continue; }
        h.lift = { t: 0, d: 2.3, s0: h.progress, s1: h.progress + rand(-45, 85), lat: h.lat }; Sfx.at('neigh', h.x, h.z); G.act({ k: 'say', r: h.id, m: 'porwanie przez UFO' });
      } }
    },
  },

  meteor: {
    name: 'Deszcz meteorytów', icon: '☄️', hint: 'Omijaj czerwone kręgi', dur: 16,
    plan: C => ({ m: Array.from({ length: 34 }, (_, i) => { const t = 1 + i * 0.38, r = pickRacer(C, 0); return [r1(t), r1(r.progress + r.speed * (t + 2.1) + rand(-10, 34)), r1(rand(-1, 1) * C.track.hw)]; }) }),
    start(ev) {
      const g = new GB(); g.ico(1.5, (x, y) => (y > 0.4 ? '#ff7a12' : '#4a332c'), 0, 0, 0, 1, 1); ev.geo = g.geo();
      ev.ringGeo = new THREE.RingGeometry(2.8, 3.4, 32).rotateX(-Math.PI / 2); ev.list = ev.p.m.map(([t, s, lat]) => ({ t, ...G.world.track.at(s, lat), st: 0 }));
    },
    update(ev, L) {
      const W = G.world;
      for (const m of ev.list) {
        const u = (L - m.t) / 2.1; if (u < 0 || m.st === 2) continue;
        if (m.st === 0) { m.st = 1; m.o = new THREE.Mesh(ev.geo, GLOW); m.r = new THREE.Mesh(ev.ringGeo, new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, depthWrite: false })); m.r.position.set(m.x, m.y + 0.14, m.z); ev.group.add(m.o, m.r); }
        const k = 1 - u; m.o.position.set(m.x + k * 30, m.y + k * 62, m.z + k * 18); m.o.rotation.set(L * 5, L * 4, 0); m.r.scale.setScalar(1 + k * 0.7); m.r.material.opacity = 0.35 + 0.6 * Math.abs(Math.sin(L * 12));
        W.parts.emit(m.o.position.x, m.o.position.y, m.o.position.z, rand(-1, 1), 3, rand(-1, 1), 0.6, 1, pick(['#ffcf2e', '#ff7a12', '#5a4a44']));
        if (u > 0.76 && !m.w) { m.w = 1; for (const h of G.mine()) if (h.track === W.track && Math.hypot(h.x + h.vx * 0.5 - m.x, h.z + h.vz * 0.5 - m.z) < 3.6) G.threat(h, 0.5); }
        if (u >= 1) {
          m.st = 2; ev.group.remove(m.o, m.r); m.r.material.dispose(); W.explode(m.x, m.y, m.z, 1.1); Sfx.at('boom', m.x, m.z); G.shakeAt(m.x, m.z, 0.7);
          for (const h of G.mine()) if (Math.hypot(h.x - m.x, h.z - m.z) < 3.4 && h.alt < 3 && h.track === W.track) G.hurt(h, 'blast', 'trafienie meteorytem');
        }
      }
    },
    end(ev) { ev.geo.dispose(); ev.ringGeo.dispose(); },
  },

  bandits: {
    name: 'Napad koniobandytów', icon: '🤠', hint: 'Zmień tor jazdy, gdy celują', dur: 16,
    plan: C => ({ ids: C.order.slice().sort(() => Math.random() - 0.5).slice(0, 4).map(r => r.id) }),
    start(ev) {
      ev.b = ev.p.ids.map((id, i) => {
        const m = new HorseModel({ coat: ['#1f1a1a', '#3a2418', '#4a4440', '#2a1a22'][i % 4], mane: '#0d0a0a', skin: 'plain', hat: 'cowboy', head: 1.15 }, true); ev.group.add(m.root);
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, opacity: 0.8 })), b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: '#ffe9a0' }));
        ev.group.add(line, b); line.visible = b.visible = false; return { id, m, line, b, off: -45, lat: 0, shot: -1, hit: -1 };
      });
      Sfx.play('neigh');
    },
    update(ev, L, dt) {
      const T = G.world.track;
      ev.b.forEach((b, i) => {
        const r = G.racers.get(b.id), ok = r && r.track === T; b.m.root.visible = !!ok; b.line.visible = b.b.visible = false; if (!ok) return;
        if (b.side === undefined) { b.side = r.lat > 0 ? -1 : 1; b.lat = r.lat + b.side * 6; }
        b.off = damp(b.off, L > 14.3 ? -70 : 3 + Math.sin(L * 1.3 + i) * 1.5, L > 14.3 ? 1 : 1.6, dt);
        const lim = T.hw + 5; let want = r.lat + b.side * 6.5; if (Math.abs(want) > lim) { b.side *= -1; want = r.lat + b.side * 6.5; } b.lat = damp(b.lat, clamp(want, -lim, lim), 2.2, dt);
        const p = T.at(r.progress + b.off, b.lat); b.m.root.position.set(p.x, p.y, p.z); b.m.root.rotation.y = p.h + (L < 14 ? smooth(2, 2.6, L) * clamp((r.lat - b.lat) * 0.2, -0.8, 0.8) : 0); b.m.update(dt, Math.max(18, r.speed)); if (Math.random() < 0.4) b.m.trail(G.world.parts, p.x, p.y, p.z, 20, dt);
        // celowanie -> strzał -> trafienie
        const u = L - 2.6 - i * 0.45; if (u < 0 || L > 14) return;
        const n = Math.floor(u / 1.9), c = u - n * 1.9;
        if (c < 0.35) b.aim = r.lat; else if (b.warn !== n && b.aim !== undefined) { b.warn = n; if (Math.abs(r.lat - b.aim) < 2) G.threat(r, 0.8); }
        if (b.aim === undefined) return;
        const a = T.at(r.progress, b.aim);
        if (c < 0.75) { b.line.visible = true; b.line.position.set((p.x + a.x) / 2, p.y + 1.25, (p.z + a.z) / 2); b.line.rotation.y = Math.atan2(a.x - p.x, a.z - p.z); b.line.scale.z = Math.hypot(a.x - p.x, a.z - p.z); b.line.material.opacity = c < 0.35 ? 0.35 : 0.9; }
        else if (c < 1.15) {
          if (b.shot !== n) { b.shot = n; Sfx.at('shot', p.x, p.z); G.world.parts.burst(p.x, p.y + 1.4, p.z, 6, 5, 0.3, 0.3, ['#ffe9a0', '#ff9a2b'], 0); }
          const k = (c - 0.75) / 0.4; b.b.visible = true; b.b.position.set(lerp(p.x, a.x, k), p.y + 1.3, lerp(p.z, a.z, k));
        } else if (b.hit !== n) { b.hit = n; if (r.owned && Math.abs(r.lat - b.aim) < 1.35 && r.alt < 1) G.hurt(r, 'shot', 'postrzał od koniobandyty'); }
      });
    },
    end(ev) { for (const b of ev.b) b.m.dispose(); },
  },

  tornado: {
    name: 'Tornado', icon: '🌪️', hint: 'Wciąga wszystko w pobliżu', dur: 17,
    plan: C => ({ s: r1(C.order[0].progress + 130), ph: r1(rand(0, 6)) }),
    start(ev) {
      ev.rings = []; const c = G.world.map.night ? ['#6b7099', '#565b80'] : ['#c9a06c', '#a87f50'];
      for (let i = 0; i < 9; i++) { const g = new GB(), r = 1 + i * i * 0.11 + i * 0.35; g.add(new THREE.CylinderGeometry(r * 1.25, r, 2.5, 20, 1, true), (x, y, z) => c[hash2(x * 9, z * 9) > 0.5 ? 0 : 1]); const m = new THREE.Mesh(g.geo(), detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }), { scale: 0.2, bump: 0.3, amp: 0.9 })); m.position.y = 1 + i * 2.2; ev.group.add(m); ev.rings.push(m); }
    },
    update(ev, L, dt) {
      const T = G.world.track, p = T.at(ev.p.s + L * 9, Math.sin(L * 0.95 + ev.p.ph) * T.hw * 0.85), sc = smooth(0, 1.5, L) * (1 - smooth(15.5, 17, L));
      ev.group.position.set(p.x, p.y, p.z); ev.group.scale.setScalar(Math.max(0.01, sc));
      ev.rings.forEach((m, i) => { m.rotation.y = -L * (9 - i * 0.6); m.position.x = Math.sin(L * 2.4 + i * 0.5) * i * 0.17; m.position.z = Math.cos(L * 2 + i * 0.5) * i * 0.17; });
      for (let k = 0; k < 2; k++) { const a = Math.random() * TAU, R = rand(2, 7); G.world.parts.emit(p.x + Math.cos(a) * R, p.y + rand(0, 4), p.z + Math.sin(a) * R, -Math.sin(a) * 11, rand(3, 9), Math.cos(a) * 11, 0.9, 0.4, pick(['#c9a06c', '#8a5a33', '#e2c79a'])); }
      if (Math.floor(L * 1.6) !== ev.w) { ev.w = Math.floor(L * 1.6); Sfx.at('wind', p.x, p.z); }
      if (sc > 0.6) for (const h of G.mine()) {
        if (h.track !== T || h.lift || h.star > 0) continue;
        const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1;
        if (d < 20) { const f = (1 - d / 20) * 6 * dt; h.x += dx / d * f; h.z += dz / d * f; }
        if (d < 3.8 && h.inv <= 0) G.hurt(h, 'twist', 'lot w tornadzie');
      }
    },
  },

  quake: {
    name: 'Trzęsienie ziemi', icon: '🌋', hint: 'Skacz tuż przed wstrząsem', dur: 15.5,
    plan: C => ({ b: Array.from({ length: 14 }, (_, i) => { const t = 0.8 + i * 0.8, r = pickRacer(C, 0); return [r1(t), r1(r.progress + r.speed * (t + 1) + rand(12, 70)), r1(rand(-0.9, 0.9) * C.track.hw)]; }) }),
    start(ev) {
      ev.shock = [2.8, 5.4, 8, 10.6, 13.2]; ev.n = 0; ev.w = 0;
      const rc = G.world.map.ground[1], g = new GB(); g.rock(2.05, (x, y) => shade(rc, y > 0.4 ? 0.1 : -0.25), 0, 0, 0, [1.05, 0.95, 1], 3); const geo = g.geo(0.9);
      const cg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cm = new THREE.MeshBasicMaterial({ color: '#1c0f0a' }), T = G.world.track, rd = rng(ev.seed);
      ev.b = ev.p.b.map(([t, s, lat]) => { const o = new THREE.Mesh(geo, MAT); o.castShadow = true; o.visible = false; ev.group.add(o); return { t, o, ...T.at(s, lat) }; });
      for (const [, s] of ev.p.b) { let lat = -T.hw; for (let k = 0; k < 6; k++) { const q = T.at(s + 10 + rd() * 3, lat), m = new THREE.Mesh(cg, cm); m.position.set(q.x, q.y + 0.07, q.z); m.rotation.y = q.h + rd() * 0.8 - 0.4; m.scale.set(T.hw / 2.6, 1, 0.25 + rd() * 0.5); ev.group.add(m); lat += T.hw / 2.6; } }
    },
    update(ev, L) {
      G.shake = Math.max(G.shake, 0.13);
      if (ev.w === ev.n && ev.n < 5 && L > ev.shock[ev.n] - 0.62) { ev.w++; G.prompt('SKACZ!'); Sfx.play('tick'); }
      if (ev.n < 5 && L > ev.shock[ev.n]) {
        ev.n++; G.shake = 1.1; Sfx.play('rumble');
        for (const h of G.racers.values()) if (h.track === G.world.track) G.world.parts.burst(h.x, h.y - h.alt, h.z, 8, 6, 0.7, 0.4, G.world.map.road, 14);
        for (const h of G.mine()) if (h.track === G.world.track && h.alt < 0.2 && !h.lift) G.hurt(h, 'trip');
      }
      for (const b of ev.b) {
        const u = L - b.t; if (u < 0) continue; b.o.visible = true;
        const y = Math.max(0, 1 - u) ** 1.5 * 34; b.o.position.set(b.x, b.y + 1.1 + y, b.z); b.o.rotation.set(Math.min(u, 1) * 3, b.t, 0);
        if (!b.down && u >= 1) { b.down = true; Sfx.at('thud', b.x, b.z); G.world.parts.burst(b.x, b.y, b.z, 12, 8, 0.6, 0.5, G.world.map.road); }
        if (u > 0.85) for (const h of G.mine()) if (h.track === G.world.track && h.alt < 2 && Math.hypot(h.x - b.x, h.z - b.z) < 2.5 && G.hurt(h, 'spin', 'czołówka z głazem')) h.vx = h.vz = h.speed = 0;
      }
    },
  },

  flood: {
    name: 'Potop piwny', icon: '🍺', hint: 'Łap kufle i surfuj na fali', dur: 18,
    plan: C => { const o = C.order, last = o[o.length - 1]; return { w: r1(last.progress - 40), m: Array.from({ length: 18 }, () => [r1(rand(last.progress + 60, o[0].progress + 420)), r1(rand(-0.85, 0.85) * C.track.hw)]) }; },
    start(ev) {
      const T = G.world.track, w = T.hw, L = ev.lat = [-w - 15, -w - 10, -w * 0.4, w * 0.4, w + 10, w + 15], pos = new Float32Array((T.n + 1) * 18), ix = [], col = [];
      for (let i = 0; i <= T.n; i++) for (let j = 0; j < 6; j++) { const k = T.idx(i), q = (i * 6 + j) * 3; pos[q] = T.x[k] + T.tz[k] * L[j]; pos[q + 2] = T.z[k] - T.tx[k] * L[j]; _col.set(pick(['#eaa21a', '#f0b02e', '#dd9212'])); col.push(_col.r, _col.g, _col.b); if (i < T.n && j < 5) { const a = i * 6 + j, d = a + 6; ix.push(a, d, a + 1, a + 1, d, d + 1); } }
      const g = ev.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
      const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.8, shininess: 80, specular: 0xffe9b0, emissive: 0x3a2200 })); m.frustumCulled = false; ev.group.add(m);
      const k = new GB(); HATS.mug(k); const mg = k.geo(); ev.mugs = ev.p.m.map(([s, lat]) => { const o = new THREE.Mesh(mg, MAT); o.scale.setScalar(4); ev.group.add(o); return { ...T.at(s, lat), o, got: false }; });
      const f = new GB(); for (let i = 0; i < 16; i++) f.ico(1 + hash2(i, 2), '#fff8e6', (i / 15 - 0.5) * 2 * (w + 7), 0, hash2(i, 8) * 1.2, [1, 0.8, 1]); ev.foam = f.mesh(); ev.group.add(ev.foam); Sfx.play('pour');
    },
    update(ev, L) {
      const T = G.world.track, lvl = 1.15 * smooth(0, 2.4, L) * (1 - smooth(15.5, 18, L)), P = ev.geo.attributes.position, ws = ev.p.w + Math.max(0, L - 3) * 42, wi = T.wrap(ws) / T.ds; G.flood = lvl; G.floodWave = L > 3 ? ws : null;
      for (let i = 0; i <= T.n; i++) { const k = T.idx(i); let d = i - wi; if (d > T.n / 2) d -= T.n; if (d < -T.n / 2) d += T.n; const bump = L > 3 ? Math.exp(-d * d * 0.09) * 1.5 * lvl : 0; for (let j = 0; j < 6; j++) P.array[(i * 6 + j) * 3 + 1] = T.y[k] + (j === 0 || j === 5 ? -4.2 : lvl * 1.1 - 0.12 + bump + Math.sin(L * 2.6 + i * 0.7 + j * 1.9) * 0.13 * lvl); }
      P.needsUpdate = true;
      const f = T.at(ws + 1); ev.foam.visible = L > 3 && lvl > 0.3; ev.foam.position.set(f.x, f.y + lvl * 1.1 + 1.1, f.z); ev.foam.rotation.y = f.h;
      for (const m of ev.mugs) {
        m.o.visible = !m.got && lvl > 0.2; m.o.position.set(m.x, m.y + lvl * 1.1 - 0.45 + Math.sin(L * 2 + m.x) * 0.12, m.z); m.o.rotation.set(Math.sin(L * 1.7 + m.z) * 0.2, L * 0.6, Math.cos(L * 1.4) * 0.2);
        if (!m.got && lvl > 0.4) for (const h of G.mine()) if (h.track === T && Math.hypot(h.x - m.x, h.z - m.z) < 2) { m.got = true; h.boost = Math.max(h.boost, 1.5); h.drunk = 5; if (h.id === G.me) { Sfx.play('gulp'); G.prompt('NA ZDROWIE!'); } break; }
      }
      for (const h of G.racers.values()) if (h.track === T && lvl > 0.3 && Math.random() < 0.5) G.world.parts.emit(h.x + rand(-1, 1), h.y - h.alt + lvl, h.z + rand(-1, 1), rand(-2, 2), rand(2, 5), rand(-2, 2), 0.5, 0.3, pick(['#fff8e6', '#f0b02e']), 12);
    },
    end() { G.flood = 0; G.floodWave = null; },
  },

  boars: {
    name: 'Atak dzików', icon: '🐗', hint: 'Przeskakuj je!', dur: 17,
    plan: C => ({ g: Array.from({ length: 7 }, (_, i) => { const t = 1 + i * 1.9, r = pickRacer(C, 0); return [r1(t), r1(r.progress + r.speed * (t + 2) + rand(-4, 14)), Math.random() < 0.5 ? -1 : 1]; }) }),
    start(ev) {
      const g = new GB(), c = '#5b4334'; g.add(loft([[-0.85, 0.75, 0.3, 0.32], [-0.2, 0.8, 0.45, 0.45], [0.4, 0.85, 0.42, 0.46], [0.85, 0.72, 0.27, 0.3], [1.2, 0.6, 0.13, 0.14]], 12, 3), (x, y) => (y > 1.05 ? '#33251d' : c));
      for (const s of [-1, 1]) { g.cone(0.06, 0.34, 4, '#f3ead0', s * 0.2, 0.7, 1.05, 0.2, 0, -s * 0.5); g.cone(0.1, 0.25, 4, '#33251d', s * 0.2, 1.12, 0.6); g.ico(0.06, '#ff3a1f', s * 0.2, 0.88, 0.86); for (const z of [-0.5, 0.45]) g.box(0.15, 0.5, 0.16, '#33251d', s * 0.24, 0.25, z); }
      for (let i = 0; i < 5; i++) g.cone(0.08, 0.35, 4, '#1f1612', 0, 1.3, -0.5 + i * 0.25, -0.4); const geo = g.geo(1), rd = rng(ev.seed); ev.b = [];
      for (const [t, s, d] of ev.p.g) for (let k = 0; k < 5; k++) { const o = new THREE.Mesh(geo, MAT); o.castShadow = true; o.visible = false; ev.group.add(o); ev.b.push({ t: t + rd() * 0.7, s: s + (k - 2) * 2.4 + rd(), d, o, v: 10 + rd() * 3, ph: rd() * 6 }); }
    },
    update(ev, L, dt) {
      const T = G.world.track, far = T.hw + 13;
      for (const b of ev.b) {
        const u = L - b.t; if (u < 0) { continue; }
        const lat = b.d * (far - u * b.v); if (lat * b.d < -far) { b.o.visible = false; continue; }
        if (!b.o.visible) { b.o.visible = true; if (Math.random() < 0.4) { const q = T.at(b.s); Sfx.at('oink', q.x, q.z); } }
        const p = T.at(b.s, lat);
        if (b.fly) { b.fly += dt; b.o.position.y += (12 - b.fly * 26) * dt; b.o.rotation.x += dt * 9; continue; }
        b.o.position.set(p.x, p.y + Math.abs(Math.sin(L * 13 + b.ph)) * 0.25, p.z); b.o.rotation.set(Math.sin(L * 13 + b.ph) * 0.14, p.h - b.d * Math.PI / 2, 0);
        if (Math.random() < 0.3) G.world.parts.emit(p.x, p.y + 0.2, p.z, rand(-1, 1), 1.4, rand(-1, 1), 0.6, 0.35, pick(G.world.map.road));
        for (const h of G.mine()) if (h.track === T && h.alt < 0.95 && Math.hypot(h.x - p.x, h.z - p.z) < 1.55) { if (h.star > 0 || G.hurt(h, 'spin', 'spotkanie z dzikiem')) b.fly = 0.01; }
      }
    },
  },

  rift: {
    name: 'Wyrwa do piekła', icon: '🔥', hint: 'Skrót dla odważnych. Skacz nad kulami ognia!', dur: 20,
    plan: C => ({ s: r1(C.order[0].progress + 115), cut: 300, lat: r1((Math.random() < 0.5 ? -1 : 1) * C.track.hw * 0.45) }),
    start(ev) {
      const T = G.world.track, a = ev.in = T.at(ev.p.s, ev.p.lat), b = ev.out = T.at(ev.p.s + ev.p.cut, ev.p.lat), rd = rng(ev.seed);
      const mk = (p, c1, c2, c3) => { const o = new THREE.Group(), g = new GB(), l = new GB(); g.base = l.base = M(0, 0, 0, 0, p.h); l.cyl(3, 3, 0.05, 9, c1, 0, 0.11, 0); l.cyl(2.1, 2.1, 0.05, 8, c2, 0, 0.15, 0); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; g.cone(0.5 + rd() * 0.4, 0.9 + rd() * 0.9, 4, '#2c1512', Math.cos(q) * 3.4, 0.25, Math.sin(q) * 3.4, Math.sin(q) * 0.5, 0, -Math.cos(q) * 0.5); }
        const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 2.5, 26, 10, 1, true), new THREE.MeshBasicMaterial({ color: c3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.y = 13; o.add(g.mesh(), new THREE.Mesh(l.geo(), GLOW), m); o.position.set(p.x, p.y, p.z); ev.group.add(o); return o; };
      ev.a = mk(a, '#ff5a12', '#ffd23f', '#ff4a12'); ev.b = mk(b, '#2fae6a', '#b8ffd6', '#7dffb2');
      const s = signMesh('PIEKŁO', 5, 1.4, { bg: '#2c1512', fg: '#ff8a1f' }); s.position.set(a.x, a.y + 5, a.z); s.rotation.y = a.h + Math.PI; ev.group.add(s); Sfx.play('rumble');
    },
    update(ev, L) {
      const k = smooth(0, 1, L) * (1 - smooth(19, 20, L)), T = G.world.track; ev.a.scale.setScalar(Math.max(0.01, k)); ev.b.scale.setScalar(Math.max(0.01, k));
      if (Math.random() < 0.7) G.world.parts.emit(ev.in.x + rand(-2, 2), ev.in.y + 0.3, ev.in.z + rand(-2, 2), rand(-1, 1), rand(4, 9), rand(-1, 1), 0.8, 0.55, pick(['#ffcf2e', '#ff7a12', '#e02a0a']));
      if (k > 0.8) for (const h of G.mine()) if (h.track === T && !h.lift && h.alt < 1.2 && h.hellCd <= 0 && h.progress < ev.p.s + 8 && Math.hypot(h.x - ev.in.x, h.z - ev.in.z) < 3.1) G.enterHell(h, ev.p.s, ev.p.cut);
    },
  },
};
