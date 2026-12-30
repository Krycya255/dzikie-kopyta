// Start gry: scena menu, pokoje, klawiatura/pad, główna pętla.
'use strict';

const GAME_URL = 'https://krycya255.github.io/dzikie-kopyta/';
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFShadowMap;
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
    const s = this.scene = new THREE.Scene(); this.horses = []; this.key = ''; s.background = new THREE.Color('#f0955a'); s.fog = new THREE.Fog('#f0955a', 28, 95);
    const l = new THREE.DirectionalLight('#ffe0b0', 3.2); l.position.set(-9, 14, 10); if (Profile.quality !== 'low') { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); l.shadow.normalBias = 0.04; } s.add(l, new THREE.HemisphereLight('#ffd9c0', '#8a4a30', 2));
    const g = new GB(), r = rng(5); for (let i = -28; i < 28; i++) for (let j = -40; j < 12; j++) { const P = (a, b) => [a * 3, -0.02 - (b < -6 ? (b + 6) * noise2(a * 0.2, b * 0.2) * 0.35 : 0) + (Math.abs(a) > 5 || b < -3 ? noise2(a * 0.7, b * 0.7) * 0.5 - 0.3 : 0), b * 3]; g.tri(P(i, j), P(i, j + 1), P(i + 1, j), pick(['#c9824c', '#c0784a', '#d28d56'], r)); g.tri(P(i + 1, j), P(i, j + 1), P(i + 1, j + 1), pick(['#c9824c', '#c0784a', '#d28d56'], r)); }
    for (let i = 0; i < 9; i++) { const x = -70 + i * 18 + r() * 8, R = 7 + r() * 7, z = -62 - r() * 20; let y = -2; for (let k = 0; k < 4; k++) { const h = 4 + r() * 5; g.cyl(R * 0.9, R, h, 8, ['#8f3f30', '#a9523a', '#bd6547', '#9c4936'][k], x, y + h / 2, z); y += h; } }
    for (let x = -30; x < 34; x += 4) { g.box(0.22, 1.7, 0.22, '#6e4526', x, 0.8, -7); g.box(4, 0.18, 0.1, '#8a5a33', x + 2, 1.35, -7); g.box(4, 0.18, 0.1, '#8a5a33', x + 2, 0.8, -7); }
    for (const [x, z] of [[-9, -11], [13, -10], [21, -17], [-20, -18], [5, -20]]) { g.cyl(0.42, 0.5, 4.6, 7, '#4f7f42', x, 2.2, z); for (const q of [-1, 1]) { g.cyl(0.24, 0.24, 1, 6, '#4f7f42', x + q * 0.8, 1.9 + q * 0.3, z, 0, 0, 1.57); g.cyl(0.24, 0.24, 1.3, 6, '#5d9048', x + q * 1.25, 2.5 + q * 0.3, z); } }
    s.add(g.mesh()); this.parts = new Particles(400); s.add(this.parts.mesh); this.refresh();
  },
  refresh() {
    if (!this.scene) return; const L = UI.screen === 'lobby', list = L ? Lobby.players.map(p => ({ look: p.id === Net.id ? Profile.look : p.look, name: p.name })) : [{ look: { ...Profile.look, ...(UI.preview || {}) } }], key = JSON.stringify(list); if (key === this.key) return; this.key = key;
    for (const h of this.horses) { h.m.dispose(); if (h.tag) disposeTree(h.tag); }
    this.horses = list.map((p, i) => { const m = new HorseModel(p.look), row = Math.floor(i / 4), n = Math.min(4, list.length - row * 4); m.root.position.set(list.length > 1 ? ((i % 4) - (n - 1) / 2) * 2.7 + row * 0.8 : 0, 0, -row * 3.4); this.scene.add(m.root); let tag = null; if (L) { tag = nameSprite(cleanName(p.name), '#ffd95e'); tag.position.copy(m.root.position); tag.position.y = 3.5; tag.scale.multiplyScalar(0.6); this.scene.add(tag); } return { m, tag }; });
  },
  draw(dt) {
    this.t += dt; const n = this.horses.length, solo = n <= 1; if (!drag.on && solo) this.spin += dt * 0.35; this.party -= dt;
    const run = solo && (UI.screen === 'stable' && UI.tab === 'fx' || this.party > 0);
    this.horses.forEach(({ m }, i) => { m.root.rotation.y = solo ? this.spin : 0.25 + drag.x * 0; m.update(dt, run ? 24 : 0); if (run) m.trail(this.parts, m.root.position.x - Math.sin(m.root.rotation.y), 0, m.root.position.z - Math.cos(m.root.rotation.y), 24, dt); });
    if (this.party > 0 && Math.random() < dt * 20) this.parts.burst(rand(-2, 2), 3.5, rand(-1, 1), 4, 4, 1.2, 0.16, ['#ffc938', '#ff5f9a', '#5fd0ff', '#7dff3a'], 6);
    this.parts.update(dt);
    const wide = innerWidth > 760, d = solo ? 7.6 : 7.5 + Math.min(n, 4) * 1.5; camera.up.set(0, 1, 0); camera.fov = 50; const off = wide ? -(solo ? 1.75 : 2.6) * Math.min(1.1, 1000 / innerWidth) * (d / 7.6) : 0; camera.position.set(off, 2.5, d); camera.lookAt(off, 1.45, 0); camera.updateProjectionMatrix(); renderer.render(this.scene, camera);
  },
};
const drag = { on: false, x: 0 };
$('#view').addEventListener('pointerdown', e => { drag.on = true; drag.x = e.clientX; }); addEventListener('pointerup', () => { drag.on = false; }); addEventListener('pointermove', e => { if (drag.on && G.state === 'menu') { Stage.spin += (e.clientX - drag.x) * 0.01; drag.x = e.clientX; } });

/** Pokój: lista graczy i ustawienia. Prawdę trzyma gospodarz. */
const Lobby = {
  players: [], racing: false, set: { map: 'kanion', laps: 3, chaos: 'mid', bots: 7, test: false },
  me() { return { id: Net.id, name: Profile.name, look: Profile.look }; },
  share() { if (Net.isHost) Net.broadcast({ t: 'lobby', players: this.players, set: this.set, racing: G.state !== 'menu' }); if (UI.screen === 'lobby') { UI.drawLobby(); Stage.refresh(); } },
  change(o) { if (!Net.isHost) return; Object.assign(this.set, o); this.share(); },
  lookChanged() { const p = this.players.find(q => q.id === Net.id); if (!p) return; p.look = { ...Profile.look }; if (Net.isHost) this.share(); else { clearTimeout(this.lt); this.lt = setTimeout(() => Net.send({ t: 'look', look: Profile.look }), 250); } },
  solo() { Net.solo(); this.players = [this.me()]; UI.go('lobby'); },
  async host() { UI.msg('Otwieram pokój…'); busy(true); try { await Net.host(); this.players = [this.me()]; UI.msg(''); UI.go('lobby'); } catch (e) { Net.solo(); UI.msg(e.message); } busy(false); },
  async join(code) {
    code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) { UI.msg('Kod pokoju ma 5 znaków.'); return; }
    UI.msg('Łączę z pokojem ' + code + '…'); busy(true); this.players = []; this.racing = false;
    try { await Net.join(code, { name: Profile.name, look: Profile.look }); UI.msg(''); UI.go('lobby'); } catch (e) { UI.msg(e.message); } busy(false);
  },
  leave(msg) { G.cleanup(); HUD.stop(); UI.closeBox(); Net.solo(); this.players = []; this.racing = false; document.body.classList.remove('race'); menuShown(true); UI.go('main'); UI.msg(msg || ''); Sfx.song = 'menu'; },
  start() {
    if (!Net.isHost || G.state !== 'menu') return; const S = this.set, map = S.map === 'random' ? pick(MAPS).id : S.map;
    const names = ['Rudy Rysiek', 'Mustang Marek', 'Dzika Dorota', 'Szalony Zenek', 'Kaktus Karol', 'Prochowa Pola', 'Lasso Leon', 'Błyskawica', 'Brudny Bogdan', 'Złota Zośka'].sort(() => Math.random() - 0.5);
    const racers = this.players.map(p => ({ id: p.id, name: p.name, look: p.look })); for (let i = 0; racers.length < MAX_PLAYERS && i < S.bots; i++) racers.push({ id: 'b' + i, name: names[i], look: randomLook(), bot: true });
    racers.sort(() => Math.random() - 0.5); const m = { t: 'start', map, laps: +S.laps, chaos: S.chaos, test: S.test, racers, at: Net.now() + 7000 }; Net.broadcast(m); this.race(m);
  },
  async race(m) {
    menuShown(false); $('#hud').hidden = false; $('#hLoad').hidden = false; document.activeElement?.blur(); await new Promise(r => setTimeout(r, 60));
    UI.closeBox(); G.begin(m); renderer.compile(G.world.scene, camera); $('#hLoad').hidden = true; if (Net.isHost) this.share();
  },
  back() { if (Net.isHost) Net.broadcast({ t: 'tolobby' }); G.cleanup(); HUD.stop(); UI.closeBox(); this.racing = false; menuShown(true); UI.go('lobby'); Sfx.song = 'menu'; if (Net.isHost) this.share(); },
};
function busy(b) { for (const s of ['#btnHost', '#btnJoin', '#btnSolo']) $(s).disabled = b; }
function menuShown(v) { for (const e of document.querySelectorAll('.menuonly')) e.hidden = !v; }

Net.onJoin = (id, m) => { if (Lobby.players.some(p => p.id === id)) return; Lobby.players.push({ id, name: cleanName(m.name), look: cleanLook(m.look) }); Sfx.play('neigh'); Lobby.share(); };
Net.onLeave = id => { Lobby.players = Lobby.players.filter(p => p.id !== id); if (G.state !== 'menu') G.removeRacer(id); Net.broadcast({ t: 'left', id }); Lobby.share(); };
Net.onClosed = () => Lobby.leave('Połączenie z gospodarzem zostało przerwane.');
Net.onMessage = (from, m) => {
  if (Net.isHost) {
    if (m.t === 'st') { if (Array.isArray(m.s) && m.s[0] === from) G.unpack(m.s); }
    else if (m.t === 'act') G.onAct(m.a, from);
    else if (m.t === 'look') { const p = Lobby.players.find(q => q.id === from); if (p) { p.look = cleanLook(m.look); Lobby.share(); } }
    return;
  }
  switch (m.t) {
    case 'lobby': if (Array.isArray(m.players) && m.set) { Lobby.players = m.players.slice(0, MAX_PLAYERS); Lobby.set = m.set; Lobby.racing = !!m.racing; if (UI.screen === 'lobby') { UI.drawLobby(); Stage.refresh(); } } break;
    case 'start': if (Array.isArray(m.racers) && m.racers.some(r => r.id === Net.id)) Lobby.race(m); break;
    case 'snap': if (G.state !== 'menu' && Array.isArray(m.h)) for (const a of m.h) G.unpack(a); break;
    case 'act': G.onAct(m.a, 'host'); break;
    case 'ev': G.addEvent(m); break;
    case 'end': G.finish(m); break;
    case 'left': if (G.state !== 'menu') G.removeRacer(m.id); break;
    case 'tolobby': if (G.state !== 'menu') Lobby.back(); break;
  }
};

// ----- sterowanie -----
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyQ: 'back' };
addEventListener('keydown', e => {
  Sfx.init(); if (e.target.matches?.('input,select') || G.state === 'menu') return; if (e.code === 'Escape') { UI.pause(); return; } if (!$('#overlay').hidden) return;
  const k = KEYS[e.code]; if (k) { if (k === 'jump' && !e.repeat) input.jumpHit = true; input[k] = 1; e.preventDefault(); return; } if (e.repeat) return;
  if (e.code === 'KeyE' || e.code === 'Enter') { input.item = true; e.preventDefault(); } else if (e.code === 'KeyH') input.horn = true; else if (e.code === 'KeyM') toggleSound();
  else if (G.test && Net.isHost && /^Digit[1-8]$/.test(e.code)) G.trigger(EVENT_KEYS[+e.code[5] - 1]);
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) input[k] = 0; });
addEventListener('blur', () => { for (const k of ['up', 'down', 'left', 'right', 'jump', 'back']) input[k] = 0; });
addEventListener('pointerdown', () => Sfx.init());
const pad = { prev: {}, used: false };
function readPad() {
  const p = [...(navigator.getGamepads?.() || [])].find(g => g?.connected); if (!p) { input.axis = 0; return; } const b = i => !!p.buttons[i]?.pressed, x = p.axes[0] || 0; input.axis = Math.abs(x) > 0.15 ? -x : 0;
  const map = [['up', b(0) || b(7)], ['down', b(1) || b(6)], ['jump', b(5) || b(4)]]; for (const [k, v] of map) { if (v !== !!pad.prev[k]) { input[k] = v ? 1 : 0; if (v && k === 'jump') input.jumpHit = true; } pad.prev[k] = v; }
  if (b(2) && !pad.prev.x) input.item = true; pad.prev.x = b(2); if (b(3) && !pad.prev.y) input.horn = true; pad.prev.y = b(3);
}

// ----- pętla -----
let last = performance.now(), slow = 0, frames = 0, fpsT = 0;
function frame() {
  requestAnimationFrame(frame); const now = performance.now(), raw = (now - last) / 1000, dt = Math.min(0.1, raw); last = now; readPad();
  if (G.state === 'menu') { Stage.draw(dt); return; }
  G.tick(dt); if (!G.world) return; G.draw(dt, camera); renderer.render(G.world.scene, camera); HUD.update(dt);
  // słabszy komputer: sam obniża rozdzielczość, potem wyłącza cienie
  frames++; fpsT += raw; if (fpsT > 3) { const fps = frames / fpsT; G.fps = fps; frames = fpsT = 0; if (fps < 38 && G.t > 3) { if (++slow >= 2) { slow = 0; if (pixelScale > 0.55) { pixelScale -= 0.2; resize(); } else if (G.world.sun.castShadow) G.world.sun.castShadow = false; } } else slow = 0; }
}
// w ukrytej lub zasłoniętej karcie przeglądarka zatrzymuje rysowanie, a wyścig musi trwać dalej
steadyInterval(() => { const now = performance.now(); if (G.world && now - last > 150) { const dt = Math.min(0.5, (now - last) / 1000); last = now; G.tick(dt); } }, 50);
steadyInterval(() => Net.heartbeat(), 2000);

UI.init(); Sfx.on = Profile.sound; Sfx.song = 'menu';
$('#btnHost').onclick = () => Lobby.host(); $('#btnSolo').onclick = () => Lobby.solo(); $('#btnJoin').onclick = () => Lobby.join($('#code').value); $('#code').onkeydown = e => { if (e.key === 'Enter') Lobby.join($('#code').value); };
$('#btnStart').onclick = () => Lobby.start(); $('#btnLeave').onclick = () => Lobby.leave();
$('#btnCopy').onclick = async () => { const u = (location.protocol === 'file:' ? GAME_URL : location.origin + location.pathname) + '#' + Net.code; try { await navigator.clipboard.writeText(u); $('#btnCopy').textContent = 'Skopiowano!'; } catch { prompt('Skopiuj link:', u); } setTimeout(() => { $('#btnCopy').textContent = 'Kopiuj link dla kolegów'; }, 2000); };
$('#optLaps').onchange = e => Lobby.change({ laps: +e.target.value }); $('#optChaos').onchange = e => Lobby.change({ chaos: e.target.value }); $('#optBots').onchange = e => Lobby.change({ bots: +e.target.value }); $('#optTest').onchange = e => Lobby.change({ test: e.target.checked });
applyQuality(); UI.go('main'); frame();
if (/^#[A-Za-z0-9]{5}$/.test(location.hash)) { $('#code').value = location.hash.slice(1).toUpperCase(); history.replaceState(null, '', location.pathname + location.search); UI.msg('Masz zaproszenie. Wpisz ksywę i kliknij Dołącz.'); }
document.fonts?.load('40px "Alfa Slab One"');
