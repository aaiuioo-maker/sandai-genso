// 3D講話の本棚：人のすがた（髪・服・しぐさ）
import { THREE, K, V, PI, sin, cos, lerp, clamp, rnd, TIME } from './dougu.js';
const SK = '#f1c7a0', BK = '#2a221f', GR = '#a9a5a0', WH = '#e9e6e0', BR = '#5a3a26';
// h 背 / hr 髪の色 / st 髪型 / top 上着 / bot ズボン・スカート / robe すその長い着物 / 他は飾り
export const HITO = {
  kaicho: { hr: GR, st: 'side', top: '#2d3b52', bot: '#262e3d', tie: '#a8442f', gl: 1 },
  otoko: { hr: BK, st: 'short', top: '#4a78a8', bot: '#39424e' }, otoko2: { hr: BR, st: 'short', top: '#c8743a', bot: '#4b4238' }, otoko3: { hr: BK, st: 'side', top: '#5a8a5a', bot: '#5a5148', gl: 1 },
  onna: { hr: BR, st: 'bob', top: '#d98a94', skirt: '#8a4a5a' }, onna2: { hr: BK, st: 'long', top: '#e8c25a', skirt: '#4f6f8a' }, onna3: { hr: '#4a3020', st: 'bun', top: '#7fb0a0', skirt: '#54606e' },
  obaa: { hr: WH, st: 'bun', top: '#9a7ab0', skirt: '#5f5468', h: .9 }, ojii: { hr: WH, st: 'bald', top: '#8a7a58', bot: '#565048', h: .93, br: 'white' },
  ko: { hr: BK, st: 'short', top: '#e2603c', bot: '#3f5f94', h: .66, kid: 1 }, ko2: { hr: BR, st: 'twin', top: '#f0b8c4', skirt: '#d0607a', h: .64, kid: 1 }, aka: { hr: BR, st: 'aka', top: '#f7e6b0', bot: '#f7e6b0', h: .42, kid: 1 },
  kaisha: { hr: BK, st: 'side', top: '#4b5260', bot: '#3c424e', tie: '#3a6aa8' }, seijika: { hr: '#3d3630', st: 'side', top: '#3a3a44', bot: '#30303a', tie: '#7a2a2a' }, amerika: { hr: '#c89a50', st: 'side', top: '#2a3f6a', bot: '#2a3f6a', tie: '#c03030' },
  isha: { hr: BK, st: 'side', top: '#f6f7f8', robe2: '#f6f7f8', bot: '#5a7a8a', gl: 1, st2: 1 }, kango: { hr: BR, st: 'bun', top: '#f8f3f4', skirt: '#f8f3f4', cap: '#f8f3f4' },
  hakase: { hr: WH, st: 'wild', top: '#f3f3ee', robe2: '#f3f3ee', bot: '#5a5a5a', gl: 1, br: 'mous' }, daiku: { hr: BK, st: 'short', top: '#7a9a4a', bot: '#5a6470', helm: '#f2c230' }, noufu: { hr: BK, st: 'short', top: '#d8d0b8', bot: '#4a5a80', kasa: 1 },
  sou: { hr: SK, st: 'none', robe: '#3a3430', kesa: '#c8862a' }, ama: { hr: SK, st: 'none', robe: '#5a4a70', kesa: '#e8dcc0' }, shinshu: { hr: BK, st: 'short', robe: '#f4f1e8', hakama: '#7ab0c8', eboshi: 1 },
  taishi: { hr: BK, st: 'mizura', robe: '#c23a2c', in: '#f3e6c0', sash: '#2c5a4a', kan: '#1f1b22', shaku: 1 }, suiko: { hr: BK, st: 'long', robe: '#8a3a8a', in: '#f3d6a0', sash: '#e8b83a', crown: 1 }, gouzoku: { hr: BK, st: 'mizura', robe: '#6a5a3a', in: '#c8b890', sash: '#6a2a1a', br: 'full', sword: 1 },
  samurai: { hr: BK, st: 'mage', robe: '#3a5070', hakama: '#3a3a40', sword: 1 }, saigo: { hr: BK, st: 'crew', robe: '#5a4030', sash: '#e8e0d0', h: 1.08, fat: 1.2 }, hei: { hr: BK, st: 'short', top: '#6b7048', bot: '#5a5f3e', helm: '#5a6040', gun: 1 }, meijin: { hr: BK, st: 'crew', robe: '#4a4a52', haori: '#26262c' },
  meishu: { hr: WH, st: 'side', robe: '#8d8f96', haori: '#33313a', in: '#f6f2e6', br: 'mous', glow: '#ffe2a0' },
  kannon: { hr: '#2b2536', st: 'kanzeon', robe: '#f8f4ea', in: '#f4d98a', sash: '#e8c25a', crown: 1, halo: 1, veil: '#fffaf0', gold: 1 }, shaka: { hr: '#26304a', st: 'raho', robe: '#d9822a', halo: 1, bare: 1 }, izunome: { hr: '#1f1a22', st: 'kanzeon', robe: '#fbf3e2', in: '#e86a4a', sash: '#d8a83a', crown: 1, halo: 1, veil: '#fbe6f0' },
  kunitoko: { hr: WH, st: 'long', robe: '#f3efe6', in: '#7a5a9a', sash: '#c8a03a', br: 'long', halo: 1, h: 1.12, staff: 1 }, enma: { hr: BK, st: 'wild', sk: '#c8543a', robe: '#4a2a5a', in: '#d8a83a', sash: '#d8a83a', br: 'full', kan: '#1f1b22', h: 1.15, shaku: 1 }, susano: { hr: BK, st: 'wild', robe: '#4a5a6a', in: '#c8c0b0', br: 'full', sword: 1, h: 1.08 }, kami: { hr: BK, st: 'mizura', robe: '#f2ecdc', in: '#5a8ab0', sash: '#c23a2c', sword: 1 }, kami2: { hr: BK, st: 'long', robe: '#e8c8d0', in: '#8a4a7a', sash: '#d8a83a' },
  tenshi: { hr: '#e8c070', st: 'long', robe: '#fdf8ee', halo: 1, wing: 1 }, tenko: { hr: '#d8a050', st: 'bob', robe: '#fdf8ee', halo: 1, wing: 1, h: .66, kid: 1 }, oni: { hr: BK, st: 'wild', sk: '#d8503a', top: '#d8503a', bot: '#e8b83a', horn: 1, h: 1.1 }, momo: { hr: BK, st: 'mage', robe: '#e8684a', haori: '#f4f0e4', hachi: 1, h: .8, sword: 1 },
  santa: { hr: WH, st: 'none', top: '#c8302a', bot: '#c8302a', br: 'long', scap: 1, fat: 1.35 }, adam: { hr: BR, st: 'short', robe: '#7a9a50', bare: 1 }, eve: { hr: '#8a5a30', st: 'long', robe: '#8aa858', bare: 1 }, noah: { hr: WH, st: 'long', robe: '#9a7a50', br: 'long', sash: '#5a4030' }, kirisuto: { hr: BR, st: 'long', robe: '#f4efe4', in: '#a83a3a', br: 'full', halo: 1 }, donki: { hr: GR, st: 'short', top: '#a8acb4', bot: '#8a8e98', br: 'goatee', helm: '#b8bcc4', lance: 1, metal: 1 },
  ongaku: { hr: '#d8d2c8', st: 'bach', top: '#6a3a34', bot: '#3a3036', jabot: 1 }, kashu: { hr: BR, st: 'long', top: '#7a5aa8', bot: '#4a4a70' }, geijutsu: { hr: BR, st: 'wild', top: '#5a6a8a', robe2: '#c8b898', bot: '#5a5048', beret: '#a83a3a' }, shocho: { hr: GR, st: 'side', top: '#6a6a70', bot: '#4a4a50', tie: '#4a7a5a', gl: 1 }, zeimu: { hr: BK, st: 'side', top: '#5a5a60', bot: '#4a4a50', tie: '#2a2a30', gl: 1 }, moshu: { hr: '#4a4440', st: 'side', top: '#232326', bot: '#232326', tie: '#141416' }, moshu2: { hr: '#4a3a34', st: 'bun', robe: '#202024', sash: '#2c2c32' }, oji: { hr: '#e8b83a', st: 'bob', sk: '#e8b83a', top: '#e8b83a', bot: '#d8a020', crown: 1, metal: 1 },
  haha: { hr: BR, st: 'bun', top: '#f0a878', skirt: '#a85a4a' }, chichi: { hr: BK, st: 'short', top: '#5a7a68', bot: '#4a4a4a' },
};
function headK(k, o, m) {
  const sk = o.sk || SK, H = .31, hs = o.metal ? 'm' : 'c';
  k.sph(H, sk, 0, H, 0, { sy: 1.03, sx: .98, m, seg: 26 }); k.sph(.05, sk, -.3, .29, 0, { m, sx: .6 }); k.sph(.05, sk, .3, .29, 0, { m, sx: .6 });
  k.sph(.035, sk, 0, .27, .305, { m }); // 鼻
  if (!o.metal) { k.sph(.055, '#f0a08c', -.17, .2, .235, { sz: .35, m }); k.sph(.055, '#f0a08c', .17, .2, .235, { sz: .35, m }); }
  const c = o.hr, st = o.st, cap = (r = .335, cut = .5, y = .33, z = -.03, rx = -.32) => k.half(r, c, 0, y, z, { rx, cut, m: hs });
  if (st === 'short') { cap(); k.sph(.13, c, -.12, .57, .13, { sy: .5, m: hs }); k.sph(.14, c, .06, .59, .13, { sy: .5, m: hs }); }
  else if (st === 'crew') cap(.33, .44);
  else if (st === 'side') { cap(); k.sph(.2, c, -.08, .55, .1, { sy: .42, sx: 1.2, rz: .25, m: hs }); k.sph(.07, c, -.3, .36, .02, { sy: 1.6, m: hs }); k.sph(.07, c, .3, .36, .02, { sy: 1.6, m: hs }); }
  else if (st === 'bald') { k.tor(.27, .085, c, 0, .3, -.03, { rx: PI / 2 - .2, arc: PI * 2, sy: 1.05 }); k.sph(.31, sk, 0, .36, .02, { m }); }
  else if (st === 'bob') { cap(.35, .52); k.sph(.33, c, 0, .24, -.17, { sx: 1.08, sy: .95, sz: .75 }); for (const s of [-1, 1]) k.cap(.085, .2, c, s * .285, -.02, -.02, { sz: 1.4 }); k.sph(.17, c, -.1, .54, .15, { sy: .5, rz: .3 }); k.sph(.13, c, .14, .53, .15, { sy: .5, rz: -.4 }); }
  else if (st === 'bun') { cap(.345, .5); k.sph(.14, c, 0, .6, -.2); k.sph(.17, c, -.08, .55, .13, { sy: .42, rz: .3 }); k.sph(.13, c, .13, .54, .13, { sy: .42, rz: -.4 }); }
  else if (st === 'long' || st === 'kanzeon') { cap(.35, .52); k.sph(.33, c, 0, .22, -.18, { sx: 1.05, sz: .72 }); for (const s of [-1, 1]) k.cap(.08, .34, c, s * .285, -.2, -.03, { sz: 1.4 }); k.cap(.2, .3, c, 0, -.36, -.17, { sx: 1.35, sz: .55 }); if (st === 'long') { k.sph(.16, c, -.11, .55, .14, { sy: .45, rz: .35 }); k.sph(.16, c, .11, .55, .14, { sy: .45, rz: -.35 }); } }
  else if (st === 'twin') { cap(.345); k.sph(.12, c, -.36, .42, -.05); k.sph(.12, c, .36, .42, -.05); k.sph(.16, c, 0, .56, .13, { sy: .42, sx: 1.4 }); }
  else if (st === 'aka') { k.sph(.08, c, 0, .62, .06, { sy: .7 }); }
  else if (st === 'mizura') { cap(.34); k.cap(.075, .14, c, -.33, .08, 0); k.cap(.075, .14, c, .33, .08, 0); k.sph(.09, c, 0, .66, -.03); }
  else if (st === 'mage') { cap(.34, .5, .32, -.06, -.5); k.cap(.05, .16, c, 0, .6, -.1, { rx: 1.3 }); }
  else if (st === 'top') { cap(.345); k.cone(.17, .34, c, 0, .55, -.05); k.cap(.13, .2, c, -.27, -.1, -.08, { sz: .6 }); k.cap(.13, .2, c, .27, -.1, -.08, { sz: .6 }); }
  else if (st === 'raho') { for (let i = 0; i < 70; i++) { const y = 1 - i / 70 * 1.15, r = Math.sqrt(1 - y * y), a = i * 2.4; const z = sin(a) * r, x = cos(a) * r; if (z > .55 && y < .45) continue; k.sph(.055, c, x * .315, .33 + y * .315, z * .315 - .02, { seg: 8 }); } k.sph(.13, c, 0, .66, -.03); }
  else if (st === 'wild') { cap(.34); for (let i = 0; i < 16; i++) { const a = PI * .95 + i / 15 * PI * 1.1, u = i % 3 * .13; k.cone(.1, .24, c, cos(a) * .27, .42 + u, sin(a) * .22 - .02, { rx: sin(a) * .9 - .1, rz: -cos(a) * 1.1 }); } k.sph(.15, c, 0, .57, .12, { sy: .5, sx: 1.4 }); }
  else if (st === 'bach') { cap(.36, .55); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.sph(.11, c, s * (.31 + i % 2 * .03), .38 - i * .13, -.03, { seg: 12 }); for (let i = 0; i < 6; i++) k.sph(.12, c, -.25 + i * .1, .1 - i % 2 * .08, -.26, { seg: 12 }); }
  const b = o.br, bc = b === 'full' || b === 'goatee' ? (o.hr === GR ? GR : o.hr) : WH;
  if (b) { k.cap(.032, .1, bc, -.02, .185, .29, { rz: 1.35 }); k.cap(.032, .1, bc, .02, .185, .29, { rz: -1.35 }); if (b === 'white') k.sph(.05, bc, 0, .05, .25); if (b === 'full') k.sph(.2, bc, 0, .07, .13, { sy: .7, sx: 1.25 }); if (b === 'long') { k.sph(.21, bc, 0, .06, .13, { sx: 1.2, sy: .8 }); k.cone(.17, .42, bc, 0, .05, .2, { rx: PI - .15 }); } if (b === 'goatee') k.cone(.06, .2, bc, 0, .06, .26, { rx: PI }); }
  // まゆ
  if (!o.metal && o.st !== 'aka') { const bw = o.st === 'none' ? '#4a3a30' : [WH, GR].includes(c) ? '#9a948c' : BK; const ang = o === HITO.enma || o === HITO.oni || o === HITO.susano ? .45 : -.06; k.cap(.014, .07, bw, -.075, .405, .287, { rz: PI / 2 - ang }); k.cap(.014, .07, bw, .165, .405, .287, { rz: PI / 2 + ang }); }
  if (o.gl) { k.tor(.075, .012, '#3a3430', -.115, .315, .305, { m: 'm' }); k.tor(.075, .012, '#3a3430', .115, .315, .305, { m: 'm' }); k.cyl(.01, .01, .09, '#3a3430', .045, .32, .315, { rz: PI / 2, m: 'm' }); }
  if (o.helm) { k.half(.38, o.helm, 0, .36, 0, { m: 'g' }); k.cyl(.43, .43, .03, o.helm, 0, .36, .03, { m: 'g' }); }
  if (o.cap) { k.box(.34, .13, .2, o.cap, 0, .6, 0); k.box(.12, .03, .01, '#d8504a', 0, .65, .105); k.box(.03, .1, .01, '#d8504a', 0, .615, .105); }
  if (o.kasa) k.cone(.55, .28, '#d8b870', 0, .5, 0, { m: 'w' });
  if (o.kan) { k.box(.36, .1, .34, o.kan, 0, .56, 0, { m: 'g' }); k.box(.2, .26, .16, o.kan, 0, .62, -.07, { m: 'g' }); k.box(.12, .1, .02, '#e8b83a', 0, .6, .18, { m: 'm' }); }
  if (o.eboshi) k.cone(.2, .42, '#1f1b22', 0, .55, -.03, { m: 'g' });
  if (o.crown) { k.cyl(.27, .25, .09, '#f0c040', 0, .53, 0, { m: 'm' }); for (let i = 0; i < 7; i++) { const a = (i - 3) * .42; k.cone(.045, .2 - Math.abs(i - 3) * .025, '#f0c040', sin(a) * .26, .6, cos(a) * .26, { m: 'm' }); } k.sph(.045, '#e0484a', 0, .6, .28, { m: 'g' }); }
  if (o.scap) { k.cyl(.35, .35, .1, '#f8f5f0', 0, .46, 0); k.lathe([[.33, 0], [.26, .16], [.12, .34], [0, .42]], '#c8302a', 0, .54, 0); k.sph(.08, '#f8f5f0', .1, .95, -.05); }
  if (o.beret) { k.sph(.33, o.beret, -.04, .56, -.03, { sy: .32, rz: .15 }); k.sph(.03, o.beret, -.05, .68, -.03); }
  if (o.horn) { k.cone(.06, .22, '#f3e6b0', -.13, .56, .08, { rz: .2 }); k.cone(.06, .22, '#f3e6b0', .13, .56, .08, { rz: -.2 }); }
  if (o.hachi) { k.tor(.33, .028, '#f8f4ea', 0, .45, 0, { rx: PI / 2 }); k.sph(.06, '#f08aa0', 0, .46, .33, { sz: .4 }); }
  if (o.veil) k.half(.41, o.veil, 0, .3, -.06, { rx: -.55, cut: .58, m: 'h' });
}
function bodyK(k, o) { // 腰が原点
  const sk = o.sk || SK, f = o.fat || 1, cm = o.metal ? 'm' : 'c';
  if (o.robe) {
    k.lathe([[0, -.6], [.36 * f, -.6], [.37 * f, -.56], [.29 * f, -.1], [.25 * f, .12], [.27 * f, .35], [.2 * f, .52], [.09, .58], [0, .58]], o.robe, 0, 0, 0, { sz: .82, m: 'h' });
    if (o.hakama) k.lathe([[0, -.6], [.42, -.6], [.38, -.3], [.27, .1], [0, .1]], o.hakama, 0, 0, 0, { sz: .8, m: 'h' });
    if (o.in) { k.box(.07, .34, .03, o.in, -.055, .24, .19, { rz: -.35 }); k.box(.07, .34, .03, o.in, .055, .24, .19, { rz: .35 }); }
    else if (!o.bare) { k.box(.05, .34, .03, '#f6f2e8', -.05, .24, .19, { rz: -.35 }); k.box(.05, .34, .03, '#f6f2e8', .05, .24, .19, { rz: .35 }); }
    if (o.bare) { k.sph(.2, sk, .06, .38, .06, { m: 's' }); k.tube([[-.25, .5, .02], [-.05, .3, .22], [.24, .02, .18]], .07, o.robe, { m: 'h' }); }
    if (o.sash) { k.cyl(.268 * f, .272 * f, .13, o.sash, 0, .03, 0, { sz: .84 }); if (o.crown) k.box(.09, .5, .02, o.sash, 0, -.45, .275); }
    if (o.haori) { k.lathe([[.4, -.32], [.33, 0], [.31, .33], [.22, .53], [.1, .58]], o.haori, 0, 0, -.015, { sz: .84, m: 'h' }); k.box(.13, .8, .05, o.in || '#f6f2e8', 0, -.24, .245, { rx: -.05 }); k.box(.17, .84, .03, o.robe, 0, -.32, .245, { rx: -.09 }); k.sph(.035, '#f6f2e8', 0, .1, .3); }
    if (o.kesa) { k.tube([[-.24, .5, .05], [-.05, .25, .24], [.25, -.1, .2], [.1, -.2, -.25], [-.22, .3, -.18]], .05, o.kesa, { close: true, m: 'h' }); }
  } else {
    k.lathe([[0, -.1], [.22 * f, -.08], [.24 * f, .1], [.25 * f, .34], [.2 * f, .5], [.09, .57], [0, .57]], o.top, 0, 0, 0, { sz: .8, m: cm });
    if (o.skirt) k.lathe([[.34, -.34], [.32, -.33], [.24, .02], [0, .04]], o.skirt, 0, 0, 0, { sz: .85, m: 'h' });
    else k.sph(.215 * f, o.bot, 0, -.06, 0, { sy: .6, sz: .82, m: cm });
    if (o.tie) { k.box(.13, .22, .02, '#f7f5f0', 0, .3, .185, { rx: -.12 }); k.box(.05, .26, .02, o.tie, 0, .24, .2, { rx: -.08 }); k.box(.07, .28, .025, o.top, -.09, .22, .185, { rz: -.25, rx: -.05 }); k.box(.07, .28, .025, o.top, .09, .22, .185, { rz: .25, rx: -.05 }); }
    if (o.robe2) k.lathe([[.31, -.42], [.27, 0], [.27, .34], [.21, .5], [.1, .57]], o.robe2, 0, 0, -.02, { sz: .86, m: 'h' });
    if (o.jabot) { k.sph(.08, '#faf6ee', 0, .45, .2); k.sph(.07, '#faf6ee', 0, .34, .22); for (let i = 0; i < 3; i++) k.sph(.022, '#e8b83a', .1, .3 - i * .12, .2, { m: 'm' }); }
    if (o.scap) { k.cyl(.33, .33, .09, '#2a2422', 0, .02, 0, { sz: .84 }); k.box(.12, .1, .04, '#e8b83a', 0, .015, .28, { m: 'm' }); k.cyl(.35, .35, .08, '#f8f5f0', 0, -.12, 0, { sz: .84 }); }
    if (o.horn) { for (let i = 0; i < 5; i++) k.box(.05, .1, .02, BK, -.16 + i * .08, -.12, .19 - Math.abs(i - 2) * .02, { rz: .5 }); }
    if (o.st2) k.tube([[-.1, .52, .1], [-.12, .3, .23], [0, .16, .26], [.12, .3, .23], [.1, .52, .1]], .014, '#3a4a5a', { m: 'g' });
  }
  k.cyl(.075, .085, .1, sk, 0, .53, 0, { m: o.metal ? 'm' : 's' });
  if (o.sword) k.in(-.27, .02, .02, { rx: 1.2, rz: .15 }, q => { q.box(.05, .75, .035, '#2a2024', 0, -.55, 0, { m: 'g' }); q.box(.045, .22, .035, '#d8c890', 0, .22, 0); q.cyl(.06, .06, .02, '#e8b83a', 0, .2, 0, { m: 'm' }); });
  if (o.wing) for (const s of [-1, 1]) k.in(s * .08, .32, -.2, { ry: s * .5 }, q => { for (let i = 0; i < 6; i++) q.sph(.2 - i * .012, '#ffffff', s * (.14 + i * .1), .2 - i * .1 + (i < 2 ? .05 : 0), -.02 * i, { sx: .55, sy: 1.5 - i * .1, sz: .22, rz: -s * (.5 + i * .22) }); });
  if (o.crown && o.gold) { k.tor(.17, .018, '#f0c040', 0, .42, .07, { rx: 1.1, m: 'm' }); for (let i = 0; i < 5; i++) k.sph(.025, '#f0c040', (i - 2) * .06, .3 - Math.abs(i - 2) * -.03, .23, { m: 'm' }); }
}
const V0 = {};
export function hito(name, pose = 'tatsu', o2 = {}) {
  const o = { ...(HITO[name] || HITO.otoko), ...o2 }, G = new THREE.Group(), J = {};
  const mk = fn => { const k = new K(); fn(k); return k.out(); };
  const root = J.root = new THREE.Group(); G.add(root); const hip = J.hip = new THREE.Group(); hip.position.y = .62; root.add(hip);
  hip.add(mk(k => bodyK(k, o)));
  const head = J.head = new THREE.Group(); head.position.y = .6; hip.add(head); const hs = o.kid ? 1.3 : 1.05; head.scale.setScalar(hs);
  head.add(mk(k => headK(k, o, o.metal ? 'm' : 's')));
  const eyes = J.eyes = mk(k => { const half = ['kannon', 'shaka', 'izunome'].includes(name); for (const x of [-.115, .115]) if (half) k.cap(.013, .07, '#2a2020', x - .045, .305, .295, { rz: -PI / 2 }); else { k.sph(.044, '#231c1a', x, .315, .28, { sy: 1.25, sz: .5, m: 'g' }); k.sph(.013, '#ffffff', x + .014, .335, .302, { m: 'l' }); } }); eyes.position.y = 0; head.add(eyes);
  const mo = J.mouth = mk(k => k.sph(.035, '#9a3a34', 0, 0, 0, { sz: .4 })); mo.position.set(0, .155, .278); head.add(mo); const sad = ['kanashii', 'komaru', 'ikari'].includes(pose) || name === 'enma'; const sm2 = mk(k => k.tube(sad ? [[-.045, .135, .288], [0, .155, .296], [.045, .135, .288]] : [[-.055, .172, .284], [-.028, .15, .293], [0, .143, .294], [.028, .15, .293], [.055, .172, .284]], .0095, '#9a3a34', { n: 10 })); head.add(sm2);
  if (o.halo) { const h = mk(k => { k.tor(.5, .022, '#ffd76a', 0, .36, -.16, { m: 'l' }); if (o.st === 'raho' || o.gold || o.crown) for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; k.box(.012, .16, .01, '#ffdf8a', cos(a) * .55, .36 + sin(a) * .55, -.16, { rz: a - PI / 2, m: 'l' }); } }); if (o.wing) { h.rotation.x = -PI / 2 + .25; h.position.set(0, .93, -.2); h.scale.setScalar(.55); } head.add(h); J.halo = h; }
  const slv = o.robe ? o.haori || o.robe : o.robe2 || o.top, bare = o.bare || name === 'oni', sk = o.sk || SK, sm = o.metal ? 'm' : 's', cm = o.metal ? 'm' : 'c';
  J.arm = []; J.fore = []; J.leg = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * .25 * (o.fat || 1), .44, 0); hip.add(a); J.arm.push(a);
    a.add(mk(k => k.cap(.075, .19, bare ? sk : slv, 0, -.3, 0, { m: bare ? sm : cm }).sph(.085, bare ? sk : slv, 0, 0, 0, { m: bare ? sm : cm })));
    const f = new THREE.Group(); f.position.y = -.27; a.add(f); J.fore.push(f);
    f.add(mk(k => { k.cap(.062, .17, bare ? sk : slv, 0, -.26, 0, { m: bare ? sm : cm }); if (o.robe && !bare) k.lathe([[.13, -.27], [.12, -.25], [.07, 0], [0, .02]], slv, 0, 0, 0, { sz: .75, m: 'h' }); k.sph(.072, sk, 0, -.3, 0, { m: sm }); if (s > 0 && o.shaku) k.box(.06, .36, .02, '#d8b87a', 0, -.42, .07, { m: 'w', rx: -.3 }); if (s > 0 && o.staff) k.cyl(.025, .025, 1.5, '#c8a050', 0, -.95, .08, { m: 'm' }); if (s > 0 && o.lance) k.cyl(.012, .05, 1.9, '#8a5a32', 0, -.7, .08, { m: 'w' }); if (s > 0 && o.gun) k.box(.05, .7, .05, '#3a3430', 0, -.4, .09, { m: 'm' }); }));
    if (!o.robe) { const l = new THREE.Group(); l.position.set(s * .115, -.08, 0); hip.add(l); J.leg.push(l); l.add(mk(k => { k.cap(.09, .3, o.skirt ? sk : o.bot, 0, -.48, 0, { m: o.skirt ? sm : cm }); k.sph(.1, name === 'oni' ? sk : '#3a2c26', 0, -.49, .045, { sy: .6, sz: 1.35, m: 'g' }); })); }
  }
  if (o.robe) root.add(mk(k => { for (const s of [-1, 1]) k.sph(.09, bare ? sk : '#4a3a30', s * .12, .04, .2, { sy: .5, sz: 1.3 }); }));
  G.scale.setScalar(1.05 * (o.h || 1));
  const ph = Math.random() * 9, S = (g, x, y, z) => g.rotation.set(x, y || 0, z || 0); let bl = Math.random() * 4;
  G.userData.up = (t, talk) => {
    const w = t + ph; let e = o.hands; hip.position.y = .62 + sin(w * 1.7) * .006; S(root, 0); S(hip, 0, 0, 0); root.position.set(0, 0, 0);
    S(head, sin(w * .8) * .03, sin(w * .5) * .12, sin(w * .63) * .03);
    const A = (l, r, fl, fr) => { S(J.arm[0], ...l); S(J.arm[1], ...r); S(J.fore[0], ...fl); S(J.fore[1], ...fr); };
    const br = sin(w * 1.7) * .02; let sp = 0;
    if (J.leg[0]) { S(J.leg[0], 0); S(J.leg[1], 0); }
    switch (pose) {
      case 'hanasu': { const q = sin(w * 2.1), u = sin(w * 1.3 + 1); A([-.35 - .25 * q, 0, -.25], [-.5 + .3 * u, 0, .3], [-1.1 - .3 * q, 0, .3], [-1.2 + .3 * u, 0, -.3]); S(head, sin(w * 1.9) * .06, sin(w * .7) * .22, sin(w * 1.1) * .05); sp = 1; break; }
      case 'inoru': A([-.75, 0, .2], [-.75, 0, -.2], [-1.35, 0, .62], [-1.35, 0, -.62]); S(head, .28 + sin(w * .8) * .03); S(hip, .06); break;
      case 'ojigi': { const b = .5 + .35 * sin(w * .9); S(hip, b * .9); S(head, .25); A([-b * .5, 0, .12], [-b * .5, 0, -.12], [-.25, 0, .15], [-.25, 0, -.15]); break; }
      case 'aruku': case 'hashiru': { const sp2 = pose === 'aruku' ? 5 : 10, am = pose === 'aruku' ? .5 : .95, q = sin(w * sp2); A([-q * am, 0, -.1], [q * am, 0, .1], [-.35 - (am > .6 ? .9 : 0), 0, 0], [-.35 - (am > .6 ? .9 : 0), 0, 0]); if (J.leg[0]) { S(J.leg[0], q * am); S(J.leg[1], -q * am); } else root.rotation.z = q * .04; root.position.y = Math.abs(cos(w * sp2)) * .05; if (am > .6) S(hip, .2); break; }
      case 'suwaru': root.position.y = o.robe ? -.38 : -.36; if (J.leg[0]) { S(J.leg[0], -1.5, .15); S(J.leg[1], -1.5, -.15); } A([-.55, 0, .05], [-.55, 0, -.05], [-.6, 0, .25], [-.6, 0, -.25]); break;
      case 'isu': root.position.y = -.08; if (J.leg[0]) { S(J.leg[0], -1.35); S(J.leg[1], -1.35); } A([-.55, 0, .05], [-.55, 0, -.05], [-.6, 0, .25], [-.6, 0, -.25]); break;
      case 'yubi': A([.05, 0, -.12], [-2.5 + .06 * sin(w * 2), 0, .1], [-.2, 0, 0], [-.12, 0, 0]); S(head, -.25, .1); sp = 1; break;
      case 'banzai': { const q = sin(w * 5) * .16; A([-2.8 + q, 0, -.3], [-2.8 - q, 0, .3], [-.15, 0, 0], [-.15, 0, 0]); root.position.y = Math.abs(sin(w * 5)) * .1; S(head, -.15); sp = 1; break; }
      case 'kangae': A([-.7, 0, .35], [-1, 0, -.25], [-1.3, 0, .9], [-2.05, 0, -.3]); S(head, .12, .15, .12 + sin(w) * .04); break;
      case 'kanashii': S(hip, .2); S(head, .5, sin(w * 3) * .04); A([-1.1, 0, .2], [-1.1, 0, -.2], [-1.7, 0, .4], [-1.7, 0, -.4]); break;
      case 'komaru': A([-.9, 0, -.5], [-.9, 0, .5], [-2.2, 0, .5], [-2.2, 0, -.5]); S(head, .1, sin(w * 2) * .15, sin(w * 1.4) * .1); break;
      case 'utau': { const q = sin(w * 1.6); S(hip, -.04, 0, q * .06); A([-.6, 0, -.35 - q * .1], [-.6, 0, .35 - q * .1], [-.95, 0, 0], [-.95, 0, 0]); S(head, -.16, q * .1, q * .08); sp = 1.5; break; }
      case 'neru': S(root, -PI / 2); root.position.set(0, .2, .8); A([0, 0, -.12], [0, 0, .12], [-.1, 0, 0], [-.1, 0, 0]); break;
      case 'miageru': S(head, -.5, sin(w * .4) * .1); S(hip, -.05); A([br, 0, -.13], [br, 0, .13], [-.15, 0, 0], [-.15, 0, 0]); break;
      case 'te': A([br, 0, -.13], [-2.5, 0, .3 + sin(w * 7) * .25], [-.2, 0, 0], [-.35, 0, 0]); sp = .6; break;
      case 'motsu': A([-.75, 0, .1], [-.75, 0, -.1], [-.85, 0, .22], [-.85, 0, -.22]); break;
      case 'hataraku': { const q = sin(w * 5); A([-.7, 0, .1], [-1.5 + q * .7, 0, 0], [-.8, 0, .2], [-.7, 0, 0]); S(hip, .15 + q * .05); break; }
      case 'ikari': A([-.2, 0, -.55], [-1.7 + sin(w * 6) * .15, 0, .2], [-1.4, 0, .9], [-.7, 0, 0]); S(head, .1, sin(w * 5) * .06); sp = 1; break;
      case 'daku': A([-1.05, 0, .45], [-1.05, 0, -.45], [-1.0, 0, .5], [-1.0, 0, -.5]); S(head, .25, 0, .12); break;
      default: A([br, 0, -.13], [-br, 0, .13], [-.18, 0, 0], [-.18, 0, 0]);
    }
    if (o.wing) root.position.y += .25 + sin(w * 1.4) * .08;
    if (o.shaku || o.staff || o.lance || o.gun) if (pose === 'tatsu' || pose === 'miageru') { S(J.arm[1], -.4, 0, .1); S(J.fore[1], -1.1 + (o.shaku ? 0 : -.05)); }
    if (o.staff || o.lance) { J.fore[1].children[0].children.forEach(m => 0); }
    bl += .016; const b = (t + ph) % 3.7 < .12 ? .12 : 1; eyes.scale.y = b; eyes.position.y = (1 - b) * .315;
    const m = sp ? .4 + Math.abs(sin(w * 9) * sin(w * 3.7)) * 1.5 * Math.min(1, sp) : 0; mo.visible = sp > 0 && m > .5; sm2.visible = !mo.visible; mo.scale.set(1, m || .1, 1);
    if (J.halo && !o.wing) J.halo.rotation.z = 0;
  };
  G.userData.J = J; G.userData.up(0); G.userData.w = 1.05 * (o.h || 1) * (o.wing ? 1.5 : o.fat || 1); G.userData.h = 1.95 * (o.h || 1) * (['suwaru', 'neru'].includes(pose) ? .75 : 1); return G;
}
// おおぜいの人（形を1つにまとめて軽くする）。うしろ姿 or 前向き
const CC = ['#4a78a8', '#c8743a', '#d98a94', '#7fb0a0', '#9a7ab0', '#8a7a58', '#5a8a5a', '#e8c25a', '#6a6f7a', '#b85a4a'], HC = [BK, BR, '#3a2c24', GR, WH, BK];
export function mure(n, o = {}) {
  const R = rnd(n * 977 + 13), G = new THREE.Group(), ks = [new K(), new K()], cols = o.cols || Math.ceil(Math.sqrt(n * (o.wide || 2.6))), gap = o.gap || .82;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), inrow = Math.min(cols, n - r * cols), x = (i % cols - (inrow - 1) / 2) * gap + (R() - .5) * .22, z = -r * (o.dz || .8) + (R() - .5) * .16, y = r * (o.dan || 0), s = .9 + R() * .16, c = o.col || CC[Math.floor(R() * CC.length)], h = HC[Math.floor(R() * HC.length)], fem = R() > .5;
    ks[(i + r) % 2].in(x, y, z, { s, ry: (o.back ? PI : 0) + (R() - .5) * .3 }, k => {
      const q = o.suwaru ? -.42 : 0;
      k.in(0, q, 0, {}, k => {
        if (o.suwaru) k.sph(.34, '#4a4a54', 0, .5, .12, { sy: .4, sz: 1.2, seg: 12 }); else if (fem) k.lathe([[.27, .12], [.25, .6], [0, .62]], c, 0, 0, 0, { seg: 12 }); else { k.cap(.09, .42, '#474c58', -.11, 0, 0, { seg: 8 }); k.cap(.09, .42, '#474c58', .11, 0, 0); }
        k.lathe([[.22, .52], [.24, .7], [.24, .98], [.17, 1.13], [0, 1.18]], c, 0, 0, 0, { sz: .8, seg: 14 });
        const up = o.te ? 1 : 0; for (const s2 of [-1, 1]) if (o.inoru) { k.cap(.065, .3, c, s2 * .2, .84, .1, { rx: 1.15, rz: s2 * .3 }); k.sph(.07, SK, s2 * .04, .98, .33, { m: 's', seg: 8, sy: 1.4, sx: .7 }); } else { k.cap(.065, .34, c, s2 * .27, up ? 1 : .62, up ? 0 : .05, { rz: up ? -s2 * .25 : s2 * .12, rx: up ? 0 : -.15 }); k.sph(.065, SK, up ? s2 * .39 : s2 * .3, up ? 1.5 : .6, .06, { m: 's', seg: 8 }); }
        k.in(0, 1.14, 0, {}, k => { k.sph(.29, SK, 0, .28, 0, { m: 's', seg: 16 }); k.half(.32, h, 0, .31, -.03, { rx: -.35 }); if (fem) k.sph(.3, h, 0, .22, -.08, { seg: 14 }); for (const x of [-.1, .1]) k.sph(.034, '#231c1a', x, .29, .262, { sy: 1.3, sz: .5, seg: 8 }); k.sph(o.utau ? .045 : .025, '#9a3a34', 0, .15, .26, { sz: .4, seg: 8, sy: o.utau ? 1.2 : .6 }); });
        if (o.utau) k.box(.34, .24, .03, '#f6f0e2', 0, .84, .3, { rx: -.5 });
      });
    });
  }
  const a = ks[0].out(), b = ks[1].out(); G.add(a, b);
  const rows = Math.ceil(n / cols);
  G.userData.up = t => { const w = o.te || o.utau ? .05 : .012, f = o.te ? 6 : o.utau ? 2.2 : 1.6; a.position.y = Math.abs(sin(t * f)) * w; b.position.y = Math.abs(sin(t * f + 1.2)) * w; if (o.utau) { a.rotation.z = sin(t * 1.6) * .012; b.rotation.z = -a.rotation.z; } };
  G.userData.w = Math.min(cols, n) * gap + .3; G.userData.h = 1.8 + (rows - 1) * (o.dan || 0); G.userData.d = rows * (o.dz || .8); return G;
}
