"""カード画像の変換: 生成した画像(PNG/JPG/WEBP, 正方形1024)を、周囲3%をトリミングして512pxのwebpにし、ui/art/<カードID>.webp へ置く。
   python3 tools/make_art.py <入力dir(art_src)> [出力dir=ui/art]      ファイル名(拡張子を除く)がカードID。例: art_src/mcore.png → ui/art/mcore.webp"""
import sys, os
from PIL import Image
src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ui', 'art')
os.makedirs(out, exist_ok=True); n = 0
for f in sorted(os.listdir(src)):
    base, ext = os.path.splitext(f)
    if ext.lower() not in ('.png', '.jpg', '.jpeg', '.webp'): continue
    im = Image.open(os.path.join(src, f)).convert('RGB'); w, h = im.size; m = int(min(w, h) * 0.03)
    im = im.crop((m, m, w - m, h - m)).resize((512, 512), Image.LANCZOS); im.save(os.path.join(out, base + '.webp'), 'WEBP', quality=85); n += 1; print(base, '->', os.path.join(out, base + '.webp'))
print(n, '枚変換')
