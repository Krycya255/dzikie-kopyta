// Klasy, broń, uniki, obrażenia, fale pirata i rytm HUS. Pojedynek samuraja jest w duel.js.
'use strict';

/** kind: melee = cięcie wokół siebie, thrust = pchnięcie do przodu (im szybciej jedziesz, tym mocniej), gun = pociski. */
const WEAPONS = {
  long: { icon: '⚔️', name: 'Miecz półtoraręczny', kind: 'melee', dmg: 36, cd: 0.75, stam: 17, reach: 4.7 },
  lance: { icon: '🔱', name: 'Kopia', kind: 'thrust', dmg: 16, cd: 1.1, stam: 20, reach: 7.5 },
  gun: { icon: '🔫', name: 'Dwa rewolwery', kind: 'gun', dmg: 14, cd: 0.24, mag: 12, reload: 2.2, pellets: 1, spread: 0.02, life: 0.7, speed: 100 },
  shot: { icon: '💥', name: 'Obrzyn', kind: 'gun', dmg: 11, cd: 0.75, mag: 2, reload: 2.5, pellets: 6, spread: 0.13, life: 0.26, speed: 100 },
  katana: { icon: '🗡️', name: 'Katana', kind: 'melee', dmg: 27, cd: 0.45, stam: 12, reach: 4.3 },
  bow: { icon: '🏹', name: 'Długi łuk', kind: 'gun', dmg: 34, cd: 1, mag: 1, reload: 0.95, pellets: 1, spread: 0.004, life: 0.95, speed: 82, arrow: true },
  cutlass: { icon: '🏴‍☠️', name: 'Kordelas', kind: 'melee', dmg: 31, cd: 0.6, stam: 14, reach: 4.4 },
  flint: { icon: '💣', name: 'Pistolet skałkowy', kind: 'gun', dmg: 46, cd: 0.4, mag: 1, reload: 1.9, pellets: 1, spread: 0.015, life: 0.6, speed: 95 },
};

// Nowa klasa = wpis tutaj + strój w riders.js + obsługa umiejętności w useAbility().
const CLASSES = {
  rycerz: { icon: '🛡️', name: 'Rycerz', weapons: ['long', 'lance'], ab: 'Stalowy wir', abText: 'Kręci się z mieczem i tnie wszystkich w dużym promieniu.', pas: 'Najwięcej zdrowia i mocny pancerz, ale trochę wolniejszy koń', cd: 12, hp: 130, armor: 0.82, speed: 0.97 },
  kowboj: { icon: '🤠', name: 'Kowboj', weapons: ['gun', 'shot'], ab: 'Lasso', abText: 'Łapie rywala przed sobą, spowalnia go, a kowboja przyciąga do przodu.', pas: 'Przeładowuje najszybciej i znajduje więcej monet', cd: 10, hp: 100, armor: 1, speed: 1 },
  samuraj: { icon: '⛩️', name: 'Samuraj', weapons: ['katana', 'bow'], ab: 'Wyzwanie', abText: 'Zmusza rywala do pojedynku. Kto pierwszy uderzy po sygnale, wygrywa. Zwycięski samuraj dostaje potężne przyspieszenie.', pas: 'Najszybszy koń i tańsze uniki', cd: 26, hp: 92, armor: 1, speed: 1.03 },
  pirat: { icon: '🐙', name: 'Pirat z głębin', weapons: ['cutlass', 'flint'], ab: 'Fala przypływu', abText: 'Przywołuje falę, na której pędzi szybciej od każdego konia. Fala zmywa rywali z drogi.', pas: 'Woda go nie spowalnia, tylko przyspiesza i leczy', cd: 15, hp: 110, armor: 0.95, speed: 1 },
};

function computeStats(rel, cls, up = {}) {
  const b = id => relicBonus(id, rel[id] || 0), C = CLASSES[cls], all = 1 + b('heart');
  return {
    speed: C.speed * (1 + b('horseshoe')) * (1 + 0.035 * (up.speed || 0)), acc: 1 + b('oats'), stam: 1 + b('lungs'), blade: (1 + b('whet')) * (1 + 0.1 * (up.dmg || 0)) * all, gun: (1 + b('silver')) * (1 + 0.1 * (up.dmg || 0)) * all, hp: Math.round((C.hp + 15 * (up.hp || 0)) * (1 + b('hide'))),
    glide: 1 + b('feather'), cdr: 1 - b('watch'), magnet: b('magnet') + (cls === 'kowboj' ? 1.5 : 0), leech: b('fangs'), reload: (1 - b('fingers')) * (cls === 'kowboj' ? 0.75 : 1), eye: b('eye'), stun: 1 - b('totem'), armor: C.armor, dodge: cls === 'samuraj' ? 0.78 : 1,
  };
}

const FloatText = {
  tex: new Map(), list: [],
  add(text, color, x, y, z, size = 1) {
    const k = text + color; let t = this.tex.get(k);
    if (!t) { if (this.tex.size > 120) return; const c = document.createElement('canvas'); c.width = 256; c.height = 80; const q = c.getContext('2d'); q.font = `${text.length > 8 ? 34 : 52}px "Alfa Slab One", Georgia, serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 11; q.lineJoin = 'round'; q.strokeStyle = '#1a0d0a'; q.strokeText(text, 128, 42); q.fillStyle = color; q.fillText(text, 128, 42); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.tex.set(k, t); }
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); o.position.set(x, y, z); o.scale.set(2.4 * size, 0.75 * size, 1); o.renderOrder = 20; G.world.scene.add(o); this.list.push({ o, t: 0, v: 2 + Math.random(), dx: rand(-1, 1) }); if (this.list.length > 50) this.kill(this.list.shift());
  },
  kill(f) { f.o.material.dispose(); f.o.removeFromParent(); },
  update(dt) { this.list = this.list.filter(f => { f.t += dt; f.o.position.y += f.v * dt; f.o.position.x += f.dx * dt; f.o.material.opacity = Math.min(1, (0.95 - f.t) * 3); if (f.t > 0.95) { this.kill(f); return false; } return true; }); },
  clear() { this.list.forEach(f => this.kill(f)); this.list = []; },
};

/** Grzbiet fali: używany przez pirata i potop piwny. */
function makeWave(w, col, foam) {
  const g = new GB(), P = [[-4.5, 0], [-2.8, 0.9], [-1, 2], [0.3, 2.7], [1.3, 2.6], [1.1, 1.9], [0.7, 1.1], [0.9, 0.4], [1.8, 0]], N = 16, at = (i, j) => { const u = i / N * 2 - 1, k = Math.sqrt(Math.max(0, 1 - u * u * 0.96)); return [u * w, P[j][1] * k * (0.92 + hash2(i, 4) * 0.16) - 0.1, P[j][0] * (0.5 + k * 0.5) - u * u * 2.4]; }, C = j => (j >= 2 && j <= 4 ? foam : mixHex(col, foam, j / 14));
  for (let i = 0; i < N; i++) for (let j = 0; j < P.length - 1; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); g.triC(a, d, b, C(j), C(j + 1), C(j)); g.triC(b, d, c, C(j), C(j + 1), C(j + 1)); }
  const m = new THREE.Mesh(g.geo(1.2), detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.86, side: THREE.DoubleSide }), { scale: 0.5, bump: 0.12, amp: 0.4 })); m.castShadow = true;
  const f = new GB(); for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26 * 2 - 1, k = Math.sqrt(1 - u * u * 0.96); f.ico(0.32 + hash2(i, 6) * 0.3, '#ffffff', u * w, 2.55 * k, 1 * (0.5 + k * 0.5) - u * u * 2.4 + hash2(i, 7) * 0.4, [1, 0.7, 1], 1); } m.add(f.mesh(MATH, 2)); return m;
}

Object.assign(G, {
  bullets: [], swings: [], timers: [], zones: [], waves: [], npcs: [], duels: new Map(), moon: false, lowG: 1,

  resetCombat() { this.bullets = []; this.swings = []; this.timers = []; this.zones = []; this.waves = []; this.npcs = []; this.duels.clear(); this.moon = false; this.lowG = 1; FloatText.clear(); },
  later(d, fn) { this.timers.push({ at: this.t + d, fn }); },
  buff(r, k) { return r.buffs[k] > 0; },
  /** Przy ladzie sklepu nikt nikogo nie rusza. */
  peace(r) { return r.peace; },
  safe(r) { return r.star > 0 || r.inv > 0 || !!r.lift || !!r.duel || r.peace; },

  // ----- uniki --------------------------------------------------------------
  dodge(r, steer) {
    if (r.dodge > 0 || r.spin > 0 || r.lift || r.duel || r.grind || r.stun > 0 || this.t < 0) return;
    const air = !r.ground && r.alt > 0.8, cost = (air ? 14 : 34) * r.S.dodge; if (r.stam < cost) { if (r.id === this.me && !(this.tiredT > this.t)) { this.tiredT = this.t + 0.8; this.prompt('Brak sił!'); Sfx.play('lose', 0.5); } return; }
    if (!this.buff(r, 'stam')) r.stam -= cost; r.stamD = 0.45; r.dodgeK = air ? 'trick' : Math.abs(steer) > 0.25 ? 'roll' : 'slide'; r.dodgeD = air ? 0.62 : r.dodgeK === 'roll' ? 0.52 : 0.6; r.dodge = r.dodgeD; r.dodgeDir = Math.sign(steer) || 1; r.perfect = false; r.drift = 0; r.charge = 0;
    if (r.dodgeK === 'slide') r.speed += 5; Sfx.at('dodge', r.x, r.z); this.world.parts.burst(r.x, r.y + 0.3, r.z, 6, 4, 0.5, 0.4, this.world.road, 4);
  },
  /** Czy właśnie trwa chwila nietykalności z uniku. */
  iframe(r) { const e = r.dodgeD - r.dodge; return r.dodge > 0 && (r.dodgeK === 'roll' ? e > 0.02 && e < 0.42 : r.dodgeK === 'slide' ? e > 0.03 && e < 0.33 : false); },
  onPerfect(r) {
    if (r.perfect) return; r.perfect = true; r.boost = Math.max(r.boost, 0.55 + r.S.eye); r.stam = Math.min(100, r.stam + 22); this.world.parts.burst(r.x, r.y + 1.3, r.z, 14, 7, 0.6, 0.22, ['#bff4ff', '#ffffff'], 0); Sfx.at('perfect', r.x, r.z);
    if (r.id === this.me) { this.gain(r, 3, 'Perfekcyjny unik'); HUD.pop($('#hPerfect'), 'PERFEKCYJNIE!'); }
  },
  /** Zapowiedź trafienia za eta sekund: graczowi pokazuje pierścień, botowi daje szansę na unik. */
  threat(r, eta, jump = false) {
    if (!r.owned || this.safe(r)) return; if (!r.threat || r.threat.at < this.t || r.threat.at > this.t + eta) r.threat = { at: this.t + eta, d: eta };
    if (r.bot && Math.random() < 0.55) { if (jump && Math.random() < 0.7) r.ai.jumpAt = this.t + eta - rand(0.1, 0.25); else r.ai.dodgeAt = this.t + eta - rand(0.02, 0.36); }
  },

  // ----- obrażenia ----------------------------------------------------------
  /** Liczy właściciel trafionego konia. Zwraca false, gdy trafienie nie weszło. */
  damage(r, d, by) {
    if (!r.owned || this.safe(r) || (!this.set.pvp && by !== r.id && this.racers.has(by))) return false; if (this.iframe(r)) { this.onPerfect(r); return false; }
    d = Math.round(d * r.S.armor * (this.moon ? 1.6 : 1)); if (r.shield > 0) { const s = Math.min(r.shield, d); r.shield -= s; d -= s; if (r.shield <= 0 && r.id === this.me) this.prompt('Tarcza pękła!'); } r.hp -= d; r.hpD = 4; r.speed *= 0.9; const dead = r.hp <= 0; this.act({ k: 'hit', r: r.id, by, d });
    if (dead) {
      r.hp = r.maxHp; r.speed = 0; r.vx = r.vz = 0; r.spin = 1.6 * r.S.stun; r.inv = r.spin + 2.4; r.drift = 0; r.boost = 0; r.dodge = 0; r.grind = null; r.leash = null; r.surf = 0; r.whirl = 0; const c = Math.min(8, Math.ceil(r.coins * 0.25)); r.coins -= c; r.deaths++;
      this.act({ k: 'kill', r: r.id, by, c }); if (r.id === this.me) { HUD.died(); Sfx.play('died'); }
    } else r.inv = Math.max(r.inv, 0.22);
    return true;
  },
  hurt(r, kind, msg, dmg = 16) {
    if (this.safe(r)) return false; if (this.iframe(r)) { this.onPerfect(r); return false; } r.grind = null; r.dodge = 0;
    const H = { spin: [0.3, 0.75, 0, 2.4], blast: [0.4, 0.95, 10, 2.7], twist: [0.7, 1.2, 15, 3], trip: [0.5, 0, 0, 0.8], burn: [0, 1, 4, 2.8] }[kind];
    r.inv = 0; if (dmg) this.damage(r, dmg, kind); r.speed *= H[0]; r.vx *= H[0]; r.vz *= H[0]; r.spin = Math.max(r.spin, H[1] * r.S.stun); if (H[2]) { r.vy = H[2]; r.ground = false; } r.inv = Math.max(r.inv, H[3]); r.stun = kind === 'trip' ? 0.35 : 0; r.drift = 0; r.charge = 0; r.boost = 0;
    Sfx.at(kind === 'trip' ? 'thud' : 'hurt', r.x, r.z); if (r.id === this.me) this.shake = Math.max(this.shake, 0.6); if (msg && !r.bot) this.act({ k: 'say', r: r.id, m: msg }); return true;
  },

  // ----- broń ---------------------------------------------------------------
  weapon(r) { return CLASSES[r.cls].weapons[r.wi] || CLASSES[r.cls].weapons[0]; },
  /** Najlepszy cel w stożku przed koniem (inni gracze i potwory). */
  target(r, range, cone, back = false, players = false) {
    const h = r.h + (back ? Math.PI : 0); let best = null, bs = 1e9; const test = (q, y) => { const dx = q.x - r.x, dz = q.z - r.z, d = Math.hypot(dx, dz); if (d > range || Math.abs(q.y - r.y) > 30) return; const a = Math.abs(angDiff(Math.atan2(dx, dz), h)); if (a > cone) return; const s = d + a * 90; if (s < bs) { bs = s; best = { q, y: q.y + y }; } };
    for (const q of this.racers.values()) if (q !== r && !q.lifted && !(q.star > 0)) test(q, 1.4); if (!players) for (const n of this.npcs) if (!n.dead) test(n, 1.4); return best;
  },
  aimAt(r, back, v) {
    const b = this.target(r, 72, 0.32, back); if (!b) return { h: r.h + (back ? Math.PI : 0), vy: 0 }; const q = b.q; let t = 0; for (let i = 0; i < 3; i++) t = Math.hypot(q.x + (q.vx || 0) * t - r.x, q.z + (q.vz || 0) * t - r.z) / v;
    return { h: Math.atan2(q.x + (q.vx || 0) * t - r.x, q.z + (q.vz || 0) * t - r.z), vy: (b.y - r.y - 2) / Math.max(t, 0.05) };
  },
  attack(r, back) {
    const w = this.weapon(r), W = WEAPONS[w]; if (this.t < 0.5 || r.atk > 0 || r.spin > 0 || r.lift || r.duel || r.dodge > 0 || r.whirl > 0 || r.peace) return;
    if (W.kind !== 'gun') { if (r.stam < W.stam) return; if (!this.buff(r, 'stam')) r.stam -= W.stam; r.stamD = 0.4; r.atk = W.cd; this.act({ k: 'swing', r: r.id, w }); return; }
    if (r.reload[w] > 0) return; r.ammo[w] ??= W.mag; r.atk = W.cd; if (--r.ammo[w] <= 0) r.reload[w] = W.reload * r.S.reload;
    const a = this.aimAt(r, back, W.speed), q = v => Math.round(v * 100) / 100; this.act({ k: 'fire', r: r.id, w, x: q(r.x + Math.sin(a.h) * 1.6), y: q(r.y + 2), z: q(r.z + Math.cos(a.h) * 1.6), h: q(a.h), vy: q(clamp(a.vy, -40, 40)), d: q(W.dmg * r.S.gun * (this.buff(r, 'dmg') ? 1.3 : 1)), n: Math.floor(Math.random() * 1e6) });
  },
  hitNpc(n, r, d) { if (r.owned) this.act({ k: 'nhit', r: r.id, n: n.key, d: Math.round(d) }); },

  updateCombat(dt) {
    const W = this.world; for (const x of this.timers.filter(q => q.at <= this.t)) x.fn(); this.timers = this.timers.filter(q => q.at > this.t);
    // pociski
    this.bullets = this.bullets.filter(b => {
      const x0 = b.x, z0 = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt; b.o.position.set(b.x, b.y, b.z); let gone = b.life <= 0; const l = Math.hypot(b.x - x0, b.z - z0) || 1, ux = (b.x - x0) / l, uz = (b.z - z0) / l;
      const cross = (v, R) => { const px = v.x - x0, pz = v.z - z0, f = clamp(px * ux + pz * uz, 0, l); return Math.hypot(px - ux * f, pz - uz * f) < R && Math.abs(b.y - v.y - 1.4) < 1.8; };
      if (!gone) for (const v of this.racers.values()) { if (v.id === b.by || v.lifted || !cross(v, 1.15)) continue; if (v.owned) { if (v.inv > 0 && v.inv <= 0.22 && b.pel) v.inv = 0; if (this.damage(v, b.d, b.by) || !this.iframe(v)) gone = true; } else if (!(v.flags & (F.ROLL | F.SLIDE))) gone = true; if (gone) break; }
      if (!gone) for (const n of this.npcs) if (!n.dead && cross(n, n.R)) { gone = true; const r = this.racers.get(b.by); if (r) this.hitNpc(n, r, b.d); break; }
      if (!gone && !Hell.is(b.x) && (b.y < Land.y(b.x, b.z) || W.push(b.x, b.z, 0.05, b.y))) { gone = true; W.parts.burst(b.x, b.y, b.z, 3, 4, 0.3, 0.2, ['#d8c29a', '#8a8078']); }
      if (gone) disposeTree(b.o); return !gone;
    });
    // cięcia i pchnięcia
    this.swings = this.swings.filter(q => {
      q.t -= dt; if (q.t > 0) return true; const r = q.r, w = WEAPONS[q.w], th = w.kind === 'thrust', d = (w.dmg + (th ? r.speed * 1.1 : 0)) * r.S.blade * (r.owned && this.buff(r, 'dmg') ? 1.3 : 1), inR = v => { const dx = v.x - r.x, dz = v.z - r.z, D = Math.hypot(dx, dz); return D < w.reach && Math.abs(v.y - r.y) < 2.8 && Math.abs(angDiff(Math.atan2(dx, dz), r.h)) < (th ? 0.42 : 2.3); };
      for (const v of this.mine()) if (v !== r && inR(v)) this.damage(v, d, r.id); if (r.owned) for (const n of this.npcs) if (!n.dead && inR({ x: n.x, y: n.y, z: n.z })) this.hitNpc(n, r, d); return false;
    });
    // wir rycerza
    for (const r of this.racers.values()) if (r.whirl > 0) {
      r.whirl -= dt; const u = 1.7 - r.whirl; if (Math.random() < 0.8) { const a = this.t * 15 + Math.random(), R = rand(4, 8); W.parts.emit(r.x + Math.sin(a) * R, r.y + rand(0.8, 2), r.z + Math.cos(a) * R, Math.cos(a) * 9, 1, -Math.sin(a) * 9, 0.35, 0.2, pick(['#e8eef2', '#ffd95e', '#c9a06c'])); }
      if (u > 0.4 && Math.floor((u - 0.4) / 0.3) !== r.whirlN) { r.whirlN = Math.floor((u - 0.4) / 0.3); Sfx.at('sword', r.x, r.z); for (const v of this.mine()) if (v !== r && Math.hypot(v.x - r.x, v.z - r.z) < 8.5 && Math.abs(v.y - r.y) < 3.5) { if (this.damage(v, 17 * r.S.blade, r.id)) { const D = Math.hypot(v.x - r.x, v.z - r.z) || 1; v.vx += (v.x - r.x) / D * 12; v.vz += (v.z - r.z) / D * 12; } } if (r.owned) for (const n of this.npcs) if (!n.dead && Math.hypot(n.x - r.x, n.z - r.z) < 8.5) this.hitNpc(n, r, 17 * r.S.blade); }
    } else r.whirlN = -1;
    this.updateWaves(dt); this.updateZones(); this.updateDuels(dt); FloatText.update(dt);
  },

  // ----- fale -----------------------------------------------------------------
  /** by = id pirata (fala jedzie pod nim) albo swobodna fala z x, z, h, v. */
  addWave(o) { const m = makeWave(o.w || 7, o.col || '#1f6f78', o.foam || '#bfeee6'); this.world.scene.add(m); this.waves.push({ w: 7, life: 4.6, t0: this.t, done: new Set(), ...o, m }); },
  updateWaves() {
    const W = this.world; this.waves = this.waves.filter(w => {
      const age = this.t - w.t0, r = w.by && this.racers.get(w.by), k = smooth(0, 0.35, age) * (1 - smooth(w.life - 0.6, w.life, age)); if (age > w.life || (w.by && (!r || r.lift || r.duel || r.spin > 0 || Hell.is(r.x)))) { if (r) r.surf = 0; W.parts.burst(w.m.position.x, w.m.position.y + 1, w.m.position.z, 26, 9, 0.9, 0.6, [w.foam || '#bfeee6', '#ffffff', w.col || '#1f6f78']); disposeTree(w.m); return false; }
      let x, z, h; if (r) { x = r.x; z = r.z; h = r.h; r.surf = k; } else { h = w.h; x = w.x + Math.sin(h) * w.v * age; z = w.z + Math.cos(h) * w.v * age; } const s = Math.sin(h), c = Math.cos(h), y = W.ground(x, z, r ? r.y + 1 : 1e9); w.m.position.set(x, y - (r ? 0.1 : 0.2), z); w.m.rotation.y = h; w.m.scale.set(1, Math.max(0.01, k * (1 + Math.sin(this.t * 6) * 0.06)), 1);
      for (let i = 0; i < 2; i++) { const l = rand(-w.w, w.w); W.parts.emit(x + c * l + s, y + 1.6 * k, z - s * l + c, rand(-2, 2) + s * 6, rand(2, 6), rand(-2, 2) + c * 6, 0.6, 0.4, pick(['#ffffff', w.foam || '#bfeee6']), 12); }
      for (const v of this.mine()) { if (v === r) continue; const dx = v.x - x, dz = v.z - z, f = dx * s + dz * c, l = Math.abs(dx * c - dz * s); if (l > w.w || Math.abs(v.y - y) > 6) continue; if (w.ride) { if (f > -5 && f < 3.5 && v.alt < 2.5) { v.boost = Math.max(v.boost, 0.35); v.surf = 0.6; if (v.id === this.me && !(this.surfT > this.t)) { this.surfT = this.t + 9; this.prompt('SURFUJESZ!'); } } continue; }
        if (f > 0 && f < 13 && !w.done.has(v.id) && !v.wt) { v.wt = 1; this.later(1.2, () => { v.wt = 0; }); this.threat(v, clamp((f - 2) / 26, 0.15, 0.6), true); } if (f > -2.5 && f < 2.6 && k > 0.5 && !w.done.has(v.id) && v.alt < 1.4) { w.done.add(v.id); if (this.damage(v, 22, w.by)) { v.vx += s * 16 + c * Math.sign(dx * c - dz * s) * 10; v.vz += c * 16 - s * Math.sign(dx * c - dz * s) * 10; v.spin = Math.max(v.spin, 0.5); } } }
      if (r?.owned) for (const n of this.npcs) if (!n.dead && !w.done.has(n) && Math.hypot(n.x - x - s, n.z - z - c) < w.w * 0.8) { w.done.add(n); this.hitNpc(n, r, 40); } return true;
    });
  },

  // ----- strefy: zapowiedziane uderzenia w ziemię ----------------------------------
  /** z: { x, z, r, d (sekundy do uderzenia), dmg, fx(kolor), done() } */
  addZone(z) {
    const N = 40, W = this.world, p = [], uv = [], P = (i, R) => { const a = i / N * TAU, x = z.x + Math.sin(a) * R, q = z.z + Math.cos(a) * R; return [x, W.ground(x, q) + 0.2, q]; }; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = P(i, z.r * j / 3), b = P(i, z.r * (j + 1) / 3), c = P(i + 1, z.r * (j + 1) / 3), d = P(i + 1, z.r * j / 3); p.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(j / 3, 0, (j + 1) / 3, 0, (j + 1) / 3, 0, j / 3, 0, (j + 1) / 3, 0, j / 3, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(z.col || '#ff2a12') }, k: { value: 0 } }, vertexShader: 'varying float u; void main(){ u = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float k; varying float u; void main(){ float e = smoothstep(0.88, 0.95, u); gl_FragColor = vec4(c * (1.0 + e * 1.5), 0.18 + e * 0.75 + step(u, k) * 0.34); }' })); W.scene.add(o); this.zones.push({ ...z, o, at: this.t + z.d, warned: new Set() });
  },
  updateZones() {
    this.zones = this.zones.filter(z => {
      const u = this.t - z.at; z.o.material.uniforms.k.value = 1 - clamp(-u / z.d, 0, 1); for (const r of this.mine()) if (!z.warned.has(r.id) && u > -0.6 && u < 0 && Math.hypot(r.x - r.vx * u - z.x, r.z - r.vz * u - z.z) < z.r) { z.warned.add(r.id); this.threat(r, -u); }
      if (u < 0) return true; z.done?.(); for (const r of this.mine()) if (r.alt < 4 && Math.hypot(r.x - z.x, r.z - z.z) < z.r) this.hurt(r, z.kind || 'blast', z.msg, z.dmg); disposeTree(z.o); return false;
    });
  },

  // ----- umiejętności klas ---------------------------------------------------
  useAbility(r) {
    const C = CLASSES[r.cls]; if (r.cd > 0 || r.spin > 0 || r.lift || r.duel || r.grind || r.peace || this.t < 0) return; const me = r.id === this.me;
    if (r.cls === 'rycerz') this.act({ k: 'whirl', r: r.id });
    else if (r.cls === 'pirat') { if (Hell.is(r.x)) return; this.act({ k: 'wave', r: r.id }); }
    else { const b = this.target(r, r.cls === 'samuraj' ? 48 : 46, 0.75, false, true); if (!b || (r.cls === 'samuraj' && !this.canDuel(b.q)) || !this.set.pvp) { if (me) this.prompt(!this.set.pvp ? 'Walka jest wyłączona' : r.cls === 'samuraj' ? 'Brak rywala do pojedynku' : 'Nikogo w zasięgu lassa'); return; } this.act({ k: r.cls === 'samuraj' ? 'dare' : 'lasso', r: r.id, tg: b.q.id }); }
    r.cd = C.cd * r.S.cdr * (this.buff(r, 'cdr') ? 0.6 : 1);
  },
  applyAct2(a, r) {
    const W = this.world;
    switch (a.k) {
      case 'swing': if (WEAPONS[a.w]?.kind === 'gun' || !WEAPONS[a.w]) break; r.swing = r.swingD = 0.42; r.side = r.side === 1 ? -1 : 1; this.swings.push({ r, w: a.w, t: 0.17 }); Sfx.at('sword', r.x, r.z); break;
      case 'fire': {
        const w = WEAPONS[a.w]; if (!w?.mag || ![a.x, a.y, a.z, a.h, a.vy, a.d, a.n].every(isNum) || this.bullets.length > 120) break; r.swing = r.swingD = 0.3; Sfx.at(w.arrow ? 'arrow' : a.w === 'gun' ? 'shot' : 'shotgun', a.x, a.z); if (!w.arrow) W.parts.burst(a.x, a.y, a.z, 6, 5, 0.22, 0.3, ['#ffe9a0', '#ff9a2b', '#8a8078'], 0); const rd = rng(a.n);
        for (let i = 0; i < w.pellets; i++) { const h = a.h + (rd() - 0.5) * 2 * w.spread, o = new THREE.Mesh(new THREE.BoxGeometry(w.arrow ? 0.06 : 0.09, w.arrow ? 0.06 : 0.09, 1.5), new THREE.MeshBasicMaterial({ color: w.arrow ? new THREE.Color(1, 0.85, 0.6) : new THREE.Color(3, 2, 0.8) })); o.rotation.y = h; o.position.set(a.x, a.y, a.z); W.scene.add(o); this.bullets.push({ by: r.id, x: a.x, y: a.y, z: a.z, vx: Math.sin(h) * w.speed, vy: a.vy, vz: Math.cos(h) * w.speed, d: Math.min(90, a.d), life: w.life, o, pel: w.pellets > 1 }); } break;
      }
      case 'hit': {
        if (!isNum(a.d)) break; W.parts.burst(r.x, r.y + 1.7, r.z, 7, 6, 0.5, 0.2, ['#a31612', '#6b0b0a']); Sfx.at('hit', r.x, r.z); FloatText.add(String(a.d), r.id === this.me ? '#ff5b3d' : a.by === this.me ? '#ffd95e' : '#d0ab87', r.x, r.y + 3, r.z);
        if (r.id === this.me) { this.shake = Math.max(this.shake, 0.45); this.hurtFx = 1; } const b = this.racers.get(a.by); if (b?.owned) { b.hp = Math.min(b.maxHp, b.hp + b.S.leech); if (b.id === this.me) HUD.marker(); } this.onHit?.(r, b); break;
      }
      case 'kill': { const b = this.racers.get(a.by); W.parts.burst(r.x, r.y + 1.5, r.z, 22, 9, 1, 0.35, ['#a31612', '#6b0b0a', '#ffc938']); if (!r.owned) r.deaths++; if (b && b !== r) { b.kills++; HUD.toast(`${b.name} ☠ ${r.name}`); if (b.owned) { b.boost = Math.max(b.boost, 1.3); b.coins += clamp(a.c | 0, 0, 8) + 4; } } else HUD.toast(`${r.name} ginie`); this.onKill(r, b === r ? null : b); break; }
      case 'whirl': r.whirl = 1.7; r.whirlN = -1; Sfx.at('lasso', r.x, r.z); for (const v of this.mine()) if (v !== r && Math.hypot(v.x - r.x, v.z - r.z) < 11) this.threat(v, 0.42); break;
      case 'wave': this.addWave({ by: r.id }); Sfx.at('wave', r.x, r.z); break;
      case 'lasso': { const v = this.racers.get(a.tg); if (!v) break; this.ropes.push({ a: r, b: v, t: 0.6, throw: this.t }); Sfx.at('lasso', r.x, r.z); if (v.owned) { this.threat(v, 0.6); this.later(0.6, () => { if (this.iframe(v)) { this.onPerfect(v); return; } if (!this.safe(v)) this.act({ k: 'leash', r: v.id, by: r.id }); }); } break; }
      case 'leash': { const b = this.racers.get(a.by); if (!b) break; this.ropes.push({ a: b, b: r, t: 2.4 }); r.leash = { by: b.id, t: 2.4 }; if (r.id === this.me) { this.prompt('MASZ LASSO NA SZYI!'); Sfx.play('hurt'); } if (b.owned) { b.boost = Math.max(b.boost, 1.2); this.gain(b, 6, 'Złapany na lasso'); } break; }
      case 'hus': FloatText.add('HUS!', a.p ? '#ffd95e' : '#fbe9c9', r.x + rand(-0.8, 0.8), r.y + 3.2, r.z, a.p ? 1.3 : 1); Sfx.at('hus', r.x, r.z); if (!r.owned && isNum(a.n)) r.hus = clamp(a.n, 0, 1); break;
      default: this.applyAct3(a, r);
    }
  },

  // ----- rytm HUS ---------------------------------------------------------------
  /** Jedno kliknięcie na uderzenie serca. Równo = seria rośnie, obok = seria spada o połowę. */
  husPress(r) {
    if (this.t < 0 || r.duel) return; const b = Sfx.beat(), e = Math.min(b.phase, 1 - b.phase) * b.period, idx = Math.round(b.n + b.phase); if (r.husI === idx) return; r.husI = idx; r.husT = this.t; const q = e < 0.1 ? 2 : e < 0.18 ? 1 : 0;
    if (!q) { r.husN = Math.floor((r.husN || 0) / 2); r.hus = r.husN / 8; HUD.hus('miss', b.phase < 0.5 ? 'Za późno' : 'Za wcześnie'); Sfx.play('thud', 0.35); return; }
    r.husN = Math.min(40, (r.husN || 0) + 1); r.hus = Math.min(1, r.husN / 8); HUD.hus(q === 2 ? 'perfect' : 'good', q === 2 ? 'HUS!' : 'Dobrze'); if (q === 2) r.stam = Math.min(100, r.stam + 5); this.act({ k: 'hus', r: r.id, p: q === 2, n: Math.round(r.hus * 100) / 100 }); if (r.husN % 8 === 0) { this.gain(r, 5, `Rytm ×${r.husN}`); if (r.husN === 8) this.prompt('HUS HUS HUS!'); }
  },
  husDecay(r, dt) { if (r.bot) { r.husN = clamp((r.husN ?? 0) + rand(-1, 1.06) * dt * 3, 0, 6); r.hus = r.husN / 8; return; } const p = Sfx.beat().period; if (r.husN > 0 && this.t - r.husT > p * 2.3) { r.husT += p; r.husN = Math.max(0, Math.min(8, r.husN) - 1); r.hus = Math.min(1, r.husN / 8); } },
});
