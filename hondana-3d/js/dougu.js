// 3D講話の本棚：形を作る道具（粘土・木・金・光・ガラスの質感と、形をまとめるしくみ）
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
export { THREE };
export const TIME = { value: 0 };
export const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const PI = Math.PI, sin = Math.sin, cos = Math.cos;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

export const SMALL = matchMedia('(pointer:coarse)').matches; // スマホ・タブレット（メモリーを使いすぎないように）
// むらの元：1点ごとに計算すると重いので、立体の表（32×32×32）を1回だけ作って、それを読む
const MURA = (() => { const N = 32, r = rnd(907), d = new Uint8Array(N * N * N); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return { value: t }; })();
const NOISE = `
uniform highp sampler3D uN;
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/32.).r;}
float fb(vec3 p){return vn(p)*.5+vn(p*2.03)*.25+vn(p*4.1)*.125;}`;

// 質感：手で作った模型のような、ごく細かいむらと、ふちの明るさをつける
function skin(mat, o = {}) {
  const { amp = .16, sc = 5, bump = .25, wood = 0, wind = 0, rim = .12 } = o;
  mat.onBeforeCompile = s => {
    s.uniforms.uT = TIME; s.uniforms.uN = MURA;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vOb=position;
      #ifdef USE_INSTANCING
      vOb+=instanceMatrix[3].xyz*.7;
      #endif
      ${wind ? `float wv=max(0.,position.y)*${wind.toFixed(3)};transformed.x+=sin(uT*1.6+vOb.x*1.3+vOb.z*.9)*wv;transformed.z+=cos(uT*1.3+vOb.x)*wv*.6;` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${wood ? `float gr=fb(vOb*vec3(1.1,9.,9.)+vn(vOb*2.)*1.5);float nz=gr;diffuseColor.rgb*=.72+.62*gr;`
        : `float nz=fb(vOb*${sc.toFixed(2)});diffuseColor.rgb*=1.-${amp.toFixed(3)}*.5+${amp.toFixed(3)}*nz*1.1;`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);float hh=nz*${(bump * .06).toFixed(4)};float hx=dFdx(hh),hy=dFdy(hh);
      vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float det=dot(dpx,r1);
      vec3 gg=sign(det)*(hx*r1+hy*r2);if(abs(det)>1e-9)normal=normalize(abs(det)*normal-gg);if(!(dot(normal,normal)>.01))normal=vec3(0.,0.,1.);}`)
      .replace('#include <opaque_fragment>', `float rm=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);outgoingLight*=1.+rm*${rim.toFixed(3)}*3.;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => JSON.stringify([amp, sc, bump, wood, wind, rim]);
  return mat;
}
const std = (p, o) => skin(new THREE.MeshStandardMaterial({ vertexColors: true, ...p }), o);
export const MAT = {
  c: std({ roughness: .82 }),
  g: std({ roughness: .24, envMapIntensity: 1.1 }, { amp: .06, bump: .05 }),
  m: std({ roughness: .3, metalness: .62, envMapIntensity: 1.7 }, { amp: .12, bump: .12, sc: 9 }),
  w: std({ roughness: .66 }, { wood: 1, bump: .35 }),
  s: std({ roughness: .55 }, { amp: .04, bump: .03, rim: .3 }),
  f: std({ roughness: .8, side: THREE.DoubleSide }, { amp: .3, sc: 6, bump: .5, wind: .018, rim: .25 }),
  h: std({ roughness: .93, side: THREE.DoubleSide }, { amp: .12, sc: 16, bump: .22 }),
  t: std({ roughness: .06, transparent: true, opacity: .34, depthWrite: false, envMapIntensity: 1.6 }, { amp: 0, bump: 0, rim: .8 }),
  l: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.45, 1.4, 1.3) }),
};
export const grassMat = skin(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }), { wind: .35, amp: .5, sc: 1.2, bump: 0 });

// 角の丸い箱
function rbox(w, h, d, r) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r, a = V(0, 0, 0), hs = .5 / 3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    a.set(x - Math.sign(x) * hs, y - Math.sign(y) * hs, z - Math.sign(z) * hs).normalize();
    p.setXYZ(i, bx * Math.sign(x) + a.x * r, by * Math.sign(y) + a.y * r, bz * Math.sign(z) + a.z * r); n.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}
const _c = new THREE.Color(), _c2 = new THREE.Color(), _v = V(0, 0, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const mat4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(V(x, y, z), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)).clone(), V(sx, sy, sz));

// 形をどんどん足して、最後に質感ごとに1つにまとめる
export class K {
  constructor() { this.b = {}; this.m = new THREE.Matrix4(); }
  in(x, y, z, o, fn) { const old = this.m; const s = o.s || 1; this.m = old.clone().multiply(mat4(x, y, z, o.rx, o.ry, o.rz, s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1))); fn(this); this.m = old; return this; }
  // o: rx ry rz 回転 / sx sy sz のび / m 質感 / c2 上の色
  add(g, col, x = 0, y = 0, z = 0, o = {}) {
    const b = this.b[o.m || 'c'] || (this.b[o.m || 'c'] = { p: [], n: [], c: [], i: [] });
    const s = o.s || 1, M = this.m.clone().multiply(mat4(x, y, z, o.rx, o.ry, o.rz, s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1)));
    const N = new THREE.Matrix3().getNormalMatrix(M), P = g.attributes.position, Q = g.attributes.normal, off = b.p.length / 3;
    let y0 = 0, y1 = 1; if (o.c2 !== undefined) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; _c2.set(o.c2); }
    _c.set(col); const cr = _c.r, cg = _c.g, cb = _c.b;
    for (let i = 0; i < P.count; i++) {
      const py = P.getY(i);
      _v.fromBufferAttribute(P, i).applyMatrix4(M); b.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); b.n.push(_v.x, _v.y, _v.z);
      if (o.c2 !== undefined) { const t = (py - y0) / (y1 - y0 || 1); b.c.push(lerp(cr, _c2.r, t), lerp(cg, _c2.g, t), lerp(cb, _c2.b, t)); } else b.c.push(cr, cg, cb);
    }
    const flip = M.determinant() < 0, I = g.index;
    const n = I ? I.count : P.count, at = j => (I ? I.getX(j) : j) + off;
    for (let j = 0; j < n; j += 3) flip ? b.i.push(at(j), at(j + 2), at(j + 1)) : b.i.push(at(j), at(j + 1), at(j + 2));
    g.dispose(); return this;
  }
  // y は いちばん下の高さ
  box(w, h, d, col, x, y = 0, z, o = {}) { const g = rbox(w, h, d, o.r ?? Math.min(.04, w * .2, h * .2, d * .2)); g.translate(0, h / 2, 0); return this.add(g, col, x, y, z, o); }
  cyl(r1, r2, h, col, x, y = 0, z, o = {}) { const g = new THREE.CylinderGeometry(r1, r2, h, o.seg || (Math.max(r1, r2) > .22 ? 40 : 22), 1); g.translate(0, h / 2, 0); return this.add(g, col, x, y, z, o); }
  cone(r, h, col, x, y = 0, z, o = {}) { return this.cyl(.001, r, h, col, x, y, z, o); }
  sph(r, col, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || (r > .2 ? 30 : 20), Math.max(6, Math.round((o.seg || (r > .2 ? 30 : 20)) * .7))), col, x, y, z, o); }
  half(r, col, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, r > .2 ? 34 : 22, r > .2 ? 15 : 10, 0, PI * 2, 0, PI * (o.cut || .5)), col, x, y, z, o); }
  tor(R, r, col, x, y, z, o = {}) { return this.add(new THREE.TorusGeometry(R, r, 10, o.seg || 36, o.arc || PI * 2), col, x, y, z, o); }
  cap(r, l, col, x, y, z, o = {}) { const g = new THREE.CapsuleGeometry(r, l, 5, 12); g.translate(0, l / 2 + r, 0); return this.add(g, col, x, y, z, o); }
  lathe(pts, col, x, y, z, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.seg || 36), col, x, y, z, o); }
  tube(pts, r, col, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), o.n || 24, r, 8, !!o.close), col, 0, 0, 0, o); }
  ext(pts, d, col, x, y, z, o = {}) {
    const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    const bv = o.bv ?? .025; const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelSegments: 2, curveSegments: 14 });
    g.translate(0, 0, -d / 2); return this.add(g, col, x, y, z, o);
  }
  ico(r, col, x, y, z, o = {}) { // ごつごつした石・もこもこした葉
    const g = new THREE.IcosahedronGeometry(r, o.det ?? 2), p = g.attributes.position, R = o.rough ?? .18, k = o.fr || 2.2 / r, sd = o.sd || (x || 0) * 7 + (z || 0) * 3 + (y || 0);
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); const f = 1 + R * (sin(a * k + sd) * cos(b * k * 1.3 + sd * 2) + sin(c * k * 1.7 + sd * .7) * .7); p.setXYZ(i, a * f, b * f, c * f); }
    g.computeVertexNormals(); if (!o.flat) { // なめらかに
      const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, lerp(n.getX(i), _v.x, .7), lerp(n.getY(i), _v.y, .7), lerp(n.getZ(i), _v.z, .7)); }
    }
    return this.add(g, col, x, y, z, o);
  }
  out(shadow = true) {
    const G = new THREE.Group();
    for (const k in this.b) {
      const b = this.b[k], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, MAT[k]); m.castShadow = shadow && k !== 'l' && k !== 't'; m.receiveShadow = k !== 'l' && k !== 't'; if (k === 't') m.renderOrder = 3; G.add(m);
    }
    return G;
  }
}
export const make = fn => { const k = new K(); fn(k); return k.out(); };

// 文字の板
const SERIF = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP","MS PMincho",serif', GOTHIC = '"Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic UI","Noto Sans JP","Meiryo",sans-serif';
const NOHEAD = '、。」』）！？ー…ぁぃぅぇぉっゃゅょァィゥェォッャュョ%％';
export function wrap(g, t, max) {
  const out = [];
  t.split('\n').forEach(l => { let c = ''; for (const ch of l) { if (c && g.measureText(c + ch).width > max && !NOHEAD.includes(ch)) { out.push(c); c = ''; } c += ch; } out.push(c); });
  return out;
}
const SEG = window.Intl && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
function kiri(l) { // ことばの切れ目で分ける（助詞・記号は前のことばにつける）
  const a = []; (SEG ? [...SEG.segment(l)].map(x => x.segment) : [...l]).forEach(t => { const p = a[a.length - 1]; if (p && (/^[ぁ-んー、。，．！？」』）・…]+$/.test(t) && t.length < 5 || /[「『（]$/.test(p) || /^々/.test(t) || /^[おご御]$/.test(p) || /^[一-龠]$/.test(p) && /^[一-龠]/.test(t) || /[一-龠]$/.test(p) && /^[一-龠]([^一-龠]|$)/.test(t) && p.length < 5 || /[一-龠]$/.test(p) && /^[一-龠]/.test(t) && (p + t).length < 5 || /[0-9]$/.test(p) && /^[一-龠]/.test(t))) a[a.length - 1] += t; else a.push(t); }); return a;
}
function gyou(g, text, W) { // なるべく同じ長さの行に
  const fit = (T, w) => { const o = []; let b = ''; for (const t of T) { if (b && g.measureText(b + t).width > w) { o.push(b); b = t; } else b += t; } if (b) o.push(b); return o; };
  return text.split('\n').flatMap(l => { const T = kiri(l); let r = fit(T, W); if (r.length > 1) for (let w = W * .95; w > W * .4; w *= .95) { const q = fit(T, w); if (q.length > r.length || q.some(x => g.measureText(x).width > W)) break; r = q; } return r; });
}
export function textMesh(text, w, h, o = {}) {
  text = String(text).replace(/_/g, '\n');
  const px = Math.round((SMALL ? 1280 : 1536) * Math.min(1, w / Math.max(w, h))), q = px / w, c = document.createElement('canvas'); c.width = px; c.height = Math.round(h * q);
  const g = c.getContext('2d'), W = c.width, H = c.height, pad = (o.pad ?? .08) * Math.min(W, H);
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H); }
  if (o.paper) { for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,90,50,${Math.random() * .05})`; g.fillRect(Math.random() * W, Math.random() * H, Math.random() * 40, 1.5); } }
  g.fillStyle = o.col || '#3a2a1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const font = s => `${o.wt || 700} ${s}px ${o.go ? GOTHIC : SERIF}`;
  if (o.tate) { // たて書き
    const ls = text.split('\n'), mx = Math.max(...ls.map(l => [...l].length)); const fs = Math.min((H - pad * 2) / mx / 1.06, (W - pad * 2) / ls.length / 1.12); g.font = font(fs);
    ls.forEach((l, i) => { const cs = [...l], x = W / 2 + (ls.length - 1) / 2 * fs * 1.2 - i * fs * 1.2, y0 = H / 2 - (cs.length - 1) / 2 * fs * 1.06; cs.forEach((ch, j) => { const y = y0 + j * fs * 1.06; if ('ー（）「」…～―〜'.includes(ch)) { g.save(); g.translate(x, y); g.rotate(PI / 2); g.fillText(ch, 0, 0); g.restore(); } else if ('、。'.includes(ch)) g.fillText(ch, x + fs * .5, y - fs * .45); else g.fillText(ch, x, y); }); });
  } else {
    let fs = Math.min(H * .7, o.max ? o.max * q : 1e9), ls; for (; fs > 10; fs *= .93) { g.font = font(fs); ls = gyou(g, text, W - pad * 2); if (ls.length * fs * 1.28 <= H - pad * 1.6 && ls.every(l => g.measureText(l).width <= W - pad)) break; }
    ls.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (ls.length - 1) / 2) * fs * 1.28));
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.generateMipmaps = true;
  const m = o.glow ? new THREE.MeshBasicMaterial({ map: tx, transparent: !o.bg, color: new THREE.Color(o.glow, o.glow, o.glow) }) : new THREE.MeshStandardMaterial({ map: tx, transparent: !o.bg, roughness: .85, envMapIntensity: .7 });
  const M = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); M.receiveShadow = true; M.userData.own = true; return M;
}
export function dispose(root) {
  root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.userData.own && o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); });
}
