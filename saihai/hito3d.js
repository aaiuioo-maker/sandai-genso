// 立体の選手：体の形を計算で作り（ファイルは使わない）、関節で動かす
// 選手から見た向き：y=上、+z=正面、+x=選手の左手がわ。大きさはメートル
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
export { T };
const V = (x, y, z) => new T.Vector3(x, y, z), cl = x => Math.max(0, Math.min(1, x)), sm = (x, a, b) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;

// ---------- 形：「表面までの距離」の式を組み合わせ、そこから網の目を作る ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz); return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b; };
function cone(x, y, z, a, b, r1, r2, sx = 1, sz = 1) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = cl((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot((px - dx * t) / sx, py - dy * t, (pz - dz * t) / sz) - mix(r1, r2, t); }
function net(f, lo, hi, h) { // サーフェスネット
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [X, Y, Z] = n, d = new Float32Array(X * Y * Z), id = (i, j, k) => i + X * (j + Y * k);
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) d[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const vi = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { v[q] = d[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) m++; } if (!m || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, c = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); sx += mix(a & 1, b & 1, t); sy += mix(a >> 1 & 1, b >> 1 & 1, t); sz += mix(a >> 2, b >> 2, t); c++; }
    vi[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h);
  }
  const quad = (a, b, c, e, s) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (s) idx.push(a, b, c, a, c, e); else idx.push(a, c, b, a, e, c); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const s = d[id(i, j, k)] < 0;
    if (s !== d[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s);
    if (s !== d[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s);
    if (s !== d[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s); }
  const nor = [], e = h * .4; for (let q = 0; q < pos.length; q += 3) { const [x, y, z] = [pos[q], pos[q + 1], pos[q + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; nor.push(a / l, b / l, c / l); }
  return { pos, nor, idx };
}

// ---------- 休んでいる形（両うでを斜め下に広げて立つ） ----------
const AX = .766, AY = -.643, SH = [.19, 1.465, -.005], arm = s => [SH[0] + AX * s, SH[1] + AY * s, SH[2]];
const L1 = .285, L2 = .265, EL = arm(L1), WR = arm(L1 + L2), HIP = [.095, .945, 0], KN = [.108, .515, .012], AN = [.112, .088, -.012];
const armS = (x, y) => (x - SH[0]) * AX + (y - SH[1]) * AY;
function torso(x, y, z) {
  let d = ell(x, y, z, 0, 1.33, .006, .172, .19, .112); d = smin(d, ell(x, y, z, .075, 1.375, .05, .1, .085, .066), .06); // 胸
  d = smin(d, ell(x, y, z, 0, 1.12, .004, .148, .2, .1), .1); d = smin(d, ell(x, y, z, 0, .975, -.006, .162, .11, .113), .07); d = smin(d, ell(x, y, z, .065, .945, -.05, .085, .09, .08), .05);
  d = smin(d, cone(x, y, z, [.03, 1.5, -.012], [.16, 1.465, -.012], .052, .06), .07); return smin(d, cone(x, y, z, [0, 1.47, -.008], [0, 1.56, 0], .062, .052), .05);
}
function legF(x, y, z) { let d = cone(x, y, z, [.092, .93, 0], [.107, .53, .008], .1, .071, .94, 1.06); d = smin(d, cone(x, y, z, [.107, .53, .008], [.111, .3, -.012], .07, .066, 1, 1.05), .05); d = smin(d, ell(x, y, z, .106, .52, .03, .056, .07, .055), .04); // ふくらはぎと、くつ
  d = smin(d, cone(x, y, z, [.111, .33, -.018], [.112, .1, -.012], .057, .038), .025); return d; }
const shoe = (x, y, z) => { let d = cone(x, y, z, [.112, .047, -.035], [.122, .04, .13], .045, .042, 1, 1); d = smin(d, ell(x, y, z, .112, .075, .01, .043, .05, .07), .04); return Math.max(d, .006 - y); };
const armF = (x, y, z) => { const s = armS(x, y); let d = cone(x, y, z, arm(-.02), arm(.2), .071, .069); d = Math.max(d, s - .215); // そで
  let e = cone(x, y, z, arm(.12), arm(L1), .052, .044); e = smin(e, cone(x, y, z, arm(L1), arm(L1 + .09), .044, .047), .03); e = smin(e, cone(x, y, z, arm(L1 + .08), arm(L1 + L2), .046, .029), .03); return smin(d, e, .008); };
const bodyF = (x, y, z) => { x = Math.abs(x); return Math.min(smin(smin(torso(x, y, z), legF(x, y, z), .035), armF(x, y, z), .05), shoe(x, y, z)); };
const headF = (x, y, z) => { x = Math.abs(x); let d = ell(x, y, z, 0, 1.728, -.012, .077, .096, .098); d = smin(d, ell(x, y, z, 0, 1.672, .02, .061, .07, .068), .045); // 頭・顔
  d = smin(d, cone(x, y, z, [.056, 1.655, -.002], [.02, 1.612, .052], .014, .015), .032); d = smin(d, ell(x, y, z, 0, 1.609, .066, .021, .015, .017), .028); // あごの線・あご先
  d = smin(d, ell(x, y, z, .045, 1.672, .054, .02, .016, .016), .034); d = smin(d, ell(x, y, z, .028, 1.7125, .073, .025, .007, .013), .016); // ほお骨・まゆの高まり
  d = -smin(-d, ell(x, y, z, .031, 1.693, .1, .018, .011, .017), .013); d = smin(d, ell(x, y, z, .031, 1.694, .0705, .0165, .0118, .0145), .004); // 目のくぼみと、まぶた
  d = smin(d, cone(x, y, z, [0, 1.706, .081], [0, 1.674, .1], .0062, .0085), .016); d = smin(d, ell(x, y, z, 0, 1.6685, .1005, .0095, .0078, .0095), .008); d = smin(d, ell(x, y, z, .0115, 1.6655, .0905, .0062, .0058, .0085), .006); // 鼻すじ・鼻先・小鼻
  d = smin(d, ell(x, y, z, 0, 1.638, .0795, .0215, .0055, .0092), .01); d = smin(d, ell(x, y, z, 0, 1.6285, .0785, .0175, .0062, .0088), .01); // 上くちびる・下くちびる
  d = smin(d, ell(x, y, z, .078, 1.688, -.01, .008, .031, .019), .006); d = -smin(-d, ell(x, y, z, .0885, 1.69, -.004, .0055, .02, .0105), .004); return smin(d, cone(x, y, z, [0, 1.5, -.008], [0, 1.63, -.008], .055, .05), .026); };
const capF = (x, y, z) => { x = Math.abs(x); const q = Math.pow(Math.pow(x / .0895, 2.3) + Math.pow(Math.max(0, y - 1.725) / .103, 2.3) + Math.pow(Math.abs(z + .012) / .1085, 2.3), 1 / 2.3); let d = (q - 1) * .095; d = Math.max(d, 1.7215 + z * .07 - y); // 帽子
  const v = Math.max(Math.abs(y - (1.7335 - Math.max(0, z - .08) * .26 - x * x * 2.4)) - .0046, (Math.hypot(x / .084, (z - .082) / .1) - 1) * .085); return smin(d, Math.max(v, .045 - z), .006); };
const helF = (x, y, z) => { const ax = Math.abs(x); let d = ell(ax, y, z, 0, 1.732, -.013, .1015, .114, .119); d = Math.max(d, 1.722 + z * .08 - y); d = Math.min(d, Math.max(ell(ax, y, z, .01, 1.715, -.02, .0935, .1, .088), Math.max(1.632 - y, z - .03), .07 - ax)); const v = Math.max(Math.abs(y - (1.735 - Math.max(0, z - .09) * .25 - ax * ax * 2.2)) - .006, Math.hypot(ax / .09, (z - .09) / .1) * .09 - .09); return Math.min(d, Math.max(v, .05 - z)); };
function fistF(x, y, z) { // 手を少しにぎった形。s=うでの向き、u=手の甲と反対、z=指のならび
  const s = armS(x, y) - (L1 + L2), u = (x - SH[0]) * -AY + (y - SH[1]) * AX; let d = ell(s, u, z, .045, 0, 0, .046, .021, .04); d = smin(d, cone(s, u, z, [-.02, 0, 0], [.03, 0, 0], .026, .028), .02);
  for (let i = 0; i < 4; i++) { const q = -.03 + i * .02; d = smin(d, cone(s, u, z, [.08, .004, q], [.1, -.03, q], .0115, .0105), .007); d = smin(d, cone(s, u, z, [.1, -.03, q], [.07, -.047, q], .0105, .0095), .007); } return smin(d, cone(s, u, z, [.03, -.006, .038], [.078, -.036, .042], .013, .0105), .012); }
const gloveF = (x, y, z) => { const s = armS(x, y) - (L1 + L2), u = (x - SH[0]) * -AY + (y - SH[1]) * AX; let d = ell(s, u, z, .1, -.012, 0, .115, .05, .1); for (let i = 0; i < 4; i++) d = smin(d, cone(s, u, z, [.12, -.01, -.075 + i * .042], [.235, -.045, -.082 + i * .05], .026, .021), .012); d = smin(d, cone(s, u, z, [.06, -.02, .085], [.17, -.055, .135], .029, .023), .02); return Math.max(d, -ell(s, u, z, .135, -.085, .015, .1, .066, .085)); };

// ---------- 骨 ----------
const BN = ['hip', 'chest', 'head', 'uaR', 'uaL', 'faR', 'faL', 'thR', 'thL', 'shR', 'shL', 'ftR', 'ftL'], BI = Object.fromEntries(BN.map((n, i) => [n, i]));
const CH = [0, 1.11, 0], NK = [0, 1.555, -.005], m = p => [-p[0], p[1], p[2]];
const JO = [[0, .97, 0], CH, NK, m(SH), SH, m(EL), EL, m(HIP), HIP, m(KN), KN, m(AN), AN];
function weights(x, y, z, isArm) { // どの骨にどれだけついていくか
  const S = x < 0 ? 'R' : 'L', a = Math.abs(x), w = {}, add = (n, v) => { if (v > .001) w[n] = (w[n] || 0) + v; };
  if (y < .99 && !isArm) { const th = sm(y, .985, .84) * sm(a, -.02, .05), sh = sm(y, .58, .45), ft = sm(y, .125, .075); add('hip', 1 - th); add('th' + S, th * (1 - sh)); add('sh' + S, th * sh * (1 - ft)); add('ft' + S, th * sh * ft); return w; }
  const s = armS(a, y), ua = isArm ? sm(s, -.09, .075) : sm(s, -.06, .1) * sm(y, 1.28, 1.42) * .6, fa = isArm ? sm(s, L1 - .055, L1 + .055) : 0, c = sm(y, 1.0, 1.24), hd = isArm ? 0 : sm(y, 1.515, 1.58) * sm(a, .12, .06);
  add('ua' + S, ua * (1 - fa)); add('fa' + S, ua * fa); const r = 1 - ua; add('head', r * hd); add('chest', r * (1 - hd) * c); add('hip', r * (1 - hd) * (1 - c)); return w;
}
const cache = {};
function bodyGeo(q) { // q=1：近くで見る用、2：遠く用
  if (cache[q]) return cache[q]; const P = [], N = [], I = [], R = [], K = [], SI = [], SW = [];
  const put = (g, part, wf) => { const o = P.length / 3; g.idx.forEach(i => I.push(i + o)); for (let i = 0; i < g.pos.length; i += 3) { const [x, y, z] = [g.pos[i], g.pos[i + 1], g.pos[i + 2]], a = Math.abs(x), isA = part === 0 && armF(a, y, z) < Math.min(torso(a, y, z), legF(a, y, z)); P.push(x, y, z); N.push(g.nor[i], g.nor[i + 1], g.nor[i + 2]); R.push(x, y, z); K.push(part, isA ? Math.max(.001, armS(a, y)) : part === 4 ? 1 : 0);
    const w = Object.entries(wf(x, y, z, isA)).sort((u, v) => v[1] - u[1]).slice(0, 4), t = w.reduce((s, e) => s + e[1], 0); for (let j = 0; j < 4; j++) { SI.push(w[j] ? BI[w[j][0]] : 0); SW.push(w[j] ? w[j][1] / t : 0); } } };
  put(net(bodyF, [-.7, -.02, -.2], [.7, 1.6, .24], q === 1 ? .0165 : .027), 0, weights);
  put(net(headF, [-.11, 1.53, -.14], [.11, 1.85, .14], q === 1 ? .0047 : .0125), 3, (x, y) => { const h = sm(y, 1.52, 1.585); return { head: h, chest: 1 - h }; });
  const f = net((x, y, z) => fistF(x, y, z), [arm(.51)[0] - .06, arm(.7)[1] - .05, -.07], [arm(.7)[0] + .05, arm(.51)[1] + .05, .075], q === 1 ? .0065 : .013); put(f, 4, () => ({ faL: 1 }));
  const g = { pos: f.pos.map((v, i) => i % 3 ? v : -v), nor: f.nor.map((v, i) => i % 3 ? v : -v), idx: f.idx.map((_, i) => f.idx[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]) }; put(g, 4, () => ({ faR: 1 }));
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('aRest', new T.Float32BufferAttribute(R, 3)); G.setAttribute('aKind', new T.Float32BufferAttribute(K, 2)); G.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); G.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); G.setIndex(I); return cache[q] = G;
}
function solid(key, f, lo, hi, h, o) { if (cache[key]) return cache[key]; const g = net(f, lo, hi, h), G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(g.pos.map((v, i) => v - o[i % 3]), 3)); G.setAttribute('normal', new T.Float32BufferAttribute(g.nor, 3)); G.setIndex(g.idx); return cache[key] = G; }
const capGeo = q => solid('cap' + q, capF, [-.12, 1.68, -.14], [.12, 1.86, .21], q === 1 ? .0046 : .011, NK), helGeo = q => solid('hel' + q, helF, [-.13, 1.61, -.16], [.13, 1.88, .21], q === 1 ? .0068 : .0125, NK);
const gloveGeo = q => solid('glv' + q, gloveF, [arm(.5)[0] - .06, arm(.83)[1] - .1, -.14], [arm(.83)[0] + .08, arm(.5)[1] + .08, .17], q === 1 ? .0085 : .016, EL);
const batGeo = () => cache.bat || (cache.bat = new T.LatheGeometry([[0, -.06], [.024, -.058], [.025, -.045], [.0135, -.03], [.0125, .1], [.014, .28], [.021, .45], [.031, .6], [.0335, .72], [.032, .78], [.02, .8], [0, .802]].map(p => new T.Vector2(...p)), 18));
let numC = {};
function numTex(n, col, edge) { const k = n + col + edge; if (numC[k]) return numC[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '900 104px "Arial Black",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 15; x.strokeStyle = edge; x.strokeText(n, 64, 70, 118); x.fillStyle = col; x.fillText(n, 64, 70, 118); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const ks = Object.keys(numC); if (ks.length > 90) { numC[ks[0]].dispose(); delete numC[ks[0]]; } return numC[k] = t; }

// ---------- ユニフォームの色は、体の場所ごとに計算でぬる ----------
const GL = `
uniform vec3 uShirt,uPant,uTrim,uUnder,uBelt,uSock,uSkin,uHair,uStripeC,uGlove,uGear,uShoe; uniform float uStripe,uStripeP,uNumOn,uFlip,uGearOn,uBare; uniform vec4 uF1,uF2;uniform vec3 uEx; uniform sampler2D uNum; varying vec3 vR; varying vec2 vK; varying vec3 vN0; float gRough=.86;
float ln(float d,float w){float a=fwidth(d);return 1.-smoothstep(w-a,w+a,abs(d));}
float strp(float u){float a=fwidth(u);float f=abs(fract(u)-.5);return (1.-smoothstep(.07-a*.5,.07+a*1.1,f))*clamp(1.4-a*2.2,.25,1.);}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
vec3 face(vec3 p,float ax){gRough=.52;vec3 c=uSkin,red=uSkin*vec3(1.04,.74,.68);
 c=mix(c,red,.3*smoothstep(.03,.0,length(vec2(ax-.045,(p.y-1.667)*1.2)))*step(0.,p.z)+.34*smoothstep(.02,.004,length(vec2(ax,p.y-1.668)))*step(.09,p.z)+.35*smoothstep(.074,.08,ax));
 c*=1.-.1*smoothstep(1.615,1.585,p.y); c*=1.+.018*(hs(floor(p.xy*900.))-.5);
 if(p.z<.02&&ax>.078)c*=1.-.35*smoothstep(.016,.004,length(vec2(p.y-1.69,(p.z+.004)*1.4)));
 float ear=smoothstep(.074,.079,ax)*smoothstep(-.034,-.026,p.z)*smoothstep(1.728,1.718,p.y); float hl=smoothstep(.03,.018,p.z+.25*max(0.,1.71-p.y))*smoothstep(1.632,1.65,p.y+max(0.,-p.z)*.42)*mix(1.,smoothstep(1.676,1.688,p.y),smoothstep(-.03,-.015,p.z))*(1.-ear); hl=max(hl,smoothstep(1.748,1.756,p.y)); c=mix(c,uHair*(.8+.5*hs(vec2(floor(p.z*700.),floor(ax*500.)))),hl);
 float bd=uF2.z*smoothstep(1.66,1.645,p.y+ax*-.25)*smoothstep(1.592,1.606,p.y)*smoothstep(-.01,.02,p.z)*(1.-hl); c=mix(c,c*vec3(.66,.66,.7),bd*(.75+.25*hs(floor(p.xy*1500.))));
 if(p.z>.035){
  float op=uF1.w*(1.-uEx.x),u=(ax-.0312)/.0146,k=max(0.,1.-u*u),y=p.y-1.6935-.0012*u; float up=.0062*k*op-.0006,lo=-.0040*k*op-.0004; float aa=.0005;
  c=mix(c,uSkin*vec3(.78,.62,.58),.42*smoothstep(.0125,.002,abs(y-.0045))*smoothstep(1.35,.7,abs(u)));
  float in1=smoothstep(-aa,aa,up-y)*smoothstep(-aa,aa,y-lo)*step(abs(u),1.)*step(.05,op); vec3 e=vec3(.9,.89,.87)*(1.-.35*smoothstep(up-.004,up,y)-.18*abs(u)); vec2 q=vec2(ax-.0312,y-.0006); float ir=length(q);
  e=mix(e,mix(vec3(.17,.09,.05),vec3(.055,.03,.02),smoothstep(.0028,.0056,ir)),smoothstep(.0061,.0054,ir)); e=mix(e,vec3(.008),smoothstep(.0028,.0023,ir)); e=mix(e,vec3(1.),smoothstep(.0014,.0008,length(vec2(p.x-sign(p.x)*.0312-.0019,y-.0026)))); if(in1>.5)gRough=.2; c=mix(c,e,in1);
  c=mix(c,vec3(.035,.022,.018),.92*smoothstep(.0017,.0006,abs(y-up-.0004-.0008*max(0.,u)))*smoothstep(1.12,.95,abs(u))); c=mix(c,uSkin*vec3(.55,.36,.32),.4*smoothstep(.0011,.0003,abs(y-lo+.0003))*smoothstep(1.,.8,abs(u)));
  c=mix(c,uSkin*vec3(.6,.42,.38),.45*smoothstep(.0012,.0002,abs(y-.0088*k-.0012))*smoothstep(1.05,.6,abs(u)));
  float bx=(ax-.031)/.0205,by=p.y-1.7125-uEx.z*.002+uF2.y*(ax-.03)+.0032*bx*bx; float bw=uF2.x*(1.-.55*smoothstep(-.2,1.,bx)); c=mix(c,uHair,.9*smoothstep(bw,bw*.45,abs(by))*smoothstep(1.05,.85,abs(bx))*(.75+.25*sin(ax*5200.+by*2400.)));
  c=mix(c,uSkin*vec3(.3,.15,.12),.8*smoothstep(.0036,.002,length(vec2((ax-.0062)*.8,(p.y-1.6602)*1.25)))*step(.082,p.z));
  float cr=(uEx.z*.006+uF2.w)*ax*ax*2100.*.45,ml=p.y-1.6331-cr*.9,mo=uEx.y*.0105*max(0.,1.-ax*ax/.00036); vec3 lip=uSkin*vec3(.86,.55,.52); float w=max(0.,1.-ax*ax/.00046);
  c=mix(c,lip,.62*smoothstep(.0068*w+.0006,.0045*w,abs(ml+mo*.5)-mo*.55)*step(.01,w)); float in2=step(abs(ml+mo*.5),mo*.5); vec3 mc=mix(vec3(.16,.03,.03),vec3(.9,.88,.82),step(-mo*.36,ml)*step(ax,.0155)); c=mix(c,mc,in2*step(.0015,mo)); c=mix(c,vec3(.2,.07,.06),.8*smoothstep(.0011,.0003,abs(ml))*step(mo,.0015)*smoothstep(.0215,.018,ax));
  c=mix(c,uSkin*vec3(.72,.55,.5),(.16+.35*uEx.z)*smoothstep(.003,.0005,abs(ax-.024-(1.662-p.y)*.55))*smoothstep(1.632,1.64,p.y)*smoothstep(1.667,1.658,p.y));
 } return c;}
vec3 kit(){vec3 p=vR;float ax=abs(p.x);vec3 c;
 if(vK.x>3.5){gRough=.6;return uGlove;}
 if(vK.x>2.5){return face(p,ax);}
 float s=vK.y;
 if(s>.03){float a=atan(p.z,(p.x*sign(p.x)-.19)*.643+(p.y-1.465)*.766); if(s<.213){c=uShirt;c=mix(c,uStripeC,uStripe*strp(a*2.6));c=mix(c,uTrim,smoothstep(.19,.193,s));return c;} gRough=.7;return mix(uUnder,uSkin,uBare);}
 float th=atan(p.x,p.z);
 if(p.y>.985){c=uShirt;c=mix(c,uStripeC,uStripe*strp(p.x*31.+.5));
  if(p.z>0.){c=mix(c,uTrim,max(ln(p.x,.007),0.)*step(p.y,1.46));c=mix(c,uTrim,ln(ax-.006-(p.y-1.45)*.75,.007)*step(1.45,p.y)); if(p.y>1.45&&ax<(p.y-1.45)*.75)c=uSkin; vec2 b=vec2(p.x*uFlip+.085,p.y-1.17)/.13+.5; if(uNumOn>.5&&b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){vec4 t=texture2D(uNum,vec2(b.x,b.y));c=mix(c,t.rgb,t.a);} float bt=length(vec2(p.x,mod(p.y,.085)-.04));c=mix(c,uShirt*.55,(1.-smoothstep(.005,.007,bt))*step(p.y,1.44));}
  else{vec2 b=vec2(-p.x*uFlip/.27+.5,(p.y-1.12)/.27);if(uNumOn>.5&&b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){vec4 t=texture2D(uNum,b);c=mix(c,t.rgb,t.a);}}
  float nk=length(vec2(p.x,p.z*1.05+.008));if(p.y>1.5&&nk<.092){c=mix(uSkin,uTrim,smoothstep(.077,.079,nk));}
  if(uGearOn>.5&&p.z>.0&&p.y<1.5){c=uGear*(1.-.45*ln(mod(p.y,.075)-.037,.006));c=mix(c,uTrim,ln(ax-.13,.008));gRough=.5;}
  return c;}
 if(p.y>.948){gRough=.4;c=uBelt;c=mix(c,vec3(.75,.72,.62),step(ax,.022)*step(.0,p.z)*step(.952,p.y)*step(p.y,.981));return c;}
 float la=atan(p.z,ax-.105);
 if(p.y>.335){c=uPant;c=mix(c,uStripeC,uStripeP*strp(la*2.7));if(uGearOn>.5&&p.z>.02&&p.y<.6){c=uGear;gRough=.5;}return c;}
 if(p.y>.095){c=uSock;if(uGearOn>.5&&p.z>-.0){c=uGear;gRough=.5;}return c;}
 gRough=.38;c=mix(vec3(.86),uShoe,smoothstep(.014,.017,p.y));c=mix(c,vec3(.9),ln(p.y-.05-(p.z-.05)*.35,.005)*step(.0,p.z)*step(p.z,.1));return c;}
float ns(vec3 p){return sin(p.x*37.+sin(p.y*23.)*2.)*sin(p.y*31.+p.z*19.)+.5*sin(p.y*71.+p.x*43.+p.z*31.);}
`;
function kitMat() {
  const M = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0 }), C = () => ({ value: new T.Color(1, 1, 1) }), U = { uShirt: C(), uPant: C(), uTrim: C(), uUnder: C(), uBelt: C(), uSock: C(), uSkin: C(), uHair: C(), uStripeC: C(), uGlove: C(), uGear: C(), uShoe: C(), uStripe: { value: 0 }, uStripeP: { value: 0 }, uNumOn: { value: 0 }, uFlip: { value: 1 }, uGearOn: { value: 0 }, uBare: { value: 0 }, uNum: { value: null }, uF1: { value: new T.Vector4(1, 1, 1, 1) }, uF2: { value: new T.Vector4(.004, .05, .2, 0) }, uEx: { value: new T.Vector3() } };
  M.userData.U = U; M.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest;attribute vec2 aKind;uniform vec4 uF1;uniform vec3 uEx;varying vec3 vR;varying vec2 vK;').replace('#include <begin_vertex>', `#include <begin_vertex>
vR=aRest;vK=aKind; if(aKind.x>2.5&&aKind.x<3.5){float lw=smoothstep(1.72,1.66,aRest.y)*smoothstep(1.57,1.6,aRest.y);transformed.x*=1.+(uF1.x-1.)*lw+(uF1.y-1.)*smoothstep(1.66,1.61,aRest.y)*lw;
 float ns1=smoothstep(.02,.006,abs(aRest.x))*smoothstep(.082,.1,aRest.z)*smoothstep(1.655,1.664,aRest.y)*smoothstep(1.705,1.675,aRest.y);transformed.z+=(uF1.z-1.)*.02*ns1; float jw=smoothstep(1.634,1.622,aRest.y)*smoothstep(1.58,1.6,aRest.y)*smoothstep(.0,.05,aRest.z);transformed.y-=uEx.y*.008*jw+(uF1.y-1.)*.03*jw;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL.replace('varying vec3 vN0;', '')).replace('#include <color_fragment>', 'diffuseColor.rgb=kit();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `if(vK.x<.5&&vR.y>.33&&vR.y<1.5&&(vK.y<.21)){ // 布のしわ
        float k=.0011+.0022*(smoothstep(.16,.0,abs(vR.y-.52))+smoothstep(.13,.0,abs(vR.y-1.05))+smoothstep(.1,.0,abs(vR.y-.88))+.5*step(.03,vK.y)); float h=ns(vR)*k; vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(det)*normal-g);}`); };
  M.customProgramCacheKey = () => 'kit3'; return M;
}
const std = (c, r = .6, m0 = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m0 });

// ---------- 姿勢：体の各部の場所を並べた数字。なめらかにつなぐ ----------
const FD = { hip: [0, .97, 0], yH: 0, yC: 0, lean: .04, side: 0, yN: 0, pN: 0, fR: [-.11, 0, 0], fRy: -.15, fRp: 0, fL: [.11, 0, 0], fLy: .15, fLp: 0, hR: [-.28, .85, .06], hL: [.28, .85, .06], eR: [-.5, -.6, -.6], eL: [.5, -.6, -.6], bat: [0, 1, 0] };
const FK = Object.keys(FD), flat = o => FK.flatMap(k => o[k]);
export const pose = (o = {}) => ({ ...FD, ...o });
const un = a => { const o = {}; let i = 0; for (const k of FK) if (Array.isArray(FD[k])) { o[k] = [a[i], a[i + 1], a[i + 2]]; i += 3; } else o[k] = a[i++]; return o; };
export const blend = (a, b, t) => { const o = {}; for (const k of FK) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : mix(a[k], b[k], t); return o; };
const G7 = [[-1.8, .05], [-1.2, .12], [-.6, .2], [0, .26], [.6, .2], [1.2, .12], [1.8, .05]];
export function track(keys, soft = .02) { // [[時間, 前の形から変わるところ], ...]
  let cur = { ...FD }; const Tm = [], A = []; for (const [t, d] of keys) { cur = { ...cur, ...d }; Tm.push(t); A.push(flat(cur)); } const N = Tm.length, W = A[0].length, D = A.map((_, n) => A[0].map((_, i) => { if (!n || n === N - 1) return 0; const h0 = Tm[n] - Tm[n - 1], h1 = Tm[n + 1] - Tm[n], a = (A[n][i] - A[n - 1][i]) / h0, b = (A[n + 1][i] - A[n][i]) / h1; return (a * h1 + b * h0) / (h0 + h1) * (a * b < 0 ? .35 : 1); }));
  const raw = (p, o, w) => { let n = 0; while (n < N - 2 && p > Tm[n + 1]) n++; const h = Tm[n + 1] - Tm[n], u = cl((p - Tm[n]) / h), a = u * u, b = a * u, c0 = 2 * b - 3 * a + 1, c1 = (b - 2 * a + u) * h, c2 = 3 * a - 2 * b, c3 = (b - a) * h; for (let i = 0; i < W; i++) o[i] += w * (c0 * A[n][i] + c1 * D[n][i] + c2 * A[n + 1][i] + c3 * D[n + 1][i]); };
  return p => { const o = new Float64Array(W); for (const [d, w] of G7) raw(p + d * soft, o, w); return un(o); };
}
// 投球（右投げ）。+z がホーム。0.68 で球をはなす
export const PITCH = track([
  [0, { hip: [0, .965, 0], fR: [-.1, 0, 0], fL: [.1, 0, -.02], hR: [-.035, 1.2, .24], hL: [.045, 1.2, .25], eR: [-.7, -.7, 0], eL: [.7, -.7, 0], lean: .06 }],
  [.14, { hip: [-.02, .965, 0], yH: -.7, yC: -.7, yN: .55, fR: [-.03, 0, 0], fRy: -1.35, fL: [.05, .12, .08], fLy: -.6, hR: [-.17, 1.28, .19], hL: [-.12, 1.28, .22] }],
  [.31, { hip: [0, .97, -.02], yH: -1.62, yC: -1.62, yN: 1.35, lean: .1, fR: [0, 0, 0], fRy: -1.5, fL: [-.3, .66, .06], fLy: -1.6, fLp: .35, hR: [-.29, 1.3, -.035], hL: [-.3, 1.3, .04], eR: [-.2, -1, -.4], eL: [-.2, -1, .5] }],
  [.43, { hip: [0, .87, .2], yH: -1.5, yC: -1.62, yN: 1.45, side: -.1, fL: [-.2, .3, .62], fLy: -1.1, fLp: .1, hR: [-.2, .98, -.3], hL: [-.16, 1.3, .5], eR: [.5, -.3, -.9], eL: [-.3, -1, -.1] }],
  [.55, { hip: [0, .74, .66], yH: -.85, yC: -1.4, yN: 1.35, side: -.12, lean: .02, fR: [-.02, .03, .02], fRp: -.4, fL: [.02, 0, 1.27], fLy: -.1, fLp: 0, hR: [-.24, 1.55, .14], hL: [-.04, 1.28, 1.16], eR: [.1, -.2, -1], eL: [-.1, -1, 0] }],
  [.62, { hip: [.01, .73, .8], yH: -.1, yC: -.62, yN: .7, lean: .1, side: -.06, fRp: -.75, fR: [-.05, .06, .06], hR: [-.42, 1.62, .42], hL: [.22, 1.12, 1.18], eR: [-.8, .3, -.2], eL: [.7, -.6, 0] }],
  [.68, { hip: [.02, .74, .88], yH: .2, yC: .22, yN: 0, lean: .5, side: .22, fR: [-.1, .12, .16], fRp: -1, hR: [-.3, 1.68, 1.4], hL: [.27, 1.05, 1.08], eR: [-1, .2, .1], eL: [.6, -.5, -.6] }],
  [.76, { hip: [.03, .77, .94], yH: .4, yC: .72, yN: -.35, lean: .85, side: .2, fR: [-.2, .32, .26], hR: [.02, 1.12, 1.62], hL: [.33, 1.0, 1.0], eR: [-.9, .5, .3] }],
  [.88, { hip: [.03, .82, .97], yH: .62, yC: 1.05, yN: -.65, pN: -.3, lean: 1.02, side: .08, fR: [-.3, .56, .42], fRp: -1.3, hR: [.33, .58, 1.25], hL: [.4, .98, .86], eR: [-.6, .2, .9] }],
  [1.04, { hip: [0, .86, 1.0], yH: .1, yC: .4, yN: -.2, pN: -.15, lean: .62, side: 0, fR: [-.27, .06, 1.12], fRp: 0, fRy: -.2, fL: [.12, 0, 1.2], hR: [.02, .78, 1.45], hL: [.24, .95, 1.42], eR: [-.8, -.4, -.3], eL: [.8, -.4, -.3] }],
  [1.3, { hip: [0, .93, .95], yH: 0, yC: 0, yN: 0, pN: 0, lean: .3, fR: [-.2, 0, .95], fL: [.18, 0, 1.0], hR: [-.13, 1.0, 1.28], hL: [.15, 1.0, 1.3] }]
]);
// 打つ（右打ち）。+z が本塁、+x が投手。0.60 で球に当たる
export const SWING = track([
  [0, { hip: [-.03, .89, 0], yH: -.1, yC: -.3, yN: 1.15, lean: .2, fR: [-.29, 0, 0], fRy: -.1, fL: [.27, 0, .02], fLy: .2, hR: [-.25, 1.43, .16], hL: [-.23, 1.36, .17], eR: [-.7, -.3, -.6], eL: [.2, -1, .3], bat: [-.38, .84, -.36] }],
  [.27, { hip: [-.1, .89, 0], yH: -.32, yC: -.62, yN: 1.4, fL: [.16, .16, .05], fLp: -.3, hR: [-.36, 1.46, .1], hL: [-.34, 1.39, .12], bat: [-.2, .84, -.5] }],
  [.43, { hip: [.0, .85, 0], yH: -.05, yC: -.62, yN: 1.45, fL: [.4, .01, .03], fLy: .5, fLp: 0, hR: [-.36, 1.44, .08], hL: [-.34, 1.37, .1], bat: [-.35, .75, -.5] }],
  [.52, { hip: [.08, .83, .02], yH: .72, yC: .02, yN: .95, lean: .24, side: .1, fR: [-.28, .03, .02], fRy: .7, fRp: -.45, hR: [-.08, 1.16, .33], hL: [-.02, 1.13, .36], eR: [-.6, -1, -.1], eL: [.6, .1, .4], bat: [-.96, .12, .02] }],
  [.6, { hip: [.1, .84, .03], yH: 1.2, yC: .85, yN: -.1, pN: .25, lean: .16, side: .16, fRy: 1.2, fRp: -.75, fR: [-.26, .05, .03], hR: [.24, 1.02, .5], hL: [.3, 1.02, .48], eR: [-.4, -1, 0], eL: [.7, .3, .1], bat: [.12, -.13, 1] }],
  [.68, { yH: 1.35, yC: 1.5, yN: -.45, lean: .02, hR: [.6, 1.16, .3], hL: [.62, 1.17, .24], eR: [0, -1, .5], eL: [.3, -.4, -1], bat: [1, .12, .1] }],
  [.8, { hip: [.1, .87, .02], yH: 1.45, yC: 1.95, yN: -.6, pN: -.1, lean: -.08, hR: [.38, 1.5, -.12], hL: [.33, 1.5, -.18], eR: [.8, .2, .5], eL: [.2, -.6, -1], bat: [-.1, .35, -1] }],
  [1, { hip: [.09, .89, .01], yC: 2.05, lean: -.1, hR: [.24, 1.53, -.2], hL: [.19, 1.52, -.24], eR: [.9, .2, .2], bat: [-.85, .02, -.55] }]
]);
// a=足の回り（小さくなるほど前へ進む）。1回りで進む長さは RUND(v)・WALKD なので、呼ぶ側はそれに合わせる
const gait = (q, A, st, lift, kick) => { const f = ((-q / 2 / Math.PI) % 1 + 1) % 1; if (f < st) { const u = f / st; return { z: A * (1 - 2 * u), y: 0, p: .3 * sm(u, .22, 0) * (kick ? .3 : 1) - .95 * sm(u, .55, 1.05) }; }
  const u = (f - st) / (1 - st), m = -2 * A * (1 - st) / st, a = u * u, b = a * u, z = (2 * b - 3 * a + 1) * -A + (b - 2 * a + u) * m + (3 * a - 2 * b) * A + (b - a) * m; return { z, y: lift * Math.sin(Math.PI * Math.pow(u, .85)) ** 1.5 + kick * Math.sin(Math.PI * cl(u / .62)) ** 2, p: mix(-.95 - .5 * (kick ? sm(u, 0, .25) - sm(u, .3, .55) : 0), .3 * (kick ? .3 : 1), sm(u, .12, .8)) }; };
const RA = v => mix(.34, .47, cl((v - .5) * 2)), RS = v => mix(.38, .25, cl((v - .5) * 2)); export const RUND = v => 2 * RA(v) / RS(v), WALKD = 2 * .33 / .6;
export const RUN = (a, v = 1) => { const A = RA(v), S = RS(v), r = gait(a, A, S, .15 * v, .27 * v), l = gait(a + Math.PI, A, S, .15 * v, .27 * v), f = -a, c = Math.cos(f - .25), b = Math.cos(2 * f - S * 2 * Math.PI), k = z => .5 + .5 * z;
  return pose({ hip: [.014 * Math.sin(f - S * Math.PI + Math.PI / 2), .905 - .03 * b * v, .0], lean: .1 + .15 * v, side: .045 * Math.sin(f), yH: .2 * c * v, yC: -.36 * c * v, yN: .36 * c * v, pN: -.05, fR: [-.06, r.y, r.z - .06], fRp: r.p, fRy: -.04, fL: [.06, l.y, l.z - .06], fLp: l.p, fLy: .04,
    hR: [mix(-.3, -.15, k(-c)), mix(.96, 1.3, k(-c)) , mix(-.2, .4, k(-c)) * v + .04], hL: [mix(.3, .15, k(c)), mix(.96, 1.3, k(c)), mix(-.2, .4, k(c)) * v + .04], eR: [-.45, -.45, -1], eL: [.45, -.45, -1] }); };
export const WALK = a => { const r = gait(a, .33, .6, .075, 0), l = gait(a + Math.PI, .33, .6, .075, 0), f = -a, c = Math.cos(f - .2), k = z => .5 + .5 * z;
  return pose({ hip: [.022 * Math.sin(f), .944 - .014 * Math.cos(2 * f), 0], lean: .035, side: .028 * Math.sin(f), yH: .11 * c, yC: -.13 * c, yN: .12 * c, fR: [-.075, r.y, r.z], fRp: r.p, fL: [.075, l.y, l.z], fLp: l.p, fRy: -.1, fLy: .1,
    hR: [-.29 + .05 * k(-c), .85 + .06 * k(-c), .04 - .21 * c], hL: [.29 - .05 * k(c), .85 + .06 * k(c), .04 + .21 * c], eR: [-.4, -.3, -1], eL: [.4, -.3, -1] }); };
export const READY = (t = 0) => pose({ hip: [0, .76 + .012 * Math.sin(t * 2), -.12], lean: .68, yN: 0, pN: -.4, fR: [-.34, 0, 0], fL: [.34, 0, 0], fRy: -.4, fLy: .4, hR: [-.2, .72, .34], hL: [.2, .7, .36], eR: [-1, -.2, -.3], eL: [1, -.2, -.3] });
export const STAND = (t = 0) => { const s = Math.sin(t * .7), b = Math.sin(t * 1.6); return pose({ hip: [.03 * s, .955 - .004 * s * s, 0], side: -.03 * s, lean: .03 + .008 * b, yH: .05 * s, yC: .03 * Math.sin(t * .43), yN: .2 * Math.sin(t * .5), pN: .03 * Math.sin(t * .37), fRy: -.22, hR: [-.29 + .02 * s, .86 + .006 * b, .07], hL: [.29 + .02 * s, .86 + .006 * b, .08] }); };
export const SQUAT = (up = 0) => pose({ hip: [0, mix(.4, .55, up), -.06], lean: .3, pN: .05, fR: [-.27, .02, 0], fL: [.27, .02, 0], fRy: -.75, fLy: .75, fRp: -.35, fLp: -.35, hL: [.05, .72 + up * .3, .5], hR: [-.22, .45, -.1], eL: [1, -.5, 0], eR: [-1, .2, .2] });
export const JUDGE = (k = 0) => blend(pose({ hip: [0, .78, -.1], lean: .55, pN: -.35, fR: [-.27, 0, 0], fL: [.27, 0, .1], fRy: -.3, fLy: .3, hR: [-.18, .75, .28], hL: [.18, .75, .3], eR: [-1, 0, 0], eL: [1, 0, 0] }), pose({ hip: [0, .93, 0], lean: .06, yC: -.5, yN: .3, fR: [-.22, 0, 0], fL: [.2, 0, 0], hR: [-.46, 1.5, .2], hL: [.2, 1.12, .2], eR: [-1, -.3, -.3], eL: [1, -.3, 0] }), k);
export const CATCH = (h = 1.7) => pose({ hip: [0, .93, 0], lean: .02, pN: h > 1.5 ? -.45 : .1, fR: [-.18, 0, -.1], fL: [.16, 0, .08], hL: [.16, h, .38], hR: [-.02, h - .14, .34], eL: [1, -.6, .1], eR: [-1, -.6, .1] });
export const SCOOP = () => pose({ hip: [0, .6, -.16], lean: .95, pN: -.2, fR: [-.33, 0, -.1], fL: [.35, 0, .1], fRy: -.4, fLy: .4, hL: [.08, .14, .5], hR: [-.09, .3, .5], eL: [1, .2, -.3], eR: [-1, .2, -.3] });
export const THROW = u => { const p = PITCH(mix(.42, .92, cl(u))); for (const k of ['hip', 'fR', 'fL', 'hR', 'hL']) p[k] = [p[k][0], p[k][1] + (k === 'fR' || k === 'fL' ? 0 : .06), p[k][2] * (k === 'fL' || k === 'fR' ? .62 : 1) - (k === 'fL' ? 0 : .3)]; p.fL[2] -= .1; return p; };
export const GUTS = track([ // うでをつき上げて喜ぶ
  [0, { hip: [0, .86, 0], lean: .3, fR: [-.22, 0, -.05], fL: [.22, 0, .1], hR: [-.2, 1.0, .35], hL: [.25, .95, .2], eR: [-.6, -1, -.3], eL: [.8, -.6, -.4] }],
  [.3, { hip: [0, 1.2, .02], lean: -.12, yC: .35, pN: -.35, fR: [-.13, .26, -.2], fRp: -.9, fL: [.13, .24, .06], fLp: -.6, hR: [-.24, 2.2, .16], hL: [.34, 1.2, .24], eR: [-.8, 0, .4] }],
  [.55, { hip: [0, 1.24, .02], fR: [-.13, .31, -.22], fL: [.13, .29, .06], hR: [-.24, 2.32, .1] }],
  [.85, { hip: [0, .88, 0], lean: .1, yC: .2, pN: -.2, fR: [-.22, 0, -.05], fRp: 0, fL: [.22, 0, .1], fLp: 0, hR: [-.3, 1.62, .22], hL: [.32, 1.05, .25] }],
  [1, { hip: [0, .86, 0], lean: .3, yC: 0, pN: 0, hR: [-.2, 1.0, .35], hL: [.25, .95, .2], eR: [-.6, -1, -.3] }]
], .02);
export const PUMP = u => blend(pose({ hip: [0, .84, 0], lean: .35, yC: .5, fR: [-.26, 0, -.1], fL: [.24, 0, .16], hR: [-.32, .9, -.05], hL: [.24, 1.0, .3], eR: [-.5, -.2, -1] }), pose({ hip: [0, .87, 0], lean: .22, yC: -.35, pN: -.15, fR: [-.26, 0, -.1], fL: [.24, 0, .16], hR: [-.2, 1.42, .38], hL: [.26, .98, .12], eR: [-.5, -1, .1] }), sm(u, 0, .35) - .25 * sm(u, .5, .75) + .25 * sm(u, .75, 1)); // 三振をとって、こぶしをにぎる
export const DIVE = u => { const k = sm(u, 0, .4), d = sm(u, .55, .8); return pose({ hip: [0, mix(.8, mix(.62, .2, d), k), mix(-.3, .2, k)], lean: mix(.6, 1.5, k), pN: -.7 * k, fR: [-.13, mix(0, mix(.55, .13, d), k), mix(-.5, -.72, k)], fL: [.13, mix(0, mix(.7, .1, d), k), mix(.1, -.7, k)], fRp: -1.4 * k, fLp: -1.4 * k, hL: [.12, mix(.8, mix(.62, .16, d), k), mix(.4, 1.2, k)], hR: [-.24, mix(.8, mix(.5, .06, d), k), mix(.2, .72, k)], eL: [.6, -.2, 0], eR: [-1, .3, 0] }); };
export const SLIDE = u => { const k = sm(u, 0, .45); return pose({ hip: [0, mix(.88, .2, k), 0], lean: mix(.2, -.75, k), pN: .5 * k, yH: -.3 * k, fL: [.05, mix(.1, .1, k), mix(.3, .92, k)], fLp: .6 * k, fR: [-.1, mix(0, .05, k), mix(-.3, .32, k)], fRy: -1.2 * k, hR: [-.42, mix(1.1, .55, k), mix(.2, -.35, k)], hL: [.45, mix(1.1, .8, k), mix(-.1, -.1, k)] }); };

// ---------- 1人の選手 ----------
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), mA = new T.Matrix4(), mB = new T.Matrix4(), tx = V(), ty = V(), tz = V(), E = new T.Euler();
const clp = (x, m) => Math.max(-m, Math.min(m, x));
const basis = (M, d, p) => { tx.copy(d).normalize(); tz.crossVectors(tx, p); if (tz.lengthSq() < 1e-8) tz.set(0, 0, 1); tz.normalize(); ty.crossVectors(tz, tx); return M.makeBasis(tx, ty, tz); };
const RESTB = {}; { const s = (n, d, p) => { RESTB[n] = basis(new T.Matrix4(), V(...d), V(...p)).transpose(); }; const F = [0, 0, -1]; s('uaL', [AX, AY, 0], F); s('faL', [AX, AY, 0], F); s('uaR', [-AX, AY, 0], F); s('faR', [-AX, AY, 0], F); for (const S of ['L', 'R']) { const g = S === 'L' ? 1 : -1; s('th' + S, [(KN[0] - HIP[0]) * g, KN[1] - HIP[1], KN[2]], [0, 0, 1]); s('sh' + S, [(AN[0] - KN[0]) * g, AN[1] - KN[1], AN[2] - KN[2]], [0, 0, 1]); } }
const D1 = Math.hypot(KN[0] - HIP[0], KN[1] - HIP[1], KN[2]), D2 = Math.hypot(AN[0] - KN[0], AN[1] - KN[1], AN[2] - KN[2]);
export class Hito {
  constructor(q = 2) { this.q = q; this.root = new T.Group(); this.mat = kitMat(); this.mesh = new T.SkinnedMesh(bodyGeo(q), this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.root.add(this.mesh);
    this.b = BN.map(() => { const o = new T.Bone(); o.matrixAutoUpdate = false; this.mesh.add(o); return o; }); this.mesh.bind(new T.Skeleton(this.b, JO.map(j => new T.Matrix4().makeTranslation(-j[0], -j[1], -j[2]))), new T.Matrix4());
    const add = (bone, geo, mat) => { const o = new T.Mesh(geo, mat); o.castShadow = true; o.visible = false; this.b[BI[bone]].add(o); return o; };
    this.cap = add('head', capGeo(q), std('#111', .8)); this.hel = add('head', helGeo(q), std('#111', .25)); this.glove = add('faL', gloveGeo(q), std('#8a5128', .7)); this.bat = new T.Mesh(batGeo(), std('#c79a63', .45)); this.bat.castShadow = true; this.bat.visible = false; this.mesh.add(this.bat);
    this.mask = new T.Group(); const w = std('#22252a', .4, .5); for (const y of [1.63, 1.665, 1.7, 1.735]) { const r = new T.Mesh(new T.TorusGeometry(.082, .0045, 5, 14, Math.PI), w); r.rotation.x = Math.PI / 2; r.position.set(0, y - NK[1], .045); this.mask.add(r); } for (const x of [-.045, 0, .045]) { const r = new T.Mesh(new T.CylinderGeometry(.004, .004, .12, 5), w); r.position.set(x, .127, .122 - x * x * 12); this.mask.add(r); } this.mask.visible = false; this.b[BI.head].add(this.mask); this.J = {}; }
  // o={kit, num, cap:'cap'|'helmet', glove, bat, catcher, left（左投げ・左打ち）, skin}
  wear(o) { const k = JSON.stringify(o); if (k === this.key) return this; this.key = k; const U = this.mat.userData.U, K = o.kit, s = (n, c) => U[n].value.set(c); s('uShirt', K.shirt); s('uPant', K.pant); s('uTrim', K.trim); s('uUnder', K.under); s('uBelt', K.belt); s('uSock', K.sock); s('uSkin', o.skin || '#d9a27c'); const sd = [...(o.skin || 'x') + (o.num ?? 0)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7), rd = i => { const v = Math.sin(sd * (i + 1) * 12.9898) * 43758.5453; return v - Math.floor(v); }; // 顔は1人ずつちがう。本人に似せたものではない
    s('uHair', ['#120e0c', '#1a1310', '#0e0c0c', '#2a1c14'][Math.floor(rd(0) * 4)]); U.uF1.value.set(.95 + .11 * rd(1), .93 + .15 * rd(2), .82 + .4 * rd(3), .84 + .3 * rd(4)); U.uF2.value.set(.0034 + .0024 * rd(5), -.06 + .2 * rd(6), rd(7) < .3 ? .75 : .12 + .3 * rd(7), -.004 + .006 * rd(8)); this.sd = rd(9) * 9; s('uStripeC', K.stripeC || '#222'); U.uStripe.value = K.stripe || 0; U.uStripeP.value = K.stripeP || 0; s('uGlove', o.bat ? '#f1efe8' : o.skin || '#d9a27c'); s('uGear', K.gear || K.cap); s('uShoe', K.shoe || '#16161a'); U.uGearOn.value = o.catcher ? 1 : 0; U.uBare.value = K.bare ? 1 : 0;
    U.uNumOn.value = o.num != null ? 1 : 0; if (o.num != null) U.uNum.value = numTex(String(o.num), K.num, K.edge); else U.uNum.value = numTex('', '#000', '#000'); this.left = !!o.left; U.uFlip.value = this.left ? -1 : 1; this.mesh.scale.x = this.left ? -1 : 1;
    const h = o.cap === 'helmet'; this.cap.visible = !h && !o.catcher; this.hel.visible = h || !!o.catcher; this.cap.material.color.set(K.cap); this.hel.material.color.set(K.cap); this.glove.visible = !!o.glove || !!o.catcher; this.glove.scale.setScalar(o.catcher ? 1.12 : 1); this.bat.visible = !!o.bat; this.mask.visible = !!o.catcher; return this; }
  at(x, y, z, yaw) { this.root.position.set(x, y, z); this.root.rotation.y = yaw || 0; return this; }
  mood(t, open = 0, smile = 0) { const b = (t + this.sd) % 3.7, x = this.mat.userData.U.uEx.value; x.set(b < .16 ? Math.sin(b / .16 * Math.PI) : 0, open, smile); return this; }
  set(p) { // 姿勢から骨の場所を決める
    this.mood(performance.now() / 1000, p.open || 0, p.smile || 0);
    const J = this.J, put = (n, pos, q) => { this.b[BI[n]].matrix.compose(pos, q, ONE); this.b[BI[n]].matrixWorldNeedsUpdate = true; J[n] = pos; }, ONE = this.one || (this.one = V(1, 1, 1));
    const H = V(...p.hip), qh = new T.Quaternion().setFromEuler(E.set(p.lean * .45, p.yH, p.side * .3, 'YXZ')), qc = new T.Quaternion().setFromEuler(E.set(p.lean, p.yC, p.side, 'YXZ')); put('hip', H, qh);
    const C = V(0, CH[1] - .97, 0).applyQuaternion(qh).add(H); put('chest', C, qc); const N = V(0, NK[1] - CH[1], NK[2]).applyQuaternion(qc).add(C); put('head', N, new T.Quaternion().setFromEuler(E.set(p.lean * .28 + p.pN, p.yC + p.yN, p.side * .3, 'YXZ')));
    const two = (a, t, l1, l2, pole, sf) => { const d = t.clone().sub(a), l0 = d.length() || .01, mx = l1 + l2 - .002, L = l0 > mx - sf ? mx - sf * Math.exp(-(l0 - mx + sf) / sf) : l0, u = d.normalize(), c = cl((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L) * .5 + .5) * 2 - 1, n = pole.clone().addScaledVector(u, -pole.dot(u)); if (n.lengthSq() < 1e-6) n.set(0, 0, -1); n.normalize(); return [a.clone().addScaledVector(u, l1 * c).addScaledVector(n, l1 * Math.sqrt(1 - c * c)), a.clone().addScaledVector(u, L)]; };
    const limb = (n, a, b, pole) => { basis(mA, V().subVectors(b, a), pole).multiply(RESTB[n]); put(n, a, new T.Quaternion().setFromRotationMatrix(mA)); };
    let hR = V(...p.hR), hL = V(...p.hL); if (this.bat.visible) { const g = hL.clone().lerp(hR, .5), d = V(...p.bat).normalize(); if (!p.one) { hL = g.clone().addScaledVector(d, -.045); hR = g.clone().addScaledVector(d, .045); } this.batD = d; }
    for (const S of ['R', 'L']) { const g = S === 'L' ? 1 : -1, t = S === 'L' ? hL : hR, s0 = V(SH[0] * g, SH[1] - CH[1], SH[2]), rc = t.clone().sub(C).applyQuaternion(q2.copy(qc).invert()).sub(s0).multiplyScalar(1 / .55), up1 = sm(rc.y, -.55, .95), sh = s0.add(V(-g * (.022 * up1 + .014 * (1 - up1)) + clp(rc.x, .5) * .022, .05 * up1 - .012 * (1 - up1), clp(rc.z, .9) * .04)).applyQuaternion(qc).add(C), pole = V(...p['e' + S]), w0 = t.clone().sub(sh), far = w0.length(), wr = far > .09 ? t.clone().addScaledVector(w0.normalize(), -.055) : t, [e, w] = two(sh, wr, L1, L2, pole, .045); limb('ua' + S, sh, e, pole.clone().multiplyScalar(1)); limb('fa' + S, e, w, pole); J['w' + S] = w; J['h' + S] = w.clone().add(w.clone().sub(e).normalize().multiplyScalar(.06));
      const f = p['f' + S], fy = p['f' + S + 'y'], fp = p['f' + S + 'p'], qf = new T.Quaternion().setFromEuler(E.set(-fp, fy, 0, 'YXZ')), hp = V(HIP[0] * g, HIP[1] - .97, 0).applyQuaternion(qh).add(H), an = V(0, AN[1], AN[2]).add(V(0, 0, fp < 0 ? -.13 : .04)).applyQuaternion(qf).add(V(f[0], f[1], f[2])).add(V(0, 0, fp < 0 ? .13 : -.04).applyQuaternion(q1.setFromEuler(E.set(0, fy, 0)))), kp = V(g * .18, 0, 1).applyQuaternion(q2.setFromEuler(E.set(0, mix(fy, p.yH, .5), 0))); kp.y += .15; const [k, a] = two(hp, an, D1, D2, kp, .05); limb('th' + S, hp, k, kp); limb('sh' + S, k, a, kp); put('ft' + S, a, qf); }
    if (this.bat.visible) { const g = J.hL.clone().lerp(J.hR, .5); if (p.one) g.copy(J.hR); this.bat.position.copy(g).addScaledVector(this.batD, -.05); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), this.batD); }
    return this; }
  world(n, out = V()) { this.root.updateMatrixWorld(); return out.copy(this.J[n]).applyMatrix4(this.mesh.matrixWorld); } // 'hR'（右手）などの、画面の世界での場所
}
