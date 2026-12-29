// 3D講話の本棚：動画の再生（声・字幕・場面の切りかえ・ボタン）
import { BOOKS, VOLS, NAMES, hiduke, load, save } from './hon.js';
const $ = s => document.querySelector(s), esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GAP = .38, ROOT = new URL('../', import.meta.url).href;
const ic = { play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>', prev: '<svg viewBox="0 0 24 24"><path d="M5 5h3v14H5zM20 5v14L9 12z"/></svg>', next: '<svg viewBox="0 0 24 24"><path d="M16 5h3v14h-3zM4 5v14l11-7z"/></svg>' };
document.body.insertAdjacentHTML('beforeend', `<canvas id="c" aria-hidden="true"></canvas>
<div id="top"><a href="${ROOT}">‹ 本棚</a><b id="ttl"></b></div>
<div id="bot"><div id="cap"><div id="who"></div><p id="txt" aria-live="off"></p></div>
<div id="seek" role="slider" tabindex="0" aria-label="再生の場所" aria-valuemin="0"><div class="r"></div><div class="p"></div><span></span><div class="k"></div></div>
<div id="btn"><button id="pv" aria-label="前の章へ">${ic.prev}</button><button id="play" aria-label="再生・停止">${ic.play}</button><button id="nx" aria-label="次の章へ">${ic.next}</button><button id="ls">章<span class="w">をえらぶ</span></button><button id="vol"></button><button id="ct" title="終わったら次の本へ">つづけて</button><span id="tm"></span></div></div>
<div id="start"><h1></h1><p></p><button class="big">はじめる</button><button class="sub">つづきから見る</button></div>
<div id="end" class="hide"><h2>おわり</h2><button class="big"></button><button class="sub">もう一度はじめから</button><a class="sub" href="${ROOT}">3D講話の本棚へ</a></div>
<div id="list" class="hide"><div class="in"></div></div>`);

let Z = null, key = document.documentElement.dataset.hon, D = null, P = [], starts = [], total = 0, ch = [], i = 0, playing = false, began = false, shotNo = -1, shotAt = 0, clock = 0, useClock = false, tsuzuki = load('hondana3dTsuzuki', false), volNo = load('hondana3dVol', 1), faces = {}, wait = 0, kage = 0;
if (new URLSearchParams(location.search).get('tsuzuki') === '1') { tsuzuki = true; save('hondana3dTsuzuki', true); }
const au = new Audio(); au.preload = 'auto'; let ac = null, gn = null;
function sound() { if (ac) { ac.state === 'suspended' && ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); gn = ac.createGain(); gn.gain.value = VOLS[volNo][1]; ac.createMediaElementSource(au).connect(gn); gn.connect(ac.destination); ac.resume(); } catch (e) { gn = null; } }
const setVol = () => { const v = VOLS[volNo][1]; if (gn) gn.gain.value = v; else au.volume = v; $('#vol').textContent = (v < .3 ? '🔈' : v < .6 ? '🔉' : '🔊') + ' ' + VOLS[volNo][0]; $('#vol').setAttribute('aria-label', '音量 ' + VOLS[volNo][0]); };
let lock = null; const wake = async on => { try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!on && lock) { lock.release(); lock = null; } } catch (e) {} };

// 字幕：文ごとに分けて、文字の数の割合で時間を割る
function cuts(t, d) {
  let a = t.match(/[^。！？]*[。！？]+[」』）]*|[^。！？]+$/g) || [t]; a = a.flatMap(s => { if (s.length <= 52) return [s]; const p = s.split(/(?<=、)/), o = []; let b = ''; p.forEach(q => { if (b && (b + q).length > 46) { o.push(b); b = q; } else b += q; }); if (b) o.push(b); return o; });
  const m = []; a.forEach(s => { if (m.length && (m[m.length - 1] + s).length < 26) m[m.length - 1] += s; else m.push(s); });
  const w = m.map(s => s.replace(/[「」『』（）]/g, '').length + 2), W = w.reduce((x, y) => x + y, 0); let c = 0; return m.map((s, k) => { const r = [c / W * d, s.trim()]; c += w[k]; return r; });
}
async function open(k, first) {
  D = await (await fetch(`${ROOT}${k}/data.json?v=${document.documentElement.dataset.v || 1}`)).json(); key = k; P = D.p; starts = []; let c = 0; P.forEach(p => { starts.push(c); c += p.d + GAP; p.c = cuts(p.t, p.d); }); total = c; ch = P.map((p, n) => p.h ? n : -1).filter(n => n >= 0);
  // 場面の列（段落の中で割れることも、段落をまたいで続くこともある）
  SH.length = 0; P.forEach((p, n) => { p.sh = []; (p.s || []).forEach((s, q) => { if (s === '=' && SH.length) { const z = SH[SH.length - 1]; z.end = starts[n] + (p.d + GAP) * (q + 1) / p.s.length; p.sh.push(SH.length - 1); return; } p.sh.push(SH.length); SH.push({ s, at: starts[n] + (p.d + GAP) * q / p.s.length, end: starts[n] + (p.d + GAP) * (q + 1) / p.s.length }); }); });
  const b = BOOKS.find(b => b[0] === k); document.title = `${D.title}｜3D講話の本棚`; $('#ttl').textContent = b ? b[2] : D.title; $('#start h1').textContent = D.title.replace(/（.*?）$/, ''); $('#start p').textContent = b ? b[3] : ''; $('#seek span').innerHTML = ch.map(n => `<i style="left:${starts[n] / total * 100}%"></i>`).join(''); $('#seek').setAttribute('aria-valuemax', Math.round(total));
  $('#list .in').innerHTML = '<h2>章をえらぶ</h2>' + [0, ...ch.filter(n => n)].map(n => `<button data-n="${n}">${esc(n ? P[n].t : 'はじめから')}<span>${fmt(starts[n])}</span></button>`).join('');
  shotNo = -1; const pos = load('hondana3dPos', {})[k] || 0; $('#start .sub').classList.toggle('hide', !(pos > 1 && pos < P.length - 2)); $('#start .sub').dataset.n = pos; if (first) { i = 0; setUI(0); }
}
const SH = []; const fmt = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const here = () => useClock ? clock : (au.currentTime || 0);
const now = () => starts[i] + Math.min(here(), P[i].d) + wait;
function seg(n, at = 0) {
  i = n; wait = 0; clock = at; useClock = false; const p = P[n]; if (!p) return fin(); au.src = new URL(p.a, `${ROOT}${key}/`).href; if (at) { const f = () => { try { au.currentTime = at; } catch (e) {} }; if (au.readyState > 0) f(); else au.addEventListener('loadedmetadata', f, { once: true }); }
  if (playing) go(); const s = load('hondana3dPos', {}); s[key] = n; save('hondana3dPos', s); const q = P[n + 1]; if (q) fetch(new URL(q.a, `${ROOT}${key}/`).href).catch(() => {});
}
const go = () => { const n = i, r = au.play(); r && r.catch(e => { if (e.name === 'AbortError' || n !== i) return; if (e.name === 'NotAllowedError') { pause(); return; } clock = au.currentTime || 0; useClock = true; }); };
au.addEventListener('error', () => { if (au.src && playing) { useClock = true; } });
let adv = 0; const done = () => { if (adv || !playing) return; adv = 1; wait = 0; const a = i, t0 = performance.now(), f = () => { adv = 0; if (a !== i || !playing) return; if (i + 1 >= P.length) fin(); else seg(i + 1); }; setTimeout(f, GAP * 1000); };
au.addEventListener('ended', done);
function play() { sound(); setVol(); playing = true; began = true; wake(true); $('#start').classList.add('hide'); $('#end').classList.add('hide'); $('#play').innerHTML = ic.pause; if (!au.src) seg(i); else if (au.ended) done(); else go(); media(); touch(); }
function pause() { playing = false; adv = 0; au.pause(); wake(false); $('#play').innerHTML = ic.play; document.body.classList.remove('kage'); if (navigator.mediaSession) navigator.mediaSession.playbackState = 'paused'; }
function jump(n, at = 0) { n = Math.max(0, Math.min(P.length - 1, n)); adv = 0; vt = -1; $('#end').classList.add('hide'); seg(n, at); setUI(starts[n] + at); }
function fin() {
  const r = load('hondana3dRead', []); if (!r.includes(key)) { r.push(key); save('hondana3dRead', r); } const s = load('hondana3dPos', {}); delete s[key]; save('hondana3dPos', s);
  const b = BOOKS[(BOOKS.findIndex(b => b[0] === key) + 1) % BOOKS.length];
  if (tsuzuki) return tsugi(b[0]); pause(); $('#end').classList.remove('hide'); $('#end .big').textContent = `次の本：${b[2]}`; $('#end .big').onclick = () => tsugi(b[0]);
}
async function tsugi(k) { try { sound(); await open(k); history.replaceState(null, '', `${ROOT}${k}/`); i = 0; playing = true; seg(0); play(); } catch (e) { location.href = `${ROOT}${k}/`; } }
function media() { if (!navigator.mediaSession) return; const m = navigator.mediaSession; m.playbackState = 'playing'; m.metadata = new MediaMetadata({ title: D.title, artist: '3D講話の本棚', artwork: [{ src: `${ROOT}${key}/icon-512.png`, sizes: '512x512', type: 'image/png' }] }); m.setActionHandler('play', play); m.setActionHandler('pause', pause); m.setActionHandler('previoustrack', () => shou(-1)); m.setActionHandler('nexttrack', () => shou(1)); }
const shou = d => { const a = [0, ...ch.filter(n => n)]; let k = a.length - 1; while (k > 0 && a[k] > i) k--; if (d < 0) jump(i - a[k] > 1 ? a[k] : a[Math.max(0, k - 1)]); else jump(a[k + 1] ?? P.length - 1); };
function touch() { document.body.classList.remove('kage'); clearTimeout(kage); if (playing) kage = setTimeout(() => playing && document.body.classList.add('kage'), 3500); }
let lastT = '', lastW = '';
function setUI(t) {
  const p = P[i]; if (!p) return; const h = here(); let c = p.c[0][1]; for (const q of p.c) if (h >= q[0] - .05) c = q[1]; const kk = i + c; if (kk !== lastT) { lastT = kk; $('#txt').textContent = c; $('#txt').className = p.h ? 'midashi' : ''; }
  const w = NAMES[p.v]; if (w !== lastW) { lastW = w; $('#who').innerHTML = `${faces[w] ? `<img src="${faces[w]}" alt="">` : ''}${w}`; }
  if (drag === null) bar(t / total); $('#tm').textContent = `${fmt(t)} / ${fmt(total)}`;
}
const bar = u => { u = Math.max(0, Math.min(1, u)) * 100; $('#seek .p').style.width = u + '%'; $('#seek .k').style.left = u + '%'; };
let drag = null; const sk = $('#seek'), at = e => { const r = sk.getBoundingClientRect(); return Math.max(0, Math.min(.9995, (e.clientX - r.left) / r.width)); };
const toT = u => { const t = u * total; let n = P.length - 1; while (n > 0 && starts[n] > t) n--; jump(n, Math.min(t - starts[n], P[n].d - .1)); };
sk.addEventListener('pointerdown', e => { sk.setPointerCapture(e.pointerId); drag = at(e); bar(drag); }); sk.addEventListener('pointermove', e => { if (drag !== null) { drag = at(e); bar(drag); $('#tm').textContent = `${fmt(drag * total)} / ${fmt(total)}`; } }); sk.addEventListener('pointerup', () => { if (drag !== null) { const u = drag; drag = null; toT(u); if (!began) play(); touch(); } }); sk.addEventListener('pointercancel', () => { drag = null; });
sk.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); jump(i + (e.key === 'ArrowRight' ? 1 : -1)); } });
$('#play').onclick = () => playing ? pause() : play(); $('#pv').onclick = () => shou(-1); $('#nx').onclick = () => shou(1);
$('#start .big').onclick = () => { i = 0; seg(0); play(); }; $('#start .sub').onclick = e => { seg(+e.target.dataset.n); play(); }; $('#end .sub').onclick = () => { jump(0); play(); };
$('#vol').onclick = () => { volNo = (volNo + 1) % VOLS.length; save('hondana3dVol', volNo); setVol(); };
const ctUI = () => { $('#ct').classList.toggle('on', tsuzuki); $('#ct').setAttribute('aria-pressed', tsuzuki); }; $('#ct').onclick = () => { tsuzuki = !tsuzuki; save('hondana3dTsuzuki', tsuzuki); ctUI(); }; ctUI(); setVol();
$('#ls').onclick = () => { $('#list').classList.remove('hide'); const a = [...document.querySelectorAll('#list button')]; let n = null; a.forEach(b => { b.classList.remove('now'); if (+b.dataset.n <= i) n = b; }); if (n) { n.classList.add('now'); n.scrollIntoView({ block: 'center' }); n.focus({ preventScroll: true }); } };
$('#list').onclick = e => { const b = e.target.closest('button'); if (b) { jump(+b.dataset.n); if (!playing) play(); } if (b || e.target.id === 'list') $('#list').classList.add('hide'); };
$('#c').onclick = () => { if (!began) return; if (document.body.classList.contains('kage')) touch(); else playing ? pause() : play(); }; addEventListener('pointermove', touch);
addEventListener('keydown', e => { if (e.key === 'Escape') $('#list').classList.add('hide'); if (e.target.closest && e.target.closest('button,a')) return; if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); } else if (e.key === 'ArrowRight') jump(i + 1); else if (e.key === 'ArrowLeft') jump(i - 1); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) wake(true); });

// ---------- 絵 ----------
const LV = [[1, 2], [.86, 2], [.74, 2], [.64, 1], [.55, 1]]; let step = Math.max(0, Math.min(2, load('hondana3dStep', 0) | 0)); // 前に見たときの絵の細かさから始める（粗くしすぎない）
function size() { if (!Z) return; const w = innerWidth, h = innerHeight, max = matchMedia('(pointer:coarse)').matches ? 1.8e6 : 3.7e6; const r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(max / (w * h))) * LV[step][0]; Z.setQual(LV[step][1]); Z.resize(w, h, r, Math.min(.42, ($('#bot').offsetHeight - 24) / h)); }
let last = 0, slow = 0, fast = 0, prep = -1, idle = 0, agari = 0, vt = -1; // step：動きがおそいときは絵を少し粗くする（余裕があれば戻す）
const setStep = s => { step = s; save('hondana3dStep', s); size(); };
const MEKURI = { shou: 1.65, hyoushi: 3.8, owari: 4.1 }; // 本がめくれている秒数。この間は、重い仕事をしない
const oOf = k => { const z = SH[k]; return z.o || (z.o = typeof z.s === 'string' ? Z.parseShot(z.s) : pop(z.s)); };
const shotOf = t => { let a = 0; for (let k = 0; k < SH.length; k++) if (SH[k].at <= t + .01) a = k; else break; return a; };
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (ts - last) / 1000 || .016), raw = ts - last; last = ts; if (!D) return;
  if (playing && useClock) { clock += dt; if (clock >= P[i].d) { clock = P[i].d; done(); } }
  if (adv && playing) wait = Math.min(GAP, wait + dt); const t = began ? now() : 0; setUI(t); if (!Z || document.hidden) return;
  if (!began) idle += dt; const n = shotOf(t); if (n !== shotNo) { const q = SH[n]; const fs = shotNo < 0; shotNo = n; try { Z.show(oOf(n), n + 1, q.end - q.at, fs ? 0 : .7); } catch (e) { console.warn('場面', n, e); } prep = -1; slow = 0; shotAt = ts; vt = Math.abs(t - q.at) < .5 ? q.at : t; }
  // 絵の時計：声の時計は、読みこみで止まったり飛んだりするので、絵はなめらかに進めて、少しずつ声に合わせる
  const q = SH[n], m = MEKURI[q.s.kind] || 0; if (vt < 0 || Math.abs(t - vt) > 1.5) vt = t; const meku = began && vt - q.at < m;
  if (playing) vt += meku ? Math.min(dt, .07) : dt * (1 + Math.max(-1, Math.min(.5, (t - vt) * 1.2)));
  Z.render(began ? Math.max(vt - q.at, 0) : Math.min(1.3, idle), dt, playing && !adv ? 1 : 0); if (meku) return;
  // 次の場面を少しずつ用意する。次が章の本なら、その次の場面まで（めくれている間に作らなくてすむように）
  if (ts - shotAt > 900) { if (prep !== n) { prep = n; const a = []; for (let k = n + 1; k < SH.length && k <= n + 2; k++) { a.push([oOf(k), k + 1, SH[k].end - SH[k].at]); if (!SH[k].s.kind) break; } Z.yoyaku(a); } try { Z.susumu(); } catch (e) { console.warn('用意', n, e); } }
  if (ts - shotAt > 700 && raw < 400) { slow = slow * .96 + raw * .04; if (slow > 27 && ts - shotAt > 2600 && step < LV.length - 1) { slow = 0; fast = 0; setStep(step + 1); } fast = slow && slow < 20 ? fast + raw : 0; if (fast > 9000 && step && agari < 3) { agari++; fast = 0; setStep(step - 1); } }
}
const pop = s => ({ ...s, pop: s.pop ? Z.parseShot(s.pop).items : [] });
(async () => {
  try { await open(key, true); } catch (e) { $('#start p').textContent = '読みこめませんでした。電波のよい所で、もう一度開いてください。'; $('#start .big').classList.add('hide'); return; }
  requestAnimationFrame(frame); try { const m = await import('./eizo.js'); m.init($('#c')); Z = m; size(); setTimeout(() => { try { faces = m.kao(NAMES); lastW = ''; } catch (e) {} }, 50); let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(size, 120); }); new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(size, 120); }).observe($('#cap')); window.EIGA = { Z, SH, jump, state: () => ({ i, playing, shotNo, step, slow, t: here(), useClock }) }; }
  catch (e) { console.warn(e); Z = null; document.body.classList.add('nogl'); }
})();
