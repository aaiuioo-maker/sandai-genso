// 3D講話の本棚：場面を組み立てて、カメラで写す（光・影・ぼけ・にじみもここ）
import { THREE, K, V, PI, sin, cos, lerp, clamp, smooth, rnd, TIME, make, textMesh, dispose, SMALL } from './dougu.js';
import { HITO, hito, mure } from './hito.js';
import { P, mono } from './mono.js';
import { basho, sky, setSky, JIKAN } from './basho.js';

let R, scene, cam, sun, hemi, rim, fill, pmrem, W = 1, H = 1, dpr = 1, qual = 2, bottom = 0;
const envs = {};
let rt, soft, soft2, br, br2, ao, ao2, prev, quad, qcam, M = {}, mixT = 1, mixD = .7;
export let cur = null; const ready = new Map(), parts = new Map(); let job = null, tana = null, tiny = null; // ready：先に作っておいた場面、parts：作りかけの部品

const fs = (frag, u) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + frag });
export function init(canvas) {
  R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.autoClear = true;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, .3, 150); scene.add(sky); scene.fog = new THREE.Fog('#fff', 20, 80);
  sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; const s = sun.shadow; s.mapSize.setScalar(SMALL ? 2048 : 3072); s.bias = -.0005; s.normalBias = .035; s.radius = 3.5; Object.assign(s.camera, { left: -11, right: 11, top: 11, bottom: -9, near: 1, far: 48 }); scene.add(sun, sun.target);
  rim = new THREE.DirectionalLight('#fff', .8); rim.position.set(-7, 5, -8); scene.add(rim); fill = new THREE.DirectionalLight('#fff4e8', .5); fill.position.set(1, 3, 12); scene.add(fill); hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(hemi);
  pmrem = new THREE.PMREMGenerator(R);
  qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const t = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
  M.blur = fs(`uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703;if(!(c.r>=0.&&c.r<1e4&&c.g>=0.&&c.b>=0.))c=vec3(.5);gl_FragColor=vec4(c,1.);}`, { t: t(), d: px() });
  M.bright = fs(`uniform sampler2D t;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.5,3.2,l),1.);}`, { t: t() });
  M.copy = fs(`uniform sampler2D t;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(8.)),1.);}`, { t: t() });
  M.ao = fs(`uniform sampler2D d;uniform vec2 px,nf,tf;float z(vec2 u){float q=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-q*(nf.y-nf.x));}
   vec3 P(vec2 u){float q=z(u);return vec3((u*2.-1.)*tf*q,q);}
   void main(){vec3 p=P(v);if(p.z>40.){gl_FragColor=vec4(1.);return;}vec3 a=P(v+vec2(px.x,0.))-p,b=P(v+vec2(0.,px.y))-p,a2=p-P(v-vec2(px.x,0.)),b2=p-P(v-vec2(0.,px.y));if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;vec3 n=normalize(cross(b,a));
   float r0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;const float N=16.;for(float i=0.;i<N;i++){float an=r0+i*2.399,r=.62*sqrt((i+.5)/N);vec2 u=v+vec2(cos(an),sin(an))*r/(p.z*tf)*.5;vec3 q=P(u)-p;float l=length(q);o+=max(0.,dot(q,n)/(l+.001)-.12)*smoothstep(1.2,.2,l);}
   gl_FragColor=vec4(vec3(clamp(1.-o/N*1.9,0.,1.)),1.);}`, { d: t(), px: px(), nf: px(), tf: px() });
  M.comp = fs(`uniform sampler2D t,s,b,a,d,pv;uniform vec2 nf,px;uniform float foc,dof,aoOn,mx,asp,uT,lift;
   float z(vec2 u){float q=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-q*(nf.y-nf.x));}
   vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
   vec3 aces(vec3 c){c*=1.0/.62;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=rrt(c);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;return clamp(c,0.,1.);}
   void main(){vec3 c=texture2D(t,v).rgb;if(!(c.r>=0.&&c.r<1e4&&c.g>=0.&&c.b>=0.))c=texture2D(s,v).rgb;vec3 e=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25;if(e.r>=0.&&e.r<4.&&e.g>=0.&&e.b>=0.)c=max(c*.5,c+clamp((c-e)*.55,-.12,.12)); // 輪かくをくっきり
   float q=z(v);if(dof>0.){float k=smoothstep(foc+3.5,foc+20.,q)*.85+smoothstep(foc-2.5,foc-6.,q)*.9;c=mix(c,texture2D(s,v).rgb,clamp(k*dof,0.,1.));}
   if(aoOn>0.)c*=mix(vec3(1.),mix(vec3(.30,.24,.27),vec3(1.),texture2D(a,v).r),.85*smoothstep(45.,25.,q));
   c+=texture2D(b,v).rgb*.5;vec2 p=(v-.5)*vec2(min(asp,1.3),1.);c*=1.-dot(p,p)*.42;
   c=aces(c*.9);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
   float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.18);c=c*(1.-lift)+lift*vec3(1.,.97,.92);
   c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.98,78.23)))*43758.5)-.5)*.014;
   if(mx<1.)c=mix(texture2D(pv,v).rgb,c,mx);gl_FragColor=vec4(c,1.);}`, { t: t(), s: t(), b: t(), a: t(), d: t(), pv: t(), nf: px(), px: px(), foc: { value: 10 }, dof: { value: 1 }, aoOn: { value: 1 }, mx: { value: 1 }, asp: { value: 1 }, uT: { value: 0 }, lift: { value: 0 } });
}
const mkRT = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
export function resize(w, h, ratio, pad = 0) {
  W = w; H = h; dpr = ratio; bottom = pad; R.setPixelRatio(1); R.setSize(w * ratio, h * ratio, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  [rt, soft, soft2, br, br2, ao, ao2, prev].forEach(x => { if (x) { x.depthTexture && x.depthTexture.dispose(); x.dispose(); } });
  const a = w * ratio, b = h * ratio; rt = mkRT(a, b, { samples: 4, depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(a | 0, b | 0, THREE.UnsignedIntType);
  soft = mkRT(a / 2, b / 2); soft2 = mkRT(a / 2, b / 2); br = mkRT(a / 5, b / 5); br2 = mkRT(a / 5, b / 5); ao = mkRT(a / 2, b / 2); ao2 = mkRT(a / 2, b / 2); prev = mkRT(a, b, { type: THREE.UnsignedByteType }); mixT = 1;
  if (cur) frameShot(cur); ready.forEach(frameShot);
}
export const setQual = q => { qual = q; };
const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(quad, qcam); };
// 今の絵を写し取って、次の絵へなめらかに変える（写し先を、同時に見本として読まないように外しておく）
function utsusu(d) { const u = M.comp.uniforms; u.pv.value = null; u.mx.value = 1; pass(M.comp, prev); mixT = 0; mixD = d; }
function envOf(j, naka) {
  const key = j + naka; if (envs[key]) return envs[key];
  const s = new THREE.Scene(), T = JIKAN[j];
  if (naka) { const b = (w, h, d, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); s.add(m); }; const k = j === 'butai' ? .35 : 1; b(20, 12, 20, 0, 4, 0, T.b, .75 * k); b(6, .2, 3, 0, 9.5, 2, T.sun, 9 * k); b(.2, 4, 5, -9.5, 5, 1, '#e8f4ff', 5 * k); b(.2, 3, 3, 9.5, 5, -2, '#ffe0b0', 5 * k); }
  else { setSky(j, .6); const m = sky.clone(); m.scale.setScalar(.5); s.add(m); const f = new THREE.Mesh(new THREE.CircleGeometry(40, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.h[1]).multiplyScalar(T.star ? .15 : .6) })); f.rotation.x = -PI / 2; f.position.y = -2; s.add(f); }
  return envs[key] = pmrem.fromScene(s, 0, .1, 100).texture;
}
// ---------- 場面の文を読む ----------
const RE = /^([a-z]+[0-9]?)(?::([^.@*<>^+\s]+))?(?:\.([a-z]+))?([<>^])?(?:\*([\d.]+))?(?:\+([a-z]+[0-9]?)(?::([^@\s]+))?)?(?:@(-?[\d.]+),(-?[\d.]+))?$/;
export function parseShot(line) { // "場所/時間 もの もの …"
  const q = line.trim().split(/\s+/), [b, j] = q.shift().split('/'); const items = q.map(s => { const m = RE.exec(s); if (!m) { console.warn('読めない', s); return null; } return { n: m[1], a: m[2] && m[2].replace(/．/g, '.').replace(/＋/g, '+'), pose: m[3], dir: m[4], s: +(m[5] || 1), hold: m[6], holdA: m[7], at: m[8] ? [+m[8], +m[9]] : null }; }).filter(Boolean);
  return { b, j, items };
}
export const known = n => !!(HITO[n] || P[n] || n === 'mure');
function build1(it) {
  const key = it.key || it; if (parts.has(key)) { const g = parts.get(key); parts.delete(key); return g; }
  if (it.n === 'mure') { const n = parseInt(it.a) || 12, p = it.pose || ''; const g = mure(p === 'ushiro' ? Math.min(n, 10) : n, { back: p === 'ushiro', te: p === 'te' || p === 'banzai', inoru: p === 'inoru', utau: p === 'utau', suwaru: p === 'suwaru', dan: p === 'ushiro' ? 0 : .28, dz: .75, wide: p === 'ushiro' ? 4.5 : 3 }); g.userData.f = { mure: 1, ushiro: p === 'ushiro' }; return g; }
  if (HITO[it.n]) {
    const g = hito(it.n, it.hold ? (it.pose || 'motsu') : it.pose || 'tatsu'); g.userData.f = { hito: 1 }; g.userData.talk = /hanasu|yubi/.test(it.pose || '');
    if (it.hold) { const m = mono(it.hold, it.holdA), s = .62 / Math.max(m.userData.w, m.userData.h * .8); m.scale.setScalar(s); const wr = new THREE.Group(); wr.add(m); wr.position.set(0, .06, .47); g.userData.J.hip.add(wr); const u = g.userData.up; g.userData.up = t => { u(t); m.userData.up(t); }; }
    return g;
  }
  return mono(it.n, it.a);
}
function layout(B, items, delayBase = .15, dur = 8) {
  const L = B.objs, front = [], back = [], air = [], fuda = [], mur = [];
  if (items.some(q => q.pose === 'neru')) items = items.map(q => q.n === 'bed' ? { ...q, a: 'hito', key: null } : q);
  items.forEach(it => { const g = build1(it), u = g.userData, w = u.w * it.s, h = u.h * it.s; g.scale.multiplyScalar(it.s); if (it.dir) g.rotation.y = it.dir === '>' ? 1.05 : it.dir === '<' ? -1.05 : PI; const o = { it, g, w, h, u, x: 0, y: 0, z: 0 }; if (it.at) { o.x = it.at[0]; o.z = it.at[1]; o.fix = 1; }
    const f = u.f || {}; if (it.pose === 'neru' && items.some(q => q.n === 'bed')) { o.fix = 1; o.w = 0; } (/^(fuda|kin)$/.test(it.n) ? fuda : f.mure ? mur : f.b ? back : f.s ? air : front).push(o); o.up0 = f.y || 0; L.push(o); });
  const tall = cam.aspect < 1; // たて長の画面では2列にする
  const row = (a, z, gap, zig) => { const t = a.reduce((s, o) => s + o.w, 0) + gap * (a.length - 1); let x = -t / 2; a.forEach((o, i) => { if (!o.fix) { o.x = x + o.w / 2; o.z = z + (zig ? (i % 2 ? -.35 : 0) : 0); } x += o.w + gap; }); return t; };
  let fw = 0, fh = 0; const ff = front.filter(o => !o.fix); const tot = ff.reduce((s, o) => s + o.w + .22, 0);
  if (tall && tot > 5.6 && ff.length > 3) { const hi = [...ff].sort((a, b) => b.h - a.h).slice(0, Math.floor(ff.length / 2)), A = ff.filter(o => !hi.includes(o)), C = ff.filter(o => hi.includes(o)); fw = Math.max(row(A, 1, .2), row(C, -1.5, .2)); B.two = 1; fh = Math.max(...A.map(o => o.h), ...C.map(o => o.h + .9)); }
  else { fw = row(ff, .2, .22, ff.length > 2); fh = Math.max(0, ...ff.map(o => o.h)); }
  front.filter(o => o.fix).forEach(o => { fw = Math.max(fw, (Math.abs(o.x) + o.w / 2) * 2); fh = Math.max(fh, o.h); });
  front.forEach(o => { o.y = o.up0; fh = Math.max(fh, o.h + o.y); });
  mur.forEach(o => { if (o.u.f.ushiro) { o.z = 4.5; o.y = -.72; B.ushiro = 1; } else { o.z = front.length ? (B.two ? -3 : -1.9) : 0; o.y = front.length ? .25 : 0; const s = front.length ? 1 : 1; fw = Math.max(fw, Math.min(o.w, 6.2)); fh = Math.max(fh, o.h + o.y); } });
  let bw = 0, bh = 0; if (back.length) { const only = !front.length && !mur.some(o => !o.u.f.ushiro); back.forEach(o => { const s = only ? 1 : 1.18; o.g.scale.multiplyScalar(s); o.w *= s; o.h *= s; }); bw = row(back, only ? -.6 : -3 - (mur.length ? 1.6 : 0), .35); bh = Math.max(...back.map(o => o.h)); fw = Math.max(fw, bw * (only ? 1 : .74)); fh = Math.max(fh, bh * (only ? 1 : .78)); }
  fw = Math.max(fw, 2.6); fh = Math.max(fh, 1.7);
  if (air.length) { let y = fh * .55 + .35; if (!front.length && !back.length && !mur.length) { row(air, 0, .3); air.forEach(o => { o.y = .35 + Math.max(0, o.up0); }); fw = Math.max(fw, air.reduce((s, o) => s + o.w, 0)); fh = Math.max(fh, ...air.map(o => o.h + .5)); } else { air.forEach((o, i) => { if (!o.fix) { const sd = air.length === 1 ? (front.length > 1 ? 0 : 1) : i % 2 ? 1 : -1; o.x = sd * (Math.max(fw * .42, o.w * .55)) + (i > 1 ? sd * .6 : 0); o.z = -1.5 - (i >> 1); } o.y = Math.max(1.15, fh - .5) + o.up0 * .5; }); fh = Math.max(fh, ...air.map(o => o.y + o.h * .72)); } }
  const fz = clamp(fh / 3.3, 1, 1.75); fuda.forEach(o => { o.g.scale.multiplyScalar(fz); o.w *= fz; o.h *= fz; }); const rows = []; const lim = tall ? 4.4 : 7; fuda.forEach(o => { let r = rows[rows.length - 1]; if (!r || r.w + o.w + .25 > lim * fz) rows.push(r = { w: 0, a: [] }); r.a.push(o); r.w += o.w + .25; });
  let y = fh + .32; rows.reverse().forEach(r => { row(r.a, .35, .25); r.a.forEach(o => o.y = y); y += 1.12 * fz; fw = Math.max(fw, r.w); }); if (rows.length) fh = y - .05;
  const bed = L.find(o => o.it.n === 'bed'), ne = bed && L.find(o => o.it.pose === 'neru'); if (ne) { ne.x = bed.x + .24; ne.z = bed.z; ne.y = .47; ne.g.rotation.y = PI / 2; }
  let i = 0; front.concat(mur, back, air).forEach(o => { o.d = delayBase + (i++) * .2; }); fuda.forEach((o, k) => { o.d = delayBase + .5 + k * Math.max(.45, Math.min(2.2, dur * .55 / fuda.length)); });
  B.fw = fw; B.fh = fh; const h0 = front.filter(o => o.u.f && o.u.f.hito); B.heroes = (h0.length ? h0 : front.length ? front : back.length ? back : air).slice(0, 3);
  L.forEach(o => { const n = new THREE.Group(); n.position.set(o.x, o.y, o.z); n.add(o.g); o.n = n; B.g.add(n); });
}
// ---------- 絵本（表紙・章のはじまり・おわり） ----------
const PW = 3.1, PH = 4.1;
const popItems = s => (s.pop || []).filter(i => !['fuda', 'kin', 'mure'].includes(i.n)).slice(0, 3);
function bookScene(B, s) {
  const g = B.g, k = new K(), cv = s.kind !== 'shou';
  for (let i = 0; i < 9; i++) k.box(1.9, .3, 11, ['#8a5a34', '#93613a', '#845430'][i % 3], -7.6 + i * 1.9, -.32, 0, { m: 'w', r: .02 });
  if (cv) k.box(PW + .3, .1, PH + .34, '#8a2f26', PW / 2 + .08, -.02, 0, { r: .04 }); else k.box(PW * 2 + .5, .1, PH + .34, '#8a2f26', 0, -.02, 0, { r: .04 }).box(PW * 2 + .52, .02, PH + .2, '#e8c060', 0, .075, 0, { m: 'm' });
  for (const q of cv ? [1] : [-1, 1]) { for (let i = 0; i < 5; i++) k.box(PW - i * .02, .045, PH - i * .01, i % 2 ? '#f6efdc' : '#ede3cb', q * PW / 2, .08 + i * .045, 0, { r: .012 }); }
  g.add(k.out()); const Y = .312;
  let dai = null, sen = null; // 章の題と、かざりの線（紙がめくれ終わるころに、ふわっと出す）
  if (s.kind === 'shou') {
    const l = textMesh(s.no, 1.5, .7, { col: '#b8682a', pad: 0 }); l.rotation.x = -PI / 2; l.position.set(-PW / 2, Y + .03, -1.35); g.add(l);
    const t = textMesh(s.title, PW - .35, 2.2, { col: '#3a2415', pad: .02, max: .5 }); t.rotation.x = -PI / 2; t.position.set(-PW / 2, Y + .03, .15); g.add(t); dai = [l.material, t.material]; sen = make(k => k.box(1.2, .012, .03, '#b8682a', 0, 0, -.95).box(1.2, .012, .03, '#b8682a', 0, 0, 1.45)); sen.position.set(-PW / 2, Y + .018, 0); g.add(sen);
  }   // 飛び出すもの
  const pop = new THREE.Group(); pop.position.set(PW / 2 + .02, Y, .1); g.add(pop); const base = make(k => k.cyl(1.32, 1.4, .06, '#a4c86c', 0, 0, 0, { seg: 40 })); pop.add(base);
  const T = { g: new THREE.Group(), objs: [] }; const its = popItems(s).map(i => ({ ...i, at: null, key: i })); const ob = its.map(i => { const q = build1(i); return { it: i, g: q, w: q.userData.w, h: q.userData.h, u: q.userData }; });
  const tw = ob.reduce((a, o) => a + o.w, 0) || 1, sc = Math.min(.95, 2.5 / tw, 2.5 / Math.max(1, ...ob.map(o => o.h + ((o.u.f && o.u.f.y) || 0)))); let x = -tw * sc / 2; ob.forEach((o, i) => { const n = new THREE.Group(); o.g.scale.multiplyScalar(sc); n.position.set(x + o.w * sc / 2, .06 + ((o.u.f && o.u.f.y) || 0) * sc, (o.u.f && o.u.f.b) ? -.4 : .15); x += o.w * sc; n.add(o.g); pop.add(n); o.n = n; o.x = o.y = o.z = 0; o.d = (cv ? (s.kind === 'owari' ? -1 : 2.7) : 1.1) + i * .22; o.book = 1; B.objs.push(o); });
  // めくれる紙・表紙
  const mk = (w, h, mat) => { const G = new THREE.PlaneGeometry(w, h, 24, 1); G.rotateX(-PI / 2); G.translate(w / 2, 0, 0); const m = new THREE.Mesh(G, mat); m.castShadow = true; m.receiveShadow = true; m.userData.own = true; m.frustumCulled = false; g.add(m); return m; };
  const cover = s.kind === 'hyoushi' || s.kind === 'owari'; const sheets = (cover ? [0] : [0, 1]).map(() => mk(cover ? PW + .2 : PW, cover ? PH + .3 : PH, new THREE.MeshStandardMaterial({ color: cover ? '#9a3429' : '#f8f1de', side: 2, roughness: .7 }))); const orig = sheets.map(m => m.geometry.attributes.position.array.slice());
  let face; if (cover) { face = new THREE.Group(); const f = textMesh(s.title, PW - .5, 2.4, { col: '#ffe6a4', pad: .02, max: .52, glow: 1.05 }); f.rotation.x = -PI / 2; f.position.set((PW + .2) / 2, .012, -.25); face.add(f); const d = textMesh(s.date || '講話の本棚', PW - 1, .36, { col: '#ffd890', glow: 1 }); d.rotation.x = -PI / 2; d.position.set((PW + .2) / 2, .012, 1.5); face.add(d); face.add(make(k => { for (const z of [-1.95, 1.95]) k.box(PW - .1, .015, .05, '#f0c858', (PW + .2) / 2, .004, z, { m: 'm' }); for (const x of [.18, PW + .02]) k.box(.05, .015, 3.95, '#f0c858', x, .004, 0, { m: 'm' }); })); g.add(face); }
  let inner; if (cover) { inner = new THREE.Group(); inner.add(make(k => k.box(PW, .012, PH, '#f8f1de', PW / 2, -.02, 0, { r: .004 }))); const add = (tx, w, h, z, o) => { const m = textMesh(tx, w, h, o); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0))); m.position.set(PW / 2, -.032, z); inner.add(m); }; if (s.kind === 'owari') add('おわり', 2.2, 1, 0, { col: '#3a2415' }); else { add(s.title, PW - .3, 2.5, -.35, { col: '#3a2415', pad: .02, max: .5 }); if (s.date) add(s.date, PW - .6, .5, 1.45, { col: '#b8682a' }); } g.add(inner); }
  const flip = (m, o, u, lift) => { const p = m.geometry.attributes.position, a = u * PI; for (let i = 0; i < p.count; i++) { const x = o[i * 3], q = cover ? 0 : sin(u * PI) * .9, th = a - q * (x / PW) * .9; p.setXYZ(i, cos(th) * x, Y + lift + sin(Math.max(0, Math.min(PI, th))) * x, o[i * 3 + 2]); } p.needsUpdate = true; m.geometry.computeVertexNormals(); };
  const glow = make(k => { for (let i = 0; i < 26; i++) k.sph(.022, '#ffe9a8', sin(i * 9.1) * 2.4, .4 + (i * 37 % 26) * .11, cos(i * 5.3) * 1.6, { m: 'l', seg: 6 }); }); g.add(glow);
  B.bookUp = t => { if (cover) pop.scale.setScalar(Math.max(.001, s.kind === 'owari' ? 1 - smooth((t - 1) / .8) : smooth((t - 2.6) / .7))); glow.position.y = (t * .12) % .6; glow.rotation.y = t * .06; if (cover) { const u = s.kind === 'owari' ? 1 - smooth((t - 1.6) / 2.4) : smooth((t - 1.5) / 2.2); const yy = lerp(.03, -.2, u); flip(sheets[0], orig[0], u, yy); face.position.set(0, Y + yy + .005, 0); inner.position.set(0, Y + yy, 0); inner.rotation.z = u * PI; inner.visible = u > .02; face.rotation.z = u * PI; face.visible = u < .5; } else sheets.forEach((m, i) => flip(m, orig[i], smooth((t - .1 - i * .24) / 1.15), .011 + (i ? -.003 : .003) * (1 - 2 * smooth((t - .1 - i * .24) / 1.15)))); if (dai) { const v = smooth((t - 1.05) / .45); dai.forEach(m => { m.opacity = v; }); sen.visible = v > .01; sen.scale.x = Math.max(.01, v); } };
  B.book = 1; B.fw = PW * 2 + .4; B.fh = 3; B.flat = !cover;
}
// ---------- 場面を作る ----------
export function build(s, seed = 0, dur = 8) {
  const B = { g: new THREE.Group(), objs: [], s, seed, dur };
  if (s.kind) { B.set = { g: new THREE.Group(), j: 'naka', cl: 0, naka: true }; bookScene(B, s); }
  else { B.set = parts.get(s) || basho(s.b, s.j); parts.delete(s); layout(B, s.items, .15, dur); }
  B.g.add(B.set.g); frameShot(B);
  // カメラの動き：広く → 寄る → 横から…を、時間で切りかえる
  const r = rnd(seed * 7919 + 77); r(); const A = B.angles = [], n = Math.max(1, Math.round(dur / 8.5)); const kinds = B.book ? ['book'] : ['wide', ...(B.heroes.length ? ['close', 'side', 'wide2', 'close2', 'low'] : ['side', 'wide2'])];
  const small = B.objs.length <= 1; for (let i = 0; i < n; i++) A.push({ k: kinds[i ? (i - 1) % Math.max(1, kinds.length - 1) + 1 : 0] || 'wide', sg: r() > .5 ? 1 : -1, z: r(), h: r(), p: Math.floor(r() * 3) }); B.seg = dur / n;
  return B;
}
// 絵本のうしろの本棚は、どの本でも同じなので1回だけ作って使い回す
function tanaOf() {
  if (tana) return tana; const k = new K(), R0 = rnd(4), C = ['#a83a2c', '#3a6a8a', '#4a7a4a', '#c88a2a', '#6a4a7a', '#8a5a3a', '#d8c8a0']; k.box(26, 14, .3, '#5a3a26', 0, -3, -9); for (let j = 0; j < 7; j++) { k.box(26, .16, 1.3, '#7a4e30', 0, -2 + j * 1.6, -8.4, { m: 'w' }); for (let x = -12; x < 12;) { const w = .2 + R0() * .22; k.box(w, .95 + R0() * .4, .9, C[Math.floor(R0() * 7)], x + w / 2, -1.84 + j * 1.6, -8.3, { r: .02 }); x += w + .02; } }
  tana = k.out(false); tana.visible = false; scene.add(tana); return tana;
}
function frameShot(B) { const tv = Math.tan(cam.fov * PI / 360), th = tv * cam.aspect, b = 1 - bottom; B.dist = Math.max((B.fw / 2 + .45) / th, (B.fh / 2 + .3) / (tv * b)); B.tv = tv; }
// ---------- 次の場面を、1コマに少しずつ先に作る（まとめて作ると、絵が止まってカクつくため） ----------
function* koshiraeru([s, seed, dur]) {
  for (const it of s.kind ? popItems(s) : s.items) if (it.n !== 'bed' && !parts.has(it)) { parts.set(it, build1(it)); yield; }
  if (!s.kind) { parts.set(s, basho(s.b, s.j)); yield; }
  const B = build(s, seed, dur); ready.set(s, B); yield;
  if (!envs[B.set.j + B.set.naka]) { envOf(B.set.j, B.set.naka); if (cur) setSky(cur.set.j, cur.set.cl); yield; }
  const tx = []; B.g.traverse(o => { if (o.material && o.material.map) tx.push(o.material.map); }); for (const t of tx) { R.initTexture(t); yield; }
  // 小さな画面に1回写して、形と質感を絵の部品（GPU）に送っておく
  tiny = tiny || mkRT(4, 4, { depthBuffer: true }); const all = []; B.g.traverse(o => { if (o.isMesh) { all.push([o, o.visible, o.frustumCulled]); o.visible = false; o.frustumCulled = false; } });
  try { for (let i = 0; i < all.length; i += 4) { const a = all.slice(i, i + 4), tv = tana && tana.visible, cv = cur && cur.g.visible; a.forEach(q => { q[0].visible = true; }); if (tana) tana.visible = false; if (cur) cur.g.visible = false; scene.add(B.g); R.shadowMap.autoUpdate = false; R.setRenderTarget(tiny); R.render(scene, cam); R.shadowMap.autoUpdate = true; scene.remove(B.g); if (tana) tana.visible = tv; if (cur) cur.g.visible = cv; a.forEach(q => { q[0].visible = false; }); yield; } }
  finally { all.forEach(q => { q[0].visible = q[1]; q[0].frustumCulled = q[2]; }); }
}
const sute = () => { parts.forEach(p => dispose(p.g || p)); parts.clear(); };
export function yoyaku(list) { // これから要る場面 [[場面, 番号, 長さ], …]
  ready.forEach((B, s) => { if (!list.some(q => q[0] === s)) { dispose(B.g); ready.delete(s); } });
  if (job) job.return(); job = (function* () { for (const q of list) if (!ready.has(q[0])) yield* koshiraeru(q); })();
}
export function susumu() { if (!job) return false; if (job.next().done) job = null; return !!job; }
export function show(s, seed, dur, fade = .7) {
  if (cur && rt && fade > 0) { utsusu(fade); }
  if (job) { job.return(); job = null; } let B = ready.get(s); if (B) ready.delete(s); else B = build(s, seed, dur); sute();
  if (cur) { scene.remove(cur.g); dispose(cur.g); } cur = B; scene.add(B.g); tanaOf().visible = !!s.kind;
  const T = JIKAN[B.set.j], nk = B.set.naka; scene.environment = envOf(B.set.j, nk); setSky(B.set.j, B.set.cl); sky.visible = !nk;
  sun.color.set(T.sun); sun.intensity = T.si; sun.position.set(...T.sp).multiplyScalar(1.4); hemi.color.set(T.h[0]); hemi.groundColor.set(T.h[1]); hemi.intensity = T.h[2] * (nk ? .5 : .55); rim.color.set(T.star ? '#8ab0ff' : '#fff4e0'); rim.intensity = nk ? .5 : 1; fill.intensity = T.star || ['yami', 'butai'].includes(B.set.j) ? .95 : nk ? .15 : .4; scene.fog.color.set(T.fog); scene.fog.near = nk ? 60 : 24; scene.fog.far = nk ? 200 : 120; if (B.set.j === 'yami') { scene.fog.near = 12; scene.fog.far = 46; }
  scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial && 0) o.material.needsUpdate = true; }); return B;
}
const pop = t => { if (t <= 0) return .0001; if (t >= 1) return 1; const p = 1 - Math.pow(2, -9 * t) * cos(t * 9.5); return p; };
const pos = V(0, 0, 0), tgt = V(0, 0, 0);
function camera(B, t) {
  const n = B.angles.length, i = Math.min(n - 1, Math.floor(t / B.seg)), u = clamp((t - i * B.seg) / B.seg, 0, 1.3), a = B.angles[i], e = smooth(Math.min(1, u)) * .6 + u * .4; let D = B.dist, az = 0, el = .1, x = 0, y = B.fh / 2, z = 0;
  if (B.book) { D = Math.max((B.fw / 2 + .2) / (B.tv * cam.aspect), 5.6 / (1 - bottom) / Math.max(1, cam.aspect * .8) / (B.tv * 2 * 1.15)); if (B.flat) { D *= 1.05 - .1 * e; el = lerp(.98, .8, smooth(t / 3)); az = .1 - .2 * e; y = .7; z = -.1; } else { const cl = B.s.kind === 'owari' ? 1 - smooth((t - 1.6) / 2.4) : smooth((t - 1.4) / 2.2); el = lerp(1.0, .82, cl); D *= lerp(.8, 1.02, cl); x = lerp(PW / 2, 0, cl); y = lerp(.3, .7, cl); az = lerp(-.12, .1, e); z = lerp(0, .42, cl); } }
  else {
    const nk = B.set.naka, hero = B.heroes[a.p % Math.max(1, B.heroes.length)];
    if (a.k === 'wide') { D *= lerp(1.1, .97, e); az = a.sg * lerp(.26, -.1, e); el = lerp(.13, .1, e) + a.h * .06; }
    else if (a.k === 'wide2') { D *= lerp(.98, 1.08, e); az = -a.sg * lerp(.3, .1, e); el = lerp(.3, .16, e); }
    else if (a.k === 'side') { D *= lerp(.93, .87, e); az = a.sg * lerp(.52, .34, e); el = .12 + a.h * .08; if (B.heroes[0]) x = B.heroes[0].x * .3; }
    else if (a.k === 'low') { D *= lerp(1, .92, e); az = a.sg * lerp(-.2, .18, e); el = lerp(.02, .05, e); }
    else if (hero) { const hh = hero.h, close = hero.u.f && hero.u.f.hito; const w = hero.w * (close ? 1.45 : 1.25) + .5, h = close ? hh * .78 : hh * 1.05; D = Math.max((w / 2 + .15) / (B.tv * cam.aspect), (h / 2 + .15) / (B.tv * (1 - bottom))) * lerp(1.12, .98, e); D = Math.max(D, 4.4); x = hero.x; z = hero.z; y = hero.y + (close ? hh * .66 : hh * .5); az = (hero.it.dir === '>' ? .55 : hero.it.dir === '<' ? -.55 : 0) + a.sg * lerp(.3, .12, e); el = .06; }
    if (B.ushiro) { el = Math.max(el, .2); az *= .4; D = Math.max(D, 7.4); if (a.k.startsWith('close')) el = .12; }
    if (nk) { az = clamp(az, -.36, .36); if (cam.aspect >= 1 && D > 15) D = 15; }
    if (cam.aspect < 1 && !a.k.startsWith('close')) D = Math.max(D, B.dist * 1.02); // たて長では、はしの物が切れないように
  }
  D += sin(TIME.value * .4) * .03; az += sin(TIME.value * .31) * .006; el += sin(TIME.value * .37) * .004;
  const vis = D * B.tv * 2; y -= bottom * vis * .5; // 下の字幕のぶん、絵を上へ
  if (B.two) el += .24; tgt.set(x, y, z); pos.set(x + sin(az) * cos(el) * D, Math.max(.35, y + sin(el) * D), z + cos(az) * cos(el) * D); cam.position.copy(pos); cam.lookAt(tgt); M.comp.uniforms.foc.value = D; if (B.angI !== undefined && B.angI !== i && t > .5) B.cut = 1; B.angI = i;
}
export function render(t, dt, talk) {
  if (!cur || !rt) return; const B = cur; TIME.value += dt; const T = TIME.value;
  const oi = B.angI; camera(B, t); if (B.cut) { B.cut = 0; utsusu(.5); }
  for (const o of B.objs) { const q = (t - o.d) / (o.up0 !== undefined && /^(fuda|kin)$/.test(o.it.n) ? .9 : .75), s = o.book ? pop(q) : pop(q); if (/^(fuda|kin)$/.test(o.it.n)) { o.n.position.y = o.y + (q < 1 ? (1 - s) * 2.6 : 0); o.n.visible = q > 0; } else { o.n.visible = q > 0; o.n.scale.set(lerp(.6, 1, s), s, lerp(.6, 1, s)); } if (q > 0 && o.u.up) o.u.up(t, talk); }
  B.set.up && B.set.up(T); B.bookUp && B.bookUp(t); B.after && B.after(t);
  M.comp.uniforms.lift.value = 0;
  R.setRenderTarget(rt); R.render(scene, cam);
  const a = rt.texture, w = rt.width, h = rt.height, nf = [cam.near, cam.far];
  M.blur.uniforms.t.value = a; M.blur.uniforms.d.value.set(1.6 / w, 0); pass(M.blur, soft2); M.blur.uniforms.t.value = soft2.texture; M.blur.uniforms.d.value.set(0, 2.2 / h); pass(M.blur, soft);
  if (qual > 0) { M.blur.uniforms.t.value = soft.texture; M.blur.uniforms.d.value.set(3.4 / w, 1.5 / h); pass(M.blur, soft2); M.blur.uniforms.t.value = soft2.texture; M.blur.uniforms.d.value.set(-1.5 / w, 3.4 / h); pass(M.blur, soft); }
  M.bright.uniforms.t.value = soft.texture; pass(M.bright, br); for (let i = 0; i < 2; i++) { M.blur.uniforms.t.value = br.texture; M.blur.uniforms.d.value.set((1.3 + i * 1.6) / br.width, 0); pass(M.blur, br2); M.blur.uniforms.t.value = br2.texture; M.blur.uniforms.d.value.set(0, (1.3 + i * 1.6) / br.height); pass(M.blur, br); }
  if (qual > 1) { const u = M.ao.uniforms; u.d.value = rt.depthTexture; u.px.value.set(2 / w, 2 / h); u.nf.value.set(...nf); const tv = Math.tan(cam.fov * PI / 360); u.tf.value.set(tv * cam.aspect, tv); pass(M.ao, ao2); M.blur.uniforms.t.value = ao2.texture; M.blur.uniforms.d.value.set(1.2 / ao.width, .5 / ao.height); pass(M.blur, ao); M.blur.uniforms.t.value = ao.texture; M.blur.uniforms.d.value.set(-.5 / ao.width, 1.2 / ao.height); pass(M.blur, ao2); }
  mixT = Math.min(1, mixT + dt / mixD); const u = M.comp.uniforms; u.t.value = a; u.s.value = soft.texture; u.b.value = br.texture; u.a.value = ao2.texture; u.d.value = rt.depthTexture; u.pv.value = prev.texture; u.nf.value.set(...nf); u.px.value.set(1 / w, 1 / h); u.aoOn.value = qual > 1 ? 1 : 0; u.dof.value = B.book ? .55 : B.set.naka ? .5 : .9; u.mx.value = smooth(mixT); u.asp.value = cam.aspect; u.uT.value = T % 7; pass(M.comp, null);
}
// 読み手の顔（字幕の横に出す小さな絵）
export function kao(names) {
  const C = { まお: ['#8a5a3a', 'bob', '#f08a70'], まい: ['#3a2c2a', 'long', '#7ab0d8'], コハク: ['#e0a040', 'bob', '#f4c860'], 中2: ['#4a4a78', 'wild', '#5a4a8a'], るな: ['#c8a0d8', 'twin', '#b48ad8'], 花音: ['#f0a0b8', 'bun', '#f4a8c0'], 桜音: ['#f4c0cc', 'long', '#f08aa8'] }, out = {};
  const s = new THREE.Scene(); s.environment = envOf('hiru', false); const c = new THREE.PerspectiveCamera(24, 1, .1, 20); c.position.set(.35, 1.62, 3.4); c.lookAt(0, 1.55, 0); const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(2, 4, 4); s.add(l, new THREE.HemisphereLight('#fff', '#c8a888', 1)); const N = 128, r = mkRT(N, N, { type: THREE.UnsignedByteType, samples: 4, depthBuffer: true }), buf = new Uint8Array(N * N * 4);
  names.forEach(n => { const q = C[n] || C.まお, g = hito('onna', 'tatsu', { hr: q[0], st: q[1], top: q[2] }); s.add(g); s.background = new THREE.Color(q[2]).lerp(new THREE.Color('#fff'), .72); R.setRenderTarget(r); R.render(s, c); R.readRenderTargetPixels(r, 0, 0, N, N, buf); s.remove(g); dispose(g); const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N); for (let y = 0; y < N; y++) for (let i = 0; i < N; i++) { const a = ((N - 1 - y) * N + i) * 4, b = (y * N + i) * 4; for (let k = 0; k < 3; k++) im.data[b + k] = Math.pow(Math.min(1, buf[a + k] / 255), 1 / 2.2) * 255; im.data[b + 3] = 255; } x.putImageData(im, 0, 0); out[n] = cv.toDataURL('image/jpeg', .85); });
  R.setRenderTarget(null); r.dispose(); return out;
}
export const info = () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, geo: R.info.memory.geometries, tex: R.info.memory.textures, qual, dpr });
