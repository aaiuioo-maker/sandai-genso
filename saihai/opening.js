'use strict';
// 「ベストプロ野球」のオープニング（約58秒）。絵も曲もこのゲームのために作ったもの
// 出さないようにするときは、ここを false にする
const OPENING_ON = true;

const Opening = (() => {
  const W = 720, PI = Math.PI, HOME = KIT[0][1];
  // 番組表：[場面の名前, 小節の数]。曲は1分に144拍で、1小節は 5/3 秒。立体の絵は eiga3d.js が同じ名前で作る
  const BAR = 5 / 3, BAN = [['tatsu', 3], ['teki', 2], ['me', 2], ['dai1', 2], ['sho0', 2], ['sho1', 2], ['sho2', 2], ['sho3', 2], ['hikari', 2], ['narabu', 2], ['bat', 1], ['ashi', 1], ['tobu', 1], ['suberu', 1], ['nage', 1], ['utsu', 1.5], ['sora', 1.5], ['hanabi', 1], ['minna', 2], ['dai2', 3]];
  const AT = {}; let LEN = 0; for (const [k, n] of BAN) { AT[k] = [LEN, n * BAR]; LEN += n * BAR; }
  const now3 = q => { for (const [k] of BAN) { const [a, d] = AT[k]; if (q < a + d) return [k, q - a, d]; } return ['dai2', q - AT.dai2[0], AT.dai2[1]]; }; // いまの場面・始まってからの秒・長さ
  const DARK2 = { shirt: '#23242d', pant: '#2a2b36', trim: '#b3202c', under: '#101014', sock: '#101014' }; let KT = HOME; // KT：いま描く人のユニフォーム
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
      seg(mid, an, .058, .043, KT.sock); seg(heel, toe, .045, .034, '#1c1c20'); c.strokeStyle = '#e9e6da'; c.lineWidth = .012; c.beginPath(); c.moveTo(heel[0], heel[1] - .04); c.lineTo(toe[0], toe[1] - .032); c.stroke();
      seg(kn, mid, .079, .066, KT.pant, stripe); seg(h, kn, .112, .08, KT.pant, stripe); };
    const arm = (s, x, y, dir) => { const [el, hd] = bend(s, [x, y], .3, .3, dir), sl = at(s, el, .72); seg(el, hd, .05, .035, KT.under); seg(s, el, .056, .05, KT.under); seg(at(s, el, .68), sl, .077, .077, KT.trim); seg(s, at(s, el, .64), .082, .079, KT.shirt, stripe); return hd; };
    const bat = () => { const cx = Math.cos(bp) * Math.cos(be), sy = Math.sin(be), near = 1 + .45 * Math.max(0, Math.sin(bp)), g = [hrx * .5 + hlx * .5, hry * .5 + hly * .5], q = r => [g[0] + cx * r, g[1] + sy * r]; seg(q(-.1), q(.3), .014 * near, .014 * near, '#3a2c20'); seg(q(.28), q(.55), .015 * near, .029 * near, '#c89254'); seg(q(.52), q(.8), .03 * near, .034 * near, '#d9aa6c'); };
    const glv = p => { for (const d of [0, 1]) { c.fillStyle = d ? '#f3f0e6' : '#26262c'; c.beginPath(); c.arc(p[0], p[1], d ? .042 : .05, 0, 7); c.fill(); } };
    const batBack = o.bat && hrx < px;
    leg(HL, lx, ly); if (w <= .1) { const h = arm(SL, hlx, hly, 1 * (o.run ? -1 : -1)); if (o.bat) glv(h); if (o.mitt) mitt(h); }
    if (batBack) bat(); leg(HR, rx, ry);
    // 胴
    const sw = Math.max(.15, Math.abs(w) + .035), line = [tp(1.07, -.05), tp(1.03, -sw * .8), tp(.9, -sw), tp(.6, -sw * .93), tp(.25, -.145), tp(-.1, -.155), tp(-.1, .155), tp(.25, .145), tp(.6, sw * .93), tp(.9, sw), tp(1.03, sw * .8), tp(1.07, .05)];
    let nx = uy, ny = -ux; if (nx * LX + ny * LY < 0) { nx = -nx; ny = -ny; }
    smooth(line); c.fillStyle = skinGrad(...tp(.5, 0), nx, ny, sw * 1.02, KT.shirt); c.fill(); c.save(); c.clip();
    if (stripe) { c.strokeStyle = 'rgba(20,20,28,.5)'; c.lineWidth = .008; for (let q = -5; q <= 5; q++) { const a = tp(-.1, q * .031), b = tp(.5, q * sw / 5.2), d = tp(1.08, q * sw / 5.6); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(b[0], b[1], d[0], d[1]); c.stroke(); } }
    c.strokeStyle = 'rgba(40,36,50,.28)'; c.lineWidth = .018; for (const [a, b, d] of [[[.75, -sw * .9], [.5, -.02], [.42, .1]], [[.55, -.13], [.3, .0], [.2, .12]], [[.2, -.14], [.12, 0], [.16, .13]]]) { const A = tp(...a), B = tp(...b), D = tp(...d); c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(B[0], B[1], D[0], D[1]); c.stroke(); } // 服のしわ
    if (o.num != null) { const back = w < 0, nw = back ? Sm(-w, .02, .15) : Sm(w, .04, .16), m = back ? tp(.56, 0) : tp(.42, .07); if (nw > .02) { c.save(); c.translate(m[0], m[1]); c.rotate(-lean); c.scale(.01 * nw * (o.flip || o.mir ? -1 : 1), -.01); c.font = `900 ${back ? 25 : 12}px Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = back ? 4 : 2.4; c.strokeStyle = YEL; c.strokeText(o.num, 0, 0); c.fillStyle = '#17171a'; c.fillText(o.num, 0, 0); c.restore(); } }
    if (w > .08) { const a = tp(1.02, .01), b = tp(.02, .01); c.strokeStyle = KT.trim; c.lineWidth = .012; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.restore(); { const a = tp(-.02, -.148), b = tp(-.02, .148); c.strokeStyle = '#141418'; c.lineWidth = .045; c.lineCap = 'butt'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.lineCap = 'round'; }
    // 首と頭：横顔。目は帽子のかげ
    const hl = lean * .55, hc = [C[0] + Math.sin(hl) * .27 + .012, C[1] + Math.cos(hl) * .27]; seg(tp(1.02, 0), [hc[0] - .012, hc[1] - .07], .06, .052, SKIN); { const a = tp(1.07, -.07), b = tp(1.05, .075); c.strokeStyle = KT.trim; c.lineWidth = .02; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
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
  function aerial(up, dark, zoom = 1) { // 甲子園の全体。up=上を見る量
    const s = Math.max(1, H / 690) * zoom, y0 = H / 2 - s * (345 - up); c.save(); c.translate(W / 2, y0); c.scale(s, s); c.translate(-360, UP); c.drawImage(kosh.bg, 0, -UP, 720, 540 + UP); if (dark) { c.fillStyle = `rgba(8,14,40,${dark})`; c.fillRect(-300, -UP, 1320, 540 + UP); } return () => c.restore();
  }

  // ---------- 立体の場面（絵は eiga3d.js の Movie。ここでは文字と光を重ねる） ----------
  const line = i => { const p = P[i]; return p.bat ? `打率 ${f3(p.h / p.ab)}　${p.c.hr}本塁打` : `防御率 ${f2(p.er * 27 / p.outs)}　${p.c.so}奪三振`; };
  const ROLE = ['主砲', '好打者', '韋駄天', 'エース'];
  const inOut = (u, d, a = .25, b = .25) => Math.min(u / a, (d - u) / b);
  function role(i, u, d, sub) { // 選手紹介の下の帯：役わりと成績（名前は電光ばんに出る）
    const a = out(u / .35), z = cl((d - u) / .15), y = H - Math.max(92, H * .13); c.save(); c.globalAlpha = z * a; const g = c.createLinearGradient(0, 0, W * .85, 0); g.addColorStop(0, 'rgba(4,8,20,.9)'); g.addColorStop(1, 'rgba(4,8,20,0)'); c.fillStyle = g; c.fillRect(0, y - 44, W, 88); c.fillStyle = DATA[my].c; c.beginPath(); c.moveTo(0, y - 44); c.lineTo(150 * a, y - 44); c.lineTo(150 * a + 32, y); c.lineTo(150 * a, y + 44); c.lineTo(0, y + 44); c.fill(); c.restore();
    text(ROLE[i], 84 - (1 - a) * 200, y, 38, '#fff', 'center', z * a, 2); text(sub, 206 - (1 - a) * 320, y, 29, '#ffd970', 'left', z * a, 2);
  }
  function plate(dt, col) { // 場面の切りかわり：ホームベースの形が横切る
    if (Math.abs(dt) > .2) return; const f = W * (1.35 + dt * 6.75), n = [[0, '#fff'], [26, col], [150, shade(col, -.35)]]; c.save(); for (const [o, k] of n) { c.fillStyle = k; c.beginPath(); c.moveTo(f - o, H / 2); c.lineTo(f - o - W * .35, H + 4); c.lineTo(f - W * 1.95 + o * .6, H + 4); c.lineTo(f - W * 1.95 + o * .6, -4); c.lineTo(f - o - W * .35, -4); c.fill(); } c.restore();
  }
  function rays(x, y, q, col) { // 当たったときの光のすじ
    if (q >= 1) return; glow(x, y, 80 + 520 * q, 'rgba(255,244,200,1)', cl(1 - q)); c.save(); c.translate(x, y); c.fillStyle = col; c.globalAlpha = cl(1 - q); for (let i = 0; i < 26; i++) { const a = i * PI / 13 + (i * 7 % 5) * .04, r = 60 + 420 * out(q), l = 90 + i * 37 % 160, w = .008 + i % 3 * .005; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a - w) * (r + l), Math.sin(a - w) * (r + l)); c.lineTo(Math.cos(a + w) * (r + l), Math.sin(a + w) * (r + l)); c.fill(); } c.restore();
  }
  function words(k, u, d) { // 場面ごとの言葉。立体でも、平らな絵でも同じ
    const top = Math.max(84, H * .17), low = H * .8;
    if (k === 'tatsu') text('さあ、野球の時間だ。', W / 2, top, 42, '#fff', 'center', Math.min((u - 1.7) / .5, (d - .2 - u) / .3), 6);
    else if (k === 'teki') text('立ちはだかる、強敵。', W / 2, low, 44, '#ffd9d4', 'center', Math.min((u - .9) / .3, (d - u) / .2), 6);
    else if (k === 'hikari') text('12球団の、頂点へ。', W / 2, top, 48, '#fff', 'center', Math.min((u - .7) / .4, (d - u) / .25), 6);
    else if (k === 'narabu') text('さあ、勝負だ。', W / 2, low, 50, '#fff', 'center', Math.min((u - 1.1) / .3, (d - u) / .2), 8);
    else if (k === 'sora') text('いけえええっ！', W / 2, H * .78, 64, '#fff', 'center', Math.min((u - .15) / .2, (d - u) / .15), 4);
    else if (k === 'hanabi') { const e = out(u / .3); c.save(); c.translate(W / 2, H * .74); c.scale(2 - e, 2 - e); text('ホームラン！', 0, 0, 96, '#ffd23f', 'center', Math.min(u / .15, (d - u) / .2), 4); c.restore(); }
    else if (k === 'minna') text('優勝だ！', W / 2, H * .84, 84, '#ffd23f', 'center', inOut(u, d), 8);
  }
  function flashes(k, u, d) { // 白い光。強い点めつにならないよう、短く弱く
    if (k === 'me' && u > d * .75) fill('#fff', .6 * cl(1 - (u - d * .75) / .3)); if (k === 'dai1') fill('#fff', .7 * cl(1 - u / .4)); if (k === 'utsu' && u > BAR) fill('#fff', .7 * cl(1 - (u - BAR) / .3));
    if (['bat', 'ashi', 'tobu', 'suberu', 'nage', 'hanabi', 'minna', 'dai2'].includes(k)) fill('#fff', .4 * cl(1 - u / .18)); if (k === 'teki') fill('#000', cl(1 - u / .25)); if (k === 'me') fill('#000', cl(1 - u / .4)); if (k === 'utsu') fill('#000', .8 * cl(1 - u / .3));
  }
  let my = 0;
  function scene3() {
    my = S0(); const C = M3.cast(my), cw = parseInt(cv.style.width), ch = parseInt(cv.style.height), [k, u, d] = now3(Math.min(t, LEN - .01)); ST3.size(cw, ch, Math.min(2, devicePixelRatio || 1) * Math.min(1, fine / 1440)); M3.frame(t, my, k, u, d);
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H);
    if (k === 'utsu' && u > BAR) rays(W * .5, H * .52, (u - BAR) / .6, 'rgba(255,240,180,.9)');
    if (k.startsWith('sho')) { const i = +k[3], id = [C.star, C.h2, C.run, C.ace][i]; role(i, u, d, i === 2 ? `打率 ${f3(P[id].h / P[id].ab)}　${P[id].sb}盗塁` : line(id)); }
    if (k === 'tatsu') { const n = PARK[my].n; text(n, W / 2, Math.max(84, H * .17) + 52, 28, '#ffd970', 'center', Math.min((u - 3.2) / .4, (d - .2 - u) / .3), 10); }
    finish(k, u, d);
  }
  function finish(k, u, d) { // 言葉・題名・光・はじめとおわりの暗さ
    vignette(); words(k, u, d); if (k === 'dai1') { c.save(); c.globalAlpha = cl((d - u) / .2); title(u + .15, true); c.restore(); } if (k === 'dai2') title(u); flashes(k, u, d);
    for (const q of ['sho0', 'sho1', 'sho2', 'sho3', 'hikari']) plate(t - AT[q][0], DATA[M3 ? my : 0].c);
    if (t < .8) fill('#000', 1 - t / .8); if (t > LEN - .7) fill('#000', cl((t - LEN + .7) / .7));
  }
  const S0 = () => { try { return S ? S.my : 0; } catch (e) { return 0; } };

  // ---------- 立体が使えない機械のための、平らな絵の場面 ----------
  const pitchT = track([[0, [0]], [1.1, [.42]], [1.9, [.62]], [2.6, [.8]], [3.4, [1.05]]]), swingT = track([[0, [0]], [.75, [.2]], [1.4, [.46]], [BAR, [.6]], [2.05, [.7]], [2.5, [.8]]]);
  function red(a) { fill('rgba(60,0,8,1)', .45); glow(W / 2, H * .45, W * .7, 'rgba(255,50,30,.8)', a); }
  function foe2(X, Y, k, v, o = {}) { KT = DARK2; person(X, Y, k, v, { plain: 1, ...o }); KT = HOME; }
  function sparks2(col) { for (let i = 0; i < 40; i++) { const y = H - (i * 61 + t * (60 + i % 7 * 20)) % (H + 30), x = (i * 97 + Math.sin(t + i) * 30) % W; c.fillStyle = col; c.globalAlpha = .3 + .5 * (y / H); c.beginPath(); c.arc(x, y, 1.5 + i % 3, 0, 7); c.fill(); } c.globalAlpha = 1; }
  function burst(u) { for (let i = 0; i < 6; i++) { const q = (u * .8 + i * .37) % 1.9; if (q > 1.3) continue; const x = 90 + i * 211 % 560, y = H * (.1 + i * 7 % 5 * .06), r = 105 * out(q / .9); for (let j = 0; j < 30; j++) { const a = j * PI / 15; c.globalAlpha = cl(1 - (q - .4) / .9); c.fillStyle = j % 2 ? YEL : '#fff6d8'; c.beginPath(); c.arc(x + Math.cos(a) * r * (j % 3 ? 1 : .6), y + Math.sin(a) * r * (j % 3 ? 1 : .6) + q * q * 22, 2.6, 0, 7); c.fill(); } } c.globalAlpha = 1; }
  const zoom = (x, y, z, f) => { c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-x, -y); f(); c.restore(); };
  function board2(name, u) { // 電光ばん
    c.fillStyle = '#07080d'; c.fillRect(0, 0, W, H); const n = 26, z = W / n / 2; c.fillStyle = 'rgba(240,194,52,.16)'; for (let y = 0; y * z * 2 < H; y++) for (let x = 0; x < n; x++) { if ((x + y - Math.floor(u * 12)) % 9 + 9 > 12) continue; c.beginPath(); c.arc((x * 2 + 1) * z, (y * 2 + 1) * z, z * .7, 0, 7); c.fill(); }
    c.save(); c.beginPath(); c.rect(0, 0, W * cl(u * 2), H); c.clip(); text(name, W / 2, H * .2, Math.min(130, 640 / name.length), '#fff2c0', 'center', 1, 0); c.restore();
  }
  const face2 = (u, op) => { // 目のアップ。帽子のかげと、とじた目・ひらいた目
    const w = 210, y = H * .52; fill('#0a0c16'); if (op > 0) glow(W / 2, y, W * .8, 'rgba(255,220,140,.7)', op); const g = c.createLinearGradient(0, y - 220, 0, y + 260); g.addColorStop(0, shade(SKIN, -.6)); g.addColorStop(.45, shade(SKIN, op > 0 ? 0 : -.3)); g.addColorStop(1, shade(SKIN, -.45)); c.fillStyle = g; smooth([[W / 2 - w, y - 190], [W / 2 + w, y - 190], [W / 2 + w * 1.06, y + 10], [W / 2 + w * .72, y + 210], [W / 2, y + 285], [W / 2 - w * .72, y + 210], [W / 2 - w * 1.06, y + 10]]); c.fill();
    for (const s of [-1, 1]) { const x = W / 2 + s * 92; c.strokeStyle = '#17110f'; c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.moveTo(x - s * 44, y - 44 + 8 * op); c.lineTo(x + s * 48, y - 60); c.stroke(); if (op > .05) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, 42, 21 * op, 0, 0, 7); c.fill(); c.save(); c.clip(); c.fillStyle = '#2a1810'; c.beginPath(); c.arc(x, y - 2, 18, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 6, y - 8, 5, 0, 7); c.fill(); c.restore(); } c.lineWidth = 7; c.beginPath(); c.moveTo(x - 44, y); c.quadraticCurveTo(x, y + 14 - 42 * op, x + 44, y); c.stroke(); }
    c.strokeStyle = shade(SKIN, -.55); c.lineWidth = 6; c.beginPath(); c.moveTo(W / 2 + 6, y + 30); c.quadraticCurveTo(W / 2 + 28, y + 88, W / 2 - 8, y + 90); c.stroke(); c.beginPath(); c.moveTo(W / 2 - 48, y + 152); c.quadraticCurveTo(W / 2, y + 146, W / 2 + 48, y + 152); c.stroke();
    c.fillStyle = '#141418'; c.beginPath(); c.moveTo(W / 2 - w - 14, y - 92); c.quadraticCurveTo(W / 2 - w, y - 340, W / 2, y - 345); c.quadraticCurveTo(W / 2 + w, y - 340, W / 2 + w + 14, y - 92); c.quadraticCurveTo(W / 2, y - 150, W / 2 - w - 14, y - 92); c.fill(); c.fillStyle = '#08080a'; c.beginPath(); c.moveTo(W / 2 - w - 14, y - 92); c.quadraticCurveTo(W / 2, y - 160, W / 2 + w + 14, y - 92); c.quadraticCurveTo(W / 2, y - 100, W / 2 - w - 14, y - 92); c.fill(); void u;
  };
  function scene() {
    if (M3) return scene3();
    const k = Math.min(H * .365, 300), floor = Math.min(H * .85, H / 2 + k * 1.15), [n, u, d] = now3(t), q = cl(u / d), X = W * .5;
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.globalAlpha = 1; fill('#05060c');
    const star = (v, o) => { c.save(); c.translate(W, 0); c.scale(-1, 1); person(W - X + (o.dx || 0), floor, k * (o.z || 1), v, { num: 8, helmet: 1, bat: 1, ground: 1, mir: 1, ...o }); c.restore(); }; // 主砲は左打ち
    if (n === 'tatsu') { const on = u < BAR ? 0 : u < BAR * 1.5 ? 1 : u < BAR * 2 ? 2 : 3, y = Math.max(74, H * .13), z = Math.min(1, H / 900 + .35); aerial(lerp(70, 10, ease(q)), .82 - .16 * on, 1.2)(); lampRow(98, y, z, on > 0 ? 1 : 0); lampRow(W - 98, y, z, on > 1 ? 1 : 0); if (on > 2) shafts(1); star(swinging(.02 + .02 * Math.sin(u * 2)), { z: 1 + .15 * q }); fog(.6, floor); }
    else if (n === 'teki') { stage(.2, floor, -u * 12); red(.8 + .2 * Math.sin(t * 9)); foe2(X, floor, k * (1 + .2 * q), pitching(.02 + .1 * q), { mitt: 1, ground: 1 }); sparks2('#ff6a3a'); }
    else if (n === 'me') { const op = d * .75; zoom(W / 2, H / 2, 1 + .05 * u + .1 * ease((u - op) / .25), () => face2(u, ease((u - op) / .1))); }
    else if (n === 'dai1') { aerial(60 + 30 * q, .3, 1.15 - .1 * q)(); burst(u + 1); shafts(1); }
    else if (n.startsWith('sho')) { const i = +n[3], a = [['佐藤輝明', 8], ['森下翔太', 1], ['近本光司', 5], ['村上頌樹', 41]][i], id = i === 3 ? 50 + Math.max(0, DATA[0].p.findIndex(x => x[0] === a[0])) : who(a[0], 0); board2(P[id].name, u); c.fillStyle = '#2b1f1a'; c.fillRect(0, floor - 6, W, H); const g = .78 + .06 * out(u / .5);
      if (i === 0) star(swinging(u < .9 ? .03 + .02 * Math.sin(u * 5) : lerp(.05, 1, ease((u - .9) / .85))), { z: g }); else if (i === 1) person(X, floor, k * g, swinging(.03 + .03 * Math.sin(u * 4)), { num: 1, helmet: 1, bat: 1, ground: 1 }); else if (i === 2) { const e = -u * 12.5; for (const [z, l] of [[.1, .12], [.05, .22]]) person(X - z * k * 2.6, floor, k * g, moving(e + z * 9, 1), { num: 5, helmet: 1, run: 1, alpha: l }); person(X, floor, k * g, moving(e, 1), { num: 5, helmet: 1, run: 1, ground: 1 }); dust(X - k * .3, floor, u * 2 % 1, 12); } else { const p = pitchT(u)[0]; person(X - k * .5, floor, k * g, pitching(p), { num: 41, mitt: 1, ball: p < .715, ground: 1 }); }
      role(i, u, d, i === 2 ? `打率 ${f3(P[id].h / P[id].ab)}　${P[id].sb}盗塁` : line(id)); }
    else if (n === 'hikari') { aerial(40, .7 - .5 * ease((u - d * .7) / .4), 1.05)(); for (let g = 0; g < 12; g++) for (let j = 0; j < 16; j++) { const s = (u - g * .09 - j * .02) / 1.7; if (s <= 0 || s > 1.15) continue; const w = 1 - Math.min(1, s) ** 1.7, a = g * PI / 6 + w * 2.6; glow(W / 2 + Math.cos(a) * w * W * .8, H * .55 + Math.sin(a) * w * H * .6, 26 * (1 - j / 20), DATA[g].c, .8 * (1 - j / 16)); } }
    else if (n === 'narabu') { stage(.2, floor, 0); red(.8); for (let i = 0; i < 5; i++) foe2(W * (.14 + i * .18), floor - k * .35, k * .72, pitching(.01), { flip: i > 2, mitt: i % 2 }); [[.2, 41], [.5, 8], [.8, 1]].forEach(([x, m], i) => { const v = moving(-u * 3 + i, 0); v[3] = -.2; person(W * x, floor + k * .55, k * 1.05, v, { num: m, helmet: i > 0 }); }); sparks2('#ff6a3a'); }
    else if (n === 'bat') { stage(1, floor, -u * 14); const v = swinging(.03); v[12] += Math.sin(u * 6) * .06; c.save(); c.translate(W * .5, H * .5); c.scale(2.3 + .3 * q, 2.3 + .3 * q); c.translate(-(X + k * .25), -(floor - k * 1.75)); star(v, {}); c.restore(); }
    else if (n === 'ashi') { const p = lerp(.3, .6, ease(q / .85)); c.save(); c.translate(W * .5, H * .72); c.scale(1.9, 1.9); c.translate(-(X + k * .3), -floor + 6); stage(1, floor, -u * 26); person(X - k * .5, floor, k, pitching(p), { num: 41, mitt: 1, ball: 1, ground: 1 }); dust(X + k * .7, floor, (u - .9) / .7); c.restore(); }
    else if (n === 'tobu') { stage(1, floor, -u * 420); const e = ease(u / 1.1), v = moving(0, 1).slice(); v[0] = 0; v[1] = lerp(.75, .3, ease((u - .7) / .5)); v[2] = 1.35; v[4] = -.75; v[5] = v[1] + .1; v[6] = -.8; v[7] = v[1] - .05; v[8] = .9; v[9] = v[1] - .1; v[10] = 1.15; v[11] = v[1] + .12; const x = lerp(W * .2, W * .5, e); person(x, floor, k * 1.05, u < .3 ? moving(-u * 12, 1) : v, { num: 9, mitt: 1, ground: 1 }); if (e < 1) baseball(lerp(W + 40, x + k * 1.25, e), lerp(H * .25, floor - k * v[11], e), 13); dust(x + k * .5, floor, (u - 1.05) / .6, 22); }
    else if (n === 'suberu') { stage(1, floor, -u * 500 * (1 - q)); const v = moving(0, 1).slice(), e = ease((u - .2) / .4); [.0, .24, -.95, .16, .55, .12, 1.0, .16, -.5, .35, .35, .95].forEach((z, i) => v[i] = lerp(v[i], z, e)); const x = lerp(W * .1, W * .55, 1 - (1 - q) ** 2); person(x, floor, k * 1.1, v, { num: 5, helmet: 1, ground: 1 }); dust(x + k * .4, floor, (u - .4) / 1.2, 30); dust(x - k * .3, floor, (u - .3) / 1.1, 20); c.fillStyle = '#f4f1e6'; c.beginPath(); c.ellipse(W * .82, floor + 12, 60, 9, 0, 0, 7); c.fill(); }
    else if (n === 'nage') { stage(.2, floor, -u * 26); red(.9); const p = lerp(.3, .95, ease(q)); foe2(X - k * .5, floor, k * 1.1, pitching(p), { mitt: 1, ball: p < .715, ground: 1 }); sparks2('#ff6a3a'); }
    else if (n === 'utsu') { const p = swingT(u)[0], hx = X - k * .5, hy = floor - k * .98, z = 1 + .3 * ease(u / BAR), w = u - BAR, sh = w > 0 && w < .3 ? Math.sin(u * 120) * 7 * (.3 - w) / .3 : 0; c.save(); c.translate(hx + sh, hy); c.scale(z, z); c.translate(-hx, -hy); stage(1, floor, 0); if (w < 0) fill('#000', .4); star(swinging(p), {}); for (let i = 0; i < 8; i++) { c.globalAlpha = 1 - i * .12; if (w < 0) baseball(hx - 8 + w * 560 - i * 12, hy + w * 40 - i, 12.5); else baseball(hx - w * 900 + i * 14, hy - w * 620 + i * 10, 12.5); } c.globalAlpha = 1; c.restore(); if (w > 0) rays(hx, hy, w / .6, 'rgba(255,240,180,.9)'); }
    else if (n === 'sora') { const done = aerial(lerp(-20, 95, ease(q)), .55, 1.08); for (let i = 24; i >= 0; i--) { const s = Math.max(0, q - i * .012), x = lerp(350, 250, s), y = lerp(430, 10, out(s)) - Math.sin(s * PI) * 60; c.globalAlpha = i ? .32 * (1 - i / 25) : 1; if (i) { c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(x, y, lerp(13, 4, s) * (1 - i / 34), 0, 7); c.fill(); } else baseball(x, y, lerp(15, 5, s)); } c.globalAlpha = 1; done(); }
    else if (n === 'hanabi') { aerial(120, .4, 1.1)(); burst(u + 1); burst(u + 1.9); }
    else { const s = Math.max(1, H / 690), y0 = H / 2 - s * (345 - 95); c.save(); c.translate(W / 2, y0); c.scale(s, s); c.translate(-360, UP); c.drawImage(kosh.bg, 0, -UP, 720, 540 + UP); party(u + 3, DATA[0].c, kosh, c); c.restore(); burst(u + 2);
      if (n === 'minna') { const B = BAR / 2, r = u / B % 1, up = 3 * r * (1 - r), kk = k * .62, v = [0, .92, 0, .2, -.14, 0, .14, 0, .28, lerp(1.95, 1.7, up), .36, lerp(1.95, 1.7, up), 0, 0]; [[.14, 41, 0], [.3, 5, 0], [.7, 1, 1], [.86, 2, 1]].forEach(([x, m, f]) => person(W * x, floor - 8, kk, v, { num: m, flip: f, ground: 1 })); c.save(); c.translate(W / 2 + kk * .9, floor - kk * (2.05 + up)); c.rotate(-PI / 2); person(0, 0, kk * 1.05, [0, .92, 0, .2, -.3, .1, .3, .02, -.4, 1.75, .5, 1.6, 0, 0], {}); c.restore(); [[.38, 3, 0], [.62, 8, 1]].forEach(([x, m, f]) => person(W * x, floor + 22, kk * 1.1, v, { num: m, flip: f, ground: 1 })); } }
    motes(); finish(n, u, d);
  }
  function title(u, short) { // short=true：1回目の題名（人なし・短い）
    const k = Math.min(H * .3, 300), floor = Math.min(H * .9, H / 2 + k * 1.5); let y = H * .2; y = short ? H * .42 : Math.max(y, 136 * Math.min(1, H / 620) + Math.min(34, H * .05)); fill('rgba(4,8,26,1)', (M3 ? .12 : .55) * ease(u / .5)); shafts(M3 ? .5 : 1);
    if (u > .1 && !M3 && !short) { const a = out((u - .1) / .7); c.save(); c.globalAlpha = a; person(W * .2 - (1 - a) * 120, floor, k * .95, pitching(.22), { num: 41, mitt: 1, ground: 1 }); person(W * .8 + (1 - a) * 120, floor, k * .95, moving(.6, 1), { num: 5, helmet: 1, run: 1, ground: 1, flip: 1 }); person(W * .48, floor + 24, k * 1.12, swinging(.02 + .015 * Math.sin(u * 3)), { num: 8, helmet: 1, bat: 1, ground: 1, flip: 1 }); c.restore(); fog(.8, floor + 14); }
    c.save(); c.translate(W / 2, y); { const z = Math.min(1, H / 620); c.scale(z, z); } const d = out(u / .5); c.save(); c.scale(d, d); c.rotate(PI / 4); c.fillStyle = 'rgba(18,20,26,.82)'; c.strokeStyle = YEL; c.lineWidth = 6; c.fillRect(-88, -88, 176, 176); c.strokeRect(-88, -88, 176, 176); c.restore();
    [...'ベストプロ野球'].forEach((s, i) => { const q = (u - .3 - i * (short ? .08 : .104)) / .28; if (q <= 0) return; const e = out(q), z = 2.4 - 1.4 * e; c.save(); c.translate((i - 3) * 95, 0); c.scale(z, z); c.globalAlpha = e; c.font = `900 96px ${FT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 20; c.strokeStyle = '#111217'; c.strokeText(s, 0, 0); c.lineWidth = 7; c.strokeStyle = YEL; c.strokeText(s, 0, 0); const g = c.createLinearGradient(0, -48, 0, 48); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#fff7dc'); g.addColorStop(1, '#e9cf83'); c.fillStyle = g; c.fillText(s, 0, 0); c.restore(); }); c.restore();
    if (!short) text('監督は、あなたです。', W / 2, y + 112 * Math.min(1, H / 620), 34 * Math.min(1, H / 560), '#fff', 'center', (u - 1.7) / .5, 6);
  }

  // ---------- 曲：1マス＝8分音符（1分に144拍）。1行＝1小節。0は休み、-1はのばす ----------
  const L8 = BAR / 8, R1 = [0, 0, 0, 0, 0, 0, 0, 0];
  const MEL = [
    [69, -1, -1, -1, 72, -1, 71, -1], [72, -1, -1, -1, 69, -1, -1, -1], [74, -1, -1, 72, 71, -1, 67, -1], // 暗い球場
    [62, 0, 62, 65, 0, 62, 68, -1], [64, 0, 64, 68, 0, 64, 71, -1], // 強敵
    [69, -1, 72, -1, 77, -1, -1, -1], [74, -1, -1, -1, 0, 0, 0, 0], // 目
    [79, -1, -1, 76, 79, -1, 84, -1], [83, -1, 81, 79, -1, -1, 74, -1], // 題名
    [76, 0, 76, 79, -1, 76, 72, 74], [74, -1, 71, 67, -1, -1, 71, 74], [72, 0, 72, 76, -1, 81, 79, 76], [77, -1, 76, 74, 72, -1, 69, -1], // 選手紹介
    [76, 0, 76, 79, -1, 84, 83, 79], [83, -1, 81, 79, -1, -1, 74, 79], [81, -1, 84, 81, 77, -1, 81, 84], [83, -1, -1, 86, -1, -1, 83, -1],
    [88, -1, 84, -1, 81, -1, 76, -1], [84, -1, 81, -1, 77, -1, 72, -1], // 12の光
    [62, 0, 62, 62, 65, -1, 69, -1], [68, 0, 68, 68, 71, -1, 76, -1], // ならぶ
    [69, 69, 0, 72, 0, 69, 76, -1], [77, 0, 76, 72, 0, 69, 72, -1], [74, 74, 0, 79, 0, 74, 83, -1], [81, 0, 79, 76, 0, 72, 81, -1], [80, -1, 76, -1, 80, 83, 88, -1], // 速い切りかえ
    R1, [84, -1, -1, -1, -1, -1, -1, -1], [83, -1, -1, -1, 86, -1, -1, -1], [88, -1, -1, 86, 84, -1, 79, -1], // 打つ・飛ぶ・花火
    [81, -1, 84, 81, 86, -1, 84, 81], [83, -1, 86, 83, 88, -1, 86, 83], // 胴上げ
    [84, -1, 79, -1, 84, -1, 88, -1], [86, -1, 84, 81, 83, -1, 86, -1], [84, -1, -1, -1, -1, -1, -1, -1]]; // 題名
  const Am = [45, [57, 60, 64]], F = [41, [57, 60, 65]], G = [43, [55, 59, 62]], C1 = [48, [55, 60, 64]], Dm = [38, [57, 62, 65]], E7 = [40, [56, 59, 64]];
  const CHO = [Am, F, G, Dm, E7, F, G, C1, G, C1, G, Am, F, C1, G, F, G, Am, F, Dm, E7, Am, F, G, Am, E7, null, F, G, C1, F, G, C1, G, C1];
  // もり上がり：0 しずか、1 重い、2 ふつう、3 いっぱい
  const POW = [0, 0, 0, 1, 1, 0, 0, 3, 3, 2, 2, 2, 2, 3, 3, 3, 3, 0, 0, 1, 1, 3, 3, 3, 3, 3, -1, 3, 3, 3, 3, 3, 3, 3, 3];
  let wet = null, t0 = 0, nextBar = 0;
  function sweep(T, len, a, f0, f1, v0, v1) { // ざわめき・風の音
    const s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; s.loop = true; q.type = 'bandpass'; q.Q.value = .8; q.frequency.setValueAtTime(f0, T); q.frequency.linearRampToValueAtTime(f1, T + len); g.gain.setValueAtTime(.001, T); g.gain.linearRampToValueAtTime(v0, T + len * a); g.gain.linearRampToValueAtTime(v1, T + len * .97); g.gain.linearRampToValueAtTime(0, T + len); s.connect(q).connect(g).connect(bus); s.start(T); s.stop(T + len + .05);
  }
  function drop(T, m0, m1, len, v) { // 高さが下がる太い音（大だいこ・かみなり）
    const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(hz(m0), T); o.frequency.exponentialRampToValueAtTime(hz(m1), T + len * .6); g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(.001, T + len); o.connect(g).connect(bus); o.start(T); o.stop(T + len + .02);
  }
  const SFX = { // 場面の音。秒は、はじめからの時間
    tatsu: T => { for (const k of [1, 1.5, 2]) { drop(T + k * BAR, 45, 26, .6, .4); noise(T + k * BAR, .14, .2, 500, bus); } sweep(T + 2 * BAR, BAR, .3, 600, 1000, .07, .02); },
    teki: T => { for (const s of [.02, 1.26, 2.5]) { drop(T + s, 40, 20, 1.1, .45); noise(T + s, .7, .16, 180, bus); } sweep(T, 2 * BAR, .5, 250, 420, .1, .06); },
    me: T => { for (const k of [0, .28, 1.25, 1.53]) drop(T + k, 40, 30, .22, .42); sweep(T + 1.5, 1, .95, 500, 4000, .1, .1); [88, 95, 100].forEach((m, i) => tone(m, T + 2.5 + i * .05, .5, 'triangle', .07, bus)); },
    dai1: T => { drop(T, 48, 26, .9, .5); noise(T, 1.4, .16, 4200, bus); sweep(T, 2 * BAR, .2, 700, 1100, .13, .06); },
    hikari: T => { for (let g = 0; g < 12; g++) tone([72, 76, 79, 81, 84, 88][g % 6] + (g > 5 ? 12 : 0), T + g * .12, .5, 'triangle', .045, bus); sweep(T, 2 * BAR, .9, 400, 3200, .07, .09); },
    narabu: T => { for (const k of [0, 2, 4, 6]) { drop(T + k * BAR / 4, 43, 28, .3, .4); noise(T + k * BAR / 4, .08, .08, 900, bus); } },
    bat: T => sweep(T, .5, .3, 800, 2600, .12, .02), ashi: T => { sweep(T + .1, .8, .9, 300, 1200, .12, .1); drop(T + .9, 45, 24, .4, .5); noise(T + .9, .3, .16, 700, bus); },
    tobu: T => { sweep(T + .4, .7, .8, 600, 1800, .12, .05); noise(T + 1.12, .07, .4, 900, bus); drop(T + 1.12, 60, 40, .1, .3); noise(T + 1.25, .35, .12, 500, bus); }, suberu: T => noise(T + .35, 1.2, .3, 1300, bus), nage: T => { drop(T, 40, 22, .9, .4); sweep(T + .35, .8, .85, 500, 2600, .15, .02); },
    utsu: T => { for (const k of [0, .28, .8, 1.08]) drop(T + k, 40, 30, .22, .5); sweep(T + 1.25, .42, .9, 900, 2600, .1, .1); const h = T + BAR; noise(h, .1, .5, 1100, bus); tone(88, h, .07, 'square', .1, bus); drop(h, 50, 24, .9, .5); },
    sora: T => sweep(T, 2.4, .9, 600, 1200, .16, .14), hanabi: T => { for (const s of [0, .42, .84, 1.26]) { drop(T + s, 45, 22, .7, .36); noise(T + s + .05, .8, .1, 1600, bus); } sweep(T, BAR * 3, .1, 1100, 900, .16, .12); },
    minna: T => { for (let i = 0; i < 4; i++) tone(79 + i, T + i * BAR / 2, .16, 'square', .02, bus); }, dai2: T => { drop(T, 48, 24, 1, .5); noise(T, 1.6, .16, 4200, bus); sweep(T, 4.4, .1, 900, 800, .11, .02); }
  };
  const PLAN = {}; { let n = 0; for (const [k, m] of BAN) { const b = Math.floor(n); (PLAN[b] = PLAN[b] || []).push(k); n += m; } }
  function playBar(i) { // 1小節ぶんを予約する
    const T = t0 + i * BAR, m = MEL[i], ch = CHO[i], w = POW[i], b = bus, N = AC.currentTime; for (const k of PLAN[i] || []) if (T + BAR > N && SFX[k]) SFX[k](t0 + AT[k][0]); if (!ch || T + .01 < N) return; const [lo, q] = ch, last = i === MEL.length - 1;
    m.forEach((x, j) => { if (x <= 0) return; let n = 1; while (m[j + n] === -1) n++; const s = T + j * L8, l = L8 * n * .94; if (w < 1) { tone(x, s, l * 1.05, 'triangle', .1, b); tone(x + 12, s, l * .5, 'sine', .025, b); return; } if (w === 1) { tone(x - 12, s, l, 'sawtooth', .045, b); tone(x - 24, s, l, 'square', .03, b); return; }
      const h = q.map(z => z + 12 * Math.floor((x - 1 - z) / 12)).sort((a, c) => c - a)[0]; tone(x, s, l, 'square', .036, b); tone(x + .06, s, l, 'sawtooth', .02, b); tone(x - 12, s, l, 'sawtooth', .02, b); tone(h, s, l, 'triangle', .045, b); });
    q.forEach(z => { for (const e of w > 1 ? [-.07, .07] : [0]) tone(z + e, T, BAR * (last ? 1.1 : 1), 'sawtooth', w === 0 ? .012 : .015, wet[2]); });
    for (let j = 0; j < 8; j++) { const s = T + j * L8; if (w === 0) { if (j % 4 === 0) tone(lo, s, L8 * 3.6, 'triangle', .1, b); tone(q[j % 3] + 12, s, L8 * 1.4, 'triangle', .035, b); continue; } if (last && j) break; tone(lo - (lo > 43 ? 12 : 0) + (w > 1 && j % 4 === 3 ? 12 : 0), s, L8 * (last ? 7 : .85), w === 1 ? 'sawtooth' : 'triangle', w === 1 ? .05 : .14, b); if (w > 2) for (const e of [0, .5]) tone(q[(j * 2 + e * 2) % 3] + 24, s + e * L8, L8 * .42, 'square', .009, b);
      if (j % 4 === 0 || w > 2 && j === 5) drop(s, 50, 29, .18, .42); if (j % 4 === 2) { noise(s, .13, .13, 1500, b); tone(57, s, .06, 'triangle', .07, b); } if (w > 1) noise(s, .03, j % 2 ? .035 : .02, 7500, b); }
    if (w > 2 && i % 4 === 1 || last) noise(T, 1.1, .1, 5200, b); if ([4, 8, 12, 16, 20, 25, 31, 33].includes(i)) for (let j = 0; j < 8; j++) noise(T + BAR / 2 + j * L8 / 2, .06, .04 + j * .014, 1500, b); // 小太鼓のもり上がり
  }
  function music() {
    if (!AC || !vol) return; bus = AC.createGain(); const lim = AC.createDynamicsCompressor(), vo = AC.createGain(); lim.threshold.value = -10; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .14; vo.gain.value = .58; bus.connect(lim).connect(vo).connect(master); /* 大きすぎる音をおさえて、割れないようにする */ t0 = AC.currentTime + .08 - t; jinEnd = t0 + LEN; nextBar = Math.floor(t / BAR);
    const rev = AC.createDelay(1), fb = AC.createGain(), g = AC.createGain(), lp = AC.createBiquadFilter(); rev.delayTime.value = L8 * 1.5; fb.gain.value = .32; g.gain.value = .26; lp.type = 'lowpass'; lp.frequency.value = 2000; lp.connect(bus); bus.connect(rev); rev.connect(fb).connect(rev); rev.connect(g).connect(lim); wet = [rev, g, lp, lim, vo];
  }

  // ---------- 出す・とばす ----------
  function size() { const w = innerWidth, h = innerHeight, r = Math.max(.5, Math.min(1.85, h / w)); H = Math.round(W * r); const cw = Math.min(w, h / r), d = Math.min(2, devicePixelRatio || 1), px = Math.min(fine, Math.round(cw * d)); cv.width = px; cv.height = Math.round(px * r); cv.style.width = cw + 'px'; cv.style.height = cw * r + 'px'; cv.style.position = 'relative'; if (M3 && ST3.el.parentNode === box) { ST3.el.style.width = cv.style.width; ST3.el.style.height = cv.style.height; } }
  function tune() { // おそいときは絵を少し粗くする。それでも速くならなければ、元の細かさに戻してもうさわらない
    wait = 60; if (was && slow > was * .88) { fine = 1440; wait = 1e9; size(); return; }
    if (slow > .024 && cv.width > 640) { was = slow; fine = Math.max(640, Math.round(cv.width * .75)); size(); } else was = 0;
  }
  function loop(now) { if (!box) return; raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (playing) { slow = lerp(slow, dt, .06); if (--wait < 0) tune(); t += dt; if (bus && AC.state === 'running') { const q = AC.currentTime - t0; if (Math.abs(q - t) > .12) t = Math.max(t - dt, q); else t += (q - t) * .1; while (nextBar < MEL.length && t0 + nextBar * BAR < AC.currentTime + 1) playBar(nextBar++); } if (t >= LEN) return end(); scene(); } else if (M3 && ST3.el.parentNode === box) { t = LEN - 2 + .9 * Math.sin(now / 1400); scene(); t = 0; } }
  function still() { t = LEN - 1.6; if (b3ok) scene(); else { c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); fill('#05070f'); text('ベストプロ野球', W / 2, H * .3, 74, '#fff', 'center', 1, 4); text('球場をつくっています…', W / 2, H * .3 + 90, 26, '#ffd970', 'center'); } t = 0; } // はじめの画面
  function take() { if (box && M3) { box.prepend(ST3.el); const s = ST3.el.style; s.position = 'absolute'; } if (box) { size(); if (!playing) still(); } }
  addEventListener('b3', take);
  function start() { wake(); if (!b3ok) { const b = box.querySelector('.main'); b.textContent = 'もう少しお待ちください…'; b.disabled = true; addEventListener('b3', () => box && !playing && start(), { once: true }); return; } box.querySelector('.opb').remove(); box.querySelector('.ops').hidden = false; box.querySelector('.ops').focus(); t = slow = was = 0; wait = 60; fine = 1440; size(); last = performance.now(); playing = true; const go = () => { if (box && playing && !bus) music(); }; if (AC && AC.state !== 'running') AC.resume().then(go, () => {}); else go(); }
  function end() { cancelAnimationFrame(raf); if (wet) { const q = wet; wet = null; setTimeout(() => q.forEach(n => n.disconnect()), 900); } if (bus) { const b = bus; b.gain.setTargetAtTime(0, AC.currentTime, .06); setTimeout(() => b.disconnect(), 700); bus = null; } jinEnd = 0; playing = false; removeEventListener('resize', onsize); document.removeEventListener('keydown', key); document.body.style.overflow = ''; if (box) box.remove(); box = null; blur = kosh = null; if (M3) { M3.off(); B3.id = ''; ST3.el.style.cssText = 'display:block'; if (!pend && !$('dlg').open) show(); } }
  const onsize = () => { size(); if (!playing) still(); }, key = e => { if (e.key === 'Escape') end(); };
  function open(now) { // now=true なら、押したらすぐ始める
    if (box) return; autoStop(); box = document.createElement('div'); box.id = 'op'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'オープニング');
    box.innerHTML = '<canvas aria-hidden="true"></canvas><button class="ops" hidden>とばす ▶▶</button><div class="opb"><button class="main">▶ オープニングを見る（58秒）</button><button class="opq">すぐに始める</button></div>'; document.body.append(box); document.body.style.overflow = 'hidden';
    cv = box.querySelector('canvas'); c = cv.getContext('2d'); prepare(); take(); size(); addEventListener('resize', onsize); document.addEventListener('keydown', key); box.querySelector('.ops').onclick = end; box.querySelector('.opq').onclick = () => { wake(); end(); }; box.querySelector('.main').onclick = start; last = performance.now(); raf = requestAnimationFrame(loop); if (now) start(); else { still(); box.querySelector('.main').focus(); }
  }
  return { open, end, _at: q => { t = q; scene(); }, _state: () => ({ t, playing, open: !!box }) };
})();
if (OPENING_ON) Opening.open();
