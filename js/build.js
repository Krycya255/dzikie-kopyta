// Pomocnicy do budowania low-poly brył i cząsteczki. Wszystkie modele powstają w kodzie.
'use strict';

const _col = new THREE.Color();
function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sc);
}

/** Skleja wiele kolorowych brył w jedną geometrię (jedno rysowanie na karcie graficznej). */
class GB {
  constructor() { this.p = []; this.c = []; this.base = null; }
  /** color: '#hex' albo funkcja (x,y,z środka ściany) => '#hex' */
  add(geo, color, m, perVertex = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) {
      if (perVertex) { for (let k = 0; k < 9; k += 3) { _col.set(color(a[i + k], a[i + k + 1], a[i + k + 2])); this.c.push(_col.r, _col.g, _col.b); } continue; }
      const c = typeof color === 'function' ? color((a[i] + a[i + 3] + a[i + 6]) / 3, (a[i + 1] + a[i + 4] + a[i + 7]) / 3, (a[i + 2] + a[i + 5] + a[i + 8]) / 3) : color;
      _col.set(c);
      for (let k = 0; k < 3; k++) this.c.push(_col.r, _col.g, _col.b);
    }
    if (this.base) g.applyMatrix4(this.base);
    for (let i = 0; i < a.length; i++) this.p.push(a[i]);
    return this;
  }
  tri(a, b, c, color) {
    this.p.push(...a, ...b, ...c); _col.set(color);
    for (let k = 0; k < 3; k++) this.c.push(_col.r, _col.g, _col.b);
  }
  /** Trójkąt z osobnym kolorem w każdym rogu (płynne przejścia). */
  triC(a, b, c, ca, cb, cc) { this.p.push(...a, ...b, ...c); for (const k of [ca, cb, cc]) { _col.set(k); this.c.push(_col.r, _col.g, _col.b); } }
  /** Nieregularny głaz. */
  rock(r, col, x, y, z, s = [1, 1, 1], seed = 1, det = 2) {
    const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) / r, Y = p.getY(i) / r, Z = p.getZ(i) / r, k = 0.72 + noise2(X * 1.7 + seed * 7, Y * 1.7 + Z * 2.3 + seed) * 0.5 + noise2(X * 4 + Z * 3 + seed, Y * 4 + 5) * 0.16; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    return this.add(g, col, M(x, y, z, 0, seed, 0, s));
  }
  box(w, h, d, col, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), col, M(x, y, z, rx, ry, rz)); }
  cyl(rt, rb, h, seg, col, x, y, z, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), col, M(x, y, z, rx, ry, rz)); }
  cone(r, h, seg, col, x, y, z, rx, ry, rz) { return this.add(new THREE.ConeGeometry(r, h, seg), col, M(x, y, z, rx, ry, rz)); }
  ico(r, col, x, y, z, s = 1, det = 0) { return this.add(new THREE.IcosahedronGeometry(r, det), col, M(x, y, z, 0.3, 0.5, 0, s)); }
  /** crease: kąt (radiany), do którego krawędzie są wygładzane. */
  geo(crease = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return crease ? smoothGeo(g, crease) : g;
  }
  mesh(mat = MAT, crease = 0) { const m = new THREE.Mesh(this.geo(crease), mat); m.castShadow = m.receiveShadow = true; return m; }
}
/** Opływowa bryła z pierścieni [z, y, rx, ry] ułożonych wzdłuż osi Z. */
function loft(rings, seg = 7, sub = 1) {
  let r = rings.slice();
  if (sub > 1) {
    r = [];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sub; k++) { const A = rings[Math.max(0, i - 1)], B = rings[i], C = rings[i + 1], D = rings[Math.min(rings.length - 1, i + 2)], t = k / sub; r.push(B.map((v, j) => (j === 0 ? lerp(v, C[0], t) : 0.5 * (2 * v + (C[j] - A[j]) * t + (2 * A[j] - 5 * v + 4 * C[j] - D[j]) * t * t + (3 * v - A[j] - 3 * C[j] + D[j]) * t * t * t)))); }
    r.push(rings[rings.length - 1]);
  }
  const P = r.map(([z, y, rx, ry]) => Array.from({ length: seg }, (_, k) => { const a = (k + 0.5) / seg * TAU + Math.PI / 2; return [Math.cos(a) * rx, y + Math.sin(a) * ry, z]; }));
  const out = [];
  for (let i = 0; i < r.length - 1; i++) for (let k = 0; k < seg; k++) {
    const n = (k + 1) % seg, a = P[i][k], b = P[i][n], c = P[i + 1][n], d = P[i + 1][k];
    out.push(...a, ...b, ...d, ...b, ...c, ...d);
  }
  const f = r[0], l = r[r.length - 1], L = P.length - 1;
  for (let k = 0; k < seg; k++) {
    const n = (k + 1) % seg;
    out.push(0, f[1], f[0], ...P[0][n], ...P[0][k], 0, l[1], l[0], ...P[L][k], ...P[L][n]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/** Napis na desce. */
function signMesh(text, w, h, { bg = '#6b4423', fg = '#f6e3b4', font = 'Alfa Slab One' } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 1; i < 4; i++) x.fillRect(0, c.height * i / 4, c.width, 3);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = c.height * 0.7; x.font = `${s}px "${font}", Georgia, serif`;
  const tw = x.measureText(text).width; if (tw > c.width * 0.9) { s *= c.width * 0.9 / tw; x.font = `${s}px "${font}", Georgia, serif`; }
  x.fillText(text, c.width / 2, c.height * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
}

function nameSprite(text, color = '#fff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56;
  const x = c.getContext('2d'); x.font = '700 32px "Zilla Slab", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.lineJoin = 'round'; x.strokeStyle = 'rgba(30,14,6,.9)'; x.strokeText(text, 128, 28); x.fillStyle = color; x.fillText(text, 128, 28);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(3.6, 0.79, 1); return s;
}

/** Zwalnia pamięć karty graficznej po usuniętych obiektach. */
function disposeTree(o) {
  o.traverse(m => {
    m.geometry?.dispose();
    const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const x of ms) if (x !== MAT && x !== GLOW && !x.shared) { x.map?.dispose(); x.dispose(); }
  });
  o.removeFromParent();
}

/** Miękka cząsteczka: płaski kwadrat zawsze zwrócony do kamery, z postrzępionym brzegiem. */
function puffMaterial() {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: new THREE.Color(1.15, 1.15, 1.15) });
  m.onBeforeCompile = s => {
    s.uniforms.tN = { value: NOISE };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <project_vertex>', `float ps = length(instanceMatrix[0].xyz); vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); mvPosition.xy += position.xy * ps * 2.0; vQ = vec3(position.xy * 2.0, float(gl_InstanceID)); gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tN; varying vec3 vQ;').replace('#include <color_fragment>', `#include <color_fragment>
      float n = texture2D(tN, vQ.xy * 0.09 + vec2(vQ.z * 0.137, vQ.z * 0.071)).r, d = length(vQ.xy); diffuseColor.a *= smoothstep(1.0, 0.3, d + (n - 0.5) * 0.7) * smoothstep(1.0, 0.8, d) * 0.85; if (diffuseColor.a < 0.01) discard; diffuseColor.rgb *= 0.75 + n * 0.5 + max(0.0, 0.5 - d) * 0.9;`);
  };
  return m;
}
/** Cząsteczki: wszystkie w jednym rysowaniu. */
class Particles {
  constructor(max = 900) {
    this.max = max; this.i = 0; this.dens = 1; this.a = Array.from({ length: max }, () => ({ life: 0 }));
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), puffMaterial(), max); this.mesh.renderOrder = 5;
    this.mesh.frustumCulled = false; this.o = new THREE.Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix();
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, _col.set('#fff')); }
  }
  /** Wołane co klatkę: na monitorach 144/240 Hz przepuszcza tyle samo cząsteczek co przy 60 Hz. */
  emit(...a) { if (Math.random() < this.dens) this.put(...a); }
  put(x, y, z, vx, vy, vz, life, size, color, grav = 0) {
    const i = this.i, p = this.a[i]; this.i = (i + 1) % this.max;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = p.full = life; p.size = size; p.g = grav; p.r = Math.random() * 6;
    this.mesh.setColorAt(i, _col.set(color)); this.mesh.instanceColor.needsUpdate = true;
  }
  burst(x, y, z, n, speed, life, size, colors, grav = 12) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, e = Math.random() * 1.3, s = speed * (0.4 + Math.random() * 0.6);
      this.put(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, life * (0.5 + Math.random() * 0.5), size * (0.5 + Math.random()), pick(colors), grav);
    }
  }
  update(dt) {
    const o = this.o; this.dens = Math.min(1, dt * 60);
    for (let i = 0; i < this.max; i++) {
      const p = this.a[i]; if (p.life <= 0) continue;
      p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.r + p.life * 3, p.r, p.life * 2);
      o.scale.setScalar(p.life > 0 ? p.size * Math.min(1, p.life / p.full * 1.6) : 0); o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
