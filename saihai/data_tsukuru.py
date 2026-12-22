# NPB の 2026 年の成績ページ（保存したHTML）から data.js を作る。使い方: python -I data_tsukuru.py <HTMLのフォルダ>
import re, sys, os, json, io
src = sys.argv[1]; sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8'); here = os.path.dirname(os.path.abspath(__file__))
T = [('t','阪神','C','#c9a400'),('g','巨人','C','#d9661f'),('db','DeNA','C','#1f6fb5'),('c','広島','C','#c0272d'),('s','ヤクルト','C','#2f8f4e'),('d','中日','C','#24479c'),
     ('h','ソフトバンク','P','#b8960c'),('l','西武','P','#1f3f73'),('f','日本ハム','P','#2b7a9b'),('b','オリックス','P','#4a4a6a'),('m','ロッテ','P','#444444'),('e','楽天','P','#8a1f35')]
def tables(f):
    h = io.open(os.path.join(src, f), encoding='utf-8').read()
    for t in re.findall(r'<table.*?</table>', h, re.S):
        rows = []
        for r in re.findall(r'<tr.*?(?=<tr|</table>)', t, re.S):
            c = [re.sub(r'\s+', '', re.sub(r'<[^>]*>', '', x)) for x in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', r, re.S)]
            if c: rows.append(c)
        yield rows
def nm(s): return re.sub(r'^[*+＊＋]', '', s)
def num(s):
    try: return int(s)
    except ValueError: return 0
out = []
for k, name, lg, col in T:
    bat = next(t for t in tables('idb1_%s.html' % k) if t[0][0] == '選手')
    pit = next(t for t in tables('idp1_%s.html' % k) if t[0][0] == '選手')
    H, P = bat[0], pit[0]; pos = {}; err = {}
    q = {'捕手':'捕','一塁手':'一','二塁手':'二','三塁手':'三','遊撃手':'遊','外野手':'外'}
    html = io.open(os.path.join(src, 'idf1_%s.html' % k), encoding='utf-8').read()
    heads = re.findall(r'<h5>(.*?)</h5>', html)
    for hd, t in zip(heads, tables('idf1_%s.html' % k)):
        p = q.get(hd.strip())
        if not p: continue
        for r in t[1:]:
            n = nm(r[0]); pos.setdefault(n, {})[p] = num(r[1]); err[n] = err.get(n, 0) + num(r[4])
    pn = set(nm(r[0]) for r in pit[1:])
    B = []
    for r in bat[1:]:
        d = dict(zip(H, r)); n = nm(r[0])
        if n in pn and n not in pos: continue
        hand = '左' if r[0][0] in '*＊' else '両' if r[0][0] in '+＋' else '右'
        B.append([n, hand] + [num(d[x]) for x in ('打席','安打','二塁打','三塁打','本塁打','盗塁','盗塁刺','四球','死球','三振')] + [pos.get(n, {}), err.get(n, 0)])
    B.sort(key=lambda b: -b[2])
    Q = []
    for r in pit[1:]:
        d = dict(zip(P, r)); ip = d['投球回'].split('.'); outs = num(ip[0]) * 3 + (num(ip[1]) if len(ip) > 1 else 0)
        Q.append([nm(r[0]), '左' if r[0][0] in '*＊' else '右', num(d['登板']), num(d['セーブ']), num(d['ホールド']), num(d['打者']), outs] + [num(d[x]) for x in ('安打','本塁打','四球','死球','三振','自責点')])
    Q.sort(key=lambda p: -p[5])
    keep = B[:22]
    for p in '捕一二三遊外':
        if sum(1 for b in keep if p in b[12]) < 2:
            keep += [b for b in B[22:] if p in b[12]][:1]
    out.append(dict(k=k, n=name, lg=lg, c=col, b=keep, p=Q[:18]))
    print(name, len(B), len(pit) - 1, B[0][:4], Q[0][:7], {p: sum(1 for b in keep if p in b[12]) for p in '捕一二三遊外'})
with io.open(os.path.join(here, 'data.js'), 'w', encoding='utf-8') as f:
    f.write(u'// 2026年の公式戦の成績（NPB.jp の個人成績より）。data_tsukuru.py が作る\nconst DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('{"k"', '\n{"k"') + ';\n')
