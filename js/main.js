// Start gry: scena menu, pokoje, klawiatura/pad, główna pętla.
'use strict';

const GAME_URL = 'https://krycya255.github.io/dzikie-kopyta/';
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: Profile.quality === 'low', powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
const camera = new THREE.PerspectiveCamera(68, 1, 0.3, 1400);
let pixelScale = 1;
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, Profile.quality === 'low' ? 0.8 : 1.5) * pixelScale); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
function applyQuality() { renderer.shadowMap.enabled = Profile.quality !== 'low'; pixelScale = 1; resize(); Stage.build(); }
addEventListener('resize', resize);

/** Scena w tle menu: konie wszystkich graczy z pokoju. */
const Stage = {
  horses: [], key: '', spin: 0.5, t: 0, party: 0,
  build() {
    if (this.scene) disposeTree(this.scene);
    const s = this.scene = new THREE.Scene(), hi = Profile.quality !== 'low', fog = '#8f4b36'; this.horses = []; this.key = ''; s.fog = new THREE.Fog(fog, 24, 190); s.background = new THREE.Color(fog);
    const sd = new THREE.Vector3(-0.62, 0.3, -0.72).normalize(); this.sky = skyMesh('#2f3f63', '#e98a4c', fog, sd, { sun: '#ffb066', clouds: 0.62 }); this.env?.dispose(); this.env = skyEnvironment(this.sky, '#6e432e'); s.environment = this.env.texture; s.add(this.sky);
    this.look = mkLook({ sun: sd, rays: 0.8, tint: new THREE.Vector3(1.04, 0.98, 0.93), sat: 0.92, expo: 1, vig: 1.1 });
    const l = new THREE.DirectionalLight('#ff9a52', 5.5); l.position.copy(sd).multiplyScalar(30); if (hi) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 70 }); l.shadow.normalBias = 0.04; } const fill = new THREE.DirectionalLight('#ffd9b0', 1.7); fill.position.set(5, 6, 12); s.add(l, fill);
    const g = new GB(), r = rng(5), H = (a, b) => -0.02 - (b < -6 ? (b + 6) * noise2(a * 0.2, b * 0.2) * 0.3 : 0) + (Math.abs(a) > 5 || b < -3 ? noise2(a * 0.7, b * 0.7) * 0.5 - 0.3 : 0), C = (a, b) => mixHex('#8d5636', '#b57a4c', noise2(a * 0.6 + 9, b * 0.6)); for (let i = -28; i < 28; i++) for (let j = -40; j < 12; j++) { const P = (a, b) => [a * 3, H(a, b), b * 3], a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); g.triC(a, b, d, C(i, j), C(i, j + 1), C(i + 1, j)); g.triC(d, b, c, C(i + 1, j), C(i, j + 1), C(i + 1, j + 1)); }
    for (let i = 0; i < 9; i++) World.prototype.butte.call({ high: hi }, g, -78 + i * 20 + r() * 8, -4, -66 - r() * 26, 9 + r() * 7, 16 + r() * 18, ['#7d3a2b', '#94492f', '#a85a3d', '#86402e'], i + 2);
    const w = new GB(); for (let x = -30; x < 34; x += 4) { w.box(0.22, 1.7, 0.22, '#5a3a22', x, 0.8, -7, 0, 0, (hash2(x, 1) - 0.5) * 0.1); for (const y of [1.35, 0.8]) w.box(4.1, 0.17, 0.09, '#6e4a2d', x + 2, y, -7 + 0.12, 0, 0, (hash2(x, y) - 0.5) * 0.04); }
    for (const [x, z] of [[-9, -11], [13, -10], [21, -17], [-20, -18], [5, -20]]) { w.cyl(0.4, 0.48, 4.6, 14, '#4a6b3c', x, 2.2, z); w.ico(0.4, '#4a6b3c', x, 4.5, z, 1, 2); for (const q of [-1, 1]) { w.cyl(0.23, 0.23, 1, 10, '#4a6b3c', x + q * 0.8, 1.9 + q * 0.3, z, 0, 0, 1.57); w.cyl(0.21, 0.23, 1.3, 10, '#547846', x + q * 1.25, 2.5 + q * 0.3, z); w.ico(0.23, '#547846', x + q * 1.25, 3.15 + q * 0.3, z, 1, 2); } }
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 34, z = -9 + r() * 12; if (Math.abs(x) < 7 && z > -5) continue; w.rock(0.2 + r() * 0.4, '#7a4a32', x, 0, z, [1.3, 0.7, 1], i, 1); } s.add(w.mesh(MAT, 0.9)); const gm = g.mesh(MAT, 1); gm.castShadow = false; s.add(gm);
    this.parts = new Particles(400); s.add(this.parts.mesh); this.refresh();
  },
  refresh() {
    if (!this.scene) return; const L = UI.screen === 'lobby', list = L ? Lobby.players.map(p => ({ look: p.id === Net.id ? Profile.look : p.look, name: p.name })) : [{ look: { ...Profile.look, ...(UI.preview || {}) } }], key = JSON.stringify(list); if (key === this.key) return; this.key = key;
    for (const h of this.horses) { h.m.dispose(); if (h.tag) disposeTree(h.tag); }
    this.horses = list.map((p, i) => { const m = new HorseModel(p.look), row = Math.floor(i / 4), n = Math.min(4, list.length - row * 4); m.root.position.set(list.length > 1 ? ((i % 4) - (n - 1) / 2) * 2.7 + row * 0.8 : 0, 0, -row * 3.4); this.scene.add(m.root); let tag = null; if (L) { tag = nameSprite(cleanName(p.name), '#ffd95e'); tag.position.copy(m.root.position); tag.position.y = 3.5; tag.scale.multiplyScalar(0.6); this.scene.add(tag); } return { m, tag }; });
  },
  draw(dt) {
    this.t += dt; const n = this.horses.length, solo = n <= 1; if (!drag.on && solo) this.spin += dt * 0.35; this.party -= dt;
    const run = solo && (UI.screen === 'stable' && UI.tab === 'fx' || this.party > 0);
    this.horses.forEach(({ m }, i) => { m.root.rotation.y = solo ? this.spin : 0.25 + drag.x * 0; m.update(dt, run ? 24 : 0, { weapon: CLASSES[m.look.cls].weapons[0] }); if (run) m.trail(this.parts, m.root.position.x - Math.sin(m.root.rotation.y), 0, m.root.position.z - Math.cos(m.root.rotation.y), 24, dt); });
    if (this.party > 0 && Math.random() < dt * 20) this.parts.burst(rand(-2, 2), 3.5, rand(-1, 1), 4, 4, 1.2, 0.16, ['#ffc938', '#ff5f9a', '#5fd0ff', '#7dff3a'], 6);
    this.parts.update(dt);
    const wide = innerWidth > 760, d = solo ? 7.6 : 7.5 + Math.min(n, 4) * 1.5; camera.up.set(0, 1, 0); camera.fov = 50; const off = wide ? -(solo ? 1.75 : 2.6) * Math.min(1.1, 1000 / innerWidth) * (d / 7.6) : 0; camera.position.set(off, 2.5, d); camera.lookAt(off, 1.45, 0); camera.updateProjectionMatrix(); this.sky.material.uniforms.t.value = this.t; Post.render(this.scene, camera, this.look);
  },
};
const drag = { on: false, x: 0 };
$('#view').addEventListener('pointerdown', e => { drag.on = true; drag.x = e.clientX; }); addEventListener('pointerup', () => { drag.on = false; }); addEventListener('pointermove', e => { if (drag.on && G.state === 'menu') { Stage.spin += (e.clientX - drag.x) * 0.01; drag.x = e.clientX; } });

/** Pokój: lista graczy i ustawienia. Prawdę trzyma gospodarz. */
const Lobby = {
  players: [], racing: false, resume: null, set: { time: 'dzien', target: 2000, limit: 0, chaos: 'mid', bots: 5, test: false, pvp: true, quests: true, relics: true },
  me() { return { id: Net.id, uid: Profile.uid, name: Profile.name, look: Profile.look, rel: Profile.rel }; },
  /** uid zna tylko gospodarz, dlatego nie trafia do rozsyłanej listy. */
  share() { if (Net.isHost) Net.broadcast({ t: 'lobby', players: this.players.map(({ uid, ...p }) => p), set: this.set, racing: G.state !== 'menu' }); if (UI.screen === 'lobby') { UI.drawLobby(); Stage.refresh(); } },
  change(o) { if (!Net.isHost) return; Object.assign(this.set, o); this.share(); },
  lookChanged() { const p = this.players.find(q => q.id === Net.id); if (!p) return; p.look = { ...Profile.look }; p.rel = { ...Profile.rel }; if (Net.isHost) this.share(); else { clearTimeout(this.lt); this.lt = setTimeout(() => Net.send({ t: 'look', look: Profile.look, rel: Profile.rel }), 250); } },
  solo() { Net.solo(); this.players = [this.me()]; this.resume = null; UI.go('lobby'); },
  async host(resume = null) { UI.msg('Otwieram pokój…'); busy(true); try { await Net.host(); this.players = [this.me()]; this.resume = resume; UI.msg(''); UI.go('lobby'); } catch (e) { Net.solo(); UI.msg(e.message); } busy(false); },
  async join(code) {
    code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) { UI.msg('Kod pokoju ma 5 znaków.'); return; } UI.msg('Łączę z pokojem ' + code + '…'); busy(true); this.players = []; this.racing = false; this.resume = null;
    try { const h = this.me(); delete h.id; await Net.join(code, h); UI.msg(''); UI.go('lobby'); } catch (e) { UI.msg(e.message); } busy(false);
  },
  /** Zapisany mecz: solo rusza od razu, a sieciowy otwiera pokój, żeby znajomi zdążyli wrócić. */
  continue() { const m = Profile.match(); if (!m) { UI.drawMain(); return; } if (m.online) { this.host(m); return; } Net.solo(); this.players = [this.me()]; this.resume = m; this.start(); },
  leave(msg) { this.wait = null; G.saveMatch(); G.cleanup(); HUD.stop(); UI.closeBox(); Net.solo(); this.players = []; this.racing = false; this.resume = null; menuShown(true); UI.go('main'); UI.msg(msg || ''); Sfx.song = 'menu'; },
  start() {
    if (!Net.isHost || G.state !== 'menu') return; const R = this.resume, S = R ? R.set : this.set, free = MAX_PLAYERS - this.players.length, names = ['Rudy Rysiek', 'Mustang Marek', 'Dzika Dorota', 'Szalony Zenek', 'Kaktus Karol', 'Prochowa Pola', 'Lasso Leon', 'Złota Zośka'].sort(() => Math.random() - 0.5), cl = CLASS_IDS.slice().sort(() => Math.random() - 0.5);
    const racers = this.players.map(p => ({ id: p.id, uid: p.uid, name: p.name, look: p.look, rel: this.set.relics ? p.rel : {}, s: R?.recs[p.uid] })); if (R) for (const b of R.bots.slice(0, free)) { if (/^b\d$/.test(b?.id)) racers.push({ id: b.id, name: b.name, look: b.look, bot: true, s: b.s }); } else for (let i = 0; i < Math.min(S.bots, free); i++) racers.push({ id: 'b' + i, name: names[i], look: { ...randomLook(), cls: cl[i % 4] }, bot: true });
    const m = { t: 'start', time: R ? R.time : S.time, set: { target: S.target, limit: S.limit, chaos: S.chaos, pvp: S.pvp, quests: S.quests, test: S.test }, racers, at: R ? Net.now() + 1500 - R.t * 1000 : Net.now() + 7500 }; Net.broadcast({ ...m, racers: racers.map(({ uid, ...r }) => r) }); this.resume = null; this.race(m).then(() => { G.relics = this.set.relics; if (R) { G.recs = { ...R.recs }; for (const p of this.players) delete G.recs[p.uid]; } });
  },
  async race(m) { this.wait = []; menuShown(false); $('#hud').hidden = false; $('#hLoad').hidden = false; document.activeElement?.blur(); await new Promise(r => setTimeout(r, 60)); UI.closeBox(); G.begin(m); renderer.compile(G.world.scene, camera); $('#hLoad').hidden = true; const w = this.wait || []; this.wait = null; for (const x of w) Net.onMessage(...x); if (Net.isHost) this.share(); },
  back() { if (Net.isHost) { G.saveMatch(); Net.broadcast({ t: 'tolobby' }); } G.cleanup(); HUD.stop(); UI.closeBox(); this.racing = false; this.resume = null; menuShown(true); UI.go('lobby'); Sfx.song = 'menu'; if (Net.isHost) this.share(); },
};function busy(b) { for (const s of ['#btnHost', '#btnJoin', '#btnSolo', '#btnContinue']) $(s).disabled = b; }
function menuShown(v) { for (const e of document.querySelectorAll('.menuonly')) e.hidden = !v; }

Net.onJoin = (id, m) => {
  if (Lobby.players.some(p => p.id === id)) return; let uid = /^[a-z0-9]{12}$/.test(m.uid) ? m.uid : newUid(); while (Lobby.players.some(p => p.uid === uid)) uid += 'x'; // dwie karty tej samej przeglądarki
  const p = { id, uid, name: cleanName(m.name), look: cleanLook(m.look), rel: cleanRel(m.rel) }; Lobby.players.push(p); Sfx.play('neigh'); Lobby.share(); G.joinRunning(p);
};
Net.onLeave = id => { Lobby.players = Lobby.players.filter(p => p.id !== id); if (G.state !== 'menu') G.removeRacer(id); Net.broadcast({ t: 'left', id }); Lobby.share(); };
Net.onClosed = () => { const me = G.state === 'race' && G.my(), c = me ? Math.floor(me.pts / 20) : 0; if (c) G.pay(c, me.pts / 2); Lobby.leave('Połączenie z gospodarzem zostało przerwane.' + (c ? ` Dostajesz ${c} monet za zdobyte punkty.` : '')); };
Net.onMessage = (from, m) => {
  if (Net.isHost) {
    if (m.t === 'st') { if (Array.isArray(m.s) && m.s[0] === from) G.unpack(m.s); }
    else if (m.t === 'act') G.onAct(m.a, from);
    else if (m.t === 'rec') { const r = G.racers.get(from), s = cleanRec(m.s); if (r && s) r.last = s; }
    else if (m.t === 'look') { const p = Lobby.players.find(q => q.id === from); if (p) { p.look = cleanLook(m.look); p.rel = cleanRel(m.rel); Lobby.share(); } }
    return;
  }
  if (Lobby.wait && !['lobby', 'start'].includes(m.t)) { if (m.t !== 'snap') Lobby.wait.push([from, m]); return; } // świat się jeszcze wczytuje
  switch (m.t) {
    case 'lobby': if (Array.isArray(m.players) && m.set) { Lobby.players = m.players.slice(0, MAX_PLAYERS); Lobby.set = m.set; Lobby.racing = !!m.racing; if (UI.screen === 'lobby') { UI.drawLobby(); Stage.refresh(); } } break;
    case 'start': if (Array.isArray(m.racers) && isNum(m.at) && m.racers.some(r => r.id === Net.id)) Lobby.race(m); break;
    case 'snap': if (G.state !== 'menu' && Array.isArray(m.h)) for (const a of m.h) G.unpack(a); break;
    case 'act': G.onAct(m.a, 'host'); break;
    case 'tab': G.onTab(m.p); break;
    case 'ev': G.addEvent(m); break;
    case 'quest': if (G.state === 'race') { if (m.off) G.clearQuest(); else G.addQuest(m); } break;
    case 'add': if (G.state === 'race' && m.d && typeof m.d.id === 'string') { G.addRacer(m.d); HUD.toast(cleanName(m.d.name) + ' dołącza do meczu'); } break;
    case 'end': G.finish(m); break;
    case 'left': if (G.state !== 'menu') G.removeRacer(m.id); break;
    case 'tolobby': if (G.state !== 'menu') Lobby.back(); break;
  }
};
addEventListener('pagehide', () => G.saveMatch());

// ----- pad -----
const pad = { prev: {} };
function readPad() {
  const p = [...(navigator.getGamepads?.() || [])].find(g => g?.connected); if (!p) { input.axis = 0; return; } const b = i => !!p.buttons[i]?.pressed, x = p.axes[0] || 0; input.axis = Math.abs(x) > 0.15 ? -x : 0;
  for (const [k, v] of [['up', b(0)], ['down', b(1) || b(6)], ['jump', b(5)]]) { if (v !== !!pad.prev[k]) { input[k] = v ? 1 : 0; if (v && k === 'jump') input.jumpHit = true; } pad.prev[k] = v; }
  for (const [i, k] of [[2, 'item'], [3, 'ability'], [4, 'dodge'], [15, 'swap'], [13, 'horn']]) { if (b(i) && !pad.prev['b' + i]) input[k] = true; pad.prev['b' + i] = b(i); } if (b(12) && !pad.prev.b12) input.hus++; pad.prev.b12 = b(12); if (b(7) !== !!pad.prev.b7) { input.atkKey = b(7); if (b(7)) { input.attack = 1; input.attackHit = true; } } pad.prev.b7 = b(7);
}
// ----- pętla -----
let last = performance.now(), slow = 0, frames = 0, fpsT = 0;
function frame() {
  requestAnimationFrame(frame); const now = performance.now(), raw = (now - last) / 1000, dt = Math.min(0.1, raw); last = now; readPad();
  if (G.state === 'menu') { Stage.draw(dt); return; } if (G.pausedAt) { if (G.world) Post.render(G.world.scene, camera, G.world.look, G.fx); return; }
  G.tick(dt); if (!G.world) return; G.draw(dt, camera); Post.render(G.world.scene, camera, G.world.look, G.fx); HUD.update(dt);
  // słabszy komputer: sam obniża rozdzielczość, potem wyłącza cienie
  frames++; fpsT += raw; if (fpsT > 3) { const fps = frames / fpsT; G.fps = fps; frames = fpsT = 0; if (fps < 38 && G.t > 3) { if (++slow >= 2) { slow = 0; if (pixelScale > 0.55) { pixelScale -= 0.2; resize(); } else if (G.world.sun.castShadow) G.world.sun.castShadow = false; else Post.off = true; } } else slow = 0; }
}
// w ukrytej lub zasłoniętej karcie przeglądarka zatrzymuje rysowanie, a mecz musi trwać dalej
steadyInterval(() => { const now = performance.now(); if (G.world && !G.pausedAt && now - last > 150) { const dt = Math.min(0.5, (now - last) / 1000); last = now; G.tick(dt); } }, 50);
steadyInterval(() => Net.heartbeat(), 2000);

Keys.init(); UI.init(); Sfx.on = Profile.sound; Sfx.song = 'menu';
$('#btnHost').onclick = () => Lobby.host(); $('#btnContinue').onclick = () => Lobby.continue(); $('#btnForget').onclick = () => { Profile.saveMatch(null); UI.drawMain(); }; $('#btnSolo').onclick = () => Lobby.solo(); $('#btnJoin').onclick = () => Lobby.join($('#code').value); $('#code').onkeydown = e => { if (e.key === 'Enter') Lobby.join($('#code').value); };
$('#btnStart').onclick = () => Lobby.start(); $('#btnLeave').onclick = () => Lobby.leave();
$('#btnCopy').onclick = async () => { const u = (location.protocol === 'file:' ? GAME_URL : location.origin + location.pathname) + '#' + Net.code; try { await navigator.clipboard.writeText(u); $('#btnCopy').textContent = 'Skopiowano!'; } catch { prompt('Skopiuj link:', u); } setTimeout(() => { $('#btnCopy').textContent = 'Kopiuj link dla kolegów'; }, 2000); };
for (const [s, k] of [['#optTarget', 'target'], ['#optLimit', 'limit'], ['#optBots', 'bots']]) $(s).onchange = e => Lobby.change({ [k]: +e.target.value }); $('#optChaos').onchange = e => Lobby.change({ chaos: e.target.value }); for (const [s, k] of [['#optPvp', 'pvp'], ['#optQuests', 'quests'], ['#optRelics', 'relics'], ['#optTest', 'test']]) $(s).onchange = e => Lobby.change({ [k]: e.target.checked });
applyQuality(); UI.go('main'); frame();
if (/^#[A-Za-z0-9]{5}$/.test(location.hash)) { $('#code').value = location.hash.slice(1).toUpperCase(); history.replaceState(null, '', location.pathname + location.search); UI.msg('Masz zaproszenie. Wpisz ksywę, wybierz klasę i kliknij Dołącz.'); }
document.fonts?.load('40px "Alfa Slab One"');
