# -*- coding: utf-8 -*-
"""3D版の動画のページと「3D動画棚」を、元の動画（ドット絵）から作る。

使い方（リポジトリのいちばん上で）：
  "/c/Program Files/DVDFab/StreamFab/PYthon37/python.exe" -I rittai/tsukuru.py

- 元の動画のページと動画棚（tana/）は読むだけで、変えない。
- 動画棚の APPS に並んでいる動画を全部 3d/<名前>/index.html に作る。声・字幕・進み方は元の動画と同じ。
  <base> で元のフォルダを指すので、声（mp3）はコピーせずに元のものをそのまま使う。
- 3D動画棚は tana-3d/index.html。動画棚に新しい動画を足したら、もう一度これを動かすと 3D版もできる。
- 3D にするしくみは rittai/rittai.js。直したら下の V を1つ増やして、もう一度動かす。
"""
import io, json, os, re, sys

V = 1        # rittai.js の版（端末に残った前のファイルを使わないように）
ICON_V = 1   # 3D版アイコンの版
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THREE = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')


def read(p):
    with open(os.path.join(ROOT, p), 'rb') as f:
        return f.read().decode('utf8').replace('\r\n', '\n')


def write(p, s):
    p = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'wb') as f:
        f.write(s.encode('utf8'))


def one(s, a, b, what):
    if s.count(a) != 1:
        raise SystemExit('%s：「%s」が %d か所あります（1か所のはず）' % (what, a[:50], s.count(a)))
    return s.replace(a, b)


def page(src, dst):
    """元のフォルダ src（'' はトップページ）から、3D版 dst（'3d/...'）を作る"""
    s = read((src + '/' if src else '') + 'index.html')
    up = '../' * (dst.count('/') + 1)
    back = '../' * (src.count('/') + 1) if src else ''      # 元のフォルダから見た、いちばん上
    base = up + (src + '/' if src else '')
    here = back + dst + '/'                                  # 元のフォルダから見た、3D版のフォルダ
    icon = here + 'icon-180.png' if os.path.exists(os.path.join(ROOT, dst, 'icon-180.png')) else None
    title = re.search(r'<title>(.*?)</title>', s).group(1)
    s = one(s, '<meta charset="utf-8">', '<meta charset="utf-8">\n<!-- rittai/tsukuru.py が元の動画から作ったページ。直すときは元の動画か rittai/ を直して、作り直す -->\n<base href="%s">' % base, src)
    s = re.sub(r'<title>.*?</title>', '<title>%s（3D）</title>' % title, s)
    s = re.sub(r'(<meta name="apple-mobile-web-app-title" content=")(.*?)(">)', r'\1\2 3D\3', s)
    s = re.sub(r'<link rel="manifest"[^>]*>', '<link rel="manifest" href="%smanifest.webmanifest?v=%d">' % (here, ICON_V), s)
    if icon:
        s = re.sub(r'(<link rel="(?:apple-touch-icon|icon)" href=")[^"]*(">)', r'\g<1>%s?v=%d\2' % (icon, ICON_V), s)
    s = re.sub(r'(<p class="sub">.*?)ドット絵', r'\g<1>3D動画', s)
    if 'id="cv"' in s:
        tag = '<!-- 3D で見せる共通の道具（読めないときは、元のドット絵で動く） -->\n<script src="%s"></script>\n<script src="%srittai/rittai.js?v=%d"></script>\n' % (THREE, back, V)
        s = one(s, '<!-- 更新した日時', tag + '<!-- 更新した日時', src)
    else:                                                    # 三尊の弥陀のメニュー
        s = re.sub(r'<a href="(\w+/)"', r'<a href="%s\1"' % here, s)
        if icon:
            s = re.sub(r'<img src="(\w+/)icon-180\.png\?v=\d+"', r'<img src="%s\1icon-180.png?v=%d"' % (here, ICON_V), s)
    if src.startswith('sanson/'):
        s = one(s, 'class="back" href="../"', 'class="back" href="%s3d/sanson/"' % back, src)
    write(dst + '/index.html', s)
    im = '' if icon else up + (src + '/' if src else '')
    write(dst + '/manifest.webmanifest', json.dumps({
        'name': title + '（3D）', 'short_name': title + ' 3D', 'start_url': './', 'scope': './', 'display': 'standalone',
        'background_color': '#05040d', 'theme_color': '#05040d',
        'icons': [{'src': im + 'icon-%d.png' % n, 'sizes': '%dx%d' % (n, n), 'type': 'image/png'} for n in (180, 512)]}, ensure_ascii=False))


def main():
    t = read('tana/index.html')
    a, b = t.index('const APPS = ['), t.index('\n];', t.index('const APPS = ['))
    apps = t[a:b]
    names = re.findall(r"^\s+\['\.\./([\w/-]*?)/?',", apps, re.M)
    for n in names:
        page(n, '3d/' + (n or 'sandai'))
    # 3D動画棚
    apps3 = re.sub(r"^(\s+\[')\.\./([\w/-]*?)/?',", lambda m: "%s../3d/%s/'," % (m.group(1), m.group(2) or 'sandai'), apps, flags=re.M)
    apps3 = apps3.replace('のドット絵', 'の3D動画')
    s = t[:a] + apps3 + t[b:]
    s = s.replace('動画棚', '3D動画棚')
    for k in ('tanaSeen', 'tanaHidden', 'tanaOrder', 'tanaCont'):   # 覚えておく場所を、元の動画棚と分ける
        s = s.replace("'%s'" % k, "'%s'" % k.replace('tana', 'tana3d'))
    s = one(s, 'ドット絵の動画を えらんで再生', '3Dの動画を えらんで再生', '棚')
    s = s.replace('tana.webmanifest?v=1', 'tana-3d.webmanifest?v=1')
    s = s.replace("'icon-180.png';", "'icon-180.png?v=%d';" % ICON_V)
    s = s.replace('image-rendering: pixelated; ', '').replace(' image-rendering: pixelated;', '')
    s = s.replace('family=DotGothic16&display=swap', 'family=M+PLUS+Rounded+1c:wght@500;700&display=swap')
    s = s.replace('font-family: "DotGothic16", sans-serif;', 'font-family: "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif; font-weight: 500;')
    s = one(s, '<div>声<em>4人</em></div>', '<div>声<em>18人</em></div>', '棚')
    s = one(s, '<!doctype html>', '<!doctype html>\n<!-- rittai/tsukuru.py が動画棚（tana/）から作ったページ。直すときは tana/ か rittai/tsukuru.py を直して、作り直す -->', '棚')
    write('tana-3d/index.html', s)
    write('tana-3d/tana-3d.webmanifest', json.dumps({
        'name': '3D動画棚', 'short_name': '3D動画棚', 'start_url': './', 'scope': '../', 'display': 'standalone',
        'background_color': '#05040d', 'theme_color': '#05040d',
        'icons': [{'src': 'icon-%d.png' % n, 'sizes': '%dx%d' % (n, n), 'type': 'image/png'} for n in (180, 512)]}, ensure_ascii=False))
    print('3D版のページ：%d、3D動画棚：1' % len(names))


main()
