// 木・生けがき・石：枝と葉を計算で作る
import * as THREE from 'three';
import { rng, clamp } from './jimen.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function leafTexture(seed, kind) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(seed);
  for (let k = 0; k < (kind ? 150 : 95); k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * N * .42, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d, s = (kind ? 10 : 15) + r() * 9, t = .45 + .55 * k / 100 * (.7 + r() * .5);
    g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 2.2); g.fillStyle = `rgb(${clamp(150 * t + r() * 50, 0, 255) | 0},${clamp(205 * t, 0, 255) | 0},${clamp(92 * t, 0, 255) | 0})`;
    g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * (kind ? .34 : .62), s, 0); g.quadraticCurveTo(0, s * (kind ? .34 : .62), -s, 0); g.fill(); g.strokeStyle = 'rgba(240,255,200,.25)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore();
  }
  const im = g.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 85; d[i + 1] = 118; d[i + 2] = 50; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function leafMaterial(map, U, sway) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .5, side: THREE.DoubleSide, roughness: .72, vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime; s.uniforms.uSun = U.uSun; s.uniforms.uSunC = U.uSunC;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 vec3 o=instanceMatrix[3].xyz; float ph=o.x*.3+o.z*.2; transformed.xz+=vec2(sin(uTime*1.1+ph+position.y*.6),cos(uTime*.9+ph+position.x))*${sway}*position.y*.12; transformed.y+=sin(uTime*2.3+position.x*3.+position.z*3.+ph)*${sway}*.12;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun,uSunC;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 px=vMapUv*256.; float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); diffuseColor.a*=1.+mip*.32; }')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', 'vec3 sv=normalize((viewMatrix*vec4(uSun,0.)).xyz); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.15,.5)*uSunC*pow(max(0.,dot(normalize(vViewPosition),-sv)),3.)*.10;');
  };
  return m;
}
export function barkTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(9), w = new Float32Array(N * N); for (let i = 0; i < w.length; i++) w[i] = r();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = 0; k < 14; k++) s += w[((y + k) & 255) * N + ((x + (k >> 2)) & 255)]; s = clamp((s / 14 - .5) * 3 + .5, 0, 1); let q = w[((y >> 3) & 255) * N + (x >> 3)] > .93 ? .16 : 0; const v = .16 + s * .30 + q, i = (y * N + x) * 4; d[i] = v * 245; d[i + 1] = v * 232; d[i + 2] = v * 212 + q * 40; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  tube(pts, rad, sides) {
    const base = this.p.length / 3; let prev = V(1, 0, .3), len = 0;
    for (let k = 0; k < pts.length; k++) {
      const t = (pts[k + 1] || pts[k]).clone().sub(pts[k - 1] || pts[k]).normalize(), x = prev.clone().sub(t.clone().multiplyScalar(prev.dot(t))).normalize(), y = t.clone().cross(x); prev = x; if (k) len += pts[k].distanceTo(pts[k - 1]);
      for (let s = 0; s <= sides; s++) { const a = s / sides * 6.28318, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); this.p.push(pts[k].x + n.x * rad[k], pts[k].y + n.y * rad[k], pts[k].z + n.z * rad[k]); this.n.push(n.x, n.y, n.z); this.u.push(s / sides * (rad[0] > .06 ? 2 : 1), len * 1.4); this.c.push(1, 1, 1); }
    }
    const w = sides + 1; for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < sides; s++) { const a = base + k * w + s; this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  }
  card(c, n, size, r, tone) {   // 葉のかたまり1枚
    const f = V(r() - .5, r() - .5, r() - .5).normalize(), x = f.clone().cross(V(r() - .5, r() - .5, r() - .5)).normalize().multiplyScalar(size / 2), y = f.clone().cross(x.clone().normalize()).multiplyScalar(size / 2), b = this.p.length / 3;
    for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(c.x + x.x * a + y.x * d, c.y + x.y * a + y.y * d, c.z + x.z * a + y.z * d); this.n.push(n.x, n.y, n.z); this.u.push((a + 1) / 2, (d + 1) / 2); this.c.push(tone, tone, tone); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  clump(c, rx, ry, n, size, r, low = .32) {
    for (let k = 0; k < n; k++) { const d = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < .01) { k--; continue; } d.normalize(); const q = Math.pow(r(), .45), p = V(c.x + d.x * rx * q, c.y + d.y * ry * q, c.z + d.z * rx * q); this.card(p, d.clone().add(V(0, .35, 0)).normalize(), size * (.75 + r() * .5), r, clamp(low + (1 - low) * (q * .55 + (d.y * .5 + .5) * .5) + (r() - .5) * .16, .2, 1.1)); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
// 庭木：曲がった幹・横に張った枝・玉に刈った葉。lite なら細かさを落とす
export function gardenTree(seed, o, L) {   // L = { max: 枝分かれの回数, cards: 葉の枚数, size: 葉の大きさ }
  const r = rng(seed), wood = new Mesher(), twig = new Mesher(), leaf = new Mesher(), tips = [], lights = [];   // twig = 細い枝（葉のある季節はかかない）
  const grow = (p, d, len, rad, lv) => {
    const n = lv === 0 ? 7 : lv < 3 ? 5 : 2, pts = [p.clone()], rs = [rad]; let q = p.clone(), dir = d.clone();
    for (let k = 1; k <= n; k++) { const j = lv === 0 ? .42 : lv < 3 ? .5 : .28; dir.add(V((r() - .5) * j, (r() - .5) * j * .6 + (lv ? .10 : .03), (r() - .5) * j)).normalize(); q = q.clone().addScaledVector(dir, len / n); pts.push(q); rs.push(rad * (1 - k / n * (lv === 0 ? .42 : .5))); lights.push(q); }
    (lv < 3 ? wood : twig).tube(pts, rs, lv === 0 ? 9 : lv === 1 ? 7 : lv === 2 ? 5 : 3);
    const max = L.max;
    if (lv === 2) tips.push(pts[n]);
    if (lv >= max) return;
    const kids = lv === 0 ? o.limbs : lv === 1 ? 4 : lv === 2 ? 5 : 3 + (r() < .5 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const at = lv === 0 ? (k < 3 ? 2 + k : n - (k % 3)) : 1 + Math.floor(r() * n), b = pts[Math.min(n, at)], a = (k / kids + r() * .22) * 6.283, side = V(Math.cos(a), 0, Math.sin(a)), up = lv === 0 ? .42 + r() * .45 : .3 + r() * .3;
      const nd = dir.clone().multiplyScalar(lv < 2 ? .35 : .75).add(side.multiplyScalar(lv < 3 ? .85 : .6)).add(V(0, up, 0)).normalize();
      grow(b, nd, len * (lv === 0 ? .85 + r() * .35 : lv < 3 ? .5 + r() * .18 : .62), rs[Math.min(n, at)] * (lv === 0 ? .62 : .55), lv + 1);
    }
  };
  grow(V(0, -.25, 0), V(o.lean, 1, o.lean * .3).normalize(), o.h * .40, o.rad, 0);
  for (const t of tips) leaf.clump(t.clone().add(V(0, .12, 0)), o.cl * (.8 + r() * .4), o.cl * .62, L.cards, L.size, r);
  return { wood: wood.geo(), twig: twig.geo(), leaf: leaf.geo(), lights };
}
export function bigTree(seed, lite) {   // 林の大きな木
  const r = rng(seed), wood = new Mesher(), leaf = new Mesher();
  wood.tube([V(0, -.3, 0), V(.1, 2, .1), V(-.1, 5, .1), V(.1, 7, 0)], [.28, .22, .15, .07], 6);
  for (let k = 0; k < 11; k++) { const a = r() * 6.283, y = 2.6 + k / 11 * 5.6, q = (1 - Math.pow(k / 11, 2)) * 1.9 + .3; leaf.clump(V(Math.cos(a) * q, y, Math.sin(a) * q), 1.7, 1.3, lite ? 14 : 26, 1.25, r, .22); }
  return { wood: wood.geo(), leaf: leaf.geo() };
}
export function hedge(seed, lite) {     // 丸い頭の円柱（写真3の木）
  const r = rng(seed), leaf = new Mesher(), n = lite ? 170 : 420, H = 3.6;
  const prof = y => y < 2.5 ? .80 - .05 * (y / 2.5) : .75 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 2.5) / 1.12, 2)));
  for (let k = 0; k < n; k++) { const y = .05 + Math.pow(r(), .9) * (H - .05), a = r() * 6.283, q = prof(y) + (r() - .5) * .06; leaf.card(V(Math.cos(a) * q, y, Math.sin(a) * q), V(Math.cos(a), y > 2.5 ? (y - 2.3) * 1.2 : .15, Math.sin(a)).normalize(), lite ? .5 : .36, r, .5 + .4 * r() + y * .05); }
  const pts = []; for (let k = 0; k <= 14; k++) { const y = k / 14 * H; pts.push(new THREE.Vector2(Math.max(.001, prof(y) - .06), y)); }
  return { core: new THREE.LatheGeometry(pts, 14), leaf: leaf.geo() };
}
export function rock(seed) {
  const g = new THREE.SphereGeometry(1, 44, 30), p = g.attributes.position, r = rng(seed), k = Array.from({ length: 9 }, () => [V(r() - .5, r() - .5, r() - .5).normalize(), .74 + r() * .2]);
  for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); for (const [n, d] of k) { const q = v.dot(n); if (q > d) v.addScaledVector(n, (d - q) * .85); } v.multiplyScalar(1 + Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * .035); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
