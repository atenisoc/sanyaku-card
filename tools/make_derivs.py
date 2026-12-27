#!/usr/bin/env python3
"""ui/art(512px) から ui/art_md(320px)・ui/art_th(192px)を作り直す。絵を差し替えたら実行する。
使い方: python3 tools/make_derivs.py   (新しい/無いものだけ作る。 --all で全部作り直し)"""
import os, sys
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ui')
src = os.path.join(root, 'art')
specs = [('art_md', 320, 74), ('art_th', 192, 72)]
force = '--all' in sys.argv
n = 0
for d, px, q in specs:
    os.makedirs(os.path.join(root, d), exist_ok=True)
    for f in sorted(os.listdir(src)):
        if not f.endswith('.webp'): continue
        s, o = os.path.join(src, f), os.path.join(root, d, f)
        if not force and os.path.exists(o) and os.path.getmtime(o) >= os.path.getmtime(s): continue
        im = Image.open(s).convert('RGBA' if 'A' in Image.open(s).getbands() else 'RGB')
        w, h = im.size; k = px / max(w, h)
        if k < 1: im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
        im.save(o, 'WEBP', quality=q, method=6); n += 1
print('作成/更新:', n)
