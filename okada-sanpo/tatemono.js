// 建物と、広場に置いてあるもの
import * as THREE from 'three';
import * as S from './sekkei.js';
import { rng, buildingPolys } from './jimen.js';

export function surf(nu, nv, fn, uv, flip) {   // 曲がった面を1枚作る
  const p = [], u = [], ix = [], q = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { fn(i / nu, j / nv, q); p.push(q.x, q.y, q.z); const t = uv ? uv(i / nu, j / nv, q) : [i / nu, j / nv]; u.push(t[0], t[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const canvasTex = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; return t; };

export function build(scene, D, U, lite) {
  const root = new THREE.Group(); scene.add(root);
  const M = {};
  const std = o => new THREE.MeshStandardMaterial(o);
  // 屋根の金属：はぜ（たての細い線）とパネルの継ぎ目
  const seam = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c3c8cc'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 4; i++) { const v = 188 + r() * 18 | 0; g.fillStyle = `rgb(${v},${v + 4},${v + 7})`; g.fillRect(i * 64, 0, 64, h); g.fillStyle = 'rgba(60,66,74,.75)'; g.fillRect(i * 64, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(i * 64 + 3, 0, 4, h); } for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '90,95,100'},.05)`; g.fillRect(r() * w, r() * h, 2 + r() * 8, 20 + r() * 60); } });
  const seamN = canvasTex(256, 8, (g, w, h) => { g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgb(60,128,220)'; g.fillRect(i * 64, 0, 3, h); g.fillStyle = 'rgb(196,128,220)'; g.fillRect(i * 64 + 4, 0, 3, h); } }, false);
  const soff = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#efece4'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9b5aa'; g.fillRect(0, 0, 3, h); g.fillRect(0, 0, w, 3); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(3, 0, 2, h); });
  M.roof = std({ map: seam, normalMap: seamN, metalness: .55, roughness: .42, color: 0xffffff, side: THREE.DoubleSide });
  M.roofD = std({ map: seam, normalMap: seamN, metalness: .5, roughness: .45, color: 0xb4bcc6, side: THREE.DoubleSide });
  M.white = std({ color: 0xe9e8e3, roughness: .55 });
  M.soffit = std({ map: soff, roughness: .75, side: THREE.DoubleSide });
  M.brick = std({ map: D.brick, normalMap: D.brickN, roughness: .9, side: THREE.DoubleSide }); M.brick.color.setRGB(1.3, 1.2, 1.0);
  M.gran = std({ map: D.granite, normalMap: D.graniteN, roughness: .8, color: 0xffffff });
  M.gran.color.setRGB(1.55, 1.52, 1.45);
  M.glass = std({ color: 0x86adac, metalness: .92, roughness: .035, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false });
  const room = canvasTex(256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fffaf0'); q.addColorStop(.12, '#f2e2c4'); q.addColorStop(.7, '#c9ab7c'); q.addColorStop(1, '#7d6748'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const x of [40, 128, 216]) g.fillRect(x - 22, 18, 44, 9); g.fillStyle = 'rgba(90,70,45,.55)'; g.fillRect(30, 175, 70, 81); g.fillRect(150, 190, 60, 66); g.fillStyle = 'rgba(255,248,230,.5)'; for (let i = 0; i < 9; i++) g.fillRect(i * 5, 0, 3, h); g.fillStyle = '#1c1f20'; g.fillRect(125, 0, 6, h); g.fillRect(0, 0, 4, h); g.fillRect(252, 0, 4, h); });
  M.win = std({ color: 0x3f5a60, metalness: .85, roughness: .06, emissive: 0xffffff, emissiveMap: room, emissiveIntensity: 0 });
  M.inner = std({ color: 0xb9ab95, roughness: .95, envMapIntensity: .4, emissive: 0xfff3dc, emissiveIntensity: 0, side: THREE.DoubleSide });
  M.innerDark = std({ color: 0x6f675c, roughness: .9, envMapIntensity: .35, emissive: 0xfff3dc, emissiveIntensity: 0, side: THREE.DoubleSide });
  M.beige = std({ color: 0xcfc3a8, roughness: .92 });
  M.steel = std({ color: 0xb8bec4, metalness: .9, roughness: .32 });
  M.gold = std({ color: 0xc99b3e, metalness: .85, roughness: .34, emissive: 0xffb545, emissiveIntensity: 0 });
  const add = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; root.add(o); return o; };
  const box = (w, h, d, x, y, z, m, ry = 0) => { const o = add(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; return o; };
  const inst = (g, m, list, cast = true) => { const o = new THREE.InstancedMesh(g, m, list.length), e = new THREE.Object3D(); list.forEach((t, i) => { e.position.set(t[0], t[1], t[2]); e.rotation.set(0, t[3] || 0, 0); const s = t[4] || [1, 1, 1]; e.scale.set(s[0], s[1], s[2]); e.updateMatrix(); o.setMatrixAt(i, e.matrix); }); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; };
  const unit = new THREE.BoxGeometry(1, 1, 1);

  // ---------- メインホール ----------
  {
    const H = S.HALL, [ax, az] = S.P(H.x, H.y), R = H.R, r0 = R - H.arcIn, st = H.straight, E = H.eave, wallTop = E - 2.5;
    const ang = u => Math.PI - Math.PI / 2 * u;
    const out = (u, q) => q.set(ax + Math.cos(ang(u)) * R, 0, az + Math.sin(ang(u)) * R);
    const inn = (u, q) => q.set(Math.min(ax - st, ax + Math.cos(ang(u)) * r0), 0, Math.max(az + st, az + Math.sin(ang(u)) * r0));
    const A = new THREE.Vector3(), B = new THREE.Vector3(), NU = lite ? 96 : 160;
    // のき（白いうすい輪と、ななめの天井）
    const lens = R * Math.PI / 2;
    add(surf(NU, 1, (u, v, q) => { out(u, A); inn(u, B); q.lerpVectors(A, B, v); q.y = (E - .55) + (wallTop - E + .55) * v; }, (u, v) => [u * lens / 2.4, v * 2.5]), M.soffit);
    add(surf(NU, 1, (u, v, q) => { out(u, q); q.y = E - .55 + v * .62; }, null), M.white).material.side = THREE.DoubleSide;
    add(surf(NU, 1, (u, v, q) => { out(u, A); q.copy(A); if (v) q.set(ax + Math.cos(ang(u)) * (R - 5), 0, az + Math.sin(ang(u)) * (R - 5)); q.y = E + .07; }, null, true), M.white);
    const sPt = new THREE.Vector3(ax, 0, az + R), wPt = new THREE.Vector3(ax - R, 0, az), O = new THREE.Vector3(ax, 0, az), Oi = new THREE.Vector3(ax - st, 0, az + st);
    for (const [a, i, fl] of [[sPt, inn(1, new THREE.Vector3()), 0], [wPt, inn(0, new THREE.Vector3()), 1]]) {
      add(surf(40, 1, (u, v, q) => { A.lerpVectors(a, O, u); B.lerpVectors(i, Oi, u); q.lerpVectors(A, B, v); q.y = (E - .55) + (wallTop - E + .55) * v; }, (u, v) => [u * R / 2.4, v * 1.4], !!fl), M.soffit);
      add(surf(1, 1, (u, v, q) => { q.lerpVectors(a, O, u); q.y = E - .55 + v * .62; }), M.white);
      add(surf(40, 4, (u, v, q) => { q.lerpVectors(i, Oi, u); q.y = -.6 + v * (wallTop + .6); }, (u, v) => [u * 88 / 1.2, v * 8 / 1.2], !!fl), M.brick);
    }
    add(surf(40, 1, (u, v, q) => { out(u, A); q.lerpVectors(A, O, v); q.y = E + .04; }, null, true), M.white, false);
    // 大屋根：すそが広がる円すいを、段で5つに分ける
    const cx = ax - st + .5, cz = az + st - .5, Rr = R - 6.5, prof = t => Math.pow(1 - t, 1.72) * (H.top - E - 2.4), T = [0, .16, .33, .52, .73, 1];
    const RU = lite ? 64 : 112;
    for (let k = 0; k < 5; k++) {
      const lift = (4 - k) * .38 + .12, t0 = T[k], t1 = T[k + 1];
      add(surf(RU, 10, (u, v, q) => { const t = t0 + (t1 - t0) * v, r = Math.max(.02, t * Rr); q.set(cx + Math.cos(ang(u)) * r, E + prof(t) + lift, cz + Math.sin(ang(u)) * r); }, (u, v) => [u * 44, v]), M.roof);
      if (k < 4) { const r = t1 * Rr, y = E + prof(t1) + lift; add(surf(RU, 1, (u, v, q) => q.set(cx + Math.cos(ang(u)) * (r + .02), y - .40 * v, cz + Math.sin(ang(u)) * (r + .02))), M.white, false); add(surf(RU, 1, (u, v, q) => q.set(cx + Math.cos(ang(u)) * (r + .28 * (v ? 1 : 0)), y + .03, cz + Math.sin(ang(u)) * (r + .28 * v))), M.white, false); }
      for (const s of [0, 1]) add(surf(10, 1, (u, v, q) => { const t = t0 + (t1 - t0) * u, r = t * Rr; q.set(cx + Math.cos(ang(s)) * r, v ? E : E + prof(t) + lift + .05, cz + Math.sin(ang(s)) * r); }, (u, v) => [u * 6, v]), M.roofD);
    }
    // かべ：両はしはれんが、まん中はガラス
    const G0 = .235, G1 = .765, seg = [];
    for (const [a, b] of [[0, G0], [G1, 1]]) add(surf(24, 4, (u, v, q) => { inn(a + (b - a) * u, q); q.y = -.6 + v * (wallTop + .6); }, (u, v) => [(a + (b - a) * u) * r0 * 1.5708 / 1.2, v * 8 / 1.2]), M.brick);
    add(surf(60, 1, (u, v, q) => { inn(G0 + (G1 - G0) * u, q); q.y = .1 + v * (wallTop - .1); }), M.glass, false, false);
    const n = 52, posts = [], fins = [];
    for (let i = 0; i <= n; i++) { const u = G0 + (G1 - G0) * i / n, f = ang(u); inn(u, q3); posts.push([q3.x, wallTop / 2, q3.z, -f, [.42, wallTop, .13]]); }
    for (const y of [.12, 2.7, wallTop - .1]) add(surf(60, 1, (u, v, q) => { const w = G0 + (G1 - G0) * u, r = r0 + .06; q.set(ax + Math.cos(ang(w)) * r, y - .06 + v * .12, az + Math.sin(ang(w)) * r); }), M.white, false);
    inst(unit, M.white, posts);
    const wins = []; for (const [a, b] of [[.06, .2], [.8, .95]]) for (let i = 0; i < 6; i++) { const u = a + (b - a) * i / 5, f = ang(u); wins.push([ax + Math.cos(f) * (r0 + .02), 1.55, az + Math.sin(f) * (r0 + .02), -f, [.12, .9, 1.5]]); } inst(unit, M.win, wins, false);
    // 中：ロビーの奥のかべと柱
    add(surf(50, 1, (u, v, q) => { const w = .2 + .6 * u; q.set(ax + Math.cos(ang(w)) * 74, v * wallTop, az + Math.sin(ang(w)) * 74); }), M.inner, false);
    add(surf(50, 1, (u, v, q) => { const w = .2 + .6 * u, r = 74 + v * 14; q.set(ax + Math.cos(ang(w)) * r, wallTop - .05, az + Math.sin(ang(w)) * r); }), M.inner, false);
    const col = []; for (let i = 0; i < 15; i++) { const f = ang(.25 + .5 * i / 14); col.push([ax + Math.cos(f) * 81, wallTop / 2, az + Math.sin(f) * 81, 0, [1, wallTop, 1]]); } inst(new THREE.CylinderGeometry(.38, .38, 1, 14), M.white, col, false);
    const doors = []; for (let i = 0; i < 6; i++) { const f = ang(.33 + .34 * i / 5); doors.push([ax + Math.cos(f) * 74.1, 1.3, az + Math.sin(f) * 74.1, -f, [.15, 2.6, 3.4]]); } inst(unit, M.innerDark, doors, false);
    // 入口の白いわく
    for (const u of [.5]) { const f = ang(u), c = [ax + Math.cos(f) * (r0 + 1.3), az + Math.sin(f) * (r0 + 1.3)], g = new THREE.Group(); g.position.set(c[0], 0, c[1]); g.rotation.y = -f; for (const [w, h, d, x, y, z] of [[3.2, .45, 10, 0, 3.4, 0], [3.2, 3.5, .45, 0, 1.7, -4.8], [3.2, 3.5, .45, 0, 1.7, 4.8]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.white); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); } const dg = new THREE.Mesh(new THREE.BoxGeometry(.08, 3, 9), M.glass); dg.position.set(.6, 1.6, 0); g.add(dg); root.add(g); }
  }
  // ---------- 円い建物 ----------
  const round = (c, o) => {
    const [x, z] = S.P(c[0], c[1]), r = c[2], rw = r - 1.4, N = 72;
    const ring = (a, b, y0, y1, m, uv, fl) => add(surf(N, 1, (u, v, q) => { const k = u * 6.28319, s = a + (b - a) * v; q.set(x + Math.cos(k) * s, y0 + (y1 - y0) * v, z + Math.sin(k) * s); }, uv, fl), m);
    add(surf(N, 8, (u, v, q) => { const k = u * 6.28319, s = Math.max(.01, v * (r - .25)); q.set(x + Math.cos(k) * s, o.h + .12 + o.rise * Math.pow(1 - v, o.pow || 1.15), z + Math.sin(k) * s); }, (u, v) => [u * 26, v], true), o.roof || M.roofD);
    ring(r, r, o.h - .42, o.h + .2, M.white, null, true); ring(r - .3, r, o.h + .2, o.h + .2, M.white, null, true); ring(r, rw, o.h - .42, o.h - .75, M.soffit, (u, v) => [u * 60, v], false);
    const wt = o.h - .75;
    if (o.glass) {
      const g = ring(rw, rw, .1, wt, M.glass, null, true); g.castShadow = false;
      const n = 56, L = []; for (let i = 0; i < n; i++) { const k = i / n * 6.28319; L.push([x + Math.cos(k) * (rw + .08), wt / 2, z + Math.sin(k) * (rw + .08), -k, [.5, wt, .12]]); } inst(unit, M.white, L);
      for (const y of [.1, wt * .5]) ring(rw + .03, rw + .03, y - .05, y + .05, M.white, null, true);
      add(surf(40, 1, (u, v, q) => { const k = u * 6.28319; q.set(x + Math.cos(k) * r * .55, v * wt * .75, z + Math.sin(k) * r * .55); }, null, true), M.inner, false);
      add(surf(40, 1, (u, v, q) => { const k = u * 6.28319; q.set(x + Math.cos(k) * rw * v, wt, z + Math.sin(k) * rw * v); }), M.inner, false);
    } else {
      add(surf(N, 3, (u, v, q) => { const k = u * 6.28319; q.set(x + Math.cos(k) * rw, -.5 + v * (wt + .5), z + Math.sin(k) * rw); }, (u, v) => [u * rw * 6.28 / 1.2, v * wt / 1.2], true), M.brick);
      const L = [], P2 = []; const n = 44; for (const y of [2.1, 6]) for (let i = 0; i < n; i++) { const k = (i + .5) / n * 6.28319; L.push([x + Math.cos(k) * (rw + .02), y, z + Math.sin(k) * (rw + .02), -k, [.1, 2.3, rw * 6.28 / n * .72]]); }
      inst(unit, M.win, L, false);
      for (const y of [.75, 4.35, 7.4]) ring(rw + .16, rw + .16, y, y + .3, M.white, null, true);
      const cap = add(new THREE.CylinderGeometry(.9, 1.3, .8, 20), M.white); cap.position.set(x, o.h + o.rise + .1, z);
    }
  };
  S.ART.forEach(c => round(c, { h: 7.6, rise: 1.9, glass: true, pow: 1.3 }));
  S.WORLD.forEach(c => round(c, { h: 8.6, rise: 6.2, pow: 1.12 }));
  // ---------- 四角い建物（ななめでもよい） ----------
  const prism = (poly, h, o) => {
    const p = poly.map(q => S.P(q[0], q[1])), n = p.length, cx = p.reduce((s, q) => s + q[0], 0) / n, cz = p.reduce((s, q) => s + q[1], 0) / n;
    const wins = [], fr = [];
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; let nx = dz, nz = -dx; if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      add(surf(1, 1, (u, v, q) => q.set(a[0] + (b[0] - a[0]) * u, -.6 + v * (h + .6), a[1] + (b[1] - a[1]) * u), (u, v) => [u * L / 1.2, v * h / 1.2]), o.metal ? M.beigeM || (M.beigeM = std({ map: seam, normalMap: seamN, color: 0xd9d8d0, metalness: .2, roughness: .6, side: THREE.DoubleSide })) : M.brick);
      const ry = Math.atan2(-dz, dx);
      if (o.win) for (const [y, hh] of o.win) { const k = Math.max(1, Math.round((L - 2) / 3.4)), w = (L - 2) / k; for (let j = 0; j < k; j++) { const t = 1 + w * (j + .5); wins.push([a[0] + dx * t + nx * .03, y, a[1] + dz * t + nz * .03, ry, [w - .18, hh, .12]]); } fr.push([a[0] + dx * L / 2 + nx * .1, y + hh / 2 + .12, a[1] + dz * L / 2 + nz * .1, ry, [L - 1.4, .2, .5]], [a[0] + dx * L / 2 + nx * .1, y - hh / 2 - .1, a[1] + dz * L / 2 + nz * .1, ry, [L - 1.4, .16, .3]]); }
    }
    if (wins.length) { inst(unit, M.win, wins, false); inst(unit, M.white, fr, false); }
    if (n === 4) {   // 切妻のゆるい屋根
      const ov = o.over ?? 1, g = p.map(q => { const d = Math.hypot(q[0] - cx, q[1] - cz); return [cx + (q[0] - cx) * (d + ov * 1.4) / d, cz + (q[1] - cz) * (d + ov * 1.4) / d]; }), e01 = Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1]), e12 = Math.hypot(g[2][0] - g[1][0], g[2][1] - g[1][1]), q = e01 >= e12 ? g : [g[1], g[2], g[3], g[0]], len = Math.max(e01, e12), rise = o.rise ?? Math.min(e01, e12) * .055;
      const at = (u, v, y, t) => { const a = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u], b = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u]; t.set(a[0] + (b[0] - a[0]) * v, y, a[1] + (b[1] - a[1]) * v); };
      add(surf(1, 2, (u, v, t) => at(u, v, h + .35 + rise * (1 - Math.abs(v - .5) * 2), t), (u, v) => [u * len / 2, v * 4], true), M.roof).geometry.computeVertexNormals();
      add(surf(1, 1, (u, v, t) => at(u, v, h, t), (u, v) => [u * len / 2.4, v * 4]), M.soffit);
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const A = q[a], B = q[b], side = a % 2 === 1; add(surf(side ? 2 : 1, 1, (u, v, t) => t.set(A[0] + (B[0] - A[0]) * u, h + v * (.4 + (side ? rise * (1 - Math.abs(u - .5) * 2) : 0)), A[1] + (B[1] - A[1]) * u)), M.whiteD || (M.whiteD = std({ color: 0xe6e4dc, roughness: .6, side: THREE.DoubleSide }))); }
    }
  };
  const R4 = b => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
  S.SEMI.forEach(b => prism(R4(b), b[4], { win: b[5] === 2 ? [[7.6, 3.6], [1.9, 2.2]] : b[5] ? [[1.8, 1.9], [5.4, 1.7]] : [[1.9, 1.5]], over: b[5] === 2 ? 1.8 : 1 }));
  prism(S.ART_LINK, 6.2, { win: [[3, 3.4]], rise: .9, over: .4 });
  prism(S.WORLD_LINK, 7, { win: [[1.9, 2.2], [5.2, 1.8]], rise: .6, over: .5 });
  prism(S.WARE, 10, { metal: 1, over: .3, rise: 2 }); prism(S.WARE2, 7, { metal: 1, over: .3 });

  // ---------- 円い広場の石の壁 ----------
  const [px, pz] = S.P(S.PLAZA.x, S.PLAZA.y), D2 = Math.PI / 180;
  { const a0 = 166 * D2, a1 = 285 * D2, r = 17.05, hgt = u => 1.2 * Math.min(1, Math.min(u, 1 - u) * 5.5 + .12);
    const f = (s, y) => (u, v, q) => { const k = a0 + (a1 - a0) * u; q.set(px + Math.cos(k) * s(v), y(u, v), pz + Math.sin(k) * s(v)); };
    M.granD = M.gran.clone(); M.granD.side = THREE.DoubleSide;
    add(surf(60, 1, f(() => r, (u, v) => -.2 + v * (hgt(u) + .2)), (u, v) => [u * 30, v]), M.granD); add(surf(60, 1, f(v => r + v * .38, u => hgt(u)), (u, v) => [u * 30, v * .4]), M.granD); add(surf(60, 1, f(() => r + .38, (u, v) => -.2 + v * (hgt(u) + .2)), (u, v) => [u * 30, v]), M.granD);
    const J = []; for (let i = 1; i < 22; i++) { const u = i / 22, k = a0 + (a1 - a0) * u; J.push([px + Math.cos(k) * r, hgt(u) / 2, pz + Math.sin(k) * r, -k, [.012, hgt(u), .012]]); } inst(unit, std({ color: 0x555048 }), J, false); }
  return { M, root, add, box, inst, unit, std, canvasTex, plaza: [px, pz] };
}
const q3 = new THREE.Vector3();

// ---------- 記念の柱・ハト・文字・竹がき・クリスマスのかざり ----------
export function props(B, hAt, scene) {
  const { M, std, canvasTex } = B, [px, pz] = B.plaza, summer = new THREE.Group(), winter = new THREE.Group(); scene.add(summer, winter);
  const [mx, mz] = S.P(...S.PYLON), face = Math.atan2(px + 6 - mx, pz + 8 - mz);
  const mesh = (g, m, p) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; (p || B.root).add(o); return o; };
  { // 柱：正面は広く、横はうすい。頭はななめ
    const sh = new THREE.Shape(); sh.moveTo(-.85, 0); sh.lineTo(.85, 0); sh.lineTo(.85, 9.3); sh.quadraticCurveTo(0, 9.85, -.85, 9.9); sh.closePath();
    const g = new THREE.Group(); g.position.set(mx, hAt(mx, mz) - .4, mz); g.rotation.y = face; B.root.add(g);
    const b = mesh(new THREE.ExtrudeGeometry(sh, { depth: .42, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), M.steel, g); b.position.z = -.21;
    for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const c = mesh(new THREE.TorusGeometry(.46, .15, 10, 20, 1.7), M.gold, g); c.position.set(0, 7.5, .28 * s); c.rotation.z = k * 1.2566; c.rotation.x = .22; c.scale.set(1, 1, .7); }
  }
  { // 白いハト
    const s = new THREE.Shape(); s.moveTo(-1.0, .55); s.quadraticCurveTo(-.75, .85, -.42, .62); s.quadraticCurveTo(-.2, 1.0, .35, 1.5); s.quadraticCurveTo(.75, 1.8, 1.05, 1.72); s.quadraticCurveTo(.95, 1.2, .52, .72); s.quadraticCurveTo(.35, .4, .12, .22); s.lineTo(.5, -.42); s.lineTo(.18, -.36); s.lineTo(.02, -.55); s.quadraticCurveTo(-.35, -.05, -.55, .3); s.quadraticCurveTo(-.75, .42, -1.0, .55);
    const m = mesh(new THREE.ExtrudeGeometry(s, { depth: .1, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), std({ color: 0xf4f4f1, roughness: .5 }), summer), d = -1; const p = along(-10.9, 21.5); m.position.set(p[0], hAt(p[0], p[1]) + 1.0, p[1]); m.rotation.y = face; mesh(new THREE.CylinderGeometry(.03, .03, 1.2), M.steel, summer).position.set(p[0], hAt(p[0], p[1]) + .4, p[1]);
  }
  // 広場から柱のほうを見て、横に s・おくに r の所
  function along(s, r) { const dx = Math.sin(face), dz = Math.cos(face); return [px - dx * r + dz * s, pz - dz * r - dx * s]; }
  // 立体の文字：うすい板を重ねて厚みを出す
  const letters = (text, w, h, cols, parent, place, mat = {}) => {
    const t = canvasTex(4096, Math.round(4096 * h / w), (g, W, H) => { const f = s => `600 ${s}px Optima,Candara,"Gill Sans","Hiragino Sans","Segoe UI",sans-serif`; let s = H * 1.12; g.font = f(s); const m = g.measureText(text).width; if (m > W * .98) s *= W * .98 / m; g.font = f(s); g.textBaseline = 'alphabetic'; let x = (W - g.measureText(text).width) / 2; [...text].forEach((c, i) => { g.fillStyle = cols[i % cols.length]; g.fillText(c, x, H * .9); g.lineWidth = 9; g.strokeStyle = g.fillStyle; g.strokeText(c, x, H * .9); x += g.measureText(c).width; }); });
    const m = std({ map: t, alphaTest: .5, alphaToCoverage: true, roughness: .5, side: THREE.DoubleSide, ...mat }), g = surf(40, 1, (u, v, q) => q.set((u - .5) * w, v * h, 0)), grp = new THREE.Group(); parent.add(grp);
    const pos = g.attributes.position, c = place(0), ry = c[2]; grp.rotation.y = ry; grp.position.set(c[0], 0, c[1]);
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), X = c[0] + Math.cos(ry) * x, Z = c[1] - Math.sin(ry) * x; pos.setY(i, pos.getY(i) + hAt(X, Z) + .12); }
    for (let k = 0; k < 8; k++) { const o = new THREE.Mesh(g, k === 7 ? m : m); o.position.z = k * .022; o.castShadow = k === 0; o.receiveShadow = k === 7; grp.add(o); }
    return m;
  };
  const rb = ['#4038a0', '#4038a0', '#c81e3c', '#c81e3c', '#f08a1e', '#f08a1e', '#000', '#f4dc28', '#f4dc28', '#2f9a48', '#1f8a48', '#148a50', '#0f8a60', '#0f7f68', '#0f7f70', '#000', '#1f78b4', '#1f6ab8', '#2a62b4', '#2a5ab0'];
  const at0 = () => { const p = along(1.2, 21.2); return [p[0], p[1], face]; }, y22 = new THREE.Group(), y23 = new THREE.Group(); summer.add(y22, y23);
  letters('UTOPIA FESTIVAL 2022', 20, 1.95, rb, y22, at0); letters('UTOPIA FESTIVAL 2023', 20, 1.95, rb, y23, at0);
  const gm = { metalness: .75, roughness: .38, color: 0xffffff, emissive: 0xffa53a, emissiveIntensity: 0 }, gc = ['#caa050'];
  const road = [925, 880], rp = S.P(...road); const mats = [letters('MERRY CHRISTMAS', 14, 1.6, gc, winter, at0, gm), letters('MERRY CHRISTMAS', 14, 1.6, gc, winter, () => [rp[0], rp[1], 0], { ...gm })];
  { const b = mesh(new THREE.BoxGeometry(15.4, .3, .12), M.gold, winter); b.position.set(rp[0], hAt(rp[0], rp[1] + 1.2) + .28, rp[1] + 1.2); }
  // もよう入りの塔・天使・ペガサス
  const mosaic = (a, seed) => canvasTex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = a[0]; g.fillRect(0, 0, w, h); for (let k = 0; k < 520; k++) { const x = r() * w, y = r() * h, s = 8 + r() * 26; g.fillStyle = a[1 + (r() * (a.length - 1) | 0)]; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.257) * s * .5, y + Math.sin(i * 1.257) * s * .5, s * .42, s * .26, i * 1.257, 0, 7); g.fill(); } g.fillStyle = '#f7e9b0'; g.beginPath(); g.arc(x, y, s * .2, 0, 7); g.fill(); } });
  const mm = (a, s) => std({ map: mosaic(a, s), roughness: .35, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide }), T1 = mm(['#e6cf4a', '#f4eec0', '#d99a9a', '#c8b52a', '#ffffff'], 1), T2 = mm(['#2f3a3c', '#8fa6a0', '#d8c860', '#54706c', '#e8e4d0'], 2), T3 = mm(['#7fb4bc', '#cfe4e0', '#4f8c98', '#e6e0a0'], 3), Y = mm(['#d8c84a', '#efe48c', '#b8a830'], 4);
  for (const m of [T1, T2, T3, Y]) m.emissiveMap = m.map;
  const ob = (x, z) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z) - .1, z); winter.add(g); return g; };
  { const g = ob(rp[0] - .4, rp[1] - 5.2), L = (p, m) => { const o = mesh(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 28), m, g); return o; }; L([[1.0, 0], [1.02, .3], [.92, 1.2], [.78, 2.2], [.6, 3.1], [.42, 3.8], [.3, 4.1], [.01, 4.15]], T1); for (let i = 0; i < 6; i++) { const p = mesh(new THREE.SphereGeometry(.3, 12, 10), Y, g); p.scale.set(.5, 1.5, .28); p.position.set(Math.cos(i * 1.047) * .22, 4.35, Math.sin(i * 1.047) * .22); p.rotation.set(Math.sin(i * 1.047) * .5, -i * 1.047, -Math.cos(i * 1.047) * .5); } }
  { const g = ob(rp[0] + 1.6, rp[1] - 4.4), a = mesh(new THREE.LatheGeometry([[.72, 0], [.7, .1], [.5, .8], [.3, 1.35], [.26, 1.5], [.01, 1.55]].map(q => new THREE.Vector2(...q)), 28), T2, g), h = mesh(new THREE.SphereGeometry(.2, 18, 14), std({ color: 0xe8d8c0 }), g); h.position.y = 1.72; const hr = mesh(new THREE.TorusGeometry(.2, .035, 8, 24), M.gold, g); hr.position.y = 2.02; hr.rotation.x = 1.4; for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(0, 0); w.quadraticCurveTo(.5, .55, 1.0, .5); w.quadraticCurveTo(.8, .05, .3, -.25); w.closePath(); const m = mesh(new THREE.ExtrudeGeometry(w, { depth: .06, bevelEnabled: false }), Y, g); m.position.set(s * .15, 1.3, -.12); m.scale.x = s; } }
  { const g = ob(rp[0] - 3.1, rp[1] - 4.6), s = new THREE.Shape([[-1.25, 1.75], [-1.05, 2.0], [-.8, 2.15], [-.72, 2.32], [-.62, 2.12], [-.4, 1.8], [-.2, 1.5], [.4, 1.35], [.8, 1.3], [1.1, 1.0], [1.35, .5], [1.2, .55], [.98, .85], [.95, .5], [1.0, 0], [.8, 0], [.72, .5], [.55, .85], [0, .9], [-.3, .95], [-.75, .85], [-1.1, 1.05], [-1.35, .75], [-1.45, .85], [-1.15, 1.25], [-.72, 1.1], [-.68, 1.45], [-.9, 1.72], [-1.15, 1.62]].map(q => new THREE.Vector2(...q))), m = mesh(new THREE.ExtrudeGeometry(s, { depth: .3, bevelSize: .1, bevelThickness: .12, bevelSegments: 4 }), T3, g); m.position.z = -.15; m.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * .4; }); for (const z of [.32, -.32]) { const w = new THREE.Shape(); w.moveTo(-.1, 0); w.quadraticCurveTo(.5, .8, 1.35, .75); w.quadraticCurveTo(1.0, .2, .4, -.15); w.closePath(); const o = mesh(new THREE.ExtrudeGeometry(w, { depth: .07, bevelEnabled: false }), Y, g); o.position.set(-.05, 1.3, z); } }
  { // 竹がき：四つ目のアーチ
    const L = [], bam = std({ color: 0xb89a55, roughness: .6 }), e = new THREE.Object3D(), cyl = new THREE.CylinderGeometry(.035, .035, 1, 6), W = 15, top = x => .35 + 1.25 * Math.sqrt(Math.max(0, 1 - Math.pow((x / W - .5) * 1.75, 2))); const rod = (x0, y0, x1, y1) => L.push([x0, y0, x1, y1]);
    for (let x = -1.6; x < W; x += .62) for (const s of [1, -1]) { let lo = null, hi = null; for (let t = 0; t <= 1.7; t += .05) { const X = s > 0 ? x + t : x + 1.6 - t; if (X < 0 || X > W || t > top(X)) continue; if (!lo) lo = [X, t]; hi = [X, t]; } if (lo && hi[1] - lo[1] > .1) rod(lo[0], lo[1], hi[0], hi[1]); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * W, b = (i + 1) / 24 * W; for (const k of [0, .07]) rod(a, top(a) + k, b, top(b) + k); }
    const im = new THREE.InstancedMesh(cyl, bam, L.length), p0 = along(-13, 21.5), p1 = along(-27, 17); const dx = (p1[0] - p0[0]) / W, dz = (p1[1] - p0[1]) / W, up = new THREE.Vector3(0, 1, 0);
    L.forEach((r, i) => { const A = new THREE.Vector3(p0[0] + dx * r[0], 0, p0[1] + dz * r[0]), Bb = new THREE.Vector3(p0[0] + dx * r[2], 0, p0[1] + dz * r[2]); A.y = r[1] + hAt(A.x, A.z); Bb.y = r[3] + hAt(Bb.x, Bb.z); e.position.lerpVectors(A, Bb, .5); const v = Bb.clone().sub(A); e.scale.set(1, v.length(), 1); e.quaternion.setFromUnitVectors(up, v.normalize()); e.updateMatrix(); im.setMatrixAt(i, e.matrix); }); im.castShadow = im.receiveShadow = true; B.root.add(im);
  }
  return { summer, winter, y22, y23, xmas: mats, ornaments: [T1, T2, T3, Y], along, road: rp, pylon: [mx, mz] };
}
