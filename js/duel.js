// Pojedynek samuraja: wyzwanie, przerywnik filmowy, sygnał i rozstrzygnięcie.
//
// dare  -> samuraj rzuca wyzwanie; ofiara ma 0,8 s na unik
// duel  -> obaj stają naprzeciw siebie i rusza przerywnik (INTRO sekund), potem losowa cisza i sygnał
// draw  -> gracz uderzył; ms = czas reakcji od sygnału, który widział u siebie (99999 = falstart)
// dres  -> gospodarz ogłasza wynik wszystkim naraz, więc każdy widzi to samo
'use strict';

const DUEL_INTRO = 3.4, DUEL_GAP = 7, FOUL = 99999;

Object.assign(G, {
  canDuel(v) { return !v.duel && !v.lifted && !v.peace && !(v.spin > 0) && !(v.star > 0) && !(v.duelCd > this.t) && !Hell.is(v.x); },
  myDuel() { const m = this.my(); return m?.duel ? this.duels.get(m.duel) : null; },

  applyAct3(a, r) {
    if (a.k === 'dare') {
      const v = this.racers.get(a.tg); if (!v) return; FloatText.add('WYZWANIE!', '#ff5b3d', r.x, r.y + 3.8, r.z, 1.5); Sfx.at('bell', r.x, r.z); if (!v.owned || !this.canDuel(v)) return;
      this.threat(v, 0.8); if (v.id === this.me) this.prompt('SAMURAJ RZUCA WYZWANIE!'); this.later(0.8, () => {
        if (this.iframe(v)) { this.onPerfect(v); return; } if (!this.canDuel(v) || !this.racers.has(r.id) || r.duel) return; const s = this.duelSpot((r.x + v.x) / 2, (r.z + v.z) / 2), q = k => Math.round(k * 100) / 100;
        this.act({ k: 'duel', r: v.id, by: r.id, id: v.id + 'd' + (++this.eid), at: q(this.t + 0.15), sig: q(rand(0.9, 3.6)), x: q(s.x), z: q(s.z), h: q(s.h) });
      });
    } else if (a.k === 'duel') this.startDuel(a, r);
    else if (a.k === 'draw') { const d = this.duels.get(a.id); if (!d || d.res || !isNum(a.ms) || r.id in d.draw) return; d.draw[r.id] = a.ms; if (a.ms >= FOUL) Sfx.at('sword', r.x, r.z); }
    else if (a.k === 'dres') { const d = this.duels.get(a.id); if (d && !d.res) this.duelResult(d, a); }
    else this.applyAct4(a, r);
  },
  /** Płaskie, wolne miejsce na dwa konie. */
  duelSpot(x, z) {
    let best = null; for (let k = 0; k < 40; k++) { const a = k * 2.4, d = k * 1.5, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; for (let j = 0; j < 4; j++) { const h = j * Math.PI / 4, s = Math.sin(h), c = Math.cos(h); let ok = Math.hypot(X, Z) < LAND_R - 30, lo = 1e9, hi = -1e9; for (let q = -9; q <= 9 && ok; q += 3) { const px = X + s * q, pz = Z + c * q; ok = !this.world.push(px, pz, 1.6) && !this.world.wet(px, pz); const y = Land.y(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (!ok) continue; const sc = hi - lo + d * 0.12; if (!best || sc < best.sc) best = { x: X, z: Z, h, sc }; if (sc < 1) return best; } } return best || { x, z, h: 0 };
  },
  startDuel(a, v) {
    const r = this.racers.get(a.by); if (!r || r === v || r.duel || v.duel || ![a.at, a.sig, a.x, a.z, a.h].every(isNum)) return; const d = { id: a.id, a: r, b: v, at: a.at, sig: DUEL_INTRO + clamp(a.sig, 0.8, 5), x: a.x, z: a.z, h: a.h, draw: {}, shown: 0, res: null, cut: -1 }; this.duels.set(a.id, d); r.duel = v.duel = a.id; r.duelCd = a.at + 20; v.duelCd = a.at + 42;
    for (const q of [r, v]) { q.dodge = 0; q.grind = null; q.whirl = 0; q.leash = null; q.drift = 0; q.boost = 0; if (q.bot && q.owned) d['bot' + q.id] = Math.random() < 0.07 ? FOUL : rand(280, 620); } HUD.toast(`Pojedynek: ${r.name} kontra ${v.name}`); if (r.id === this.me || v.id === this.me) { Sfx.play('gong'); UI.duel(d); }
  },
  duelPress() { const d = this.myDuel(), u = this.t - (d?.at ?? 0); if (!d || d.res || this.me in d.draw || u < DUEL_INTRO) return; const ms = d.shown ? Math.round(performance.now() - d.shown) : FOUL; this.act({ k: 'draw', r: this.me, id: d.id, ms }); UI.duelPressed(ms); },

  /** Ustawia mojego konia w miejscu pojedynku. */
  duelMove(r, dt) {
    const d = this.duels.get(r.duel); if (!d) { r.duel = null; return; } const s = r === d.a ? -1 : 1, sn = Math.sin(d.h), cs = Math.cos(d.h); let k = s * DUEL_GAP, spd = 0;
    if (d.res) { const u = this.t - d.res.t; if (d.res.win === r) { k = lerp(k, -s * DUEL_GAP * 1.25, smooth(0.12, 0.34, u)); spd = u > 0.12 && u < 0.4 ? 45 : 0; } else if (d.res.win && u > 0.3 && !(r.spin > 0)) r.spin = 1.2; }
    const x = d.x + sn * k, z = d.z + cs * k; if (Math.hypot(x - r.x, z - r.z) > 4 && !d.res) r.tp++; r.x = x; r.z = z; r.y = this.world.ground(x, z); r.h = d.h + (s > 0 ? Math.PI : 0); r.speed = spd; r.vx = r.vz = 0; r.vy = 0; r.alt = 0; r.ground = true; r.glide = false; if (r.spin > 0) r.spin -= dt;
  },
  updateDuels() {
    for (const d of [...this.duels.values()]) {
      const u = this.t - d.at, mine = d.a.id === this.me || d.b.id === this.me, gone = !this.racers.has(d.a.id) || !this.racers.has(d.b.id);
      if (gone) { this.duels.delete(d.id); d.a.duel = d.b.duel = null; if (mine) UI.duelClose(); continue; }
      for (const q of [d.a, d.b]) if (q.owned && q.bot && !d.res && !(q.id in d.draw)) { const ms = d['bot' + q.id]; if (ms >= FOUL ? u > lerp(DUEL_INTRO, d.sig, 0.7) : u > d.sig + ms / 1000) this.act({ k: 'draw', r: q.id, id: d.id, ms: Math.round(ms) }); }
      if (u >= d.sig && !d.shown && !d.res) { d.shown = performance.now(); if (mine) { UI.duelSignal(d); Sfx.play('bell2'); Sfx.play('sword'); } }
      if (Math.random() < 0.7) { const a = Math.random() * TAU, R = rand(3, 15); this.world.parts.emit(d.x + Math.cos(a) * R, Land.y(d.x, d.z) + rand(2, 7), d.z + Math.sin(a) * R, 2.5, -1.2, 0.6, 2.2, 0.13, pick(['#f2a9c0', '#e88fae', '#f7c4d3'])); }
      if (d.res) { if (this.t - d.res.t > 2) this.duelEnd(d, mine); continue; } if (!Net.isHost) { if (u > d.sig + 7) this.duelEnd(d, mine); continue; }
      const A = d.draw[d.a.id], B = d.draw[d.b.id], foul = A >= FOUL || B >= FOUL; if (!(A !== undefined && B !== undefined) && !foul && u < Math.min(d.sig + 2.8, d.sig + Math.min(A ?? 9e4, B ?? 9e4) / 1000 + 0.7)) continue;
      const x = A ?? 5e4, y = B ?? 5e4; this.act({ k: 'dres', r: d.a.id, id: d.id, win: x === y ? null : x < y ? d.a.id : d.b.id, A: A ?? -1, B: B ?? -1 });
    }
  },
  duelResult(d, a) {
    const win = a.win === d.a.id ? d.a : a.win === d.b.id ? d.b : null; d.res = { t: this.t, win, lose: win && (win === d.a ? d.b : d.a), A: a.A, B: a.B }; if (win) { win.swing = win.swingD = 0.6; HUD.toast(`${win.name} wygrywa pojedynek`); this.later(0.24, () => { if (!this.world) return; Sfx.at('slash', d.x, d.z); this.slashFx(d, d.res.lose); }); } if (d.a.id === this.me || d.b.id === this.me) UI.duelEnd(d);
  },
  slashFx(d, v) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(v.x, v.y + 2, v.z); m.rotation.set(0, d.h + Math.PI / 2, 0.35, 'YXZ'); this.world.scene.add(m); const t0 = this.t; this.world.fx.push(() => { const u = (this.t - t0) / 0.55; m.scale.set(1, Math.max(0.01, 1 - u), 1); m.material.opacity = 1 - u; if (u >= 1) { disposeTree(m); return false; } return true; }); this.world.parts.burst(v.x, v.y + 2, v.z, 26, 9, 0.9, 0.28, ['#a31612', '#f2a9c0', '#ffffff']); if (this.myDuel() === d) this.shake = 0.8;
  },
  duelEnd(d, mine) {
    this.duels.delete(d.id); d.a.duel = d.b.duel = null; const w = d.res?.win, l = d.res?.lose; if (mine) UI.duelClose(); for (const q of [d.a, d.b]) if (q.owned) q.tp++;
    if (w) { if (w.owned) { w.inv = 1.2; w.boost = w.cls === 'samuraj' ? 4 : 1.8; if (w.cls === 'samuraj') w.buffs.wind = 14; w.kills++; if (w.id === this.me && w.cls === 'samuraj') this.prompt('DROGA WIATRU!'); } if (l.owned) { const c = Math.min(8, Math.ceil(l.coins * 0.25)); l.coins -= c; l.inv = 2.4; l.spin = 0.9; l.vy = 9; l.ground = false; const s = l === d.a ? -1 : 1; l.vx = Math.sin(d.h) * s * 22; l.vz = Math.cos(d.h) * s * 22; l.hp = Math.max(20, l.hp - 45); l.hpD = 4; if (l.id === this.me) this.hurtFx = 1; } if (Net.isHost) this.gain(w, 40, 'Wygrany pojedynek'); }
  },

  /** Kamera w przerywniku. Zwraca false, gdy mój koń nie bierze udziału. */
  duelCam(cam) {
    const d = this.myDuel(); if (!d) return false; const u = this.t - d.at, sn = Math.sin(d.h), cs = Math.cos(d.h), y0 = this.world.ground(d.x, d.z), me = this.my(), side = me === d.a ? -1 : 1, V = (along, lat, y) => [d.x + sn * along + cs * lat, y0 + y, d.z + cs * along - sn * lat];
    let p, l, fov = 50; const close = (s, k) => { p = V(s * (DUEL_GAP - 2.9), s * (1.5 - k * 0.5), 2.75); l = V(s * DUEL_GAP, 0, 2.45); fov = 42 - k * 6; };
    if (d.res) { const w = this.t - d.res.t; p = V(1.5, 11 - w * 0.8, 1.5); l = V(0, 0, 1.9); fov = 56; }
    else if (u < 1.3) { const a = -0.9 + u * 0.55; p = V(Math.sin(a) * 15, Math.cos(a) * 15, 5.5 - u * 1.8); l = V(0, 0, 1.7); }
    else if (u < 2.3) close(-1, u - 1.3); else if (u < DUEL_INTRO) close(1, u - 2.3);
    else { const k = Math.min(1, (u - DUEL_INTRO) / 4); p = V(side * (DUEL_GAP + 5.2 - k), 2.5 - k * 0.6, 2.9); l = V(-side * DUEL_GAP, -0.4, 2); fov = 46 - k * 6; }
    const cut = d.res ? 9 : u < 1.3 ? 0 : u < 2.3 ? 1 : u < DUEL_INTRO ? 2 : 3; if (cut !== d.cut) { d.cut = cut; if (cut === 1 || cut === 2) { UI.duelName(cut === 1 ? d.a : d.b); Sfx.play('drum'); } else if (cut === 3) UI.duelWait(); }
    const sh = this.shake * 0.4; cam.up.set(0, 1, 0); cam.position.set(p[0] + rand(-sh, sh), Math.max(p[1], this.world.ground(p[0], p[2]) + 0.7) + rand(-sh, sh), p[2]); cam.lookAt(...l); cam.fov = fov; cam.updateProjectionMatrix(); return true;
  },
});
