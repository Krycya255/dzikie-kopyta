// Uniki, broń, klasy, pojedynki QTE, strefy ataków, HUS i punkty stylu.
'use strict';

const WEAPONS = {
  sword: { icon: '🗡️', name: 'Szabla', dmg: 34, cd: 0.62, stam: 16 },
  gun: { icon: '🔫', name: 'Rewolwer', dmg: 19, cd: 0.34, mag: 6, reload: 2.1, pellets: 1, spread: 0.012, life: 0.72 },
  shot: { icon: '💥', name: 'Obrzyn', dmg: 11, cd: 0.75, mag: 2, reload: 2.5, pellets: 6, spread: 0.13, life: 0.26 },
};
const WKEYS = Object.keys(WEAPONS);

// Nowa klasa = nowy wpis tutaj + obsługa w useAbility() (i w applyAct2, jeśli dotyka innych graczy).
const CLASSES = {
  gunslinger: { icon: '🤠', name: 'Rewolwerowiec', ab: 'Pojedynek', abText: 'Wyzywa rywala z przodu na pojedynek. Kto pierwszy strzeli po sygnale, wygrywa.', pas: 'Przeładowuje o 40% szybciej', cd: 28 },
  sheriff: { icon: '⭐', name: 'Szeryf', ab: 'Stać w imię prawa!', abText: 'Po chwili spowalnia wszystkich wokół, którzy nie zrobią uniku.', pas: 'Dostaje o 25% mniej obrażeń', cd: 20 },
  shaman: { icon: '👻', name: 'Szaman', ab: 'Postać ducha', abText: 'Przez 3 sekundy nic nie może Cię trafić, a Ty przyspieszasz.', pas: 'Zdrowie wraca 2x szybciej', cd: 24 },
  thief: { icon: '🦝', name: 'Złodziej koni', ab: 'Kradzież', abText: 'Zabiera przedmiot rywalowi z przodu. Gdy nic nie ma, daje turbo.', pas: 'Szabla bije o 30% mocniej', cd: 20 },
  bomber: { icon: '🧨', name: 'Dynamiciarz', ab: 'Nalot dywanowy', abText: 'Rzuca trzy laski dynamitu na całą szerokość drogi.', pas: 'Wybuchy go nie ruszają', cd: 22 },
  cavalry: { icon: '🐎', name: 'Kawalerzysta', ab: 'Szarża', abText: 'Pędzi na złamanie karku i tratuje każdego, kogo dotknie.', pas: 'Wytrzymałość wraca o 25% szybciej', cd: 20 },
  occult: { icon: '🐙', name: 'Okultysta', ab: 'Macki z otchłani', abText: 'Spod ziemi przed rywalem wyrastają macki.', pas: 'Zadaje bossom 40% więcej obrażeń', cd: 20 },
  rodeo: { icon: '🪂', name: 'Ujeżdżacz', ab: 'Skok wiary', abText: 'Wybija się wysoko w górę. Świetne do trików i szybowania.', pas: 'Lepsze szybowanie i szybszy drift', cd: 13 },
};
const CLASS_KEYS = Object.keys(CLASSES);

function computeStats(rel, cls) {
  const b = id => relicBonus(id, rel[id] || 0), is = c => cls === c;
  return {
    speed: 1 + b('horseshoe'), acc: 1 + b('oats'), stam: 1 + b('lungs') + (is('cavalry') ? 0.25 : 0), sword: (1 + b('whet')) * (is('thief') ? 1.3 : 1), gun: 1 + b('silver'), hp: Math.round(100 * (1 + b('hide'))),
    glide: (1 + b('feather')) * (is('rodeo') ? 1.6 : 1), cdr: 1 - b('watch'), magnet: b('magnet'), leech: b('fangs'), reload: (1 - b('fingers')) * (is('gunslinger') ? 0.6 : 1), eye: b('eye'), stun: 1 - b('totem'),
    boss: (1 + b('heart')) * (is('occult') ? 1.4 : 1), armor: is('sheriff') ? 0.75 : 1, regen: is('shaman') ? 2 : 1, drift: is('rodeo') ? 1.35 : 1,
  };
}

const RANKS = [[0, 'D'], [250, 'C'], [600, 'B'], [1100, 'A'], [1800, 'S'], [2800, 'SS'], [4200, 'SSS']];
const FloatText = {
  tex: new Map(), list: [],
  add(text, color, x, y, z, size = 1) {
    const k = text + color; let t = this.tex.get(k);
    if (!t) { if (this.tex.size > 90) return; const c = document.createElement('canvas'); c.width = 256; c.height = 80; const q = c.getContext('2d'); q.font = '52px "Alfa Slab One", Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 11; q.lineJoin = 'round'; q.strokeStyle = '#1a0d0a'; q.strokeText(text, 128, 42); q.fillStyle = color; q.fillText(text, 128, 42); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.tex.set(k, t); }
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); o.position.set(x, y, z); o.scale.set(2.4 * size, 0.75 * size, 1); o.renderOrder = 20; G.world.scene.add(o); this.list.push({ o, t: 0, v: 2 + Math.random(), dx: rand(-1, 1) });
    if (this.list.length > 50) this.kill(this.list.shift());
  },
  kill(f) { f.o.material.dispose(); f.o.removeFromParent(); },
  update(dt) { this.list = this.list.filter(f => { f.t += dt; f.o.position.y += f.v * dt; f.o.position.x += f.dx * dt; f.o.material.opacity = Math.min(1, (0.95 - f.t) * 3); if (f.t > 0.95) { this.kill(f); return false; } return true; }); },
  clear() { this.list.forEach(f => this.kill(f)); this.list = []; },
};

Object.assign(G, {
  bullets: [], swings: [], timers: [], zones: [], duels: new Map(), style: 0, styleLog: [], boss: null, moon: false, lowG: 1,

  resetCombat() { this.bullets = []; this.swings = []; this.timers = []; this.zones = []; this.duels.clear(); this.style = 0; this.combo = 0; this.comboT = 0; this.boss = null; this.moon = false; this.lowG = 1; FloatText.clear(); },
  later(d, fn) { this.timers.push({ at: this.t + d, fn }); },
  gap(a, b) { const L = this.world.track.len; let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; },
  safe(r) { return r.star > 0 || r.inv > 0 || r.ghost > 0 || !!r.lift || r.duel || r.fin !== null; },

  // ----- uniki --------------------------------------------------------------
  dodge(r, steer) {
    if (r.dodge > 0 || r.spin > 0 || r.lift || r.duel || r.grind || r.stun > 0 || r.fin !== null || this.t < 0) return;
    const air = !r.ground && r.alt > 0.8, cost = air ? 14 : 34; if (r.stam < cost) { if (r.id === this.me && !(this.tiredT > this.t)) { this.tiredT = this.t + 0.8; this.prompt('Brak sił!'); Sfx.play('lose', 0.5); } return; }
    r.stam -= cost; r.stamD = 0.45; r.dodgeK = air ? 'trick' : Math.abs(steer) > 0.25 ? 'roll' : 'slide'; r.dodgeD = air ? 0.62 : r.dodgeK === 'roll' ? 0.52 : 0.6; r.dodge = r.dodgeD; r.dodgeDir = Math.sign(steer) || 1; r.perfect = false; r.drift = 0; r.charge = 0;
    if (r.dodgeK === 'slide') r.speed += 5; Sfx.at('dodge', r.x, r.z); this.world.parts.burst(r.x, r.y + 0.3, r.z, 6, 4, 0.5, 0.4, this.world.map.road, 4);
  },
  /** Czy właśnie trwa chwila nietykalności z uniku. */
  iframe(r) { const e = r.dodgeD - r.dodge; return r.dodge > 0 && (r.dodgeK === 'roll' ? e > 0.02 && e < 0.42 : r.dodgeK === 'slide' ? e > 0.03 && e < 0.33 : false); },
  onPerfect(r) {
    if (r.perfect) return; r.perfect = true; r.boost = Math.max(r.boost, 0.55 + r.S.eye); r.stam = Math.min(100, r.stam + 22); this.world.parts.burst(r.x, r.y + 1.3, r.z, 14, 7, 0.6, 0.22, ['#bff4ff', '#ffffff'], 0); Sfx.at('perfect', r.x, r.z);
    if (r.id === this.me) { this.addStyle(120, 'Perfekcyjny unik'); HUD.pop($('#hPerfect'), 'PERFEKCYJNIE!'); }
  },
  /** Zapowiedź trafienia za eta sekund: graczowi pokazuje pierścień, botowi daje szansę na unik. */
  threat(r, eta, jump = false) {
    if (!r.owned || this.safe(r)) return; if (!r.threat || r.threat.at < this.t || r.threat.at > this.t + eta) r.threat = { at: this.t + eta, d: eta };
    if (r.bot && Math.random() < 0.55) { if (jump && Math.random() < 0.7) r.ai.jumpAt = this.t + eta - rand(0.1, 0.25); else r.ai.dodgeAt = this.t + eta - rand(0.02, 0.36); }
  },

  // ----- obrażenia ----------------------------------------------------------
  /** Liczy właściciel trafionego konia. Zwraca false, gdy trafienie nie weszło. */
  damage(r, d, by, eid) {
    if (!r.owned || this.safe(r) || (!this.pvp && by !== r.id && this.racers.has(by))) return false; if (this.iframe(r)) { this.onPerfect(r); return false; }
    d = Math.round(d * r.S.armor * (this.moon && by !== 'boss' ? 1.8 : 1)); r.hp -= d; r.hpD = 4; r.speed *= 0.88; const dead = r.hp <= 0;
    this.act({ k: 'hit', r: r.id, by, d, eid });
    if (dead) {
      r.hp = r.maxHp; r.speed = 0; r.vx = r.vz = 0; r.spin = 1.5 * r.S.stun; r.inv = r.spin + 1.9; r.drift = 0; r.boost = 0; r.dodge = 0; r.grind = null; const c = Math.min(4, r.coins); r.coins -= c;
      this.act({ k: 'kill', r: r.id, by }); if (r.id === this.me) { HUD.died(); Sfx.play('died'); this.combo = 0; }
    } else r.inv = Math.max(r.inv, 0.22);
    return true;
  },

  // ----- broń ---------------------------------------------------------------
  aimAt(r, back) {
    const h = r.h + (back ? Math.PI : 0), out = []; let best = null, bs = 1e9; for (const q of this.racers.values()) if (q !== r && q.track === r.track && !(q.ghost > 0) && q.fin === null) out.push({ x: q.x, y: q.y + 1.4, z: q.z, vx: q.vx, vz: q.vz, k: 1 });
    if (this.boss?.alive && r.track === this.world.track) out.push({ x: this.boss.x, y: this.boss.y + 4, z: this.boss.z, vx: this.boss.vx || 0, vz: this.boss.vz || 0, k: 0.75 });
    for (const q of out) { const dx = q.x - r.x, dz = q.z - r.z, d = Math.hypot(dx, dz); if (d > 68) continue; const a = Math.abs(angDiff(Math.atan2(dx, dz), h)); if (a > 0.32) continue; const sc = (d + a * 90) * q.k; if (sc < bs) { bs = sc; best = q; } }
    if (!best) return { h, vy: 0 }; let t = 0; for (let i = 0; i < 3; i++) t = Math.hypot(best.x + best.vx * t - r.x, best.z + best.vz * t - r.z) / 100; return { h: Math.atan2(best.x + best.vx * t - r.x, best.z + best.vz * t - r.z), vy: (best.y - r.y - 2) / Math.max(t, 0.05) };
  },
  attack(r, back) {
    const w = WKEYS[r.wi], W = WEAPONS[w]; if ((!this.pvp && !this.bosses) || this.t < 0.5 || r.atk > 0 || r.spin > 0 || r.lift || r.duel || r.fin !== null || r.dodge > 0) return;
    if (w === 'sword') { if (r.stam < W.stam) return; r.stam -= W.stam; r.stamD = 0.4; r.atk = W.cd; this.act({ k: 'swing', r: r.id }); return; }
    if (r.reload[w] > 0) return; r.atk = W.cd; if (--r.ammo[w] <= 0) { r.reload[w] = W.reload * r.S.reload; }
    const a = this.aimAt(r, back), q = v => Math.round(v * 100) / 100; this.act({ k: 'fire', r: r.id, w, x: q(r.x + Math.sin(a.h) * 1.6), y: q(r.y + 2), z: q(r.z + Math.cos(a.h) * 1.6), h: q(a.h), vy: q(clamp(a.vy, -30, 30)), d: q(W.dmg * r.S.gun), n: Math.floor(Math.random() * 1e6), e: r.id + 'f' + (++this.eid) });
  },
  updateCombat(dt) {
    for (const x of this.timers.filter(q => q.at <= this.t)) x.fn(); this.timers = this.timers.filter(q => q.at > this.t);
    // kule
    this.bullets = this.bullets.filter(b => {
      const x0 = b.x, z0 = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt; b.o.position.set(b.x, b.y, b.z); let gone = b.life <= 0;
      if (!gone) for (const v of this.racers.values()) {
        if (v.id === b.by || v.fin !== null || v.lifted) continue; const px = v.x - x0, pz = v.z - z0, l = Math.hypot(b.x - x0, b.z - z0) || 1, ux = (b.x - x0) / l, uz = (b.z - z0) / l, f = clamp(px * ux + pz * uz, 0, l); if (Math.hypot(px - ux * f, pz - uz * f) > 1.15 || Math.abs(b.y - v.y - 1.4) > 1.7) continue;
        if (v.owned) { if (v.inv > 0 && v.inv <= 0.22 && b.pel) v.inv = 0; if (this.damage(v, b.d, b.by)) gone = true; else if (!this.iframe(v)) gone = !(v.ghost > 0); } else if (!(v.ghost > 0) && !(v.flags & (F.ROLL | F.SLIDE))) gone = true; if (gone) break;
      }
      const B = this.boss; if (!gone && B?.alive && Math.hypot(b.x - B.x, b.z - B.z) < B.R && b.y < B.y + 11) { gone = true; this.world.parts.burst(b.x, b.y, b.z, 4, 5, 0.4, 0.25, ['#8f1210', '#4a0808']); const r = this.racers.get(b.by); if (r?.owned) this.bossDamage(r, b.d); }
      if (gone) disposeTree(b.o); return !gone;
    });
    // cięcia szablą
    this.swings = this.swings.filter(q => { q.t -= dt; if (q.t > 0) return true; const r = q.r; for (const v of this.mine()) if (v !== r && v.track === r.track && Math.hypot(v.x - r.x, v.z - r.z) < 4 && Math.abs(v.y - r.y) < 2.6) this.damage(v, WEAPONS.sword.dmg * r.S.sword, r.id); if (r.owned && this.boss?.alive && Math.hypot(this.boss.x - r.x, this.boss.z - r.z) < this.boss.R + 4.5) this.bossDamage(r, 46 * r.S.sword); return false; });
    this.updateZones(dt); this.updateDuels(); FloatText.update(dt); if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
  },

  // ----- strefy: zapowiedziane ataki na drodze ---------------------------------
  /** z: { s, lat, hw, hl, d (sekundy do uderzenia), v (ruch wzdłuż drogi), jump, dmg } */
  addZone(z, by, style) {
    const T = this.world.track, o = { ...z, by, style, at: this.t + z.d, done: new Set(), warned: new Set() }, col = style === 'occult' || style === 'deep' ? '#a03cff' : '#ff2a12';
    if (!z.v) { const g = [], N = Math.max(3, Math.ceil(z.hl / 1.5)), Q = 6, P = (i, j) => { const p = T.at(z.s + lerp(-z.hl, z.hl, i / N), z.lat + lerp(-z.hw, z.hw, j / Q)); return [p.x, p.y + 0.16, p.z]; }, uv = []; for (let i = 0; i < N; i++) for (let j = 0; j < Q; j++) { const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); g.push(...a, ...d, ...b, ...b, ...d, ...c); const u = [j / Q, i / N], w = [(j + 1) / Q, i / N], x = [(j + 1) / Q, (i + 1) / N], y = [j / Q, (i + 1) / N]; uv.push(...u, ...y, ...w, ...w, ...y, ...x); }
      const G2 = new THREE.BufferGeometry(); G2.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); G2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      o.o = new THREE.Mesh(G2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(col) }, k: { value: 0 }, round: { value: z.round ? 1 : 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float k, round; varying vec2 u; void main(){ float d = mix(max(abs(u.x), abs(u.y)), length(u), round); if (d > 1.0) discard; float e = smoothstep(0.86, 0.95, d); float f = step(d, k); gl_FragColor = vec4(c * (1.0 + e * 1.5), 0.2 + e * 0.75 + f * 0.36); }' })); }
    else { const g = new GB(); for (let i = 0; i < 26; i++) { const x = lerp(-z.hw, z.hw, i / 25); g.cone(0.55, 1.5 + hash2(i, 3) * 0.9, 5, i % 2 ? '#ffb01f' : '#ff4a0a', x, 0.6, hash2(i, 5) * 0.8, 0.25); } o.o = new THREE.Mesh(g.geo(), GLOW); o.o.visible = false; }
    this.world.scene.add(o.o); this.zones.push(o); return o;
  },
  updateZones() {
    const T = this.world.track; this.zones = this.zones.filter(z => {
      const u = this.t - z.at, sNow = z.s + (z.v ? z.v * Math.max(0, u) : 0), inside = (r, ds) => Math.abs(ds) < z.hl && Math.abs(r.lat - z.lat) < z.hw && (!z.round || Math.hypot(ds / z.hl, (r.lat - z.lat) / z.hw) < 1);
      if (z.v) { const p = T.at(sNow, z.lat); z.o.visible = u > -0.5; z.o.position.set(p.x, p.y + Math.min(0, u) * 4, p.z); z.o.rotation.y = p.h; z.o.scale.y = 1 + Math.sin(this.t * 19) * 0.12; } else z.o.material.uniforms.k.value = 1 - clamp(-u / z.d, 0, 1);
      for (const r of this.mine()) {
        if (r.track !== T || r.id === z.by) continue; const ds = this.gap(r.progress, sNow);
        if (!z.warned.has(r.id)) { const eta = z.v ? (ds < 0 ? -ds / Math.max(8, r.speed - z.v) : 9) : -u; if (eta > 0 && eta < 0.6 && u > (z.v ? 0 : -9) && (z.v ? Math.abs(r.lat - z.lat) < z.hw : inside(r, ds + r.speed * eta))) { z.warned.add(r.id); this.threat(r, eta, z.jump); } }
        if (u >= 0 && !z.done.has(r.id) && (z.v ? Math.abs(ds) < z.hl + 0.4 && Math.abs(r.lat - z.lat) < z.hw : inside(r, ds))) { z.done.add(r.id); if (!(z.jump && r.alt > 0.75)) this.damage(r, z.dmg, z.by); else if (r.id === this.me) this.addStyle(70, 'W powietrzu'); }
      }
      if (u >= 0 && !z.v) { this.zoneFx(z); disposeTree(z.o); return false; } if (z.v && u > (z.life || 1.8)) { disposeTree(z.o); return false; } return true;
    });
  },
  zoneFx(z) {
    const W = this.world, p = W.track.at(z.s, z.lat); this.shakeAt(p.x, p.z, 0.55); Sfx.at(z.style === 'deep' || z.style === 'occult' ? 'squelch' : 'boom', p.x, p.z);
    if (z.style === 'deep' || z.style === 'occult') {
      const g = new GB(); for (let k = 0; k < 9; k++) { const u = k / 9; g.cyl(0.62 * (1 - u) + 0.06, 0.7 * (1 - u) + 0.1, 0.85, 9, k % 2 ? '#3d1f45' : '#56305c', Math.sin(u * 3.4) * 1.3, k * 0.75, Math.cos(u * 2.6) * 0.8 - 0.8, Math.sin(u * 3) * 0.4, 0, -Math.cos(u * 3.4) * 0.5); if (k % 2) g.ico(0.13, '#d98aa8', Math.sin(u * 3.4) * 1.3, k * 0.75, Math.cos(u * 2.6) * 0.8 - 0.25, 1, 1); }
      const m = g.mesh(MATH, 1); W.scene.add(m); m.position.set(p.x, p.y - 7, p.z); m.rotation.y = p.h + z.s; const t0 = this.t, y = p.y; W.fx.push(() => { const a = this.t - t0; m.position.y = y - 7 + 7 * smooth(0, 0.12, a) - 7.5 * smooth(0.6, 1.1, a); m.rotation.z = Math.sin(a * 11) * 0.12; if (a > 1.1) { disposeTree(m); return false; } return true; });
      W.parts.burst(p.x, p.y, p.z, 14, 10, 0.8, 0.5, ['#56305c', '#2a1030', '#b45cff']);
    } else for (let i = 0; i < 4; i++) { const q = W.track.at(z.s + rand(-z.hl, z.hl), z.lat + rand(-z.hw, z.hw)); W.parts.burst(q.x, q.y + 0.3, q.z, 9, 9, 0.8, 0.6, z.style === 'beast' ? ['#8f1210', '#4a0808', '#cfc2a4'] : ['#ffcf2e', '#ff7a12', '#e02a0a', '#2c1512']); }
  },

  // ----- umiejętności klas ---------------------------------------------------
  useAbility(r) {
    const C = CLASSES[r.cls]; if (!C || r.cd > 0 || r.spin > 0 || r.lift || r.duel || r.fin !== null || this.t < 0) return; const me = r.id === this.me; let ok = true;
    if (r.cls === 'gunslinger') { ok = this.challenge(r); if (!ok && me) this.prompt('Brak rywala do pojedynku'); }
    else if (r.cls === 'thief') { const v = this.ahead(r); if (v && v.progress - r.progress < 75 && v.track === r.track) this.act({ k: 'steal', r: r.id, tg: v.id }); else r.boost = Math.max(r.boost, 1.5); }
    else if (r.cls === 'bomber') { if (r.track !== this.world.track) ok = false; else for (const l of [-0.62, 0, 0.62]) this.act({ k: 'ent', r: r.id, eid: r.id + '-' + (++this.eid), e: 'tnt', s: r1(r.progress + 14), lat: r1(l * r.track.hw), t: Math.round(this.t * 100) / 100 }); }
    else if (r.cls === 'occult') { const v = this.ahead(r) || [...this.racers.values()].filter(q => q !== r && q.fin === null && q.track === this.world.track).sort((a, b) => b.progress - a.progress)[0]; if (!v || v.track !== this.world.track) ok = false; else this.act({ k: 'zones', r: r.id, z: [0, 1, 2].map(i => [r1(v.progress + v.speed * (1 + i * 0.28)), r1(clamp(v.lat + (i - 1) * 2.4, -this.world.track.hw, this.world.track.hw)), 1 + i * 0.28]) }); }
    else this.act({ k: 'abil', r: r.id, c: r.cls });
    if (ok) { r.cd = C.cd * r.S.cdr; if (me) this.addStyle(60, C.ab); }
  },
  applyAct2(a, r) {
    const W = this.world;
    switch (a.k) {
      case 'swing': r.swing = 0.42; r.side = r.side === 1 ? -1 : 1; this.swings.push({ r, t: 0.17 }); Sfx.at('sword', r.x, r.z); break;
      case 'fire': {
        const w = WEAPONS[a.w]; if (!w?.mag || ![a.x, a.y, a.z, a.h, a.vy, a.d, a.n].every(isNum) || this.bullets.length > 120) break; r.swing = 0.3; Sfx.at(a.w === 'shot' ? 'shotgun' : 'shot', a.x, a.z); W.parts.burst(a.x, a.y, a.z, 6, 5, 0.22, 0.3, ['#ffe9a0', '#ff9a2b', '#8a8078'], 0); const rd = rng(a.n);
        for (let i = 0; i < w.pellets; i++) { const h = a.h + (rd() - 0.5) * 2 * w.spread, o = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 0.8) })); o.rotation.y = h; o.position.set(a.x, a.y, a.z); W.scene.add(o); this.bullets.push({ by: r.id, x: a.x, y: a.y, z: a.z, vx: Math.sin(h) * 100, vy: a.vy, vz: Math.cos(h) * 100, d: Math.min(80, a.d), life: w.life, o, pel: w.pellets > 1 }); }
        break;
      }
      case 'hit': {
        if (!isNum(a.d)) break; W.parts.burst(r.x, r.y + 1.7, r.z, 7, 6, 0.5, 0.2, ['#a31612', '#6b0b0a']); Sfx.at('hit', r.x, r.z); FloatText.add(String(a.d), r.id === this.me ? '#ff5b3d' : a.by === this.me ? '#ffd95e' : '#d0ab87', r.x, r.y + 3, r.z);
        if (r.id === this.me) { this.shake = Math.max(this.shake, 0.45); this.hurtFx = 1; } const b = this.racers.get(a.by); if (b?.owned) { b.hp = Math.min(b.maxHp, b.hp + b.S.leech); if (b.id === this.me) { this.addStyle(40, 'Trafienie'); HUD.marker(); } } break;
      }
      case 'kill': { const b = this.racers.get(a.by); if (b) { HUD.toast(`${b.name} ☠ ${r.name}`); if (b.owned) { b.boost = Math.max(b.boost, 1.3); b.coins += b.id === this.me ? 6 : 0; if (b.id === this.me) this.addStyle(250, 'Zdjęty z siodła'); } } else HUD.toast(`${r.name} ginie`); W.parts.burst(r.x, r.y + 1.5, r.z, 22, 9, 1, 0.35, ['#a31612', '#6b0b0a', '#ffc938']); break; }
      case 'hus': FloatText.add('HUS!', pick(['#ffd95e', '#ff8f2e', '#fbe9c9']), r.x + rand(-0.8, 0.8), r.y + 3.2, r.z, 1.15); Sfx.at('hus', r.x, r.z); if (!r.owned) r.hus = 0.7; break;
      case 'zones': if (Array.isArray(a.z)) for (const q of a.z.slice(0, 6)) if (Array.isArray(q) && q.every(isNum)) this.addZone({ s: q[0], lat: q[1], hw: 2.3, hl: 2.3, d: clamp(q[2], 0.6, 3), dmg: 38, round: true }, r.id, 'occult'); break;
      case 'steal': { const v = this.racers.get(a.tg); if (!v) break; Sfx.at('lasso', v.x, v.z); if (v.owned) { this.threat(v, 0.6); this.later(0.6, () => { if (this.iframe(v)) { this.onPerfect(v); return; } if (this.safe(v)) return; const it = v.item; v.item = null; this.act({ k: 'gift', r: v.id, tg: r.id, it }); }); } break; }
      case 'gift': { const q = this.racers.get(a.tg); if (!q) break; if (q.owned) { if (ITEMS[a.it] && !q.item) q.item = a.it; else q.boost = Math.max(q.boost, 1.3); } HUD.toast(`${q.name} okrada: ${r.name}`); break; }
      case 'abil':
        FloatText.add(CLASSES[a.c]?.name || '', '#ffd95e', r.x, r.y + 3.6, r.z, 1.4);
        if (a.c === 'sheriff') { Sfx.at('whistle', r.x, r.z); const o = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.4), transparent: true, side: THREE.DoubleSide, depthWrite: false })); W.scene.add(o); const t0 = this.t; W.fx.push(() => { const u = (this.t - t0) / 0.9; o.position.set(r.x, r.y + 0.4, r.z); o.scale.setScalar(0.1 + 26 * u); o.material.opacity = 1 - u * 0.6; if (u > 1) { disposeTree(o); return false; } return true; });
          for (const v of this.mine()) if (v !== r && v.track === r.track && Math.hypot(v.x - r.x, v.z - r.z) < 30) { this.threat(v, 0.85); this.later(0.85, () => { if (Math.hypot(v.x - r.x, v.z - r.z) > 32) return; if (this.iframe(v)) this.onPerfect(v); else if (!this.safe(v)) { v.slow = 1.9; if (v.id === this.me) this.prompt('ARESZTOWANO!'); } }); } }
        else if (a.c === 'shaman') { Sfx.at('ghost', r.x, r.z); if (r.owned) { r.ghost = 3; r.boost = Math.max(r.boost, 1.2); } }
        else if (a.c === 'cavalry') { Sfx.at('bugle', r.x, r.z); if (r.owned) r.ram = 2.3; }
        else if (a.c === 'rodeo') { Sfx.at('boost', r.x, r.z); W.parts.burst(r.x, r.y, r.z, 18, 9, 0.7, 0.5, W.map.road, 8); if (r.owned) { r.vy = 15; r.ground = false; r.grind = null; r.boost = Math.max(r.boost, 0.8); } }
        break;
      case 'duel': this.startDuel(a, r); break;
      case 'draw': { const d = this.duels.get(a.id); if (d && isNum(a.ms) && !(r.id in d.draw)) { d.draw[r.id] = a.ms; if (a.ms < 9e4) Sfx.at('shot', r.x, r.z); } break; }
      case 'bhit': this.onBossHit(a, r); break;
    }
  },

  // ----- pojedynek -----------------------------------------------------------
  canDuel(v) { return v.fin === null && !v.duel && !v.lifted && v.track === this.world.track && !(v.duelCd > this.t); },
  challenge(r) {
    const v = this.order().filter(q => q !== r && this.canDuel(q) && q.progress > r.progress && q.progress - r.progress < 130).pop(); if (!v || !this.canDuel(r)) return false;
    this.act({ k: 'duel', r: r.id, tg: v.id, id: r.id + 'd' + (++this.eid), at: Math.round((this.t + 1.3) * 100) / 100, sig: Math.round(rand(1.1, 3.4) * 100) / 100 }); return true;
  },
  startDuel(a, r) {
    const v = this.racers.get(a.tg); if (!v || !isNum(a.at) || !isNum(a.sig) || r.duel || v.duel || r === v) return; const d = { id: a.id, a: r, b: v, at: a.at, sig: clamp(a.sig, 0.8, 5), draw: {}, shown: 0 }; this.duels.set(a.id, d); r.duel = v.duel = a.id; r.duelCd = v.duelCd = a.at + d.sig + 14;
    for (const q of [r, v]) { q.dodge = 0; q.grind = null; if (q.bot && q.owned) d['bot' + q.id] = Math.random() < 0.06 ? 99999 : rand(270, 620); } HUD.toast(`Pojedynek: ${r.name} kontra ${v.name}`); if (r.id === this.me || v.id === this.me) { Sfx.play('bell'); UI.duel(d); }
  },
  duelPress() {
    const me = this.my(), d = me?.duel && this.duels.get(me.duel); if (!d || me.id in d.draw || this.t < d.at) return; const ms = d.shown ? Math.round(performance.now() - d.shown) : 99999; this.act({ k: 'draw', r: me.id, id: d.id, ms });
  },
  updateDuels() {
    for (const d of [...this.duels.values()]) {
      const sg = d.at + d.sig; for (const q of [d.a, d.b]) if (q.owned && q.bot && !(q.id in d.draw)) { const ms = d['bot' + q.id]; if (ms > 9e4 ? this.t > d.at + d.sig * 0.7 : this.t > sg + ms / 1000) this.act({ k: 'draw', r: q.id, id: d.id, ms: Math.round(ms) }); }
      if (this.t >= sg && !d.shown) { d.shown = performance.now(); if (d.a.id === this.me || d.b.id === this.me) { UI.duelSignal(d); Sfx.play('bell2'); } }
      const A = d.draw[d.a.id], B = d.draw[d.b.id], gone = !this.racers.has(d.a.id) || !this.racers.has(d.b.id), foul = A > 9e4 || B > 9e4; if (!(A !== undefined && B !== undefined) && !foul && !gone && this.t < Math.min(sg + 2.6, sg + Math.min(A ?? 9e4, B ?? 9e4) / 1000 + 0.6)) continue;
      this.duels.delete(d.id); d.a.duel = d.b.duel = null; let win = null, lose = null; const x = A ?? 5e4, y = B ?? 5e4; if (x !== y && !gone) { win = x < y ? d.a : d.b; lose = x < y ? d.b : d.a; }
      if (win) { HUD.toast(`${win.name} wygrywa pojedynek`); if (win.owned) { win.boost = 2.6; win.inv = 1; if (win.id === this.me) this.addStyle(300, 'Szybka ręka'); } if (lose.owned) { lose.lift = { t: 0, d: 1.35, s0: lose.progress, s1: lose.progress - 30, lat: lose.lat, h: 4 }; if (lose.id === this.me) this.hurtFx = 1; } this.world.parts.burst(lose.x, lose.y + 2, lose.z, 16, 8, 0.8, 0.3, ['#a31612', '#ffe9a0']); }
      if (d.a.id === this.me || d.b.id === this.me) UI.duelEnd(d, win, A, B);
    }
  },

  // ----- HUS i styl ----------------------------------------------------------
  doHus(r) { if (this.t < 0 || r.fin !== null) return; r.hus = Math.min(1, r.hus + 0.13); if (!(r.husT > this.t)) { r.husT = this.t + 0.24; this.act({ k: 'hus', r: r.id }); } if (r.id === this.me && r.hus >= 0.99 && !(this.husP > this.t)) { this.husP = this.t + 6; this.prompt('HUS HUS HUS!'); this.addStyle(50, 'Hasanie'); } },
  addStyle(p, label) { const me = this.my(); if (!me || me.fin !== null) return; this.combo = Math.min(5, (this.combo || 0) + 1); this.comboT = 4.5; const v = Math.round(p * (1 + (this.combo - 1) * 0.25)); this.style += v; HUD.style(label, v, this.combo); },
  rank() { let r = 'D'; for (const [p, n] of RANKS) if (this.style >= p) r = n; return r; },
});
