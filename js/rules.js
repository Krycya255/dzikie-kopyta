// Zasady meczu: punkty, przesyłki, wyzwania dla wszystkich, sklepy i ulepszenia.
// Punkty (wygrywają mecz) i monety (wydaje się je w sklepach) to dwie osobne rzeczy.
'use strict';

/** Towar: cost, use(r) => false, gdy zakup nie ma sensu. up = trwałe do końca meczu, buff = czasowe. */
const up = (k, icon, name, text, base) => ({ up: k, icon, name, text, cost: r => base + base * 0.5 * (r.up[k] || 0), ok: r => (r.up[k] || 0) < 5, use(r) { r.up[k] = (r.up[k] || 0) + 1; G.restat(r); } });
const buff = (k, sec, icon, name, text, cost, extra) => ({ icon, name, text: `${text} (${sec} s)`, cost: () => cost, ok: r => !(r.buffs[k] > sec * 0.7), use(r) { r.buffs[k] = sec; extra?.(r); } });
const item = (id, cost) => ({ icon: ITEMS[id].icon, name: ITEMS[id].name, text: ITEMS[id].text, cost: () => cost, ok: r => !r.item, use(r) { r.item = id; } });
const HEAL = { icon: '🍲', name: 'Gulasz z kociołka', text: 'Pełne zdrowie i wytrzymałość', cost: () => 8, ok: r => r.hp < r.maxHp || r.stam < 90, use(r) { r.hp = r.maxHp; r.stam = 100; } };
const SHOPS = {
  saloon: { name: 'Saloon', icon: '🍻', color: '#ff9a3a', goods: [buff('dmg', 90, '🥃', 'Ognista whisky', 'Zadajesz o 30% więcej obrażeń', 22), buff('speed', 60, '🍺', 'Kufel piwa', 'Szybszy koń, ale trochę nim buja', 16, r => { r.drunk = 12; }), HEAL] },
  smith: { name: 'Kowal', icon: '🔨', color: '#ff5a3a', goods: [up('speed', '🐎', 'Lepsze podkowy', 'Szybkość +3,5% do końca meczu', 24), up('dmg', '⚔️', 'Ostrzenie i proch', 'Obrażenia +10% do końca meczu', 24), up('hp', '🛡️', 'Skórzany pancerz', 'Zdrowie +15 do końca meczu', 20)] },
  casino: { name: 'Kasyno', icon: '🎲', color: '#ffd23f', goods: [15, 40].map(c => ({ icon: c < 20 ? '🎲' : '🃏', name: `Zakład za ${c}`, text: `45% szans na ${c * 2} monet`, cost: () => c, ok: () => true, use(r) { if (Math.random() < 0.45) { r.coins += c * 2; if (r.id === G.me) { G.prompt('WYGRANA!'); Sfx.play('win'); } } else if (r.id === G.me) { G.prompt('Pudło!'); Sfx.play('lose'); } } })) },
  tavern: { name: 'Pod Krakenem', icon: '🐙', color: '#3fd6c0', goods: [buff('cdr', 100, '🍾', 'Rum z głębin', 'Umiejętność ładuje się o 40% szybciej', 20), { icon: '🗺️', name: 'Mapa skarbu', text: 'Następna przesyłka jest warta 3 razy więcej', cost: () => 25, ok: r => r.job && r.job.x !== 3, use(r) { r.job.x = 3; } }, HEAL] },
  armory: { name: 'Zbrojownia', icon: '🏰', color: '#c9d2da', goods: [{ icon: '🛡️', name: 'Tarcza', text: 'Pochłania 60 obrażeń', cost: () => 18, ok: r => !(r.shield > 30), use(r) { r.shield = 60; } }, up('hp', '🥋', 'Kolczuga', 'Zdrowie +15 do końca meczu', 16), up('dmg', '⚔️', 'Hartowana stal', 'Obrażenia +10% do końca meczu', 21)] },
  tea: { name: 'Herbaciarnia', icon: '🍵', color: '#9be07a', goods: [buff('stam', 60, '🍵', 'Zielona herbata', 'Nie tracisz wytrzymałości', 20), buff('wind', 45, '🍃', 'Zwój wiatru', 'Wielka szybkość i wyższy skok', 26), buff('regen', 90, '🌸', 'Napar z wiśni', 'Zdrowie wraca dużo szybciej', 14)] },
  mine: { name: 'Skład dynamitu', icon: '🧨', color: '#ff7a4a', goods: [item('tnt', 10), item('shoe', 16), item('star', 34)] },
  witch: { name: 'Wiedźma', icon: '🔮', color: '#b06aff', goods: [{ icon: '🧪', name: 'Tajemniczy eliksir', text: 'Losowe wzmocnienie na 60 s albo zielony kac', cost: () => 9, ok: () => true, use(r) { const k = pick(['dmg', 'speed', 'cdr', 'stam', 'wind', 'regen', '']); if (k) r.buffs[k] = 60; else r.drunk = 15; if (r.id === G.me) G.prompt(k ? 'Eliksir działa: ' + BUFFS[k].name : 'Zielony kac…'); } }, { icon: '🕯️', name: 'Klątwa na lidera', text: 'Prowadzący traci na 7 s połowę szybkości. Może zrobić unik.', cost: () => 28, ok: r => G.order()[0] !== r, use(r) { G.act({ k: 'curse', r: r.id, tg: G.order()[0].id }); } }] },
  bar: { name: 'Bar Pod Bizonem', icon: '🐂', color: '#ff9a3a', goods: [HEAL, buff('speed', 60, '🍺', 'Kufel piwa', 'Szybszy koń, ale trochę nim buja', 14, r => { r.drunk = 12; }), item('carrot', 9)] },
};
const BUFFS = { dmg: { icon: '🥃', name: 'więcej obrażeń' }, speed: { icon: '🍺', name: 'szybszy koń' }, cdr: { icon: '🍾', name: 'szybsza umiejętność' }, stam: { icon: '🍵', name: 'bez zmęczenia' }, wind: { icon: '🍃', name: 'wiatr w grzywie' }, regen: { icon: '🌸', name: 'gojenie ran' } };

/** Wyzwania: gospodarz ogłasza je co jakiś czas i sam rozdaje punkty. */
const QUESTS = {
  race: { icon: '🏁', name: 'Gonitwa', hint: 'Przejedź przez wszystkie bramy po kolei', dur: 85, prize: [90, 60, 40, 25, 15, 10, 10, 10] },
  treasure: { icon: '💰', name: 'Skarb', hint: 'Dojedź do skrzyni i stój przy niej, aż się otworzy', dur: 75, prize: [80] },
  crown: { icon: '👑', name: 'Złota podkowa', hint: 'Złap ją i trzymaj. Kto Cię trafi, ten ją przejmuje', dur: 60 },
  bounty: { icon: '🎯', name: 'List gończy', hint: 'Dorwij prowadzącego, zanim skończy się czas', dur: 55 },
};
const PTS = { kill: 25, bounty: 70, escape: 30, npc: 12, treasure: 80, hell: 25 };

Object.assign(G, {
  quest: null, nextQuest: 0,
  /** Punkty dla konia; każdy liczy je tak samo, a gospodarz co sekundę wysyła wzorcową tabelę. */
  gain(r, n, w) { if (n > 0) this.act({ k: 'pts', r: r.id, n: Math.round(n), w }); },
  restat(r) { const m = r.maxHp; r.S = computeStats(r.rel, r.cls, r.up); r.maxHp = r.S.hp; if (m) r.hp = clamp(r.hp + Math.max(0, r.maxHp - m), 1, r.maxHp); },
  newJob(r, from) { const l = LOCS.filter(q => q.id !== from), w = l.map(q => 1 / (60 + Math.hypot(q.x - r.x, q.z - r.z))); let k = Math.random() * w.reduce((a, b) => a + b, 0); const to = l.find((q, i) => (k -= w[i]) <= 0) || l[0]; r.job = { to: to.id, n: Math.round(12 + Math.hypot(to.x - r.x, to.z - r.z) / 17), x: 1 }; },

  /** Tablice, sklepy, strefy spokoju: tylko moje konie i boty gospodarza. */
  places(r, dt) {
    const W = this.world; let shop = null; for (const s of W.shops) if (Math.hypot(r.x - s.x, r.z - s.z) < 4.6) shop = s; r.shop = shop; r.peaceT = shop && r.speed < 9 ? (r.peaceT || 0) + dt : 0; r.peace = !!shop && r.peaceT > 0.25 && r.peaceT < 25;
    for (const b of W.boards) if (Math.hypot(r.x - b.x, r.z - b.z) < 7.2 && r.alt < 4) {
      if (r.job && r.job.to === b.id) { const j = r.job; this.gain(r, j.n * j.x, 'Przesyłka'); r.coins += Math.round(5 + j.n / 4); this.newJob(r, b.id); if (r.id === this.me) { Sfx.play('win'); HUD.log('Nowa przesyłka: ' + locById(r.job.to).name); } } else if (!r.job) { this.newJob(r, b.id); if (r.id === this.me) { Sfx.play('coin'); this.prompt('Przesyłka: ' + locById(r.job.to).name); } }
    }
  },
  buy(r, i) { const S = r.shop && SHOPS[r.shop.id], g = S?.goods[i]; if (!g) return false; const c = Math.round(g.cost(r)); if (r.coins < c || !g.ok(r)) { if (r.id === this.me) Sfx.play('lose', 0.6); return false; } r.coins -= c; g.use(r); if (r.id === this.me) Sfx.play('chest'); return true; },

  // ----- wyzwania ---------------------------------------------------------------
  updateQuest(dt) {
    const q = this.quest;
    if (Net.isHost && this.state === 'race') {
      if (!q && this.t > this.nextQuest && this.set.quests !== false) { this.qBag = this.qBag?.length ? this.qBag : Object.keys(QUESTS).sort(() => Math.random() - 0.5); let type = this.qBag.pop(); if (type === 'bounty' && (!this.set.pvp || this.racers.size < 2 || this.order()[0].pts < 30)) type = 'race'; this.planQuest(type); }
      if (q && this.t > q.end) { if (q.type === 'bounty') { const r = this.racers.get(q.tg); if (r) this.gain(r, PTS.escape, 'Ucieczka przed pościgiem'); } this.endQuest(); }
      if (q?.type === 'crown' && q.by) { q.acc = (q.acc || 0) + dt; const r = this.racers.get(q.by); if (!r) this.act({ k: 'crown', r: this.order()[0].id, drop: 1 }); else if (q.acc > 2) { q.acc = 0; this.gain(r, 6, 'Złota podkowa'); } }
    }
    if (!this.quest) return; const Q = this.quest, W = this.world, u = this.t; if (Q.o) this.questFx(Q, dt);
    for (const r of this.mine()) {
      if (Hell.is(r.x) || r.lift || r.duel) continue;
      if (Q.type === 'race') { if (r.qid !== Q.id) { r.qid = Q.id; r.gate = 0; } const g = Q.p.g[r.gate]; if (g && Math.hypot(r.x - g[0], r.z - g[1]) < 9) { r.gate++; if (r.id === this.me) { Sfx.play(r.gate === Q.p.g.length ? 'finish' : 'lap'); this.restyleGates(Q, r.gate); } if (r.gate === Q.p.g.length) this.act({ k: 'qdone', r: r.id, q: Q.id }); else if (r.id === this.me) HUD.log(`Brama ${r.gate}/${Q.p.g.length}`); } }
      else if (Q.type === 'treasure') { if (r.qid !== Q.id) { r.qid = Q.id; r.hold = 0; } if (Math.hypot(r.x - Q.p.x, r.z - Q.p.z) < 8 && r.spin <= 0) { r.hold += dt; if (r.hold > 4 && !Q.sent?.has(r.id)) { (Q.sent ??= new Set()).add(r.id); this.act({ k: 'qdone', r: r.id, q: Q.id }); } } else r.hold = Math.max(0, r.hold - dt); }
      else if (Q.type === 'crown' && !Q.by && u > (Q.free || 0) && Math.hypot(r.x - Q.x, r.z - Q.z) < 3.4 && !(r.qAsk > u)) { r.qAsk = u + 0.6; this.act({ k: 'qdone', r: r.id, q: Q.id }); }
    }
  },
  /** Tylko gospodarz. */
  planQuest(type) {
    const W = this.world, p = {}, rnd = v => Math.round(v * 10) / 10, far = () => { for (let k = 0; k < 40; k++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 330, s = W.spot(Math.cos(a) * d, Math.sin(a) * d, 7); if (Math.hypot(s.x, s.z) < 350) return s; } return W.spot(60, 60, 7); };
    if (type === 'race') { const c = this.order().reduce((a, r) => [a[0] + r.x / this.racers.size, a[1] + (Hell.is(r.x) ? 0 : r.z) / this.racers.size], [0, 0]); let x = clamp(c[0], -200, 200), z = clamp(c[1], -200, 200), h = Math.random() * TAU; p.g = []; for (let i = 0; i < 7; i++) { for (let k = 0; k < 30; k++) { const H = h + rand(-0.95, 0.95) * (1 + k * 0.12), d = rand(62, 88), s = W.spot(x + Math.sin(H) * d, z + Math.cos(H) * d, 8); if (Math.hypot(s.x, s.z) > 370) continue; h = Math.atan2(s.x - x, s.z - z); x = s.x; z = s.z; break; } p.g.push([rnd(x), rnd(z), Math.round(h * 100) / 100]); } }
    else if (type === 'bounty') p.tg = this.order()[0].id; else { const s = far(); p.x = rnd(s.x); p.z = rnd(s.z); }
    const m = { t: 'quest', type, id: ++this.eid, end: rnd(this.t + QUESTS[type].dur), p }; Net.broadcast(m); this.addQuest(m);
  },
  addQuest(m) {
    const D = QUESTS[m.type]; if (!D || !m.p || !isNum(m.end) || !this.world) return; this.clearQuest(); const q = this.quest = { type: m.type, id: m.id, end: m.end, p: m.p, D, n: 0, tg: m.p.tg, by: m.by || null, x: m.p.x, z: m.p.z, o: new THREE.Group() }, W = this.world; W.scene.add(q.o);
    if (m.type === 'race') { const g = new GB(); for (const s of [-1, 1]) { g.cyl(0.35, 0.45, 8, 10, '#8a5a33', s * 7.5, 4, 0); g.box(0.1, 2.2, 1.5, '#c23b26', s * 7.5, 6.6, 0.9); } g.box(15.6, 0.45, 0.45, '#8a5a33', 0, 7.8, 0); const geo = g.geo(); q.gates = m.p.g.map(([x, z, h], i) => { const o = new THREE.Group(), y = W.ground(x, z); o.add(new THREE.Mesh(geo, MAT)); const b = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 7), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })); b.position.y = 3.9; o.add(b); const s = signMesh(String(i + 1), 2.2, 1.8, { bg: '#a8322a' }); s.position.set(0, 7.6, -0.35); s.rotation.y = Math.PI; o.add(s); o.position.set(x, y - 0.3, z); o.rotation.y = h; o.b = b; q.o.add(o); return o; }); this.restyleGates(q, 0); }
    else if (m.type !== 'bounty') { const g = new GB(), l = new GB(); if (m.type === 'treasure') { g.box(2.4, 1.2, 1.6, '#7a4a26', 0, 0.6, 0); g.add(new THREE.CylinderGeometry(0.8, 0.8, 2.4, 14, 1, false, 0, Math.PI), '#8a5630', M(0, 1.2, 0, 0, 0, Math.PI / 2)); for (const s of [-0.9, 0, 0.9]) g.box(0.16, 1.3, 1.7, GOLD2, s, 0.62, 0); g.box(0.4, 0.5, 0.1, GOLD2, 0, 1.1, 0.85); for (let i = 0; i < 14; i++) l.ico(0.2, i % 3 ? '#ffc938' : '#ffe9a0', (hash2(i, 1) - 0.5) * 3.4, 0.12, 1.3 + hash2(i, 2)); } else { g.add(new THREE.TorusGeometry(0.85, 0.2, 10, 24, Math.PI * 1.5), '#ffc938', M(0, 0, 0, 0, 0, -Math.PI * 0.25)); for (let i = 0; i < 5; i++) { const a = -Math.PI * 0.15 + i / 4 * Math.PI * 1.3; g.ico(0.08, '#8a5a10', Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.19); } } q.m = new THREE.Group(); q.m.add(g.mesh(METAL, 0.8)); if (l.p.length) q.m.add(new THREE.Mesh(l.geo(), GLOW)); q.o.add(q.m); q.m.position.set(q.x, W.ground(q.x, q.z), q.z); }
    if (m.type !== 'race') { q.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 90, 16, 1, true), new THREE.MeshBasicMaterial({ color: m.type === 'bounty' ? '#ff3a1f' : '#ffd23f', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); q.o.add(q.beam); }
    HUD.event({ icon: D.icon, name: D.name, hint: m.type === 'bounty' ? (m.p.tg === this.me ? 'To Ty jesteś ścigany! Przetrwaj.' : 'Cel: ' + (this.racers.get(m.p.tg)?.name || '')) : D.hint }); Sfx.play('bugle', 0.8);
  },
  restyleGates(q, n) { q.gates?.forEach((g, i) => { g.visible = i >= n; g.b.material.color.set(i === n ? '#7dff6a' : '#ffd23f'); g.b.material.opacity = i === n ? 0.34 : 0.1; }); },
  questFx(q) {
    const t = this.t; if (q.type === 'treasure') { q.beam.position.set(q.x, q.m.position.y + 45, q.z); return; } if (q.type === 'crown') { const r = q.by && this.racers.get(q.by); if (r) { q.x = r.x; q.z = r.z; q.m.position.set(r.x, r.y + 4.7, r.z); } else q.m.position.set(q.x, this.world.ground(q.x, q.z) + 1.7 + Math.sin(t * 3) * 0.25, q.z); q.m.rotation.y = t * 2; q.beam.position.set(q.x, q.m.position.y + 45, q.z); return; }
    if (q.type === 'bounty') { const r = this.racers.get(q.tg); if (r) { q.x = r.x; q.z = r.z; q.beam.position.set(r.x, r.y + 48, r.z); q.beam.visible = r.id !== this.me; } }
  },
  clearQuest() { if (this.quest) { disposeTree(this.quest.o); this.quest = null; } },
  endQuest() { this.nextQuest = this.t + rand(12, 20); Net.broadcast({ t: 'quest', off: 1 }); this.clearQuest(); },
  onHit(v, by) { const q = this.quest; if (Net.isHost && q?.type === 'crown' && q.by === v.id && by && by !== v) this.act({ k: 'crown', r: by.id }); },
  onKill(v, by) { if (!Net.isHost) return; const q = this.quest, B = q?.type === 'bounty' && q.tg === v.id; if (by) this.gain(by, B ? PTS.bounty : PTS.kill, B ? 'Nagroda za głowę' : 'Zdjęty z siodła'); if (B) this.endQuest(); if (q?.type === 'crown' && q.by === v.id && !by) this.act({ k: 'crown', r: v.id, drop: 1 }); },

  applyAct4(a, r) {
    switch (a.k) {
      case 'pts': if (!isNum(a.n) || this.state !== 'race') break; r.pts += clamp(Math.round(a.n), 0, 400); if (r.id === this.me) { HUD.log(`${String(a.w || '').slice(0, 40)} +${Math.round(a.n)}`, a.n >= 20); if (a.n >= 20) FloatText.add('+' + Math.round(a.n), '#7dff6a', r.x, r.y + 3.8, r.z, 1.5); } break;
      case 'qdone': {
        const q = this.quest; if (!q || q.id !== a.q) break; if (q.type !== 'crown') HUD.toast(r.name + (q.type === 'race' ? ' kończy gonitwę' : ' otwiera skarb')); if (!Net.isHost) break;
        if (q.type === 'race') { this.gain(r, q.D.prize[q.n] || 10, `Gonitwa: ${++q.n}. miejsce`); if (q.n >= Math.min(this.racers.size, 6)) this.endQuest(); else if (q.n === 1) q.end = Math.min(q.end, this.t + 25); }
        else if (q.type === 'treasure') { this.gain(r, PTS.treasure, 'Skarb'); this.act({ k: 'gold', r: r.id, n: 25 }); this.endQuest(); } else if (!q.by) this.act({ k: 'crown', r: r.id }); break;
      }
      case 'crown': { const q = this.quest; if (q?.type !== 'crown') break; if (a.drop) { q.by = null; q.free = this.t + 1; } else { q.by = r.id; HUD.toast(r.name + ' ma złotą podkowę'); if (r.id === this.me) this.prompt('MASZ PODKOWĘ, UCIEKAJ!'); Sfx.at('perfect', r.x, r.z); } break; }
      case 'gold': if (r.owned && isNum(a.n)) { r.coins += clamp(a.n | 0, 0, 60); if (r.id === this.me) Sfx.play('win'); } break;
      case 'curse': { const v = this.racers.get(a.tg); if (!v) break; HUD.toast(`${r.name} rzuca klątwę: ${v.name}`); Sfx.at('ghost', v.x, v.z); if (v.owned) { this.threat(v, 1); this.later(1, () => { if (this.iframe(v)) this.onPerfect(v); else if (!this.safe(v)) { v.slow = 7; if (v.id === this.me) this.prompt('KLĄTWA! Koń ledwo idzie'); } }); } break; }
      case 'nhit': { const n = this.npcs.find(q => q.key === a.n); if (!n || n.dead || !isNum(a.d)) break; n.hp -= clamp(a.d, 0, 200); this.world.parts.burst(n.x, n.y + 1.6, n.z, 7, 6, 0.5, 0.2, ['#a31612', '#6b0b0a']); Sfx.at('hit', n.x, n.z); if (r.id === this.me) { FloatText.add(String(a.d), '#ffd95e', n.x, n.y + 3, n.z); HUD.marker(); } if (n.hp <= 0) { n.dead = true; n.die?.(); if (Net.isHost) { this.gain(r, n.pts || PTS.npc, n.name || 'Bandyta'); this.act({ k: 'gold', r: r.id, n: 5 }); } } break; }
    }
  },
});
