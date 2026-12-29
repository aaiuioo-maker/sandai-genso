#!/usr/bin/env python3
"""3D講話の本棚の動画のデータとページを作るスクリプト。

元の本の読み上げ文（hondana/yomi/<名前>/list.json）と声（NNN.mp3）は、そのまま使う（変えない）。
場面は daihon/<名前>.txt に書く。作るもの：<名前>/data.json・index.html・webmanifest

  <Python> -I hondana-3d/tsukuru.py            # 全部
  <Python> -I hondana-3d/tsukuru.py tou okareta # その本だけ
  （ffprobe がいる：export PATH="/c/Program Files/DVDFab/StreamFab:$PATH"）

台本の書き方（daihon/<名前>.txt）
  段落番号 場所/時間 もの もの:文字 人.しぐさ …      … その段落の場面
  場面 | 場面                                       … 段落の時間を分けて2つ見せる
  =                                                 … 前の場面を続ける
  段落番号 #                                         … 章の見出し（「1 近況」のように番号のある見出しは自動）
  + 新しい文 || 場面                                 … 元の声に無い文を足す（声は koe/<名前>/ に koe_tsukuru.py で作る）
  もの：js/mono.js、人としぐさ：js/hito.js、場所と時間：js/basho.js の名前。もの*大きさ もの@左右,前後 人< 人>（向き）人+持ち物
"""
import glob, hashlib, json, os, re, subprocess, sys, time
V = '3'
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); YOMI = os.path.join(ROOT, 'hondana', 'yomi')
rd = lambda p: open(p, encoding='utf-8').read()
def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8', newline='\n').write(s)
BOOKS = [m.groups() for m in re.finditer(r"^  \['(\w+)', '([^']+)', '([^']+)', '([^']+)'\]", rd(os.path.join(HERE, 'js', 'hon.js')), re.M)]
MONO = {n for m in re.finditer(r"\bdef\('([^']+)'", rd(os.path.join(HERE, 'js', 'mono.js')), re.M) for n in m.group(1).split()}
_h = rd(os.path.join(HERE, 'js', 'hito.js')); HITO = set(re.findall(r'(?:^  |, )(\w+): \{ (?:hr|sk)', _h, re.M)); SHIGUSA = set(re.findall(r"case '(\w+)'", _h)) | {'tatsu'}
_b = rd(os.path.join(HERE, 'js', 'basho.js')); BASHO = set(re.findall(r'^  (\w+)\(g, k', _b, re.M)); JIKAN = set(re.findall(r'^  (\w+): \{ a:', _b, re.M))
TOK = re.compile(r'^([a-z]+[0-9]?)(?::([^.@*<>^+\s]+))?(?:\.([a-z]+))?([<>^])?(?:\*([\d.]+))?(?:\+([a-z]+[0-9]?)(?::([^@\s]+))?)?(?:@(-?[\d.]+),(-?[\d.]+))?$')
def check(s, where):
    if s == '=': return []
    q = s.split(); b = q[0].split('/'); e = []
    if b[0] not in BASHO: e.append(f'場所 {b[0]}')
    if len(b) > 1 and b[1] not in JIKAN: e.append(f'時間 {b[1]}')
    for t in q[1:]:
        m = TOK.match(t)
        if not m: e.append(f'読めない {t}'); continue
        if m[1] not in MONO | HITO | {'mure'}: e.append(f'ない {m[1]}')
        if m[3] and m[3] not in SHIGUSA | {'ushiro'}: e.append(f'しぐさ {m[3]}')
        if m[6] and m[6] not in MONO: e.append(f'持ち物 {m[6]}')
    if len(q) < 2: e.append('ものがない')
    return [f'{where}: {x}' for x in e]
CACHE = os.path.join(HERE, 'nagasa.json'); L = json.loads(rd(CACHE)) if os.path.exists(CACHE) else {}
def dur(p):
    k = os.path.relpath(p, ROOT).replace('\\', '/')
    if k not in L and os.path.exists(p): L[k] = round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout), 2)
    return L.get(k)
PAGE = '''<!doctype html>
<html lang="ja" data-hon="{k}" data-v="{v}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{t}｜3D講話の本棚</title>
<meta name="description" content="{d}">
<meta name="theme-color" content="#1c120c">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="{s}">
<link rel="manifest" href="{k}.webmanifest">
<link rel="icon" href="icon-180.png"><link rel="apple-touch-icon" href="icon-180.png">
<link rel="stylesheet" href="../js/eiga.css?v={v}">
<link rel="modulepreload" href="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js" crossorigin>
</head>
<body>
<noscript>この動画を見るには JavaScript をオンにしてください。</noscript>
<script type="module" src="../js/eiga.js?v={v}"></script>
</body>
</html>
'''
def main():
    only = sys.argv[1:]; bad = []; tot = 0
    for k, title, short, koto in BOOKS:
        if only and k not in only: continue
        dp = os.path.join(HERE, 'daihon', k + '.txt')
        if not os.path.exists(dp): bad.append(f'{k}: 台本がない'); continue
        lp = os.path.join(YOMI, k, 'list.json'); texts = json.loads(rd(lp)) if os.path.exists(lp) else []
        S = {}; ADD = {}; last = -1; fuda = {}
        for ln, line in enumerate(rd(dp).split('\n'), 1):
            line = line.strip()
            if not line or line.startswith('//'): continue
            if line.startswith('+'):
                t, _, s = line[1:].partition('||'); ADD.setdefault(last, []).append((t.strip(), s.strip())); continue
            m = re.match(r'^(\d+)\s+(.*)$', line)
            if not m: bad.append(f'{k}:{ln} 読めない行'); continue
            last = int(m[1]); S[last] = m[2].strip()
            if last >= len(texts): bad.append(f'{k}:{ln} 段落 {last} はない')
        P = []; chap = 0; date = (re.search(r'（(.*?)）', title) or [0, ''])[1]; date = re.sub(r'^.*?(\d{4}年)', r'\1', date); name = re.sub(r'（[^（）]*\d{4}年[^（）]*）$', '', title)
        def put(t, a, d, v, s, where):
            nonlocal chap
            p = {'t': t, 'a': a, 'd': d, 'v': v}; m = re.match(r'^(\d+) (.+)$', t)
            if s == '#' or (m and int(m[1]) == chap + 1 and len(t) < 60 and not s):
                chap += 1; h = re.match(r'^(\d+) (.+)$', t); p['h'] = 1; p['s'] = [{'kind': 'shou', 'no': f'第{h[1] if h else chap}章', 'title': re.split(r' [―—] ', h[2] if h else t)[0]}]
            elif not P: p['s'] = [{'kind': 'hyoushi', 'title': name, 'date': date}]
            elif not s and re.match(r'^\d{4}年.*録音', t) or s == '=': p['s'] = ['=']
            elif not s and t.startswith('録音から聞き取って') or s == 'owari': p['s'] = [{'kind': 'owari', 'title': name, 'date': date}]
            elif not s: bad.append(f'{where}: 場面がない「{t[:24]}」'); p['s'] = ['=']
            else:
                p['s'] = [x.strip() for x in s.split('|')]
                for x in p['s']: bad.extend(check(x, where))
            P.append(p)
        def adds(n):
            for t, s in ADD.get(n, []):
                f = hashlib.md5(t.encode()).hexdigest()[:10]; ap = os.path.join(HERE, 'koe', k, f + '.mp3'); d = dur(ap)
                NEW.append([k, f, t, len(P) % 7]); put(t, f'../koe/{k}/{f}.mp3', d or max(2, len(t) * .14), len(P) % 7, s, f'{k}:{n}+')
        adds(-1)
        for n, t in enumerate(texts):
            ap = os.path.join(YOMI, k, f'{n:03d}.mp3'); d = dur(ap)
            if d is None: bad.append(f'{k}:{n} 声がない'); d = 3
            put(t, f'../../hondana/yomi/{k}/{n:03d}.mp3', d, n % 7, S.get(n), f'{k}:{n}'); adds(n)
        for i, p in enumerate(P): # 章の本から飛び出すものは、次の場面から選ぶ
            for q in p['s']:
                if isinstance(q, dict):
                    nx = next((x for r in P[i + 1:] for x in r['s'] if isinstance(x, str) and x != '='), '') or next((x for r in reversed(P[:i]) for x in reversed(r['s']) if isinstance(x, str) and x != '='), ''); q['pop'] = nx
        wr(os.path.join(HERE, k, 'data.json'), json.dumps({'title': title, 'p': P}, ensure_ascii=False, separators=(',', ':')).replace('},{"t"', '},\n{"t"'))
        wr(os.path.join(HERE, k, 'index.html'), PAGE.format(k=k, v=V, t=title, s=short, d=koto)); wr(os.path.join(HERE, k, k + '.webmanifest'), json.dumps({'name': title, 'short_name': short, 'start_url': './', 'display': 'standalone', 'background_color': '#1c120c', 'theme_color': '#1c120c', 'icons': [{'src': f'icon-{s}.png', 'sizes': f'{s}x{s}', 'type': 'image/png'} for s in (180, 512)]}, ensure_ascii=False, indent=1))
        sec = sum(p['d'] + .38 for p in P); tot += sec; JIKAN_[k] = [round(sec / 60) or 1, len(P)]; print(f'{k}: {len(P)}段落 場面{sum(len(p["s"]) for p in P)} {sec/60:.1f}分')
    wr(CACHE, json.dumps(L, separators=(',', ':'), sort_keys=True))
    JIKAN_['koushin'] = time.strftime('%Y/%m/%d %H:%M')  # 棚のいちばん下に出す更新日時（このスクリプトを動かした日時）
    wr(JP, json.dumps(JIKAN_, separators=(',', ':')))
    if not only: wr(os.path.join(HERE, 'koe', 'list.json'), json.dumps(NEW, ensure_ascii=False, indent=0))
    print(f'合計 {tot/60:.0f}分'); print('\n'.join(bad) if bad else 'まちがいなし')
JP = os.path.join(HERE, 'jikan.json'); JIKAN_ = json.loads(rd(JP)) if os.path.exists(JP) else {}  # 棚に出す長さ {本: [分, 段落の数], 'koushin': 更新日時}
NEW = []
main()
