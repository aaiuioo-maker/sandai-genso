// 岡田茂吉研究所さんぽ：前を歩く人（四角いブロックの体に、ドット絵の服）
import * as THREE from 'three';
import { rng, clamp } from './jimen.js';

const PX = 1.72 / 32;                       // 体の1目もり（頭のてっぺんまで 32 目もり）
const FACE = ['r', 'l', 't', 'b', 'k', 'f'];  // BoxGeometry の面の順（-z が前）

// 四角い箱1つ。面ごとにドット絵をかく（1目もり = 2ドット）
function box(w, h, d, paint, seed, grow = 0) {
  const cw = Math.max(w, d) * 2, ch = Math.max(h, d) * 2, c = document.createElement('canvas'); c.width = cw * 6; c.height = ch;
  const g = c.getContext('2d', { willReadFrequently: true }), R = rng(seed), geo = new THREE.BoxGeometry(w * PX + grow, h * PX + grow, d * PX + grow), uv = geo.attributes.uv;
  FACE.forEach((f, i) => {
    const fw = (f === 'r' || f === 'l' ? d : w) * 2, fh = (f === 't' || f === 'b' ? d : h) * 2;
    g.save(); g.translate(i * cw, 0); g.beginPath(); g.rect(0, 0, fw, fh); g.clip();
    paint(f, (col, x, y, a, b) => { g.fillStyle = col; g.fillRect(x, y, a, b); }, fw, fh); g.restore();
    const im = g.getImageData(i * cw, 0, fw, fh); for (let k = 0; k < im.data.length; k += 4) { const n = 1 + (R() - .5) * .13; for (let j = 0; j < 3; j++) im.data[k + j] = clamp(im.data[k + j] * n, 0, 255); } g.putImageData(im, i * cw, 0);
    for (let k = 0; k < 4; k++) { const q = i * 4 + k; uv.setXY(q, (i * cw + uv.getX(q) * fw) / c.width, 1 - (1 - uv.getY(q)) * fh / ch); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return [geo, new THREE.MeshStandardMaterial({ map: t, roughness: .88 })];
}

const SKIN = '#e9b992', SKIN2 = '#d9a27b', HAIR = '#2c211c', HAIR2 = '#3b2d26';
const head = (f, p, w, h) => {
  p(SKIN, 0, 0, w, h);
  if (f === 't') { p(HAIR, 0, 0, w, h); for (let i = 1; i < w; i += 4) p(HAIR2, i, 0, 1, h); }
  if (f === 'k') { p(HAIR, 0, 0, w, 13); for (let i = 1; i < w; i += 3) p(HAIR2, i, 1, 1, 11); p(HAIR, 2, 13, w - 4, 1); }
  if (f === 'r' || f === 'l') { const s = x => f === 'r' ? x : w - 1 - x; p(HAIR, 0, 0, w, 6); for (let x = 0; x < w; x++) { const y = x < 7 ? 12 : x < 10 ? 8 : 5; p(HAIR, s(x), 0, 1, y); } p(SKIN2, f === 'r' ? 7 : w - 9, 7, 2, 4); }
  if (f === 'f') { p(HAIR, 0, 0, w, 4); p(HAIR, 0, 4, 2, 4); p(HAIR, w - 2, 4, 2, 4); p(HAIR, 4, 4, 4, 1); p('#4a372c', 3, 6, 3, 1); p('#4a372c', 10, 6, 3, 1); p('#fff', 3, 8, 3, 2); p('#fff', 10, 8, 3, 2); p('#33261f', 4, 8, 2, 2); p('#33261f', 10, 8, 2, 2); p(SKIN2, 7, 10, 2, 1); p('#b9695a', 6, 13, 4, 1); p('#eba38c', 2, 11, 2, 1); p('#eba38c', 12, 11, 2, 1); }
};
const shirt = (a, b, c) => (f, p, w, h) => { p(a, 0, 0, w, h); if (f === 't' || f === 'b') return; p(b, 0, h - 3, w, 1); p(c, 0, h - 2, w, 2); if (f === 'f') { p('#f4f1e8', 6, 0, 4, 3); p('#f4f1e8', 7, 3, 2, 2); p(b, 7, 5, 1, h - 8); p(b, 2, 8, 4, 4); } if (f === 'k') p(b, 0, 2, w, 1); };
const sleeve = (a, b, short) => (f, p, w, h) => { if (f === 'b') return p(SKIN, 0, 0, w, h); p(a, 0, 0, w, h); if (f === 't') return; const y = short ? 10 : 19; p(b, 0, y - 1, w, 1); p(SKIN, 0, y, w, h - y); p(SKIN2, 0, h - 1, w, 1); };
const leg = (a, b) => (f, p, w, h) => { p(a, 0, 0, w, h); if (f === 'b') return p('#6c6a66', 0, 0, w, h); if (f === 't') return; p(b, f === 'r' ? w - 2 : 0, 0, 1, h - 5); p(b, 0, h - 6, w, 1); p('#eceae4', 0, h - 5, w, 5); p('#8d8b86', 0, h - 1, w, 1); if (f === 'f') { p('#c9c6bd', 2, h - 4, w - 4, 1); p('#c9c6bd', 2, h - 2, w - 4, 1); } if (f === 'k') p('#d6632f', 2, h - 5, w - 4, 2); };
const pack = (f, p, w, h) => { p('#d8662c', 0, 0, w, h); if (f === 't') return p('#e57c40', 0, 0, w, h); p('#b34f1f', 0, 0, 1, h); p('#b34f1f', w - 1, 0, 1, h); if (f === 'k') { p('#e57c40', 1, 1, w - 2, 5); p('#7a3416', 1, 6, w - 2, 1); p('#f0c9a0', w / 2 - 1, 5, 2, 3); } };
const pocket = (f, p, w, h) => { p('#c65a25', 0, 0, w, h); p('#7a3416', 0, 0, w, 1); if (f === 'k') p('#f0c9a0', w / 2 - 1, 1, 2, 2); };
const straw = (f, p, w, h) => { p('#e3c98d', 0, 0, w, h); if (f === 't' || f === 'b') { for (let i = 0; i < h; i += 2) for (let j = i % 4 ? 0 : 2; j < w; j += 4) p('#d2b472', j, i, 2, 1); } else p('#c9ab69', 0, h - 1, w, 1); };
const crown = (f, p, w, h) => { straw(f, p, w, h); if (f !== 't' && f !== 'b') p('#2f5d7c', 0, h - 3, w, 3); };
const knit = (f, p, w, h) => { p('#b23a3a', 0, 0, w, h); if (f === 't') { for (let i = 1; i < w; i += 3) p('#9c2f30', i, 0, 1, h); return; } for (let i = 1; i < w; i += 3) p('#9c2f30', i, 0, 1, h); p('#efe6d6', 0, h - 4, w, 4); for (let i = 0; i < w; i += 2) p('#dccfb9', i, h - 4, 1, 4); };
const scarf = (f, p, w, h) => { for (let i = 0; i < Math.max(w, h); i += 4) { p('#e4ddcf', i, 0, 2, h); p('#b23a3a', i + 2, 0, 2, h); } };

export function makePerson(scene, U) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root); root.rotation.order = 'YXZ';
  // かげ：太陽の向きに体をたおした形。建物や木のかげの中では出ない
  const SU = { uP: { value: new THREE.Vector3() }, uG: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector3(0, 1, 0) } };
  const shM = new THREE.ShadowMaterial({ color: 0x0a1410, opacity: .5, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  shM.stencilWrite = true; shM.stencilRef = 1; shM.stencilFunc = THREE.NotEqualStencilFunc; shM.stencilZPass = THREE.ReplaceStencilOp; shM.polygonOffset = true; shM.polygonOffsetFactor = -2; shM.polygonOffsetUnits = -2;
  shM.onBeforeCompile = s => { Object.assign(s.uniforms, SU);
    s.vertexShader = 'uniform vec3 uP,uS; uniform vec2 uG;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 wp=modelMatrix*vec4(transformed,1.); float tt=max(0.,wp.y-uP.y-dot(uG,wp.xz-uP.xz))/max(.12,uS.y-dot(uG,uS.xz)); wp.xyz-=uS*tt; wp.y=uP.y+dot(uG,wp.xz-uP.xz); vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition=wp;');
    s.fragmentShader = s.fragmentShader.replace('( 1.0 - getShadowMask() )', 'getShadowMask()'); };
  let seed = 40; const bits = { all: [], summer: [], winter: [] };
  const add = (to, when, w, h, d, x, y, z, paint, grow) => { const [g, m] = box(w, h, d, paint, seed++, grow), o = new THREE.Mesh(g, m), s = new THREE.Mesh(g, shM); o.receiveShadow = s.receiveShadow = true; s.frustumCulled = false; s.renderOrder = 2; for (const q of [o, s]) { q.position.set(x * PX, y * PX, z * PX); to.add(q); bits[when].push(q); } return o; };
  const joint = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x * PX, y * PX, z * PX); g.rotation.order = 'YXZ'; to.add(g); return g; };

  const torso = joint(body, 0, 12, 0), neck = joint(torso, 0, 12, 0), aL = joint(torso, -6, 11, 0), aR = joint(torso, 6, 11, 0), lL = joint(body, -2, 12, 0), lR = joint(body, 2, 12, 0);
  add(neck, 'all', 8, 8, 8, 0, 4, 0, head);
  add(neck, 'summer', 14, 1, 14, 0, 6.6, 0, straw); add(neck, 'summer', 9, 3, 9, 0, 8.4, 0, crown);
  add(neck, 'winter', 8, 4, 8, 0, 7, 0, knit, .05); add(neck, 'winter', 2, 2, 2, 0, 10, 0, (f, p, w, h) => p('#efe6d6', 0, 0, w, h));
  add(torso, 'summer', 8, 12, 4, 0, 6, 0, shirt('#3f7fa8', '#2f6285', '#54483a')); add(torso, 'winter', 8, 12, 4, 0, 6, 0, shirt('#33465e', '#253449', '#253449'), .035);
  add(torso, 'winter', 9, 2, 5, 0, 11.4, 0, scarf, .02); add(torso, 'winter', 2, 7, 1, 2.2, 8, -2.8, scarf);
  add(torso, 'all', 7, 9, 3, 0, 6.4, 3.6, pack); add(torso, 'all', 5, 4, 1, 0, 4.4, 5.6, pocket);
  for (const x of [-2.6, 2.6]) add(torso, 'all', 1, 9, 1, x, 7.4, -2.05, (f, p, w, h) => p('#8f3f1a', 0, 0, w, h));
  for (const a of [aL, aR]) { add(a, 'summer', 4, 12, 4, 0, -5, 0, sleeve('#3f7fa8', '#2f6285', true)); add(a, 'winter', 4, 12, 4, 0, -5, 0, sleeve('#33465e', '#253449', false), .02); }
  for (const l of [lL, lR]) add(l, 'all', 4, 12, 4, 0, -6, 0, leg('#8f7c5c', '#7a694d'), -.002);

  // 足もとのうすい影
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(.5, 'rgba(0,0,0,.3)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); blob.renderOrder = 1; scene.add(blob);

  const near = a => Math.atan2(Math.sin(a), Math.cos(a)), up = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1); let dir = 0, A = 0, roll = 0;
  return {
    root, get dir() { return dir; }, face(y) { dir = y; },
    season(winter, night, sun) { for (const o of bits.summer) o.visible = !winter; for (const o of bits.winter) o.visible = !!winter; shM.opacity = night ? .15 : sun < 2 ? .2 : .55; },
    show(v) { root.visible = blob.visible = v; },
    // me：いる所、v：速さ、ph：足のリズム、time：時間、hAt：地面の高さ
    move(me, v, ph, dt, time, hAt, calm) {
      const k = 1 - Math.exp(-dt * 10); if (Math.hypot(me.vx, me.vz) > .25) { const t = near(Math.atan2(-me.vx, -me.vz) - dir); dir = near(dir + t * k); roll += (clamp(t * .25, -.12, .12) * clamp(v / 5, 0, 1) - roll) * k; } else roll -= roll * k;
      A += (clamp(v / 2.4, 0, 1) - A) * k; const run = clamp((v - 3) / 6, 0, 1), sw = Math.sin(ph) * A, b = calm ? 0 : Math.sin(time * 1.6) * (1 - A);
      const lx = .62 + run * .4, ax = .55 + run * .65; lL.rotation.x = sw * lx; lR.rotation.x = -sw * lx; aL.rotation.set(-sw * ax + b * .025, 0, -.05 - b * .02 - run * .06); aR.rotation.set(sw * ax - b * .025, 0, .05 + b * .02 + run * .06);
      // 足が開いた分だけ腰を下げて、足のうらを地面につける
      body.position.y = -12 * PX * (1 - Math.cos(sw * lx)) + (calm ? 0 : run * .05 * Math.abs(Math.cos(ph)) * A); torso.rotation.set(-.03 * A - run * .16, sw * .07, 0); torso.scale.y = 1 + b * .004;
      const look = clamp(near(me.yaw - dir), -1.1, 1.1); neck.rotation.y += (look * .75 - neck.rotation.y) * k; neck.rotation.x = clamp(me.pitch * .6, -.4, .5) + run * .12;
      const e = .5, gx = (hAt(me.x + e, me.z) - hAt(me.x - e, me.z)) / (2 * e), gz = (hAt(me.x, me.z + e) - hAt(me.x, me.z - e)) / (2 * e); root.position.set(me.x, me.y, me.z); root.rotation.set(0, dir, roll);
      const lift = hAt(me.x, me.z) > .04 ? .05 : .015; SU.uP.value.set(me.x, me.y + lift, me.z); SU.uG.value.set(gx, gz); SU.uS.value.copy(U.uSun.value);
      up.set(-gx, 1, -gz).normalize(); blob.quaternion.setFromUnitVectors(Z, up); blob.position.set(me.x, me.y + lift * .8, me.z);
    }
  };
}
