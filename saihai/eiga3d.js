// 「ベストプロ野球」のオープニングの立体の場面。文字・いなずまの光・曲は opening.js が重ねる
// 場面の名前と時間は opening.js の BAN（番組表）で決める。ここは「場面の名前・始まってからの秒・長さ」を受けとって絵にする
import { T, Hito, PITCH, SWING, RUN, WALK, READY, STAND, SQUAT, GUTS, DIVE, SLIDE, blend, pose, V, sm, face, kit3 } from './kyujo3d.js?v=3';
import { RUND } from './hito3d.js?v=2';
const PI = Math.PI, SKINS = ['#dba57e', '#cf976f', '#e0ae88', '#c78d66', '#d49d76'], skinOf = id => SKINS[id * 7 % 5];
const curve = K => { // なめらかな時間の進み方
  const n = K.length, d = K.map((k, i) => { const s = (a, b) => (b[1] - a[1]) / (b[0] - a[0]); if (!i) return s(k, K[1]); if (i === n - 1) return s(K[i - 1], k); const a = s(K[i - 1], k), b = s(k, K[i + 1]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return x => { let i = 0; while (i < n - 2 && x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = cl((x - K[i][0]) / h), a = u * u, b = a * u; return (2 * b - 3 * a + 1) * K[i][1] + (b - 2 * a + u) * h * d[i] + (3 * a - 2 * b) * K[i + 1][1] + (b - a) * h * d[i + 1]; };
};
const mix = (a, b, u) => a.clone().lerp(b, u);
// 敵のチーム：どの球団でもない、黒いユニフォーム
const DARK = { shirt: '#17181f', pant: '#1d1e27', trim: '#b3202c', under: '#0c0c10', belt: '#0a0a0c', sock: '#0c0c10', cap: '#0d0d12', num: '#b3202c', edge: '#000000', stripe: 0, stripeP: 0, stripeC: '#000', gear: '#101015' };
// 胴上げ：両手をあげて受けとめる（k=0 うでをまげる、1 のばす）
const TOSS = k => blend(pose({ hip: [0, .82, 0], lean: .12, pN: -.5, fR: [-.22, 0, -.08], fL: [.22, 0, .1], hR: [-.2, 1.62, .42], hL: [.2, 1.62, .42], eR: [-1, -.5, .1], eL: [1, -.5, .1] }), pose({ hip: [0, .96, 0], lean: .02, pN: -.6, fR: [-.22, 0, -.08], fL: [.22, 0, .1], hR: [-.2, 2.08, .34], hL: [.2, 2.08, .34], eR: [-1, -.3, .1], eL: [1, -.3, .1] }), k);
// 胴上げされる監督：あお向けで、手足をひらく
const FLY = s => pose({ hip: [0, .97, 0], lean: -.12, pN: -.1, fR: [-.26, .06 + .05 * s, .1], fL: [.26, .06 - .05 * s, .12], fRp: -.5, fLp: -.5, hR: [-.62, 1.62 + .1 * s, .12], hL: [.62, 1.62 - .1 * s, .12], eR: [-.2, -1, -.3], eL: [.2, -1, -.3] });
const pitchIn = curve([[0, .04], [1.1, .31], [1.9, .5], [2.6, .72], [3.4, .98]]), swingHit = curve([[0, .02], [.75, .2], [1.4, .45], [5 / 3, .6], [2.05, .68], [2.5, .77]]);

export class Movie {
  constructor(st, play) {
    this.s = st; this.p = play; const add = o => { o.visible = false; o.frustumCulled = false; st.scene.add(o); return o; };
    this.h = Array.from({ length: 10 }, (_, i) => { const h = new Hito(i < 3 ? 1 : 2); h.root.visible = false; st.scene.add(h.root); return h; });
    this.dust = add(new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), new T.MeshBasicMaterial({ color: '#c9a27c', transparent: true, opacity: .16, depthWrite: false }), 60));
    // 光のつぶ（火の粉・12球団の光）
    const n = this.np = 420, G = new T.BufferGeometry(); for (const k of ['position', 'color']) G.setAttribute(k, new T.Float32BufferAttribute(new Float32Array(n * 3), 3));
    this.pts = add(new T.Points(G, new T.PointsMaterial({ size: 1, map: st.glowTex(), vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })));
    // 敵のうしろの赤い光
    this.back = add(new T.Sprite(new T.SpriteMaterial({ map: st.glowTex(), color: '#ff2a1c', blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })));
    // いなずま3本：ぎざぎざの細い棒をつなぐ
    const bm = new T.MeshBasicMaterial({ color: '#ffd9d4', fog: false }), rod = new T.BoxGeometry(1, 1, 1); let r = 5; const rn = () => (r = r * 16807 % 2147483647) / 2147483647;
    this.bolt = [-62, 8, 70].map(x0 => { const g = new T.Group(); const line = (x, z, w, end) => { while (z > end) { const x2 = x + (rn() - .5) * 15, z2 = z - 5 - rn() * 8, m = new T.Mesh(rod, bm), L = Math.hypot(x2 - x, z2 - z); m.position.copy(V((x + x2) / 2, 165, (z + z2) / 2)); m.scale.set(w, L * 1.04, w); m.rotation.z = -Math.atan2(x2 - x, z2 - z) + PI; g.add(m); if (w > .6 && rn() < .35) line(x2, z2, w * .45, z2 - 24); x = x2; z = z2; } }; line(x0, 125, .95, 6); return add(g); });
    // 選手紹介の電光ばん：1つぶずつ光る。名前は小さな絵にして、つぶの色を決める
    this.lc = document.createElement('canvas'); this.lt = new T.CanvasTexture(this.lc); this.lt.magFilter = this.lt.minFilter = T.NearestFilter; this.lt.generateMipmaps = false;
    this.led = add(new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ fog: false, uniforms: { m: { value: this.lt }, N: { value: new T.Vector2(1, 1) }, t: { value: 0 }, r: { value: 0 }, k: { value: new T.Color() }, d: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D m;uniform vec2 N;uniform float t,r,d;uniform vec3 k;
      void main(){vec2 g=v*N,c=floor(g)+.5;float a=texture2D(m,c/N).a,l=length(fract(g)-.5),tb=1.-smoothstep(.36,.47,l),x=c.x/N.x;
      float w=mod((c.x*d+c.y*.8)-t*54.,42.);float band=(1.-smoothstep(0.,21.,w))*.34+.05;
      float on=step(x*.8+.1*fract(sin(dot(c,vec2(12.9,78.2)))*43758.5),r);float edge=1.-smoothstep(0.,.09,abs(x*.8+.05-r));
      vec3 q=k*band;q=mix(q,vec3(1.,.95,.72)*1.15,step(.42,a)*on);q+=vec3(1.,.85,.5)*edge*.7;
      gl_FragColor=vec4(q*tb+vec3(.006,.008,.014),1.);\n#include <colorspace_fragment>\n}` })));
  }
  cast(ti) { // だれが出るか：強打者・もう1人の強打者・足のはやい人・エース
    if (this.c && this.c.ti === ti) return this.c; const B = DATA[ti].b.map((_, i) => ti * 100 + i), A = DATA[ti].p.map((_, i) => ti * 100 + 50 + i), top = (l, f) => [...l].sort((a, b) => f(b) - f(a))[0], star = top(B, i => P[i].c.hr), h2 = top(B.filter(i => i !== star && P[i].n > 200), val), run = top(B.filter(i => i !== star && i !== h2), i => P[i].sb), fx = ti === 0 && A.find(i => P[i].name === '村上頌樹'), ace = fx || top(A.filter(i => P[i].outs > 250), i => -P[i].er / P[i].outs) || top(A, i => P[i].outs), more = B.filter(i => ![star, h2, run].includes(i)).slice(0, 5);
    return this.c = { ti, star, h2, run, ace, more };
  }
  off() { this.h.forEach(h => { h.root.visible = false; h.root.rotation.x = 0; }); for (const o of [this.dust, this.pts, this.back, this.led, ...this.bolt]) o.visible = false; }
  puff(x, y, u, n = 24, big = 1) { // 土けむり
    if (u <= 0 || u >= 1) return; const M = new T.Matrix4(); this.dust.visible = true; this.dust.count = n; for (let i = 0; i < n; i++) { const a = i * 2.4, d = (.2 + i % 5 * .16) * big * (1 - (1 - u) ** 3), s = (.05 + i % 4 * .035) * big * (.6 + u) * (1 - u * u); M.makeScale(s, s, s).setPosition(V(x + Math.cos(a) * d, y + Math.sin(a) * d, .06 + u * .32 * big * (1 + i % 3 * .5))); this.dust.setMatrixAt(i, M); } this.dust.instanceMatrix.needsUpdate = true;
  }
  motes(size, f) { // 光のつぶを置く。f(i) は [場所, 色, 明るさ]
    const p = this.pts.geometry.attributes.position, c = this.pts.geometry.attributes.color, K = this.kc || (this.kc = new T.Color()); this.pts.visible = true; this.pts.material.size = size; for (let i = 0; i < this.np; i++) { const o = f(i); if (!o) { p.setXYZ(i, 0, -50, 0); c.setXYZ(i, 0, 0, 0); continue; } K.set(o[1]); p.setXYZ(i, o[0].x, o[0].y, o[0].z); c.setXYZ(i, K.r * o[2], K.g * o[2], K.b * o[2]); } p.needsUpdate = c.needsUpdate = true;
  }
  embers(t, y0, w) { this.motes(.12, i => { if (i > 200) return null; const a = i * 73.13 % 1, b = i * 37.77 % 1, z = (b * 5 + t * (.8 + a)) % 5; return [V((i * 11.317 % 1 - .5) * w + Math.sin(t * 1.3 + i) * .4 + z * .5, y0 + a * 9, z), i % 3 ? '#ff5a2a' : '#ffb070', (1 - z / 5) * 1.6]; }); }
  big(u, col, y = 78) { // 大きな花火（4つを順番に）
    const C4 = [col, '#ffd76a', '#ff6f5a', '#8fd0ff']; this.motes(5.6, i => { const b = i % 4, j = i >> 2, w = ((u - b * .42) % 1.9 + 1.9) % 1.9; if (u < b * .42 || w > 1.7) return null; const h = 1 - 2 * (j + .5) / 105, a = j * 2.39996, m = Math.sqrt(1 - h * h), R = 21 * (1 - (1 - Math.min(1, w / 1.1)) ** 3) * (j % 3 ? 1 : .62); return [V([-16, 22, -34, 40][b] + Math.cos(a) * m * R, y + Math.sin(a) * m * R, [44, 50, 38, 40][b] + h * R - w * w * 3), j % 5 ? C4[b] : '#ffffff', 2.6 * (1 - w / 1.7) ** 1.1]; });
  }
  sign(id, col, u, asp) { // 電光ばんに名前を出す。横長の画面は左に、たて長の画面は上に
    const L = this.lc, wide = asp > 1.05, nx = wide ? 216 : 124, ny = Math.round(nx / asp), key = id + '/' + ny; if (this.lk !== key) { this.lk = key; L.width = nx; L.height = ny; const x = L.getContext('2d'), s = P[id].name, w = nx * (wide ? .6 : .92), z = Math.min(Math.floor(w / s.length), ny * .42); x.font = `900 ${z}px "Hiragino Sans","Yu Gothic","Noto Sans JP","Meiryo",sans-serif`; x.textBaseline = 'middle'; x.textAlign = wide ? 'left' : 'center'; x.fillStyle = '#fff'; x.fillText(s, wide ? 7 : nx / 2, ny * (wide ? .42 : .2), w); this.lt.dispose(); this.lt.needsUpdate = true; }
    const U = this.led.material.uniforms, C = this.s.cam, D = 11, h = 2 * D * Math.tan(C.fov * PI / 360) * 1.02; U.N.value.set(nx, ny); U.t.value = u; U.r.value = u * 1.5 - .12; U.k.value.set(col); this.led.visible = true; this.led.quaternion.copy(C.quaternion); this.led.position.copy(C.position).add(new T.Vector3(0, 0, -D).applyQuaternion(C.quaternion)); this.led.scale.set(h * asp, h, 1);
  }
  frame(t, ti, key, u, d) { // t：はじめからの秒、u：この場面の秒、d：この場面の長さ
    const S = this.s, C = this.cast(ti), H = this.h, K = kit3(ti, true), col = DATA[ti].c, q = cl(u / d); S.park(ti, 'night');
    if (!S.si || S.sk !== S.key) { S.sk = S.key; S.si = S.sun.intensity; S.hi = S.hemi.intensity; } S.paint(null); this.p.show(false); this.off(); if (S.inG) S.inG.visible = true;
    const asp = S.cam.aspect, wideS = asp > 1.05; let lit = 1, ball = null, trail = true, fw = -1, ex = .35, wave = 0, fl = .4, focus = V(0, 0), half = 14, r = .037, wd = 1, red = 0, lamps = 3, sign = null, fillI = 1.7;
    const lh = P[C.star].hand === '左', wear = (h, id, k, o) => { h.root.visible = true; return h.wear({ kit: k, num: numOf(id), skin: skinOf(id), left: P[id].hand === '左', cap: 'cap', ...o }); };
    const foe = (h, i, o) => { h.root.visible = true; return h.wear({ kit: DARK, num: null, skin: SKINS[i % 5], left: false, cap: 'cap', ...o }); };
    const box = (h, id, p, o) => { const l = P[id].hand === '左'; wear(h, id, K, { cap: 'helmet', bat: true, ...o }); return h.at(l ? 1.02 : -1.02, 0, 0, l ? -PI / 2 : PI / 2).set(p); };
    const eyes = (h, x) => { h.mat.userData.U.uEx.value.x = x; };
    switch (key) {
      case 'tatsu': { // 1. 暗い球場に、1人で立つ。灯が1つずつつく
        const B = d / 3; lamps = u < B ? 0 : u < B * 1.5 ? 1 : u < B * 2 ? 2 : 3; lit = [.12, .36, .66, 1][lamps]; ex = lamps > 2 ? .9 : .08; wave = lamps > 2 ? .7 : 0; wear(H[0], C.star, K, { cap: 'helmet', bat: true, left: false }).at(0, 0, -4, PI); const p = STAND(t); p.one = true; p.hR = [-.34, .92, .1]; p.bat = [-.18, -.93, .3]; H[0].set(p); const a = lerp(-.55, .3, sm(u, 0, d)), r0 = lerp(6.2, 3.2, sm(u, 0, d)); S.look(V(Math.sin(a) * r0, 4 - Math.cos(a) * r0, lerp(.5, 1.1, q)), V(0, 6, lerp(2.4, 2.0, q)), 46); focus = V(0, 4); half = 9; wd = .6; fillI = .9; break; }
      case 'teki': { // 2. 赤い光の中に、敵のエース
        red = 1; lamps = 0; lit = .22; foe(H[0], 1, { glove: true }).at(0, .25, -18.4, 0).set(blend(STAND(t * .6), PITCH(.02), .7)); const z = sm(u, 0, d); S.look(V(lerp(-1.6, .5, z), lerp(12.2, 15.2, z), lerp(.35, .75, z)), V(0, 18.4, lerp(1.6, 1.62, z)), lerp(44, 36, z)); this.back.visible = true; this.back.position.copy(V(0, 27, 2.4)); this.back.scale.setScalar(17 + 2 * Math.sin(t * 9)); this.back.material.opacity = .8; this.embers(t, 15.5, 9); this.bolt.forEach((b, i) => { const s = u - [.02, 1.26, 2.5][i]; b.visible = s > 0 && s < .26 && Math.floor(s * 24) % 2 === 0; if (s > 0 && s < .3) lit = .22 + .9 * (1 - s / .3); }); focus = V(0, 18); half = 7; wd = .4; ex = .1; break; }
      case 'me': { // 3. 目をとじて、ひらく
        const op = d * .75, z = u < op ? .06 * u : .22 + .25 * sm(u, op, op + .25); wear(H[0], C.star, K, { cap: 'cap', left: false }).at(0, 0, -4, 0); const p = STAND(0); p.pN = u < op ? .07 : .07 - .07 * sm(u, op, op + .12); p.yN = 0; H[0].set(p); eyes(H[0], u < op ? 1 : 1 - sm(u, op, op + .09)); lit = u < op ? .8 : 1.15; ex = u < op ? .1 : 1; S.look(V(lerp(.32, .1, sm(u, 0, op)), 4 - lerp(1.3, 1.0, z), 1.57), V(0, 4, 1.66), 17); focus = V(0, 4); half = 4; wd = .55; fillI = 1.2; break; }
      case 'dai1': { // 4. 球場ぜんぶが光って、題名
        const a = lerp(-.55, .25, sm(u, -.6, d)); S.look(V(Math.sin(a) * 88, 42 - Math.cos(a) * 88, lerp(50, 24, sm(u, -.5, d))), V(0, 62, 14), 52); ex = 1; wave = 1; fl = 1; this.big(u + .3, col, 120); fw = u + 1.2; half = 70; focus = V(0, 40); wd = .45; break; }
      case 'sho0': case 'sho1': case 'sho2': case 'sho3': { // 5〜8. 電光ばんの前で、選手紹介
        const i = +key[3], id = [C.star, C.h2, C.run, C.ace][i], z = sm(u, 0, .7), a = lerp(.75, .12, z) * (i % 2 ? -1 : 1) + u * .05, dd = lerp(3.1, 4.3, z), off = wideS ? -.98 : 0, up = wideS ? 1.12 : 1.72; let x = 0, y = 12; sign = id; ex = .8; half = 7;
        if (i === 0) { wear(H[0], id, K, { cap: 'helmet', bat: true }).at(x, 0, -y, H[0].left ? .5 : -.5).set(u < .9 ? blend(SWING(0), SWING(.1), .5 + .5 * Math.sin(u * 5)) : SWING(lerp(.1, 1, sm(u, .9, 1.75)))); }
        else if (i === 1) { wear(H[0], id, K, { cap: 'helmet', bat: true, left: false }).at(x, 0, -y, .15); const p = STAND(u); p.one = true; const k = sm(u, .35, .85); p.hR = [lerp(-.34, -.3, k), lerp(.95, 1.62, k), lerp(.1, .5, k)]; p.bat = [lerp(-.15, -.12, k), lerp(-.9, .75, k), lerp(.3, .66, k)]; p.eR = [-1, -.6, 0]; p.smile = k; H[0].set(p); }
        else if (i === 2) { const s = u * 7.6; y = 26 - s; wear(H[0], id, K, { cap: 'helmet' }).at(x, 0, -y, 0).set(RUN(-s * 2 * PI / RUND(1), 1)); this.puff(x, y + .5, u * 2.4 % 1, 20, 1.2); }
        else { wear(H[0], id, K, { glove: true }).at(x, 0, -(y + .5), 0).set(PITCH(pitchIn(u))); if (pitchIn(u) < .68 && pitchIn(u) > .3) { ball = H[0].world('hR', new T.Vector3()); trail = false; } }
        S.look(V(x + Math.sin(a) * dd, y - Math.cos(a) * dd, lerp(.6, .95, z)), V(x + off, y, up), wideS ? 40 : 50); focus = V(x, y); wd = 0; break; }
      case 'hikari': { // 9. 12球団の色の光が、球場に集まる
        lamps = u < d * .72 ? 1 : 3; lit = u < d * .72 ? .25 : .9; const e = sm(u, 0, d); S.look(V(lerp(-60, 10, e), lerp(-95, -62, e), lerp(88, 60, e)), V(0, 34, 6), 54); half = 70; focus = V(0, 40); wd = .4; ex = .7; wave = u > d * .72 ? 1 : 0;
        this.motes(15, i => { const g = i % 12, j = Math.floor(i / 12), s = (u - g * .09 - j * .014) / 1.7; if (s <= 0 || j > 33) return null; const w = 1 - Math.min(1, s) ** 1.7, a = g * PI / 6 + w * 2.6, R = 5 + 92 * w; return [V(Math.sin(a) * R, 36 + Math.cos(a) * R, 5 + 52 * w + 10 * Math.sin(s * PI)), DATA[g].c, (1 - j / 34) * (s < 1 ? 3 : Math.max(0, 2.2 - (s - 1) * 4))]; }); break; }
      case 'narabu': { // 10. 味方の背中のむこうに、敵がならぶ
        red = .75; lamps = 0; lit = .4; for (let i = 0; i < 5; i++) foe(H[i + 3], i, { glove: i % 2 === 1, cap: 'cap' }).at((i - 2) * 1.35, 0, -(10.6 + Math.abs(i - 2) * .4), 0).set(STAND(t * .5 + i)); [[C.star, 0, 7.2], [C.h2, -1.7, 6.5], [C.ace, 1.7, 6.5]].forEach(([id, x, y], i) => { wear(H[i], id, K, { cap: i < 2 ? 'helmet' : 'cap', left: false }).at(x, 0, -(y + sm(u, 0, d) * .7), PI).set(WALK(-u * .7 / 1.1 * 2 * PI + i * 2)); }); this.back.visible = true; this.back.position.copy(V(0, 30, 3)); this.back.scale.setScalar(30); this.back.material.opacity = .75; this.embers(t, 9, 12); S.look(V(lerp(-1.1, .8, q), 2.6 + q * .8, lerp(.7, 1.25, q)), V(0, 12, 1.35), 40); focus = V(0, 10); half = 10; wd = .75; ex = .1; fillI = 1.1; break; }
      case 'bat': { // 11. バットの先
        box(H[0], C.star, SWING(.04 + .05 * Math.sin(u * 5))); H[0].root.updateMatrixWorld(); const M = H[0].mesh.matrixWorld, g = H[0].bat.position.clone().applyMatrix4(M), tip = H[0].bat.position.clone().addScaledVector(H[0].batD, .82).applyMatrix4(M), s = lh ? -1 : 1, e = sm(u, 0, d); S.look(tip.clone().add(V(-s * lerp(.75, .3, e), -lerp(.65, 1.15, e), lerp(.15, -.3, e))), mix(tip, g, lerp(.15, .55, e)), 38); focus = V(0, 0); half = 5; wd = .3; ex = .7; break; }
      case 'ashi': { // 12. ふみこむ足
        const p = lerp(.3, .66, sm(u, 0, d * .85)); wear(H[0], C.ace, K, { glove: true }).at(0, .25, -18.4, 0).set(PITCH(p)); const s = H[0].left ? -1 : 1; S.look(V(s * lerp(1.1, .75, q), lerp(15.6, 15.9, q), .5), V(0, 17.6, lerp(1.15, .85, q)), 50); focus = V(0, 17.5); half = 6; this.puff(s * .1, 17.1, (u - .9) / .7, 30, 1.3); wd = .35; if (p > .3) { ball = H[0].world('hR', new T.Vector3()); trail = false; } break; }
      case 'tobu': { // 13. 横っとびで、とる
        const a = PI / 2, run = Math.min(u, .62) * 6.2, w = cl((u - .5) / .8), x = -4.4 + run + sm(u, .55, 1.15) * 1.1; wear(H[0], C.more[0], K, { glove: true, left: false }).at(x, 0, -30, a).set(u < .5 ? RUN(-run * 2 * PI / RUND(1), 1) : blend(RUN(-3.1 * 2 * PI / RUND(1), 1), DIVE(w * .8), sm(u, .5, .68))); const g = H[0].world('hL', new T.Vector3()), k = cl(u / 1.12); if (k < 1) ball = mix(V(4.5, 20, 2.6), g, k).add(new T.Vector3(0, Math.sin(k * PI) * .5, 0)); S.look(V(1.2 + q * .5, 26.5, .42), V(lerp(-1.4, .9, sm(u, 0, .9)), 30, .8), 44); focus = V(0, 30); half = 8; this.puff(x + .9, 29.8, (u - 1.12) / .6, 26, 1.2); wd = .3; ex = .9; break; }
      case 'suberu': { // 14. 本塁へすべりこむ
        const s = Math.SQRT1_2, w = 7.2 * (1 - (1 - cl(u / 1.25)) ** 1.8), D = 7.4 - w + .15, x = -D * s, y = D * s; wear(H[0], C.run, K, { cap: 'helmet', left: false }).at(x, 0, -y, face(s, -s)).set(u < .3 ? RUN(-w * 2 * PI / RUND(1), 1) : blend(RUN(-3 * 2 * PI / RUND(1), 1), SLIDE(cl((u - .3) / .6)), sm(u, .3, .5))); S.look(V(lerp(1.9, 1.5, q), lerp(-2.0, -2.5, q), .42), V(x * .6, y * .6, .62), 46); focus = V(0, 0); half = 8; this.puff(x + .35, y - .35, cl((u - .4) / 1.25), 60, 1.35); wd = .3; ex = 1; break; }
      case 'nage': { // 15. 敵のエースが投げる
        red = .9; lamps = 0; lit = .3; const p = lerp(.24, .92, sm(u, 0, d * 1.05)); foe(H[0], 1, { glove: true }).at(0, .25, -18.4, 0).set(PITCH(p)); if (p < .68) { ball = H[0].world('hR', new T.Vector3()); this.rel = ball.clone(); trail = false; } else if (this.rel) { const k = (p - .68) / .24; ball = this.rel.clone().add(V(.05 * k, -4.2 * k, -.1 * k)); } this.back.visible = true; this.back.position.copy(V(0, 28, 2.6)); this.back.scale.setScalar(20); this.back.material.opacity = .85; this.embers(t, 14, 10); S.look(V(lerp(-1.9, -.5, q), lerp(13.3, 12.6, q), lerp(.4, 1.0, q)), V(0, 17.6, 1.3), 46); focus = V(0, 17); half = 7; wd = .35; ex = .1; break; }
      case 'utsu': { // 16. 打つ（u=1.667 で当たる）
        const HIT = 5 / 3, p = swingHit(u), s = lh ? -1 : 1; box(H[0], C.star, SWING(p)); foe(H[1], 2, { glove: true }).at(0, .25, -18.4, 0).set(PITCH(1.04)); foe(H[2], 3, { catcher: true }).at(0, 0, 1.75, PI).set(SQUAT(0)); const a = lerp(1.2, .4, sm(u, 0, HIT)), D = lerp(4.9, 3.1, sm(u, 0, HIT)), sh = u > HIT && u < HIT + .35 ? Math.sin(u * 130) * .06 * (HIT + .35 - u) / .35 : 0, bx = lh ? 1.02 : -1.02; S.look(V(bx * .6 + s * Math.cos(a) * D, Math.sin(a) * D, lerp(.7, 1.1, q) + sh), V(bx * .7, .1 + sh, 1.15), 38); const k = u - HIT; ball = k < 0 ? V(0, .42 - k * 11, 1.0 - k * .5) : V(-s * k * 3.2, .42 + k * 8, 1 + k * 4.6); r = .045; focus = V(0, 1); half = 10; lit = k < 0 ? .62 : 1.1; ex = k < 0 ? .12 : 1; wd = .3; break; }
      case 'sora': { // 17. 夜空へ飛ぶ球を追う
        const X = lh ? 40 : -40, w = lerp(.05, .97, q), at = z => V(X * z, 6 + 122 * z, 5 + 165 * z * (1 - .62 * z)); ball = at(w); r = .16; const c = at(Math.max(0, w * .84 - .05)).add(new T.Vector3(0, 1.6 - 9 * q, 0)); S.look(c, mix(ball, at(1), .3), lerp(58, 46, q)); focus = ball.clone().setY(0); half = 50; ex = 1; wave = q * .6; fl = 1; wd = .45; break; }
      case 'hanabi': { // 18. 花火
        this.big(u + .35, col); fw = u + 1.55; ex = 1; wave = 1; fl = 1; S.look(V(lerp(-7, 5, q), -14, 3.4), V(0, 120, lerp(40, 52, q)), 58); focus = V(0, 30); half = 50; wd = .6; break; }
      case 'minna': { // 19. みんなで監督を胴上げ
        const B = 60 / 144 * 2, k = u / B % 1, up = 4 * k * (1 - k), arm = Math.max(sm(k, .3, 0), sm(k, .78, 1)), L = [C.star, C.h2, C.ace, C.run, ...C.more]; this.big(u + 2, col); fw = u + 3; ex = 1; wave = 1; fl = 1; L.slice(0, 9).forEach((id, i) => { const n = 9, a = (i + .5) / n * 2 * PI, R = 1.02 + (i % 3) * .1; wear(H[i], id, K, { cap: i % 4 === 1 ? 'helmet' : 'cap', left: false }).at(Math.sin(a) * R * 1.25, 0, -(9 + Math.cos(a) * R), Math.atan2(-Math.sin(a), Math.cos(a))).set(Object.assign(TOSS(1 - .8 * arm * (k > .5 ? k : 1)), { smile: 1, open: .5 + .4 * Math.sin(u * 7 + i) })); });
        const m = H[9]; m.root.visible = true; m.wear({ kit: K, num: null, skin: SKINS[0], left: false, cap: 'cap' }); m.at(-.95, 2.05 + up * 1.05, -9, 0); m.root.rotation.set(-PI / 2, 0, -PI / 2 + .1 * Math.sin(u * 3), 'YXZ'); m.root.rotation.order = 'YXZ'; m.root.rotation.set(-PI / 2, PI / 2, 0); m.root.position.set(1.0, 2.0 + up * 1.05, -9); m.set(Object.assign(FLY(Math.sin(u * 8)), { smile: 1, open: .6 })); const a = lerp(-.45, .4, q), D = lerp(5.4, 7, q); S.look(V(Math.sin(a) * D, 9 - Math.cos(a) * D, lerp(.8, 1.3, q)), V(0, 9, lerp(1.9, 2.4, q)), 46); focus = V(0, 9); half = 12; wd = .8; break; }
      default: { // 20. 題名
        const g = asp < 1 ? .62 : 1; // たて長の画面では、間をつめる
        this.big(u + 5.3, col); fw = u + 6.2; ex = .85; wave = .8; box(H[0], C.star, blend(SWING(0), SWING(.08), .5 + .5 * Math.sin(t * 2.4))); H[0].at(0, 0, -9, lh ? -.5 : .5); wear(H[1], C.ace, K, { glove: true }).at(-1.75 * g, 0, -9.7, .35).set(PITCH(.27)); wear(H[2], C.run, K, { cap: 'helmet' }).at(1.8 * g, 0, -9.7, -.45).set(blend(RUN(.9, 1), RUN(1.1, 1), .5 + .5 * Math.sin(t * 1.6))); wear(H[3], C.h2, K, { cap: 'helmet' }).at(-3.3 * g, 0, -11, .4).set(Object.assign(GUTS(.62 + .08 * Math.sin(t * 2)), { smile: 1 })); wear(H[4], C.more[0], K, { glove: true }).at(3.3 * g, 0, -11, -.4).set(READY(t)); S.look(V(lerp(-.6, .6, q), 3.0 - q * .5, 1.0), V(0, 10, 2.0), 46); focus = V(0, 9); half = 10; }
    }
    if (asp < 1.25 && wd) { const f = Math.min(1.75, 1 + (1.25 / asp - 1) * wd); S.cam.fov = Math.min(88, Math.atan(Math.tan(S.cam.fov * PI / 360) * f) * 360 / PI); S.cam.updateProjectionMatrix(); } // たて長の画面では、少し広く写す
    if (sign !== null) { S.cam.updateMatrixWorld(); this.sign(sign, col, u, asp); }
    (S.lampList || []).forEach(([im, sp], i) => { const on = lamps > i % 3; im.material.color.set(on ? '#fffdf0' : red ? '#3a1216' : '#20242c'); sp.visible = on; });
    // 赤い場面は、うしろから赤い光を当てる。かいたあと、元の明るさと色にもどす
    const F = S.fill, keep = [S.sun.color.clone(), S.hemi.color.clone(), F.color.clone(), F.position.clone(), F.intensity]; S.sun.intensity = S.si * lit * (red ? .5 : 1); S.hemi.intensity = S.hi * lit; if (red) { S.sun.color.lerp(new T.Color('#ff4a38'), red); S.hemi.color.lerp(new T.Color('#8a4a58'), red); }
    if (red && key !== 'narabu') { F.color.set('#ff3a28'); F.position.set(-30, 22, -60); F.intensity = 1.5 * red; } else { F.position.copy(S.cam.position).add(new T.Vector3(0, 3, 0)).sub(S.ct0); F.intensity = fillI * Math.max(.35, Math.min(1, lit)); } F.target.position.set(0, 0, 0);
    S.putBall(ball, r, t, trail); S.crowd(t, ex, wave, fl); S.fireworks(fw, col); S.draw(t, focus, half);
    S.sun.color.copy(keep[0]); S.hemi.color.copy(keep[1]); F.color.copy(keep[2]); F.position.copy(keep[3]); F.intensity = keep[4]; S.sun.intensity = S.si; S.hemi.intensity = S.hi;
  }
}
