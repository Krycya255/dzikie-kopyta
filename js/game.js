// Mecz: fizyka koni w otwartym świecie, przedmioty, boty, synchronizacja, zapis i kamera.
'use strict';

const ITEMS = {
  carrot: { icon: '🥕', name: 'Marchewka turbo', text: 'Krótkie, mocne przyspieszenie' },
  tnt: { icon: '🧨', name: 'Dynamit', text: 'Rzut do przodu, wybucha po chwili' },
  shoe: { icon: '🧲', name: 'Podkowa samonaprowadzająca', text: 'Goni najbliższego rywala' },
  star: { icon: '⭐', name: 'Gwiazda szeryfa', text: '6 s nietykalności i szybkości' },
};
const F = { AIR: 1, BOOST: 2, STAR: 4, SPIN: 8, LIFT: 16, PEACE: 32, DL: 64, DR: 128, ROLL: 256, SLIDE: 512, TRICK: 1024, GLIDE: 2048, LEFT: 4096, GRIND: 8192, INV: 16384 };
const NET_DELAY = 0.16, CHAOS = { off: null, low: [50, 70], mid: [30, 45], high: [12, 20] };
const r1 = v => Math.round(v * 10) / 10;

const input = { up: 0, down: 0, left: 0, right: 0, jump: 0, jumpHit: false, item: false, horn: false, back: 0, steer: 0, dodge: false, attack: 0, ability: false, swap: false, hus: 0, buy: 0 };

/** Czyści zapisany stan konia (z pamięci przeglądarki albo z sieci). */
function cleanRec(s) {
  if (!s || typeof s !== 'object') return null; const n = (v, a, b, d = 0) => (isNum(v) ? clamp(v, a, b) : d), up = {}; for (const k of ['speed', 'dmg', 'hp']) up[k] = Math.floor(n(s.up?.[k], 0, 5));
  const o = { pts: Math.floor(n(s.pts, 0, 99999)), coins: Math.floor(n(s.coins, 0, 9999)), kills: Math.floor(n(s.kills, 0, 9999)), deaths: Math.floor(n(s.deaths, 0, 9999)), up, x: n(s.x, -LAND_R, LAND_R), z: n(s.z, -LAND_R, LAND_R), h: n(s.h, -1e4, 1e4), item: ITEMS[s.item] ? s.item : null, job: null };
  if (s.job && locById(s.job.to) && isNum(s.job.n)) o.job = { to: s.job.to, n: clamp(Math.floor(s.job.n), 5, 80), x: s.job.x === 3 ? 3 : 1 }; return o;
}

class Racer {
  constructor(d, world, slot) {
    Object.assign(this, { id: d.id, name: cleanName(d.name), look: cleanLook(d.look), bot: !!d.bot, world, rel: cleanRel(d.rel) }); this.cls = this.look.cls;
    this.model = new HorseModel(this.look); world.scene.add(this.model.root);
    Object.assign(this, {
      vx: 0, vz: 0, speed: 0, vy: 0, alt: 0, ground: true, steer: 0, boost: 0, star: 0, spin: 0, inv: 2, drift: 0, charge: 0, slow: 0, drunk: 0, stun: 0, surf: 0, whirl: 0, whirlN: -1,
      hus: 0, stam: 100, stamD: 0, dodge: 0, dodgeD: 1, dodgeDir: 1, dodgeK: '', atk: 0, swing: 0, swingD: 0.4, side: 1, wi: 0, cd: 4, duel: null, draft: 0, tricks: 0, glide: false, grind: null, hpD: 0, ammo: {}, reload: {}, buffs: {}, up: {}, fl: {},
      item: null, roll: 0, coins: 10, pts: 0, kills: 0, deaths: 0, shield: 0, job: null, lift: null, hell: null, leash: null, flags: 0, buf: [], tp: 0, ai: { t: 0, item: 3, skill: rand(0.88, 0.99) }, hoof: 0,
    });
    const a = slot / MAX_PLAYERS * TAU + 0.4; this.x = Math.sin(a) * 11.5; this.z = Math.cos(a) * 11.5; this.h = a; const s = cleanRec(d.s);
    if (s) { const p = world.spot(s.x, s.z, 2.5, false); Object.assign(this, s, { x: p.x, z: p.z }); } this.y = world.ground(this.x, this.z);
    this.S = computeStats(this.rel, this.cls, this.up); this.hp = this.maxHp = this.S.hp; if (this.bot) this.wi = Math.random() < 0.5 ? 0 : 1;
  }
  get lifted() { return this.owned ? !!this.lift : !!(this.flags & F.LIFT); }
  rec() { const { pts, coins, kills, deaths, up, item, job } = this, H = this.hell; return { pts, coins, kills, deaths, up, item, job, x: r1(H ? H.x : this.x), z: r1(H ? H.z : this.z), h: r1(this.h) }; }
}

const G = {
  state: 'menu', world: null, racers: new Map(), me: 'p0', t: 0, t0: 0, events: [], ents: new Map(), ropes: [], shake: 0, eid: 0, sendAcc: 0, tabAcc: 0, camH: 0, camTp: -1, set: {}, recs: {},

  mine() { return [...this.racers.values()].filter(r => r.owned); },
  order() { return [...this.racers.values()].sort((a, b) => b.pts - a.pts || (a.id < b.id ? -1 : 1)); },
  my() { return this.racers.get(this.me); },

  /** m: { time, set, racers: [{id, name, look, rel, bot, s?}], at (zegar gospodarza dla t = 0) } */
  begin(m) {
    this.cleanup(); const S = m.set || {}; this.set = { target: clamp(S.target | 0, 100, 20000), limit: clamp(S.limit | 0, 0, 120), chaos: S.chaos, pvp: S.pvp !== false, quests: S.quests !== false, test: !!S.test }; this.timeId = m.time;
    this.world = new World(m.time, Profile.quality); this.t0 = m.at; this.online = Net.online; this.hosting = Net.isHost; this.pausedAt = 0; this.me = Net.id; this.resetCombat(); this.hurtFx = 0; m.racers.slice(0, MAX_PLAYERS).forEach((d, i) => this.addRacer(d, i));
    this.state = 'race'; this.t = (Net.now() - this.t0) / 1000; this.count = this.t < 0 ? 4 : 0; this.bag = []; this.nextEvent = Math.max(0, this.t) + rand(24, 34); this.nextQuest = Math.max(0, this.t) + 14; this.saveAt = this.t + 8; this.camTp = -1; this.reward = null; this.milestone = 0;
    Sfx.song = this.t < 0 ? null : 'race'; HUD.start();
  },
  addRacer(d, i = this.racers.size) {
    if (this.racers.has(d.id)) return; const r = new Racer(d, this.world, i); r.owned = d.id === Net.id || (r.bot && Net.isHost); r.uid = d.uid; if (d.id !== this.me) { r.tag = nameSprite(r.name, r.bot ? '#e8d5b0' : '#ffd95e'); this.world.scene.add(r.tag); } this.racers.set(r.id, r); if (r.owned && !r.job) this.newJob(r, 'miasto'); return r;
  },
  cleanup() {
    for (const e of this.events) this.stopEvent(e); this.clearQuest(); if (this.world) this.resetCombat(); this.events = []; for (const r of this.racers.values()) r.model.dispose();
    this.racers.clear(); this.ents.clear(); this.ropes = []; this.recs = {}; this.shake = 0; this.world?.dispose(); this.world = null; this.state = 'menu'; this.pausedAt = 0; UI.duelClose();
  },
  removeRacer(id, quiet) { const r = this.racers.get(id); if (!r) return; if (r.uid) this.recs[r.uid] = this.recOf(r); r.model.dispose(); if (r.tag) disposeTree(r.tag); this.racers.delete(id); if (this.quest?.by === id) this.quest.by = null; if (!quiet) HUD.toast(r.name + ' opuszcza mecz'); },

  // ----- zapis meczu i dołączanie w trakcie ------------------------------------
  /** Stan konia: punkty zna gospodarz, a monety i ulepszenia przysyła właściciel. */
  recOf(r) { const o = r.owned || !r.last ? r.rec() : { ...r.last, x: r1(r.x), z: r1(r.z), h: r1(r.h) }; return Object.assign(o, { pts: r.pts, kills: r.kills, deaths: r.deaths }); },
  saveMatch() {
    if (!this.hosting) return; // po zerwaniu połączenia Net udaje gospodarza
    if (!Net.isHost || this.state !== 'race' || this.t < 1) return; const recs = { ...this.recs }, bots = []; for (const r of this.racers.values()) if (r.bot) bots.push({ id: r.id, name: r.name, look: r.look, s: this.recOf(r) }); else if (r.uid) recs[r.uid] = this.recOf(r);
    Profile.saveMatch({ v: 1, set: this.set, time: this.timeId, t: Math.round(this.t), online: this.online, recs, bots, my: this.my()?.pts || 0, on: Date.now() });
  },
  /** Pełny stan dla gracza, który wchodzi w trakcie. */
  packAll() { return { t: 'start', time: this.timeId, set: this.set, at: this.t0, racers: [...this.racers.values()].map(r => ({ id: r.id, name: r.name, look: r.look, rel: r.rel, bot: r.bot, s: this.recOf(r) })) }; },
  joinRunning(p) {
    if (!Net.isHost || this.state !== 'race') return; if (this.racers.size >= MAX_PLAYERS) { const b = this.order().reverse().find(r => r.bot); if (!b) return; this.removeRacer(b.id, true); Net.broadcast({ t: 'left', id: b.id }); }
    const d = { id: p.id, name: p.name, look: p.look, rel: this.relics ? p.rel : {}, s: this.recs[p.uid] || { pts: 0, coins: 10, x: 0, z: 14 } }; delete this.recs[p.uid]; this.addRacer({ ...d, uid: p.uid }); Net.broadcast({ t: 'add', d }, p.id); Net.sendTo(p.id, this.packAll()); if (this.quest) { const q = this.quest; Net.sendTo(p.id, { t: 'quest', type: q.type, id: q.id, end: q.end, p: q.p, by: q.by }); } HUD.toast(p.name + ' dołącza do meczu');
  },

  // ----- komunikacja -------------------------------------------------------
  /** Akcja mojego konia (lub bota): wykonuje się u mnie i leci do wszystkich. */
  act(a) { this.applyAct(a); if (Net.isHost) Net.broadcast({ t: 'act', a }); else Net.send({ t: 'act', a }); },
  onAct(a, from) {
    if (this.state === 'menu' || !a || typeof a !== 'object') return;
    if (Net.isHost && from !== 'host') { if (a.r !== from) return; Net.broadcast({ t: 'act', a }, from); } this.applyAct(a);
  },
  applyAct(a) {
    const r = this.racers.get(a.r), W = this.world; if (!r) return;
    switch (a.k) {
      case 'ent': if (['shoe', 'tnt'].includes(a.e) && [a.x, a.z, a.h, a.v, a.t].every(isNum)) this.addEnt(a); break;
      case 'rm': { const e = this.ents.get(a.eid); if (e) { W.parts.burst(e.x, e.y + 0.6, e.z, 10, 6, 0.6, 0.35, ['#c9ced2', '#ffffff']); this.dropEnt(e); } break; }
      case 'crate': { const c = isNum(a.i) && W.crates[a.i]; if (c) { c.off = 14; W.parts.burst(c.x, c.y + 1.2, c.z, 12, 7, 0.7, 0.45, ['#b9792f', '#6e4218', '#ffd23f']); Sfx.at('crate', c.x, c.z); } break; }
      case 'horn': if (Math.abs(this.t - (r.hornT ?? -9)) > 0.5) { r.hornT = this.t; Sfx.at(r.look.horn, r.x, r.z); W.parts.burst(r.x, r.y + 3, r.z, 5, 3, 0.7, 0.25, ['#ffffff', '#ffe14d'], 0); } break;
      case 'say': HUD.toast(r.name + ': ' + String(a.m).slice(0, 60)); break;
      default: this.applyAct2(a, r);
    }
  },
  pack(r) { const q = v => Math.round(v * 100) / 100; return [r.id, q(this.t), q(r.x), q(r.y), q(r.z), q(r.h), q(r.speed), r.flags, q(r.alt), Math.round(r.hp), r.wi, r.maxHp]; },
  unpack(a) {
    if (!Array.isArray(a) || a.length !== 12 || !a.every((v, i) => i === 0 || isNum(v))) return; const r = this.racers.get(a[0]); if (!r || r.owned) return;
    const l = r.buf[r.buf.length - 1]; if (l && a[1] <= l[1]) return; r.buf.push(a); if (r.buf.length > 20) r.buf.shift();
  },
  sync(dt) {
    if (Net.online) {
      this.sendAcc += dt; if (this.sendAcc >= 1 / 15) { this.sendAcc = 0; if (Net.isHost) Net.broadcast({ t: 'snap', h: [...this.racers.values()].map(r => (r.owned ? this.pack(r) : r.buf[r.buf.length - 1])).filter(Boolean) }); else { const r = this.my(); if (r) Net.send({ t: 'st', s: this.pack(r) }); } }
      this.tabAcc += dt; if (this.tabAcc > 1.5) { this.tabAcc = 0; if (Net.isHost) Net.broadcast({ t: 'tab', p: [...this.racers.values()].map(r => [r.id, r.pts, r.kills, r.deaths]) }); else { const r = this.my(); if (r) Net.send({ t: 'rec', s: r.rec() }); } }
    }
    if (this.t > this.saveAt) { this.saveAt = this.t + 10; this.saveMatch(); }
  },
  onTab(p) { if (Array.isArray(p) && this.state === 'race') for (const a of p) { const r = Array.isArray(a) && this.racers.get(a[0]); if (r && a.slice(1).every(isNum)) { r.pts = a[1]; r.kills = a[2]; r.deaths = a[3]; } } },
  follow(r) {
    const b = r.buf; if (!b.length) return; const t = this.t - NET_DELAY; while (b.length > 2 && b[1][1] <= t) b.shift();
    const p = b[0], n = b[1] || p; let k = n === p ? 0 : (t - p[1]) / (n[1] - p[1]); k = clamp(k, 0, 1.5); if (Math.hypot(n[2] - p[2], n[4] - p[4]) > 22) k = k > 0.5 ? 1 : 0;
    const L = i => lerp(p[i], n[i], k), ex = n === p ? clamp(t - p[1], 0, 0.25) : 0;
    r.h = p[5] + angDiff(n[5], p[5]) * k; r.speed = L(6); r.vx = Math.sin(r.h) * r.speed; r.vz = Math.cos(r.h) * r.speed; r.x = L(2) + r.vx * ex; r.y = L(3); r.z = L(4) + r.vz * ex; const f = r.flags = (k > 0.5 ? n : p)[7]; r.alt = L(8); r.hp = n[9]; r.wi = n[10] ? 1 : 0; r.maxHp = Math.max(1, n[11]);
    r.glide = !!(f & F.GLIDE); r.grind = f & F.GRIND ? {} : null; r.peace = !!(f & F.PEACE); const dk = f & F.ROLL ? 'roll' : f & F.SLIDE ? 'slide' : f & F.TRICK ? 'trick' : ''; if (dk && !(r.dodge > 0)) { r.dodgeK = dk; r.dodgeD = r.dodge = dk === 'roll' ? 0.52 : 0.6; r.dodgeDir = f & F.LEFT ? 1 : -1; } r.dodge = dk ? Math.max(0, r.dodge - this.dt) : 0;
    r.boost = f & F.BOOST ? 1 : 0; r.star = f & F.STAR ? 1 : 0; r.spin = f & F.SPIN ? 1 : 0; r.drift = f & F.DL ? 1 : f & F.DR ? -1 : 0; r.ground = !(f & F.AIR);
  },

  // ----- piekielny skrót ------------------------------------------------------
  enterHell(r, out) {
    r.hell = { x: r.x, z: r.z, out }; Object.assign(r, { x: Hell.cx(3), z: 3, y: Hell.y + 3, h: 0, speed: Math.max(24, r.speed), vy: 0, ground: false, inv: 0.8, spin: 0, drift: 0, grind: null, dodge: 0, leash: null }); r.vx = 0; r.vz = r.speed; r.tp++;
    if (r.id === this.me) { Sfx.play('burn'); this.prompt('WITAJ W PIEKLE'); } if (!r.bot) this.act({ k: 'say', r: r.id, m: 'skok do piekła' });
  },
  leaveHell(r, ok) {
    const H = r.hell; r.hell = null; r.hellCd = this.t + 25; const p = ok ? H.out : this.world.spot(H.x + 9, H.z, 2.5); r.x = p.x; r.z = p.z; r.y = this.world.ground(r.x, r.z); r.vy = 0; r.ground = true; r.inv = 0; r.tp++; if (ok) r.h = p.h; r.speed = ok ? 34 : 0; r.vx = Math.sin(r.h) * r.speed; r.vz = Math.cos(r.h) * r.speed;
    if (ok) { r.boost = 2; r.inv = 1.5; Sfx.at('boost', r.x, r.z); this.gain(r, PTS.hell, 'Skok przez piekło'); r.coins += 8; this.world.parts.burst(r.x, r.y + 1, r.z, 24, 10, 0.9, 0.5, ['#7dffb2', '#ffffff']); }
    else { Sfx.at('burn', r.x, r.z); this.hurt(r, 'burn', 'spalenie w piekle', 30); this.world.parts.burst(r.x, r.y + 1, r.z, 24, 8, 1, 0.6, ['#ff7a12', '#e02a0a', '#2c1512']); }
  },

  // ----- przedmioty --------------------------------------------------------
  rollItem(r) { const pos = this.order().indexOf(r) / Math.max(1, this.racers.size - 1), w = { carrot: 3, tnt: 2, shoe: 1 + pos, star: 0.2 + pos * 0.8 }; let k = Math.random() * Object.values(w).reduce((a, b) => a + b, 0); for (const id in w) { k -= w[id]; if (k <= 0) return id; } return 'carrot'; },
  nearest(r, range) { let b = null, bd = range; for (const q of this.racers.values()) { const d = Math.hypot(q.x - r.x, q.z - r.z); if (q !== r && d < bd && !q.lifted) { b = q; bd = d; } } return b; },
  useItem(r) {
    const it = r.item; if (!it || r.roll > 0 || r.spin > 0 || r.lift || r.duel || r.peace || this.t < 0) return;
    if (it === 'carrot') { r.boost = Math.max(r.boost, 1.9); Sfx.at('boost', r.x, r.z); } else if (it === 'star') { r.star = 6; Sfx.at('win', r.x, r.z); }
    else { if (Hell.is(r.x)) return; const v = it === 'shoe' && this.nearest(r, 120); if (it === 'shoe' && !v) { if (r.id === this.me) this.prompt('Nikogo w pobliżu'); return; } this.act({ k: 'ent', r: r.id, eid: r.id + '-' + (++this.eid) + '-' + Math.floor(this.t), e: it, x: r1(r.x + Math.sin(r.h) * 2), z: r1(r.z + Math.cos(r.h) * 2), h: Math.round((input.back && r.id === this.me ? r.h + Math.PI : r.h) * 100) / 100, v: r1(Math.max(0, r.speed)), t: Math.round(this.t * 100) / 100, tg: v?.id }); }
    r.item = null;
  },
  addEnt(a) {
    if (this.ents.has(a.eid) || this.ents.size > 60) return; const g = new GB();
    if (a.e === 'shoe') g.add(new THREE.TorusGeometry(0.62, 0.17, 8, 18, Math.PI * 1.45), '#c9ced2', M(0, 0, 0, Math.PI / 2, 0, 0.8)); else { for (let i = 0; i < 3; i++) g.cyl(0.17, 0.17, 1.1, 12, '#d5322a', (i - 1) * 0.33, i === 1 ? 0.28 : 0, 0); g.box(1.05, 0.2, 0.5, '#3a2a20', 0, 0.05, 0); g.cyl(0.03, 0.03, 0.5, 5, '#e8d5b0', 0, 1, 0, 0.4); }
    const o = g.mesh(a.e === 'shoe' ? METAL : MAT); this.world.scene.add(o); this.ents.set(a.eid, { ...a, o, x: a.x, y: Land.y(a.x, a.z), z: a.z, x0: a.x, z0: a.z, d: (a.v || 0) * 0.8 + 16 }); Sfx.at('jump', a.x, a.z);
  },
  dropEnt(e) { disposeTree(e.o); this.ents.delete(e.eid); },
  updateEnts(dt) {
    const P = this.world.parts;
    for (const e of [...this.ents.values()]) {
      const age = this.t - e.t;
      if (e.e === 'tnt') {
        const k = clamp(age / 0.8, 0, 1); e.x = e.x0 + Math.sin(e.h) * e.d * k; e.z = e.z0 + Math.cos(e.h) * e.d * k; e.y = Land.y(e.x, e.z); e.o.position.set(e.x, e.y + 0.7 + Math.sin(k * Math.PI) * 6, e.z); e.o.rotation.x = k * 9; if (k === 1) e.o.scale.setScalar(1 + Math.max(0, Math.sin(age * 26)) * 0.3); P.emit(e.x, e.o.position.y + 1, e.z, rand(-2, 2), 3, rand(-2, 2), 0.3, 0.2, '#ffe14d');
        if (!e.warn && age > 1.15) { e.warn = 1; for (const r of this.mine()) if (Math.hypot(r.x + r.vx * 0.5 - e.x, r.z + r.vz * 0.5 - e.z) < 7) this.threat(r, 0.55); }
        if (age > 1.7) { this.world.explode(e.x, e.y, e.z, 1.6); Sfx.at('boom', e.x, e.z); this.shakeAt(e.x, e.z, 0.8); const by = this.racers.get(e.r); if (this.set.pvp) for (const r of this.mine()) if (r !== by && Math.hypot(r.x - e.x, r.z - e.z) < 7 && r.alt < 4 && this.damage(r, 38, e.r)) { r.vy = 8; r.ground = false; } if (by?.owned) for (const n of this.npcs) if (!n.dead && Math.hypot(n.x - e.x, n.z - e.z) < 7) this.hitNpc(n, by, 60); this.dropEnt(e); } continue;
      }
      const v = this.racers.get(e.tg); if (!v || age > 5) { this.dropEnt(e); continue; } const dx = v.x - e.x, dz = v.z - e.z, d = Math.hypot(dx, dz); e.h += clamp(angDiff(Math.atan2(dx, dz), e.h), -3.4 * dt, 3.4 * dt); e.x += Math.sin(e.h) * 54 * dt; e.z += Math.cos(e.h) * 54 * dt; e.y = Land.y(e.x, e.z); e.o.position.set(e.x, e.y + 0.85, e.z); e.o.rotation.y = age * 18; P.emit(e.x, e.y + 0.8, e.z, 0, 0.5, 0, 0.35, 0.3, '#ffd95e');
      if (this.world.push(e.x, e.z, 0.3)) { P.burst(e.x, e.y + 0.8, e.z, 8, 6, 0.4, 0.25, ['#c9ced2', '#ffe9a0']); this.dropEnt(e); continue; } if (v.owned && !e.warn && d < 16) { e.warn = 1; this.threat(v, Math.min(0.75, d / 30)); }
      if (v.owned && d < 2 && v.alt < 2) { this.act({ k: 'rm', r: v.id, eid: e.eid }); if (this.set.pvp && this.damage(v, 24, e.r)) v.spin = Math.max(v.spin, 0.6 * v.S.stun); }
    }
  },

  // ----- fizyka ------------------------------------------------------------
  /** Małe punkty za popisy; ten sam popis liczy się raz na 8 s, żeby nie dało się ich nabijać w miejscu. */
  flair(r, k, n, w) { if (r.fl[k] > this.t) return; r.fl[k] = this.t + 8; this.gain(r, n, w); },
  step(r, dt, inp) {
    for (const k of ['boost', 'star', 'spin', 'inv', 'slow', 'drunk', 'stun', 'atk', 'cd', 'hpD']) if (r[k] > 0) r[k] -= dt; for (const k in r.buffs) if ((r.buffs[k] -= dt) <= 0) delete r.buffs[k]; r.surf = Math.max(0, r.surf - 2 * dt);
    const W = this.world, B = r.buffs, me = r.id === this.me, pir = r.cls === 'pirat'; this.husDecay(r, dt); if (r.stamD > 0) r.stamD -= dt; else if (!r.glide) r.stam = Math.min(100, r.stam + 23 * r.S.stam * dt); if (r.hpD <= 0 || B.regen) r.hp = Math.min(r.maxHp, r.hp + (B.regen ? 13 : 5) * dt);
    for (const w in r.reload) if (r.reload[w] > 0) { r.reload[w] -= dt; if (r.reload[w] <= 0) { r.ammo[w] = WEAPONS[w].mag; if (me) Sfx.play('reload'); } }
    if (r.roll > 0) { r.roll -= dt; if (r.roll <= 0) { r.item = this.rollItem(r); if (me) Sfx.play('spark'); } }
    if (r.duel) return this.duelMove(r, dt);
    if (r.lift) {
      const l = r.lift; l.t += dt; const u = Math.min(1, l.t / l.d), k = smooth(0.25, 0.8, u); r.x = lerp(l.x0, l.x1, k); r.z = lerp(l.z0, l.z1, k); const g = W.ground(r.x, r.z); r.alt = 12 * smooth(0, 0.35, u) * (1 - smooth(0.85, 1, u)); r.y = g + r.alt; r.speed = r.vx = r.vz = r.vy = 0; if (u >= 1) { r.lift = null; r.inv = 1.6; r.ground = true; Sfx.at('land', r.x, r.z); } return;
    }
    if (inp.dodge) this.dodge(r, inp.steer); if (r.dodge > 0) { r.dodge -= dt; if (r.dodge <= 0 && r.dodgeK === 'trick') { r.tricks++; this.flair(r, 'trick', 4, 'Salto'); } } if (r.grind) return this.stepGrind(r, dt, inp);
    let steer = inp.steer; if (r.drunk > 0) steer = clamp(steer + Math.sin(this.t * 3.3) * 0.4, -1, 1); r.steer = damp(r.steer, steer, 14, dt);
    const wet = r.alt < 0.6 && W.wet(r.x, r.z) && r.y < WATER_Y, road = !r.hell && Land.road(r.x, r.z) < 6;
    let max = (road ? 32 : 29.5) * (inp.k || 1) * r.S.speed * (B.speed ? 1.13 : 1) * (B.wind ? 1.22 : 1) + 7 * r.hus, acc = 16 * r.S.acc, grip = r.drift ? 2.6 : 8; if (r.whirl > 0) max *= 0.85;
    if (wet) { if (pir) { max *= 1.15; r.hp = Math.min(r.maxHp, r.hp + 6 * dt); } else { max *= 0.62; grip = 4; } }
    if (r.star > 0) max = Math.max(max, 40); if (r.boost > 0) { max = Math.max(max, 46); acc = 55; } if (r.surf > 0) { max = lerp(max, 52, Math.min(1, r.surf)); acc = 60; } if (r.glide) { max = Math.max(max, 38); acc = 22; grip = 6; } if (r.slow > 0) max *= 0.55;
    if (r.leash) { const b = this.racers.get(r.leash.by); r.leash.t -= dt; if (!b || r.leash.t <= 0) r.leash = null; else { const dx = b.x - r.x, dz = b.z - r.z, d = Math.hypot(dx, dz) || 1; max *= 0.55; if (d > 6) { r.x += dx / d * Math.min(13, d) * dt; r.z += dz / d * Math.min(13, d) * dt; } if (d > 70) r.leash = null; } }
    if (r.spin > 0 || r.stun > 0) r.speed = damp(r.speed, 0, r.spin > 0 && r.ground ? 1.6 : 0.3, dt);
    else {
      if (inp.thr) { if (r.speed < max) r.speed = Math.min(max, r.speed + acc * (1 - 0.55 * clamp(r.speed / max, 0, 1)) * dt); } else if (r.speed > 0) r.speed = Math.max(0, r.speed - 9 * dt); if (r.speed > max) r.speed = Math.max(max, r.speed - (wet ? 40 : 22) * dt);
      if (inp.brk) r.speed = Math.max(-8, r.speed - 40 * dt); else if (r.speed < 0) r.speed = Math.min(0, r.speed + 20 * dt);
      const sf = clamp(Math.abs(r.speed) / 9, 0, 1) * Math.sign(r.speed || 1); let turn = r.steer * 1.85 * sf * (1 - 0.22 * clamp(r.speed / 30, 0, 1.4)); if (r.drift) turn = (r.drift * 1.3 + r.steer * 0.8) * sf; if (!r.ground) turn *= 0.6; r.h += turn * dt;
      if (inp.jump && r.ground) { r.vy = B.wind ? 10.5 : 7.8; r.ground = false; r.hop = true; Sfx.at('jump', r.x, r.z); }
      if (r.drift) { r.charge += dt; if (!inp.hold || r.speed < 12) { if (r.charge > 0.75) { r.boost = Math.max(r.boost, r.charge > 1.7 ? 1.4 : 0.7); Sfx.at('boost', r.x, r.z); } r.drift = 0; r.charge = 0; } else if (r.ground && r.charge > 0.75) W.parts.emit(r.x - Math.sin(r.h) * 1.2, r.y + 0.2, r.z - Math.cos(r.h) * 1.2, rand(-3, 3), rand(2, 5), rand(-3, 3), 0.35, 0.22, r.charge > 1.7 ? '#ff7a12' : '#5fd0ff', 9); }
    }
    const g = 1 - Math.exp(-grip * (r.ground ? 1 : 0.25) * dt); r.vx = lerp(r.vx, Math.sin(r.h) * r.speed, g); r.vz = lerp(r.vz, Math.cos(r.h) * r.speed, g); r.x += r.vx * dt; r.z += r.vz * dt;
    if (r.dodge > 0 && r.dodgeK === 'roll') { const v = 10 * r.dodgeDir * Math.sin(Math.min(1, r.dodge / r.dodgeD + 0.15) * Math.PI * 0.8); r.x += Math.cos(r.h) * v * dt; r.z -= Math.sin(r.h) * v * dt; }
    // inne konie: zderzenia i jazda na ogonie
    let dr = false; const sn = Math.sin(r.h), cs = Math.cos(r.h);
    for (const q of this.racers.values()) if (q !== r && !q.lifted && !q.duel) {
      const dx = r.x - q.x, dz = r.z - q.z, d = Math.hypot(dx, dz); if (d > 14) continue; if (r.speed > 20 && q.speed > 15 && d > 2.5) { const f = -(dx * sn + dz * cs), l = Math.abs(dx * cs - dz * sn); if (f > 2.5 && l < 1.6) dr = true; } if (d > 1.5 || Math.abs(r.y - q.y) > 1.7) continue;
      const k = (1.5 - d) * 0.55, ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; r.x += ux * k; r.z += uz * k; r.vx += ux * 2.5; r.vz += uz * 2.5; if (q.star > 0 && r.inv <= 0 && this.damage(r, 25, q.id)) { r.spin = Math.max(r.spin, 0.7); r.inv = 1.2; }
    }
    r.draft = dr ? r.draft + dt : Math.max(0, r.draft - 2 * dt); if (r.draft > 1.3) { r.draft = 0; r.boost = Math.max(r.boost, 0.9); Sfx.at('boost', r.x, r.z); }

    let base, ground, ramp = false;
    if (r.hell) {
      const lat = r.x - Hell.cx(r.z); base = ground = Hell.y; if (r.z > Hell.len - 7) return this.leaveHell(r, true); if (Math.abs(lat) > Hell.hw + 0.7 || r.z < -5) return this.leaveHell(r, false); if (r.star <= 0 && r.inv <= 0) for (const f of W.fire) if (Math.hypot(r.x - f.x, r.z - f.z) < 1.65 && r.y - ground < 0.95) return this.leaveHell(r, false);
    } else {
      const p = W.push(r.x, r.z, 0.95, r.y + 0.3); if (p) { r.x += p.x; r.z += p.z; const l = Math.hypot(p.x, p.z), nx = p.x / l, nz = p.z / l, vn = r.vx * nx + r.vz * nz; if (vn < 0) { r.vx -= vn * nx * 1.2; r.vz -= vn * nz * 1.2; const hd = sn * nx + cs * nz; if (vn < -13 && r.boost <= 0) { Sfx.at('thud', r.x, r.z); if (me) this.shake = Math.max(this.shake, 0.35); } r.speed *= 1 - clamp(-hd, 0, 1) * Math.min(1, 7 * dt) - (vn < -13 ? 0.35 : 0); const tx = -nz, tz = nx, s = Math.sign(sn * tx + cs * tz) || 1; if (r.speed > 0) r.h += angDiff(Math.atan2(tx * s, tz * s), r.h) * Math.min(1, 4 * dt); } }
      const D = Math.hypot(r.x, r.z); if (D > LAND_R + 8) { r.x *= (LAND_R + 8) / D; r.z *= (LAND_R + 8) / D; if (r.x * sn + r.z * cs > 0) r.speed *= 1 - 3 * dt; }
      ground = W.ground(r.x, r.z, r.y); ramp = !!W.slab?.ramp; base = ground;
    }
    if (r.ground) { if (r.y - ground > 0.9) { r.ground = false; r.vy = r.onRamp ? 3 + r.speed * 0.24 : 0; if (r.onRamp) { r.boost = Math.max(r.boost, 0.6); Sfx.at('jump', r.x, r.z); } } else r.y = ground; }
    if (!r.ground) {
      const gl = r.vy < 1 && inp.hold && !(r.dodge > 0) && r.stam > 2 && r.spin <= 0 && r.y - ground > 0.5; if (gl && !r.glide) Sfx.at('wind', r.x, r.z); r.glide = gl; if (gl) { if (!B.stam) r.stam -= 24 / r.S.glide * dt; r.stamD = 0.25; r.vy = damp(r.vy, -2.1, 6, dt); } else r.vy -= 23 * this.lowG * dt; r.y += r.vy * dt; if (!r.hell && this.tryGrind(r)) return;
      if (r.y <= ground && r.vy <= 0) { this.landTricks(r); r.y = ground; r.ground = true; r.vy = 0; Sfx.at('land', r.x, r.z); W.parts.burst(r.x, r.y, r.z, 5, 4, 0.5, 0.3, wet ? ['#ffffff', '#9fd6d6'] : W.road, 8); if (r.hop && inp.hold && Math.abs(inp.steer) > 0.3 && r.speed > 14 && r.spin <= 0) { r.drift = Math.sign(inp.steer); r.charge = 0; } r.hop = false; }
    }
    if (r.ground) r.glide = false; r.onRamp = ramp; r.alt = r.y - base; if (wet && r.speed > 8 && Math.random() < 0.5) W.parts.emit(r.x + rand(-1, 1), WATER_Y, r.z + rand(-1, 1), rand(-3, 3), rand(3, 7), rand(-3, 3), 0.5, 0.3, pick(['#ffffff', '#9fd6d6']), 14);
    if (r.hell || this.t < 0) return; this.places(r, dt);
    for (const q of W.rings) if (Math.hypot(r.x - q.x, r.y + 1.3 - q.y, r.z - q.z) < 2.6 && !(r.ringT > this.t)) { r.ringT = this.t + 0.7; r.boost = Math.max(r.boost, 1.2); r.stam = Math.min(100, r.stam + 35); r.coins++; W.parts.burst(q.x, q.y, q.z, 16, 9, 0.7, 0.3, ['#ffd23f', '#fff0a0'], 0); Sfx.at('perfect', r.x, r.z); this.flair(r, 'ring', 6, 'Przez obręcz'); }
    for (const p of W.pads) if (r.alt < 0.5 && Math.hypot(r.x - p.x, r.z - p.z) < 2.7) { if (r.boost < 0.9) Sfx.at('boost', r.x, r.z); r.boost = Math.max(r.boost, 1.1); }
    for (let i = 0; i < W.crates.length; i++) { const c = W.crates[i]; if (c.off <= 0 && r.alt < 2.3 && Math.abs(r.x - c.x) < 1.8 && Math.abs(r.z - c.z) < 1.8) { this.act({ k: 'crate', r: r.id, i }); r.coins += 2; if (!r.item && r.roll <= 0) { r.roll = 0.9; r.ai.item = rand(3, 8); } } }
    if (me) { const R = 1.6 + r.S.magnet; for (const c of W.coins) if (c.off <= 0 && r.alt < 2 && Math.abs(r.x - c.x) < R && Math.abs(r.z - c.z) < R) { c.off = 40; r.coins++; r.speed += 0.5; Sfx.play('coin'); } }
  },
  flagsOf(r) { return (r.ground ? 0 : F.AIR) | (r.boost > 0 ? F.BOOST : 0) | (r.star > 0 ? F.STAR : 0) | (r.spin > 0 ? F.SPIN : 0) | (r.lift ? F.LIFT : 0) | (r.peace ? F.PEACE : 0) | (r.inv > 0.3 ? F.INV : 0) | (r.drift > 0 ? F.DL : r.drift < 0 ? F.DR : 0) | (r.dodge > 0 ? { roll: F.ROLL, slide: F.SLIDE, trick: F.TRICK }[r.dodgeK] | (r.dodgeDir > 0 ? F.LEFT : 0) : 0) | (r.glide ? F.GLIDE : 0) | (r.grind ? F.GRIND : 0); },
  landTricks(r) {
    r.glide = false; if (r.dodge > 0 && r.dodgeK === 'trick') { r.dodge = 0; r.tricks = 0; if (r.id === this.me) this.prompt('Nieudane salto!'); this.hurt(r, 'trip', '', 0); return; } if (r.tricks) { r.boost = Math.max(r.boost, 0.55 + 0.45 * r.tricks); Sfx.at('boost', r.x, r.z); r.tricks = 0; }
  },
  /** Ślizg po szynie: wskocz na nią z góry. */
  tryGrind(r) {
    if (r.vy > 0 || r.dodge > 0) return false;
    for (const P of this.world.rails) { const m = P[11]; if (Math.abs(m[0] - r.x) + Math.abs(m[2] - r.z) > 50) continue; for (let i = 1; i < P.length - 2; i++) { const p = P[i]; if (Math.hypot(p[0] - r.x, p[2] - r.z) > 1.5 || r.y > p[1] + 0.35 || r.y < p[1] - 0.6) continue; const q = P[i + 1], d = Math.sign((q[0] - p[0]) * Math.sin(r.h) + (q[2] - p[2]) * Math.cos(r.h)) || 1; r.grind = { P, u: i, d }; r.gT = 0; r.vy = 0; this.landTricks(r); r.speed = Math.max(r.speed, 34); Sfx.at('grind', r.x, r.z); this.flair(r, 'rail', 5, 'Szyna'); return true; } } return false;
  },
  stepGrind(r, dt, inp) {
    const g = r.grind, P = g.P; r.speed = damp(r.speed, 45, 3, dt); g.u += g.d * r.speed * dt / 2; const end = g.u <= 0 || g.u >= P.length - 1, u = clamp(g.u, 0, P.length - 1.001), i = Math.floor(u), a = P[i], b = P[i + 1], f = u - i; r.x = lerp(a[0], b[0], f); r.y = lerp(a[1], b[1], f); r.z = lerp(a[2], b[2], f); r.h = Math.atan2((b[0] - a[0]) * g.d, (b[2] - a[2]) * g.d); r.vx = Math.sin(r.h) * r.speed; r.vz = Math.cos(r.h) * r.speed; r.alt = 1.25; r.ground = true; r.steer = 0; r.gT += dt;
    this.world.parts.emit(r.x, r.y, r.z, rand(-4, 4), rand(1, 5), rand(-4, 4), 0.4, 0.14, pick(['#ffe9a0', '#ff9a2b', '#ffffff']), 10); if (r.gT > 0.28) { r.gT = 0; Sfx.at('grind', r.x, r.z); } r.stam = Math.min(100, r.stam + 12 * dt); if (end || inp.jump) { r.grind = null; r.ground = false; r.onRamp = false; r.vy = inp.jump ? 9 : 5; r.boost = Math.max(r.boost, 0.8); r.hop = false; }
  },

  // ----- boty -----------------------------------------------------------------
  /** Dokąd jedzie bot: wyzwanie, zakupy albo przesyłka. */
  botGoal(r) {
    const a = r.ai, W = this.world, Q = this.quest; if (Q && a.qid !== Q.id) { a.qid = Q.id; a.join = Math.random() < (Q.type === 'race' ? 0.6 : 0.5); }
    if (Q && a.join) { if (Q.type === 'race') { const g = Q.p.g[r.gate || 0]; if (g) return { x: g[0], z: g[1], r: 7 }; } else if (Q.type === 'bounty') { if (Q.tg !== r.id) return { x: Q.x, z: Q.z, r: 12 }; } else if (Q.type === 'crown' && Q.by === r.id) { /* z podkową ucieka po swojej trasie */ } else return { x: Q.x, z: Q.z, r: Q.type === 'treasure' ? 5 : 2 }; }
    if (a.shop) return a.shop; const l = r.job && locById(r.job.to); return l ? { x: l.x, z: l.z, r: 5 } : { x: 0, z: 0, r: 5 };
  },
  bot(r, dt) {
    const a = r.ai, W = this.world, out = { steer: 0, thr: true, brk: false, jump: false, dodge: false, hold: !r.ground && r.alt > 3, k: a.skill };
    if (r.hell) { let x = Hell.cx(r.z + 11); for (const f of W.fire) if (f.z - r.z > 0 && f.z - r.z < 16) x = Hell.cx(f.z) + (f.x > Hell.cx(f.z) ? -3 : 3); out.steer = clamp(angDiff(Math.atan2(x - r.x, 11), r.h) * 2.6, -1, 1); out.hold = false; return out; }
    if (a.dodgeAt && this.t >= a.dodgeAt) { out.dodge = this.t - a.dodgeAt < 0.3; a.dodgeAt = 0; } if (a.jumpAt && this.t >= a.jumpAt) { out.jump = true; a.jumpAt = 0; }
    a.t -= dt; if (a.t <= 0) {
      a.t = 0.14; const g = this.botGoal(r), d = a.dist = Math.hypot(g.x - r.x, g.z - r.z), want = Math.atan2(g.x - r.x, g.z - r.z); a.near = d < g.r + 20; a.hold = d < g.r; let best = want, ok = false;
      for (const o of [0, 0.3, 0.6, 0.95, 1.35, 1.9, 2.6]) { for (const s of o ? [a.sd || 1, -(a.sd || 1)] : [1]) { const h = want + o * s, S = Math.sin(h), C = Math.cos(h); let c = true; for (const q of [4, 9, 15, 22]) if (q < d + 2 && W.push(r.x + S * q, r.z + C * q, 1.7, r.y)) { c = false; break; } if (c) { best = h; ok = true; if (o) a.sd = s; break; } } if (ok) break; }
      a.h = best; if (r.speed < 4 && !r.shop && !a.hold && r.spin <= 0) { a.stuck = (a.stuck || 0) + 0.14; if (a.stuck > 1.1) { a.stuck = 0; a.esc = this.t + 1; a.escH = r.h + (Math.random() < 0.5 ? 2.2 : -2.2); } } else a.stuck = 0;
      if (r.bot) this.botAct(r, a);
    }
    if (a.esc > this.t) { out.brk = a.esc - this.t > 0.55; out.thr = !out.brk; out.steer = clamp(angDiff(a.escH, r.h) * (out.brk ? -2 : 2), -1, 1); return out; }
    const d = angDiff(a.h ?? r.h, r.h); if (out.dodge) { out.steer = Math.random() < 0.5 ? -1 : 1; return out; } out.steer = clamp(d * 2.6, -1, 1); out.thr = Math.abs(d) < 0.9 || r.speed < 10; if (a.near && Math.abs(d) > 0.5 && r.speed > 13) out.brk = true; if (a.hold && r.speed > 3) { out.thr = false; out.brk = true; } return out;
  },
  /** Decyzje bota kilka razy na sekundę. */
  botAct(r, a) {
    if (this.t < 2) return; if (a.shop && r.shop) { const S = SHOPS[r.shop.id].goods, i = S.map((g, k) => k).filter(k => S[k].ok(r) && S[k].cost(r) <= r.coins); if (i.length) this.buy(r, pick(i)); a.shop = null; a.shopT = this.t + rand(40, 80); }
    else if (!a.shop && r.coins > 30 && !(a.shopT > this.t)) { const s = this.world.shops.reduce((b, q) => (Math.hypot(q.x - r.x, q.z - r.z) < Math.hypot(b.x - r.x, b.z - r.z) ? q : b)); if (Math.hypot(s.x - r.x, s.z - r.z) < 130) { a.shop = { x: s.x, z: s.z, r: 2.5 }; a.shopEnd = this.t + 18; } } if (a.shop && this.t > a.shopEnd) { a.shop = null; a.shopT = this.t + 40; }
    if (r.item && r.roll <= 0 && (a.item -= 0.14) <= 0) { if (r.item === 'carrot' || r.item === 'star' || this.nearest(r, 40)) this.useItem(r); a.item = rand(1, 4); } if (this.t < 8) return; const W = WEAPONS[this.weapon(r)];
    if (Math.random() < 0.16 && this.set.pvp) { const m = W.kind !== 'gun', b = this.target(r, m ? W.reach : 34, m ? 1.2 : 0.3); if (b) this.attack(r); else if (Math.random() < 0.1) r.wi = 1 - r.wi; }
    if (r.cd <= 0 && Math.random() < 0.05) { if (r.cls === 'rycerz') { const q = this.nearest(r, 9); if (q && !q.peace) this.useAbility(r); } else if (r.cls === 'pirat') { if (a.dist > 90 && r.speed > 15) this.useAbility(r); } else if (r.cls === 'kowboj' ? this.target(r, 38, 0.6, false, true) : Math.random() < 0.35 && this.target(r, 40, 0.6, false, true)) this.useAbility(r); }
  },

  // ----- zdarzenia ---------------------------------------------------------
  /** Tylko gospodarz. */
  trigger(type) {
    const D = EVENTS[type]; if (!D || !this.world) return; const o = this.order().filter(r => !Hell.is(r.x) && !r.duel); if (!o.length) return; const W = this.world, C = { order: o, near: k => { const r = pick(o), d = rand(20, k); const s = W.spot(clamp(r.x + Math.sin(r.h) * d + rand(-30, 30), -380, 380), clamp(r.z + Math.cos(r.h) * d + rand(-30, 30), -380, 380), 7); return { x: r1(s.x), z: r1(s.z) }; } };
    const m = { t: 'ev', type, id: ++this.eid, seed: Math.floor(Math.random() * 1e9), at: Math.round((this.t + 2.2) * 100) / 100, p: D.plan(C) }; Net.broadcast(m); this.addEvent(m);
  },
  addEvent(m) { const D = EVENTS[m.type]; if (!D || this.state !== 'race' || !m.p || !isNum(m.at)) return; this.events.push({ type: m.type, id: m.id, D, seed: m.seed, t0: m.at, p: m.p, on: false, group: new THREE.Group() }); HUD.event(D); Sfx.play('bell', 0.8); },
  stopEvent(e) { if (e.on) { e.D.end?.(e); disposeTree(e.group); } },
  updateEvents(dt) {
    for (const e of [...this.events]) { const L = this.t - e.t0; if (L < 0) continue; if (L > e.D.dur) { this.stopEvent(e); this.events.splice(this.events.indexOf(e), 1); continue; } if (!e.on) { e.on = true; this.world.scene.add(e.group); e.D.start(e); } e.D.update(e, L, dt); }
    if (!Net.isHost || this.state !== 'race' || !CHAOS[this.set.chaos] || this.t < this.nextEvent) return;
    if (!this.bag.length) this.bag = Object.keys(EVENTS).filter(k => this.set.pvp || k !== 'blood').sort(() => Math.random() - 0.5); const i = this.bag.findIndex(k => !this.events.some(e => e.type === k)); if (i >= 0) this.trigger(this.bag.splice(i, 1)[0]); this.nextEvent = this.t + rand(...CHAOS[this.set.chaos]);
  },
  prompt(t) { HUD.prompt(t); },
  shakeAt(x, z, k) { const m = this.my(); if (m) this.shake = Math.max(this.shake, k * clamp(1 - Math.hypot(m.x - x, m.z - z) / 55, 0, 1)); },

  // ----- pętla -------------------------------------------------------------
  tick(dt) {
    if (!this.world) return; this.dt = dt; this.t = (Net.now() - this.t0) / 1000; const t = this.t, me = this.my(), c = Math.ceil(-t);
    if (t < 0 && c <= 3 && c < this.count) { this.count = c; HUD.count(c); Sfx.play('count'); } if (t >= 0 && this.count > 0) { this.count = 0; HUD.count('W DROGĘ!'); Sfx.play('go'); Sfx.song = 'race'; }
    input.steer = clamp((input.left - input.right) + (input.axis || 0), -1, 1); const n = Math.max(1, Math.ceil(dt / (1 / 60))), h = dt / n;
    for (const r of [...this.racers.values()]) {
      if (!r.owned) { this.follow(r); continue; }
      if (t > 0) for (let i = 0; i < n; i++) { const auto = r.bot || this.autopilot, inp = auto ? this.bot(r, h) : { steer: input.steer, thr: input.up, brk: input.down, jump: input.jumpHit && i === 0, hold: !!input.jump, dodge: input.dodge && i === 0 }; this.step(r, h, inp); } r.flags = this.flagsOf(r);
    }
    if (me?.duel) { if (input.jumpHit || input.attackHit || input.item || input.dodge || input.hus) this.duelPress(); }
    else if (me && t > 0 && this.state === 'race') { const S = HUD.shopOpen; if (input.hus) this.husPress(me); if (S) { if (input.buy) this.buy(me, input.buy - 1); if (input.swap) HUD.shopMove(); if (input.item) this.buy(me, HUD.shopI); } else { if (input.swap) { me.wi = 1 - me.wi; Sfx.play('reload'); } if (input.item) this.useItem(me); } if (input.attack) this.attack(me, input.back); if (input.ability) this.useAbility(me); if (input.horn) this.act({ k: 'horn', r: me.id }); }
    for (const r of this.racers.values()) if (r.swing > 0) r.swing -= dt; input.jumpHit = input.item = input.horn = input.dodge = input.ability = input.swap = input.attackHit = false; input.hus = input.buy = 0; if (!input.mouse && !input.atkKey) input.attack = 0;
    this.updateEnts(dt); this.updateEvents(dt); this.updateQuest(dt); this.updateCombat(dt); this.sync(dt); this.shake = Math.max(0, this.shake - dt * 1.7); this.hurtFx = Math.max(0, this.hurtFx - dt * 2.2); if (this.state === 'race' && t > 0) this.checkEnd();
  },
  checkEnd() {
    const o = this.order(), T = this.set.target, k = o[0].pts / T, m = k >= 0.9 ? 3 : k >= 0.75 ? 2 : k >= 0.5 ? 1 : 0; if (m > this.milestone) { this.milestone = m; if (this.t > 3) { HUD.toast(`${o[0].name} ma już ${o[0].pts} z ${T} punktów`); Sfx.play('lap'); } }
    if (!Net.isHost || !(o[0].pts >= T || (this.set.limit && this.t > this.set.limit * 60))) return; const e = { t: 'end', order: o.map(r => ({ id: r.id, name: r.name, pts: r.pts, kills: r.kills })) }; Net.broadcast(e); Profile.saveMatch(null); this.finish(e);
  },
  finish(m) {
    if (this.state !== 'race' || !Array.isArray(m.order)) return; this.state = 'done'; const i = m.order.findIndex(o => o.id === this.me), me = this.my();
    if (i >= 0 && me) { const k = clamp(this.set.target / 2000, 0.25, 2), base = Math.round((i === 0 ? 300 : i < 3 ? 200 : 120) * k), c = Math.round(Math.min(me.pts, this.set.target * 1.2) / 10); this.pay(base + c, me.pts); this.reward = { base, c, lv: this.leveled }; Profile.races++; if (i === 0) Profile.wins++; Profile.save(); }
    this.clearQuest(); UI.duelClose(); Sfx.play(i === 0 ? 'victory' : 'finish'); UI.results(m.order, this.reward);
  },
  /** Dopisuje do profilu monety i doświadczenie; awans daje premię. */
  pay(coins, xp) { const a = levelOf(Profile.xp).level; Profile.xp += Math.max(0, Math.round(xp)); const b = levelOf(Profile.xp).level; this.leveled = b > a ? { level: b, bonus: (b - a) * 100 } : null; Profile.coins += coins + (b - a) * 100; Profile.save(); },

  // ----- obraz -------------------------------------------------------------
  draw(dt, cam) {
    const W = this.world, me = this.my() || this.racers.values().next().value; if (!W || !me) return;
    for (const r of this.racers.values()) {
      if (!r.owned) { r.steer = damp(r.steer, clamp(angDiff(r.h, r.lh ?? r.h) / Math.max(dt, 0.001) / 1.5, -1, 1), 8, dt); r.lh = r.h; } const m = r.model, far = Math.hypot(r.x - me.x, r.z - me.z) > 330; m.root.visible = !far; if (r.tag) r.tag.visible = false; if (far) continue;
      const S = Math.sin(r.h), C = Math.cos(r.h), sl = Hell.is(r.x) || r.grind ? 0 : (W.ground(r.x + S * 1.2, r.z + C * 1.2, r.y + 0.5) - W.ground(r.x - S * 1.2, r.z - C * 1.2, r.y + 0.5)) / 2.4, lift = r.surf > 0 ? Math.min(1, r.surf) * 1.7 : 0;
      m.root.position.set(r.x, r.y + lift, r.z); m.root.rotation.y = r.h; const idle = this.t < 0 || (r.duel && r.speed < 1);
      m.update(dt, r.lifted ? 8 : idle ? 0 : r.speed, { air: !r.ground || r.lifted || lift > 0.6, spin: r.spin > 0 || r.lifted, lean: -r.steer * 0.2 - r.drift * 0.12, yaw: r.drift * 0.42, pitch: r.ground ? -Math.atan(clamp(sl, -1, 1)) : clamp(-r.vy * 0.035, -0.4, 0.4), height: r.alt + lift, star: r.star > 0, weapon: this.weapon(r), swing: clamp(r.swing / r.swingD, 0, 1), side: r.side, glide: r.glide, whirl: r.whirl > 0, slide: r.dodge > 0 && r.dodgeK === 'slide', roll: r.dodge > 0 && r.dodgeK === 'roll' ? 1 - r.dodge / r.dodgeD : 0, rollDir: r.dodgeDir, trick: r.dodge > 0 && r.dodgeK === 'trick' ? 1 - r.dodge / r.dodgeD : 0, aura: r.peace ? '#8fffb0' : r.whirl > 0 ? '#cfd8e0' : r.slow > 0 ? '#7a3aff' : null });
      if (r.ground && r.speed > 6 && !r.lifted && !lift) m.trail(W.parts, r.x - S * 1.1, r.y, r.z - C * 1.1, r.speed, dt, r.boost > 0); if (r.boost > 0) W.parts.emit(r.x - S * 1.4, r.y + 1 + lift, r.z - C * 1.4, rand(-2, 2), rand(0, 2), rand(-2, 2), 0.32, 0.42, pick(['#ffb03a', '#ff6a12', '#ffd98a']));
      if (r.tag && !this.myDuel()) { r.tag.position.set(r.x, r.y + 3.9 + lift, r.z); const d = cam.position.distanceTo(r.tag.position); r.tag.scale.set(3.6, 0.79, 1).multiplyScalar(clamp(d / 20, 0.45, 2.4)); r.tag.visible = d < 110; }
    }
    if (me.ground && me.speed > 3 && this.t > 0) { me.hoof += dt * (1.6 + me.speed / 9); if (me.hoof > 0.42) { me.hoof = 0; Sfx.play('hoof'); } }
    // pierścień ostrzegawczy: gdy się zaciśnie, trzeba zrobić unik
    if (!this.warn || this.warn.parent !== W.scene) { this.warn = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide })); this.warn.renderOrder = 19; W.scene.add(this.warn); }
    const th = me.threat, left = th && !me.duel ? th.at - this.t : -1; this.warn.visible = left > -0.05; if (this.warn.visible) { const k = clamp(left / th.d, 0, 1); this.warn.position.set(me.x, me.y + 1, me.z); this.warn.scale.setScalar(1.5 + k * 4); this.warn.material.color.set(left < 0.36 ? '#ffffff' : '#ff3a1f').multiplyScalar(2.2); this.warn.material.opacity = 1 - k * 0.5; }
    // lina lassa: najpierw leci pętla, potem napięta lina
    this.ropes = this.ropes.filter(q => { q.t -= dt; if (!q.o) { q.o = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9c08a' })); q.l = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 6, 20).rotateX(Math.PI / 2), q.o.material); W.scene.add(q.o, q.l); } const A = q.a, B = q.b; if (q.t <= 0 || Math.hypot(A.x - B.x, A.z - B.z) > 90) { disposeTree(q.o); disposeTree(q.l); return false; } const k = q.throw !== undefined ? clamp((this.t - q.throw) / 0.6, 0, 1) : 1, x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k) + 2 + Math.sin(k * Math.PI) * 3, z = lerp(A.z, B.z, k); q.l.position.set(x, y, z); q.l.rotation.y = this.t * 14; q.o.position.set((A.x + x) / 2, (A.y + 2.2 + y) / 2, (A.z + z) / 2); q.o.lookAt(x, y, z); q.o.scale.z = Math.max(0.01, Math.hypot(A.x - x, A.y + 2.2 - y, A.z - z)); return true; });

    const sun = (x, z, y) => W.sunAt(new THREE.Vector3(x, y, z)), hell = Hell.is(me.x); if (this.duelCam(cam)) { const d = this.myDuel(); sun(d.x, d.z, me.y); this.camTp = -1; }
    else {
      const snap = this.camTp !== me.tp; this.camTp = me.tp; this.camH = snap ? me.h : me.h - angDiff(me.h, this.camH) * Math.exp(-7 * dt); this.camY = snap ? me.y : damp(this.camY, me.y, me.lifted ? 3 : 9, dt); let a = this.camH + (input.back ? Math.PI : 0), dist = 7.6, up = 3.5; if (this.t < 0) { const k = smooth(-6, -1.5, this.t); a += (1 - k) * 2.6; up = lerp(9, 3.7, k); dist = lerp(17, 7.6, k); } else if (this.state === 'done') { this.orbit = (this.orbit || 0) + dt * 0.35; a += Math.PI + Math.sin(this.orbit) * 0.8; } else this.orbit = 0;
      const s = Math.sin(a), k = Math.cos(a), sh = this.shake * this.shake * 0.7; if (!hell) while (dist > 2.5 && W.push(me.x - s * dist, me.z - k * dist, 0.4, this.camY + up)) dist -= 0.8; this.camD = snap ? dist : damp(this.camD ?? dist, dist, dist < this.camD ? 14 : 3, dt); const cx = me.x - s * this.camD, cz = me.z - k * this.camD, cy = Math.max(this.camY + up, hell ? -1e9 : Land.y(cx, cz) + 1.1);
      cam.position.set(cx + rand(-sh, sh), cy + rand(-sh, sh), cz + rand(-sh, sh)); cam.up.set(me.drunk > 0 ? Math.sin(this.t * 2.1) * 0.1 : 0, 1, 0); cam.lookAt(me.x + s * 5, this.camY + 1.7, me.z + k * 5); cam.fov = damp(cam.fov, me.boost > 0 || me.surf > 0.3 ? 82 : me.glide || me.grind ? 76 : 66, 5, dt); cam.updateProjectionMatrix(); sun(me.x + s * 14, me.z + k * 14, me.y);
    }
    Sfx.listener.x = me.x; Sfx.listener.z = me.z; W.blood = damp(W.blood, this.moon ? 1 : 0, 0.9, dt); W.update(this.t, dt, cam, hell); this.fx = { hurt: Math.max(this.hurtFx * 0.8, me.hp < me.maxHp * 0.3 ? 0.35 + Math.sin(this.t * 5) * 0.12 : 0), speed: this.spd = damp(this.spd || 0, me.boost > 0 || me.surf > 0.3 ? 1 : 0, 6, dt) };
  },
};
const fmtTime = t => { const m = Math.floor(t / 60), s = Math.floor(t - m * 60); return m + ':' + (s < 10 ? '0' : '') + s; };
