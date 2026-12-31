// Menu, stajnia, automat, lobby i HUD wyścigu.
'use strict';

const $ = s => document.querySelector(s);
/** Tworzy element; tekst zawsze przez textContent (nazwy graczy przychodzą z sieci). */
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) { if (k === 'style') e.style.cssText = props[k]; else e[k] = props[k]; } e.append(...kids); return e; }

const HUD = {
  acc: 0,
  start() {
    $('#hud').hidden = false; $('#hToasts').replaceChildren(); $('#hChips').replaceChildren(); $('#hCount').textContent = ''; $('#hPrompt').className = ''; $('#hEvent').className = ''; $('#hWrong').style.visibility = 'hidden'; this.acc = 1; for (const s of ['#hPerfect', '#hDied', '#hMark']) $(s).className = ''; $('#hLog').replaceChildren(); $('#hBoss').hidden = true;
    const me = G.my(), C = me && CLASSES[me.cls]; $('#hClass').hidden = !C; if (C) { $('#hClass').replaceChildren(el('small', { textContent: 'Twoja klasa' }), el('b', { textContent: `${C.icon} ${C.name}` }), el('p', { textContent: `R: ${C.ab}. ${C.abText}` }), el('p', { className: 'note', textContent: C.pas })); $('#hName').textContent = C.name; $('#hAbility i').textContent = C.icon; }
    $('#hWeapon').hidden = !G.pvp && !G.bosses;
    const T = G.world.track, x0 = Math.min(...T.x), x1 = Math.max(...T.x), z0 = Math.min(...T.z), z1 = Math.max(...T.z), s = 170 / Math.max(x1 - x0, z1 - z0);
    // mapa jest odbita w poziomie, żeby skręt w prawo był skrętem w prawo
    this.mp = (x, z) => [100 - (x - (x0 + x1) / 2) * s, 100 - (z - (z0 + z1) / 2) * s];
    const b = this.base = document.createElement('canvas'); b.width = b.height = 200; const c = b.getContext('2d'); c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < T.n; i += 3) c.lineTo(...this.mp(T.x[i], T.z[i])); c.closePath(); c.lineWidth = 13; c.strokeStyle = '#2b1712'; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#fbe9c9'; c.stroke(); const [fx, fz] = this.mp(T.x[0], T.z[0]); c.fillStyle = '#c23b26'; c.fillRect(fx - 3, fz - 8, 6, 16);
  },
  stop() { $('#hud').hidden = true; },
  pop(e, t) { e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'pop'; },
  count(c) { this.pop($('#hCount'), c); }, prompt(t) { this.pop($('#hPrompt'), t); },
  event(D) { const e = $('#hEvent'); e.querySelector('i').textContent = D.icon; e.querySelector('b').textContent = D.name; e.querySelector('span').textContent = D.hint; e.className = 'on'; clearTimeout(this.et); this.et = setTimeout(() => { e.className = ''; }, 4500); },
  toast(t) { const d = el('div', { textContent: t }), b = $('#hToasts'); b.append(d); while (b.children.length > 5) b.firstChild.remove(); setTimeout(() => d.remove(), 5000); },
  style(label, v, combo) { const d = el('div', { textContent: `${label} +${v}${combo > 1 ? ' ×' + combo : ''}` }), b = $('#hLog'); b.prepend(d); while (b.children.length > 4) b.lastChild.remove(); setTimeout(() => d.remove(), 2600); },
  marker() { const e = $('#hMark'); e.className = ''; void e.offsetWidth; e.className = 'on'; },
  died() { this.pop($('#hDied'), 'NIE ŻYJESZ'); $('#hDied').style.color = ''; },
  felled(n) { this.pop($('#hDied'), 'KOSZMAR POKONANY'); $('#hDied').style.color = '#e8c869'; this.toast(n + ' pada'); },
  boss(B) { $('#hBoss').hidden = false; $('#hBoss b').textContent = B.name; this.lag = 1; },
  width(s, k) { $(s).style.transform = `scaleX(${clamp(k, 0, 1).toFixed(3)})`; },
  set(s, t) { const e = $(s); if (e.textContent !== String(t)) e.textContent = t; },
  update(dt) {
    this.acc += dt; if (this.acc < 0.08) return; this.acc = 0; const me = G.my(); if (!me) return; const o = G.order(), n = o.length;
    this.set('#hPlace b', o.indexOf(me) + 1); this.set('#hPlace span', '/' + n); this.set('#hLap', `Okrążenie ${G.lapShown}/${G.laps}`); this.set('#hTime', fmtTime(Math.max(0, me.fin ?? G.t))); this.set('#hCoins b', me.coins);
    $('#hClass').hidden = G.t > 1.5; this.width('.hp i', me.hp / me.maxHp); this.width('.hp em', this.hpLag = me.hp > (this.hpLag ?? 0) * me.maxHp ? me.hp / me.maxHp : lerp(this.hpLag, me.hp / me.maxHp, 0.12)); this.width('.st i', me.stam / 100); this.width('.bar.hus i', me.hus);
    const w = WKEYS[me.wi], W = WEAPONS[w]; this.set('#hWeapon span', W.icon); this.set('#hWeapon b', W.name); this.set('#hWeapon small', W.mag ? (me.reload[w] > 0 ? 'Przeładowanie…' : '●'.repeat(Math.max(0, me.ammo[w])) + '○'.repeat(W.mag - Math.max(0, me.ammo[w]))) : 'Zużywa wytrzymałość'); this.set('#hAbility span', me.cd > 0 ? Math.ceil(me.cd) : ''); $('#hAbility').className = me.cd > 0 ? '' : 'ready';
    const B = G.boss; if (!B) $('#hBoss').hidden = true; else { this.width('#hBoss i', B.hp / B.max); this.width('#hBoss em', this.lag = lerp(this.lag, B.hp / B.max, 0.1)); } this.set('#hStyle > b', G.style ? G.rank() : '');
    this.set('#hItem span', me.roll > 0 ? pick(Object.values(ITEMS)).icon : me.item ? ITEMS[me.item].icon : ''); $('#hItem').style.opacity = me.item || me.roll > 0 ? 1 : 0.45;
    $('#hWrong').style.visibility = me.wrong > 0.8 ? 'visible' : 'hidden'; this.set('#hChips', G.events.map(e => e.D.icon).join(' '));
    const key = o.map(r => r.id).join(); if (key !== this.bk) { this.bk = key; $('#hBoard').replaceChildren(...o.map((r, i) => el('li', { textContent: `${i + 1}. ${r.name}`, className: r === me ? 'me' : '' }))); }
    const c = $('#hMap').getContext('2d'); c.clearRect(0, 0, 200, 200); c.drawImage(this.base, 0, 0); const T = G.world.track;
    for (const r of [...o].reverse()) { const p = r.track === T ? r : T.at(r.progress), [x, z] = this.mp(p.x, p.z), m = r === me; c.beginPath(); c.arc(x, z, m ? 8 : 5.5, 0, TAU); c.fillStyle = r.track === T ? (m ? '#ffc938' : r.bot ? '#8b5e45' : r.look.rider) : '#ff3a1f'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#2b1712'; c.stroke(); }
  },
};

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
    if (id === 'main' || id === 'lobby') this.stack = id; if (id === 'stable') this.drawStable(); if (id === 'lobby') this.drawLobby(); if (id === 'chests') this.drawChests(); if (id === 'slots') { $('#win').className = ''; $('#win').replaceChildren(el('span', { className: 'note', textContent: 'Trzy takie same symbole to nowy przedmiot.' })); } this.refresh();
  },
  msg(t) { $('#msg').textContent = t || ''; },
  refresh() { $('#coins').textContent = Profile.coins; $('#btnSound').textContent = Profile.sound ? 'Dźwięk: wł.' : 'Dźwięk: wył.'; $('#btnQuality').textContent = Profile.quality === 'low' ? 'Grafika: niska' : 'Grafika: wysoka'; $('#btnSpin').disabled = this.spinning || Profile.coins < SPIN_COST; Stage.refresh(); },

  // ----- stajnia -----
  drawStable() {
    const tabs = { colors: 'Kolory', shape: 'Sylwetka', ...CAT_NAMES };
    $('#tabs').replaceChildren(...Object.entries(tabs).map(([k, n]) => el('button', { textContent: n, className: k === this.tab ? 'on' : '', onclick: () => { this.tab = k; this.preview = null; Sfx.play('click'); this.drawStable(); Stage.refresh(); } })));
    const B = $('#tabBody'), L = Profile.look, set = (k, v) => { L[k] = v; Profile.save(); Lobby.lookChanged(); Stage.refresh(); }; B.replaceChildren();
    if (this.tab === 'colors') {
      const P = { coat: ['Sierść', ['#9a5a2c', '#5b3420', '#e8dcc6', '#2b2422', '#c98f4e']], mane: ['Grzywa i ogon', ['#2d1a10', '#e8dcc6', '#c23b26', '#ffc938', '#5fd0ff']], saddle: ['Siodło', ['#a8322a', '#2f6f8f', '#4d7a3a', '#d9a02b', '#22252b']], rider: ['Koszula jeźdźca', ['#2f6f8f', '#c23b26', '#4d7a3a', '#d9a02b', '#6b3f7d']] };
      for (const k in P) { const inp = el('input', { type: 'color', value: L[k], ariaLabel: P[k][0] + ', własny kolor', oninput: () => set(k, inp.value) }); B.append(el('div', { className: 'color' }, el('span', { textContent: P[k][0] }), ...P[k][1].map(c => el('button', { style: 'background:' + c, title: c, ariaLabel: `${P[k][0]} ${c}`, onclick: () => { inp.value = c; set(k, c); } })), inp)); }
      B.append(el('p', { className: 'note', textContent: 'Kolor sierści widać na skórach: gładka, skarpetki, łaciata i jabłkowita.' }));
    } else if (this.tab === 'shape') {
      for (const [k, n, a, b] of [['fat', 'Brzuszek', 0.7, 1.7], ['leg', 'Długość nóg', 0.6, 1.5], ['head', 'Wielkość głowy', 0.7, 1.9]]) { const i = el('input', { type: 'range', min: a, max: b, step: 0.05, value: L[k], oninput: () => set(k, +i.value) }); B.append(el('label', { className: 'slide' }, n, i)); }
      B.append(el('p', { className: 'note', textContent: 'Sylwetka zmienia tylko wygląd. Każdy koń biega tak samo szybko.' }));
    } else {
      const c = this.tab, cur = this.preview?.[c] || L[c];
      B.append(el('div', { className: 'items' }, ...CATALOG[c].map(it => { const own = Profile.has(c, it.id); return el('button', { className: (own ? '' : 'lock') + (cur === it.id ? ' on' : ''), style: `--r:${RARITY[it.rar].color}`, onclick: () => { if (c === 'horn') Sfx.play(it.id); if (own) { this.preview = null; set(c, it.id); } else { this.preview = { [c]: it.id }; Stage.refresh(); } this.drawStable(); } }, it.name, el('small', { textContent: own ? (L[c] === it.id ? 'Założone' : RARITY[it.rar].name) : `🔒 ${RARITY[it.rar].name}` })); })));
      if (this.preview?.[c]) B.append(el('p', { className: 'note', textContent: 'To tylko podgląd. Ten przedmiot możesz wylosować w kasynie.' }));
    }
  },
  randomLook() { const o = c => pick(CATALOG[c].filter(i => Profile.has(c, i.id))).id, r = randomLook(); Object.assign(Profile.look, r, { body: o('body'), skin: o('skin'), hat: o('hat'), fx: o('fx'), horn: o('horn') }); Profile.save(); Lobby.lookChanged(); this.preview = null; this.drawStable(); Stage.refresh(); },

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
    else { syms = [o.sym, o.sym, o.sym]; if (!o.rar) res.coins = 1000; else { const pool = Object.keys(CATALOG).filter(c => c !== 'body').flatMap(c => CATALOG[c].filter(i => i.rar === o.rar).map(i => ({ c, i }))); const w = pick(pool); res.item = w; if (Profile.has(w.c, w.i.id)) { res.dup = true; res.coins = REFUND[o.rar]; } else Profile.own[w.c].push(w.i.id); } }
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
    if (Profile.coins < SPIN_COST) W.append(el('span', { className: 'note', textContent: 'Skończyły się monety. Zarobisz je w wyścigach, także solo.' }));
    this.refresh();
  },

  // ----- skrzynie z reliktami -----
  relText(id, n) { const R = RELICS[id], b = relicBonus(id, n); return R.abs ? '+' + b.toLocaleString('pl', { maximumFractionDigits: 1 }) : '+' + (b * 100).toLocaleString('pl', { maximumFractionDigits: 1 }) + '%'; },
  drawChests() {
    $('#chests').replaceChildren(...Object.entries(CHESTS).map(([k, c]) => el('button', { disabled: Profile.coins < c.cost, onclick: () => this.openChest(k) }, el('i', { textContent: c.icon }), el('b', { textContent: c.name }), el('span', { textContent: c.cost + ' monet' }), el('small', { textContent: Object.entries(c.odds).map(([r, p]) => `${RARITY[r].name} ${Math.round(p * 100)}%`).join(', ') }))));
    $('#relics').replaceChildren(...Object.entries(RELICS).map(([id, R]) => { const n = Profile.rel[id] || 0; return el('li', { className: n ? '' : 'none', style: '--r:' + RARITY[R.rar].color }, el('i', { textContent: R.icon }), el('div', {}, el('b', { textContent: R.name }), el('small', { textContent: n ? `${R.text}: ${this.relText(id, n)}` : R.text })), el('span', { textContent: n ? '×' + n : '' })); }));
    if (!$('#chestWin').childElementCount && Profile.coins < 150) $('#chestWin').replaceChildren(el('span', { className: 'note', textContent: 'Potrzebujesz 150 monet. Zarobisz je w wyścigach, także solo.' }));
  },
  openChest(k) {
    const C = CHESTS[k]; if (Profile.coins < C.cost) return; Profile.coins -= C.cost; let r = Math.random(), rar = +Object.keys(C.odds)[0]; for (const q in C.odds) { r -= C.odds[q]; if (r < 0) { rar = +q; break; } }
    const id = pick(Object.keys(RELICS).filter(q => RELICS[q].rar === rar)), R = RELICS[id], n = Profile.rel[id] = (Profile.rel[id] || 0) + 1; Profile.save(); Lobby.lookChanged(); Sfx.play('chest'); setTimeout(() => Sfx.play(rar === 4 ? 'victory' : 'win'), 350); if (rar === 4) Stage.party = 2.5;
    const W = $('#chestWin'); W.className = ''; void W.offsetWidth; W.className = 'hit'; W.style.setProperty('--r', RARITY[rar].color); W.replaceChildren(el('i', { textContent: R.icon }), el('b', { textContent: R.name }), el('span', { textContent: `${RARITY[rar].name}, ${R.text}: ${n > 1 ? this.relText(id, n - 1) + ' → ' : ''}${this.relText(id, n)}` })); this.drawChests(); this.refresh();
  },

  // ----- pojedynek -----
  duel(d) { const o = d.a.id === G.me ? d.b : d.a, e = $('#hDuel'); e.hidden = false; e.className = ''; e.querySelector('.who').textContent = `Ty kontra ${o.name}`; e.querySelector('strong').textContent = 'CZEKAJ'; e.querySelector('p').textContent = 'Strzelaj (lewy przycisk, X lub spacja) dopiero po sygnale. Falstart przegrywa.'; clearTimeout(this.dt); },
  duelSignal(d) { const e = $('#hDuel'); if (G.me in d.draw) return; e.className = 'fire'; e.querySelector('strong').textContent = 'STRZELAJ!'; },
  duelEnd(d, win, A, B) { const e = $('#hDuel'), me = G.me, mine = me === d.a.id ? A : B, his = me === d.a.id ? B : A, t = v => (v === undefined ? 'bez strzału' : v > 9e4 ? 'falstart' : v + ' ms'); e.className = win?.id === me ? 'won' : 'lost'; e.querySelector('strong').textContent = !win ? 'REMIS' : win.id === me ? 'WYGRANA' : 'TRAFIENIE!'; e.querySelector('p').textContent = `Ty: ${t(mine)}, rywal: ${t(his)}`; this.dt = setTimeout(() => { e.hidden = true; }, 1700); },
  duelClose() { clearTimeout(this.dt); $('#hDuel').hidden = true; },
  testMenu() { if (!$('#overlay').hidden) { this.closeBox(); return; } this.box(el('h2', { textContent: 'Wywołaj zdarzenie' }), el('div', { className: 'grid' }, ...Object.entries(EVENTS).map(([k, D]) => el('button', { textContent: `${D.icon} ${D.name}`, onclick: () => { this.closeBox(); G.trigger(k); } })))); },

  // ----- lobby -----
  drawLobby() {
    const on = !!Net.code, H = Net.isHost, S = Lobby.set, P = Lobby.players; $('#lobbyTitle').textContent = on ? 'Pokój' : 'Wyścig solo'; $('#invite').hidden = !on; $('#roomCode').textContent = Net.code;
    const bots = Math.min(S.bots, MAX_PLAYERS - P.length); $('#players').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => { const p = P[i]; if (p) return el('li', {}, el('i', { style: 'background:' + cleanLook(p.look).rider }), cleanName(p.name), el('small', { textContent: p.id === Net.id ? 'Ty' : p.id === 'p0' ? 'gospodarz' : '' })); return el('li', { className: 'free', textContent: i < P.length + bots ? 'Bot' : 'Wolne miejsce' }); }));
    $('#maps').replaceChildren(...[...MAPS, { id: 'random', name: 'Losowa', desc: 'Niech los zdecyduje' }].map(m => el('button', { type: 'button', className: S.map === m.id ? 'on' : '', onclick: () => { Sfx.play('click'); Lobby.change({ map: m.id }); } }, m.name, el('small', { textContent: m.desc }))));
    $('#optLaps').value = S.laps; $('#optChaos').value = S.chaos; $('#optBots').value = S.bots; $('#optTest').checked = S.test; $('#optPvp').checked = S.pvp; $('#optBosses').checked = S.bosses; $('#optRelics').checked = S.relics; $('#settings').disabled = !H; $('#btnStart').hidden = !H; $('#waitHost').hidden = H; $('#waitHost').textContent = Lobby.racing ? 'Wyścig trwa. Wystartujesz w następnym.' : 'Gospodarz wybiera mapę i startuje wyścig.';
  },

  // ----- okienka -----
  box(...kids) { $('#box').replaceChildren(...kids); $('#overlay').hidden = false; $('#box').querySelector('button')?.focus(); },
  closeBox() { $('#overlay').hidden = true; },
  results(order, rew) {
    const me = order.findIndex(o => o.id === G.me), t = el('table'); order.forEach((o, i) => t.append(el('tr', { className: o.id === G.me ? 'me' : '' }, el('td', { textContent: i + 1 + '.' }), el('td', { textContent: cleanName(o.name) }), el('td', { textContent: isNum(o.time) ? fmtTime(o.time) : 'bez mety' }))));
    const k = [el('h2', { textContent: me === 0 ? 'Wygrana!' : me > 0 ? `${me + 1}. miejsce` : 'Koniec wyścigu' }), t]; if (rew) k.push(el('p', { textContent: `Zarobek: ${rew.base} za miejsce + ${rew.c} za monety + ${rew.st} za styl (${rew.rank}) = ${rew.total}` }));
    if (Net.isHost) k.push(el('button', { className: 'big', textContent: Net.code ? 'Wróć do pokoju' : 'Dalej', onclick: () => Lobby.back() })); else k.push(el('p', { className: 'note', textContent: 'Czekamy, aż gospodarz wróci do pokoju.' }), el('button', { textContent: 'Wyjdź do menu', onclick: () => Lobby.leave() }));
    this.box(...k);
  },
  pause() {
    if (!$('#overlay').hidden) { if (G.state === 'race') this.closeBox(); return; }
    this.box(el('h2', { textContent: 'Pauza' }), el('p', { className: 'note', textContent: Net.code ? 'Wyścig trwa dalej, inni gracze nie czekają.' : 'Wyścig trwa dalej w tle.' }), el('button', { className: 'big', textContent: 'Wracam na tor', onclick: () => this.closeBox() }), el('button', { textContent: Profile.sound ? 'Wyłącz dźwięk' : 'Włącz dźwięk', onclick: e => { toggleSound(); e.target.textContent = Profile.sound ? 'Wyłącz dźwięk' : 'Włącz dźwięk'; } }), el('button', { textContent: Net.isHost ? (Net.code ? 'Przerwij wyścig dla wszystkich' : 'Zakończ wyścig') : 'Wyjdź do menu', onclick: () => (Net.isHost ? Lobby.back() : Lobby.leave()) }));
  },
  init() {
    for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { Sfx.play('click'); this.go(b.dataset.go); }; for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { Sfx.play('click'); this.go(this.stack); };
    $('#name').value = Profile.name; $('#name').onchange = () => { Profile.name = cleanName($('#name').value); $('#name').value = Profile.name; Profile.save(); };
    $('#btnSpin').onclick = () => this.spin(); $('#btnRandom').onclick = () => this.randomLook(); $('#btnSound').onclick = toggleSound; $('#btnQuality').onclick = () => { Profile.quality = Profile.quality === 'low' ? 'high' : 'low'; Profile.save(); applyQuality(); this.refresh(); };
    $('#itemList').append(...Object.values(ITEMS).map(i => el('li', { textContent: `${i.icon} ${i.name}` }))); $('#eventList').append(...Object.values(EVENTS).map(e => el('li', { textContent: `${e.icon} ${e.name}: ${e.hint.toLowerCase()}` })));
    $('#classList').append(...Object.values(CLASSES).map(c => el('li', {}, el('b', { textContent: `${c.icon} ${c.name}` }), `: ${c.abText} ${c.pas}.`)));
    $('#odds').append(...ODDS.map(o => el('tr', {}, el('td', { textContent: o.sym ? o.sym.repeat(3) : o.pair ? 'Para' : 'Różne' }), el('td', { textContent: o.text || 'Przedmiot: ' + RARITY[o.rar].name.toLowerCase() }), el('td', { textContent: (o.p * 100).toLocaleString('pl') + '%' }))));
    document.querySelectorAll('.reel > div').forEach((d, i) => d.append(el('span', { textContent: ['🐴', '⭐', '🍺'][i] })));
  },
};
function toggleSound() { Profile.sound = !Profile.sound; Profile.save(); Sfx.mute(Profile.sound); UI.refresh(); }
