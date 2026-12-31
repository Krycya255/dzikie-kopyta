// Grafika: szczegółowe materiały liczone w shaderze, niebo i efekty końcowe
// (cienie kontaktowe, poświata, promienie słońca, korekcja kolorów).
'use strict';

/** Powtarzalna tekstura szumu: R = miękki szum, G = pęknięcia. */
const NOISE = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  const vn = (x, y, p, s) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => hash2(((i % p) + p) % p + s * 911, ((j % p) + p) % p + s * 577); return lerp(lerp(h(xi, yi), h(xi + 1, yi), a), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), a), b); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let f = 0, r = 0, a = 0.5, p = 8; for (let o = 0; o < 5; o++) { const n = vn(x / N * p, y / N * p, p, o); f += n * a; r += (1 - Math.abs(n * 2 - 1)) * a; a *= 0.5; p *= 2; }
    const i = (y * N + x) * 4; d[i] = clamp((f - 0.2) * 1.7, 0, 1) * 255; d[i + 1] = clamp(Math.pow(r, 3) * 1.25, 0, 1) * 255; d[i + 2] = 0; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();

/** Miękka plama (cienie pod końmi, światło latarni). */
const SOFT = (() => { const N = 64, d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const r = Math.hypot(i % N - 31.5, Math.floor(i / N) - 31.5) / 32, v = Math.pow(clamp(1 - r, 0, 1), 1.5) * 255; d.set([255, 255, 255, v], i * 4); } const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const softMat = o => { const m = new THREE.MeshBasicMaterial({ map: SOFT, transparent: true, depthWrite: false, ...o }); m.shared = true; return m; };

/** Dokłada do materiału fakturę (kolor + wypukłości) bez żadnych plików z teksturami. */
function detail(mat, { scale = 0.16, bump = 0.055, amp = 0.32 } = {}) {
  const f = v => v.toFixed(4);
  mat.onBeforeCompile = s => {
    s.uniforms.tNoise = { value: NOISE };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tNoise; varying vec3 vOP; varying vec3 vON;
      vec2 triN(vec3 p, vec3 w) { return texture2D(tNoise, p.zy).rg * w.x + texture2D(tNoise, p.xz).rg * w.y + texture2D(tNoise, p.xy).rg * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 dW = pow(abs(vON), vec3(4.0)); dW /= dW.x + dW.y + dW.z + 1e-4;
      vec2 dA = triN(vOP * ${f(scale)}, dW), dB = triN(mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * vOP * ${f(scale * 5.3)}, dW), dC = triN(vOP * ${f(scale * 0.17)}, dW);
      float dH = dA.r * 0.55 + dB.r * 0.3 - dA.g * 0.25 - dB.g * 0.12;
      diffuseColor.rgb *= 1.0 + ${f(amp)} * ((dA.r - 0.5) * 1.3 + (dB.r - 0.5) * 0.9 + (dC.r - 0.5) * 1.2 - dA.g * 0.5);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection, hh = dH * ${f(bump)} * smoothstep(90.0, 20.0, length(sp));
        vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - gr); }`);
  };
  mat.customProgramCacheKey = () => 'detail' + scale + bump + amp;
  return mat;
}
const MAT = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }));
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true }); GLOW.color.setScalar(1.7);
/** Materiał sierści / skóry. */
const hideMat = (o = {}) => detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, ...o }), { scale: 1.3, bump: 0.005, amp: 0.26 });

/** Wygładza normalne tam, gdzie ściany spotykają się pod kątem mniejszym niż crease (radiany). */
function smoothGeo(g, crease = 1) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, map = new Map(), c = Math.cos(crease), out = new Float32Array(n.length);
  const key = i => `${Math.round(p[i] * 200)},${Math.round(p[i + 1] * 200)},${Math.round(p[i + 2] * 200)}`, K = [];
  for (let i = 0; i < p.length; i += 3) { const k = key(i); K.push(k); const l = map.get(k); if (l) l.push(i); else map.set(k, [i]); }
  for (let i = 0; i < p.length; i += 3) {
    let x = 0, y = 0, z = 0; for (const j of map.get(K[i / 3])) if (n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2] > c) { x += n[j]; y += n[j + 1]; z += n[j + 2]; }
    const l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}

/** Kopuła nieba z chmurami. */
function skyMesh(zenith, horizon, fog, sunDir, { night = false, sun = '#fff1c4', clouds = 0.55 } = {}) {
  const c = v => new THREE.Color(v);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: c(zenith) }, b: { value: c(horizon) }, f: { value: c(fog) }, sc: { value: c(sun) }, sd: { value: sunDir.clone().normalize() }, tN: { value: NOISE }, t: { value: 0 }, night: { value: night ? 1 : 0 }, cl: { value: clouds }, blood: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 a, b, f, sc, sd; uniform sampler2D tN; uniform float t, night, cl, blood; varying vec3 d;
      void main(){ vec3 v = normalize(d); float y = v.y; vec3 c = mix(f, b, smoothstep(-0.02, 0.11, y)); c = mix(c, a, smoothstep(0.06, 0.5, y));
        float s = max(dot(v, sd), 0.0); c += sc * (pow(s, 6.0) * 0.22 + pow(s, 60.0) * 0.5) * (1.0 - night * 0.6);
        float disc = smoothstep(night > 0.5 ? 0.9982 : 0.9972, night > 0.5 ? 0.9985 : 0.9985, s);
        vec2 q = v.xz / (max(y, 0.0) + 0.16); float n = texture2D(tN, q * 0.045 + t * 0.0012).r * 0.65 + texture2D(tN, q * 0.13 - t * 0.002).r * 0.35; float k = smoothstep(1.0 - cl, 1.25 - cl, n) * smoothstep(0.02, 0.2, y);
        vec3 lit = mix(b * 0.75, sc * (night > 0.5 ? 0.35 : 1.15), pow(s, 2.0) * 0.7 + 0.25); c = mix(c, lit, k * (night > 0.5 ? 0.55 : 0.8));
        c += sc * disc * (1.0 - k * 0.8) * (night > 0.5 ? 1.6 : 5.0);
        if (night > 0.5) { vec3 g = floor(v * 190.0); float h = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c += step(0.9972, h) * smoothstep(0.05, 0.3, y) * (1.0 - k) * 1.3; }
        c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.35, 0.22, 0.16) + sc * disc * vec3(1.5, 0.1, 0.05), blood);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
/** Światło otoczenia wyliczone z nieba. */
function skyEnvironment(sky, groundColor) {
  const s = new THREE.Scene(), copy = new THREE.Mesh(sky.geometry, sky.material); s.add(copy);
  const g = new THREE.Mesh(new THREE.CircleGeometry(800, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(groundColor).multiplyScalar(0.6) })); g.rotation.x = -Math.PI / 2; g.position.y = -20; s.add(g);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.03, 1, 2000); pm.dispose(); g.geometry.dispose(); g.material.dispose(); return rt;
}

const FS_VERT = 'varying vec2 uv0; void main(){ uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Efekty końcowe. Włączone przy grafice wysokiej. */
const Post = {
  ok: false, w: 0, h: 0, look: null,
  pass(frag, uniforms) { const u = {}; for (const k in uniforms) u[k] = { value: uniforms[k] }; return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: 'varying vec2 uv0;\n' + frag, uniforms: u, depthTest: false, depthWrite: false }); },
  init() {
    if (this.mesh) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.mesh = new THREE.Mesh(g); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh); this.cam = new THREE.Camera(); const V2 = THREE.Vector2;
    this.mAO = this.pass(`uniform sampler2D tD; uniform mat4 iP; uniform vec2 px; uniform float P11;
      vec3 vp(vec2 u){ float z = texture2D(tD, u).x; vec4 q = iP * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      void main(){ float z0 = texture2D(tD, uv0).x; if (z0 >= 0.99999) { gl_FragColor = vec4(1.0); return; } vec3 p = vp(uv0);
        vec3 dx1 = vp(uv0 + vec2(px.x, 0.0)) - p, dx2 = p - vp(uv0 - vec2(px.x, 0.0)), dy1 = vp(uv0 + vec2(0.0, px.y)) - p, dy2 = p - vp(uv0 - vec2(0.0, px.y));
        vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
        float R = 1.1, rs = R * P11 / -p.z * 0.5, a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, o = 0.0; rs = min(rs, 0.12);
        for (int i = 0; i < 12; i++) { float f = (float(i) + 0.5) / 12.0, a = a0 + float(i) * 2.39996; vec3 v = vp(uv0 + vec2(cos(a) * px.x / px.y, sin(a)) * rs * f) - p; float d2 = dot(v, v); o += max(dot(v, n) - 0.03 * (1.0 - p.z * 0.02), 0.0) / (d2 + 0.02) * smoothstep(R * R * 1.8, 0.0, d2); }
        gl_FragColor = vec4(mix(clamp(1.0 - o * 0.19, 0.0, 1.0), 1.0, smoothstep(60.0, 130.0, -p.z))); }`, { tD: null, iP: new THREE.Matrix4(), px: new V2(), P11: 1 });
    this.mRay = this.pass(`uniform sampler2D tC, tD; uniform vec2 sun; uniform float k; void main(){ vec2 d = (sun - uv0) / 26.0; vec2 u = uv0 + d * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))); vec3 c = vec3(0.0); float w = 1.0; for (int i = 0; i < 26; i++) { if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0 && texture2D(tD, u).x > 0.99999) c += min(texture2D(tC, u).rgb, vec3(3.0)) * w; w *= 0.965; u += d; } gl_FragColor = vec4(c / 26.0 * k * smoothstep(1.3, 0.1, length(sun - uv0)), 1.0); }`, { tC: null, tD: null, sun: new V2(), k: 0 });
    this.mDown = this.pass(`uniform sampler2D tC; uniform vec2 px; uniform float th; void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); c += min(texture2D(tC, uv0 + o * px).rgb, vec3(12.0)); } c *= 0.25; float l = max(c.r, max(c.g, c.b)); c *= th > 0.0 ? max(l - th, 0.0) / max(l, 1e-4) : 1.0; gl_FragColor = vec4(c, 1.0); }`, { tC: null, px: new V2(), th: 0 });
    this.mUp = this.pass(`uniform sampler2D tC, tB; uniform vec2 px; void main(){ vec3 c = texture2D(tB, uv0).rgb * 4.0; c += texture2D(tB, uv0 + px * vec2(1,1)).rgb + texture2D(tB, uv0 + px * vec2(-1,1)).rgb + texture2D(tB, uv0 + px * vec2(1,-1)).rgb + texture2D(tB, uv0 + px * vec2(-1,-1)).rgb; c += 2.0 * (texture2D(tB, uv0 + px * vec2(1,0)).rgb + texture2D(tB, uv0 + px * vec2(-1,0)).rgb + texture2D(tB, uv0 + px * vec2(0,1)).rgb + texture2D(tB, uv0 + px * vec2(0,-1)).rgb); gl_FragColor = vec4(texture2D(tC, uv0).rgb + c / 16.0, 1.0); }`, { tC: null, tB: null, px: new V2() });
    this.mOut = this.pass(`uniform sampler2D tC, tA, tB, tR; uniform vec2 px; uniform vec3 tint, shadow; uniform float t, sat, expo, vig, hurt, speed;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main(){ vec2 q = uv0 - 0.5; vec3 c = texture2D(tC, uv0).rgb; if (speed > 0.01) { vec3 s = c; for (int i = 1; i < 7; i++) s += texture2D(tC, uv0 - q * float(i) * 0.012 * speed).rgb; c = mix(c, s / 7.0, smoothstep(0.12, 0.5, length(q))); }
        float a = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) a += texture2D(tA, uv0 + vec2(x, y) * px * 2.0).r; a /= 9.0;
        c *= mix(vec3(a), vec3(1.0), 0.12); c += texture2D(tB, uv0).rgb * 0.2 + texture2D(tR, uv0).rgb; c *= expo * tint; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat); c = mix(c * shadow, c, smoothstep(0.0, 0.35, l));
        c = aces(c); c = pow(c, vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.28); float v = dot(q, q); c *= 1.0 - v * vig; c = mix(c, vec3(0.45, 0.02, 0.01), hurt * smoothstep(0.08, 0.5, v)); c += (fract(sin(dot(gl_FragCoord.xy + t, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.028; gl_FragColor = vec4(c, 1.0); }`,
      { tC: null, tA: null, tB: null, tR: null, px: new V2(), tint: new THREE.Vector3(1, 1, 1), shadow: new THREE.Vector3(1, 1, 1), t: 0, sat: 1, expo: 1, vig: 0.9, hurt: 0, speed: 0 });
  },
  size() {
    this.init(); const s = renderer.getDrawingBufferSize(new THREE.Vector2()); if (s.x === this.w && s.y === this.h) return; this.w = s.x; this.h = s.y; for (const r of this.all || []) r.dispose();
    const rt = (d, o) => new THREE.WebGLRenderTarget(Math.max(1, s.x / d | 0), Math.max(1, s.y / d | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt(1, { depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(this.main.width, this.main.height, THREE.UnsignedIntType);
    this.ao = rt(2); this.ray = rt(4); this.dn = [2, 4, 8, 16, 32].map(d => rt(d)); this.up = [2, 4, 8, 16].map(d => rt(d)); this.all = [this.main, this.ao, this.ray, ...this.dn, ...this.up];
  },
  run(mat, target, set) { for (const k in set) { const u = mat.uniforms[k]; if (u.value?.isVector2 && Array.isArray(set[k])) u.value.set(...set[k]); else u.value = set[k]; } this.mesh.material = mat; renderer.setRenderTarget(target); renderer.render(this.sc, this.cam); },
  /** look: { sun: Vector3, rays, tint, shadow, sat, expo, vig }, fx: { hurt, speed } */
  render(scene, cam, look, fx = {}) {
    if (this.off || Profile.quality === 'low') { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
    this.size(); renderer.setRenderTarget(this.main); renderer.render(scene, cam); const M = this.main, D = M.depthTexture, C = M.texture, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    this.run(this.mAO, this.ao, { tD: D, iP: cam.projectionMatrixInverse, px: [1 / this.ao.width, 1 / this.ao.height], P11: cam.projectionMatrix.elements[5] });
    const s = look.sun.clone().multiplyScalar(500).add(cam.position), front = cam.getWorldDirection(new THREE.Vector3()).dot(look.sun); s.project(cam);
    this.run(this.mRay, this.ray, { tC: C, tD: D, sun: [s.x * 0.5 + 0.5, s.y * 0.5 + 0.5], k: front > 0 ? look.rays * smooth(0, 0.5, front) : 0 });
    let src = C, sw = this.w, shh = this.h; this.dn.forEach((d, i) => { this.run(this.mDown, d, { tC: src, px: [0.5 / sw, 0.5 / shh].map(v => v * (i ? 1 : 2)), th: i ? 0 : 1 }); src = d.texture; sw = d.width; shh = d.height; });
    for (let i = 3; i >= 0; i--) { const b = i === 3 ? this.dn[4] : this.up[i + 1]; this.run(this.mUp, this.up[i], { tC: this.dn[i].texture, tB: b.texture, px: [1 / b.width, 1 / b.height] }); }
    this.run(this.mOut, null, { tC: C, tA: this.ao.texture, tB: this.up[0].texture, tR: this.ray.texture, px: [1 / this.ao.width, 1 / this.ao.height], tint: look.tint, shadow: look.shadow, t: (performance.now() / 16 | 0) % 997, sat: look.sat, expo: look.expo, vig: look.vig, hurt: fx.hurt || 0, speed: fx.speed || 0 });
    renderer.shadowMap.autoUpdate = sh;
  },
};
const mkLook = (o = {}) => ({ sun: new THREE.Vector3(0, 1, 0), rays: 0.5, tint: new THREE.Vector3(1, 1, 1), shadow: new THREE.Vector3(0.86, 0.92, 1.06), sat: 0.9, expo: 0.9, vig: 1, ...o });
