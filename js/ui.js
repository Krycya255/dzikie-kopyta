// Menu, stajnia, automat, lobby i HUD wyścigu.
'use strict';

const $ = s => document.querySelector(s);
/** Tworzy element; tekst zawsze przez textContent (nazwy graczy przychodzą z sieci). */
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) { if (k === 'style') e.style.cssText = props[k]; else e[k] = props[k]; } e.append(...kids); return e; }

const HUD = {
  acc: 0, shopOpen: false, shopI: 0,
  start() {
    $('#hud').hidden = false; $('#hud').className = ''; for (const s of ['#hToasts', '#hChips', '#hLog', '#hMarks']) $(s).replaceChildren(); for (const s of ['#hPrompt', '#hEvent', '#hPerfect', '#hDied', '#hMark']) $(s).className = ''; $('#hCount').textContent = ''; $('#hShop').hidden = $('#hQuest').hidden = true; this.acc = 1; this.marks = {}; this.shopOpen = false; this.sk = this.bk = ''; this.hpLag = 1;
    const me = G.my(), C = CLASSES[me?.cls || 'kowboj']; $('#hName').textContent = `${C.icon} ${C.name}`; $('#hAbility i').textContent = C.icon; $('#hItem small').textContent = Keys.short('item'); $('#hAbility small').textContent = Keys.short('ability'); $('#hHus small').textContent = Keys.short('hus');
    $('#hClass').replaceChildren(el('b', { textContent: `${C.icon} ${C.name}` }), el('p', { textContent: `${Keys.short('ability')}: ${C.ab}. ${C.abText}` }), el('p', { textContent: `Wygrywa pierwszy z wynikiem ${G.set.target} punktów. Woź przesyłki między tablicami, a monety wydawaj w sklepach.` }));
    const c = this.base = document.createElement('canvas'), k = G.world.mini.width / Land.S * 900, o = (G.world.mini.width - k) / 2; c.width = c.height = 220; const x = c.getContext('2d'); x.beginPath(); x.arc(110, 110, 108, 0, TAU); x.clip(); x.drawImage(G.world.mini, o, o, k, k, 0, 0, 220, 220); x.lineWidth = 5; x.strokeStyle = '#2b1712'; x.beginPath(); x.arc(110, 110, 107, 0, TAU); x.stroke(); x.font = '17px "Segoe UI Emoji", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const l of LOCS) x.fillText(l.icon, ...this.mp(l.x, l.z));
  },
  // mapa jest odbita, żeby skręt w prawo był na niej skrętem w prawo
  mp(x, z) { return [110 - x * 220 / 900, 110 - z * 220 / 900]; },
  stop() { $('#hud').hidden = true; },
  pop(e, t) { e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'pop'; },
  count(c) { const e = $('#hCount'); e.style.fontSize = String(c).length > 2 ? 'clamp(44px, 9vw, 120px)' : ''; e.style.whiteSpace = 'nowrap'; this.pop(e, c); }, prompt(t) { this.pop($('#hPrompt'), t); },
  event(D) { const e = $('#hEvent'); e.querySelector('i').textContent = D.icon; e.querySelector('b').textContent = D.name; e.querySelector('span').textContent = D.hint; e.className = 'on'; clearTimeout(this.et); this.et = setTimeout(() => { e.className = ''; }, 5000); },
  toast(t) { const d = el('div', { textContent: t }), b = $('#hToasts'); b.append(d); while (b.children.length > 5) b.firstChild.remove(); setTimeout(() => d.remove(), 5000); },
  log(t, big) { const d = el('div', { textContent: t, className: big ? 'big' : '' }), b = $('#hLog'); b.prepend(d); while (b.children.length > 5) b.lastChild.remove(); setTimeout(() => d.remove(), 3500); },
  marker() { const e = $('#hMark'); e.className = ''; void e.offsetWidth; e.className = 'on'; },
  died() { this.pop($('#hDied'), 'NIE ŻYJESZ'); },
  hus(k, t) { const e = $('#hHus'); e.className = ''; void e.offsetWidth; e.className = k; $('#hHus b').textContent = t; clearTimeout(this.ht); this.ht = setTimeout(() => { e.className = ''; $('#hHus b').textContent = ''; }, 500); },
  shopMove() { const S = G.my()?.shop; if (S) { this.shopI = (this.shopI + 1) % SHOPS[S.id].goods.length; Sfx.play('click'); this.sk = ''; } },
  width(s, k) { $(s).style.transform = `scaleX(${clamp(k, 0, 1).toFixed(3)})`; },
  set(s, t) { const e = $(s); if (e.textContent !== String(t)) e.textContent = t; },
  /** Znacznik celu na ekranie: gdy cel jest poza kadrem, trzyma się krawędzi. */
  mark(id, icon, text, x, y, z) {
    let m = this.marks[id]; if (!m) { m = this.marks[id] = el('div', {}, el('i'), el('span')); $('#hMarks').append(m); } const me = G.my(), v = _v3.set(x, y, z).project(camera); let a = v.x, b = v.y; if (v.z > 1) { a = -a; b = -1; } const q = Math.max(Math.abs(a) / 0.86, Math.abs(b) / 0.62, 1); if (q > 1) { a /= q; b /= q; } m.style.transform = `translate(${((a + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - b) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -50%)`; m.hidden = false; m.seen = this.fr; const t = `${text} ${Math.round(Math.hypot(x - me.x, z - me.z))} m`; if (m.firstChild.textContent !== icon) m.firstChild.textContent = icon; if (m.lastChild.textContent !== t) m.lastChild.textContent = t;
  },
  frame() {
    this.fr = (this.fr || 0) + 1; const me = G.my(); if (!me) return; const Q = G.quest, hell = Hell.is(me.x);
    if (!hell && !me.duel) { const l = me.job && locById(me.job.to); if (l) this.mark('job', me.job.x > 1 ? '🗺️' : '📦', l.name, l.x, l.y + 6, l.z); if (Q) { if (Q.type === 'race') { const g = Q.p.g[me.gate || 0]; if (g && me.qid === Q.id) this.mark('q', '🏁', `${me.gate + 1}/${Q.p.g.length}`, g[0], Land.y(g[0], g[1]) + 5, g[1]); } else if (!(Q.by === this.me) && Q.x !== undefined && Q.by !== me.id && Q.tg !== me.id) this.mark('q', Q.D.icon, Q.D.name, Q.x, Land.y(Q.x, Q.z) + 5, Q.z); } } for (const k in this.marks) if (this.marks[k].seen !== this.fr) this.marks[k].hidden = true;
    const b = Sfx.beat(), left = 1 - b.phase; $('#hHus em').style.transform = `scale(${(1 + left * 1.5).toFixed(3)})`; $('#hHus em').style.opacity = (0.25 + b.phase * 0.75).toFixed(2); $('#hHus').style.setProperty('--k', me.hus.toFixed(2));
  },
  update(dt) {
    this.frame(); this.acc += dt; if (this.acc < 0.08) return; this.acc = 0; const me = G.my(); if (!me) return; const o = G.order(), T = G.set.target;
    this.set('#hPlace b', o.indexOf(me) + 1); this.set('#hPlace span', '/' + o.length); this.set('#hPts b', me.pts); this.set('#hPts span', ' / ' + T); this.width('#hPts i', me.pts / T); this.set('#hTime', G.set.limit ? 'Koniec za ' + fmtTime(Math.max(0, G.set.limit * 60 - G.t)) : fmtTime(Math.max(0, G.t))); this.set('#hCoins b', me.coins);
    $('#hClass').hidden = G.t > 2; this.width('.hp i', me.hp / me.maxHp); this.hpLag = Math.max(me.hp / me.maxHp, lerp(this.hpLag, me.hp / me.maxHp, 0.12)); this.width('.hp em', this.hpLag); this.width('.hp u', me.shield / me.maxHp); this.width('.st i', me.stam / 100);
    const w = G.weapon(me), W = WEAPONS[w], am = me.ammo[w] ?? W.mag; this.set('#hWeapon span', W.icon); this.set('#hWeapon b', W.name); this.set('#hWeapon small', W.mag ? (me.reload[w] > 0 ? 'Przeładowanie…' : '●'.repeat(Math.max(0, am)) + '○'.repeat(W.mag - Math.max(0, am))) : 'Zużywa wytrzymałość'); this.set('#hAbility span', me.cd > 0 ? Math.ceil(me.cd) : ''); $('#hAbility').className = me.cd > 0 ? '' : 'ready';
    this.set('#hItem span', me.roll > 0 ? pick(Object.values(ITEMS)).icon : me.item ? ITEMS[me.item].icon : ''); $('#hItem').style.opacity = me.item || me.roll > 0 ? 1 : 0.45; this.set('#hChips', G.events.map(e => e.D.icon).join(' ')); this.set('#hBuffs', Object.keys(me.buffs).map(k => `${BUFFS[k].icon} ${Math.ceil(me.buffs[k])}`).join('   ')); this.set('#hHus span', me.husN ? '×' + me.husN : '');
    const key = o.map(r => r.id + r.pts).join(); if (key !== this.bk) { this.bk = key; $('#hBoard').replaceChildren(...o.map((r, i) => el('li', { className: r === me ? 'me' : '' }, el('span', { textContent: `${i + 1}. ${CLASSES[r.cls].icon} ${r.name}` }), el('b', { textContent: r.pts })))); }
    const Q = G.quest, q = $('#hQuest'); q.hidden = !Q; if (Q) { this.set('#hQuest b', `${Q.D.icon} ${Q.D.name}`); const h = Q.type === 'treasure' && me.hold > 0 ? `Otwieranie ${Math.round(Math.min(1, me.hold / 4) * 100)}%` : Q.type === 'crown' ? (Q.by === me.id ? 'Masz ją! Uciekaj' : Q.by ? 'Ma ją ' + (G.racers.get(Q.by)?.name || '') : 'Czeka na chętnych') : Q.type === 'bounty' ? (Q.tg === me.id ? 'Ścigają Ciebie' : 'Cel: ' + (G.racers.get(Q.tg)?.name || '')) : Q.type === 'race' && me.gate >= Q.p.g.length ? 'Ukończone' : Q.D.hint; this.set('#hQuest p', h); this.set('#hQuest small', fmtTime(Math.max(0, Q.end - G.t))); }
    this.drawShop(me);
    const c = $('#hMap').getContext('2d'); c.clearRect(0, 0, 220, 220); c.drawImage(this.base, 0, 0); if (me.job) { const l = locById(me.job.to), [x, z] = this.mp(l.x, l.z); c.lineWidth = 3.5; c.strokeStyle = '#7dff6a'; c.beginPath(); c.arc(x, z, 13, 0, TAU); c.stroke(); } if (Q) { const p = Q.type === 'race' ? Q.p.g[me.gate || 0] : Q.x !== undefined ? [Q.x, Q.z] : null; if (p) { const [x, z] = this.mp(...p); c.lineWidth = 3.5; c.strokeStyle = '#ffd23f'; c.beginPath(); c.arc(x, z, 9, 0, TAU); c.stroke(); } }
    for (const r of [...o].reverse()) { if (r === me || Hell.is(r.x)) continue; const [x, z] = this.mp(r.x, r.z); c.beginPath(); c.arc(x, z, 4.5, 0, TAU); c.fillStyle = r.bot ? '#c98d63' : r.look.rider; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2b1712'; c.stroke(); }
    const M = me.hell || me, [x, z] = this.mp(M.x, M.z); c.save(); c.translate(x, z); c.rotate(-me.h); c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fillStyle = '#ffc938'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#2b1712'; c.stroke(); c.restore();
  },
  drawShop(me) {
    const s = me.shop, on = this.shopOpen = !!s && me.speed < 9 && !me.duel && G.state === 'race', e = $('#hShop'); $('#hNear').hidden = !s || on; if (!on) { e.hidden = true; this.sk = ''; return; } const S = SHOPS[s.id]; if (this.shopI >= S.goods.length || this.lastShop !== s) { this.shopI = 0; this.lastShop = s; }
    const L = S.goods.map(g => [Math.round(g.cost(me)), g.ok(me)]), key = s.id + this.shopI + me.coins + JSON.stringify(L) + JSON.stringify(me.up); if (key === this.sk) return; this.sk = key; e.hidden = false;
    e.replaceChildren(el('h3', { textContent: `${S.icon} ${S.name}` }), ...S.goods.map((g, i) => el('button', { className: i === this.shopI ? 'on' : '', disabled: me.coins < L[i][0] || !L[i][1], onclick: () => { G.buy(me, i); } }, el('kbd', { textContent: i + 1 }), el('i', { textContent: g.icon }), el('div', {}, el('b', { textContent: g.name + (g.up && me.up[g.up] ? ` (${me.up[g.up]}/5)` : '') }), el('small', { textContent: g.text })), el('span', { textContent: L[i][0] }))), el('p', { textContent: `Kupujesz klawiszami 1-${S.goods.length}, myszą albo ${Keys.short('item')}. Przy ladzie nikt Cię nie zaatakuje.` }));
  },
};
const _v3 = new THREE.Vector3();
const CHESTS = {
  veteran: { icon: '📦', name: 'Skrzynia weterana', cost: 150, odds: { 1: 0.78, 2: 0.2, 4: 0.02 } },
  cursed: { icon: '⚰️', name: 'Przeklęta trumna', cost: 400, odds: { 1: 0.3, 2: 0.55, 4: 0.15 } },
};
const SPIN_COST = 100;
const ODDS = [
  { p: 0.005, sym: '💰', text: 'Jackpot: 1000 monet' }, { p: 0.015, sym: '⭐', rar: 4 }, { p: 0.05, sym: '🛸', rar: 3 }, { p: 0.11, sym: '🌵', rar: 2 }, { p: 0.22, sym: '🍺', rar: 1 },
  { p: 0.3, pair: true, text: '40-80 monet' }, { p: 0.3, none: true, text: 'Nic' },
];
const SYMS = ['💰', '⭐', '🛸', '🌵', '🍺', '🐴', '💀'], REFUND = [0, 40, 90, 200, 500];

const UI = {
  screen: 'main', stack: 'main', tab: 'colors', preview: null, spinning: false,
  go(id) {
    this.screen = id; for (const s of document.querySelectorAll('#panel > section')) s.hidden = s.id !== 's-' + id; $('#panel').scrollTop = 0; this.preview = null;
    Keys.wait = null; if (id === 'main' || id === 'lobby') { this.stack = id; this.drawClasses(); } if (id === 'main') this.drawMain(); if (id === 'keys') this.drawKeys($('#keyBox')); if (id === 'save') this.drawSave(); if (id === 'stable') this.drawStable(); if (id === 'lobby') this.drawLobby(); if (id === 'chests') this.drawChests(); if (id === 'slots') { $('#win').className = ''; $('#win').replaceChildren(el('span', { className: 'note', textContent: 'Trzy takie same symbole to nowy przedmiot.' })); } this.refresh();
  },
  msg(t) { $('#msg').textContent = t || ''; },
  refresh() { const lv = levelOf(Profile.xp); $('#level').textContent = 'Poziom ' + lv.level; $('#level').title = `Doświadczenie ${lv.xp} z ${lv.need}`; $('#coins').textContent = Profile.coins; $('#btnSound').textContent = Profile.sound ? 'Dźwięk: wł.' : 'Dźwięk: wył.'; $('#btnQuality').textContent = Profile.quality === 'low' ? 'Grafika: niska' : 'Grafika: wysoka'; $('#btnSpin').disabled = this.spinning || Profile.coins < SPIN_COST; Stage.refresh(); },

  // ----- stajnia -----
  drawStable() {
    const tabs = { colors: 'Kolory', shape: 'Sylwetka', ...CAT_NAMES };
    $('#tabs').replaceChildren(...Object.entries(tabs).map(([k, n]) => el('button', { textContent: n, className: k === this.tab ? 'on' : '', onclick: () => { this.tab = k; this.preview = null; Sfx.play('click'); this.drawStable(); Stage.refresh(); } })));
    const B = $('#tabBody'), L = Profile.look, set = (k, v) => { L[k] = v; Profile.save(); Lobby.lookChanged(); Stage.refresh(); }; B.replaceChildren();
    if (this.tab === 'colors') {
      const P = { coat: ['Sierść', ['#9a5a2c', '#5b3420', '#e8dcc6', '#2b2422', '#c98f4e']], mane: ['Grzywa i ogon', ['#2d1a10', '#e8dcc6', '#c23b26', '#ffc938', '#5fd0ff']], saddle: ['Siodło', ['#a8322a', '#2f6f8f', '#4d7a3a', '#d9a02b', '#22252b']], rider: ['Barwy jeźdźca', ['#2f6f8f', '#c23b26', '#4d7a3a', '#d9a02b', '#6b3f7d']] };
      for (const k in P) { const inp = el('input', { type: 'color', value: L[k], ariaLabel: P[k][0] + ', własny kolor', oninput: () => set(k, inp.value) }); B.append(el('div', { className: 'color' }, el('span', { textContent: P[k][0] }), ...P[k][1].map(c => el('button', { style: 'background:' + c, title: c, ariaLabel: `${P[k][0]} ${c}`, onclick: () => { inp.value = c; set(k, c); } })), inp)); }
      B.append(el('p', { className: 'note', textContent: 'Kolor sierści widać na skórach: gładka, skarpetki, łaciata i jabłkowita.' }));
    } else if (this.tab === 'shape') {
      for (const [k, n, a, b] of [['fat', 'Brzuszek', 0.7, 1.7], ['leg', 'Długość nóg', 0.6, 1.5], ['head', 'Wielkość głowy', 0.7, 1.9]]) { const i = el('input', { type: 'range', min: a, max: b, step: 0.05, value: L[k], oninput: () => set(k, +i.value) }); B.append(el('label', { className: 'slide' }, n, i)); }
      B.append(el('p', { className: 'note', textContent: 'Sylwetka zmienia tylko wygląd. Szybkość zależy od klasy i reliktów.' }));
    } else {
      const c = this.tab, cur = this.preview?.[c] || L[c];
      B.append(el('div', { className: 'items' }, ...CATALOG[c].map(it => { const own = Profile.has(c, it.id); return el('button', { className: (own ? '' : 'lock') + (cur === it.id ? ' on' : ''), style: `--r:${RARITY[it.rar].color}`, onclick: () => { if (c === 'horn') Sfx.play(it.id); if (own) { this.preview = null; set(c, it.id); } else { this.preview = { [c]: it.id }; Stage.refresh(); } this.drawStable(); } }, it.name, el('small', { textContent: own ? (L[c] === it.id ? 'Założone' : RARITY[it.rar].name) : `🔒 ${RARITY[it.rar].name}` })); })));
      if (this.preview?.[c]) B.append(el('p', { className: 'note', textContent: 'To tylko podgląd. Ten przedmiot możesz wylosować w kasynie.' }));
    }
  },
  randomLook() { const o = c => pick(CATALOG[c].filter(i => Profile.has(c, i.id))).id, r = randomLook(); Object.assign(Profile.look, r, { cls: Profile.look.cls, skin: o('skin'), hat: o('hat'), fx: o('fx'), horn: o('horn') }); Profile.save(); Lobby.lookChanged(); this.preview = null; this.drawStable(); Stage.refresh(); },

  // ----- automat -----
  roll() {
    if (Profile.dry >= 6) return ODDS[Math.random() < 0.7 ? 3 : Math.random() < 0.8 ? 2 : 1];
    let r = Math.random(); for (const o of ODDS) { r -= o.p; if (r < 0) return o; } return ODDS[6];
  },
  async spin() {
    if (this.spinning || Profile.coins < SPIN_COST) return; this.spinning = true; Profile.coins -= SPIN_COST; Profile.spins++;
    // wynik i nagroda zapisują się od razu, więc zamknięcie karty niczego nie zabiera
    const o = this.roll(); let syms, res = {};
    if (o.pair) { const a = pick(SYMS); let b; do b = pick(SYMS); while (b === a); syms = [a, a, b].sort(() => Math.random() - 0.5); res.coins = 40 + Math.floor(Math.random() * 5) * 10; }
    else if (o.none) { syms = SYMS.slice().sort(() => Math.random() - 0.5).slice(0, 3); }
    else { syms = [o.sym, o.sym, o.sym]; if (!o.rar) res.coins = 1000; else { const pool = Object.keys(CATALOG).flatMap(c => CATALOG[c].filter(i => i.rar === o.rar).map(i => ({ c, i }))); const w = pick(pool); res.item = w; if (Profile.has(w.c, w.i.id)) { res.dup = true; res.coins = REFUND[o.rar]; } else Profile.own[w.c].push(w.i.id); } }
    Profile.dry = o.rar ? 0 : Profile.dry + 1; const before = Profile.coins; Profile.coins += res.coins || 0; Profile.save(); this.refresh(); $('#coins').textContent = before;
    const W = $('#win'); W.className = ''; W.replaceChildren(); this.preview = null;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    await Promise.all([...document.querySelectorAll('.reel > div')].map((d, i) => new Promise(done => {
      const n = 16 + i * 7, dur = calm ? 50 : 1100 + i * 550; d.style.transition = 'none'; d.style.transform = 'none'; d.replaceChildren(...[d.lastChild?.textContent || '🐴', ...Array.from({ length: n }, () => pick(SYMS)), syms[i]].map(t => el('span', { textContent: t }))); void d.offsetWidth;
      d.style.transition = `transform ${dur}ms cubic-bezier(.15,.7,.25,1)`; d.style.transform = `translateY(${-110 * (n + 1)}px)`; const tk = setInterval(() => Sfx.play('reel', 0.4), 110); setTimeout(() => { clearInterval(tk); Sfx.play('thud', 0.5); done(); }, dur);
    })));
    this.spinning = false; $('#coins').textContent = Profile.coins;
    if (res.item) {
      const { c, i } = res.item; W.className = 'hit'; W.style.setProperty('--r', RARITY[i.rar].color); W.append(el('small', { textContent: `${RARITY[i.rar].name}, ${CAT_NAMES[c].toLowerCase()}`, style: 'color:' + RARITY[i.rar].color }), el('b', { textContent: i.name })); Sfx.play('win'); if (c === 'horn') setTimeout(() => Sfx.play(i.id), 700);
      if (res.dup) W.append(el('span', { textContent: `Masz już ten przedmiot, więc dostajesz ${res.coins} monet.` })); else { this.preview = { [c]: i.id }; W.append(el('button', { className: 'small', textContent: 'Załóż', onclick: e => { Profile.look[c] = i.id; Profile.save(); Lobby.lookChanged(); e.target.textContent = 'Założone'; e.target.disabled = true; Stage.refresh(); } })); Stage.party = 2.5; }
    } else if (res.coins) { W.className = 'hit'; W.style.setProperty('--r', '#ffc938'); W.append(el('b', { textContent: `+${res.coins} monet` })); Sfx.play(res.coins >= 1000 ? 'win' : 'coin'); }
    else { W.append(el('span', { textContent: Profile.dry >= 6 ? 'Pusto. Następne zakręcenie na pewno da przedmiot!' : 'Pudło. Koń patrzy na Ciebie z politowaniem.' })); Sfx.play('lose'); }
    if (Profile.coins < SPIN_COST) W.append(el('span', { className: 'note', textContent: 'Skończyły się monety. Zarobisz je w meczach, także solo.' }));
    this.refresh();
  },

  // ----- skrzynie z reliktami -----
  relText(id, n) { const R = RELICS[id], b = relicBonus(id, n); return R.abs ? '+' + b.toLocaleString('pl', { maximumFractionDigits: 1 }) : '+' + (b * 100).toLocaleString('pl', { maximumFractionDigits: 1 }) + '%'; },
  drawChests() {
    $('#chests').replaceChildren(...Object.entries(CHESTS).map(([k, c]) => el('button', { disabled: Profile.coins < c.cost, onclick: () => this.openChest(k) }, el('i', { textContent: c.icon }), el('b', { textContent: c.name }), el('span', { textContent: c.cost + ' monet' }), el('small', { textContent: Object.entries(c.odds).map(([r, p]) => `${RARITY[r].name} ${Math.round(p * 100)}%`).join(', ') }))));
    $('#relics').replaceChildren(...Object.entries(RELICS).map(([id, R]) => { const n = Profile.rel[id] || 0; return el('li', { className: n ? '' : 'none', style: '--r:' + RARITY[R.rar].color }, el('i', { textContent: R.icon }), el('div', {}, el('b', { textContent: R.name }), el('small', { textContent: n ? `${R.text}: ${this.relText(id, n)}` : R.text })), el('span', { textContent: n ? '×' + n : '' })); }));
    if (!$('#chestWin').childElementCount && Profile.coins < 150) $('#chestWin').replaceChildren(el('span', { className: 'note', textContent: 'Potrzebujesz 150 monet. Zarobisz je w meczach, także solo.' }));
  },
  openChest(k) {
    const C = CHESTS[k]; if (Profile.coins < C.cost) return; Profile.coins -= C.cost; let r = Math.random(), rar = +Object.keys(C.odds)[0]; for (const q in C.odds) { r -= C.odds[q]; if (r < 0) { rar = +q; break; } }
    const id = pick(Object.keys(RELICS).filter(q => RELICS[q].rar === rar)), R = RELICS[id], n = Profile.rel[id] = (Profile.rel[id] || 0) + 1; Profile.save(); Lobby.lookChanged(); Sfx.play('chest'); setTimeout(() => Sfx.play(rar === 4 ? 'victory' : 'win'), 350); if (rar === 4) Stage.party = 2.5;
    const W = $('#chestWin'); W.className = ''; void W.offsetWidth; W.className = 'hit'; W.style.setProperty('--r', RARITY[rar].color); W.replaceChildren(el('i', { textContent: R.icon }), el('b', { textContent: R.name }), el('span', { textContent: `${RARITY[rar].name}, ${R.text}: ${n > 1 ? this.relText(id, n - 1) + ' → ' : ''}${this.relText(id, n)}` })); this.drawChests(); this.refresh();
  },

  // ----- pojedynek -----
  duel(d) { const e = $('#hDuel'); clearTimeout(this.dt); $('#hud').className = 'cine'; e.hidden = false; e.className = ''; e.querySelector('.who').textContent = 'POJEDYNEK'; e.querySelector('strong').textContent = ''; e.querySelector('p').textContent = 'Uderz dopiero, gdy padnie sygnał. Kto pierwszy, ten wygrywa, a falstart to przegrana.'; },
  duelName(r) { const e = $('#hDuel'); e.className = 'name'; void e.offsetWidth; e.className = 'name in'; e.querySelector('.who').textContent = CLASSES[r.cls].name; e.querySelector('strong').textContent = r.name; e.querySelector('p').textContent = ''; },
  duelWait() { const e = $('#hDuel'); e.className = 'wait'; e.querySelector('.who').textContent = 'Czekaj na sygnał…'; e.querySelector('strong').textContent = ''; e.querySelector('p').textContent = `Potem: ${Keys.short('attack')} albo ${Keys.short('jump')}`; },
  duelSignal(d) { const e = $('#hDuel'); if (G.me in d.draw) return; e.className = 'fire'; e.querySelector('.who').textContent = ''; e.querySelector('strong').textContent = 'TERAZ!'; e.querySelector('p').textContent = ''; },
  duelPressed(ms) { const e = $('#hDuel'); e.className = 'wait'; e.querySelector('strong').textContent = ms >= FOUL ? 'FALSTART' : ms + ' ms'; },
  duelEnd(d) { const e = $('#hDuel'), a = d.a.id === G.me, mine = a ? d.res.A : d.res.B, his = a ? d.res.B : d.res.A, t = v => (v < 0 ? 'bez ruchu' : v >= FOUL ? 'falstart' : v + ' ms'), w = d.res.win; setTimeout(() => { if ($('#hDuel').hidden) return; e.className = !w ? 'wait' : w.id === G.me ? 'won' : 'lost'; e.querySelector('.who').textContent = ''; e.querySelector('strong').textContent = !w ? 'REMIS' : w.id === G.me ? 'WYGRANA' : 'PRZEGRANA'; e.querySelector('p').textContent = `Ty: ${t(mine)}, rywal: ${t(his)}`; }, 500); },
  duelClose() { $('#hDuel').hidden = true; $('#hud').className = ''; },
  testMenu() { if (!$('#overlay').hidden) { this.closeBox(); return; } const run = f => () => { this.closeBox(); f(); }; this.box(el('h2', { textContent: 'Wywołaj zdarzenie' }), el('div', { className: 'grid' }, ...Object.entries(EVENTS).map(([k, D]) => el('button', { textContent: `${D.icon} ${D.name}`, onclick: run(() => G.trigger(k)) })), ...Object.entries(QUESTS).map(([k, D]) => el('button', { textContent: `${D.icon} ${D.name}`, onclick: run(() => { G.endQuest(); G.planQuest(k); }) })), el('button', { textContent: '💰 +50 monet', onclick: run(() => { G.my().coins += 50; }) }), el('button', { textContent: '⏱️ Gotowa umiejętność', onclick: run(() => { G.my().cd = 0; }) }))); },

  // ----- wybór klasy, klawisze, zapis -----
  drawClasses() {
    for (const box of document.querySelectorAll('.classes')) { const cur = CLASSES[Profile.look.cls]; box.replaceChildren(el('div', {}, ...Object.entries(CLASSES).map(([k, c]) => el('button', { type: 'button', className: k === Profile.look.cls ? 'on' : '', ariaPressed: k === Profile.look.cls, onclick: () => { Sfx.play('click'); Profile.look.cls = k; Profile.save(); Lobby.lookChanged(); this.drawClasses(); Stage.refresh(); } }, el('i', { textContent: c.icon }), c.name))), el('p', { className: 'note' }, el('b', { textContent: `${cur.ab}. ` }), `${cur.abText} Broń: ${cur.weapons.map(w => WEAPONS[w].name.toLowerCase()).join(' i ')}. ${cur.pas}.`)); }
  },
  drawKeys(box, note = '') {
    const rows = Object.entries(ACTIONS).map(([a, [name]]) => el('tr', {}, el('td', { textContent: name }), ...[0, 1].map(i => { const c = Keys.of(a)[i], b = el('button', { type: 'button', className: 'small' + (c ? '' : ' none'), textContent: c ? Keys.label(c) : 'brak', onclick: () => { b.textContent = 'Naciśnij…'; b.classList.add('on'); Keys.capture(k => { if (k && FIXED_KEYS.includes(k)) return this.drawKeys(box, 'Tego klawisza nie można użyć, wybierz inny.'); const lost = k ? Keys.bind(a, i, k) : ''; this.drawKeys(box, lost ? `Klawisz przeniesiony. Bez niego została czynność: ${lost}.` : ''); }); } }); return el('td', {}, b); })));
    box.replaceChildren(el('p', { className: 'note', textContent: 'Kliknij pole i naciśnij klawisz, przycisk myszy albo zakręć kółkiem. Esc anuluje.' }), el('table', { className: 'keys' }, ...rows), el('p', { className: 'warn', textContent: note, role: 'status' }), el('button', { type: 'button', textContent: 'Przywróć domyślne', onclick: () => { Keys.reset(); this.drawKeys(box, 'Przywrócono domyślne klawisze.'); } })); if ($('#hItem small')) { $('#hItem small').textContent = Keys.short('item'); $('#hAbility small').textContent = Keys.short('ability'); $('#hHus small').textContent = Keys.short('hus'); }
  },
  drawSave() { const L = levelOf(Profile.xp); $('#saveInfo').textContent = `Poziom ${L.level}, monety: ${Profile.coins}, mecze: ${Profile.races}, wygrane: ${Profile.wins}.`; $('#saveCode').value = Profile.code(); $('#saveMsg').textContent = ''; },
  drawMain() { const m = Profile.match(), b = $('#continue'); b.hidden = !m; if (m) $('#btnContinue').textContent = `Kontynuuj mecz (${fmtTime(m.t)}, masz ${isNum(m.my) ? m.my : 0} pkt)`; },
  // ----- lobby -----
  drawLobby() {
    const on = !!Net.code, H = Net.isHost, S = Lobby.set, P = Lobby.players, R = Lobby.resume; $('#lobbyTitle').textContent = R ? 'Wznowienie meczu' : on ? 'Pokój' : 'Gra solo'; $('#invite').hidden = !on; $('#roomCode').textContent = Net.code;
    const bots = Math.min(R ? R.bots.length : S.bots, MAX_PLAYERS - P.length); $('#players').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => { const p = P[i]; if (p) { const l = cleanLook(p.id === Net.id ? Profile.look : p.look); return el('li', {}, el('i', { textContent: CLASSES[l.cls].icon }), cleanName(p.name), el('small', { textContent: p.id === Net.id ? 'Ty' : p.id === 'p0' ? 'gospodarz' : '' })); } return el('li', { className: 'free', textContent: i < P.length + bots ? 'Bot' : 'Wolne miejsce' }); }));
    $('#times').replaceChildren(...TIMES.map(m => el('button', { type: 'button', className: S.time === m.id ? 'on' : '', textContent: m.name, onclick: () => { Sfx.play('click'); Lobby.change({ time: m.id }); } })));
    $('#optTarget').value = S.target; $('#optLimit').value = S.limit; $('#optChaos').value = S.chaos; $('#optBots').value = S.bots; for (const [s, k] of [['#optTest', 'test'], ['#optPvp', 'pvp'], ['#optQuests', 'quests'], ['#optRelics', 'relics']]) $(s).checked = S[k]; $('#settings').disabled = !H; $('#settings').hidden = !!R; $('#btnStart').hidden = !H; $('#btnStart').textContent = R ? 'Wznów mecz' : 'Zaczynamy';
    const w = $('#waitHost'), old = H && !R && Profile.match(); w.hidden = H && !R && !old; w.textContent = R ? `Zapis z ${fmtTime(R.t)} gry. Znajomi, którzy wejdą z tego samego komputera i przeglądarki co wcześniej, odzyskają swoje punkty i monety.` : old ? 'Nowy mecz zastąpi zapisany. Do zapisanego wrócisz z menu głównego.' : Lobby.racing ? 'Mecz trwa, zaraz do niego wejdziesz.' : 'Gospodarz wybiera zasady i zaczyna mecz.';
  },
  // ----- okienka -----
  box(...kids) { $('#box').replaceChildren(...kids); $('#overlay').hidden = false; $('#box').querySelector('button')?.focus(); },
  closeBox() { $('#overlay').hidden = true; Keys.wait = null; if (G.pausedAt) { G.t0 += Net.now() - G.pausedAt; G.pausedAt = 0; } },
  results(order, rew) {
    const me = order.findIndex(o => o.id === G.me), t = el('table'); order.forEach((o, i) => t.append(el('tr', { className: o.id === G.me ? 'me' : '' }, el('td', { textContent: i + 1 + '.' }), el('td', { textContent: cleanName(o.name) }), el('td', { textContent: `☠ ${o.kills | 0}` }), el('td', { textContent: `${o.pts | 0} pkt` }))));
    const k = [el('h2', { textContent: me === 0 ? 'Wygrana!' : me > 0 ? `${me + 1}. miejsce` : 'Koniec meczu' }), t]; if (rew) { k.push(el('p', { textContent: `Zarobek: ${rew.base} za miejsce + ${rew.c} za punkty = ${rew.base + rew.c} monet` })); if (rew.lv) k.push(el('p', { className: 'warn', textContent: `Awans na poziom ${rew.lv.level}! Premia: ${rew.lv.bonus} monet` })); }
    if (Net.isHost) k.push(el('button', { className: 'big', textContent: Net.code ? 'Wróć do pokoju' : 'Dalej', onclick: () => Lobby.back() })); else k.push(el('p', { className: 'note', textContent: 'Czekamy, aż gospodarz wróci do pokoju.' }), el('button', { textContent: 'Wyjdź do menu', onclick: () => Lobby.leave() })); this.box(...k);
  },
  pause() {
    if (!$('#overlay').hidden) { if (G.state === 'race') this.closeBox(); return; } const solo = !Net.online, H = Net.isHost; if (solo && G.state === 'race') G.pausedAt = Net.now(); Keys.clear(); const box = el('div', { className: 'keybox' });
    this.box(el('h2', { textContent: 'Pauza' }), el('p', { className: 'note', textContent: solo ? 'Gra stoi i czeka.' : 'Mecz trwa dalej, inni gracze nie czekają.' }), el('button', { className: 'big', textContent: 'Wracam do gry', onclick: () => this.closeBox() }), el('button', { textContent: Profile.sound ? 'Wyłącz dźwięk' : 'Włącz dźwięk', onclick: e => { toggleSound(); e.target.textContent = Profile.sound ? 'Wyłącz dźwięk' : 'Włącz dźwięk'; } }), el('button', { textContent: 'Zmień klawisze', onclick: () => { if (box.childElementCount) box.replaceChildren(); else this.drawKeys(box); } }), box, el('button', { textContent: H ? (Net.code ? 'Zapisz i przerwij mecz dla wszystkich' : 'Zapisz i wyjdź') : 'Wyjdź do menu', onclick: () => (H && Net.code ? Lobby.back() : Lobby.leave()) }), el('p', { className: 'note', textContent: H ? 'Wrócisz do tego miejsca przyciskiem „Kontynuuj mecz” w menu.' : 'Dopóki mecz trwa, możesz wejść ponownie tym samym kodem i odzyskać wynik.' }));
  },
  init() {
    for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { Sfx.play('click'); this.go(b.dataset.go); }; for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { Sfx.play('click'); this.go(this.stack); };
    $('#name').value = Profile.name; $('#name').onchange = () => { Profile.name = cleanName($('#name').value); $('#name').value = Profile.name; Profile.save(); };
    $('#btnSpin').onclick = () => this.spin(); $('#btnRandom').onclick = () => this.randomLook(); $('#btnSound').onclick = toggleSound; $('#btnQuality').onclick = () => { Profile.quality = Profile.quality === 'low' ? 'high' : 'low'; Profile.save(); applyQuality(); this.refresh(); };
    $('#saveCode').onfocus = e => e.target.select(); $('#btnCopySave').onclick = async () => { try { await navigator.clipboard.writeText(Profile.code()); $('#saveMsg').textContent = 'Skopiowano kod.'; } catch { $('#saveCode').focus(); $('#saveMsg').textContent = 'Kod jest zaznaczony, skopiuj go przez Ctrl+C.'; } }; $('#btnLoadSave').onclick = () => { if (!$('#loadCode').value.trim()) return; if (Profile.fromCode($('#loadCode').value)) { $('#loadCode').value = ''; $('#name').value = Profile.name; Keys.rebuild(); Lobby.lookChanged(); applyQuality(); this.drawSave(); this.refresh(); $('#saveMsg').textContent = 'Wczytano zapis.'; } else $('#saveMsg').textContent = 'Ten kod jest niepełny albo uszkodzony. Obecny zapis został bez zmian.'; };
    $('#shopList').append(...Object.values(SHOPS).map(s => el('li', {}, el('b', { textContent: `${s.icon} ${s.name}` }), ': ' + s.goods.map(g => g.name.toLowerCase()).join(', '))));
    $('#itemList').append(...Object.values(ITEMS).map(i => el('li', { textContent: `${i.icon} ${i.name}` }))); $('#eventList').append(...Object.values(EVENTS).map(e => el('li', { textContent: `${e.icon} ${e.name}: ${e.hint.toLowerCase()}` })));
    $('#classList').append(...Object.values(CLASSES).map(c => el('li', {}, el('b', { textContent: `${c.icon} ${c.name}` }), `: ${c.abText} ${c.pas}.`)));
    $('#odds').append(...ODDS.map(o => el('tr', {}, el('td', { textContent: o.sym ? o.sym.repeat(3) : o.pair ? 'Para' : 'Różne' }), el('td', { textContent: o.text || 'Przedmiot: ' + RARITY[o.rar].name.toLowerCase() }), el('td', { textContent: (o.p * 100).toLocaleString('pl') + '%' }))));
    document.querySelectorAll('.reel > div').forEach((d, i) => d.append(el('span', { textContent: ['🐴', '⭐', '🍺'][i] })));
  },
};
function toggleSound() { Profile.sound = !Profile.sound; Profile.save(); Sfx.mute(Profile.sound); UI.refresh(); }
