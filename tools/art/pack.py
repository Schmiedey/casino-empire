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
    if key.startswith(('room', 'district')):  # the room and neighbourhood bakes are packed on their own below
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

# People at quality 84: not distinguishable from 94 at full size or on screen (they are drawn at a third to two
# thirds scale), and a third smaller. It is the largest file the game loads.
table = {'props': shelf_pack(props, 'props.webp'), 'people': shelf_pack(people, 'people.webp', 84, 90)}

# room bakes, one per casino (room, room_oasis, room_meridian): stored whole, each with its own scale
for key in sorted(k for k in meta if k.startswith('room') and not k.endswith('_mask')):
    r = meta[key]
    if not os.path.exists(os.path.join(OUT, key + '.png')):
        continue
    room = Image.open(os.path.join(OUT, key + '.png')).convert('RGBA')
    # the street runs off the left and bottom of the frame: fade those edges so it dissolves into the dark
    a = np.asarray(room.getchannel('A'), dtype=np.float32)
    h, w = a.shape
    ramp = lambda n, size: np.clip(np.arange(n, dtype=np.float32) / size, 0, 1)
    fade = np.minimum(ramp(w, w * 520 / 3881)[None, :], ramp(h, h * 420 / 2500)[::-1][:, None])
    room.putalpha(Image.fromarray((a * fade).astype(np.uint8)))
    c = crop(room, *r['anchor'])
    c[0].save(os.path.join(ASSETS, key + '.webp'), quality=90, alpha_quality=95, method=6)
    # the floor mask (render.py room ... mask): cut to exactly the same box, so it lines up pixel for pixel
    mp = os.path.join(OUT, key + '_mask.png')
    if os.path.exists(mp):
        bx = room.getchannel('A').getbbox()
        l, t = max(0, bx[0] - 2), max(0, bx[1] - 2)
        mask = Image.open(mp).convert('RGBA').crop((l, t, l + c[0].width, t + c[0].height))
        mask.save(os.path.join(ASSETS, key + '_mask.webp'), lossless=True, method=6)
    ppu_game = 64 / 2 ** .5
    table[key] = {'ax': round(c[1], 2), 'ay': round(c[2], 2), 'scale': r['ppu'] / ppu_game, 'w': c[0].width, 'h': c[0].height,
                  'mask': os.path.exists(mp)}
    print(key, c[0].size, os.path.getsize(os.path.join(ASSETS, key + '.webp')) // 1024, 'KB')

# The title screen (render.py title): the dusk key art, and the sign logo dark and lit. The lit sign gets
# its neon glow here: blurred, saturated copies of itself laid around the tubes, stored in the alpha.
def neon_glow(im, k=1.):
    a = np.asarray(im, dtype=np.float32) / 255
    al = a[..., 3:4]
    pre = a[..., :3] * al
    from PIL import ImageFilter, ImageEnhance
    sat = ImageEnhance.Color(Image.fromarray((pre * 255).astype(np.uint8), 'RGB')).enhance(2.4)
    halo = sum(np.asarray(sat.filter(ImageFilter.GaussianBlur(r * k)), dtype=np.float32) / 255 * w for r, w in ((10, .42), (28, .38), (64, .28)))
    out = pre + halo * (1 - al)                           # glow only around the sign: the letters themselves stay sharp
    peak = np.minimum(out.max(axis=2, keepdims=True), 1)
    alpha = np.clip(np.maximum(al, peak), 0, 1)
    col = np.clip(out / np.maximum(alpha, 1e-4), 0, 1)
    return Image.fromarray((np.dstack([col, alpha]) * 255).astype(np.uint8), 'RGBA')


# The neighbourhood (render.py district): a day bake and a night bake, cut to the same box so the game can cross-fade
# them exactly. The night one gets a soft bloom around its windows, signs and lamps.
def bloom(im):
    a = np.asarray(im, dtype=np.float32) / 255
    rgb, al = a[..., :3], a[..., 3:4]
    bright = np.clip((rgb.max(axis=2, keepdims=True) - .5) / .5, 0, 1) * rgb * al
    src = Image.fromarray((bright * 255).astype(np.uint8), 'RGB')
    halo = sum(np.asarray(src.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255 * w for r, w in ((3, .45), (10, .4), (28, .3)))
    out = rgb * al + halo
    alpha = np.clip(np.maximum(al, halo.max(axis=2, keepdims=True)), 0, 1)
    col = np.clip(out / np.maximum(alpha, 1e-4), 0, 1)
    return Image.fromarray((np.dstack([col, alpha]) * 255).astype(np.uint8), 'RGBA')


for key in sorted(k for k in meta if k.startswith('district')):
    r = meta[key]
    paths = [os.path.join(OUT, f'{key}_{kind}.png') for kind in ('day', 'night')]
    if not all(os.path.exists(p) for p in paths):
        continue
    day, night = Image.open(paths[0]).convert('RGBA'), bloom(Image.open(paths[1]).convert('RGBA'))
    boxes = [im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox() for im in (day, night)]
    l, t, rr, bb = min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)
    for kind, im in (('day', day), ('night', night)):
        im.crop((l, t, rr, bb)).save(os.path.join(ASSETS, f'{key}_{kind}.webp'), quality=78, alpha_quality=70, method=6)
    table[key] = {'ax': round(r['anchor'][0] - l, 2), 'ay': round(r['anchor'][1] - t, 2), 'scale': r['ppu'] / (64 / 2 ** .5),
                  'w': rr - l, 'h': bb - t, 'points': r['points']}
    print(key, (rr - l, bb - t), *(os.path.getsize(os.path.join(ASSETS, f'{key}_{k}.webp')) // 1024 for k in ('day', 'night')), 'KB')


LOGO_W = 1200
for state, name in (('off', 'logo_off'), ('a', 'logo_on_a'), ('b', 'logo_on_b')):
    src = os.path.join(OUT, f'logo_{state}.png')
    if not os.path.exists(src):
        continue
    im = Image.open(src).convert('RGBA')
    im = im.resize((LOGO_W, round(im.height * LOGO_W / im.width)), Image.LANCZOS)
    if state != 'off':
        im = neon_glow(im)
    im.save(os.path.join(ASSETS, name + '.webp'), quality=90, alpha_quality=92, method=6)
    print(name, im.size, os.path.getsize(os.path.join(ASSETS, name + '.webp')) // 1024, 'KB')
if os.path.exists(os.path.join(OUT, 'keyart.png')):
    Image.open(os.path.join(OUT, 'keyart.png')).convert('RGB').save(os.path.join(ASSETS, 'keyart.webp'), quality=86, method=6)
    print('keyart', os.path.getsize(os.path.join(ASSETS, 'keyart.webp')) // 1024, 'KB')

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
