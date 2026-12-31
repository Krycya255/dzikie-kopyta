// Narzędzia, katalog kosmetyków i profil gracza (zapisywany w przeglądarce).
'use strict';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const isNum = v => typeof v === 'number' && Number.isFinite(v);

/** Generator liczb losowych z ziarnem: u każdego gracza daje te same wyniki. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), a), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), a), b);
}

// ---------------------------------------------------------------------------
// KOSMETYKI. rar: 0 = darmowe, 1 = zwykłe, 2 = rzadkie, 3 = epickie, 4 = legendarne.
// Nowy przedmiot: dopisz go tutaj, a jego wygląd w horse.js (SKINS / HATS / TRAILS)
// albo dźwięk w audio.js (HORNS). Automat sam zacznie go losować.
// ---------------------------------------------------------------------------
const RARITY = [
  { name: 'Podstawowy', color: '#b9a68a' },
  { name: 'Zwykły', color: '#7fa65a' },
  { name: 'Rzadki', color: '#4d94c9' },
  { name: 'Epicki', color: '#a765c9' },
  { name: 'Legendarny', color: '#f0a92e' },
];
const CATALOG = {
  skin: [
    { id: 'plain', name: 'Gładka', rar: 0 },
    { id: 'socks', name: 'Skarpetki', rar: 0 },
    { id: 'patch', name: 'Łaciata', rar: 0 },
    { id: 'dapple', name: 'Jabłkowita', rar: 1 },
    { id: 'cow', name: 'Krowa', rar: 1 },
    { id: 'zebra', name: 'Zebra', rar: 1 },
    { id: 'tiger', name: 'Tygrys', rar: 2 },
    { id: 'ice', name: 'Lodowa', rar: 2 },
    { id: 'robot', name: 'Robokoń', rar: 2 },
    { id: 'skeleton', name: 'Kościotrup', rar: 3 },
    { id: 'neon', name: 'Neon', rar: 3 },
    { id: 'lava', name: 'Lawa', rar: 3 },
    { id: 'ghost', name: 'Duch', rar: 3 },
    { id: 'gold', name: 'Szczere złoto', rar: 4 },
    { id: 'galaxy', name: 'Galaktyka', rar: 4 },
    { id: 'disco', name: 'Dyskoteka', rar: 4 },
  ],
  hat: [
    { id: 'none', name: 'Bez nakrycia', rar: 0 },
    { id: 'cowboy', name: 'Kowbojski', rar: 0 },
    { id: 'party', name: 'Imprezowa czapka', rar: 1 },
    { id: 'sombrero', name: 'Sombrero', rar: 1 },
    { id: 'flower', name: 'Kwiatek', rar: 1 },
    { id: 'tophat', name: 'Cylinder', rar: 2 },
    { id: 'viking', name: 'Hełm wikinga', rar: 2 },
    { id: 'mug', name: 'Kufel piwa', rar: 2 },
    { id: 'unicorn', name: 'Róg jednorożca', rar: 3 },
    { id: 'devil', name: 'Diabelskie rogi', rar: 3 },
    { id: 'ufo', name: 'Mini UFO', rar: 4 },
    { id: 'crown', name: 'Korona', rar: 4 },
  ],
  fx: [
    { id: 'dust', name: 'Kurz', rar: 0 },
    { id: 'leaves', name: 'Siano', rar: 1 },
    { id: 'hearts', name: 'Różowy pył', rar: 1 },
    { id: 'bubbles', name: 'Piwne bąbelki', rar: 2 },
    { id: 'snow', name: 'Śnieżyca', rar: 2 },
    { id: 'toxic', name: 'Toksyny', rar: 2 },
    { id: 'fire', name: 'Ogień', rar: 3 },
    { id: 'volt', name: 'Błyskawice', rar: 3 },
    { id: 'cash', name: 'Deszcz złota', rar: 4 },
    { id: 'rainbow', name: 'Tęcza', rar: 4 },
  ],
  horn: [
    { id: 'neigh', name: 'Rżenie', rar: 0 },
    { id: 'duck', name: 'Kaczka', rar: 1 },
    { id: 'whistle', name: 'Gwizd rewolwerowca', rar: 2 },
    { id: 'bugle', name: 'Trąbka kawalerii', rar: 3 },
    { id: 'train', name: 'Parowóz', rar: 4 },
  ],
};
const CAT_NAMES = { skin: 'Skóra', hat: 'Nakrycie głowy', fx: 'Efekt spod kopyt', horn: 'Klakson' };
const findItem = (cat, id) => CATALOG[cat].find(i => i.id === id);

const CLASS_IDS = ['rycerz', 'kowboj', 'samuraj', 'pirat'];
const DEFAULT_LOOK = {
  coat: '#9a5a2c', mane: '#2d1a10', saddle: '#a8322a', rider: '#2f6f8f',
  cls: 'kowboj', skin: 'plain', hat: 'none', fx: 'dust', horn: 'neigh', fat: 1, leg: 1, head: 1,
};

/** Czyści wygląd, także ten przysłany przez sieć, żeby zły wpis nie zepsuł gry. */
function cleanLook(l) {
  const o = { ...DEFAULT_LOOK };
  if (!l || typeof l !== 'object') return o;
  for (const k of ['coat', 'mane', 'saddle', 'rider']) if (/^#[0-9a-f]{6}$/i.test(l[k])) o[k] = l[k];
  if (CLASS_IDS.includes(l.cls)) o.cls = l.cls;
  for (const k of ['skin', 'hat', 'fx', 'horn']) if (findItem(k, l[k])) o[k] = l[k];
  if (isNum(l.fat)) o.fat = clamp(l.fat, 0.7, 1.7);
  if (isNum(l.leg)) o.leg = clamp(l.leg, 0.6, 1.5);
  if (isNum(l.head)) o.head = clamp(l.head, 0.7, 1.9);
  return o;
}
const cleanName = n => (String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14)) || 'Kowboj';

function randomLook() {
  const coats = ['#9a5a2c', '#5b3420', '#c98f4e', '#e8dcc6', '#2b2422', '#8d8a86', '#b5482a', '#d9b27a'];
  const cols = ['#a8322a', '#2f6f8f', '#d9a02b', '#4d7a3a', '#6b3f7d', '#e6e0d2', '#22252b'];
  return cleanLook({
    coat: pick(coats), mane: pick(['#2d1a10', '#e8dcc6', '#120d0b', '#7a4a22']), saddle: pick(cols), rider: pick(cols),
    cls: pick(CLASS_IDS), skin: pick(['plain', 'plain', 'socks', 'patch', 'dapple', 'cow', 'zebra', 'tiger', 'skeleton']),
    hat: pick(CATALOG.hat).id, fx: pick(['dust', 'dust', 'leaves', 'bubbles', 'fire']), horn: 'neigh',
    fat: rand(0.85, 1.4), leg: rand(0.8, 1.2), head: rand(0.85, 1.4),
  });
}

// ---------------------------------------------------------------------------
// RELIKTY: trwałe, kumulujące się ulepszenia ze skrzyń. Każda kolejna sztuka daje
// coraz mniej: bonus = cap * (1 - 1 / (1 + k * liczba)). cap to nieosiągalny sufit.
// stat = klucz z computeStats() w classes.js.
// ---------------------------------------------------------------------------
const RELICS = {
  horseshoe: { icon: '🐎', name: 'Naoliwione podkowy', stat: 'speed', cap: 0.08, k: 0.08, rar: 1, text: 'szybkość' },
  oats: { icon: '🌾', name: 'Owies energetyczny', stat: 'acc', cap: 0.5, k: 0.12, rar: 1, text: 'przyspieszenie' },
  lungs: { icon: '🎒', name: 'Skórzane płuca', stat: 'stam', cap: 0.7, k: 0.12, rar: 1, text: 'odnawianie wytrzymałości' },
  whet: { icon: '🗡️', name: 'Osełka kata', stat: 'blade', cap: 0.7, k: 0.1, rar: 1, text: 'obrażenia broni białej' },
  silver: { icon: '🥈', name: 'Srebrne kule', stat: 'gun', cap: 0.7, k: 0.1, rar: 1, text: 'obrażenia broni dystansowej' },
  hide: { icon: '🐂', name: 'Twarda skóra', stat: 'hp', cap: 0.8, k: 0.1, rar: 1, text: 'zdrowie' },
  feather: { icon: '🦅', name: 'Pióro sępa', stat: 'glide', cap: 1, k: 0.18, rar: 2, text: 'długość szybowania' },
  watch: { icon: '⌚', name: 'Zegarek zmarłego', stat: 'cdr', cap: 0.5, k: 0.14, rar: 2, text: 'szybsza umiejętność' },
  magnet: { icon: '🧲', name: 'Magnes na monety', stat: 'magnet', cap: 5, k: 0.2, rar: 2, text: 'zasięg zbierania', abs: true },
  fangs: { icon: '🦇', name: 'Kły wampira', stat: 'leech', cap: 16, k: 0.18, rar: 2, text: 'leczenie za trafienie', abs: true },
  fingers: { icon: '🤞', name: 'Szybkie palce', stat: 'reload', cap: 0.6, k: 0.16, rar: 2, text: 'szybsze przeładowanie' },
  eye: { icon: '👁️', name: 'Oko Przedwiecznego', stat: 'eye', cap: 1.5, k: 0.3, rar: 4, text: 'turbo po perfekcyjnym uniku (s)', abs: true },
  totem: { icon: '🗿', name: 'Totem drugiej szansy', stat: 'stun', cap: 0.6, k: 0.3, rar: 4, text: 'krótsze ogłuszenia' },
  heart: { icon: '🖤', name: 'Serce koszmaru', stat: 'dmg', cap: 0.4, k: 0.3, rar: 4, text: 'wszystkie obrażenia' },
};
const relicBonus = (id, n) => { const r = RELICS[id]; return n > 0 ? r.cap * (1 - 1 / (1 + r.k * n)) : 0; };
function cleanRel(o) { const out = {}; if (o && typeof o === 'object') for (const id in RELICS) if (isNum(o[id]) && o[id] > 0) out[id] = Math.min(999, Math.floor(o[id])); return out; }

// ---------------------------------------------------------------------------
// ZAPIS. Profil (monety, skiny, relikty, poziom, klawisze) i ostatni niedokończony mecz
// leżą w pamięci przeglądarki. Kod zapisu pozwala przenieść profil na inny komputer.
// ---------------------------------------------------------------------------
const newUid = () => Array.from({ length: 12 }, () => pick('abcdefghijkmnpqrstuvwxyz23456789')).join('');
const levelOf = xp => { let l = 1, need = 200; while (xp >= need && l < 999) { xp -= need; l++; need = 200 + (l - 1) * 100; } return { level: l, xp, need }; };
const Profile = {
  key: 'dzikie-kopyta-v1', matchKey: 'dzikie-kopyta-mecz',
  name: '', uid: '', coins: 500, look: { ...DEFAULT_LOOK }, rel: {}, own: { skin: [], hat: [], fx: [], horn: [] }, keys: {},
  spins: 0, dry: 0, races: 0, wins: 0, xp: 0, sound: true, quality: 'high',
  read(d) {
    if (d.name) this.name = cleanName(d.name); if (/^[a-z0-9]{12}$/.test(d.uid)) this.uid = d.uid;
    for (const k of ['coins', 'spins', 'dry', 'races', 'wins', 'xp']) if (isNum(d[k])) this[k] = clamp(Math.floor(d[k]), 0, 1e9);
    for (const c in this.own) if (Array.isArray(d.own?.[c])) this.own[c] = d.own[c].filter(id => findItem(c, id));
    this.look = cleanLook(d.look); this.rel = cleanRel(d.rel); this.keys = {}; if (d.keys && typeof d.keys === 'object') for (const a in d.keys) if (Array.isArray(d.keys[a])) this.keys[a] = d.keys[a].filter(c => typeof c === 'string' && c.length < 24).slice(0, 2);
    if (typeof d.sound === 'boolean') this.sound = d.sound; this.quality = d.quality === 'low' ? 'low' : 'high';
  },
  load() {
    try { this.read(JSON.parse(localStorage.getItem(this.key) || '{}')); } catch { /* uszkodzony zapis: startujemy od nowa */ }
    if (!this.name) this.name = 'Jeździec' + Math.floor(rand(10, 99)); if (!this.uid) { this.uid = newUid(); this.save(); }
  },
  data() { const { name, uid, coins, look, own, rel, keys, spins, dry, races, wins, xp, sound, quality } = this; return { name, uid, coins, look, own, rel, keys, spins, dry, races, wins, xp, sound, quality }; },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data())); } catch { /* tryb prywatny */ } },
  /** Kod zapisu do skopiowania. */
  code() { return 'DK1.' + btoa(unescape(encodeURIComponent(JSON.stringify(this.data())))); },
  fromCode(s) { try { const d = JSON.parse(decodeURIComponent(escape(atob(String(s).trim().replace(/^DK1\./, ''))))); if (!d || typeof d !== 'object' || !isNum(d.coins)) return false; this.read(d); this.save(); return true; } catch { return false; } },
  match() { try { const m = JSON.parse(localStorage.getItem(this.matchKey) || 'null'); return m && m.v === 1 && m.set && isNum(m.t) && m.recs && Array.isArray(m.bots) ? m : null; } catch { return null; } },
  saveMatch(m) { try { if (m) localStorage.setItem(this.matchKey, JSON.stringify(m)); else localStorage.removeItem(this.matchKey); } catch { /* tryb prywatny */ } },
  has(cat, id) { return findItem(cat, id)?.rar === 0 || !!this.own[cat]?.includes(id); },
};
Profile.load();
