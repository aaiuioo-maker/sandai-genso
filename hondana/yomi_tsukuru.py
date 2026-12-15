#!/usr/bin/env python3
"""講話の本棚の「🔊 読み上げ」の声（hondana/yomi/<本の名前>/NNN.mp3）を作るスクリプト。

読む文の一覧は yomi/<本の名前>/list.json（本のページから、見えている段落を上から順に取り出したもの）。
段落ごとに AivisSpeech の7人で順番に読む：まお→まい→コハク→中2→るな→花音→桜音
（index.html の YOMI_NAMES と同じ順番。NNN を 7 で割ったあまりがその人）。

  python yomi_tsukuru.py                # 全部作る（もうあるファイルは作らない）
  python yomi_tsukuru.py okareta tou    # その本だけ
  python yomi_tsukuru.py --yarinaoshi   # 作り直す

AivisSpeech（http://127.0.0.1:10101）を起動しておいてから動かす。
音量は、動画の見本（omakase/）の同じ人の声の平均音量にそろえる。
本の文を書きかえたら、ページから list.json を取り直して、その本を --yarinaoshi で作り直し、
index.html の YOMI_V を 1 つ増やす。
"""
import json, os, re, subprocess, sys, tempfile, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
YOMI = os.path.join(HERE, 'yomi')
REF = os.path.join(ROOT, 'omakase')
BASE = 'http://127.0.0.1:10101'

# [見本のフォルダ, AivisSpeech での名前]（この順番で読む）
VOICES = [['koe-mao', 'まお'], ['koe-mai', 'まい'], ['koe-kohaku', 'コハク'], ['koe-chuni', '中2'],
          ['koe-runa', 'るな'], ['koe-kanon', '花音'], ['koe-sakurane', '桜音']]


def post(url, body=b''):
    req = urllib.request.Request(url, data=body, method='POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=600) as r:
        return r.read()


def mean_db(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = re.search(r'mean_volume: (-?[\d.]+) dB', out)
    return float(m.group(1)) if m else None


def ref_db(folder):
    d = os.path.join(REF, folder)
    vals = [v for v in (mean_db(os.path.join(d, f)) for f in sorted(os.listdir(d)) if f.endswith('.mp3')) if v is not None]
    return sum(vals) / len(vals) if vals else None


def style_id(speakers, name):
    for s in speakers:
        if s['name'] == name or s['name'].startswith(name):
            st = next((x for x in s['styles'] if x['name'] == 'ノーマル'), s['styles'][0])
            return st['id']
    raise SystemExit(f'AivisSpeech に「{name}」が入っていない')


def main():
    args = sys.argv[1:]
    redo = '--yarinaoshi' in args
    only = [a for a in args if not a.startswith('--')]
    speakers = json.loads(urllib.request.urlopen(BASE + '/speakers', timeout=30).read())
    sids = [style_id(speakers, n) for _, n in VOICES]
    targets = [ref_db(f) for f, _ in VOICES]
    print('見本の音量：', ', '.join(f'{n} {t:.1f}dB' for (_, n), t in zip(VOICES, targets)), flush=True)
    made = 0
    for key in sorted(os.listdir(YOMI)):
        if only and key not in only:
            continue
        lp = os.path.join(YOMI, key, 'list.json')
        if not os.path.exists(lp):
            continue
        texts = json.load(open(lp, encoding='utf-8'))
        for n, text in enumerate(texts):
            out = os.path.join(YOMI, key, f'{n:03d}.mp3')
            if os.path.exists(out) and not redo:
                continue
            v = n % len(VOICES)
            q = json.loads(post(BASE + '/audio_query?' + urllib.parse.urlencode({'text': text, 'speaker': sids[v]})))
            q['prePhonemeLength'] = 0.1
            q['postPhonemeLength'] = 0.3
            wav = post(BASE + '/synthesis?' + urllib.parse.urlencode({'speaker': sids[v]}), json.dumps(q).encode())
            with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
                f.write(wav)
                tmp = f.name
            now = mean_db(tmp)
            gain = (targets[v] - now) if (now is not None and targets[v] is not None) else 0.0
            part = out + '.part.mp3'
            subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.1f}dB',
                            '-ac', '1', '-ar', '24000', '-b:a', '48k', part], check=True)
            os.replace(part, out)
            os.unlink(tmp)
            made += 1
        print(f'{key}: できた（{len(texts)}段落）', flush=True)
    print(f'作ったファイル：{made}個', flush=True)


if __name__ == '__main__':
    main()
