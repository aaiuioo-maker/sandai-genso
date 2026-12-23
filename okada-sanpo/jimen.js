// 地面：道のぬり分け・丘の高さ・石や芝の細かい絵
import * as THREE from 'three';
import * as S from './sekkei.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// なめらかな線（通る点を丸くつなぐ）
export function curve(pts, step = 4) {
  if (pts.length < 3) return pts;
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
  return c.getSpacedPoints(Math.max(4, Math.round(c.getLength() / step))).map(v => [v.x, v.z]);
}
const line = (g, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); };
const poly = (g, p) => { line(g, p); g.closePath(); g.fill(); };
function disk(g, d) { g.beginPath(); if (d.length > 3) { g.moveTo(d[0], d[1]); g.arc(d[0], d[1], d[2], d[3] * Math.PI / 180, d[4] * Math.PI / 180); } else g.arc(d[0], d[1], d[2], 0, 7); g.fill(); }

export function drawGround(g, col) {   // col: {s,a,g}
  g.lineCap = 'butt'; g.lineJoin = 'round';
  const roads = S.ROADS.map(r => ({ ...r, c: curve(r.p) }));
  const pr = S.PLAZA.r / S.K;
  if (col.g) {
    for (let k = 0; k < 3; k++) {     // 少しぼかして、ふちの線が出るようにする
      g.strokeStyle = g.fillStyle = col.g;
      for (const r of roads) if (r.g) { g.lineWidth = r.w + r.g * 2 + (k - 1) * .9; line(g, r.c); g.stroke(); }
    }
    g.lineWidth = 3;
  }
  if (col.a) { g.strokeStyle = g.fillStyle = col.a; for (const r of roads) if (r.t === 'a') { g.lineWidth = r.w; line(g, r.c); g.stroke(); } S.ASPHALT.forEach(p => poly(g, p)); }
  if (col.s) { g.strokeStyle = g.fillStyle = col.s; for (const r of roads) if (r.t === 's') { g.lineWidth = r.w; line(g, r.c); g.stroke(); } S.STONE.forEach(p => poly(g, p)); S.DISKS.forEach(d => disk(g, d)); disk(g, [S.PLAZA.x, S.PLAZA.y, pr]); }
}
export function buildingPolys(m = 0) {   // 見取り図の座標。m = 外にふくらませる量（m）
  const k = S.K, H = S.HALL, a = [], r = (H.R - H.arcIn + m) / k, o = (H.straight - m) / k;
  a.push([H.x - o, H.y + o]);
  for (let i = 0; i <= 40; i++) { const f = Math.PI - (Math.PI / 2) * i / 40; a.push([Math.min(H.x - o, H.x + Math.cos(f) * r), Math.max(H.y + o, H.y + Math.sin(f) * r)]); }
  const circ = c => Array.from({ length: 40 }, (_, i) => [c[0] + Math.cos(i / 40 * 6.2832) * (c[2] - 1.2 + m) / k, c[1] + Math.sin(i / 40 * 6.2832) * (c[2] - 1.2 + m) / k]);
  const n = m / k, box = b => [[b[0] - n, b[1] - n], [b[2] + n, b[1] - n], [b[2] + n, b[3] + n], [b[0] - n, b[3] + n]];
  const grow = p => { const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length; return p.map(q => { const d = Math.hypot(q[0] - cx, q[1] - cy); return [cx + (q[0] - cx) * (d + n * 1.3) / d, cy + (q[1] - cy) * (d + n * 1.3) / d]; }); };
  return { hall: a, art: S.ART.map(circ), artLink: grow(S.ART_LINK), world: S.WORLD.map(circ), worldLink: grow(S.WORLD_LINK), semi: S.SEMI.map(box), ware: [grow(S.WARE), grow(S.WARE2)] };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function raster(w, h, fn) {      // 見取り図の座標でかいて、赤の値をもらう
  const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.setTransform(w / (S.DOM.x1 - S.DOM.x0), 0, 0, h / (S.DOM.y1 - S.DOM.y0), 0, 0);
  g.translate(-S.DOM.x0, -S.DOM.y0); fn(g);
  const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h);
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4];
  return o;
}
// 一番近い所までの距離（Felzenszwalb）
export function edt(src, w, h, on) {
  const INF = 1e9, f = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float32Array(n + 1), t = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = on(src[i]) ? 0 : INF;
  const pass = (len, get, set) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) { let s; do { const p = v[k]; s = ((get(q) + q * q) - (get(p) + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const p = v[k]; t[q] = (q - p) * (q - p) + get(p); }
    for (let q = 0; q < len; q++) set(q, t[q]);
  };
  for (let x = 0; x < w; x++) pass(h, q => f[q * w + x], (q, a) => { f[q * w + x] = a; });
  for (let y = 0; y < h; y++) pass(w, q => f[y * w + q], (q, a) => { f[y * w + q] = a; });
  for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]);
  return f;
}
function blur(a, w, h, r) {
  const b = new Float32Array(a.length);
  for (let n = 0; n < 2; n++) {
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[y * w + x] = s / (2 * r + 1); s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
  }
  return a;
}
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g; };

// ---------- 丘の高さ ----------
export const GW = Math.round(S.W), GH = Math.round(S.D);
export function makeHeights() {
  const B = buildingPolys(1.2), all = [B.hall, ...B.art, B.artLink, ...B.world, B.worldLink, ...B.semi, ...B.ware];
  const hard = raster(GW, GH, g => { g.fillStyle = '#fff'; g.fillRect(S.DOM.x0, S.DOM.y0, 9999, 9999); g.fillStyle = '#000'; poly(g, S.SITE); drawGround(g, { s: '#fff', a: '#fff', g: '#fff' }); g.fillStyle = '#fff'; all.forEach(p => poly(g, p)); });
  const d = edt(hard, GW, GH, v => v > 100), b = blur(d.slice(), GW, GH, 3), h = new Float32Array(GW * GH);
  const PX = (S.PLAZA.x - S.OX) * S.K, PZ = (S.PLAZA.y - S.OY) * S.K;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, px = S.DOM.x0 + (x + .5) / S.K, py = S.DOM.y0 + (y + .5) / S.K;
    let amp = 5.0 + (vnoise(px / 95, py / 95) - .5) * 3.2;
    amp *= 1 - .62 * smooth(1080, 1230, px); amp *= 1 - .6 * smooth(930, 1000, py) * smooth(500, 545, px); amp *= 1 + .35 * smooth(960, 1100, py) * (1 - smooth(430, 520, px));
    if (py < 330 && px > 580) amp *= .4;
    amp *= 1 - .52 * smooth(560, 660, px) * smooth(640, 720, py) * (1 - smooth(900, 930, py));   // セミナーハウスの前の丘は低め（写真4でホールの壁が見える高さ）
    let v = d[i] < .5 ? 0 : amp * (1 - Math.exp(-Math.max(0, b[i] - 1.3) / 8)) * smooth(1, 4.5, d[i]);
    const wx = S.X0 + x + .5, wz = S.Z0 + y + .5, r = Math.hypot(wx - PX, wz - PZ), an = Math.atan2(wz - PZ, wx - PX) * 180 / Math.PI;   // 円い広場の石の壁のうしろは高くする
    const w = (an + 360) % 360, sec = smooth(163, 178, w) * (1 - smooth(276, 288, w));
    if (sec > 0 && r > 17 && r < 40) v = Math.max(v, 1.25 * smooth(17.1, 18.3, r) * sec * (d[i] < .5 ? 0 : 1)) ;
    h[i] = v;
  }
  return { h: blur(h, GW, GH, 1), d };
}
export function sampler(a, w, h, cell) {
  return (x, z) => { const u = clamp((x - S.X0) / cell - .5, 0, w - 1.001), v = clamp((z - S.Z0) / cell - .5, 0, h - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * w + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + w] * (1 - f) + a[k + w + 1] * f) * g; };
}

// ---------- 石・アスファルト・砂利・芝の細かい絵（6枚重ね） ----------
export function detailTextures(N) {
  const m = N - 1, alb = new Uint8Array(N * N * 4 * 6), nor = new Uint8Array(N * N * 4 * 6), R = rng(7);
  const wh = new Float32Array(N * N); for (let i = 0; i < wh.length; i++) wh[i] = R();
  const lat = (p, s) => { const t = new Float32Array(p * p), r = rng(s); for (let i = 0; i < t.length; i++) t[i] = r(); return t; };
  const F = new Float32Array(N * N); let am = .5;
  for (let p = 4, o = 0; p <= N / 4 && o < 7; p *= 2, o++, am *= .55) { const t = lat(p, 40 + o), q = p / N; for (let y = 0; y < N; y++) { const v = y * q, j = v | 0; let g = v - j; g = g * g * (3 - 2 * g); const j0 = j * p, j1 = ((j + 1) % p) * p; for (let x = 0; x < N; x++) { const u = x * q, i = u | 0; let f = u - i; f = f * f * (3 - 2 * f); const i1 = (i + 1) % p; F[y * N + x] += am * ((t[j0 + i] * (1 - f) + t[j0 + i1] * f) * (1 - g) + (t[j1 + i] * (1 - f) + t[j1 + i1] * f) * g - .5); } } }
  const soft = (x, y) => (wh[(y & m) * N + (x & m)] * 2 + wh[(y & m) * N + ((x + 1) & m)] + wh[((y + 1) & m) * N + (x & m)]) / 4;
  const H = new Float32Array(N * N);
  const put = (L, fn, bump) => {
    const o = L * N * N * 4, c = [0, 0, 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, h = fn(x, y, i, c); H[i] = h; const k = o + i * 4; alb[k] = clamp(c[0], 0, 1) * 255; alb[k + 1] = clamp(c[1], 0, 1) * 255; alb[k + 2] = clamp(c[2], 0, 1) * 255; alb[k + 3] = clamp(h, 0, 1) * 255; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + ((x + 1) & m)] - H[y * N + ((x - 1) & m)]) * bump, dy = (H[((y + 1) & m) * N + x] - H[((y - 1) & m) * N + x]) * bump, l = 1 / Math.hypot(dx, dy, 1), k = o + i * 4; nor[k] = (-dx * l * .5 + .5) * 255; nor[k + 1] = (-dy * l * .5 + .5) * 255; nor[k + 2] = 255; nor[k + 3] = 255; }
  };
  const q = N / 1024;
  // 0 石だたみ（3.2m に 8×8 枚）
  put(0, (x, y, i, c) => { const s = N / 8, tx = x / s | 0, ty = y / s | 0, ex = Math.min(x % s, s - x % s), ey = Math.min(y % s, s - y % s), e = Math.min(ex, ey) / q, j = smooth(1.2, 4.2, e + soft(x, y) * 1.4 - .7), r = hash(tx + 3, ty + 9), v = (.50 + (r - .5) * .09 + F[i] * .16 + (soft(x, y) - .5) * .16) * (.42 + .58 * j); c[0] = v * 1.03; c[1] = v; c[2] = v * .94; return .15 + .6 * j + F[i] * .12 + soft(x, y) * .1; }, 2.2 / q * .6);
  // 1 みかげ石（つぎ目なし）
  put(1, (x, y, i, c) => { const a = soft(x, y), b = wh[((y >> 1) & m) * N + ((x >> 1) & m)], v = .36 + (a - .5) * .22 + (b > .86 ? .13 : b < .12 ? -.14 : 0) + F[i] * .12; c[0] = v * 1.01; c[1] = v; c[2] = v * .985; return .5 + (a - .5) * .3; }, 1.1);
  // 2 アスファルト
  put(2, (x, y, i, c) => { const a = soft(x, y), b = wh[((y >> 1) & m) * N + ((x >> 1) & m)], v = .105 + (a - .5) * .07 + (b > .9 ? .07 : 0) + F[i] * .012; c[0] = v; c[1] = v * 1.01; c[2] = v * 1.04; return .5 + (b - .5) * .5 + (a - .5) * .3; }, 1.4);
  // 3 砂利（1.6m に 36×36 つぶ）
  { const C = 36, px = lat(C, 81), py = lat(C, 82), pr = lat(C, 83), s = C / N;
    put(3, (x, y, i, c) => { const u = x * s, v = y * s, iu = Math.floor(u), iv = Math.floor(v); let d1 = 9, d2 = 9, id = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = ((iv + b + C) % C) * C + ((iu + a + C) % C), dx = iu + a + .15 + px[k] * .7 - u, dy = iv + b + .15 + py[k] * .7 - v, d = dx * dx * (.7 + pr[k] * .6) + dy * dy; if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d; } const e = smooth(0, .34, Math.sqrt(d2) - Math.sqrt(d1)), t = (.30 + pr[id] * .26 + (soft(x, y) - .5) * .08) * (.22 + .78 * e); c[0] = t * .97; c[1] = t; c[2] = t * 1.05; return e * (.6 + pr[id] * .4); }, 5 * q); }
  // 4 芝（2m）：白黒でかいて、色はあとでつける
  { const cv = canvas(N, N), g = cv.getContext('2d', { willReadFrequently: true }), r = rng(5); g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
    for (let k = 0; k < 26000; k++) { const x = r() * N, y = r() * N, a = r() * 6.283, l = (9 + r() * 20) * q, t = 60 + (k / 26000) * 90 + r() * 70 | 0; g.strokeStyle = `rgb(${t},${t},${t})`; g.lineWidth = (1 + r() * 1.5) * q; for (const ox of [0, x < 40 * q ? N : x > N - 40 * q ? -N : 0]) for (const oy of [0, y < 40 * q ? N : y > N - 40 * q ? -N : 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a + .5) * l, y + oy + Math.sin(a + .5) * l); g.stroke(); if (!oy) continue; } }
    const p = g.getImageData(0, 0, N, N).data; put(4, (x, y, i, c) => { const v = p[i * 4] / 255 + F[i] * .22; c[0] = c[1] = c[2] = v; return v; }, 2.2 * q); }
  // 5 れんが（建物用、1.2m に 4×16 段）
  put(5, (x, y, i, c) => { const sh = N / 16, sw = N / 4, row = y / sh | 0, xx = (x + (row & 1) * sw / 2) % N, col = xx / sw | 0, e = Math.min(Math.min(xx % sw, sw - xx % sw), Math.min(y % sh, sh - y % sh)) / q, j = smooth(1.5, 5, e), v = (.60 + (hash(col + 20, row) - .5) * .09 + F[i] * .1 + (soft(x, y) - .5) * .05) * (.72 + .28 * j); c[0] = v * 1.03; c[1] = v * .985; c[2] = v * .90; return .2 + .6 * j + F[i] * .1; }, 1.6 / q * .6);
  const mk = d => { const t = new THREE.DataArrayTexture(d, N, N, 6); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 12; t.needsUpdate = true; return t; };
  const flat = (L, src) => { const t = new THREE.DataTexture(src.slice(L * N * N * 4, (L + 1) * N * N * 4), N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; const d = t.image.data; for (let i = 3; i < d.length; i += 4) d[i] = 255; t.needsUpdate = true; return t; };
  const nf = L => { const t = flat(L, nor), d = t.image.data; return t; };
  return { alb: mk(alb), nor: mk(nor), brick: flat(5, alb), brickN: nf(5), granite: flat(1, alb), graniteN: nf(1) };
}

// ---------- 地面の材料 ----------
export const GLSL_GRASS = `
uniform sampler2D uTint; uniform sampler2D uNoise; uniform vec3 uGrassA, uGrassB, uGrassC; uniform vec4 uDom;
vec3 grassCol(vec2 w){
  float a=texture2D(uNoise,w*.0061).r, b=texture2D(uNoise,w*.031+.3).g, c=texture2D(uNoise,w*.13+.7).r, e=texture2D(uNoise,w*.71).g;
  vec3 k=mix(uGrassA,uGrassB,smoothstep(.36,.66,a*.6+b*.4));
  k=mix(k,uGrassC,smoothstep(.56,.8,b*.55+c*.45)*.65);
  vec3 t=texture2D(uTint,(w-uDom.xy)/uDom.zw).rgb; return k*(.60+.42*c+.42*e)*t*t;
}`;
export function groundMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;
varying vec3 vW; varying vec3 vWN; uniform sampler2DArray uAlb, uNor; uniform sampler2D uMask, uAux; uniform vec3 uPlaza; uniform float uNight, uWet; uniform vec3 uGlow;
${GLSL_GRASS}
float gRough; vec2 gN; float gAO; vec3 gE;
float cut(float v){ float w=max(fwidth(v)*.75,.03); return smoothstep(.5-w,.5+w,v); }`)
      .replace('#include <map_fragment>', `
vec2 w=vW.xz, muv=(w-uDom.xy)/uDom.zw; vec3 mk=texture2D(uMask,muv).rgb; vec4 ax=texture2D(uAux,muv);
float n1=texture2D(uNoise,w*.017).r, n2=texture2D(uNoise,w*.23).g;
float kg=cut(mk.b), ka=cut(mk.g), ks=cut(mk.r); vec3 col=vec3(0.); gN=vec2(0.); gRough=.96;
if(max(kg,max(ka,ks))<.995){ vec3 g0=texture(uAlb,vec3(w/1.7,4.)).rgb, g1=texture(uAlb,vec3(w.yx/4.3+.37,4.)).rgb; col=grassCol(w)*(.25+1.7*g0.r*(.45+g1.r*1.2)); gN=(texture(uNor,vec3(w/1.7,4.)).xy-.5)*1.5; }
if(mk.b>.02){ vec4 c=texture(uAlb,vec3(w/1.5,3.)); col=mix(col,c.rgb*1.05,kg); gN=mix(gN,(texture(uNor,vec3(w/1.5,3.)).xy-.5)*2.2,kg); gRough=mix(gRough,.8,kg);
  float fw=max(fwidth(mk.b),.01), cb=smoothstep(.10,.10+fw,mk.b)*(1.-smoothstep(.80,.80+fw,mk.b))*(1.-ks); vec3 cc=texture(uAlb,vec3(w/1.3,1.)).rgb*1.5; col=mix(col,cc,cb); gN*=1.-cb*.8; }
if(mk.g>.02){ vec3 c=texture(uAlb,vec3(w/1.1,2.)).rgb*(.94+.12*n1)*(.98+.04*n2); col=mix(col,c,ka); gN=mix(gN,(texture(uNor,vec3(w/1.1,2.)).xy-.5)*1.2,ka); gRough=mix(gRough,.86-.28*uWet*n1,ka); }
if(mk.r>.02){ vec3 c=texture(uAlb,vec3(w/2.2,0.)).rgb*(.88+.26*n1)*(.94+.14*n2); vec2 nn=(texture(uNor,vec3(w/2.2,0.)).xy-.5)*1.5; float rr=.78;
  vec2 pd=w-uPlaza.xy; float r=length(pd);
  if(r<uPlaza.z+1.){ float an=atan(pd.y,pd.x), ring=r/.92, id=floor(ring), seg=max(4.,floor(id*4.6)), as=(an/6.28318+.5+fract(id*.37))*seg;
    float jr=abs(fract(ring)-.5)*.92, fr=max(fwidth(ring)*.92,.003), js=(.5-abs(fract(as)-.5))*6.28318*r/seg, j1=(.46-jr), fj=fr*1.2;
    float j=min(smoothstep(.006,.006+fj,j1),mix(smoothstep(.006,.006+fj,js),1.,smoothstep(.02,.12,fj))); j=mix(j,1.,smoothstep(.1,.5,fr));
    float h=fract(sin(dot(vec2(id,floor(as)),vec2(12.99,78.23)))*43758.5); vec3 gr=texture(uAlb,vec3(w/1.3,1.)).rgb*(.80+.42*h)*(.92+.16*n1);
    float kp=smoothstep(uPlaza.z+.02,uPlaza.z-.02,r); c=mix(c,gr*(.35+.65*j),kp); nn=mix(nn,(texture(uNor,vec3(w/1.3,1.)).xy-.5)*.8,kp); rr=mix(rr,.62,kp); }
  col=mix(col,c,ks); gN=mix(gN,nn,ks); gRough=mix(gRough,rr-.32*uWet*(.5+n1),ks); }
gAO=ax.r; float dist=length(vViewPosition); gN*=mix(1.,.35,smoothstep(12.,70.,dist));
diffuseColor.rgb=col*mix(.55,1.,gAO);
gE=uGlow*uNight*col*pow(ax.g,2.2)*mix(.5,1.,gAO);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(normalize(vWN)+vec3(gN.x,0.,gN.y)),0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*.8;');
  };
  return m;
}
export function noiseTexture(n = 256) {
  const d = new Uint8Array(n * n * 4), lat = [];
  for (let c = 0; c < 2; c++) { const f = new Float32Array(n * n); let a = .5, sum = 0; for (let p = 4, o = 0; o < 6; p *= 2, o++, a *= .55) { const t = new Float32Array(p * p), r = rng(200 + o + c * 50); for (let i = 0; i < t.length; i++) t[i] = r(); sum += a; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x * p / n, v = y * p / n, i = u | 0, j = v | 0; let s = u - i, g = v - j; s = s * s * (3 - 2 * s); g = g * g * (3 - 2 * g); const i1 = (i + 1) % p, j1 = (j + 1) % p; f[y * n + x] += a * ((t[j * p + i] * (1 - s) + t[j * p + i1] * s) * (1 - g) + (t[j1 * p + i] * (1 - s) + t[j1 * p + i1] * s) * g); } } lat.push(f.map(v => clamp((v / sum - .5) * 1.7 + .5, 0, 1))); }
  for (let i = 0; i < n * n; i++) { d[i * 4] = lat[0][i] * 255; d[i * 4 + 1] = lat[1][i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function maskTexture(w) {
  const h = Math.round(w * S.D / S.W), c = canvas(w, h), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.setTransform(w / (S.DOM.x1 - S.DOM.x0), 0, 0, h / (S.DOM.y1 - S.DOM.y0), 0, 0); g.translate(-S.DOM.x0, -S.DOM.y0); g.globalCompositeOperation = 'lighter'; drawGround(g, { s: '#f00', a: '#0f0', g: '#000055' });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 12; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// 畑の色（敷地の芝は白のまま）
export function tintTexture() {
  const w = 1024, h = Math.round(w * S.D / S.W), c = canvas(w, h), g = c.getContext('2d'), r = rng(3); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.setTransform(w / (S.DOM.x1 - S.DOM.x0), 0, 0, h / (S.DOM.y1 - S.DOM.y0), 0, 0);
  const cols = ['#ffe9a8', '#fff0b0', '#e6f5b0', '#d8f0a8', '#ffdc9a', '#f2ffc0'];
  for (let y = -40; y < 1700; y += 118) for (let x = -60; x < 2050; x += 176) { g.fillStyle = cols[r() * cols.length | 0]; g.fillRect(x, y, 172, 114); g.fillStyle = '#c8b890'; g.fillRect(x + 172, y, 4, 118); g.fillRect(x, y + 114, 176, 4); }
  g.fillStyle = '#fff'; poly(g, S.SITE); g.lineWidth = 40; g.strokeStyle = '#fff'; g.lineJoin = 'round'; line(g, [...S.SITE, S.SITE[0]]); g.stroke();
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}
