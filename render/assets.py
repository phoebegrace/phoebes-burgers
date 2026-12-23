"""Turns the raw renders into the site's pictures and data.  python3 render/assets.py raw docs"""
import sys, os, json
from PIL import Image
raw, docs = sys.argv[1], sys.argv[2]
for d in ('img/l', 'img/t', 'img/s'): os.makedirs(f'{docs}/{d}', exist_ok=True)
meta = json.load(open(f'{raw}/layers.json')); box = {}; rise = {}
for name, r in meta['rise'].items():
    p = f'{raw}/{name}.png'
    if not os.path.exists(p): print('missing layer', name); continue
    im = Image.open(p).convert('RGBA'); W, H = im.size
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    box[name] = [round(x0 / W, 4), round(y0 / H, 4), round(x1 / W, 4), round(y1 / H, 4)]
    rise[name] = round(r * meta['cos'] / meta['span'], 5)          # how far the next layer moves up, as a share of the picture's width
    im.save(f'{docs}/img/l/{name}.webp', quality=88, method=5)
    pad = 14; t = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad))); t.thumbnail((240, 240), Image.LANCZOS); t.save(f'{docs}/img/t/{name}.webp', quality=86, method=5)
for name in ('fries', 'kamote', 'soda', 'tea', 'cola'):
    p = f'{raw}/{name}.png'
    if not os.path.exists(p): print('missing side', name); continue
    im = Image.open(p).convert('RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    im = im.crop((max(0, b[0] - 10), max(0, b[1] - 10), min(im.width, b[2] + 10), min(im.height, b[3] + 10))); im.thumbnail((460, 460), Image.LANCZOS); im.save(f'{docs}/img/s/{name}.webp', quality=88, method=5)
if os.path.exists(f'{raw}/hero.png'): Image.open(f'{raw}/hero.png').convert('RGB').save(f'{docs}/img/hero.jpg', quality=88, optimize=True, progressive=True)
else: print('missing hero')
if os.path.exists(f'{raw}/combo.png'): Image.open(f'{raw}/combo.png').convert('RGB').save(f'{docs}/img/combo.jpg', quality=88, optimize=True, progressive=True)
open(f'{docs}/data.js', 'w').write('// made by render/assets.py: how the ingredient pictures stack\nconst STACK = ' + json.dumps({'rise': rise, 'box': box}) + ';\n')
print(len(box), 'layers', {k: v for k, v in list(rise.items())[:4]})
