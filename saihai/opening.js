'use strict';
// 「ベストプロ野球」のオープニング（約30秒）。絵も曲もこのゲームのために作ったもの
// 出さないようにするときは、ここを false にする
const OPENING_ON = true;

const Opening = (() => {
  const W = 720, LEN = 30, HOME = KIT[0][1], PI = Math.PI;
  const YEL = '#f0c234', SKIN = '#c98f66';
  let slow = 0, fine = 1440, wait = 60, was = 0, H = 540, c = null, cv = null, box = null, raf = 0, t = 0, last = 0, playing = false, bus = null, kosh = null, blur = null;
  // なめらかな0→1
  const ease = u => { u = cl(u); return u * u * (3 - 2 * u); }, out = u => 1 - Math.pow(1 - cl(u), 3);
  const who = (name, i) => DATA[0].b.findIndex(x => x[0] === name) >= 0 ? DATA[0].b.findIndex(x => x[0] === name) : i;

  // ---------- 動きの表：数字の列を、止まらずなめらかにつなぐ ----------
  function track(keys, soft = 0, wrap = false) {
    const T = keys.map(k => k[0]), N = T.length, cols = keys[0][1].map((_, i) => {
      const v = keys.map(k => k[1][i]);
      return [v, v.map((_, n) => { if (!n || n === N - 1) return 0; const a = (v[n] - v[n - 1]) / (T[n] - T[n - 1]), b = (v[n + 1] - v[n]) / (T[n + 1] - T[n]); const h0 = T[n] - T[n - 1], h1 = T[n + 1] - T[n]; return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs((a * h1 + b * h0) / (h0 + h1)), 3 * Math.min(Math.abs(a), Math.abs(b))); })];
    });
    const raw = p => { let n = 0; while (n < N - 2 && p > T[n + 1]) n++; const h = T[n + 1] - T[n], u = cl((p - T[n]) / h), a = u * u, b = a * u;
      return cols.map(([v, m]) => (2 * b - 3 * a + 1) * v[n] + (b - 2 * a + u) * h * m[n] + (3 * a - 2 * b) * v[n + 1] + (b - a) * h * m[n + 1]); };
    return soft ? p => mixed(d => raw(wrap ? ((p + d * soft) % 1 + 1) % 1 : p + d * soft)) : raw;
  }
  const G5 = [[-2, .06], [-1, .24], [0, .4], [1, .24], [2, .06]];
  function mixed(f) { let o = null; for (const [d, w] of G5) { const v = f(d); o = o ? o.map((x, i) => x + v[i] * w) : v.map(x => x * w); } return o; }
  const Sm = (x, a, b) => ease((x - a) / (b - a)), pos = x => (x + Math.sqrt(x * x + .04)) / 2; // だんだん切りかわる・かどのない max(0,x)
  // 列の中身：腰x,腰y,体のかたむき,肩のひらき, 右足x,y, 左足x,y, 右手x,y, 左手x,y, バットの向き,バットの高さ
  const pitching = track([
    [0, [.02, .92, 0, .2, -.08, 0, .16, 0, .06, 1.2, .1, 1.2, 0, 0]],
    [.22, [-.02, .93, -.08, .17, -.05, 0, .17, .62, .0, 1.25, .07, 1.27, 0, 0]],
    [.4, [.17, .86, -.13, .19, -.05, 0, .6, .34, -.3, .92, .45, 1.27, 0, 0]],
    [.55, [.58, .72, -.1, .2, -.03, .0, 1.22, 0, .1, 1.55, 1.08, 1.27, 0, 0]],
    [.66, [.75, .7, .16, .07, .02, .04, 1.22, 0, .55, 1.68, 1.08, 1.08, 0, 0]],
    [.72, [.84, .7, .42, -.03, .1, .1, 1.22, 0, 1.45, 1.6, 1.02, .98, 0, 0]],
    [.82, [.97, .75, .82, -.11, .36, .4, 1.22, 0, 1.78, .8, 1.12, .92, 0, 0]],
    [.92, [1.06, .8, .92, -.13, .78, .55, 1.22, 0, 1.38, .42, 1.2, .9, 0, 0]],
    [1.05, [1.16, .85, .5, -.05, 1.5, .02, 1.22, 0, 1.36, .82, 1.5, 1.05, 0, 0]]
  ], .012);
  const swinging = track([
    [0, [0, .87, .05, .19, -.32, 0, .3, 0, -.22, 1.4, -.18, 1.33, 2.95, 1.0]],
    [.28, [-.07, .87, -.04, .2, -.32, 0, .16, .14, -.33, 1.42, -.29, 1.35, 2.8, 1.1]],
    [.44, [.03, .84, -.06, .2, -.32, 0, .47, 0, -.32, 1.38, -.27, 1.31, 2.9, .85]],
    [.53, [.1, .82, -.08, .15, -.31, 0, .48, 0, -.02, 1.12, .04, 1.08, 2.6, .05]],
    [.6, [.14, .83, -.12, .06, -.3, .02, .48, 0, .34, 1.03, .4, 1.01, 1.45, -.12]],
    [.68, [.16, .85, -.13, -.05, -.28, .05, .48, 0, .62, 1.2, .67, 1.2, .1, .12]],
    [.8, [.15, .87, -.15, -.14, -.26, .06, .48, 0, .42, 1.52, .47, 1.5, -1.6, .5]],
    [1, [.13, .88, -.14, -.17, -.26, .06, .48, 0, .12, 1.52, .17, 1.5, -2.8, .25]]
  ], .012);
  const cheering = track([
    [0, [0, .8, .1, .18, -.2, 0, .2, 0, .22, .95, .3, 1.0, 0, 0]],
    [.3, [0, 1.12, -.08, .19, -.14, .22, .16, .2, .2, 2.12, -.34, 1.5, 0, 0]],
    [.55, [0, 1.16, -.1, .19, -.16, .28, .2, .24, .16, 2.2, -.38, 1.55, 0, 0]],
    [.85, [0, .86, .02, .18, -.2, 0, .2, 0, .24, 1.78, -.26, 1.22, 0, 0]],
    [1, [0, .8, .1, .18, -.2, 0, .2, 0, .22, .95, .3, 1.0, 0, 0]]
  ], .035, true);
  function moving(a, run) { // 走る（run=1）・歩く（run=0）。a=足の回り
    const foot = q => { const s = Math.sin(q), x = Math.cos(q), up = Sm(s, -.25, .75); return run ? [.44 * x - .02, up * (.3 + .17 * pos(-x))] : [.3 * x, up * .1]; };
    const [rx, ry] = foot(a), [lx, ly] = foot(a + PI), s = Math.cos(a);
    return run ? [0, .9 + .045 * (.5 - .5 * Math.cos(2 * a)), .2, .05 * s, rx, ry, lx, ly, .16 - .33 * s, 1.12 - .17 * s, .2 + .33 * s, 1.12 + .17 * s, 0, 0]
      : [0, .91 + .015 * (.5 - .5 * Math.cos(2 * a)), .03, .06 + .02 * s, rx, ry, lx, ly, -.01 - .17 * s, .82 + .02 * s, .06 + .17 * s, .84, 0, 0];
  }

  // ---------- 人の体。光は右上のうしろから当たる ----------
  let LX = .75, LY = .66, RIM = 'rgba(255,240,190,.95)';
  const hyp = Math.hypot;
  function bend(a, b, l1, l2, dir) { // 骨の長さを変えずに、ひじ・ひざの場所を決める
    const dx = b[0] - a[0], dy = b[1] - a[1], d0 = hyp(dx, dy) || .001, d = Math.min(d0, l1 + l2 - .004), an = Math.atan2(dy, dx), q = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), al = l1 * q, ac = l1 * Math.sqrt(1 - q * q) * dir; // dir：-1〜1。あいだの時は、ひじが手前を回る
    return [[a[0] + Math.cos(an) * al - Math.sin(an) * ac, a[1] + Math.sin(an) * al + Math.cos(an) * ac], [a[0] + dx / d0 * d, a[1] + dy / d0 * d]];
  }
  function skinGrad(x, y, nx, ny, w, col) { const g = c.createLinearGradient(x - nx * w, y - ny * w, x + nx * w, y + ny * w); g.addColorStop(0, shade(col, -.72)); g.addColorStop(.35, shade(col, -.42)); g.addColorStop(.72, shade(col, -.08)); g.addColorStop(.9, col); g.addColorStop(1, RIM); return g; }
  function seg(a, b, w1, w2, col, st) { // 先が細くなる、丸みのある手足
    const dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy) || .001, an = Math.atan2(dy, dx); let nx = -dy / l, ny = dx / l; if (nx * LX + ny * LY < 0) { nx = -nx; ny = -ny; }
    c.beginPath(); c.arc(b[0], b[1], w2, an + PI / 2, an - PI / 2, true); c.arc(a[0], a[1], w1, an - PI / 2, an - PI * 1.5, true); c.closePath(); c.fillStyle = skinGrad(a[0], a[1], nx, ny, Math.max(w1, w2), col); c.fill();
    if (st) { c.strokeStyle = 'rgba(20,20,28,.5)'; c.lineWidth = .007; for (const q of [-.62, -.2, .22, .62]) { c.beginPath(); c.moveTo(a[0] + nx * w1 * q, a[1] + ny * w1 * q); c.lineTo(b[0] + nx * w2 * q, b[1] + ny * w2 * q); c.stroke(); } }
  }
  const at = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  function smooth(pts) { c.beginPath(); const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let s = m(pts[n - 1], pts[0]); c.moveTo(s[0], s[1]); pts.forEach((p, i) => { const q = m(p, pts[(i + 1) % n]); c.quadraticCurveTo(p[0], p[1], q[0], q[1]); }); c.closePath(); }
  function person(X, Y, k, v, o = {}) {
    const [px, py, lean, w, rx, ry, lx, ly, hrx, hry, hlx, hly, bp, be] = v, stripe = !o.plain;
    c.save(); c.translate(X, Y); c.scale(o.flip ? -k : k, -k); c.lineCap = 'round'; c.lineJoin = 'round'; if (o.alpha) c.globalAlpha *= o.alpha;
    if (o.ground) { c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(px, -.02, .62, .06, 0, 0, 7); c.fill(); }
    const ux = Math.sin(lean), uy = Math.cos(lean), P0 = [px, py], C = [px + ux * .5, py + uy * .5], tp = (s, l) => [P0[0] + ux * .5 * s + uy * l, P0[1] + uy * .5 * s - ux * l];
    const SR = tp(.94, -w), SL = tp(.94, w), HR = tp(-.02, -w * .5), HL = tp(-.02, w * .5);
    const leg = (h, x, y) => { const [kn, an] = bend(h, [x, y + .085], .45, .44, 1), mid = at(kn, an, .42), dn = Math.max(-.9, -y * 1.9 * lerp(.25, 1, Sm(px - x, -.15, .2))), toe = [an[0] + Math.cos(dn) * .17, an[1] - .045 + Math.sin(dn) * .17], heel = [an[0] - Math.cos(dn) * .055, an[1] - .045 - Math.sin(dn) * .055];
      seg(mid, an, .058, .043, HOME.sock); seg(heel, toe, .045, .034, '#1c1c20'); c.strokeStyle = '#e9e6da'; c.lineWidth = .012; c.beginPath(); c.moveTo(heel[0], heel[1] - .04); c.lineTo(toe[0], toe[1] - .032); c.stroke();
      seg(kn, mid, .079, .066, HOME.pant, stripe); seg(h, kn, .112, .08, HOME.pant, stripe); };
    const arm = (s, x, y, dir) => { const [el, hd] = bend(s, [x, y], .3, .3, dir), sl = at(s, el, .72); seg(el, hd, .05, .035, HOME.under); seg(s, el, .056, .05, HOME.under); seg(at(s, el, .68), sl, .077, .077, HOME.trim); seg(s, at(s, el, .64), .082, .079, HOME.shirt, stripe); return hd; };
    const bat = () => { const cx = Math.cos(bp) * Math.cos(be), sy = Math.sin(be), near = 1 + .45 * Math.max(0, Math.sin(bp)), g = [hrx * .5 + hlx * .5, hry * .5 + hly * .5], q = r => [g[0] + cx * r, g[1] + sy * r]; seg(q(-.1), q(.3), .014 * near, .014 * near, '#3a2c20'); seg(q(.28), q(.55), .015 * near, .029 * near, '#c89254'); seg(q(.52), q(.8), .03 * near, .034 * near, '#d9aa6c'); };
    const glv = p => { for (const d of [0, 1]) { c.fillStyle = d ? '#f3f0e6' : '#26262c'; c.beginPath(); c.arc(p[0], p[1], d ? .042 : .05, 0, 7); c.fill(); } };
    const batBack = o.bat && hrx < px;
    leg(HL, lx, ly); if (w <= .1) { const h = arm(SL, hlx, hly, 1 * (o.run ? -1 : -1)); if (o.bat) glv(h); if (o.mitt) mitt(h); }
    if (batBack) bat(); leg(HR, rx, ry);
    // 胴
    const sw = Math.max(.15, Math.abs(w) + .035), line = [tp(1.07, -.05), tp(1.03, -sw * .8), tp(.9, -sw), tp(.6, -sw * .93), tp(.25, -.145), tp(-.1, -.155), tp(-.1, .155), tp(.25, .145), tp(.6, sw * .93), tp(.9, sw), tp(1.03, sw * .8), tp(1.07, .05)];
    let nx = uy, ny = -ux; if (nx * LX + ny * LY < 0) { nx = -nx; ny = -ny; }
    smooth(line); c.fillStyle = skinGrad(...tp(.5, 0), nx, ny, sw * 1.02, HOME.shirt); c.fill(); c.save(); c.clip();
    if (stripe) { c.strokeStyle = 'rgba(20,20,28,.5)'; c.lineWidth = .008; for (let q = -5; q <= 5; q++) { const a = tp(-.1, q * .031), b = tp(.5, q * sw / 5.2), d = tp(1.08, q * sw / 5.6); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(b[0], b[1], d[0], d[1]); c.stroke(); } }
    c.strokeStyle = 'rgba(40,36,50,.28)'; c.lineWidth = .018; for (const [a, b, d] of [[[.75, -sw * .9], [.5, -.02], [.42, .1]], [[.55, -.13], [.3, .0], [.2, .12]], [[.2, -.14], [.12, 0], [.16, .13]]]) { const A = tp(...a), B = tp(...b), D = tp(...d); c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(B[0], B[1], D[0], D[1]); c.stroke(); } // 服のしわ
    if (o.num != null) { const back = w < 0, nw = back ? Sm(-w, .02, .15) : Sm(w, .04, .16), m = back ? tp(.56, 0) : tp(.42, .07); if (nw > .02) { c.save(); c.translate(m[0], m[1]); c.rotate(-lean); c.scale(.01 * nw * (o.flip || o.mir ? -1 : 1), -.01); c.font = `900 ${back ? 25 : 12}px Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = back ? 4 : 2.4; c.strokeStyle = YEL; c.strokeText(o.num, 0, 0); c.fillStyle = '#17171a'; c.fillText(o.num, 0, 0); c.restore(); } }
    if (w > .08) { const a = tp(1.02, .01), b = tp(.02, .01); c.strokeStyle = HOME.trim; c.lineWidth = .012; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.restore(); { const a = tp(-.02, -.148), b = tp(-.02, .148); c.strokeStyle = '#141418'; c.lineWidth = .045; c.lineCap = 'butt'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.lineCap = 'round'; }
    // 首と頭：横顔。目は帽子のかげ
    const hl = lean * .55, hc = [C[0] + Math.sin(hl) * .27 + .012, C[1] + Math.cos(hl) * .27]; seg(tp(1.02, 0), [hc[0] - .012, hc[1] - .07], .06, .052, SKIN); { const a = tp(1.07, -.07), b = tp(1.05, .075); c.strokeStyle = HOME.trim; c.lineWidth = .02; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.save(); c.translate(hc[0], hc[1]); c.rotate(-hl * .8);
    smooth([[-.1, .02], [-.085, -.06], [-.04, -.1], [.02, -.122], [.066, -.138], [.09, -.115], [.088, -.09], [.102, -.07], [.094, -.048], [.126, -.026], [.1, .02], [.1, .06], [.04, .12], [-.07, .11]]);
    const f = c.createLinearGradient(-.1, 0, .12, 0); f.addColorStop(0, shade(SKIN, -.62)); f.addColorStop(.5, shade(SKIN, -.3)); f.addColorStop(.85, SKIN); f.addColorStop(1, '#ffe9c4'); c.fillStyle = f; c.fill();
    const s = c.createLinearGradient(0, .07, 0, -.05); s.addColorStop(0, 'rgba(15,10,12,.8)'); s.addColorStop(1, 'rgba(15,10,12,0)'); c.fillStyle = s; c.fillRect(-.1, -.05, .22, .13);
    c.strokeStyle = '#17110f'; c.lineWidth = .011; c.beginPath(); c.moveTo(.052, .008); c.lineTo(.086, .006); c.stroke(); c.beginPath(); c.moveTo(.045, .033); c.lineTo(.094, .03); c.stroke(); c.lineWidth = .006; c.beginPath(); c.moveTo(.06, -.086); c.lineTo(.092, -.084); c.stroke();
    c.fillStyle = shade(SKIN, -.35); c.beginPath(); c.ellipse(-.018, -.012, .02, .03, 0, 0, 7); c.fill(); c.fillStyle = '#17120f'; smooth([[-.108, .05], [-.1, -.05], [-.062, -.066], [-.046, -.01], [-.04, .06]]); c.fill();
    const g = c.createLinearGradient(-.12, .02, .12, .16); g.addColorStop(0, '#050506'); g.addColorStop(.55, '#1b1b20'); g.addColorStop(.85, '#4a4a55'); g.addColorStop(1, RIM); c.fillStyle = g;
    c.beginPath(); c.moveTo(-.118, .03); c.bezierCurveTo(-.13, .2, .1, .205, .112, .045); c.quadraticCurveTo(0, .02, -.118, .03); c.fill();
    if (o.helmet) { c.beginPath(); c.moveTo(-.118, .05); c.lineTo(-.108, -.05); c.quadraticCurveTo(-.03, -.085, .012, -.04); c.quadraticCurveTo(.025, .02, .06, .05); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .012; c.beginPath(); c.arc(-.01, .035, .1, 1.0, 1.7); c.stroke(); }
    c.fillStyle = '#0d0d10'; c.beginPath(); c.moveTo(.05, .062); c.quadraticCurveTo(.16, .075, .215, .03); c.quadraticCurveTo(.15, .035, .06, .036); c.fill(); c.strokeStyle = RIM; c.lineWidth = .006; c.beginPath(); c.moveTo(.09, .066); c.quadraticCurveTo(.16, .068, .212, .032); c.stroke(); c.strokeStyle = YEL; c.lineWidth = .016; c.beginPath(); c.moveTo(.083, .1); c.lineTo(.094, .084); c.stroke();
    c.restore();
    const hr = arm(SR, hrx, hry, o.run ? -1 : -1 + 2 * Sm(w, -.02, .16) * Sm(px - hrx, -.45, .1) * Sm(hry, .85, 1.15));
    if (w > .1) { const h = arm(SL, hlx, hly, -1); if (o.mitt) mitt(h); if (o.bat) glv(h); }
    if (o.bat) { if (!batBack) bat(); glv(hr); } else { c.fillStyle = SKIN; c.beginPath(); c.arc(hr[0], hr[1], .042, 0, 7); c.fill(); }
    if (o.ball) baseball(hr[0] + .02, hr[1] + .05, .038);
    c.restore();
    function mitt(h) { const g = c.createRadialGradient(h[0] + .04, h[1] + .05, .01, h[0], h[1], .15); g.addColorStop(0, '#a8683a'); g.addColorStop(1, '#3b2010'); c.fillStyle = g; c.beginPath(); c.ellipse(h[0] + .03, h[1] + .01, .11, .135, -.3, 0, 7); c.fill(); }
  }
  function baseball(x, y, r) { const g = c.createRadialGradient(x + r * .35, y + r * .35, r * .1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#ece6d8'); g.addColorStop(1, '#8f887c'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#c0392b'; c.lineWidth = r * .09; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 1.25, y, r * .95, s < 0 ? -.72 : PI - .72, s < 0 ? .72 : PI + .72); c.stroke(); } }

  // ---------- 背景 ----------
  function prepare() {
    if (kosh) return; kosh = park(0); blur = document.createElement('canvas'); blur.width = 60; blur.height = 58; const b = blur.getContext('2d'); b.drawImage(kosh.bg, 0, 0, 60, 58); b.fillStyle = 'rgba(8,12,34,.72)'; b.fillRect(0, 0, 60, 58);
  }
  const fill = (f, a = 1) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.fillStyle = f; c.fillRect(0, 0, cv.width, cv.height); c.restore(); };
  function glow(x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  function lampRow(x, y, z, on) { c.fillStyle = '#0b0d14'; c.fillRect(x - 62 * z, y - 30 * z, 124 * z, 60 * z); for (let i = 0; i < 18; i++) { const X = x + (i % 6 - 2.5) * 20 * z, Y = y + (Math.floor(i / 6) - 1) * 18 * z; c.fillStyle = on ? '#fffbe2' : '#2b303c'; c.beginPath(); c.arc(X, Y, 7 * z, 0, 7); c.fill(); } if (on) glow(x, y, 330 * z, 'rgba(255,238,180,.75)', on); }
  function shafts(a) { c.save(); c.globalCompositeOperation = 'lighter'; for (const [x, d] of [[60, .32], [180, .16], [540, -.16], [660, -.32]]) { const g = c.createLinearGradient(x, 0, x + d * H, H); g.addColorStop(0, `rgba(255,236,180,${.2 * a})`); g.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 8, 0); c.lineTo(x + 8, 0); c.lineTo(x + d * H + 130, H); c.lineTo(x + d * H - 130, H); c.fill(); } c.restore(); }
  function stage(a, floor, slide = 0) { // ぼかした甲子園と、土のグラウンド
    c.imageSmoothingEnabled = true; const s = Math.max(W / 60, floor * 1.15 / 40) * 1.1; c.drawImage(blur, W / 2 - 30 * s + Math.max(-(30 * s - W / 2), slide * .06), -6 * s, 60 * s, 58 * s);
    for (let i = 0; i < 22; i++) { const x = ((i * 97 + slide * (.3 + i % 3 * .1)) % 860 + 860) % 860 - 70, y = floor * (.12 + (i * 37 % 60) / 100), r = 9 + i * 13 % 20; c.fillStyle = ['rgba(255,226,150,.12)', 'rgba(255,255,255,.08)', 'rgba(240,194,52,.13)'][i % 3]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    const g = c.createLinearGradient(0, floor - 26, 0, H); g.addColorStop(0, '#251a18'); g.addColorStop(.25, '#4a3427'); g.addColorStop(1, '#120c0c'); c.fillStyle = g; c.fillRect(0, floor - 22, W, H - floor + 22);
    c.fillStyle = 'rgba(255,230,190,.07)'; for (let i = 0; i < 60; i++) c.fillRect(((i * 131 + slide * 1.6) % 800 + 800) % 800 - 40, floor - 8 + (i * 53 % Math.max(20, H - floor)), 12 + i % 5 * 7, 2); shafts(a);
  }
  function fog(a, y) { for (let i = 0; i < 7; i++) { const x = (i * 170 + t * (18 + i * 5)) % 1000 - 140; glow(x, y + Math.sin(i * 2 + t * .5) * 18, 150 + i * 14, 'rgba(150,160,190,.2)', a); } }
  function dust(x, y, u, n = 16) { for (let i = 0; i < n; i++) { const a = PI + i / n * 1.4 - .2, d = 90 * out(u) * (.4 + i % 5 / 5); c.fillStyle = `rgba(190,150,110,${.5 * (1 - cl(u))})`; c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - 3, 3 + i % 4 * 2 + u * 7, 0, 7); c.fill(); } }
  function motes() { for (let i = 0; i < 34; i++) { const x = (i * 83 + t * (9 + i % 5 * 5)) % 760 - 20, y = H - ((i * 59 + t * (14 + i % 7 * 6)) % (H + 40)); c.fillStyle = `rgba(255,232,170,${.16 + .24 * Math.abs(Math.sin(t * 1.4 + i))})`; c.beginPath(); c.arc(x, y, 1 + i % 3 * .8, 0, 7); c.fill(); } }
  function vignette() { const g = c.createRadialGradient(W / 2, H * .48, Math.min(W, H) * .3, W / 2, H * .5, hyp(W, H) * .58); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,6,.78)'); c.fillStyle = g; c.fillRect(0, 0, W, H); const b = Math.min(34, H * .05); c.fillStyle = '#000'; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b); }
  const FT = '"Hiragino Sans","Yu Gothic","Noto Sans JP","Meiryo",sans-serif';
  function text(s, x, y, z, col, al = 'center', a = 1, sp = 0) { c.save(); c.globalAlpha = cl(a); c.font = `900 ${z}px ${FT}`; c.textAlign = al; c.textBaseline = 'middle'; if (sp && 'letterSpacing' in c) c.letterSpacing = sp + 'px'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 14; c.fillStyle = col; c.fillText(s, x, y, W - 40); c.restore(); }
  function card(u, dur, name, sub) { // 選手の名前
    const a = out(u / .3), z = cl((dur - u) / .18), y = H - Math.max(92, H * .15); c.save(); c.globalAlpha = z; c.translate((1 - a) * -300, 0); c.fillStyle = YEL; c.beginPath(); c.moveTo(0, y - 46); c.lineTo(30, y - 46); c.lineTo(16, y + 50); c.lineTo(0, y + 50); c.fill(); c.restore();
    text(name, 48 - (1 - a) * 220, y - 8, 58, '#fff', 'left', z * a, 4); text(sub, 50 - (1 - a) * 320, y + 38, 22, YEL, 'left', z * a, 2);
  }
  const stat = n => { const i = who(n, 0), p = P[i]; return `打率 ${f3(p.h / p.ab)}　${p.c.hr}本塁打`; };
  function aerial(up, dark, zoom = 1) { // 甲子園の全体。up=上を見る量
    const s = Math.max(1, H / 690) * zoom, y0 = H / 2 - s * (345 - up); c.save(); c.translate(W / 2, y0); c.scale(s, s); c.translate(-360, UP); c.drawImage(kosh.bg, 0, -UP, 720, 540 + UP); if (dark) { c.fillStyle = `rgba(8,14,40,${dark})`; c.fillRect(-300, -UP, 1320, 540 + UP); } return () => c.restore();
  }

  // ---------- 立体の30秒（絵は kyujo3d.js の Movie。ここでは文字を重ねる） ----------
  const line = i => { const p = P[i]; return p.bat ? `打率 ${f3(p.h / p.ab)}　${p.c.hr}本塁打` : `防御率 ${f2(p.er * 27 / p.outs)}　${p.c.so}奪三振`; };
  function card3(u, dur, id, sub) { const a = out(u / .35), z = cl((dur - u) / .2), y = H - Math.max(96, H * .16), col = DATA[my].c; c.save(); c.globalAlpha = z * a; const g = c.createLinearGradient(0, 0, W * .8, 0); g.addColorStop(0, 'rgba(4,8,20,.88)'); g.addColorStop(1, 'rgba(4,8,20,0)'); c.fillStyle = g; c.fillRect(0, y - 58, W, 122); c.fillStyle = col; c.fillRect(0, y - 58, 12, 122); c.fillRect(0, y - 58, W * .62 * a, 3); c.restore();
    c.save(); c.globalAlpha = .2 * z * a; c.font = `italic 900 190px Arial,sans-serif`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(numOf(id), W - 26, y - 20); c.restore(); text(P[id].name, 44 - (1 - a) * 200, y - 12, 58, '#fff', 'left', z * a, 4); text(sub, 46 - (1 - a) * 320, y + 38, 23, '#ffd970', 'left', z * a, 2); }
  let my = 0;
  function scene3() {
    my = S0(); const C = M3.cast(my), cw = parseInt(cv.style.width), ch = parseInt(cv.style.height); ST3.size(cw, ch, Math.min(2, devicePixelRatio || 1) * Math.min(1, fine / 1440)); M3.frame(Math.min(t, LEN - .01), my);
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H); const top = Math.max(84, H * .17), N = DATA[my].n;
    if (t < 4) text('さあ、野球の時間だ。', W / 2, top, 40, '#fff', 'center', Math.min((t - .7) / .7, (3.8 - t) / .4), 6);
    else if (t < 8) { const u = t - 4; text(PARK[my].n, W / 2, H * .45, PARK[my].n.length > 7 ? 66 : 88, '#fff', 'center', Math.min((u - 1.5) / .5, (3.9 - u) / .3), 8); text(N, W / 2, H * .45 - 74, 32, '#ffd970', 'center', Math.min((u - 1.8) / .5, (3.9 - u) / .3), 14); }
    else if (t < 11) card3(t - 8, 3, C.ace, line(C.ace)); else if (t < 13) card3(t - 11, 2, C.run, `打率 ${f3(P[C.run].h / P[C.run].ab)}　${P[C.run].sb}盗塁`); else if (t < 15) card3(t - 13, 2, C.h2, line(C.h2));
    else if (t < 17.75) { const u = t - 15; if (u < 1.9) card3(u, 1.9, C.star, line(C.star)); if (u > 2) fill('#fff', .85 * cl(1 - (u - 2) / .3)); }
    else if (t < 20.4) { const u = (t - 17.75) / 2.65; text('いけえええっ！', W / 2, H * .76, 62, '#fff', 'center', Math.min((u - .15) / .2, (1 - u) / .12), 4); }
    else if (t < 25) text('ホームラン！', W / 2, top, 84, '#ffd23f', 'center', Math.min((t - 20.4) / .25, (25 - t) / .3), 4); else title(t - 25);
    vignette(); if (t < .6) fill('#000', 1 - t / .6); if (t > LEN - .6) fill('#000', cl((t - LEN + .6) / .6)); for (const q of [8, 11, 13, 15, 20.4, 25]) if (t > q && t < q + .18) fill('#fff', .5 * (1 - (t - q) / .18));
  }
  const S0 = () => { try { return S ? S.my : 0; } catch (e) { return 0; } };

  // ---------- 30秒の場面 ----------
  const pitchT = track([[0, [0]], [1.25, [.5]], [2.1, [.735]], [3, [1.05]]]), swingT = track([[0, [0]], [1.1, [.3]], [1.75, [.46]], [2, [.6]], [2.75, [.8]]]);
  function scene() {
    if (M3) return scene3();
    const k = Math.min(H * .365, 300), floor = Math.min(H * .85, H / 2 + k * 1.15);
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.globalAlpha = 1; fill('#05060c');
    if (t < 4) { // 1. 暗い通路から、光のほうへ歩く3人
      const u = t / 4, gx = W * .82; const g = c.createRadialGradient(gx, floor - k * .9, 10, gx, floor - k * .9, W * (.35 + .5 * u)); g.addColorStop(0, `rgba(255,243,208,${.35 + .65 * u})`); g.addColorStop(.3, `rgba(214,170,90,${.35 * u + .12})`); g.addColorStop(1, 'rgba(8,8,16,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#08080d'; c.fillRect(0, floor - 4, W, H); const r = c.createLinearGradient(0, 0, W, 0); r.addColorStop(.2, 'rgba(255,225,160,0)'); r.addColorStop(1, `rgba(255,225,160,${.35 * u})`); c.fillStyle = r; c.fillRect(0, floor - 4, W, 70);
      const kk = k * 1.08; [[-1.05, 0, 8, 1], [-.25, 1.7, 41, 0], [.55, 3.3, 5, 1]].forEach(([x, a, n, b], i) => { const X = W * .36 + x * kk * .86 + u * 170; const v = moving(-t * 5.4 + a, 0); person(X, floor + i * 3, kk, v, { num: n, helmet: b, mitt: !b, ground: 1 }); if (b) { c.save(); c.translate(X, floor + i * 3); c.scale(kk, -kk); seg([v[8] - .07, v[9] + .045], [v[8] + .42, v[9] - .27], .015, .033, '#c89254'); c.fillStyle = SKIN; c.beginPath(); c.arc(v[8], v[9], .043, 0, 7); c.fill(); c.restore(); } });
      c.save(); const q = c.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(4,4,10,.8)'); q.addColorStop(1, 'rgba(4,4,10,0)'); c.fillStyle = q; c.globalAlpha = 1 - .5 * u; c.fillRect(0, 0, W, H); c.restore(); fog(.8, floor + 10);
      text('さあ、野球の時間だ。', W / 2, Math.max(80, H * .17), 38, '#fff', 'center', Math.min((t - .7) / .7, (3.8 - t) / .4), 6);
    } else if (t < 8) { // 2. 夜の甲子園に、灯がともる
      const u = t - 4, on = [0, 1, 2].filter(i => u > .25 + i * .5).length, done = aerial(lerp(70, 10, ease(u / 4)), .78 - .16 * on, 1.25 - .06 * u); kosh.CROWD.forEach(([x, y, i, v], n) => { const w = Math.max(0, Math.sin(i * .5 - u * 4 + v)); if (on === 3 || n % 4 < on) { c.globalAlpha = .25 + .7 * w; c.fillStyle = w > .5 ? '#ffe9a0' : '#d8c680'; c.fillRect(x, y - w * 4, 3.4, 3.4); } }); c.globalAlpha = 1; done();
      const y = Math.max(74, H * .13), z = Math.min(1, H / 900 + .35); lampRow(98, y, z, on > 0 ? 1 : 0); lampRow(W - 98, y, z, on > 1 ? 1 : 0); if (on > 2) { shafts(1); } fog(.5, H * .55);
      text('甲子園', W / 2, H * .5, 92, '#fff', 'center', Math.min((u - 1.5) / .5, (3.9 - u) / .3), 18); text('阪神', W / 2, H * .5 - 78, 30, YEL, 'center', Math.min((u - 1.8) / .5, (3.9 - u) / .3), 14);
    } else if (t < 11) { // 3. 投手
      const u = t - 8, p = pitchT(u)[0], z = 1 + .16 * ease(u / 2); stage(1, floor, -u * 26); fog(.5, floor);
      c.save(); c.translate(W / 2, floor); c.scale(z, z); c.translate(-W / 2, -floor); const X = W * .5 - k * .8; person(X, floor, k, pitching(p), { num: 41, mitt: 1, ball: p < .715, ground: 1 }); if (u > .95 && u < 1.9) dust(X + k * 1.2, floor, (u - 1.15) / .7);
      if (p > .71) { const q = (p - .715) / .1; for (let i = 0; i < 7; i++) { c.globalAlpha = 1 - i * .14; baseball(X + k * 1.5 + (q * 460 - i * 24), floor - k * 1.62 + q * 60, 12); } c.globalAlpha = 1; } c.restore(); const pi = DATA[0].p.find(x => x[0] === '村上頌樹'); card(u, 3, '村上頌樹', pi ? `防御率 ${f2(pi[12] * 27 / pi[6])}　${pi[11]}奪三振` : '投手');
    } else if (t < 13) { // 4. 走る
      const u = t - 11; stage(.9, floor, -u * 900); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 24; i++) { c.fillStyle = 'rgba(255,240,200,.09)'; c.fillRect((i * 173 - u * 2600) % 1100 + 300, H * .12 + i * 61 % (floor * .85), 220, 2 + i % 3); } c.restore();
      const X = lerp(W * .32, W * .56, u / 2), a = -u * 12.5; for (const [d, q] of [[.1, .1], [.05, .2]]) person(X - d * k * 2.6, floor, k * 1.08, moving(a + d * 9, 1), { num: 5, helmet: 1, run: 1, alpha: q }); person(X, floor, k * 1.08, moving(a, 1), { num: 5, helmet: 1, run: 1, ground: 1 }); dust(X - k * .3, floor, (u * 1.99) % 1, 12); card(u, 2, '近本光司', `打率 ${f3(P[who('近本光司', 0)].h / P[who('近本光司', 0)].ab)}　${P[who('近本光司', 0)].sb}盗塁`);
    } else if (t < 15) { // 5. 構え（大きく）
      const u = t - 13, z = 1.75 + .12 * u; stage(1, floor, -u * 14); c.save(); c.translate(W * .52, floor - k * 1.28); c.scale(z, z); c.translate(-W * .5, -(floor - k * 1.28)); const v = swinging(.03 + .03 * Math.sin(u * 4)); v[12] += Math.sin(u * 6) * .06; v[13] += Math.cos(u * 6) * .05; person(W * .5, floor, k, v, { num: 1, helmet: 1, bat: 1 }); c.restore(); card(u, 2, '森下翔太', stat('森下翔太'));
    } else if (t < 17.75) { // 6. 投球を待って、打つ
      const u = t - 15, p = swingT(u)[0], X = W * .42, z = 1 + .22 * ease((u - .8) / 1.2), hx = X + k * .5, hy = floor - k * .98; const sh = u > 2 && u < 2.3 ? Math.sin(u * 120) * 7 * (2.3 - u) / .3 : 0;
      c.save(); c.translate(W, 0); c.scale(-1, 1); // 佐藤選手は左打ち
      c.save(); c.translate(hx + sh, hy + sh * .6); c.scale(z, z); c.translate(-hx, -hy); stage(1, floor, 0); if (u > 1.75) for (let i = 1; i < 6; i++) { const q = p - i * .012; if (q > .47) person(X, floor, k, swinging(q), { bat: 1, helmet: 1, alpha: .05 }); } person(X, floor, k, swinging(p), { num: 8, helmet: 1, bat: 1, ground: 1, mir: 1 });
      if (u > 1.2 && u < 2) { const q = (u - 1.2) / .8; for (let i = 0; i < 8; i++) { c.globalAlpha = 1 - i * .12; baseball(lerp(W + 120, hx + 8, q) + i * 15, lerp(hy - k * .35, hy, q) - i * 3, 12.5); } } else if (u >= 2) { const q = u - 2; for (let i = 0; i < 9; i++) { c.globalAlpha = 1 - i * .1; baseball(hx + (q * 900 - i * 16), hy - (q * 620 - i * 11), 12.5); } } c.globalAlpha = 1; c.restore();
      if (u > 2) { const q = (u - 2) / .55; glow(hx, hy, 60 + 480 * q, 'rgba(255,244,200,1)', cl(1 - q)); c.save(); c.translate(hx, hy); c.strokeStyle = `rgba(255,240,180,${cl(1 - q)})`; c.lineWidth = 4; for (let i = 0; i < 18; i++) { const a = i * PI / 9 + .1, r = 30 + 260 * q; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + 50 + i % 3 * 30), Math.sin(a) * (r + 50 + i % 3 * 30)); c.stroke(); } c.restore(); }
      c.restore(); if (u < 1.9) card(u, 1.9, '佐藤輝明', stat('佐藤輝明'));
    } else if (t < 20.4) { // 7. 夜空へ飛ぶ打球
      const u = (t - 17.75) / 2.65, done = aerial(lerp(-20, 95, ease(u)), .55, 1.08), e = out(u), bx = lerp(350, 470, u), by = lerp(430, 10, e) - Math.sin(u * PI) * 60; for (let i = 24; i >= 0; i--) { const q = Math.max(0, u - i * .012), f = out(q); c.globalAlpha = i ? .32 * (1 - i / 25) : 1; const x = lerp(350, 470, q), y = lerp(430, 10, f) - Math.sin(q * PI) * 60; if (i) { c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(x, y, lerp(13, 4, q) * (1 - i / 34), 0, 7); c.fill(); } else baseball(x, y, lerp(15, 5, q)); } c.globalAlpha = 1; done(); glow(W / 2, H * .3, 300, 'rgba(255,240,190,.2)', 1);
      text('いけえええっ！', W / 2, H * .74, 58, '#fff', 'center', Math.min((u - .15) / .2, (1 - u) / .12), 4);
    } else { // 8. 歓声と花火 → 9. 題名
      const u = t - 20.4, ti = t - 25, s = Math.max(1, H / 690), y0 = H / 2 - s * (345 - 95); c.save(); c.translate(W / 2, y0); c.scale(s, s); c.translate(-360, UP); c.drawImage(kosh.bg, 0, -UP, 720, 540 + UP); party(u + .3, DATA[0].c, kosh, c); c.restore(); for (let i = 0; i < 6; i++) { const q = (u * .8 + i * .37) % 1.9; if (q < 1.3) { const x = 90 + i * 211 % 560, y = H * (.1 + i * 7 % 5 * .045), r = 95 * out(q / .9); for (let j = 0; j < 30; j++) { const a = j * PI / 15; c.globalAlpha = cl(1 - (q - .4) / .9); c.fillStyle = j % 2 ? YEL : '#fff6d8'; c.beginPath(); c.arc(x + Math.cos(a) * r * (j % 3 ? 1 : .6), y + Math.sin(a) * r * (j % 3 ? 1 : .6) + q * q * 22, 2.6, 0, 7); c.fill(); } } } c.globalAlpha = 1;
      if (ti < 0) { const kk = k * .74; [[.14, .1, 41, 0], [.86, .55, 5, 0], [.33, .35, 1, 0], [.67, .8, 41, 1], [.5, 0, 8, 1]].forEach(([x, a, n, h], i) => person(W * x, floor + (i > 3 ? 26 : i * 7 - 10), kk * (i > 3 ? 1.18 : 1), cheering((u * .95 + a) % 1), { num: n, helmet: h, flip: x > .5, ground: 1 })); text('ホームラン！', W / 2, H * .17, 74, YEL, 'center', Math.min(u / .25, -ti / .3), 4); }
      else title(ti);
    }
    motes(); vignette(); if (t < .5) fill('#000', 1 - t / .5); if (t > LEN - .6) fill('#000', cl((t - LEN + .6) / .6)); for (const q of [8, 11, 13, 15]) if (t > q && t < q + .16) fill('#fff', .32 * (1 - (t - q) / .16));
  }
  function title(u) {
    const k = Math.min(H * .3, 300), floor = Math.min(H * .9, H / 2 + k * 1.5), y = H * .2; fill('rgba(4,8,26,1)', (M3 ? .12 : .55) * ease(u / .5)); shafts(M3 ? .5 : 1);
    if (u > .1 && !M3) { const a = out((u - .1) / .7); c.save(); c.globalAlpha = a; person(W * .2 - (1 - a) * 120, floor, k * .95, pitching(.22), { num: 41, mitt: 1, ground: 1 }); person(W * .8 + (1 - a) * 120, floor, k * .95, moving(.6, 1), { num: 5, helmet: 1, run: 1, ground: 1, flip: 1 }); person(W * .48, floor + 24, k * 1.12, swinging(.02 + .015 * Math.sin(u * 3)), { num: 8, helmet: 1, bat: 1, ground: 1, flip: 1 }); c.restore(); fog(.8, floor + 14); }
    c.save(); c.translate(W / 2, y); { const z = Math.min(1, H / 620); c.scale(z, z); } const d = out(u / .5); c.save(); c.scale(d, d); c.rotate(PI / 4); c.fillStyle = 'rgba(18,20,26,.82)'; c.strokeStyle = YEL; c.lineWidth = 6; c.fillRect(-88, -88, 176, 176); c.strokeRect(-88, -88, 176, 176); c.restore();
    [...'ベストプロ野球'].forEach((s, i) => { const q = (u - .35 - i * .13) / .28; if (q <= 0) return; const e = out(q), z = 2.4 - 1.4 * e; c.save(); c.translate((i - 3) * 95, 0); c.scale(z, z); c.globalAlpha = e; c.font = `900 96px ${FT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 20; c.strokeStyle = '#111217'; c.strokeText(s, 0, 0); c.lineWidth = 7; c.strokeStyle = YEL; c.strokeText(s, 0, 0); const g = c.createLinearGradient(0, -48, 0, 48); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#fff7dc'); g.addColorStop(1, '#e9cf83'); c.fillStyle = g; c.fillText(s, 0, 0); c.restore(); }); c.restore();
    text('監督は、あなたです。', W / 2, y + 112 * Math.min(1, H / 620), 34 * Math.min(1, H / 560), '#fff', 'center', (u - 1.7) / .5, 6);
  }

  // ---------- 曲：1マス＝0.25秒（1分に120拍）。0は休み、-1はのばす ----------
  const MEL = [57, -1, -1, -1, 60, -1, -1, -1, 62, -1, 64, -1, 67, -1, -1, -1, 69, -1, -1, 67, 69, -1, 72, -1, 71, -1, 67, -1, 74, -1, -1, -1,
    69, 0, 69, 72, 76, -1, 74, 72, 74, 0, 74, 76, 79, -1, 76, 0, 77, 0, 76, 74, 72, -1, 71, 72, 69, 69, 0, 69, 72, 71, 69, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    84, -1, 79, -1, 76, 79, 84, -1, 81, -1, 77, -1, 81, 84, -1, -1, 83, -1, 79, -1, 83, -1, 86, -1, 84, -1, 79, 83, 84, -1, 86, -1,
    88, -1, -1, -1, 86, -1, 84, 0, 84, 0, 84, 84, 88, -1, -1, -1];
  const BASS = [45, 45, 41, 43, 45, 41, 43, 43, 45, 45, 43, 43, 41, 43, 45, 45, 0, 0, 48, 48, 41, 41, 43, 43, 48, 43, 48, 43, 41, 48];
  // 立体版の曲：上の旋律に、和音・はやい分散和音・大だいこを重ねて、球場らしい厚い音にする
  const CH = [[45, 52, 57, 60, 64], [45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [43, 50, 55, 59, 62], [45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [43, 50, 55, 59, 62], [43, 50, 55, 59, 65]];
  function chordOf(b) { return b < 0 ? null : { 45: [57, 60, 64], 41: [53, 57, 60], 43: [55, 59, 62], 48: [55, 60, 64] }[b]; }
  function rich(t0, L, b) { const now = AC.currentTime, rev = AC.createDelay(1), fb = AC.createGain(), w = AC.createGain(); rev.delayTime.value = .19; fb.gain.value = .34; w.gain.value = .3; b.connect(rev); rev.connect(fb).connect(rev); rev.connect(w).connect(master); wet = [rev, w];
    BASS.forEach((m, i) => { const T = t0 + i * 4 * L; if (!m || T < now) return; const q = chordOf(m); if (!q) return; const o = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(i < 8 ? 500 : 1100, T); f.frequency.linearRampToValueAtTime(i < 8 ? 900 : 2300, T + 4 * L); f.connect(o).connect(b); o.gain.value = 1; q.forEach(n => { for (const d of [-.07, .07]) tone(n + d, T, 4 * L * 1.02, 'sawtooth', i < 8 ? .016 : .02, f); }); if (i >= 8 && i < 16 || i >= 18) for (let j = 0; j < 8; j++) tone(q[j % 3] + 12 + (j > 5 ? 12 : 0), T + j * L / 2, L * .42, 'square', .011, b); });
    for (let i = 0; i < 120; i++) { const T = t0 + i * L; if (T < now) continue; const big = i >= 32 && i < 64 || i >= 72; if (i < 32 && i % 8 === 0) { tone(29, T, .5, 'sine', .34, b); noise(T, .2, .05, 200, b); } if (big && i % 16 === 0) noise(T, .9, .1, 5200, b); if (big && i % 8 === 6) for (let j = 0; j < 4; j++) noise(T + j * L / 2, .06, .05 + j * .02, 1700, b); }
    for (const s of [7, 15.4, 24]) for (let j = 0; j < 14; j++) { const T = t0 + s + j * .07; if (T > now) noise(T, .07, .02 + j * .009, 1400, b); } // 小太鼓のもり上がり
    [[72, 76, 79, 84], [72, 77, 81, 86], [72, 76, 79, 88]].forEach((q, i) => q.forEach(n => { const T = t0 + [25, 26, 28][i]; if (T > now) tone(n - 12, T, [.9, .9, 1.6][i], 'sawtooth', .02, b); })); }
  let wet = null; void CH;
  function music() {
    if (!AC || !vol) return; bus = AC.createGain(); bus.connect(master); const b = bus, t0 = AC.currentTime + .08 - t, L = .25; jinEnd = t0 + LEN; if (M3) rich(t0, L, b);
    MEL.forEach((m, i) => { const T = t0 + i * L; if (T < AC.currentTime || m <= 0) return; let n = 1; while (MEL[i + n] === -1) n++; const big = i >= 72 || i >= 32 && i < 64; tone(m, T, L * n * .95, big ? 'square' : 'triangle', big ? .04 : .1, b); if (big) { tone(m - 12, T, L * n * .95, 'sawtooth', .022, b); tone(m - (m % 12 === 0 || m % 12 === 7 ? 5 : 4), T, L * n * .9, 'triangle', .045, b); } });
    BASS.forEach((m, i) => { if (!m) return; for (let j = 0; j < 4; j++) { const T = t0 + (i * 4 + j) * L; if (T < AC.currentTime || i < 8 && j % 2) continue; tone(m - (i < 8 ? 0 : j % 2 ? -12 : 0), T, L * .9, 'triangle', i < 8 ? .09 : .12, b); } });
    for (let i = 32; i < 120; i++) { if (i >= 64 && i < 72 || t0 + i * L < AC.currentTime) continue; const T = t0 + i * L; if (i % 4 === 0) { tone(38, T, .13, 'sine', .3, b); } if (i % 4 === 2) noise(T, .13, .12, 1500, b); noise(T, .03, .025, 7000, b); }
    const hit = (s, f) => { if (t0 + s > AC.currentTime) f(t0 + s); };
    for (const s of [4.25, 4.75, 5.25]) hit(s, T => { noise(T, .12, .28, 500, b); tone(33, T, .35, 'sine', .3, b); }); // 照明がつく音
    for (const s of [16, 16.5, 16.75]) hit(s, T => tone(36, T, .16, 'sine', .4, b)); // 胸の音
    hit(17, T => { noise(T, .1, .5, 1100, b); tone(88, T, .07, 'square', .1, b); tone(31, T, .7, 'sine', .35, b); });
    hit(18.2, T => { const s = AC.createBufferSource(), q = AC.createBiquadFilter(), a = AC.createGain(); s.buffer = noiseBuf; s.loop = true; q.type = 'bandpass'; q.frequency.value = 950; q.Q.value = .7; a.gain.setValueAtTime(.001, T); a.gain.linearRampToValueAtTime(.17, T + 2.2); a.gain.linearRampToValueAtTime(.1, T + 6.5); a.gain.linearRampToValueAtTime(0, T + 10.5); s.connect(q).connect(a).connect(b); s.start(T); s.stop(T + 10.6); });
  }

  // ---------- 出す・とばす ----------
  function size() { const w = innerWidth, h = innerHeight, r = Math.max(.5, Math.min(1.85, h / w)); H = Math.round(W * r); const cw = Math.min(w, h / r), d = Math.min(2, devicePixelRatio || 1), px = Math.min(fine, Math.round(cw * d)); cv.width = px; cv.height = Math.round(px * r); cv.style.width = cw + 'px'; cv.style.height = cw * r + 'px'; cv.style.position = 'relative'; if (M3 && ST3.el.parentNode === box) { ST3.el.style.width = cv.style.width; ST3.el.style.height = cv.style.height; } }
  function tune() { // おそいときは絵を少し粗くする。それでも速くならなければ、元の細かさに戻してもうさわらない
    wait = 60; if (was && slow > was * .88) { fine = 1440; wait = 1e9; size(); return; }
    if (slow > .024 && cv.width > 640) { was = slow; fine = Math.max(640, Math.round(cv.width * .75)); size(); } else was = 0;
  }
  function loop(now) { if (!box) return; raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (playing) { slow = lerp(slow, dt, .06); if (--wait < 0) tune(); t += dt; if (t >= LEN) return end(); scene(); } else if (M3 && ST3.el.parentNode === box) { t = 28.4 + .9 * Math.sin(now / 1400); scene(); t = 0; } }
  function still() { t = 28.6; if (b3ok) scene(); else { c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); fill('#05070f'); text('ベストプロ野球', W / 2, H * .3, 74, '#fff', 'center', 1, 4); text('球場をつくっています…', W / 2, H * .3 + 90, 26, '#ffd970', 'center'); } t = 0; } // はじめの画面
  function take() { if (box && M3) { box.prepend(ST3.el); const s = ST3.el.style; s.position = 'absolute'; } if (box) { size(); if (!playing) still(); } }
  addEventListener('b3', take);
  function start() { wake(); if (!b3ok) { const b = box.querySelector('.main'); b.textContent = 'もう少しお待ちください…'; b.disabled = true; addEventListener('b3', () => box && !playing && start(), { once: true }); return; } box.querySelector('.opb').remove(); box.querySelector('.ops').hidden = false; box.querySelector('.ops').focus(); t = slow = was = 0; wait = 60; fine = 1440; size(); last = performance.now(); playing = true; const go = () => { if (box && playing && !bus) music(); }; if (AC && AC.state !== 'running') AC.resume().then(go, () => {}); else go(); }
  function end() { cancelAnimationFrame(raf); if (wet) { const q = wet; wet = null; setTimeout(() => q.forEach(n => n.disconnect()), 900); } if (bus) { const b = bus; b.gain.setTargetAtTime(0, AC.currentTime, .06); setTimeout(() => b.disconnect(), 700); bus = null; } jinEnd = 0; playing = false; removeEventListener('resize', onsize); document.removeEventListener('keydown', key); document.body.style.overflow = ''; if (box) box.remove(); box = null; blur = kosh = null; if (M3) { M3.off(); B3.id = ''; ST3.el.style.cssText = 'display:block'; if (!pend && !$('dlg').open) show(); } }
  const onsize = () => { size(); if (!playing) still(); }, key = e => { if (e.key === 'Escape') end(); };
  function open(now) { // now=true なら、押したらすぐ始める
    if (box) return; autoStop(); box = document.createElement('div'); box.id = 'op'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'オープニング');
    box.innerHTML = '<canvas aria-hidden="true"></canvas><button class="ops" hidden>とばす ▶▶</button><div class="opb"><button class="main">▶ オープニングを見る（30秒）</button><button class="opq">すぐに始める</button></div>'; document.body.append(box); document.body.style.overflow = 'hidden';
    cv = box.querySelector('canvas'); c = cv.getContext('2d'); prepare(); take(); size(); addEventListener('resize', onsize); document.addEventListener('keydown', key); box.querySelector('.ops').onclick = end; box.querySelector('.opq').onclick = () => { wake(); end(); }; box.querySelector('.main').onclick = start; last = performance.now(); raf = requestAnimationFrame(loop); if (now) start(); else { still(); box.querySelector('.main').focus(); }
  }
  return { open, end, _at: q => { t = q; scene(); }, _state: () => ({ t, playing, open: !!box }) };
})();
if (OPENING_ON) Opening.open();
