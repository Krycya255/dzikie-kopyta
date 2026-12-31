// Mapa otwartego świata: lokacje, drogi, pory dnia i ukształtowanie terenu (same dane i matematyka).
'use strict';

const LAND_R = 430;            // promień świata; dalej są góry
const WATER_Y = -1.2;
const SEA = { x: -400, z: 300, r: 165 };
const HELL_X = 2000;           // piekielny skrót leży daleko poza mapą

/** Pory dnia: niebo, mgła i światło. */
const TIMES = [
  { id: 'dzien', name: 'Dzień', sky: ['#3f86c9', '#f6d9a8'], fog: ['#e9c79c', 170, 640], sun: ['#ffe2b0', 4.4, [100, 74, 66]], hemi: ['#cfe4ff', '#c17a48', 0.4], look: { tint: [1.03, 1, 0.95], sat: 0.9, expo: 0.82, rays: 0.5 }, night: false },
  { id: 'zachod', name: 'Zachód słońca', sky: ['#4b3a78', '#ff9d57'], fog: ['#e58d5c', 150, 580], sun: ['#ff9a4d', 5, [-120, 42, -46]], hemi: ['#d6a8c8', '#8a5a3a', 0.45], look: { tint: [1.05, 0.98, 0.92], sat: 0.9, expo: 0.88, rays: 0.8 }, night: false },
  { id: 'noc', name: 'Noc', sky: ['#0b1030', '#3a3f7a'], fog: ['#23284f', 90, 460], sun: ['#a9bcff', 2.8, [70, 62, -80]], hemi: ['#7f8fe0', '#3a3350', 1], look: { tint: [0.94, 1, 1.08], sat: 0.85, expo: 1.2, rays: 0.6 }, night: true },
];

/** Lokacje. r = płaski teren wokół środka, y = wysokość. W środku każdej stoi tablica ogłoszeń. */
const LOCS = [
  { id: 'miasto', name: 'Dwa Kopyta', icon: '🤠', x: 0, z: 0, r: 66, y: 1, ground: ['#b98a55', '#a97b48'] },
  { id: 'port', name: 'Zatopiony Port', icon: '⚓', x: -238, z: 196, r: 44, y: 0.6, ground: ['#c9b183', '#b79d70'] },
  { id: 'zamek', name: 'Zamek Czarnej Tarczy', icon: '🏰', x: 285, z: -230, r: 54, y: 7, ground: ['#7f7a66', '#6d6a58'] },
  { id: 'dojo', name: 'Świątynia Wiśni', icon: '⛩️', x: -270, z: -245, r: 48, y: 6, ground: ['#8d9360', '#7a8452'] },
  { id: 'kopalnia', name: 'Kopalnia Srebra', icon: '⛏️', x: 322, z: 112, r: 44, y: 4, ground: ['#a3603f', '#8c5238'] },
  { id: 'cmentarz', name: 'Cmentarz Wisielców', icon: '⚰️', x: 12, z: -325, r: 46, y: 3, ground: ['#6f6a5e', '#5d594f'] },
  { id: 'rancho', name: 'Rancho Pod Bizonem', icon: '🐂', x: 108, z: 306, r: 46, y: 2, ground: ['#b39a52', '#a08a48'] },
];
const locById = id => LOCS.find(l => l.id === id);

/** Drogi: [skąd, dokąd, wygięcie]. Punkty pośrednie liczą się same. */
const ROADS = (() => {
  const E = { w: [-70, 0], e: [70, 0], n: [0, -52], s: [0, 52] }, P = k => E[k] || [locById(k).x, locById(k).z];
  const list = [['w', 'e', 0], ['n', 's', 0], ['w', 'dojo', 26], ['w', 'port', -24], ['e', 'zamek', -26], ['e', 'kopalnia', 22], ['n', 'cmentarz', 24], ['s', 'rancho', 26], ['dojo', 'cmentarz', -34], ['cmentarz', 'zamek', -30], ['zamek', 'kopalnia', 36], ['kopalnia', 'rancho', 36], ['rancho', 'port', 30], ['port', 'dojo', 36]];
  return list.map(([a, b, bend]) => {
    const A = P(a), B = P(b), dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 14)), nx = -dz / len, nz = dx / len, p = [];
    for (let i = 0; i <= n; i++) { const u = i / n, k = Math.sin(u * Math.PI) * bend + Math.sin(u * TAU) * bend * 0.45; p.push([A[0] + dx * u + nx * k, A[1] + dz * u + nz * k]); }
    return { a, b, p, len, at(u) { const f = clamp(u, 0, 0.9999) * n, i = Math.floor(f), t = f - i, q = p[i], r = p[i + 1], l = Math.hypot(r[0] - q[0], r[1] - q[1]); return { x: lerp(q[0], r[0], t), z: lerp(q[1], r[1], t), tx: (r[0] - q[0]) / l, tz: (r[1] - q[1]) / l }; } };
  });
})();
function roadDist(x, z) {
  let b = 1e9;
  for (const R of ROADS) for (let i = 0; i < R.p.length - 1; i++) { const [ax, az] = R.p[i], [bx, bz] = R.p[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < b) b = d; }
  return Math.sqrt(b);
}
function landHeight(x, z, rd = roadDist(x, z)) {
  const n = 3 + (noise2(x * 0.011 + 5, z * 0.011 + 9) - 0.42) * 30, small = noise2(x * 0.04 + 3, z * 0.04) * 4.5 - 1.5;
  let h = Math.max(0.4, n + small * smooth(6, 30, rd));
  for (const l of LOCS) { const d = Math.hypot(x - l.x, z - l.z); if (d < l.r + 75) h = lerp(l.y, h, smooth(l.r, l.r + 75, d)); }
  h += smooth(LAND_R + 2, LAND_R + 75, Math.hypot(x, z)) * (38 + noise2(x * 0.02, z * 0.02) * 40);
  return lerp(-3, h, smooth(SEA.r - 22, SEA.r + 8, Math.hypot(x - SEA.x, z - SEA.z)));
}

/** Teren policzony raz do siatki. Ta sama siatka służy do rysowania i do fizyki, więc kopyta nie zapadają się w ziemię. */
const Land = {
  S: 1080, N: 208, H: null, K: null,
  build() {
    if (this.H) return; const n = this.N + 1, st = this.st = this.S / this.N; this.H = new Float32Array(n * n); this.K = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * st - this.S / 2, z = j * st - this.S / 2, r = roadDist(x, z); this.K[j * n + i] = r; this.H[j * n + i] = landHeight(x, z, r); }
  },
  cell(A, x, z) {
    const n = this.N + 1, f = clamp((x + this.S / 2) / this.st, 0, this.N - 0.001), g = clamp((z + this.S / 2) / this.st, 0, this.N - 0.001), i = Math.floor(f), j = Math.floor(g), u = f - i, v = g - j, q = j * n + i;
    const a = A[q], b = A[q + 1], c = A[q + n + 1], d = A[q + n]; return u + v <= 1 ? a + u * (b - a) + v * (d - a) : c + (1 - u) * (d - c) + (1 - v) * (b - c);
  },
  y(x, z) { return this.cell(this.H, x, z); },
  road(x, z) { return this.cell(this.K, x, z); },
};

// ----- piekielny skrót: wąska ścieżka nad lawą -----
const Hell = {
  len: 165, hw: 5.5, y: -300,
  cx: z => HELL_X + Math.sin(z * 0.045) * 8,
  is: x => x > 1500,
  fire: [38, 58, 76, 95, 112, 130].map((z, i) => ({ z, v: 1.5 + (i % 3) * 0.35, ph: i * 1.9 })),
};
