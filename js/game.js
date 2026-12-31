// Wyścig: fizyka koni, przedmioty, boty, synchronizacja, kamera.
'use strict';

const ITEMS = {
  carrot: { icon: '🥕', name: 'Marchewka turbo' },
  shoe: { icon: '🧲', name: 'Podkowa samonaprowadzająca' },
  cactus: { icon: '🌵', name: 'Kaktus pułapka' },
  tnt: { icon: '🧨', name: 'Dynamit' },
  lasso: { icon: '➰', name: 'Lasso' },
  star: { icon: '⭐', name: 'Gwiazda szeryfa' },
  duel: { icon: '🧤', name: 'Rękawica: wyzwanie na pojedynek' },
};
const F = { AIR: 1, BOOST: 2, STAR: 4, SPIN: 8, LIFT: 16, HELL: 32, DL: 64, DR: 128, ROLL: 256, SLIDE: 512, TRICK: 1024, GLIDE: 2048, GHOST: 4096, RAM: 8192, DUEL: 16384, LEFT: 32768, GRIND: 65536 };
const NET_DELAY = 0.16, REWARDS = [150, 120, 100, 80, 70, 60, 50, 40];
const CHAOS = { off: null, low: [24, 34], mid: [15, 23], high: [7, 12] };

const input = { up: 0, down: 0, left: 0, right: 0, jump: 0, jumpHit: false, item: false, horn: false, back: 0, steer: 0, dodge: false, attack: 0, ability: false, swap: false, hus: 0 };

class Racer {
  constructor(d, world, slot) {
    Object.assign(this, { id: d.id, name: cleanName(d.name), look: cleanLook(d.look), bot: !!d.bot, world, track: world.track });
    this.model = new HorseModel(this.look); world.scene.add(this.model.root);
    Object.assign(this, {
      vx: 0, vz: 0, speed: 0, vy: 0, alt: 0, ground: true, steer: 0, hint: -1, boost: 0, star: 0, spin: 0, inv: 0, drift: 0, charge: 0, slow: 0, pull: 0, drunk: 0, hellCd: 0, stun: 0,
      hus: 0, stam: 100, stamD: 0, dodge: 0, dodgeD: 1, dodgeDir: 1, dodgeK: '', atk: 0, swing: 0, side: 1, wi: 0, cd: 6, ghost: 0, ram: 0, duel: null, draft: 0, tricks: 0, glide: false, grind: null, hpD: 0, cls: CLASSES[d.cls] ? d.cls : 'gunslinger', rel: cleanRel(d.rel), ammo: { gun: 6, shot: 2 }, reload: { gun: 0, shot: 0 },
      item: null, roll: 0, coins: 0, fin: null, lift: null, hell: null, flags: 0, buf: [], tp: 0, ai: { lat: 0, t: 0, item: 0, skill: rand(0.93, 1.02) }, hoof: 0, wrong: 0,
    });
    this.S = computeStats(this.rel, this.cls); this.hp = this.maxHp = this.S.hp; this.wi = this.bot ? Math.floor(Math.random() * 3) : 1;
    this.place(-7 - Math.floor(slot / 4) * 6 - (slot % 4) * 1.1, ((slot % 4) - 1.5) * world.track.hw * 0.46);
  }
  get lifted() { return this.owned ? !!this.lift : !!(this.flags & F.LIFT); }
  /** Stawia konia na głównym torze w danym punkcie wyścigu. */
  place(progress, lat, speed = 0) {
    const T = this.world.track, p = T.at(progress, lat);
    this.track = T; this.hell = null; this.x = p.x; this.y = p.y; this.z = p.z; this.h = p.h; this.speed = speed; this.vx = p.tx * speed; this.vz = p.tz * speed; this.vy = 0; this.alt = 0; this.ground = true;
    this.progress = progress; this.lat = lat; this.hint = Math.floor(T.wrap(progress) / T.ds); this.s = T.wrap(progress); this.drift = 0; this.tp++;
  }
}

const G = {
  state: 'menu', world: null, racers: new Map(), me: 'p0', t: 0, t0: 0, laps: 3, events: [], ents: new Map(), ropes: [], shake: 0, flood: 0, floodWave: null, results: new Map(), eid: 0, sendAcc: 0, camH: 0, camTp: -1,

  mine() { return [...this.racers.values()].filter(r => r.owned); },
  order() { return [...this.racers.values()].sort((a, b) => (a.fin !== null && b.fin !== null ? a.fin - b.fin : a.fin !== null ? -1 : b.fin !== null ? 1 : b.progress - a.progress)); },
  my() { return this.racers.get(this.me); },

  begin(m) {
    this.cleanup();
    this.world = new World(m.map, Profile.quality); this.laps = clamp(m.laps | 0, 1, 9); this.t0 = m.at; this.me = Net.id; this.test = !!m.test; this.chaos = m.chaos; this.pvp = m.pvp !== false; this.bosses = m.bosses !== false; this.resetCombat(); this.nextBoss = rand(26, 34); this.hurtFx = 0;
    m.racers.slice(0, MAX_PLAYERS).forEach((d, i) => {
      const r = new Racer(d, this.world, i); r.owned = d.id === Net.id || (r.bot && Net.isHost);
      if (d.id !== this.me) { r.tag = nameSprite(r.name, r.bot ? '#e8d5b0' : '#ffd95e'); this.world.scene.add(r.tag); }
      this.racers.set(r.id, r);
    });
    this.state = 'race'; this.t = (Net.now() - this.t0) / 1000; this.count = 4; this.bag = []; this.nextEvent = rand(9, 13); this.endAt = null; this.revs = 0; this.lapShown = 1; this.camTp = -1; this.reward = null;
    Sfx.song = null; HUD.start();
  },
  cleanup() {
    for (const e of this.events) this.stopEvent(e);
    if (this.world) this.resetCombat(); this.events = []; for (const r of this.racers.values()) r.model.dispose();
    this.racers.clear(); this.ents.clear(); this.ropes = []; this.results.clear(); this.flood = 0; this.floodWave = null; this.shake = 0;
    this.world?.dispose(); this.world = null; this.state = 'menu'; this.boss = null; UI.duelClose();
  },
  removeRacer(id) { const r = this.racers.get(id); if (!r) return; r.model.dispose(); if (r.tag) disposeTree(r.tag); this.racers.delete(id); HUD.toast(r.name + ' opuszcza wyścig'); },

  // ----- komunikacja -------------------------------------------------------
  /** Akcja mojego konia (lub bota): wykonuje się u mnie i leci do wszystkich. */
  act(a) { this.applyAct(a); if (Net.isHost) Net.broadcast({ t: 'act', a }); else Net.send({ t: 'act', a }); },
  onAct(a, from) {
    if (this.state === 'menu' || !a || typeof a !== 'object') return;
    if (Net.isHost && from !== 'host') { if (a.r !== from) return; Net.broadcast({ t: 'act', a }, from); }
    this.applyAct(a);
  },
  applyAct(a) {
    const r = this.racers.get(a.r), W = this.world; if (!r) return;
    switch (a.k) {
      case 'ent': if (['shoe', 'cactus', 'tnt'].includes(a.e) && isNum(a.s) && isNum(a.lat) && isNum(a.t)) this.addEnt(a); break;
      case 'rm': { const e = this.ents.get(a.eid); if (e) { W.parts.burst(e.x, e.y + 0.6, e.z, 10, 6, 0.6, 0.35, ['#4f8a48', '#c9ced2', '#ffffff']); this.dropEnt(e); } break; }
      case 'crate': { const c = isNum(a.i) && W.crates[a.i]; if (c) { c.off = 2.5; W.parts.burst(c.x, c.y + 1.2, c.z, 12, 7, 0.7, 0.45, ['#b9792f', '#6e4218', '#ffd23f']); Sfx.at('crate', c.x, c.z); } break; }
      case 'lasso': {
        const v = this.racers.get(a.tg); if (!v) break; this.ropes.push({ a: r, b: v, t: 2.2 }); Sfx.at('lasso', r.x, r.z);
        if (v.owned) this.threat(v, 0.7); this.later(0.7, () => { const miss = v.owned && this.iframe(v); if (miss) this.onPerfect(v); if (r.owned) r.pull = 1.6; if (v.owned && !miss && !this.safe(v)) { v.slow = 1.8; if (v.id === this.me) { this.prompt('MASZ LASSO NA SZYI!'); Sfx.play('hurt'); } } }); break;
      }
      case 'horn': if (Math.abs(this.t - (r.hornT ?? -9)) > 0.5) { r.hornT = this.t; Sfx.at(r.look.horn, r.x, r.z); W.parts.burst(r.x, r.y + 3, r.z, 5, 3, 0.7, 0.25, ['#ffffff', '#ffe14d'], 0); } break;
      case 'say': HUD.toast(r.name + ': ' + String(a.m).slice(0, 60)); break;
      case 'fin': if (isNum(a.time) && r.fin === null) { r.fin = a.time; this.results.set(r.id, a.time); if (!r.bot || this.results.size === 1) HUD.toast(`${r.name} na mecie: ${fmtTime(a.time)}`); } break;
      default: this.applyAct2(a, r);
    }
  },
  pack(r) { const q = v => Math.round(v * 100) / 100; return [r.id, q(this.t), q(r.x), q(r.y), q(r.z), q(r.h), q(r.speed), r.flags, q(r.progress), q(r.lat), q(r.alt), Math.round(r.hp), r.wi]; },
  unpack(a) {
    if (!Array.isArray(a) || a.length !== 13 || !a.every((v, i) => i === 0 || isNum(v))) return;
    const r = this.racers.get(a[0]); if (!r || r.owned) return;
    const l = r.buf[r.buf.length - 1]; if (l && a[1] <= l[1]) return;
    r.buf.push(a); if (r.buf.length > 20) r.buf.shift();
  },
  sync(dt) {
    this.sendAcc += dt; if (this.sendAcc < 1 / 15) return; this.sendAcc = 0; if (!Net.online) return;
    if (Net.isHost) Net.broadcast({ t: 'snap', h: [...this.racers.values()].map(r => (r.owned ? this.pack(r) : r.buf[r.buf.length - 1])).filter(Boolean) });
    else { const r = this.my(); if (r) Net.send({ t: 'st', s: this.pack(r) }); }
  },
  follow(r) {
    const b = r.buf; if (!b.length) return; const t = this.t - NET_DELAY;
    while (b.length > 2 && b[1][1] <= t) b.shift();
    const p = b[0], n = b[1] || p; let k = n === p ? 0 : (t - p[1]) / (n[1] - p[1]); k = clamp(k, 0, 1.5);
    const jump = Math.hypot(n[2] - p[2], n[4] - p[4]) > 22; if (jump) k = k > 0.5 ? 1 : 0;
    const L = i => lerp(p[i], n[i], k), ex = n === p ? clamp(t - p[1], 0, 0.25) : 0;
    r.h = p[5] + angDiff(n[5], p[5]) * k; r.speed = L(6); r.vx = Math.sin(r.h) * r.speed; r.vz = Math.cos(r.h) * r.speed;
    r.x = L(2) + r.vx * ex; r.y = L(3); r.z = L(4) + r.vz * ex; r.flags = (k > 0.5 ? n : p)[7]; r.progress = L(8) + r.speed * ex; r.lat = L(9); r.alt = L(10); r.track = r.flags & F.HELL ? this.world.hell : this.world.track;
    r.hp = n[11]; r.wi = clamp(n[12] | 0, 0, 2); r.ghost = r.flags & F.GHOST ? 1 : 0; r.ram = r.flags & F.RAM ? 1 : 0; r.glide = !!(r.flags & F.GLIDE); r.grind = r.flags & F.GRIND ? {} : null; const dk = r.flags & F.ROLL ? 'roll' : r.flags & F.SLIDE ? 'slide' : r.flags & F.TRICK ? 'trick' : ''; if (dk && !(r.dodge > 0)) { r.dodgeK = dk; r.dodgeD = r.dodge = dk === 'roll' ? 0.52 : 0.6; r.dodgeDir = r.flags & F.LEFT ? 1 : -1; } r.dodge = Math.max(0, r.dodge - this.dt); if (!dk) r.dodge = 0;
    r.boost = r.flags & F.BOOST ? 1 : 0; r.star = r.flags & F.STAR ? 1 : 0; r.spin = r.flags & F.SPIN ? 1 : 0; r.drift = r.flags & F.DL ? 1 : r.flags & F.DR ? -1 : 0; r.ground = !(r.flags & F.AIR);
  },

  // ----- trafienia ---------------------------------------------------------
  hurt(r, kind, msg) {
    if (this.safe(r)) return false; if (this.iframe(r)) { this.onPerfect(r); return false; } if (kind === 'blast' && r.cls === 'bomber') return false; r.grind = null; r.dodge = 0;
    const H = { spin: [0.3, 0.75, 0, 2.6], blast: [0.4, 0.95, 10, 2.9], twist: [0.7, 1.2, 15, 3.2], trip: [0.5, 0, 0, 0.8], shot: [0.55, 0.4, 0, 2.2], burn: [0, 1, 4, 2.8] }[kind];
    r.speed *= H[0]; r.vx *= H[0]; r.vz *= H[0]; r.spin = H[1] * r.S.stun; if (H[2]) { r.vy = H[2]; r.ground = false; } r.inv = H[3]; r.stun = kind === 'trip' ? 0.35 : 0; r.drift = 0; r.charge = 0; r.boost = 0;
    if (kind === 'twist') { r.speed = Math.max(r.speed, 20); const p = r.track.at(r.s); r.vx = p.tx * r.speed; r.vz = p.tz * r.speed; }
    const c = kind === 'trip' ? 0 : Math.min(3, r.coins); r.coins -= c; this.world.parts.burst(r.x, r.y + 1.6, r.z, 6 + c * 4, 8, 0.8, 0.35, c ? ['#ffc938', '#ffe07a'] : ['#ffffff', '#ffe14d']);
    Sfx.at(kind === 'trip' ? 'thud' : 'hurt', r.x, r.z); if (r.id === this.me) this.shake = Math.max(this.shake, 0.6);
    if (msg && !r.bot) this.act({ k: 'say', r: r.id, m: msg });
    return true;
  },
  enterHell(r, s0, cut) {
    const T = this.world.hell, p = T.at(3, clamp(r.lat * 0.3, -2, 2)); r.hell = { s0, cut }; r.track = T; r.hint = -1; r.grind = null; r.dodge = 0; r.x = p.x; r.y = p.y + 3; r.z = p.z; r.h = p.h; r.speed = Math.max(24, r.speed); r.vx = p.tx * r.speed; r.vz = p.tz * r.speed; r.vy = 0; r.ground = false; r.inv = 0.8; r.spin = 0; r.drift = 0; r.s = 3; r.tp++;
    r.progress = s0; r.ai.lat = 0;
    if (r.id === this.me) { Sfx.play('burn'); this.prompt('WITAJ W PIEKLE'); } if (!r.bot) this.act({ k: 'say', r: r.id, m: 'skok do piekła' });
  },
  leaveHell(r, ok) {
    const { s0, cut } = r.hell; r.place(ok ? s0 + cut : s0, clamp(r.lat, -3, 3), ok ? 34 : 0); r.hellCd = 25; r.inv = 0;
    if (ok) { r.boost = 2; r.inv = 1.5; Sfx.at('boost', r.x, r.z); if (r.id === this.me) this.prompt('SKRÓT ZALICZONY!'); this.world.parts.burst(r.x, r.y + 1, r.z, 24, 10, 0.9, 0.5, ['#7dffb2', '#ffffff']); }
    else { Sfx.at('burn', r.x, r.z); this.hurt(r, 'burn', 'spalenie w piekle'); this.world.parts.burst(r.x, r.y + 1, r.z, 24, 8, 1, 0.6, ['#ff7a12', '#e02a0a', '#2c1512']); }
  },

  // ----- przedmioty --------------------------------------------------------
  rollItem(r) {
    const pos = this.order().indexOf(r) / Math.max(1, this.racers.size - 1);
    const w = { carrot: 3, cactus: 3 - pos * 2.4, tnt: 1.6, shoe: pos === 0 ? 0 : 1 + pos * 1.6, lasso: pos === 0 ? 0 : 0.6 + pos * 1.6, star: pos < 0.4 ? 0 : pos * 1.5, duel: pos === 0 ? 0 : 1.1 };
    let k = Math.random() * Object.values(w).reduce((a, b) => a + b, 0); for (const id in w) { k -= w[id]; if (k <= 0) return id; } return 'carrot';
  },
  ahead(r) { const o = this.order().filter(q => q.fin === null), i = o.indexOf(r); return i > 0 ? o[i - 1] : null; },
  useItem(r) {
    const it = r.item; if (!it || r.roll > 0 || r.spin > 0 || r.lift || r.fin !== null || this.t < 0) return;
    const T = this.world.track, me = r.id === this.me;
    if (it === 'carrot') { r.boost = Math.max(r.boost, 1.7); Sfx.at('boost', r.x, r.z); }
    else if (it === 'star') { r.star = 6; Sfx.at('win', r.x, r.z); }
    else if (it === 'lasso') { const v = this.ahead(r); if (!v || v.progress - r.progress > 130 || v.track !== r.track) { if (me) this.prompt('Nikogo w zasięgu lassa'); return; } this.act({ k: 'lasso', r: r.id, tg: v.id }); }
    else if (it === 'duel') { if (!this.challenge(r)) { if (me) this.prompt('Brak rywala do pojedynku'); return; } }
    else {
      if (r.track !== T) { if (me) this.prompt('W piekle to nie zadziała'); return; }
      const e = { k: 'ent', r: r.id, eid: r.id + '-' + (++this.eid), e: it, s: r1(r.progress + (it === 'cactus' ? -3.2 : 2)), lat: r1(r.lat), t: Math.round(this.t * 100) / 100 };
      if (it === 'shoe') e.tg = this.ahead(r)?.id; this.act(e);
    }
    r.item = null;
  },
  addEnt(a) {
    if (this.ents.has(a.eid) || this.ents.size > 80) return; const g = new GB(), T = this.world.track, p = T.at(a.s, a.lat);
    if (a.e === 'shoe') { g.add(new THREE.TorusGeometry(0.62, 0.17, 5, 9, Math.PI * 1.45), '#c9ced2', M(0, 0, 0, Math.PI / 2, 0, 0.8)); }
    else if (a.e === 'cactus') { g.cyl(0.38, 0.45, 1.7, 7, '#5d9c52', 0, 0.85, 0); g.ico(0.38, '#6fb062', 0, 1.7, 0); for (const s of [-1, 1]) { g.cyl(0.17, 0.17, 0.5, 5, '#4f8a48', s * 0.5, 0.9, 0, 0, 0, 1.57); g.cyl(0.17, 0.17, 0.6, 5, '#5d9c52', s * 0.75, 1.15, 0); } g.ico(0.18, '#ff7ab0', 0.15, 2.05, 0); }
    else { for (let i = 0; i < 3; i++) g.cyl(0.17, 0.17, 1.1, 7, '#d5322a', (i - 1) * 0.33, i === 1 ? 0.28 : 0, 0, 0, 0, 0); g.box(1.05, 0.2, 0.5, '#3a2a20', 0, 0.05, 0); g.cyl(0.03, 0.03, 0.5, 4, '#e8d5b0', 0, 1, 0, 0.4); }
    const o = g.mesh(); this.world.scene.add(o); o.position.set(p.x, p.y, p.z);
    this.ents.set(a.eid, { ...a, o, x: p.x, y: p.y, z: p.z, l0: a.lat }); const r = this.racers.get(a.r); if (a.e !== 'cactus') Sfx.at('jump', r.x, r.z);
  },
  dropEnt(e) { disposeTree(e.o); this.ents.delete(e.eid); },
  updateEnts(dt) {
    const T = this.world.track;
    for (const e of [...this.ents.values()]) {
      const age = this.t - e.t;
      if (e.e === 'tnt') {
        const k = clamp(age / 0.8, 0, 1), p = T.at(e.s + 32 * k, e.lat); e.x = p.x; e.z = p.z; e.y = p.y; e.o.position.set(p.x, p.y + 0.7 + Math.sin(k * Math.PI) * 6, p.z); e.o.rotation.x = k * 9; if (k === 1) e.o.scale.setScalar(1 + Math.max(0, Math.sin(age * 26)) * 0.3);
        this.world.parts.emit(e.o.position.x, e.o.position.y + 1, e.o.position.z, rand(-2, 2), 3, rand(-2, 2), 0.3, 0.2, '#ffe14d');
        if (!e.warn && age > 1.15) { e.warn = 1; for (const r of this.mine()) if (r.track === T && Math.hypot(r.x + r.vx * 0.5 - e.x, r.z + r.vz * 0.5 - e.z) < 6.5) this.threat(r, 0.55); }
        if (age > 1.7) { this.world.explode(e.x, e.y, e.z, 1.5); Sfx.at('boom', e.x, e.z); this.shakeAt(e.x, e.z, 0.8); for (const r of this.mine()) if (r.track === T && Math.hypot(r.x - e.x, r.z - e.z) < 6 && r.alt < 4) this.hurt(r, 'blast', 'wybuch dynamitu'); this.dropEnt(e); }
        continue;
      }
      if (e.e === 'shoe') {
        const s = e.s + age * 52, v = this.racers.get(e.tg); let d = v && v.track === T ? v.progress - s : 999;
        if (v?.owned && !e.warn && d > 0 && d < 14) { e.warn = true; this.threat(v, Math.min(0.75, d / Math.max(8, 52 - v.speed))); }
        if (d < 55 && d > 5) e.lat = damp(e.lat, v.lat, 4.5, dt); const p = T.at(s, e.lat); e.x = p.x; e.y = p.y; e.z = p.z; e.o.position.set(p.x, p.y + 0.75, p.z); e.o.rotation.y = age * 18; this.world.parts.emit(p.x, p.y + 0.7, p.z, 0, 0.5, 0, 0.35, 0.3, '#ffd95e');
        if (age > 5) { this.dropEnt(e); continue; }
      } else if (age > 75) { this.dropEnt(e); continue; }
      const R = e.e === 'shoe' ? 1.9 : 1.45;
      for (const r of this.mine()) if (r.track === T && r.alt < 1.5 && (r.id !== e.r || age > 1.2) && Math.hypot(r.x - e.x, r.z - e.z) < R) {
        if (r.inv > 0 && r.star <= 0) continue; const by = this.racers.get(e.r); this.act({ k: 'rm', r: r.id, eid: e.eid }); this.hurt(r, 'spin', e.e === 'shoe' ? 'trafienie podkową' + (by ? ' (' + by.name + ')' : '') : 'kaktus w zadku'); break;
      }
    }
  },

  // ----- fizyka ------------------------------------------------------------
  step(r, dt, inp) {
    for (const k of ['boost', 'star', 'spin', 'inv', 'slow', 'pull', 'drunk', 'hellCd', 'stun', 'atk', 'ghost', 'ram', 'cd', 'hpD']) if (r[k] > 0) r[k] -= dt;
    r.hus = Math.max(0, r.hus - 0.55 * dt); if (r.stamD > 0) r.stamD -= dt; else if (!r.glide) r.stam = Math.min(100, r.stam + 23 * r.S.stam * dt); if (r.hpD <= 0) r.hp = Math.min(r.maxHp, r.hp + 5 * r.S.regen * dt);
    for (const w in r.reload) if (r.reload[w] > 0) { r.reload[w] -= dt; if (r.reload[w] <= 0) { r.ammo[w] = WEAPONS[w].mag; if (r.id === this.me) Sfx.play('reload'); } }
    if (r.roll > 0) { r.roll -= dt; if (r.roll <= 0) { r.item = this.rollItem(r); if (r.id === this.me) Sfx.play('spark'); } }
    const W = this.world, T = r.track;
    if (r.lift) {
      const l = r.lift; l.t += dt; const u = Math.min(1, l.t / l.d), p = W.track.at(lerp(l.s0, l.s1, smooth(0.25, 0.8, u)), l.lat); r.x = p.x; r.z = p.z; r.alt = (l.h || 11) * smooth(0, 0.35, u) * (1 - smooth(0.85, 1, u)); r.y = p.y + r.alt; r.speed = 0; r.vx = r.vz = 0; r.progress = lerp(l.s0, l.s1, smooth(0.25, 0.8, u));
      if (u >= 1) { const s = l.s1, lat = l.lat; r.lift = null; const tp = r.tp; r.place(s, lat, 14); r.tp = tp; r.inv = 1.6; Sfx.at('land', r.x, r.z); } return;
    }
    if (inp.dodge) this.dodge(r, inp.steer); if (r.dodge > 0) { r.dodge -= dt; if (r.dodge <= 0 && r.dodgeK === 'trick') { r.tricks++; if (r.id === this.me) this.addStyle(90, 'Salto'); } }
    if (r.grind) return this.stepGrind(r, dt, inp);
    let steer = inp.steer; if (r.drunk > 0) steer = clamp(steer + Math.sin(this.t * 3.3) * 0.5, -1, 1);
    r.steer = damp(r.steer, steer, 14, dt);
    const off = Math.abs(r.lat) > T.hw, wet = this.flood > 0.35 && T === W.track && r.alt < 1.1;
    let max = 30 * (inp.k || 1) * r.S.speed + 5.5 * r.hus, acc = 15 * r.S.acc, grip = r.drift ? 2.6 : 8;
    if (off && !r.hell && r.star <= 0 && r.boost <= 0) max *= 0.55; if (wet) { max *= 0.82; grip = 2.4; }
    if (r.star > 0) max = Math.max(max, 38); if (r.boost > 0) { max = 45; acc = 55; } if (r.pull > 0) { max = 42; acc = 40; } if (r.ram > 0) { max = 48; acc = 60; } if (r.glide) { max = Math.max(max, 37); acc = 22; grip = 6; } if (r.slow > 0) max *= 0.6;
    if (wet && this.floodWave !== null) { let d = (this.floodWave - r.progress) % T.len; if (d > T.len / 2) d -= T.len; if (d < -T.len / 2) d += T.len; if (d > -3 && d < 8) { max = 43; acc = 60; if (r.id === this.me && !(this.surfT > this.t)) { this.surfT = this.t + 9; this.prompt('SURFUJESZ!'); } } }
    if (r.spin > 0 || r.stun > 0) { r.speed = damp(r.speed, 0, r.spin > 0 && r.ground ? 1.6 : 0.3, dt); }
    else {
      if (inp.thr) { if (r.speed < max) r.speed = Math.min(max, r.speed + acc * (1 - 0.55 * clamp(r.speed / max, 0, 1)) * dt); } else r.speed = Math.max(0, r.speed - 9 * dt) + Math.min(0, r.speed);
      if (r.speed > max) r.speed = Math.max(max, r.speed - (off ? 40 : 22) * dt);
      if (inp.brk) r.speed = Math.max(-7, r.speed - 38 * dt); else if (r.speed < 0) r.speed = Math.min(0, r.speed + 20 * dt);
      const sf = clamp(Math.abs(r.speed) / 9, 0, 1) * Math.sign(r.speed || 1); let turn = r.steer * 1.75 * sf * (1 - 0.22 * clamp(r.speed / 30, 0, 1.4)); if (r.drift) turn = (r.drift * 1.25 + r.steer * 0.75) * sf; if (!r.ground) turn *= 0.55; r.h += turn * dt;
      if (inp.jump && r.ground) { r.vy = 7.6; r.ground = false; r.hop = true; Sfx.at('jump', r.x, r.z); }
      if (r.drift) {
        r.charge += dt * r.S.drift; if (!inp.hold || r.speed < 12) { if (r.charge > 0.75 && inp.hold !== undefined) { r.boost = Math.max(r.boost, r.charge > 1.7 ? 1.4 : 0.7); if (r.id === this.me) this.addStyle(r.charge > 1.7 ? 110 : 60, 'Drift'); Sfx.at('boost', r.x, r.z); } r.drift = 0; r.charge = 0; }
        else if (r.ground && r.charge > 0.75) { const c = r.charge > 1.7 ? '#ff7a12' : '#5fd0ff', b = Math.sin(r.h), d = Math.cos(r.h); W.parts.emit(r.x - b * 1.2, r.y + 0.2, r.z - d * 1.2, rand(-3, 3), rand(2, 5), rand(-3, 3), 0.35, 0.22, c, 9); }
      }
    }
    const g = 1 - Math.exp(-grip * (r.ground ? 1 : 0.25) * dt), fx = Math.sin(r.h) * r.speed, fz = Math.cos(r.h) * r.speed;
    r.vx = lerp(r.vx, fx, g); r.vz = lerp(r.vz, fz, g); r.x += r.vx * dt; r.z += r.vz * dt;
    if (r.dodge > 0 && r.dodgeK === 'roll') { const v = 10 * r.dodgeDir * Math.sin(Math.min(1, r.dodge / r.dodgeD + 0.15) * Math.PI * 0.8); r.x += Math.cos(r.h) * v * dt; r.z -= Math.sin(r.h) * v * dt; }
    // jazda w tunelu aerodynamicznym za rywalem
    let dr = false; if (r.speed > 20 && r.ground) for (const q of this.racers.values()) if (q !== r && q.track === T && q.speed > 15) { const d = q.progress - r.progress; if (d > 2.5 && d < 13 && Math.abs(q.lat - r.lat) < 1.5) { dr = true; break; } }
    r.draft = dr ? r.draft + dt : Math.max(0, r.draft - 2 * dt); if (r.draft > 1.3) { r.draft = 0; r.boost = Math.max(r.boost, 0.9); Sfx.at('boost', r.x, r.z); if (r.id === this.me) this.addStyle(80, 'Na ogonie'); }

    // zderzenia koni
    for (const q of this.racers.values()) if (q !== r && q.track === T && !q.lifted && !(q.ghost > 0) && !(r.ghost > 0)) {
      const dx = r.x - q.x, dz = r.z - q.z, d = Math.hypot(dx, dz); if (d > 1.5 || Math.abs(r.y - q.y) > 1.7) continue;
      const k = (1.5 - d) * 0.55, ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; r.x += ux * k; r.z += uz * k; r.vx += ux * 2.5; r.vz += uz * 2.5; if (q.star > 0) this.hurt(r, 'spin', 'stratowanie (' + q.name + ')'); else if (q.ram > 0 && this.pvp && r.inv <= 0) { if (this.damage(r, 34, q.id)) { r.x += ux * 1.5; r.z += uz * 1.5; r.inv = Math.max(r.inv, 0.9); } }
    }

    // położenie względem toru
    const L = T.locate(r.x, r.z, r.hint); r.hint = L.i; let ds = L.s - r.s; if (T.closed) { if (ds > T.len / 2) ds -= T.len; if (ds < -T.len / 2) ds += T.len; }
    r.s = L.s; r.lat = L.lat;
    if (r.hell) {
      r.progress = r.hell.s0 + r.s / T.len * r.hell.cut;
      if (r.s > T.len - 7) return this.leaveHell(r, true);
      if (Math.abs(r.lat) > T.hw + 0.7) return this.leaveHell(r, false);
      if (r.star <= 0 && r.inv <= 0) for (const f of W.fire) if (Math.abs(f.s - r.s) < 1.7 && Math.abs(f.lat - r.lat) < 1.55 && r.y - L.y < 0.95) return this.leaveHell(r, false);
    } else {
      r.progress += ds; const lim = T.hw + 7;
      if (Math.abs(r.lat) > lim) { const e = r.lat - Math.sign(r.lat) * lim; r.x -= L.tz * e; r.z += L.tx * e; r.lat -= e; const vl = r.vx * L.tz - r.vz * L.tx; if (vl * r.lat > 0) { r.vx -= vl * L.tz; r.vz += vl * L.tx; r.speed *= 1 - 1.6 * dt; r.h += angDiff(Math.atan2(L.tx, L.tz), r.h) * Math.min(1, 3 * dt) * (Math.cos(r.h) * L.tz + Math.sin(r.h) * L.tx > 0 ? 1 : 0); } }
    }
    let ground = L.y, ramp = false;
    if (!r.hell) for (const R of T.ramps) { const d = r.s - R.s; if (d > 0 && d < R.len && Math.abs(r.lat - R.lat) < R.w) { ground += R.h * d / R.len; ramp = true; } }
    if (r.ground) { if (r.y - ground > 0.9) { r.ground = false; r.vy = r.onRamp ? 3 + r.speed * 0.24 : 0; if (r.onRamp) { r.boost = Math.max(r.boost, 0.6); Sfx.at('jump', r.x, r.z); } } else r.y = ground; }
    if (!r.ground) {
      const gl = r.vy < 1 && inp.hold && !(r.dodge > 0) && r.stam > 2 && r.spin <= 0 && r.y - ground > 0.5; if (gl && !r.glide) { r.airT = 0; Sfx.at('wind', r.x, r.z); } r.glide = gl; if (gl) { r.stam -= 26 / r.S.glide * dt; r.stamD = 0.25; r.airT += dt; if (r.id === this.me && r.airT > 0.9 && r.airT - dt <= 0.9) this.addStyle(80, 'Szybowanie'); }
      if (gl) r.vy = damp(r.vy, -2.1, 6, dt); else r.vy -= 23 * this.lowG * dt; r.y += r.vy * dt;
      if (!r.hell && this.tryGrind(r)) return;
      if (r.y <= ground && r.vy <= 0) this.landTricks(r);
      if (r.y <= ground && r.vy <= 0) { r.y = ground; r.ground = true; r.vy = 0; Sfx.at('land', r.x, r.z); W.parts.burst(r.x, r.y, r.z, 5, 4, 0.5, 0.3, W.map.road, 8); if (r.hop && inp.hold && Math.abs(inp.steer) > 0.3 && r.speed > 14 && r.spin <= 0) { r.drift = Math.sign(inp.steer); r.charge = 0; } r.hop = false; }
    }
    if (r.ground) r.glide = false; r.onRamp = ramp; r.alt = r.y - L.y;

    if (!r.hell && this.t > 0 && r.fin === null) {
      for (const q of W.rings) if (Math.hypot(r.x - q.x, r.y + 1.3 - q.y, r.z - q.z) < 2.6 && !(r.ringT > this.t)) { r.ringT = this.t + 0.7; r.boost = Math.max(r.boost, 1.2); r.stam = Math.min(100, r.stam + 35); W.parts.burst(q.x, q.y, q.z, 16, 9, 0.7, 0.3, ['#ffd23f', '#fff0a0'], 0); Sfx.at('perfect', r.x, r.z); if (r.id === this.me) { r.coins += 2; this.addStyle(150, 'Przez obręcz'); } }
      for (const p of W.pads) if (r.alt < 0.5 && Math.hypot(r.x - p.x, r.z - p.z) < 2.7) { if (r.boost < 0.9) Sfx.at('boost', r.x, r.z); r.boost = Math.max(r.boost, 1.1); }
      W.crates.forEach((c, i) => { if (c.off <= 0 && r.alt < 2.3 && Math.hypot(r.x - c.x, r.z - c.z) < 1.8) { this.act({ k: 'crate', r: r.id, i }); if (!r.item && r.roll <= 0) { r.roll = 0.9; r.ai.item = rand(2, 6); } } });
      if (r.id === this.me) for (const c of W.coins) if (c.off <= 0 && r.alt < 1.8 && Math.hypot(r.x - c.x, r.z - c.z) < 1.5 + r.S.magnet) { c.off = c.once ? 1e9 : 14; r.coins++; r.speed += 0.8; Sfx.play('coin'); }
      if (r.progress >= this.laps * W.track.len) { this.act({ k: 'fin', r: r.id, time: Math.round(this.t * 100) / 100 }); if (r.id === this.me) { Sfx.play('finish'); this.prompt('META!'); } }
    }
  },
  flagsOf(r) { return (r.ground ? 0 : F.AIR) | (r.boost > 0 || r.pull > 0 ? F.BOOST : 0) | (r.star > 0 ? F.STAR : 0) | (r.spin > 0 ? F.SPIN : 0) | (r.lift ? F.LIFT : 0) | (r.hell ? F.HELL : 0) | (r.drift > 0 ? F.DL : r.drift < 0 ? F.DR : 0) | (r.dodge > 0 ? { roll: F.ROLL, slide: F.SLIDE, trick: F.TRICK }[r.dodgeK] | (r.dodgeDir > 0 ? F.LEFT : 0) : 0) | (r.glide ? F.GLIDE : 0) | (r.ghost > 0 ? F.GHOST : 0) | (r.ram > 0 ? F.RAM : 0) | (r.duel ? F.DUEL : 0) | (r.grind ? F.GRIND : 0); },
  landTricks(r) {
    r.glide = false; if (r.dodge > 0 && r.dodgeK === 'trick') { r.dodge = 0; r.tricks = 0; if (r.id === this.me) this.prompt('Nieudane salto!'); this.hurt(r, 'trip'); return; }
    if (r.tricks) { r.boost = Math.max(r.boost, 0.55 + 0.45 * r.tricks); Sfx.at('boost', r.x, r.z); r.tricks = 0; }
  },
  /** Ślizg po szynie: wskocz na nią z góry. */
  tryGrind(r) {
    if (r.vy > 0 || r.dodge > 0) return false; for (const R of this.world.rails) { const d = r.s - R.s; if (d > 0 && d < R.len - 4 && Math.abs(r.lat - R.lat) < 1.3) { const y = this.world.track.at(r.s).y + 1.25; if (r.y < y + 0.35 && r.y > y - 0.55) { r.grind = R; r.gT = 0; r.glide = false; r.vy = 0; this.landTricks(r); r.speed = Math.max(r.speed, 34); Sfx.at('grind', r.x, r.z); if (r.id === this.me) this.addStyle(120, 'Szyna'); return true; } } } return false;
  },
  stepGrind(r, dt, inp) {
    const T = this.world.track, R = r.grind; r.speed = damp(r.speed, 43, 3, dt); r.progress += r.speed * dt; r.s = T.wrap(r.progress); r.lat = damp(r.lat, R.lat, 14, dt); const p = T.at(r.s, r.lat); r.x = p.x; r.y = p.y + 1.25; r.z = p.z; r.h = p.h; r.vx = p.tx * r.speed; r.vz = p.tz * r.speed; r.hint = Math.min(T.n - 1, Math.floor(r.s / T.ds)); r.alt = 1.25; r.ground = true; r.steer = 0; r.gT += dt;
    this.world.parts.emit(r.x, r.y, r.z, rand(-4, 4), rand(1, 5), rand(-4, 4), 0.4, 0.14, pick(['#ffe9a0', '#ff9a2b', '#ffffff']), 10); if (r.gT > 0.28) { r.gT = 0; Sfx.at('grind', r.x, r.z); }
    const end = this.gap(r.s, R.s) > R.len; if (end || inp.jump) { r.grind = null; r.ground = false; r.onRamp = false; r.vy = inp.jump ? 9 : 5; r.boost = Math.max(r.boost, 0.8); r.hop = false; } r.stam = Math.min(100, r.stam + 12 * dt);
  },

  /** Sterowanie bota (także mojego konia po przekroczeniu mety). */
  bot(r, dt) {
    const a = r.ai, T = r.track, W = this.world; a.t -= dt;
    if (a.t <= 0) { a.t = rand(1.5, 4); a.lat = rand(-0.62, 0.62) * T.hw; const p = W.pads.concat(W.crates).find(q => { const d = q.s - r.s; return d > 15 && d < 75; }); if (!r.hell && p && Math.random() < 0.55) { a.lat = p.lat; a.t = 2.4; } }
    let lat = a.lat, jump = false, dodge = false; if (a.dodgeAt && this.t >= a.dodgeAt) { dodge = this.t - a.dodgeAt < 0.3; a.dodgeAt = 0; } if (a.jumpAt && this.t >= a.jumpAt) { jump = true; a.jumpAt = 0; }
    if (r.bot && this.t > 3) { a.act = (a.act ?? 3) - dt; if (a.act <= 0) { a.act = rand(0.5, 1.5); const near = [...this.racers.values()].some(q => q !== r && q.track === T && Math.hypot(q.x - r.x, q.z - r.z) < (r.wi === 0 ? 4 : r.wi === 1 ? 38 : 16) && (r.wi === 0 || Math.abs(angDiff(Math.atan2(q.x - r.x, q.z - r.z), r.h)) < 0.3)); if ((near && Math.random() < 0.3) || (this.boss?.alive && Math.hypot(this.boss.x - r.x, this.boss.z - r.z) < (r.wi === 0 ? 8 : r.wi === 1 ? 50 : 20))) this.attack(r); if (r.cd <= 0 && Math.random() < 0.12) this.useAbility(r); if (Math.random() < 0.45) for (let i = 0; i < 3; i++) this.doHus(r); } }
    if (!r.hell) {
      for (const e of this.events) {
        if (e.type === 'rift' && e.on) { const d = e.p.s - r.progress; if (d > 0 && d < 70) { a.rift ??= {}; a.rift[e.id] ??= Math.random() < 0.35; if (a.rift[e.id]) lat = e.p.lat; else if (Math.abs(lat - e.p.lat) < 4) lat = -e.p.lat; } }
        if (e.type === 'quake' && e.on && e.n < 5) { const w = e.shock[e.n] - (this.t - e.t0); if (w < 0.3 && a.q !== e.id + e.n) { a.q = e.id + e.n; jump = Math.random() < 0.6; } }
        if (e.type === 'boars' && e.on && Math.random() < 0.05) for (const b of e.b) if (b.o.visible && Math.hypot(b.o.position.x - r.x, b.o.position.z - r.z) < 6) jump = true;
      }
      const s = Math.sin(r.h), c = Math.cos(r.h); for (const o of this.hazards) { const dx = o.x - r.x, dz = o.z - r.z, f = dx * s + dz * c, l = dx * c - dz * s; if (f > 2 && f < 24 && Math.abs(l) < 2.6) { lat = clamp(r.lat + (l > 0 ? -4.5 : 4.5), -T.hw, T.hw); break; } }
    } else for (const f of W.fire) { const d = f.s - r.s; if (d > 0 && d < 16) lat = f.lat > 0 ? -3 : 3; }
    const p = T.at(r.s + 9 + r.speed * 0.42, lat), d = angDiff(Math.atan2(p.x - r.x, p.z - r.z), r.h);
    if (r.bot && r.item && r.roll <= 0 && this.t > 0) { a.item -= dt; if (a.item <= 0) { if (r.item === 'lasso' && !this.ahead(r)) r.item = null; else this.useItem(r); a.item = rand(1, 3); } }
    let hum = -1e9; for (const q of this.racers.values()) if (!q.bot && q.fin === null) hum = Math.max(hum, q.progress);
    const rub = hum > -1e8 ? 1 + clamp((hum - r.progress) / 450, -0.13, 0.13) : 1;
    if (dodge) return { steer: Math.abs(r.lat) > T.hw * 0.6 ? -Math.sign(r.lat) : Math.random() < 0.5 ? -1 : 1, thr: true, brk: false, jump: false, dodge: true, k: a.skill * rub };
    return { hold: !r.ground && r.alt > 1.5 && a.skill > 0.98, steer: clamp(d * 2.6, -1, 1), thr: Math.abs(d) < 0.95 || r.speed < 14, brk: false, jump, k: a.skill * rub };
  },

  // ----- zdarzenia ---------------------------------------------------------
  /** Tylko gospodarz. */
  trigger(type) {
    if (!EVENTS[type]) return; const o = this.order().filter(r => r.fin === null && r.track === this.world.track); if (!o.length) return;
    const m = { t: 'ev', type, id: ++this.eid, seed: Math.floor(Math.random() * 1e9), at: Math.round((this.t + 2.2) * 100) / 100, p: EVENTS[type].plan({ order: o, track: this.world.track }) };
    Net.broadcast(m); this.addEvent(m);
  },
  addEvent(m) {
    const D = EVENTS[m.type]; if (!D || this.state !== 'race' || !m.p || !isNum(m.at)) return;
    this.events.push({ type: m.type, id: m.id, D, seed: m.seed, t0: m.at, p: m.p, on: false, group: new THREE.Group() }); HUD.event(D); Sfx.play(D.boss ? 'roar' : 'bugle', 0.8);
  },
  stopEvent(e) { if (e.on) { e.D.end?.(e); disposeTree(e.group); } },
  updateEvents(dt) {
    for (const e of [...this.events]) {
      const L = this.t - e.t0; if (L < 0) continue;
      if (L > e.D.dur) { this.stopEvent(e); this.events.splice(this.events.indexOf(e), 1); continue; }
      if (!e.on) { e.on = true; this.world.scene.add(e.group); e.D.start(e); } e.D.update(e, L, dt);
    }
    if (!Net.isHost || this.state !== 'race') return; const bossOn = this.events.some(e => e.D.boss);
    if (this.bosses && this.t > this.nextBoss && this.endAt === null && !bossOn) { this.bossBag = this.bossBag?.length ? this.bossBag : BOSS_KEYS.slice().sort(() => Math.random() - 0.5); this.trigger(this.bossBag.pop()); this.nextBoss = this.t + 78; }
    if (bossOn) { this.nextEvent = Math.max(this.nextEvent, this.t + 3); return; } if (!CHAOS[this.chaos]) return;
    if (this.t > this.nextEvent && this.endAt === null) {
      if (!this.bag.length) this.bag = EVENT_KEYS.filter(k => this.pvp || (k !== 'blood' && k !== 'noon')).sort(() => Math.random() - 0.5);
      const i = this.bag.findIndex(k => !this.events.some(e => e.type === k)); if (i >= 0) this.trigger(this.bag.splice(i, 1)[0]); this.nextEvent = this.t + rand(...CHAOS[this.chaos]);
    }
  },
  prompt(t) { HUD.prompt(t); },
  shakeAt(x, z, k) { const m = this.my(); if (m) this.shake = Math.max(this.shake, k * clamp(1 - Math.hypot(m.x - x, m.z - z) / 55, 0, 1)); },

  // ----- pętla -------------------------------------------------------------
  tick(dt) {
    if (!this.world) return;
    this.dt = dt; this.t = (Net.now() - this.t0) / 1000; const t = this.t, me = this.my();
    const c = Math.ceil(-t); if (t < 0 && c <= 3 && c < this.count) { this.count = c; HUD.count(c); Sfx.play('count'); }
    if (t >= 0 && this.count > 0) { this.count = 0; HUD.count('GO!'); Sfx.play('go'); Sfx.song = 'race'; if (me && this.revs > 0.15 && this.revs < 0.95) { me.boost = 1.1; this.prompt('IDEALNY START!'); Sfx.play('boost'); } }
    if (t < 0) this.revs = input.up ? this.revs + dt : 0;
    this.hazards = [...this.ents.values()].filter(e => e.e === 'cactus'); for (const e of this.events) if (e.type === 'quake' && e.on) for (const b of e.b) if (b.down) this.hazards.push(b);
    input.steer = clamp((input.left - input.right) + (input.axis || 0), -1, 1);
    const n = Math.max(1, Math.ceil(dt / (1 / 60))), h = dt / n;
    for (const r of this.racers.values()) {
      if (!r.owned) { this.follow(r); continue; }
      if (t > 0) for (let i = 0; i < n; i++) {
        const auto = r.bot || r.fin !== null || this.autopilot || r.duel, inp = auto ? this.bot(r, h) : { steer: input.steer, thr: input.up, brk: input.down, jump: input.jumpHit && i === 0, hold: !!input.jump, dodge: input.dodge && i === 0 };
        this.step(r, h, inp); if (this.state === 'menu') return;
      }
      r.flags = this.flagsOf(r);
    }
    if (me && me.duel) { if (input.jumpHit || input.attackHit || input.item || input.dodge) this.duelPress(); }
    else if (me && t > 0) { for (; input.hus > 0; input.hus--) this.doHus(me); if (input.swap) { me.wi = (me.wi + 1) % 3; Sfx.play('reload'); } if (input.attack) this.attack(me, input.back); if (input.ability) this.useAbility(me); if (input.item) this.useItem(me); if (input.horn) this.act({ k: 'horn', r: me.id }); const T = me.track; me.wrong = me.fin === null && !me.lift && me.speed > 5 && Math.sin(me.h) * T.tx[me.hint] + Math.cos(me.h) * T.tz[me.hint] < -0.35 ? me.wrong + dt : 0; }
    for (const r of this.racers.values()) if (r.swing > 0) r.swing -= dt; input.jumpHit = input.item = input.horn = input.dodge = input.ability = input.swap = input.attackHit = false; input.hus = 0; if (!input.mouse && !input.atkKey) input.attack = 0;
    this.updateEnts(dt); this.updateEvents(dt); this.updateCombat(dt); this.sync(dt);
    if (me) { const lap = clamp(Math.floor(me.progress / this.world.track.len) + 1, 1, this.laps); if (lap > this.lapShown) { this.lapShown = lap; Sfx.play('lap'); this.prompt(lap === this.laps ? 'OSTATNIE OKRĄŻENIE!' : 'OKRĄŻENIE ' + lap); } }
    this.shake = Math.max(0, this.shake - dt * 1.7); this.hurtFx = Math.max(0, this.hurtFx - dt * 2.2);
    if (Net.isHost && this.state === 'race') this.checkEnd();
  },
  checkEnd() {
    if (!this.results.size) return; const hum = [...this.racers.values()].filter(r => !r.bot), all = hum.every(r => r.fin !== null);
    const first = Math.min(...this.results.values());
    if (this.endAt === null) { if (all) this.endAt = this.t + 4; else if (this.t > first + 50) this.endAt = this.t; } else if (all && this.endAt > this.t + 4) this.endAt = this.t + 4;
    if (this.endAt !== null && this.t >= this.endAt) { const m = { t: 'end', order: this.order().map(r => ({ id: r.id, name: r.name, time: r.fin, bot: r.bot })) }; Net.broadcast(m); this.finish(m); }
  },
  finish(m) {
    if (this.state !== 'race' || !Array.isArray(m.order)) return; this.state = 'done'; const i = m.order.findIndex(o => o.id === this.me), me = this.my();
    if (i >= 0 && me) { const base = REWARDS[i] || 40, c = me.coins * 5, st = Math.min(150, Math.floor(this.style / 20)); this.reward = { base, c, st, rank: this.rank(), total: base + c + st, place: i + 1 }; Profile.coins += base + c + st; Profile.races++; if (i === 0) Profile.wins++; Profile.save(); }
    UI.duelClose(); UI.results(m.order, this.reward);
  },

  // ----- obraz -------------------------------------------------------------
  draw(dt, cam) {
    const W = this.world, me = this.my() || this.racers.values().next().value; if (!W || !me) return;
    for (const r of this.racers.values()) {
      const T = r.track, sl = r.hell || T === W.hell ? 0 : T.slope(r.progress), dir = Math.cos(angDiff(r.h, T.at(T.closed ? r.progress : r.s ?? 0).h));
      if (r.id === this.me || !r.owned) r.vs = r.steer; r.model.root.position.set(r.x, r.y, r.z); r.model.root.rotation.y = r.h;
      if (!r.owned) { r.steer = damp(r.steer, clamp(angDiff(r.h, r.lh ?? r.h) / Math.max(dt, 0.001) / 1.5, -1, 1), 8, dt); r.lh = r.h; }
      r.model.update(dt, r.lifted ? 8 : t0speed(r), { air: !r.ground || r.lifted, spin: r.spin > 0 || r.lifted, lean: -r.steer * 0.2 - r.drift * 0.12, yaw: r.drift * 0.42, pitch: r.ground ? -Math.atan(sl) * dir : clamp(-r.vy * 0.035, -0.4, 0.4), height: r.alt, star: r.star > 0, weapon: r.fin === null && (this.pvp || this.bosses) ? WKEYS[r.wi] : '', swing: clamp(r.swing / (r.wi === 0 ? 0.42 : 0.3), 0, 1), side: r.side, glide: r.glide, slide: r.dodge > 0 && r.dodgeK === 'slide', roll: r.dodge > 0 && r.dodgeK === 'roll' ? 1 - r.dodge / r.dodgeD : 0, rollDir: r.dodgeDir, trick: r.dodge > 0 && r.dodgeK === 'trick' ? 1 - r.dodge / r.dodgeD : 0, aura: r.ghost > 0 ? '#8fd8ff' : r.ram > 0 ? '#ff8a2f' : null });
      if (r.ground && r.speed > 6 && !r.lifted) r.model.trail(W.parts, r.x - Math.sin(r.h) * 1.1, r.y, r.z - Math.cos(r.h) * 1.1, r.speed, dt, r.boost > 0);
      if (r.boost > 0) W.parts.emit(r.x - Math.sin(r.h) * 1.4, r.y + 1, r.z - Math.cos(r.h) * 1.4, rand(-2, 2), rand(0, 2), rand(-2, 2), 0.32, 0.42, pick(['#ffb03a', '#ff6a12', '#ffd98a']));
      if (r.tag) { r.tag.position.set(r.x, r.y + 3.6, r.z); const d = cam.position.distanceTo(r.tag.position); r.tag.scale.set(3.6, 0.79, 1).multiplyScalar(clamp(d / 20, 0.45, 2.4)); r.tag.visible = d < 110; }
    }
    if (me.ground && me.speed > 3 && this.t > 0) { me.hoof += dt * (1.6 + me.speed / 9); if (me.hoof > 0.42) { me.hoof = 0; Sfx.play('hoof'); } }
    // pierścień ostrzegawczy: gdy się zaciśnie, trzeba zrobić unik
    if (!this.warn || this.warn.parent !== W.scene) { this.warn = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide })); this.warn.renderOrder = 19; W.scene.add(this.warn); }
    const th = me.threat, left = th ? th.at - this.t : -1; this.warn.visible = left > -0.05; if (this.warn.visible) { const k = clamp(left / th.d, 0, 1); this.warn.position.set(me.x, me.y + 1, me.z); this.warn.scale.setScalar(1.5 + k * 4); this.warn.material.color.set(left < 0.36 ? '#ffffff' : '#ff3a1f').multiplyScalar(2.2); this.warn.material.opacity = 1 - k * 0.5; }
    // lina lassa
    this.ropes = this.ropes.filter(q => { q.t -= dt; if (!q.o) { q.o = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1), new THREE.MeshBasicMaterial({ color: '#e8d5b0' })); W.scene.add(q.o); } if (q.t <= 0 || q.a.track !== q.b.track) { disposeTree(q.o); return false; } const A = q.a, B = q.b; q.o.position.set((A.x + B.x) / 2, (A.y + B.y) / 2 + 1.8, (A.z + B.z) / 2); q.o.lookAt(B.x, B.y + 1.8, B.z); q.o.scale.z = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z); return true; });

    // kamera
    const snap = this.camTp !== me.tp; this.camTp = me.tp; this.camH = snap ? me.h : me.h - angDiff(me.h, this.camH) * Math.exp(-7 * dt); this.camY = snap ? me.y : damp(this.camY, me.y, me.lifted ? 3 : 9, dt);
    let a = this.camH + (input.back ? Math.PI : 0), dist = 7.4, up = 3.4; if (this.t < 0) { const k = smooth(-6, -1.5, this.t); a += (1 - k) * 2.6; up = lerp(6, 3.7, k); dist = lerp(13, 7.6, k); } else if (me.fin !== null) { this.orbit = (this.orbit || 0) + dt * 0.35; a += Math.PI + Math.sin(this.orbit) * 0.8; } else this.orbit = 0;
    const s = Math.sin(a), k = Math.cos(a), sh = this.shake * this.shake * 0.7;
    cam.position.set(me.x - s * dist + rand(-sh, sh), this.camY + up + rand(-sh, sh), me.z - k * dist + rand(-sh, sh)); cam.up.set(me.drunk > 0 ? Math.sin(this.t * 2.1) * 0.13 : 0, 1, 0); cam.lookAt(me.x + s * 5, this.camY + 1.7, me.z + k * 5);
    const fov = me.boost > 0 || me.pull > 0 || me.ram > 0 ? 82 : me.glide || me.grind ? 76 : 66; cam.fov = damp(cam.fov, fov, 5, dt); cam.updateProjectionMatrix();
    Sfx.listener.x = me.x; Sfx.listener.z = me.z;
    W.sunAt(new THREE.Vector3(me.x + s * 14, me.y, me.z + k * 14)); W.blood = damp(W.blood, this.boss || this.moon ? 1 : 0, 0.9, dt); W.update(this.t, dt, cam, me.track === W.hell); this.fx = { hurt: Math.max(this.hurtFx * 0.8, me.hp < me.maxHp * 0.3 ? 0.35 + Math.sin(this.t * 5) * 0.12 : 0), speed: this.spd = damp(this.spd || 0, me.boost > 0 || me.ram > 0 ? 1 : 0, 6, dt) };
  },
};
const t0speed = r => (G.t < 0 ? 0 : r.speed);
const fmtTime = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
