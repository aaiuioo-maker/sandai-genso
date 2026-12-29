// ============================================================
// 立体（りったい）エンジン：ドット絵の動画を 3D で見せる共通の道具
//
// 使い方：動画の <script> のあとに、three.js（r128）とこのファイルを読みこむだけ。
//   <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
//   <script src="../rittai/rittai.js?v=1"></script>
//
// しくみ：動画の場面は R（四角）・P（点）・disc（丸）・T（文字）などの道具で描かれている。
//   ここでその道具を「立体を置く道具」に入れかえる。声・字幕・進み方は動画のものをそのまま使う。
//   人・木・家・太陽などは、専用の立体の形にしてある（下の「立体の形」）。
//   three.js が読めないときや 3D が使えない端末では、何もしない（前のドット絵のまま動く）。
//
// 座標：動画の 180×216 マスの画面を、奥行き z=0 の「窓」にぴったり合わせてある。
//   手前や奥に置いても、正面から見た位置は元の絵と同じになる（place で直している）。
// ============================================================
(function () {
  'use strict';
  if (!window.THREE || typeof cv === 'undefined' || typeof ctx === 'undefined') return;

  const D = 330, EYE = 110, FY = 202, CY = FY - EYE; // カメラまでの距離、目の高さ、床の線（マス）、目の高さのマス
  const PX = 180, PY = 216, PH = 260;
  const NEAR_Z = 34; // 床の手前のはし

  // ---------- 描く板 ----------
  const gl = document.createElement('canvas');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
  if (!renderer || !renderer.getContext()) return;
  window.RITTAI = true;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  const css = document.createElement('style');
  css.textContent = `
  body, button { font-family: "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif !important; }
  h1 { font-weight: 700 !important; }
  .stage canvas { image-rendering: auto !important; border-radius: 14px !important; }
  .stage #cv { position: relative; z-index: 1; background: transparent !important; border-color: transparent !important; }
  .stage #rittaiGL { position: absolute; left: 0; top: 0; z-index: 0; height: 100%; }
  .stage .start { z-index: 2; }
  .panel, button { border-radius: 12px !important; }`;
  document.head.appendChild(css);
  const lk = document.createElement('link');
  lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800&display=swap';
  document.head.appendChild(lk);
  gl.id = 'rittaiGL';
  cv.parentNode.insertBefore(gl, cv);

  // 文字の板（元の canvas）は細かくして、くっきり見せる
  const Q = 2;
  cv.width = PX * S * Q; cv.height = PH * S * Q;
  ctx.setTransform(Q, 0, 0, Q, 0, 0);
  ctx.imageSmoothingEnabled = true;

  // ---------- 色 ----------
  const colCache = new Map(), cc = document.createElement('canvas').getContext('2d');
  const toLin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  function col(c) { // → [r,g,b,a, 明るさ]（光の計算用の色）
    let o = colCache.get(c); if (o) return o;
    let r, g, b, a = 1, m;
    if (typeof c !== 'string') c = '#888888';
    if (c[0] === '#' && c.length >= 7) { r = parseInt(c.slice(1, 3), 16); g = parseInt(c.slice(3, 5), 16); b = parseInt(c.slice(5, 7), 16); if (c.length === 9) a = parseInt(c.slice(7, 9), 16) / 255; }
    else if (c[0] === '#') { r = parseInt(c[1] + c[1], 16); g = parseInt(c[2] + c[2], 16); b = parseInt(c[3] + c[3], 16); }
    else if ((m = c.match(/[\d.]+/g)) && c.startsWith('rgb')) { r = +m[0]; g = +m[1]; b = +m[2]; if (m[3] !== undefined) a = +m[3]; }
    else { cc.fillStyle = '#888'; cc.fillStyle = c; const h = cc.fillStyle; if (h !== c) return col(h); r = g = b = 136; }
    r /= 255; g /= 255; b /= 255;
    o = [toLin(r), toLin(g), toLin(b), a, r * .3 + g * .59 + b * .11];
    if (colCache.size > 6000) colCache.clear();
    colCache.set(c, o); return o;
  }
  const hex2 = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  function rgb8(c) { const m = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : (c.match(/[\d.]+/g) || [136, 136, 136]).map(Number); return m; }
  function blend(c1, c2, k) { const a = rgb8(c1), b = rgb8(c2); return '#' + [0, 1, 2].map(i => hex2(a[i] + (b[i] - a[i]) * k)).join(''); }
  const dark = (c, k) => blend(c, '#000000', k), light = (c, k) => blend(c, '#ffffff', k);

  // ---------- 角の丸い箱（丸も筒もこれ1つ）をまとめて描く ----------
  // 頂点：dir＝向き、corner＝どの角か。位置 = corner×(半分の大きさ−丸み) + dir×丸み
  function roundGeo(n) {
    const pos = [], cor = [], idx = [], lon = [], lat = [];
    for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) lon.push([q * Math.PI / 2 + i / n * Math.PI / 2, q]);
    for (let q = 0; q < 2; q++) for (let i = 0; i <= n; i++) lat.push([-Math.PI / 2 + q * Math.PI / 2 + i / n * Math.PI / 2, q]);
    for (const [la, lq] of lat) for (const [lo, oq] of lon) {
      pos.push(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
      cor.push(oq === 0 || oq === 3 ? 1 : -1, lq ? 1 : -1, oq < 2 ? 1 : -1);
    }
    const w = lon.length, h = lat.length;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) {
      const a = y * w + x, b = y * w + (x + 1) % w, c = a + w, d = b + w;
      idx.push(a, c, b, b, c, d);
    }
    // 上と下のふた（箱のとき）
    const cap = (row, up) => { const q = [0, n + 1, 2 * (n + 1), 3 * (n + 1)].map(i => row * w + i); up ? idx.push(q[0], q[2], q[1], q[0], q[3], q[2]) : idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
    cap(0, false); cap(h - 1, true);
    return { pos, cor, idx };
  }
  const VERT_HEAD = `
    attribute vec3 corner; attribute vec4 iPos; attribute vec3 iHalf; attribute vec3 iRad; attribute vec4 iCol; attribute float iEm;
    varying vec4 vCol; varying float vEm;
    vec3 rot2(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x-s*p.y, s*p.x+c*p.y, p.z); }\n`;
  const VERT_POS = `vec3 transformed = rot2(corner * max(iHalf - iRad, vec3(0.)) + position * iRad, iPos.w) + iPos.xyz; vCol = iCol; vEm = iEm;`;
  // つや：空と地面の色が うっすら映り、ふちが明るくなる。床に近い所は少し暗くする（どれも軽い計算だけ）
  const U = { uFl: { value: 0 }, uSky: { value: new THREE.Color('#dfe9ff') }, uGnd: { value: new THREE.Color('#6a5a4c') } };
  function gloss(s) {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).yz;');
    s.fragmentShader = 'varying vec2 vW; uniform float uFl; uniform vec3 uSky, uGnd;\n' + s.fragmentShader.replace(/(vec3 outgoingLight = [^;]+;)/, `$1
      { vec3 vd = normalize(vViewPosition), rf = reflect(-vd, normal); float fr = pow(1. - clamp(dot(normal, vd), 0., 1.), 3.);
        outgoingLight += smoothstep(-200., -120., vW.y) * (mix(uGnd, uSky, smoothstep(-.3, .8, rf.y)) * (.012 + .2 * fr) + uSky * pow(max(dot(rf, vec3(-.27, .74, .62)), 0.), 28.) * .12);
        outgoingLight *= mix(1., .86 + .14 * smoothstep(-1., 6., vW.x), uFl); }`);
  }
  function patch(m, depth) {
    m.onBeforeCompile = s => {
      if (!depth) gloss(s);
      s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_POS);
      if (depth) return;
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = rot2(normalize(position / max(iRad, vec3(.001))), iPos.w);');
      s.fragmentShader = 'varying vec4 vCol; varying float vEm;\n' + s.fragmentShader
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vCol;')
        .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vCol.rgb * vEm;');
    };
    return m;
  }
  function Batch(n, max, transparent, scn, shadow) {
    const g = new THREE.InstancedBufferGeometry(), r = roundGeo(n);
    g.setAttribute('position', new THREE.Float32BufferAttribute(r.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(r.pos, 3));
    g.setAttribute('corner', new THREE.Float32BufferAttribute(r.cor, 3));
    g.setIndex(r.idx);
    const at = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.p = at('iPos', 4); this.h = at('iHalf', 3); this.r = at('iRad', 3); this.c = at('iCol', 4); this.e = at('iEm', 1);
    const mat = patch(new THREE.MeshPhongMaterial({ specular: '#0c0c0c', shininess: 22, transparent, depthWrite: !transparent, dithering: true }));
    const mesh = this.mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.renderOrder = transparent ? 2 : 0;
    if (shadow) { mesh.castShadow = true; mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true); }
    mesh.receiveShadow = !!shadow;
    scn.add(mesh);
    this.g = g; this.max = max; this.n = 0;
  }
  Batch.prototype.add = function (x, y, z, ang, hx, hy, hz, rx, ry, rz, c, a, em) {
    const i = this.n; if (i >= this.max) return; this.n++;
    const p = this.p.array, h = this.h.array, r = this.r.array, k = this.c.array;
    p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z; p[i * 4 + 3] = ang;
    h[i * 3] = hx; h[i * 3 + 1] = hy; h[i * 3 + 2] = hz; r[i * 3] = rx; r[i * 3 + 1] = ry; r[i * 3 + 2] = rz;
    k[i * 4] = Math.min(.84, c[0]); k[i * 4 + 1] = Math.min(.84, c[1]); k[i * 4 + 2] = Math.min(.84, c[2]); k[i * 4 + 3] = a; this.e.array[i] = em;
  };
  Batch.prototype.done = function () {
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const a of [this.p, this.h, this.r, this.c, this.e]) { a.updateRange.count = this.n * a.itemSize; a.needsUpdate = true; }
  };

  // ---------- 場面 ----------
  const scene = new THREE.Scene(), hud = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, 1, 40, 1400);
  cam.matrixAutoUpdate = true;
  const key = new THREE.DirectionalLight('#fff4e0', 1.5);
  key.position.set(-110, 300, 260); key.target.position.set(0, 70, -10);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -170, right: 170, top: 190, bottom: -150, near: 60, far: 800 });
  key.shadow.bias = -.0012; key.shadow.normalBias = 1.1; key.shadow.radius = 3;
  const hemi = new THREE.HemisphereLight('#e4ecff', '#a08a78', 1.35);
  const rim = new THREE.DirectionalLight('#9ab8ff', .55); rim.position.set(180, 120, -120);
  scene.add(key, key.target, hemi, rim);
  const lit = new Batch(6, 900, false, scene, false); // 自分で光る物（影を落とさない）
  const solidL = new Batch(7, 2200, false, scene, true), solidS = new Batch(3, 9000, false, scene, true), clear = new Batch(5, 4000, true, scene, false);
  const grass = new Batch(1, 320, false, scene, false); grass.mesh.receiveShadow = true; // 草：小さいので、かんたんな形で影も落とさない
  const pre = new Batch(4, 4000, true, scene, false); // すける物は、先に奥行きだけ描いて 中身が重なって見えないようにする
  { const m = pre.mesh.material = patch(new THREE.MeshBasicMaterial(), true); m.colorWrite = false; m.depthWrite = true; m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 2; pre.mesh.renderOrder = 1.9; }
  const hudB = new Batch(7, 200, false, hud, false);
  const hk = new THREE.DirectionalLight('#fff4e0', 1.35); hk.position.set(-40, 60, 120);
  hud.add(hk, new THREE.HemisphereLight('#ffffff', '#a89aa8', 1.05));
  const hudCam = new THREE.OrthographicCamera(0, PX, PH - PY, 0, -200, 200);

  // ふんわり光る丸
  const glowG = new THREE.InstancedBufferGeometry(), GM = 700;
  glowG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); glowG.setIndex([0, 1, 2, 0, 2, 3]);
  const gp = new THREE.InstancedBufferAttribute(new Float32Array(GM * 4), 4), gc = new THREE.InstancedBufferAttribute(new Float32Array(GM * 4), 4);
  gp.setUsage(THREE.DynamicDrawUsage); gc.setUsage(THREE.DynamicDrawUsage);
  glowG.setAttribute('iPos', gp); glowG.setAttribute('iCol', gc);
  const glowM = new THREE.Mesh(glowG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 iPos; attribute vec4 iCol; varying vec2 vU; varying vec4 vC; void main(){ vU=position.xy; vC=iCol; gl_Position=projectionMatrix*modelViewMatrix*vec4(iPos.xyz+vec3(position.xy*iPos.w,0.),1.); }',
    fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float d=length(vU); if(d>1.) discard; float k=1.-d; gl_FragColor=vec4(vC.rgb, vC.a*k*k*(3.-2.*k)*1.25); \n#include <encodings_fragment>\n }'
  }));
  glowM.frustumCulled = false; glowM.renderOrder = 1; scene.add(glowM);
  let gN = 0;

  // うしろの空（元の絵の大きな四角をここに塗る。たてはなめらかにのばす）
  const bgC = document.createElement('canvas'); bgC.width = 180; bgC.height = 216;
  const bg = bgC.getContext('2d', { willReadFrequently: true });
  const bgS = document.createElement('canvas'); bgS.width = 180; bgS.height = 27; const bgs = bgS.getContext('2d'); // たてに縮めて、しまをなめらかにする
  const bgT = new THREE.CanvasTexture(bgS); bgT.encoding = THREE.sRGBEncoding; bgT.generateMipmaps = false; bgT.minFilter = bgT.magFilter = THREE.LinearFilter;
  const BZ = -420, bf = (D - BZ) / D;
  // カメラがゆれてもはしが見えないように大きくし、はしの色をのばす
  const bgG = new THREE.PlaneGeometry(PX * bf * 2.4, PY * bf * 2); { const u = bgG.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - .5) * 2.4 + .5, (u.getY(i) - .5) * 2 + .5); }
  const bgM = new THREE.Mesh(bgG, new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: bgT } }, // 色はそのまま出し、しま模様が出ないように ごく細かい粒をまぜる
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/200.,1.); }' }));
  bgM.position.set(0, EYE + (CY - PY / 2) * bf, BZ); bgM.renderOrder = .5; /* 立体のあとに、見えている所だけ塗る */ scene.add(bgM);

  // 床
  const flC = document.createElement('canvas'); flC.width = flC.height = 1024;
  { const g = flC.getContext('2d'); g.scale(4, 4); g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 256, 256); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 1500; i++) { const v = 205 + r() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 7, 1 + r() * 4, r() * 3, 0, 7); g.fill(); } }
  const flT = new THREE.CanvasTexture(flC); flT.wrapS = flT.wrapT = THREE.RepeatWrapping; flT.repeat.set(5, 3); flT.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: flT, dithering: true }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(700, 60, 4), new THREE.MeshLambertMaterial());
  soil.position.set(0, -30.02, NEAR_Z - 2); scene.add(soil);

  // ---------- なめらかな形（横線の積み重ねを1つの形にまとめたもの・屋根・ハートなど） ----------
  const geoCache = new Map(), pools = [[], []], used = [0, 0]; let polyN = 0, tick = 0; // pools：すけない物・すける物
  function polyGeo(key, make) {
    let g = geoCache.get(key);
    if (!g) {
      const { pts, depth, bevel, out } = make(), sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
      const b = bevel;
      g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.05, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: out ? .15 : b * .8, bevelOffset: out ? 0 : -b * .8, bevelSegments: out ? 8 : 5, curveSegments: 1 });
      g.translate(0, 0, -Math.max(.05, depth - 2 * b) / 2); smooth(g);
      geoCache.set(key, g);
      if (geoCache.size > 700) for (const [k, v] of geoCache) { if (v.used < tick - 5) { v.dispose(); geoCache.delete(k); } if (geoCache.size < 400) break; }
    }
    g.used = tick; return g;
  }
  // となり合う面の向きをまぜて、角ばりをなくす（はっきりした角は残す）
  function smooth(g) {
    const p = g.attributes.position, n = g.attributes.normal, m = new Map(), N = p.count, key = i => Math.round(p.getX(i) * 200) + ',' + Math.round(p.getY(i) * 200) + ',' + Math.round(p.getZ(i) * 200), o = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const k = key(i); (m.get(k) || m.set(k, []).get(k)).push(i); }
    for (const L of m.values()) for (const i of L) { let x = 0, y = 0, z = 0; const a = n.getX(i), b = n.getY(i), c = n.getZ(i); for (const j of L) { const u = n.getX(j), v = n.getY(j), w = n.getZ(j); if (a * u + b * v + c * w > .55) { x += u; y += v; z += w; } } const l = Math.hypot(x, y, z) || 1; o[i * 3] = x / l; o[i * 3 + 1] = y / l; o[i * 3 + 2] = z / l; }
    n.array.set(o); n.needsUpdate = true;
  }
  function addPoly(g, x, y, z, ang, sc, c, a, em) {
    const tr = a < OPQ, L = pools[+tr], i = used[+tr]++; let m = L[i];
    if (!m) {
      m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ specular: '#0c0c0c', shininess: 22, transparent: tr, depthWrite: !tr, dithering: true }));
      m.material.onBeforeCompile = gloss; m.receiveShadow = true; m.castShadow = !tr; m.frustumCulled = false; L.push(m); scene.add(m);
    }
    polyN++;
    const k = col(c).map((v, i) => i < 3 ? Math.min(.84, v) : v);
    m.geometry = g; m.visible = true; m.position.set(x, y, z); m.rotation.z = ang; m.scale.setScalar(sc);
    m.material.color.setRGB(k[0], k[1], k[2]); m.material.emissive.setRGB(k[0] * em, k[1] * em, k[2] * em);
    m.material.opacity = tr ? a : 1; m.renderOrder = tr ? 2 + polyN * 1e-4 : 0; return m;
  }

  // ---------- 重なりの高さを覚える表（あとに描いた物を、前に描いた物の手前に置くため） ----------
  const GW = PX, GH = PY, hz = new Float32Array(GW * GH), hs = new Int32Array(GW * GH);
  const OPQ = .93;
  let frameNo = 0;
  function look(x0, y0, x1, y1) { // その範囲でいちばん手前の z。何もなければ null
    x0 = Math.max(0, Math.floor(x0 + .35)); y0 = Math.max(0, Math.floor(y0 + .35)); x1 = Math.min(GW, Math.ceil(x1 - .35)); y1 = Math.min(GH, Math.ceil(y1 - .35));
    let m = -1e9;
    const sx = Math.max(1, (x1 - x0) >> 5), sy = Math.max(1, (y1 - y0) >> 5);
    for (let y = y0; y < y1; y += sy) for (let x = x0, i = y * GW + x0; x < x1; x += sx, i += sx) if (hs[i] === frameNo && hz[i] > m) m = hz[i];
    return m > -1e8 ? m : null;
  }
  function mark(x0, y0, x1, y1, z, dome = 0) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + .01, ry = (y1 - y0) / 2 + .01;
    const a = Math.max(0, Math.round(x0)), b = Math.max(0, Math.round(y0)), c = Math.min(GW, Math.max(a + 1, Math.round(x1))), d = Math.min(GH, Math.max(b + 1, Math.round(y1)));
    for (let y = b; y < d; y++) for (let x = a, i = y * GW + a; x < c; x++, i++) {
      let v = z;
      if (dome) { const u = (x + .5 - cx) / rx, w = (y + .5 - cy) / ry, q = 1 - u * u - w * w; if (q <= 0) continue; v = z - dome * (1 - Math.sqrt(q)); }
      if (hs[i] !== frameNo) { hs[i] = frameNo; hz[i] = v; } else if (v > hz[i]) hz[i] = v;
    }
  }

  // ---------- いまの状態 ----------
  let mt = [1, 0, 0, 1, 0, 0], stack = [], turned = false; // 回転・拡大（ctx.save/rotate など）
  let lastPut = null, balls = [];
  let base = 0;        // いま描いている物の、床の上での奥行き
  let depthLv = 0;     // 道具の中にいるか
  let fl = null;       // 床 {y, c, grass}
  let runs = [];       // 積み重なっている線（まとめる前）
  let last = null;     // 直前の形（同じ色なら同じ高さに置く）
  let bgRun = null, texts = [], lum = 0, drawing = false, zTop = 0;
  const alpha = () => ctx.globalAlpha;

  const oSave = ctx.save.bind(ctx), oRest = ctx.restore.bind(ctx), oTr = ctx.translate.bind(ctx), oRo = ctx.rotate.bind(ctx), oSc = ctx.scale.bind(ctx), oFill = ctx.fillRect.bind(ctx);
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const upd = m => { flush(); mt = m; turned = Math.abs(m[0] - 1) + Math.abs(m[1]) + Math.abs(m[4]) + Math.abs(m[5]) + Math.abs(m[3] - 1) > 1e-6; };
  ctx.save = () => { stack.push(mt); oSave(); };
  ctx.restore = () => { if (stack.length) upd(stack.pop()); oRest(); };
  ctx.translate = (x, y) => { upd(mul(mt, [1, 0, 0, 1, x / S, y / S])); oTr(x, y); };
  ctx.rotate = a => { upd(mul(mt, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0])); oRo(a); };
  ctx.scale = (x, y) => { upd(mul(mt, [x, 0, 0, y, 0, 0])); oSc(x, y); };
  const tx = (x, y) => turned ? [mt[0] * x + mt[2] * y + mt[4], mt[1] * x + mt[3] * y + mt[5]] : [x, y];
  const tsc = () => turned ? Math.hypot(mt[0], mt[1]) : 1;
  const tan = () => turned ? -Math.atan2(mt[1], mt[0]) : 0;

  // 床の上で、画面の y の高さに足があるときの奥行き（手前が +）
  const floorZ = y => { const h = Math.min(FY - y, EYE * .62); return D - D * EYE / (EYE - h); };
  const FAR_Z = -230;

  // 立体を1つ置く。(px,py)：画面のマス、z：まんなかの奥行き、hx,hy,hz：半分の大きさ、r：丸み（数か [x,y,z]）
  // 大きさを変えて描く物（ctx.scale）は、奥行きの位置も同じだけ のばす
  let gz0 = null; const gz = z => gz0 === null || !turned ? z : gz0 + (z - gz0) * tsc();
  function put(px, py, z, hx, hy, hd, r, c, a = 1, ang = 0, em = 0) {
    const k = col(c); a *= k[3]; if (a <= .012 || hx <= 0 || hy <= 0) return;
    z = gz(z); const f = (D - z) / D, s = tsc() * f;
    if (turned) { const q = tx(px, py); px = q[0]; py = q[1]; ang += tan(); }
    hx *= s; hy *= s; hd *= s;
    let rx, ry, rz;
    if (r === 'o') { rx = hx; ry = hy; rz = hd; } else if (typeof r === 'number') { rx = ry = rz = Math.min(r * s, hx, hy, hd); } else { rx = Math.min(r[0] * s, hx); ry = Math.min(r[1] * s, hy); rz = Math.min(r[2] * s, hd); }
    const X = (px - 90) * f, Y = EYE + (CY - py) * f;
    const B = a < OPQ ? clear : em >= .55 ? lit : Math.max(hx, hy) > 2.2 ? solidL : solidS;
    lastPut = { B, i: B.n }; B.add(X, Y, z, ang, hx, hy, hd, rx, ry, rz, k, a < OPQ ? a : 1, em);
    if (a < OPQ && a > .4) pre.add(X, Y, z, ang, hx, hy, hd, rx, ry, rz, k, a, 0);
    if (z > zTop) zTop = z;
  }
  function glow(px, py, z, r, c, a) {
    if (a <= .01 || gN >= GM) return;
    const k = col(c), f = (D - z) / D, q = tx(px, py), i = gN++ * 4;
    gp.array[i] = (q[0] - 90) * f; gp.array[i + 1] = EYE + (CY - q[1]) * f; gp.array[i + 2] = z; gp.array[i + 3] = r * tsc() * f;
    gc.array[i] = k[0]; gc.array[i + 1] = k[1]; gc.array[i + 2] = k[2]; gc.array[i + 3] = Math.min(1, a * k[3]);
  }
  function bbox(x0, y0, x1, y1) {
    if (!turned) return [x0, y0, x1, y1];
    const p = [tx(x0, y0), tx(x1, y0), tx(x0, y1), tx(x1, y1)];
    return [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
  }
  // 手前に描く物の置き場所：重なっていれば その手前、なければ床の奥行き
  function where(b) { const m = look(b[0], b[1], b[2], b[3]); return m === null ? { z: ownBase(b[3]), on: false } : { z: m, on: true }; }
  const ownBase = yb => depthLv ? base : fl && yb > FY + 1.5 && yb <= 216 ? Math.min(NEAR_Z - 3, floorZ(yb)) : 0;

  // 文字のあとに描いた物は、その文字をかくす
  function eraseText(x0, y0, x1, y1, a) {
    for (const t of texts) if (t[0] < x1 && t[2] > x0 && t[1] < y1 && t[3] > y0) {
      oSave(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = a; oFill(x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S); oRest(); return;
    }
  }

  // ---------- 四角 ----------
  let prevC = '#888888';
  const okC = c => typeof c === 'string' ? (prevC = c) : prevC; // 色がないときは前の色（元の canvas と同じ）
  function rect(x, y, w, h, c) {
    c = okC(c);
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
    if (!(w > 0) || !(h > 0)) return;
    const a = alpha() * (col(c)[3]); if (a <= .012) return;
    // 字幕の段
    if (y >= PY - .5) { if (h < 3) { ctx.fillStyle = c; oFill(x * S, y * S, w * S, h * S * .6); } return; }
    if (!turned) {
      const wide = x <= 1 && x + w >= PX - 1;
      // 画面ぜんぶ：はじめなら空、あとからなら 上にかぶせる幕
      if (wide && y <= 1 && h >= 150) {
        flush();
        if (a >= OPQ || !drawing) { if (drawing && a >= OPQ) wipe(); paintBg(x, y, w, h, c, a); return; }
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = c; oFill(0, 0, W * S, (h > 195 ? PY : h) * S); ctx.restore(); return;
      }
      // 空のグラデーション（横線が上からつづく）
      if (bgRun && h <= 12 && Math.abs(y - bgRun.y) < 1.01 && x === bgRun.x && w === bgRun.w) { bgRun.y = y + h; paintBg(x, y, w, h + .5, c, a); return; }
      if (y <= 1 && w >= 40 && ((h <= 12 && w >= 60) || h >= 60)) { flush(); bgRun = { x, w, y: y + h }; paintBg(x, y, w, h, c, a); return; }
      if (wide && h < 40 && y > 1 && y + h < 200 && h >= 14 && !drawing) { paintBg(x, y, w, h, c, a); return; }
      if (wide && !fl && !drawing && a < OPQ && y > 1 && y + h <= 206) { paintBg(x, y, w, h, c, a); return; } // 地面より前にぬる うすい色は 空の色
      // 床
      if (wide && y + h >= FY && y >= 120 && h >= 9) { flush(); if (a > .5 || !fl) { fl = { y, c: a > .5 || !fl ? c : fl.c, grass: false }; } return; }
      if (wide && y + h >= PY - 1 && y >= 60 && h >= 40) { flush(); paintBg(x, y, w, h, c, a); fl = { y: Math.max(y, 150), c, grass: false }; return; }
      if (wide && h <= 3 && fl && y >= fl.y - 1) return;
    }
    drawing = true;
    // 細い線の積み重ね（丸・三角・布・水などを線で描いたもの）→ まとめて なめらかな形に
    const hz2 = h <= 4.01 && w >= h * .9, vt = !hz2 && w <= 3.01 && h > w;
    if (hz2 || vt) {
      const v = !hz2, p = v ? x : y, th = v ? w : h, s0 = v ? y : x, len = v ? h : w; // p：積む向きの位置、s0・len：線のはしと長さ
      for (const r of runs) if (r.v === v && r.c === c && r.a === a && Math.abs(r.th - th) < .01) {
        const L = r.rows[r.rows.length - 1], d = p - L[0], g = Math.abs(d);
        if (g > th * .6 && g <= (len > 6 ? th * 2.3 : th) + .01 && (!r.dir || Math.sign(d) === r.dir) && s0 < L[1] + L[2] + .6 && s0 + len > L[1] - .6 && Math.abs(len - L[2]) < 26 && (v || len > 1.01 || L[2] > 1.01)) { r.dir = Math.sign(d); r.rows.push([p, s0, len]); return; }
      }
      if (runs.length > 5) flush();
      runs.push({ v, c, a, th, dir: 0, rows: [[p, s0, len]] }); return;
    }
    flush(); box(x, y, w, h, c, a);
  }
  function box(x, y, w, h, c, a) {
    const b = bbox(x, y, x + w, y + h), mn = Math.min(w, h), mx = Math.max(w, h);
    if (texts.length && a > .3) eraseText(b[0], b[1], b[2], b[3], a);
    let z, hd;
    const same = last && last.c === c && last.a === a && last.f === frameNo && last.b === base;
    const p = same || (last && last.dot && mx <= 2.1 && last.f === frameNo && last.b === base && Math.abs(x - last.x) <= w + .1 && Math.abs(y - last.y) <= h + .1) ? last.p : where(b);
    if (!p.on) { hd = a < OPQ ? .6 : mx > 60 && mn > 24 ? 2.5 : Math.max(.6, Math.min(7, mn * .42)); z = p.z; }
    else { const t = Math.max(.3, Math.min(2.2, mn * .2)); hd = a < OPQ ? .2 : (t + 1.6) / 2; z = p.z + t - hd; }
    if (last && same && p.on) z += .01;
    const em = lampish(c, w * h);
    put(x + w / 2, y + h / 2, z, w / 2, h / 2, hd, mn <= 2.2 ? mn * .5 : Math.min(2.6, mn * .22), c, a, 0, em);
    if (a > .55) mark(b[0], b[1], b[2], b[3], z + hd);
    last = { c, a, p, f: frameNo, b: base, dot: mx <= 2.1, x, y };
  }
  // 小さくて明るい点は、少し光らせる
  const lampish = (c, s) => { const l = col(c)[4]; return s <= 9 && l > .62 ? .35 : 0; };
  function flush() { if (!runs.length) return; const R0 = runs; runs = []; for (const r of R0) flushRun(r); }
  function flushRun(r) {
    const n = r.rows.length, one = q => r.v ? box(q[0], q[1], r.th, q[2], r.c, r.a) : box(q[1], q[0], q[2], r.th, r.c, r.a);
    if (n < 4) { r.rows.forEach(one); return; }
    if (r.dir < 0) r.rows.reverse();
    let a0 = 1e9, a1 = -1e9; const p0 = r.rows[0][0], p1 = r.rows[n - 1][0] + r.th;
    for (const q of r.rows) { a0 = Math.min(a0, q[1]); a1 = Math.max(a1, q[1] + q[2]); }
    if (r.rows.every(q => Math.abs(q[1] - a0) < .1 && Math.abs(q[1] + q[2] - a1) < .1)) { // まっすぐな四角。すき間があれば（しま模様）1本ずつ
      if (r.rows.every((q, i) => !i || q[0] - r.rows[i - 1][0] <= r.th + .1)) r.v ? box(p0, a0, p1 - p0, a1 - a0, r.c, r.a) : box(a0, p0, a1 - a0, p1 - p0, r.c, r.a); else r.rows.forEach(one);
      return;
    }
    const pc = (p0 + p1) / 2, ac = (a0 + a1) / 2, pl = p1 - p0, al = a1 - a0;
    const key = (r.v ? 'v' : 'h') + r.th + '|' + r.rows.map(q => Math.round((q[0] - p0) * 2) + ',' + Math.round((q[1] - ac) * 2) + ',' + Math.round(q[2] * 2)).join(';');
    shape(key, r.v ? pc : ac, r.v ? ac : pc, r.v ? pl : al, r.v ? al : pl, r.c, r.a, () => {
      const L = [], H = []; // それぞれの線の 始まりと終わりのはし
      r.rows.forEach((q, i) => { const m = q[0] + r.th / 2 - pc, u = q[1] - ac, w = u + q[2]; if (i === 0) { L.push([u, -pl / 2]); H.push([w, -pl / 2]); } L.push([u, m]); H.push([w, m]); if (i === n - 1) { L.push([u, pl / 2]); H.push([w, pl / 2]); } });
      const sm = P => { for (let k = 0; k < 2; k++) { const o = P.map(p => p.slice()); for (let i = 2; i < P.length - 2; i++) P[i][0] = (o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4; } return P; };
      const P = sm(H).concat(sm(L).reverse()); // [線の向き, 積む向き]
      return r.v ? P.map(([u, m]) => [m, -u]) : P.map(([u, m]) => [u, -m]).reverse();
    });
  }
  // pts：まんなかを 0 とした形（上が +）
  function shape(key, cx, cy, w, h, c, a, mk, opt = {}) {
    const b = bbox(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), mn = Math.min(w, h);
    if (texts.length && a > .3 && !opt.keep) eraseText(b[0] + w * .15, b[1] + h * .15, b[2] - w * .15, b[3] - h * .15, a);
    const same = last && last.c === c && last.a === a && last.f === frameNo && last.b === base, p = same ? last.p : where(b);
    let dep = opt.dep || (p.on ? Math.max(1.2, Math.min(5, mn * .22)) : Math.max(1.6, Math.min(14, mn * .5)));
    if (opt.unit) dep = opt.unit * .9; dep = Math.round(dep * 2) / 2;
    const bev = Math.min(dep * .4, mn * .16, 2), z = p.on ? p.z + dep * .3 : p.z, f = (D - z) / D, s = tsc() * f, q = tx(cx, cy);
    const g = opt.unit ? polyGeo(key, () => ({ pts: mk().map(p => [p[0] * .85, p[1] * .88]), depth: .95, bevel: .4, out: true })) : polyGeo(key + '|' + dep, () => ({ pts: clean(mk()), depth: dep, bevel: bev }));
    addPoly(g, (q[0] - 90) * f, EYE + (CY - q[1]) * f, z, tan() + (opt.ang || 0), s * (opt.unit || 1), c, a, opt.em || 0);
    if (a > .55) mark(b[0], b[1], b[2], b[3], z + dep / 2, dep * .4);
    last = { c, a, p, f: frameNo, b: base };
    return z + dep / 2;
  }
  const clean = P => P.filter((p, i) => { const q = P[(i + P.length - 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .04; });

  function paintBg(x, y, w, h, c, a) { bg.globalAlpha = a; bg.fillStyle = c; bg.fillRect(x, Math.floor(y), w, Math.ceil(h + y - Math.floor(y))); }
  // 場面のとちゅうで画面ぜんぶを塗りかえたとき：それまでの立体を消す
  function wipe() { lit.n = solidL.n = solidS.n = grass.n = clear.n = pre.n = gN = polyN = used[0] = used[1] = 0; fl = null; last = null; texts = []; frameNo++; drawing = false; ctx.save(); ctx.setTransform(Q, 0, 0, Q, 0, 0); ctx.clearRect(0, 0, W * S, PY * S); ctx.restore(); }

  // ---------- 丸 ----------
  function isSky(x, y, c) { if (turned || x < 0 || y < 0 || x >= PX || y >= PY) return false; const m = rgb8(c); if (m[0] + m[1] + m[2] > 330) return false; const d = bg.getImageData(x | 0, y | 0, 1, 1).data; return Math.abs(d[0] - m[0]) + Math.abs(d[1] - m[1]) + Math.abs(d[2] - m[2]) < 40; }
  function crescent(R0, u, v, r) { // 半径 R0 の丸から、(u,v) の半径 r の丸を切りとった輪郭
    const d = Math.hypot(u, v), al = Math.atan2(v, u); if (d + r < R0 || d < .2) return Array.from({ length: 40 }, (_, i) => [Math.cos(i * .157) * R0, Math.sin(i * .157) * R0]);
    const p = Math.acos(Math.max(-1, Math.min(1, (R0 * R0 + d * d - r * r) / (2 * R0 * d)))), q = Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - R0 * R0) / (2 * r * d)))), o = [];
    for (let i = 0; i <= 30; i++) { const an = al + p + (2 * Math.PI - 2 * p) * i / 30; o.push([Math.cos(an) * R0, Math.sin(an) * R0]); }
    for (let i = 1; i < 24; i++) { const an = al + Math.PI + q - 2 * q * i / 24; o.push([u + Math.cos(an) * r, v + Math.sin(an) * r]); }
    return o;
  }
  function ball(cx, cy, r, c) {
    c = okC(c);
    flush();
    const a = alpha() * col(c)[3]; if (a <= .012 || r < 0) return;
    r += .5;
    if (cy - r >= PY) return;
    drawing = true;
    const b = bbox(cx - r, cy - r, cx + r, cy + r);
    if (a < .5 && r >= 3.5) { const p = look(b[0], b[1], b[2], b[3]); glow(cx, cy, p === null ? ownBase(b[3]) - 3 : p + .4, r * 1.35, c, a * 1.25); return; }
    if (texts.length && a > .3) eraseText(cx - r * .7, cy - r * .7, cx + r * .7, cy + r * .7, a);
    if (r >= 2.5 && balls.length && isSky(cx, cy, c)) { // 空の色の丸を重ねて欠けさせた物 → 三日月の形にする
      const big = balls.filter(o => o.f === frameNo && o.r > r * .75 && Math.hypot(o.cx - cx, o.cy - cy) < o.r + r - 1 && Math.hypot(o.cx - cx, o.cy - cy) + r > o.r + .4);
      if (big.length) {
        for (const o of big.slice().reverse()) if (o.B && o.i === o.B.n - 1) o.B.n--; balls = []; last = null;
        for (const o of big) { const u = (cx - o.cx) / o.r, v = (cy - o.cy) / o.r, q = r / o.r; ctx.save(); ctx.globalAlpha = o.a; shape('moon' + [u, v, q].map(n => n.toFixed(2)), o.cx, o.cy, o.r * 2, o.r * 2, o.c, o.a, () => crescent(o.r, u * o.r, -v * o.r, r), { em: .35, dep: o.r * .8, keep: true }); ctx.restore(); }
        return;
      }
    }
    const same = last && last.c === c && last.a === a && last.f === frameNo && last.b === base, p = same ? last.p : where(b);
    const hd = p.on ? Math.max(.4, Math.min(6, r * .32)) : Math.min(16, r * .85), z = p.on ? p.z - hd * .15 : p.z;
    put(cx, cy, z, r, r, hd, 'o', c, a, 0, lampish(c, r * r * 3)); if (balls.length > 3) balls.shift(); if (lastPut) balls.push({ cx, cy, r, c, a, f: frameNo, B: lastPut.B, i: lastPut.i });
    if (a > .55) mark(b[0], b[1], b[2], b[3], z + hd, hd);
    last = { c, a, p, f: frameNo, b: base };
  }

  // ---------- 文字 ----------
  const FONT = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif';
  function note(s, x, y, size, align) { const w = String(s).length * size, q = tx(x, y); const l = align === 'left' ? q[0] : align === 'right' ? q[0] - w : q[0] - w / 2; if (q[1] < PY) { texts.push([l, q[1] - size / 2, l + w, q[1] + size / 2]); drawing = true; } }
  // カメラがゆれたとき、手前の物に書いた字がずれないように
  function shift(x, y) { const q = tx(x, y), i = Math.min(GH - 1, Math.max(0, q[1] | 0)) * GW + Math.min(GW - 1, Math.max(0, q[0] | 0)), z = q[1] < PY && hs[i] === frameNo ? hz[i] : 0; return [sway.x * -z / (D - z) , sway.y * z / (D - z)]; }

  const ov = {};
  ov.R = rect;
  ov.P = (x, y, c, s = 1) => rect(x, y, s, s, c);
  ov.disc = ball;
  ov.T = (s, x, y, size, c, align = 'center', a = 1) => {
    s = String(s).replace(/^undefined /, '');
    flush(); if (a <= 0.01) { ctx.globalAlpha = 1; return; }
    const d = shift(x, y);
    ctx.globalAlpha = a; ctx.font = `700 ${size * S * .96}px ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = S * Math.max(1.1, size * .2); ctx.lineJoin = 'round';
    ctx.strokeStyle = col(c)[4] > .4 ? 'rgba(16,12,28,.82)' : 'rgba(255,250,238,.9)';
    const X = (x + d[0]) * S, Y = (y + d[1] + size * .03) * S;
    ctx.strokeText(s, X, Y); ctx.fillStyle = c; ctx.fillText(s, X, Y);
    ctx.globalAlpha = 1; note(s, x, y, size, align);
  };
  ov.L = (s, x, y, size, c, a = 1) => A(a, () => { const d = shift(x, y); ctx.font = `700 ${size * S * .96}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c; ctx.fillText(s, (x + d[0]) * S, (y + d[1]) * S); note(s, x, y, size); });
  ov.B = (s, x, y, size, c) => { // 筆文字：やわらかい影で浮かせる
    flush(); if (alpha() <= .01) return;
    const ltc = col(c)[4] > .42, d = shift(x, y);
    ctx.save(); ctx.font = `${size * S}px "Yuji Syuku", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (ltc) { ctx.shadowColor = 'rgba(8,6,20,.85)'; ctx.shadowBlur = size * .5; ctx.shadowOffsetY = size * .22; }
    else { ctx.shadowColor = 'rgba(255,250,235,.7)'; ctx.shadowBlur = size * .5; }
    ctx.lineWidth = size * S * .035; ctx.lineJoin = 'round'; ctx.strokeStyle = ltc ? 'rgba(20,14,30,.65)' : 'rgba(255,250,235,.5)';
    ctx.strokeText(s, (x + d[0]) * S, (y + d[1]) * S);
    ctx.fillStyle = c; ctx.fillText(s, (x + d[0]) * S, (y + d[1]) * S); ctx.restore(); note(s, x, y, size);
  };
  // 色をまぜる（小数を出さない）
  ov.mix = (c1, c2, k) => { const a = rgb8(c1), b = rgb8(c2), q = i => Math.max(0, Math.min(255, Math.round(a[i] + (b[i] - a[i]) * k))); return `rgb(${q(0)},${q(1)},${q(2)})`; };

  // ============================================================
  // 立体の形
  // ============================================================
  const TAU = Math.PI * 2;
  function limb(x1, y1, x2, y2, r, z, c, a, em = 0) { const l = Math.hypot(x2 - x1, y2 - y1); put((x1 + x2) / 2, (y1 + y2) / 2, z, l / 2 + r, r, r, r, c, a, -Math.atan2(y2 - y1, x2 - x1), em); }
  const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  // 物を置く奥行きを決めて、かたまりで描く
  function group(x0, y0, x1, y1, dep, fn) { flush(); drawing = true; const b = bbox(x0, y0, x1, y1), p = where(b), z = p.on ? p.z + dep * .55 : p.z, g0 = gz0; gz0 = z; fn(z); gz0 = g0; if (alpha() > .5) mark(b[0], b[1], b[2], b[3], z + dep, dep * .3); last = null; return z; }

  // 1コマで2マスほど飛びはねる動きを、とちゅうの高さも通るようにつなぐ（ゆっくりな動きはそのまま）
  const hop = []; let hopN = 0;
  function ease(x, y) {
    const i = hopN++, o = hop[i] || (hop[i] = { f: -9, x: 0, y: 0 }), d = y - o.y;
    if (!warming && o.f === tick - 1 && Math.abs(x - o.x) < 5 && Math.abs(d) < 5) y = o.y + Math.max(-26 * stepT, Math.min(26 * stepT, d));
    if (!warming) { o.f = tick; o.x = x; o.y = y; } return y;
  }
  // 人。(x, y)：足もと
  function human(x, y, o) {
    y = ease(x, y);
    const k = o.k, a = alpha() * (o.a === undefined ? 1 : o.a), H = o.kid ? 30 : 26; if (a <= .012 || k <= 0) return;
    const wd = 6 * k;
    group(x - wd, y - H * k, x + wd, y, 4.6 * k, z => {
      const e = (dx, dy, dz, hx, hy, hd, r, c, em = 0, an = 0) => put(x + dx * k, y + dy * k, z + dz * k, hx * k, hy * k, hd * k, r === 'o' ? 'o' : r * k, c, a, an, em);
      const l = (x1, y1, x2, y2, r, dz, c) => limb(x + x1 * k, y + y1 * k, x + x2 * k, y + y2 * k, r * k, z + dz * k, c, a);
      const gl2 = o.em || 0, d = o.dir || 0;
      const hy = o.kid ? -23.4 : -21.6, hr = o.kid ? 6 : 5, sh = o.kid ? -17 : -15.6, hip = o.kid ? -8.4 : -7.6;
      const big = k > .55;
      // 足とくつ
      if (o.robe) { e(0, -5, 0, 4.7, 5, 3.4, 1.6, o.body, gl2); }
      else { e(-2, hip / 2, 0, 1.55, -hip / 2, 1.7, 1.2, o.pants, gl2); e(2, hip / 2, 0, 1.55, -hip / 2, 1.7, 1.2, o.pants, gl2); }
      if (big) { e(-2.1, -.9, .8, 1.8, .95, 2.4, .9, o.shoe); e(2.1, -.9, .8, 1.8, .95, 2.4, .9, o.shoe); }
      // 体
      e(0, (sh + hip) / 2, 0, 4.1, (hip - sh) / 2 + 1.5, 2.9, 2.1, o.body, gl2);
      if (o.trim && big) { e(0, hip - .6, .1, 4.15, .6, 2.95, .5, o.trim, gl2); e(0, sh + .1, 1.4, 2, .7, 1.7, .6, o.trim, gl2); }
      // うで
      const p = o.pose, dn = [5.7, sh + 7.2], S1 = [3.9, sh + .7];
      const arm = (sx, ex, ey) => { l(sx * S1[0], S1[1], ex, ey, 1.35, .3, o.body); e(ex * 1.06, ey + (ey > S1[1] ? .9 : -.6), .4, 1.35, 1.35, 1.35, 'o', o.skin, gl2); };
      if (p === 'reachR') { arm(-1, -dn[0], dn[1]); arm(1, 10, sh + .2); }
      else if (p === 'reachL') { arm(1, dn[0], dn[1]); arm(-1, -10, sh + .2); }
      else if (p === 'up') { arm(-1, -6.8, sh - 7); arm(1, 6.8, sh - 7); }
      else if (p === 'give') { arm(-1, -dn[0], dn[1]); arm(1, 10.6, sh + 1.4); }
      else if (p === 'wide') { arm(-1, -9.6, sh + 3.6); arm(1, 9.6, sh + 3.6); }
      else if (p === 'hug') { l(-S1[0], S1[1], -4.6, sh + 4, 1.35, 1, o.body); l(S1[0], S1[1], 4.6, sh + 4, 1.35, 1, o.body); l(-4.4, sh + 4.2, 4.4, sh + 4.2, 1.3, 3, o.body); }
      else { arm(-1, -dn[0], dn[1]); arm(1, dn[0], dn[1]); }
      // 頭・かみ・顔
      e(0, hy, 0, hr, hr * .96, hr * .92, 'o', o.skin, gl2 * .6);
      if (o.hair) {
        const hs2 = o.style || 0, hc = o.hair;
        e(0, hy - hr * .2, -hr * .26, hr * 1.09, hr * 1.0, hr * .98, 'o', hc, gl2);
        if (big) { e(-hr * .46 + d * .3, hy - hr * .66, hr * .5, hr * .55, hr * .34, hr * .42, 'o', hc, gl2); e(hr * .46 + d * .3, hy - hr * .66, hr * .5, hr * .55, hr * .34, hr * .42, 'o', hc, gl2); }
        if (hs2 === 1) { e(-hr * .96, hy + hr * .42, -hr * .12, hr * .28, hr * .85, hr * .55, hr * .26, hc); e(hr * .96, hy + hr * .42, -hr * .12, hr * .28, hr * .85, hr * .55, hr * .26, hc); e(0, hy + hr * .5, -hr * .72, hr * .95, hr * .95, hr * .3, hr * .28, hc); }
        else if (hs2 === 2) { e(d ? -d * hr * .7 : 0, hy - hr * 1.18, -hr * .3, hr * .42, hr * .42, hr * .42, 'o', hc); }
        else if (hs2 === 3) { e(-hr * 1.14, hy + hr * .12, -hr * .15, hr * .3, hr * .55, hr * .3, 'o', hc); e(hr * 1.14, hy + hr * .12, -hr * .15, hr * .3, hr * .55, hr * .3, 'o', hc); }
      }
      if (big) {
        const ex = hr * .36, ez = hr * .86, ec = o.eye || '#241a1e', fx = d * hr * .2, f = o.face;
        if (f === 'happy' || o.sleep) { e(fx - ex, hy + hr * .1, ez, hr * .17, hr * .05, .3, .1, ec); e(fx + ex, hy + hr * .1, ez, hr * .17, hr * .05, .3, .1, ec); }
        else {
          const bl = (now * .001 + (hash(o.body) % 40) / 10) % 3.7 > 3.58 ? .2 : 1;
          e(fx - ex, hy + hr * .1, ez, hr * .1, hr * .16 * bl, .4, 'o', ec); e(fx + ex, hy + hr * .1, ez, hr * .1, hr * .16 * bl, .4, 'o', ec);
        }
        e(fx - hr * .56, hy + hr * .38, ez * .84, hr * .14, hr * .08, .3, 'o', '#ff9a9a'); e(fx + hr * .56, hy + hr * .38, ez * .84, hr * .14, hr * .08, .3, 'o', '#ff9a9a');
        if (f === 'smile' || f === 'happy') e(fx, hy + hr * .46, ez * .97, hr * .17, hr * .08, .3, 'o', '#b8404c');
        else if (f === 'sad') { e(fx, hy + hr * .5, ez * .97, hr * .12, hr * .035, .3, .1, '#8a4a4a'); }
        else if (f) e(fx, hy + hr * .46, ez * .97, hr * .07, hr * .045, .3, 'o', '#b8404c');
      }
    });
  }
  const HAIRS = ['#33241e', '#4a3020', '#2a2226', '#5c3c26', '#3a2c38'];
  function personLook(fill, line) {
    const h = hash(line), L = col(line)[4], F = col(fill)[4], std = fill === '#2c2f52' || fill === undefined;
    let body = std ? line : fill, skin = '#ffd9bc', hair = HAIRS[h % 5], em = 0, trim = std ? light(line, .55) : line;
    if (std) { if (L > .8) body = blend(line, '#c8b8a0', .12); }
    else {
      skin = blend(skin, fill, F > .75 ? .3 : L > .55 ? .1 : .4);
      hair = F > .7 ? blend(hair, fill, .45) : F < .16 ? '#15101c' : hair;
      const m = rgb8(line); if (F < .22) skin = blend('#ffd9bc', fill, m[0] > m[1] * 1.7 && m[0] > m[2] * 1.4 ? .55 : .1); // 赤い線の黒い人（悪い役）だけ 暗い顔に
    }
    return { body, trim, skin, hair, em, pants: dark(body, .5), shoe: '#3a2c2c', style: std ? [0, 1, 0, 2, 3, 0, 1][h % 7] : 0 };
  }

  const sig = {}; // 名前 → [元の引数の書き方（この書き出しのときだけ入れかえる）, 立体の道具]
  const def = (n, args, fn) => { (sig[n] = sig[n] || []).push([args, fn]); };

  def('person', 'x, y, fill', (x, y, fill = '#2c2f52', line = '#9a90d0', pose = 'down', k = 1, a = 1) => A(a, () => human(x, y, { k, pose, ...personLook(fill, line) })));
  def('personShape', 'x, y, c, pose, k', (x, y, c, pose, k) => human(x, y, { k, pose, body: c, pants: dark(c, .2), skin: light(c, .12), hair: c, shoe: dark(c, .3) }));
  def('praying', 'x, y, line', (x, y, line, k = 1, a = 1) => A(a, () => { human(x, y, { k, pose: 'hug', ...personLook('#2c2f52', line), face: 'happy' }); const z = look(x - 2 * k, y - 13 * k, x + 2 * k, y - 9 * k) || base; put(x, y - 13.6 * k, z + .8 * k, 1.3 * k, 2.6 * k, 1.3 * k, 1 * k, '#ffd9bc', alpha()); }));
  def('kid', 'x, y, o = {}', (x, y, o = {}) => A(o.a === undefined ? 1 : o.a, () => { const top = o.top || '#cfe8dc'; human(x, y, { kid: true, k: o.k || 1, pose: o.pose || 'down', dir: o.dir || 0, face: o.face || 'calm', hair: o.hair || '#5a3a24', body: top, pants: o.pants || '#4a4038', skin: o.skin || '#ffdcc0', shoe: '#3a2a2a', style: hash(o.hair || '') % 2 }); }));
  def('granny', 'x, y, o = {}', (x, y, o = {}) => A(o.a === undefined ? 1 : o.a, () => human(x, y, { kid: true, k: o.k || 1, dir: o.dir || 1, face: o.face === 'smile' ? 'happy' : 'sad', hair: '#e6e2de', body: '#8a4a48', trim: '#b0a060', pants: '#6a5a48', skin: '#f0d0b0', shoe: '#2a2020', robe: true, style: 2 })));

  // 太陽
  def('sun', 'cx, cy, t, r = 13', (cx, cy, t, r = 13) => {
    flush(); drawing = true; const a = alpha(), p = where([cx - r, cy - r, cx + r, cy + r]), z = p.on ? p.z + r * .3 : p.z - 14;
    glow(cx, cy, z - r * .4, r * 3.1, '#ff9a3a', a * (.55 + .08 * Math.sin(t * 6))); glow(cx, cy, z - r * .3, r * 1.9, '#ffd070', a * .8);
    for (let i = 0; i < 12; i++) { const an = i * TAU / 12 + t * .3, l = i % 2 ? 1.72 : 1.5; limb(cx + Math.cos(an) * r * 1.3, cy + Math.sin(an) * r * 1.3, cx + Math.cos(an) * r * l, cy + Math.sin(an) * r * l, r * .075, z, '#ffc63a', a, .8); }
    put(cx, cy, z, r, r, r, 'o', '#ffb02e', a, 0, .75); put(cx - r * .1, cy - r * .1, z + r * .12, r * .92, r * .92, r * .92, 'o', '#ffc840', a, 0, .7);
    mark(cx - r, cy - r, cx + r, cy + r, z + r, r); last = null;
  });
  // 星空
  def('drawStars', 't, a = 1', (t, a = 1) => { flush(); const f = alpha(); for (const s of stars) { const b = .5 + .5 * Math.sin(t * 3 + s.p); glow(s.x, s.y, -400, s.s === 2 ? 2.6 : 1.5, '#eaf0ff', f * a * (.3 + .7 * b)); } });
  // 地面
  def('ground', "c = '#5a3d24'", (c = '#5a3d24') => { flush(); fl = { y: FY, c: '#4f9a46', soil: c, grass: true }; });
  // 雲
  const puff = (cx, cy, k, c, a, z0 = -34) => { flush(); drawing = true; const w = where([cx - 11 * k, cy - 8 * k, cx + 17 * k, cy + 5 * k]), z = w.on ? w.z + 3 : z0; [[-7, .5, 5.2], [0, -2.4, 7], [7, -1.4, 7.4], [13, 1.4, 4.8], [3, 2, 5.6], [-2, 1.8, 5.4], [9, 2.2, 5]].forEach(([x, y, r], i) => put(cx + x * k, cy + y * k, z + (i % 3) * k, r * k, r * .82 * k, r * .85 * k, 'o', c, a, 0, .12)); mark(cx - 11 * k, cy - 8 * k, cx + 17 * k, cy + 6 * k, z + 6 * k, 4); last = null; };
  def('cloud', 'cx, cy, a = 1)', (cx, cy, a = 1) => puff(cx, cy, 1, '#f8fbff', alpha() * a));
  def('tintCloud', 'cx, cy, c, a = 1', (cx, cy, c, a = 1) => puff(cx, cy, 1, c, alpha() * a));
  def('darkCloud', 'cx, cy, t, a = 1', (cx, cy, t, a = 1, rain = true) => { const f = alpha() * a; puff(cx - 2, cy, 1.15, '#565170', f, -4); if (rain) for (let i = 0; i < 7; i++) { const q = (t * 1.4 + i / 7) % 1; put(cx - 11 + i * 4.6, cy + 9 + q * 15, 0, .35, 1.6, .35, .35, '#8ab0f0', f * (1 - q * .4), 0, .3); } });
  def('cloud', 'cx, cy, k = 1, dark', (cx, cy, k = 1, dk = false) => puff(cx - 3 * k, cy, k * 1.05, dk ? '#565170' : '#f8fbff', alpha()));
  def('cloud', 'cx, cy, k = 1', (cx, cy, k = 1, c) => puff(cx - 3 * k, cy, k * 1.05, typeof c === 'string' ? c : '#f8fbff', alpha()));
  // 木
  def('tree', 'cx, by, s, t, a = 1', (cx, by, s, t, a = 1) => A(a, () => group(cx - 10, by - 32, cx + 10, by, 8, z => {
    const f = alpha(), c = ['#ffb4cc', '#4aa848', '#e8923a', '#eaf2ff'][s] || '#4aa848', c2 = ['#ffd0e0', '#66bc58', '#f0b04a', '#ffffff'][s] || '#66bc58';
    put(cx, by - 8, z, 1.7, 8.5, 1.7, 1.2, '#7a5434', f); limb(cx, by - 11, cx + 5, by - 17, .8, z, '#7a5434', f); limb(cx, by - 10, cx - 5, by - 16, .8, z, '#7a5434', f);
    [[0, -24, 0, 7.6, 0], [-5.4, -20, 1, 5.4, 0], [5.6, -20.4, 1.4, 5.2, 1], [-3, -27.4, 1, 4.8, 1], [4, -26.6, 0, 5, 0], [0, -19.4, 4, 5, 1]].forEach(([x, y, dz, r, q]) => put(cx + x + Math.sin(t * 1.4 + x) * .25, by + y, z + dz, r, r * .94, r, 'o', q ? c2 : c, f));
    if (s === 0 || s === 2) for (let i = 0; i < 4; i++) { const q = (t * .35 + i / 4) % 1; put(cx - 9 + i * 6 + Math.sin(q * 9 + i) * 2.4, by - 16 + q * 16, z + 7, .8, .55, .3, 'o', c2, f, q * 9); }
  })));
  // 家
  def('house', 'cx, by, light = 1, dark = 0, a = 1', (cx, by, lit = 1, dk = 0, a = 1) => A(a, () => group(cx - 14, by - 34, cx + 14, by, 11, z => {
    const f = alpha(), m = ov.mix, em = lit * .8, F = z + 9.4;
    put(cx, by - 11, z, 12, 11.5, 9, 1, m('#f0e2c4', '#565068', dk), f);
    gable(cx, by - 21, z, 15.5, 13, 23, m('#cf5c48', '#4a3448', dk), f);
    put(cx + 7, by - 31, z - 2, 1.6, 4, 1.6, .5, m('#a08070', '#3a3448', dk), f);
    put(cx, by - 6, F, 3, 6.2, .7, .7, m('#8a5a3a', '#2a2030', dk), f); put(cx + 1.7, by - 6, F + .8, .45, .45, .45, 'o', '#ffd84a', f);
    [-7.6, 7.6].forEach(x => { put(cx + x, by - 15.4, F, 3, 3.1, .5, .5, '#fff8ea', f); put(cx + x, by - 15.4, F + .3, 2.4, 2.5, .5, .4, m('#3a3f5c', '#ffd668', lit), f, 0, em); put(cx + x, by - 15.4, F + .6, .25, 2.5, .4, .2, '#fff8ea', f); put(cx + x, by - 15.4, F + .6, 2.4, .25, .4, .2, '#fff8ea', f); if (lit > .3) glow(cx + x, by - 15.4, F + 1, 7, '#ffd668', f * lit * .35); });
  })));
  // 三角屋根（奥行きのある三角柱）
  function gable(cx, by, z, hw, h, dep, c, a) { const g = polyGeo('gable' + hw + ',' + h + ',' + dep, () => ({ pts: [[-hw, 0], [hw, 0], [hw * .1, h], [-hw * .1, h]], depth: dep, bevel: .8 })), f = (D - z) / D, q = tx(cx, by); addPoly(g, (q[0] - 90) * f, EYE + (CY - q[1]) * f, z, tan(), tsc() * f, c, a, 0); }
  // 花
  def('flower', "cx, by, g = 0, c = '#ff8ab0'", (cx, by, g = 0, c = '#ff8ab0') => group(cx - 4, by - 19, cx + 5, by, 3, z => {
    const f = alpha(), m = ov.mix, hx = cx + g * 4, hy = by - 15 + g * 8, st = m('#4aa044', '#6a6050', g), pc = m(c, '#6a6468', g);
    limb(cx, by, hx, hy, .5, z, st, f); put(cx + 2, by - 5, z, 2.1, .8, .5, 'o', st, f, .5); put(cx - 2, by - 7, z, 2.1, .8, .5, 'o', st, f, -.5);
    for (let i = 0; i < 6; i++) { const an = i * TAU / 6; put(hx + Math.cos(an) * 2.5, hy + Math.sin(an) * 2.5, z + .8, 1.75, 1.75, .8, 'o', pc, f); }
    put(hx, hy, z + 1.5, 1.35, 1.35, 1, 'o', m('#ffd84a', '#7a7050', g), f, 0, .2);
  }));
  // ハート
  const HP = []; for (let i = 0; i < 56; i++) { const t = i / 56 * TAU; HP.push([Math.pow(Math.abs(Math.sin(t)), 2.4) * Math.sign(Math.sin(t)) * .84, Math.max(-.82, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 20.5)]); }
  function heart3(cx, cy, r, c, em = .15) {
    flush(); drawing = true; const a = alpha(); if (a < .012 || r <= 0) return;
    const b = [cx - r, cy - r, cx + r, cy + r], p = where(bbox(...b)), z = p.on ? p.z + r * .25 : p.z, f = (D - z) / D, q = tx(cx, cy);
    const g = polyGeo('heart', () => ({ pts: HP.map(v => v.slice()).reverse(), depth: .82, bevel: .34, out: true }));
    addPoly(g, (q[0] - 90) * f, EYE + (CY - q[1]) * f, z, tan() + Math.sin(now * .002 + cx) * .05, r * 1.05 * tsc() * f, c, a, em);
    if (a > .55) mark(b[0], b[1], b[2], b[3], z + r * .45, r * .3); last = null;
  }
  def('heart', 'cx, cy, r, c', (cx, cy, r, c) => heart3(cx, cy + r * .2, r * 1.05, c));
  def('smallHeart', 'x, y, c', (x, y, c = '#ff6a7a') => heart3(x + 1.5, y + 2, 3, c, .3));
  // きらきら・花火・光の輪・光の帯
  def('spark', 'x, y, c', (x, y, c = '#fff1b0', s = 2) => { flush(); const a = alpha(), z = (look(x - s, y - s, x + s, y + s) ?? ownBase(0)) + 1.5, r = s + .9; glow(x + .5, y + .5, z, r * 2.1, c, a * .6); limb(x + .5 - r, y + .5, x + .5 + r, y + .5, .26, z, c, a, 1); limb(x + .5, y + .5 - r, x + .5, y + .5 + r, .26, z, c, a, 1); put(x + .5, y + .5, z, .8, .8, .8, 'o', c, a, .78, 1); });
  def('firework', 'cx, cy, q, c', (cx, cy, q, c) => { if (q <= 0 || q >= 1) return; flush(); const a = (1 - q) * alpha(); glow(cx, cy, -20, 10 + q * 26, c, a * .35); for (let j = 0; j < 2; j++) for (let i = 0; i < 14; i++) { const an = i * TAU / 14 + j * .22, l = (4 + q * 22) * (j ? .6 : 1), dz = (j ? 14 : 4) * q, x = cx + Math.cos(an) * l, y = cy + Math.sin(an) * l + q * q * 4; put(x, y, -16 + dz, .85, .85, .85, 'o', c, a, 0, 1); glow(x, y, -16 + dz, 3, c, a * .6); } });
  def('halo', 'cx, cy, r, t, c', (cx, cy, r, t, c = '#ffd84a', a = 1) => { flush(); const f = alpha() * a, z = ownBase(cy + r) - 7; glow(cx, cy, z - 1, r * 1.7, c, f * (.55 + .12 * Math.sin(t * 4))); ringOf(cx, cy, r, .55, z, light(c, .25), f * .95, .8); });
  function ringOf(cx, cy, r, th, z, c, a, em = 0) { const n = Math.max(14, Math.round(r * 1.7)), l = Math.PI * r / n; for (let i = 0; i < n; i++) { const an = i * TAU / n; put(cx + Math.cos(an) * r, cy + Math.sin(an) * r, z, l + th * .6, th, th, th, c, a, -an - Math.PI / 2, em); } }
  def('ring', "cx, cy, r, c = '#6fe0a0', a = 1", (cx, cy, r, c = '#6fe0a0', a = 1) => { flush(); if (r <= 0) return; const p = look(cx - r, cy - r, cx + r, cy + r); ringOf(cx, cy, r, 1.35, (p ?? ownBase(0)) + 1.5, c, alpha() * a, .3); });
  def('rays', 'cx, a, t', (cx, a, t, yEnd = 202) => { if (a <= 0) return; flush(); const f = alpha(); for (let i = -3; i <= 3; i++) { const k = f * a * (.17 + .07 * Math.sin(t * 3 + i)), x1 = cx + i * 5, x2 = cx + i * (5 + yEnd * .14), l = Math.hypot(x2 - x1, yEnd); put((x1 + x2) / 2, yEnd / 2, -26 + i * 1.5, 2.4 + Math.abs(i) * .5, l / 2, .3, .3, '#fff1b0', k, Math.atan2(x2 - x1, yEnd), 1); } glow(cx, 4, -26, 40, '#fff1b0', f * a * .5); });
  // 地球
  def('globe', 'cx, cy, r, t, k = 1, a = 1', (cx, cy, r, t, k = 1, a = 1) => A(a, () => group(cx - r, cy - r, cx + r, cy + r, r, z => {
    const f = alpha(), m = ov.mix, sea = m('#3a4a68', '#2f78dc', k), g = m('#4a5a4a', '#58b850', k);
    glow(cx, cy, z - r * .5, r * 1.7, '#8ac8ff', f * (.25 + .3 * k)); put(cx, cy, z, r, r, r, 'o', sea, f, 0, .08);
    [[0, .35, .36], [.7, .05, .3], [1.2, -.4, .24], [2.4, .45, .42], [3.1, .1, .3], [3.6, -.35, .26], [4.7, .3, .34], [5.3, -.15, .3], [1.9, .75, .2], [4.1, -.75, .3]].forEach(([lo, la, s]) => { const L = lo + t * .35, cl = Math.sqrt(1 - la * la), X = Math.sin(L) * cl, Z = Math.cos(L) * cl; if (Z < -.15) return; const q = 1 - s * .32; put(cx + X * r * q, cy - la * r * q, z + Z * r * q, r * s * (.35 + .65 * Math.abs(Z)), r * s * .85, r * s * .75, 'o', g, f); });
  })));
  // 火・けむり・ろうそく
  const flameAt = (x, y, z, k, t, f) => { const w = Math.sin(t * 11 + x) * .5; glow(x, y - 4 * k, z + 2, 11 * k, '#ff8a3a', f * .55); put(x, y - 3.4 * k, z, 3 * k, 4 * k, 3 * k, 'o', '#ff7030', f, 0, .9); put(x + w * k * .6, y - 6.2 * k, z + .5, 1.9 * k, (4 + w) * k, 1.9 * k, 'o', '#ff9a3a', f, w * .2, .9); put(x, y - 3 * k, z + 1.8 * k, 1.6 * k, (2.6 + w * .5) * k, 1.6 * k, 'o', '#ffe070', f, 0, 1); };
  def('fire', 'cx, by, t, a = 1)', (cx, by, t, a = 1) => { flush(); const p = where([cx - 4, by - 9, cx + 4, by]); flameAt(cx, by, p.z + 2, 1.05, t, alpha() * a); mark(cx - 3, by - 8, cx + 3, by, p.z + 5); last = null; });
  def('candle', 'cx, by, t, a = 1', (cx, by, t, a = 1) => A(a, () => group(cx - 2, by - 11, cx + 2, by, 2, z => { const f = alpha(); put(cx, by - .7, z, 3.4, .8, 3.4, .7, '#c8a050', f); put(cx, by - 5.4, z, 1.9, 5, 1.9, 1, '#fbf4e2', f); flameAt(cx, by - 10, z, .5, t, f); })));
  def('smoke', 'cx, by, t, a = 1', (cx, by, t, a = 1) => { flush(); const f = alpha() * a, z = ownBase(by); for (let i = 0; i < 6; i++) { const q = (t * .4 + i / 6) % 1; glow(cx + Math.sin(q * 6 + i) * 3, by - q * 46, z + 2, 5 + q * 8, '#6a6470', f * .75 * (1 - q)); } });
  // 山・岩
  def('hill', "cx, by, w, h, c = '#5a7a3a'", (cx, by, w, h, c = '#5a7a3a') => { flush(); drawing = true; const a = alpha(), z = where(bbox(cx - w * .35, by - h * .8, cx + w * .35, by)), zz = z.on ? z.z - 2 : (by >= 205 ? 20 : Math.min(base, -30)); put(cx, by, zz, w / 2, h, Math.min(24, w * .22), 'o', c, a); for (let y = by - h; y < by; y += 4) { const q = Math.sqrt(1 - Math.pow((by - y) / h, 2)) * w / 2; if (q > 1) mark(cx - q, y, cx + q, y + 4, zz + 4); } last = null; });
  def('rock', 'cx, by, r, a = 1', (cx, by, r, a = 1) => A(a, () => group(cx - r, by - r * 2, cx + r, by, r * .8, z => { const f = alpha(); put(cx, by - r * .95, z, r, r, r * .85, [r * .7, r * .75, r * .6], '#7a7480', f); put(cx - r * .35, by - r * 1.35, z + r * .25, r * .55, r * .5, r * .55, [r * .4, r * .4, r * .4], '#928c98', f); put(cx + r * .5, by - r * .5, z + r * .3, r * .5, r * .48, r * .5, [r * .35, r * .35, r * .35], '#68626e', f); })));
  // 筆文字のうしろの帯
  def('titleBand', 'a = 1', (a = 1) => { const f = alpha() * a * .5; const g = ctx.createLinearGradient(0, 20 * S, 0, 90 * S); g.addColorStop(0, 'rgba(13,11,24,0)'); g.addColorStop(.25, 'rgba(13,11,24,1)'); g.addColorStop(.75, 'rgba(13,11,24,1)'); g.addColorStop(1, 'rgba(13,11,24,0)'); ctx.save(); ctx.globalAlpha = f; ctx.fillStyle = g; oFill(0, 20 * S, W * S, 70 * S); ctx.restore(); });
  // 吹き出し
  def('bubble', 'cx, cy, s, a = 1', (cx, cy, s, a = 1) => { A(a, () => group(cx - 8, cy - 8, cx + 8, cy + 8, 2.4, z => { const f = alpha(); put(cx, cy, z, 8.8, 8.4, 2.4, 'o', '#fbf4e4', f); put(cx - 7, cy + 8, z, 1.8, 1.7, 1.2, 'o', '#fbf4e4', f); put(cx - 10, cy + 11, z, 1, 1, .8, 'o', '#fbf4e4', f); })); ov.T(s, cx, cy, 10, '#8a2a20', 'center', a); });
  def('say', 'cx, cy, s, c', (cx, cy, s, c = '#2a5a2a', a = 1) => { if (a <= 0) return; const w = s.length * 8 + 8; A(a, () => group(cx - w / 2, cy - 7, cx + w / 2, cy + 7, 1.8, z => { const f = alpha(); put(cx, cy, z, w / 2, 7.4, 1.8, [5, 5, 1.6], '#fbf4e4', f); put(cx, cy + 8, z, 1.8, 1.8, 1.1, .3, '#fbf4e4', f, .78); })); ov.L(s, cx, cy + .5, 8, c, a); });
  def('rumor', 'cx, cy, s, a = 1', (cx, cy, s, a = 1) => { if (a <= 0) return; const w = s.length * 7 + 8; A(a, () => group(cx - w / 2, cy - 7, cx + w / 2, cy + 7, 1.8, z => { const f = alpha(); put(cx, cy, z - .4, w / 2 + .8, 7.6, 1.6, [5, 5, 1.4], '#9a68c4', f); put(cx, cy, z, w / 2, 6.8, 1.8, [4.6, 4.6, 1.6], '#43305a', f); put(cx - 2, cy + 8, z, 1.7, 1.7, 1, .3, '#43305a', f, .78); })); ov.T(s, cx, cy, 7, '#e8c4ff', 'center', a); });

  // 点の集まりで描いた絵（神様・閻魔・観音など）：色ごとに輪郭をなめらかにたどり、重ねた立体にする
  const sprCache = new Map();
  function trace(cells, w, h) { // cells[y][x]：0/1 → なめらかな輪郭（外まわりと穴）
    const N = 4, gw = (w + 2) * N + 1, gh = (h + 2) * N + 1, at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && cells[y][x] ? 1 : 0;
    let v = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { // まわりの点とまぜて ぼかす
      const fx = i / N - 1, fy = j / N - 1; let s = 0, t = 0;
      for (let y = Math.floor(fy - 1.2); y <= fy + 1.2; y++) for (let x = Math.floor(fx - 1.2); x <= fx + 1.2; x++) { const d = Math.hypot(x + .5 - fx, y + .5 - fy), q = Math.exp(-d * d * 2.4); s += q * at(x, y); t += q; }
      v[j * gw + i] = s / t - .43;
    }
    const next = new Map(), P = (a, b) => { const t = v[a] / (v[a] - v[b]), ax = a % gw, ay = a / gw | 0, bx = b % gw, by = b / gw | 0; return [((ax + (bx - ax) * t) / N - 1), ((ay + (by - ay) * t) / N - 1)]; };
    const E = (a, b) => a < b ? a + '_' + b : b + '_' + a, pts = {};
    const seg = (a1, b1, a2, b2) => { const k1 = E(a1, b1), k2 = E(a2, b2); pts[k1] = P(a1, b1); pts[k2] = P(a2, b2); next.set(k1, k2); };
    for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
      const a = j * gw + i, b = a + 1, c = b + gw, d = a + gw, k = (v[a] > 0 ? 1 : 0) | (v[b] > 0 ? 2 : 0) | (v[c] > 0 ? 4 : 0) | (v[d] > 0 ? 8 : 0);
      const T = [a, b], Rr = [b, c], B = [d, c], Le = [a, d], g = (p, q) => seg(p[0], p[1], q[0], q[1]);
      ({ 1: () => g(Le, T), 2: () => g(T, Rr), 3: () => g(Le, Rr), 4: () => g(Rr, B), 5: () => { g(Le, T); g(Rr, B); }, 6: () => g(T, B), 7: () => g(Le, B), 8: () => g(B, Le), 9: () => g(B, T), 10: () => { g(T, Rr); g(B, Le); }, 11: () => g(B, Rr), 12: () => g(Rr, Le), 13: () => g(Rr, T), 14: () => g(T, Le) }[k] || (() => {}))();
    }
    const loops = [];
    while (next.size) { const st = next.keys().next().value, L = []; let k = st; while (next.has(k)) { const n = next.get(k); next.delete(k); L.push(pts[k]); k = n; } if (L.length > 6) loops.push(L); }
    return loops;
  }
  function sprParts(map, pal) {
    const w = Math.max(...map.map(q => q.length)), h = map.length, out = [];
    const layer = (test, c, z, dep) => {
      const loops = trace(map.map(q => [...q.padEnd(w, '.')].map(ch => test(ch))), w, h).map(L => L.map(p => new THREE.Vector2(p[0] - w / 2, h / 2 - p[1])));
      const area = THREE.ShapeUtils.area, outer = loops.filter(L => area(L) * area(loops.reduce((a, b) => Math.abs(area(a)) > Math.abs(area(b)) ? a : b)) > 0), holes = loops.filter(L => !outer.includes(L));
      const shapes = outer.map(L => new THREE.Shape(L)); // 穴は、それを囲む形に入れる
      const inside = (p, L) => { let c2 = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i].y > p.y) !== (L[j].y > p.y) && p.x < (L[j].x - L[i].x) * (p.y - L[i].y) / (L[j].y - L[i].y) + L[i].x) c2 = !c2; return c2; };
      holes.forEach(H => { const i = outer.findIndex(L => inside(H[0], L)); if (i >= 0) shapes[i].holes.push(new THREE.Path(H)); });
      if (!shapes.length) return;
      const g = new THREE.ExtrudeGeometry(shapes, { depth: dep, bevelEnabled: true, bevelThickness: .3, bevelSize: .16, bevelOffset: -.12, bevelSegments: 2, curveSegments: 1 });
      g.translate(0, 0, z); smooth(g); out.push({ g, c: col(c)[4] > .5 ? dark(c, .15 + .1 * col(c)[4]) : c }); // 白や肌色は、白とびしないように少し暗く
    };
    const cs = [...new Set(map.join('').split(''))].filter(ch => pal[ch]), n = ch => map.join('').split(ch).length - 1;
    cs.sort((a, b) => n(b) - n(a));
    layer(ch => pal[ch] ? 1 : 0, pal[cs[0]], -1.6, 2.4);                       // 体ぜんたい（いちばん多い色）
    cs.slice(1).forEach((c, i) => layer(ch => ch === c ? 1 : 0, pal[c], .6, .75 + i * .12)); // ほかの色は、その上に
    return out;
  }
  def('spr', 'map, pal, cx, cy', (map, pal, cx, cy, k = 1, flip = false, a = 1) => A(a, () => {
    let m = sprCache.get(map); if (!m) sprCache.set(map, m = new Map()); let p = m.get(pal); if (!p) m.set(pal, p = sprParts(map, pal));
    const w = Math.max(...map.map(q => q.length)) * k, h = map.length * k, f0 = alpha();
    group(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 2 * k, z => { const f = (D - z) / D, q = tx(cx, cy); for (const o of p) { o.g.used = 1e12; const m = addPoly(o.g, (q[0] - 90) * f, EYE + (CY - q[1]) * f, z, tan(), k * tsc() * f, o.c, f0, 0); if (flip) m.scale.x *= -1; } });
  }));

  // ---------- 字幕の左の読み手（立体のちびキャラ） ----------
  def('speakerDot', 'v, ox, oy, t, talk', (v, ox, oy, t, talk) => {
    flush(); const sp = SPK[v]; if (!sp) return;
    const p = sp.pal, M = sp.map, X = 16, bob = talk ? Math.abs(Math.sin(t * 9)) * .8 : Math.sin(t * 2) * .2, tilt = Math.sin(t * (talk ? 5 : 1.4)) * (talk ? .07 : .03);
    const Y = v => 244 - v - 2 + 0; // 下から
    const q = (dx, dy, dz, hx, hy, hd, r, c, an = 0, em = 0) => { const u = dy - 9, xx = dx * Math.cos(tilt) + u * Math.sin(tilt), yy = u * Math.cos(tilt) - dx * Math.sin(tilt) + 9; if (r === 'o') hudB.add(X + xx, 15.5 + yy + bob, dz, an - tilt, hx, hy, hd, hx, hy, hd, col(c), 1, em); else { const m = Math.min(r, hx, hy, hd); hudB.add(X + xx, 15.5 + yy + bob, dz, an - tilt, hx, hy, hd, m, m, m, col(c), 1, em); } };
    const H = p.H, hs2 = p.C || H, cnt = {}; M.slice(11).forEach(r => [...r].forEach(ch => { if (ch !== '.' && ch !== 'H' && ch !== 'S' && ch !== 'D' && ch !== 'd') cnt[ch] = (cnt[ch] || 0) + 1; }));
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]), body = p[top[0]] || '#8888aa', sub = p[top[1]] || light(body, .4);
    // 体
    q(0, 3.6, 0, 5.2, 4, 3.6, 2.6, body); q(0, 5.6, 2.2, 2.1, 1.8, 1.9, 1, sub); q(-5, 3.6, .6, 1.5, 3, 1.6, 1.4, body, -.25); q(5, 3.6, .6, 1.5, 3, 1.6, 1.4, body, .25);
    // 頭
    q(0, 14, 0, 7.2, 6.7, 6.6, 'o', p.S);
    q(0, 15.6, -1.7, 7.9, 7, 7.2, 'o', H);
    q(-3.2, 18.6, 3.9, 3.7, 1.9, 2.6, 'o', H, .35); q(3.2, 18.6, 3.9, 3.7, 1.9, 2.6, 'o', H, -.35); q(0, 19, 4.3, 2.4, 1.7, 2.4, 'o', p.h || H);
    const side = M[9][0] !== '.' || M[10][0] !== '.', long = M[12][0] !== '.' || M[12][1] === 'H';
    if (side) { const l = long ? 7 : 4.4, yy = long ? 9.5 : 11.6; q(-7.1, yy, 0, 1.7, l, 2.5, 1.6, H); q(7.1, yy, 0, 1.7, l, 2.5, 1.6, H); }
    if (M[8].startsWith('D') || M[8].startsWith('H') && M[0].startsWith('D')) [-1, 1].forEach(s => { q(s * 8.4, 13, -.5, 2, 2.4, 2, 'o', p.D); q(s * 8.6, 9.6, -.5, 1.7, 2.4, 1.7, 'o', p.d || p.D); });
    if (M[0].startsWith('DD')) [-1, 1].forEach(s => q(s * 6.6, 20.6, -.6, 2.2, 2.2, 2, 'o', p.D));
    if (/^\.H[Hh]\./.test(M[1]) || M[0].startsWith('.HH.')) [-1, 1].forEach(s => { q(s * 5, 22, -.4, 1.9, 2.7, 1.3, .9, H, -s * .3); q(s * 5, 21.8, .8, 1, 1.7, .5, .5, p.I || p.h || '#f2a0b0', -s * .3); });
    if (M[0].startsWith('PP')) [-1, 1].forEach(s => q(s * 6.4, 20.4, -.4, 2.4, 1.7, 1.6, 'o', p.P, s * .5));
    if (p.C) { q(0, 21, .8, 6, 2.2, 4.4, 1.6, p.C); q(0, 21, 5.1, 1.7, .5, .4, .2, p.X); q(0, 21, 5.1, .5, 1.7, .4, .2, p.X); }
    if (/YY|RR|FYF|Rk/.test(M[0] + M[1])) { const f = p.F && p.Y ? p.Y : p.Y || p.R; q(5.2, 20, 3, 1.9, 1.5, 1.2, 'o', p.F || f, .5); q(5.2, 20, 4, .9, .9, .7, 'o', f); }
    if (M[0].startsWith('.FPF')) { for (let i = 0; i < 5; i++) { const an = i * TAU / 5; q(-5.4 + Math.cos(an) * 1.4, 20 + Math.sin(an) * 1.4, 3, 1.05, 1.05, .6, 'o', p.F); } q(-5.4, 20, 3.8, .8, .8, .5, 'o', p.P); }
    if (p.G && /G$/.test(M[6])) [-1, 1].forEach(s => q(s * 7.2, 13.6, 1, 1.2, 2.2, 2.2, 1, p.G));
    // 顔
    const bl = (t % 3.2) > 3.05 ? .12 : 1;
    if (p.B && M[6].includes('BBBB')) { q(-2.7, 14, 5.9, 2.2, 1.7, .7, .6, '#f4f0f0'); q(2.7, 13.6, 6, 1, 1.75 * bl, .6, 'o', p.E); q(3, 14.4, 6.6, .35, .4, .2, 'o', '#ffffff', 0, .6); }
    else [-2.7, 2.7].forEach(x => { q(x, 13.6, 6, 1.05, 1.8 * bl, .6, 'o', dark(p.E, .25)); q(x, 13.1, 6.35, .7, 1 * bl, .4, 'o', light(p.E, .25), 0, .2); if (bl === 1) q(x + .35, 14.5, 6.6, .38, .45, .2, 'o', '#ffffff', 0, .7); });
    [-4.4, 4.4].forEach(x => q(x, 11.4, 5, .95, .5, .4, 'o', '#ffa8a8'));
    const op = talk ? .35 + .75 * Math.abs(Math.sin(t * 13)) : .22; q(0, 10.6, 6.1, .95 + (talk ? .1 : 0), op, .45, 'o', '#b23a4a');
    const T2 = ov.T; T2(sp.name, X, 248.6, 5.6, talk ? '#ffe8b0' : '#b0a8c8', 'center');
    const gi = typeof ENGINES === 'undefined' ? -1 : ENGINES.findIndex(e => e[1].includes(v));
    if (gi >= 0) T2(ENGINES[gi][0], X, 254.6, 4, ['#8fd4a0', '#e8e0f0', '#6ab0f0'][gi] || '#b0a8c8', 'center', talk ? 1 : .75);
  });

  // 腎臓：そら豆の形
  const BEAN = Array.from({ length: 44 }, (_, i) => { const t = i / 44 * TAU, x = Math.cos(t), q = Math.exp(-Math.pow((t > Math.PI ? t - TAU : t) / .5, 2)); return [x * .92 - q * .52, Math.sin(t) * 1.32]; });
  def('kidney', 'cx, cy, r, side', (cx, cy, r, side, dirt = 0, gw = 0, t = 0) => {
    flush(); drawing = true; const m = ov.mix, a = alpha(), c = m('#8a4a3c', '#d8504c', 1 - dirt * .6); if (gw > 0) glow(cx, cy, (look(cx - r, cy - r, cx + r, cy + r) ?? 0) + 1, r * 2.4, '#ffb0a0', a * gw * (.5 + .12 * Math.sin(t * 6)));
    const z = shape('bean' + side, cx, cy, r * 1.9, r * 2.7, c, a, () => side > 0 ? BEAN.map(p => p.slice()) : BEAN.map(p => [-p[0], p[1]]).reverse(), { dep: 0, unit: r, keep: true });
    put(cx + side * r * .72, cy, z - r * .4, r * .5, r * .16, r * .16, 9, m('#6a3a34', '#f0a090', 1 - dirt), a); put(cx + side * r * .95, cy + r * .75, z - r * .4, r * .13, r * .75, r * .13, 9, m('#7a6a40', '#f0d080', 1 - dirt), a, side * .2);
    put(cx - side * r * .38, cy - r * .62, z, r * .22, r * .34, r * .1, 'o', '#ffc4b8', a * .85, side * .4);
    if (dirt > 0) [[-.3, -.6], [.1, -.2], [-.4, .3], [0, .65], [-.1, .1], [.2, -.7], [-.5, -.1]].forEach(([dx, dy], i) => { const q = clamp(dirt * 7 - i); if (q > 0) put(cx - side * dx * r, cy + dy * r, z, r * .2 * q, r * .18 * q, r * .16 * q, 'o', i % 2 ? '#3a2a1a' : '#5a4428', a); });
  });
  // 七色の円ばん
  def('colorWheel', 'cx, cy, r, rot', (cx, cy, r, rot, w = 0, a = 1) => A(a, () => group(cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2, 4, z => {
    const f = alpha(); put(cx, cy, z - 2, r + 2.4, r + 2.4, 3, [r + 2.4, r + 2.4, 2.4], '#2f2942', f);
    if (w >= 1) { put(cx, cy, z, r, r, 3.4, [r, r, 2.4], '#ffffff', f, 0, .2); return; }
    const g = polyGeo('pie' + r, () => ({ pts: [[0, 0], ...Array.from({ length: 9 }, (_, i) => { const an = -i / 8 * TAU / 7; return [Math.cos(an) * r, Math.sin(an) * r]; })].reverse(), depth: 4, bevel: .5 })), k = (D - z) / D, q = tx(cx, cy);
    for (let i = 0; i < 7; i++) addPoly(g, (q[0] - 90) * k, EYE + (CY - q[1]) * k, z + 1, tan() - rot - i * TAU / 7, tsc() * k, w > 0 ? ov.mix(RAINBOW[i], '#ffffff', w) : RAINBOW[i], f, .05);
  })));
  // 人体（三大元素の動画）：胸の中が見えるように、体は少しすけた青いガラスのように
  def('drawBody', "fill = '#2c2f52', line", (fill = '#2c2f52', line = '#9a90d0', a = 1) => A(a, () => group(60, 50, 120, 202, 9, z => {
    const f = alpha(), c = ov.mix(fill, line, .42), c2 = ov.mix(fill, line, .3), e = (x, y, dz, hx, hy, hd, r, cc = c, an = 0) => put(90 + x, y, z + dz, hx, hy, hd, r, cc, f, an, .1);
    e(0, 63, 0, 11.5, 12.5, 10.5, 'o'); e(0, 77, -1, 4.6, 5, 4.4, 4);                                   // 頭・首
    e(0, 100, -1, 19, 20, 8, [9, 9, 7]); e(0, 126, -1, 15.5, 16, 7.4, [8, 8, 6.6]);                       // 胸・腰
    [-1, 1].forEach(s => { e(s * 23, 99, -1, 5, 19, 5, 5, c2, s * .13); e(s * 26.6, 126, 0, 4.2, 15, 4.2, 4.2, c2, s * .06); e(s * 27.6, 142, .5, 4.4, 5.2, 3.6, 'o'); e(s * 8.2, 160, -1, 6.8, 24, 6.8, 6.6, c2); e(s * 8.4, 186, -1, 5.4, 15, 5.4, 5.2, c2); e(s * 8.8, 199.4, 2, 6, 3, 8, 3); });
    [-4.2, 4.2].forEach(x => { e(x, 62, 9.6, 1.25, 1.7, .8, 'o', '#f8f4e8'); }); e(0, 68.4, 9, 2.6, .6, .7, .5, '#f8f4e8');
  })));
  def('lungs', 'b, a = 1, col', (b, a = 1, c = '#3d8bff') => A(a, () => { flush(); const z = (look(76, 90, 104, 108) ?? 0) + .6, f = alpha(); put(90, 88, z, 1.1, 6, 1.1, 1, '#a8d4ff', f); [-1, 1].forEach(s => { put(90 + s * (8.6 + b * .4), 99, z, 5.6 + b * .5, 13.5 + b * .3, 2.6, 'o', c, f, -s * .1, .15); put(90 + s * (9.4 + b * .5), 104, z, 5.8 + b * .5, 8.4, 2.5, 'o', c, f, 0, .15); put(90 + s * (7 + b * .4), 93, z + 2, 1.3, 4.4, .8, 'o', '#a4d2ff', f, -s * .14, .15); }); mark(74, 86, 106, 112, z + 2); }));
  def('stomach', 'a = 1, glow', (a = 1, gw = 0) => A(a, () => { flush(); const z = (look(82, 116, 98, 126) ?? 0) + .8, f = alpha(); if (gw) glow(90, 121, z + 2, 15, '#ffcf6a', f * gw * .7); put(92, 119, z, 6.6, 4.6, 2.4, 'o', '#e0a044', f, .35, .1); put(86, 122.4, z, 6, 3.2, 2.1, 'o', '#e0a044', f, -.2, .1); put(96, 114.6, z, 1.5, 3.2, 1.4, 1.4, '#d0903a', f, -.3); put(91.5, 117.4, z + 1.7, 3.2, 1.2, .8, 'o', '#f6cf90', f, .35, .1); }));
  def('heart', 'beat, col', (beat, c = '#ff3b4e', a = 1) => A(a, () => { flush(); const z = look(84, 90, 96, 102) ?? 0; if (beat > .05) glow(90.5, 96, z + 2, 17, '#ff6a5a', alpha() * beat * .8); heart3(90.5, 96, 5 + beat * .9, c, .4); }));

  // ---------- 道具を入れかえる ----------
  const CORE = new Set(['A', 'BA', 'BD', 'tag', 'frame', 'draw', 'loop', 'captions', 'room', 'daySky', 'dayRoom', 'finish', 'speak', 'tone', 'noise', 'thunder', 'mascot', 'mascotSfx', 'personRot', 'rotAt', 'scaled']);
  const argsOf = f => { const s = Function.prototype.toString.call(f), i = s.indexOf('('); return s.slice(i + 1, i + 90); };
  Object.keys(sig).forEach(n => { const f = window[n]; if (typeof f === 'function') for (const [a, g] of sig[n]) if (argsOf(f).startsWith(a)) { ov[n] = g; break; } });
  for (const n of Object.keys(window)) {
    const f = window[n];
    if (typeof f !== 'function' || CORE.has(n) || /^scene\d/.test(n)) continue;
    const s = Function.prototype.toString.call(f); if (!s.startsWith('function ' + n + '(')) { if (!ov[n]) continue; }
    // 足もとの位置（by・gy・y）を受け取る道具は、その足もとの床の奥行きに かたまりで置く
    const m = argsOf(f).match(/^(cx|x|x0), (by|gy|y)\b/), g = ov[n] || f;
    if (n in { R: 1, P: 1, T: 1, B: 1, L: 1, disc: 1, spark: 1, smallHeart: 1, drop: 1, note: 1 } || !m || !/\b[RPA]\(|disc\(|person\(/.test(s)) continue;
    ov[n] = function (x, y) {
      if (depthLv) return g.apply(this, arguments);
      flush(); last = null; const o = base; base = 0;
      if (fl && typeof y === 'number' && !turned) { const top = fl.y < 198 ? fl.y : 172; if (y >= top && y <= 215) base = Math.min(NEAR_Z - 8, floorZ(y)); else if (fl.y < 198 && y > fl.y - 45 && y < fl.y) base = floorZ(fl.y); }
      depthLv++; try { return g.apply(this, arguments); } finally { flush(); depthLv--; base = o; last = null; }
    };
  }
  Object.keys(ov).forEach(n => { if (n in window || ['R', 'P', 'T'].includes(n)) window[n] = ov[n]; });

  // ---------- 1コマ ----------
  const sway = { x: 0, y: 0, kick: 0, kv: 0 }; let now = 0, prevScene = -1, prevCap = -1, wT = 0, stepT = 0, warming = false;
  const frame2D = window.frame;
  // 草・小石（地面のかざり）
  const tuft = []; { let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 95; i++) { const z = -200 + r() * 225; tuft.push([(r() - .5) * 2 * (100 + -z * .35), z, r(), r()]); } }
  function render() {
    const dt = Math.min(.1, (now - wT) / 1000); wT = now;
    // カメラ：いつもゆっくりゆれる。場面が変わると横から回りこむ
    sway.kick *= Math.pow(.18, dt); if (window.RITTAI_TEST) sway.kick = 0;
    sway.x = Math.sin(now * .00045) * 15 + sway.kick; sway.y = 12 + Math.sin(now * .00033) * 7 + Math.abs(sway.kick) * .22;
    // 夜か昼か（空の色から）
    const night = 1 - Math.min(1, lum * 1.7);
    key.intensity = 1.5 - night * .2; hemi.intensity = .98 - night * .12; key.color.set(night > .6 ? '#fff0dc' : '#fff4e0'); hemi.color.set(night > .6 ? '#ccd4ff' : '#eef4ff'); rim.intensity = .4 + night * .8;
    floor.visible = soil.visible = !!fl; U.uFl.value = fl ? 1 : 0;
    U.uSky.value.set(night > .6 ? '#8fa4e0' : '#dfe9ff'); U.uGnd.value.set(night > .6 ? '#2a2638' : '#6a5a4c');
    if (fl) {
      const far = fl.grass ? FAR_Z : Math.max(FAR_Z * 1.3, floorZ(Math.max(fl.y, 140))), len = NEAR_Z - far;
      floor.scale.set(760, len, 1); floor.position.set(0, 0, (NEAR_Z + far) / 2); flT.repeat.set(6, len / 110);
      const k = col(fl.c), m = fl.grass ? 1 - night * .66 : 1; floor.material.color.setRGB(k[0] * m, k[1] * m, k[2] * m * (1 + night * .15));
      const s = col(fl.soil || dark(rgbHex(fl.c), .35)); soil.material.color.setRGB(s[0], s[1], s[2]);
      if (fl.grass) {
        const g1 = blend('#5fb050', '#22402e', night * .6), g2 = blend('#78c060', '#2c4c36', night * .6);
        for (const [x, z, a, b] of tuft) for (let i = -1; i <= 1; i++) grass.add(x + i * 1.1, 1 + b, z, -i * .35, .32, 1.3 + b * 1.3, .32, .3, .3, .3, col(a > .5 ? g1 : g2), 1, 0);
        // 遠くの丘
        const h1 = col(blend('#5a9a5a', '#182a34', night * .75)), h2 = col(blend('#6aa870', '#1c3040', night * .75));
        [[-210, 90, 34, h1], [-70, 110, 22, h2], [80, 120, 28, h1], [230, 100, 38, h2]].forEach(([x, w, h, c]) => solidL.add(x, -2, FAR_Z + 4, 0, w, h, 26, w, h, 26, c, 1, 0));
      }
    }
    solidL.done(); grass.done(); lit.done(); solidS.done(); clear.done(); pre.done(); hudB.done();
    glowG.instanceCount = gN; glowM.visible = gN > 0; gp.updateRange.count = gc.updateRange.count = gN * 4; gp.needsUpdate = gc.needsUpdate = true;
    pools.forEach((L, k) => { for (let i = used[k]; i < L.length; i++) L[i].visible = false; });
    bgs.imageSmoothingEnabled = true; bgs.imageSmoothingQuality = 'high'; bgs.drawImage(bgC, 0, 0, 180, 27); bgT.needsUpdate = true;
    // 大きさ
    const w = cv.clientWidth || 360, dpr = ratio(), pw = Math.round(w * dpr), ph = Math.round(w * PH / PX * dpr);
    if (gl.width !== pw || gl.height !== ph) renderer.setSize(pw, ph, false);
    const hb = Math.round(ph * (PH - PY) / PH);
    // 窓（z=0）がぴったり動かないカメラ
    const n = cam.near, ex = sway.x, ey = EYE + sway.y, s = n / D;
    cam.position.set(ex, ey, D); cam.updateMatrixWorld();
    cam.projectionMatrix.makePerspective((-90 - ex) * s, (90 - ex) * s, (FY - ey) * s, (FY - PY - ey) * s, n, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    renderer.setScissorTest(true);
    renderer.setViewport(0, hb, pw, ph - hb); renderer.setScissor(0, hb, pw, ph - hb); renderer.setClearColor('#0b0a18'); renderer.clear(); renderer.render(scene, cam);
    U.uFl.value = 0; renderer.setViewport(0, 0, pw, hb); renderer.setScissor(0, 0, pw, hb); renderer.setClearColor('#16122a'); renderer.clear(); renderer.render(hud, hudCam);
  }
  const rgbHex = c => c[0] === '#' ? c.slice(0, 7) : blend(c, c, 0);

  // ---------- 絵の細かさ（[1マスあたりの細かさ, 影の細かさ]）。機械の力に合わせて えらぶ ----------
  const LV = [[3, 3072], [2.5, 2048], [2, 2048], [1.5, 1536], [1.25, 1280], [1, 1024], [.75, 1024]];
  const maxR = () => { const d = window.devicePixelRatio || 1; return d > 2 ? Math.min(3, d) : 2; }; // 画面が粗い機械でも2倍で描いて縮めるので、ふちがなめらか
  const ratio = () => Math.min(maxR(), LV[lv][0]);
  let lv = 2;
  function setLv(n) {
    lv = Math.max(0, Math.min(LV.length - 1, n)); const m = LV[lv][1];
    if (key.shadow.mapSize.x !== m) { key.shadow.mapSize.set(m, m); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    ema = 0; cnt = 0; good = 0;
  }
  // 再生中：1秒に48コマを下まわりそうなら すぐ1段軽くし、余裕が続けば戻す
  let ema = 0, cnt = 0, good = 0, ups = 0, before = 0, from = 0, vain = 0, lock = 0, lastF = 0;
  function pace() {
    const d = now - lastF; lastF = now; if (document.hidden || d > 250 || d <= 0) { ema = cnt = 0; return; }
    ema = ema ? ema * .95 + d * .05 : d; if (++cnt < 45) return;
    if (lock) { if (ema < lock * 1.3) return; lock = 0; before = 0; }
    if (before) { // 軽くしたのに速くならない → 画面のほうが1秒30コマの機械（省電力など）。絵を元にもどす
      if (cnt < 80) return;
      vain = ema > before * .93 ? vain + 1 : 0; before = 0;
      if (vain >= 2 && ema < 36) { const e = ema; setLv(from); lock = e; vain = 0; return; }
    }
    if (ema > 20.8) { if (lv < LV.length - 1) { const e = ema; if (!vain) from = lv; setLv(lv + 1); before = e; } return; }
    good = ema < 18 ? good + d : 0;
    if (good > 12000 && ups < 2 && lv > 0 && LV[lv][0] < maxR()) { ups++; setLv(lv - 1); }
  }

  let lastT = .95;
  window.frame = function (t) {
    lastT = t; const was = now; // 画面の書きかえに合った時計を使う（カメラのゆれが がたつかない）
    now = running && !window.RITTAI_TEST && document.timeline && document.timeline.currentTime || performance.now();
    stepT = Math.max(0, Math.min(.1, (now - was) / 1000)); if (running && !warming && !window.RITTAI_TEST) pace(); tick++; hopN = 0;
    frameNo++; lit.n = solidL.n = solidS.n = grass.n = clear.n = pre.n = hudB.n = gN = polyN = used[0] = used[1] = 0;
    fl = null; last = bgRun = null; runs = []; balls = []; lastPut = null; texts = []; base = depthLv = 0; drawing = false; zTop = 0;
    mt = [1, 0, 0, 1, 0, 0]; stack = []; turned = false;
    bg.globalAlpha = 1; bg.fillStyle = '#0f1028'; bg.fillRect(0, 0, 180, 216);
    ctx.setTransform(Q, 0, 0, Q, 0, 0); ctx.globalAlpha = 1;
    const si = SCENES.findIndex(s => t >= s[0] && t < s[1]), ci = Math.floor(t);
    if (si !== prevScene) { if (prevScene !== -1) sway.kick = si % 2 ? 62 : -62; prevScene = si; prevCap = ci; } else if (ci !== prevCap) { sway.kick += ci % 2 ? 26 : -26; prevCap = ci; }
    frame2D(t); flush();
    lum = skyLum(); render();
  };
  // 空の明るさ（5コマに1回だけはかる）
  let lumV = 0, lumN = 0;
  function skyLum() { if (lumN++ % 6 === 0) { const d = bg.getImageData(0, 10, 180, 120).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 337) { s += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; n++; } lumV = s / n; } return lumV; }

  // 再生を始める前に、全部の場面を見えない所で1回ずつ描いて、形・光・文字の準備をすませておく（再生中に止まらないように）。
  // そのとき かかった時間もはかって、この機械に合う細かさをえらぶ
  const g3 = renderer.getContext(), px1 = new Uint8Array(4), wait3 = () => g3.readPixels(0, 0, 1, 1, g3.RGBA, g3.UNSIGNED_BYTE, px1);
  const plan = []; for (const k of [.5, .12, .85]) for (let i = 0; i < CAPS.length; i++) plan.push(i + k);
  let costs = [], heavy = null;
  function hidden(t) { const o = [prevScene, prevCap, sway.kick, wT, lastT]; warming = true; try { window.frame(t); } finally { warming = false; [prevScene, prevCap, sway.kick, wT, lastT] = o; } }
  function warm() { // 1回に1場面。まだ残りがあれば true
    if (plan.length) {
      const t = plan.shift(); hidden(t); wait3();
      const a = performance.now(); hidden(t); wait3(); costs.push([performance.now() - a, t]);
      return true;
    }
    if (!heavy) { costs.sort((a, b) => b[0] - a[0]); heavy = costs.slice(2, 7).map(c => c[1]); costs = []; heavy.up = maxR() > 2; heavy.n = 0; }
    if (heavy.n > 8) return false;
    // 重い場面だけで、細かさを決める
    const m = heavy.map(t => { hidden(t); wait3(); const a = performance.now(); hidden(t); wait3(); return performance.now() - a; }).sort((a, b) => a - b)[2]; heavy.n++;
    if (m > 11 && LV[lv + 1][0] >= ((window.devicePixelRatio || 1) >= 2 ? 1.5 : 1)) { // はじめから粗くしすぎない（たまたま忙しかっただけかもしれない）
      heavy.up = false; setLv(lv + 1); return true; }
    if (m < 5 && heavy.up && lv > 0 && LV[lv][0] < maxR()) { setLv(lv - 1); return true; }
    heavy.n = 99; return false;
  }
  // 再生を始める前も、題名の場面をゆっくり動かして見せる
  let idleT = 0;
  (function idle(ts) {
    if (!running && !window.RITTAI_TEST) { try { if (idleT) warm(); } catch (e) { plan.length = 0; heavy = { n: 99 }; } AT += Math.min(.05, (ts - idleT) / 1400); idleT = ts; window.frame(lastT); }
    if (!running) requestAnimationFrame(idle); else setTimeout(() => requestAnimationFrame(idle), 1500);
  })(0);
  // 調べるとき用
  window.rittaiInfo = () => ({ L: solidL.n, S: solidS.n, clear: clear.n, glow: gN, poly: polyN, geo: geoCache.size, zTop, lv, ratio: ratio(), shadow: key.shadow.mapSize.x, plan: plan.length, ema });
  window.rittaiSet = setLv; window.rittaiWarm = warm;
})();
