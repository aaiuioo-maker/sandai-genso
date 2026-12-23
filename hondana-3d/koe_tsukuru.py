#!/usr/bin/env python3
"""3D講話の本棚で「足した文」（台本の + の行）の声を作るスクリプト。

元の本の声（hondana/yomi/）はそのまま使うので、ここでは作らない。
読む文は koe/list.json（tsukuru.py が書く）。声の作り方と7人の順番は hondana/yomi_tsukuru.py と同じ。
AivisSpeech を起動しておいてから動かす。もうあるファイルは作らない。終わったら tsukuru.py をもう一度動かす。
"""
import json, os, re, subprocess, sys, tempfile, urllib.parse, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'hondana')); sys.dont_write_bytecode = True
from yomi_tsukuru import BASE, VOICES, mean_db, post, ref_db, style_id
SUJI = dict(zip('0123456789', 'ゼロ イチ ニー サン ヨン ゴー ロク ナナ ハチ キュー'.split()))

def yomi(t):
    """電話番号は1字ずつ、○は「まる」と読む。"""
    t = re.sub(r'0\d{2,3}-\d{3}-\d{3,4}', lambda m: '、'.join(''.join(SUJI[c] for c in p) for p in m[0].split('-')), t)
    return t.replace('○', 'まる').replace('AivisSpeech', '')

def main():
    L = json.load(open(os.path.join(HERE, 'koe', 'list.json'), encoding='utf-8'))
    sp = json.loads(urllib.request.urlopen(BASE + '/speakers', timeout=30).read())
    sid = [style_id(sp, n) for _, n in VOICES]; tgt = [ref_db(f) for f, _ in VOICES]; made = 0
    for k, f, t, v in L:
        out = os.path.join(HERE, 'koe', k, f + '.mp3')
        if os.path.exists(out): continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        q = json.loads(post(BASE + '/audio_query?' + urllib.parse.urlencode({'text': yomi(t), 'speaker': sid[v]}))); q['prePhonemeLength'] = .1; q['postPhonemeLength'] = .3
        wav = post(BASE + '/synthesis?' + urllib.parse.urlencode({'speaker': sid[v]}), json.dumps(q).encode())
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as w: w.write(wav); tmp = w.name
        now = mean_db(tmp); gain = tgt[v] - now if now is not None and tgt[v] is not None else 0
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.1f}dB', '-ac', '1', '-ar', '24000', '-b:a', '48k', out + '.part.mp3'], check=True)
        os.replace(out + '.part.mp3', out); os.unlink(tmp); made += 1
        if made % 20 == 0: print(made, flush=True)
    print(f'作ったファイル：{made}個（全部で{len(L)}）', flush=True)
main()
