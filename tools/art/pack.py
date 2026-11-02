# Crops the raw renders, builds bloom layers, packs atlases and writes assets/atlas.json. Run with system python.
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'out')
ASSETS = os.path.join(ROOT, '..', '..', 'assets')
ART_SCALE = 3  # sprite pixels per game pixel at zoom 1
MAX_W = 4096
os.makedirs(ASSETS, exist_ok=True)
meta = json.load(open(os.path.join(OUT, 'meta.json')))


def crop(img, ax, ay, pad=2):
    """Trims transparent margins; returns the crop and the anchor inside it."""
    box = img.getchannel('A').getbbox()
    if not box:
        return None
    l, t, r, b = max(0, box[0] - pad), max(0, box[1] - pad), min(img.width, box[2] + pad), min(img.height, box[3] + pad)
    return img.crop((l, t, r, b)), ax - l, ay - t


def glow_alpha(img):
    """Emission renders are opaque black where nothing glows: turn brightness into alpha for additive drawing."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    lum = a.max(axis=2)
    # AgX washes bright emission toward white, so push the color back out before it is added over the sprite
    grey = a.mean(axis=2, keepdims=True)
    a = grey + (a - grey) * 2.1
    lum[lum < 10] = 0
    out = np.dstack([a, lum]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def shelf_pack(items, path, quality=88, alpha_q=90):
    """items: list of (name, image, scale, ax, ay). Writes an atlas and returns its frame table."""
    items = sorted(items, key=lambda i: -i[1].height)
    x = y = row = 0
    W = MAX_W
    frames, placed = {}, []
    for name, im, s, ax, ay in items:
        if x + im.width + 2 > W:
            x, y, row = 0, y + row + 2, 0
        placed.append((im, x, y))
        frames[name] = [x, y, im.width, im.height, round(ax, 2), round(ay, 2), s]
        x += im.width + 2
        row = max(row, im.height)
    H = y + row
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for im, px, py in placed:
        atlas.paste(im, (px, py))
    atlas.save(os.path.join(ASSETS, path), quality=quality, alpha_quality=alpha_q, method=6)
    print(path, f'{W}x{H}', len(frames), 'frames', os.path.getsize(os.path.join(ASSETS, path)) // 1024, 'KB')
    return frames


props, people = [], []
for key, m in meta.items():
    ax, ay = m['anchor']
    if key == 'room':
        continue
    p = os.path.join(OUT, key + '.png')
    if os.path.exists(p):  # a person frame
        c = crop(Image.open(p).convert('RGBA'), ax, ay)
        if c:
            people.append((key, c[0], ART_SCALE, c[1], c[2]))
        continue
    beauty = os.path.join(OUT, key + '__beauty.png')
    if not os.path.exists(beauty):
        print('missing', key)
        continue
    c = crop(Image.open(beauty).convert('RGBA'), ax, ay)
    props.append((key, c[0], ART_SCALE, c[1], c[2]))
    half = ART_SCALE / 2
    sh = Image.open(os.path.join(OUT, key + '__shadow.png')).convert('RGBA')
    # the catcher leaves a faint veil over the whole frame; lift it out so crop edges never show
    sa = np.asarray(sh.getchannel('A')).astype(np.float32)
    floor = np.percentile(sa[:12, :12], 90) + 6
    sa = np.clip((sa - floor) / (255 - floor), 0, 1) * 255
    sh.putalpha(Image.fromarray(sa.astype(np.uint8)))
    sc = crop(sh, ax / 2, ay / 2, 4)
    if sc:
        props.append((key + '#shadow', sc[0], half, sc[1], sc[2]))
    g = glow_alpha(Image.open(os.path.join(OUT, key + '__glow.png')).convert('RGBA'))
    gc = crop(g, ax / 2, ay / 2, 2)
    if gc:
        # the bloom is the glow blurred wide, at a quarter of sprite resolution
        pad = 26
        wide = Image.new('RGBA', (g.width + pad * 2, g.height + pad * 2), (0, 0, 0, 0))
        wide.paste(g, (pad, pad))
        small = wide.resize((wide.width // 2, wide.height // 2), Image.BILINEAR)
        bl = small.filter(ImageFilter.GaussianBlur(5))
        bc = crop(bl, (ax / 2 + pad) / 2, (ay / 2 + pad) / 2, 0)
        props.append((key + '#glow', gc[0], half, gc[1], gc[2]))
        if bc:
            props.append((key + '#bloom', bc[0], half / 2, bc[1], bc[2]))

table = {'props': shelf_pack(props, 'props.webp'), 'people': shelf_pack(people, 'people.webp', 94, 95)}

# room bake: stored whole, with its own scale
r = meta.get('room')
if r and os.path.exists(os.path.join(OUT, 'room.png')):
    room = Image.open(os.path.join(OUT, 'room.png')).convert('RGBA')
    c = crop(room, *r['anchor'])
    c[0].save(os.path.join(ASSETS, 'room.webp'), quality=90, alpha_quality=95, method=6)
    ppu_game = 64 / 2 ** .5
    table['room'] = {'ax': round(c[1], 2), 'ay': round(c[2], 2), 'scale': r['ppu'] / ppu_game, 'w': c[0].width, 'h': c[0].height}
    print('room', c[0].size, os.path.getsize(os.path.join(ASSETS, 'room.webp')) // 1024, 'KB')

if os.path.exists(os.path.join(OUT, 'hero.png')):
    Image.open(os.path.join(OUT, 'hero.png')).convert('RGB').save(os.path.join(ASSETS, 'hero.webp'), quality=88, method=6)
    print('hero', os.path.getsize(os.path.join(ASSETS, 'hero.webp')) // 1024, 'KB')

for f in sorted(os.listdir(OUT)):
    if f.startswith('icon_') and f.endswith('.png'):
        im = Image.open(os.path.join(OUT, f)).convert('RGBA')
        im.save(os.path.join(ASSETS, f[:-4] + '.webp'), quality=90, alpha_quality=95, method=6)

with open(os.path.join(ASSETS, 'atlas.json'), 'w') as fh:
    json.dump(table, fh, separators=(',', ':'))
print('atlas.json', os.path.getsize(os.path.join(ASSETS, 'atlas.json')) // 1024, 'KB')
