# Generates the seamless carpet and wall-covering textures. Run with system python (needs numpy + Pillow).
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
os.makedirs(OUT, exist_ok=True)
N = 1024


def srgb(*c):
    return np.array(c, dtype=np.float32) / 255


# Each room has its own colourway of the same fan pattern: base, two fan tones, edge, heart.
COLOURWAYS = {
    'carpet': ((112, 24, 40), (124, 28, 44), (100, 20, 36), (168, 112, 66), (44, 84, 78)),          # main floor, oxblood
    'carpet_gold': ((122, 92, 30), (140, 106, 36), (108, 80, 26), (236, 206, 130), (110, 26, 40)),  # Gold Room
    'carpet_velvet': ((26, 38, 78), (32, 46, 92), (22, 32, 66), (176, 146, 84), (120, 30, 60)),     # Velvet Lounge
    'carpet_plum': ((52, 18, 46), (62, 22, 56), (44, 14, 38), (168, 112, 66), (30, 70, 70)),        # Showroom
    # The Oasis: desert modern
    'carpet_turq': ((22, 92, 96), (28, 108, 112), (18, 80, 84), (226, 150, 96), (200, 70, 60)),       # casino floor, turquoise and coral
    'carpet_sand': ((120, 84, 52), (136, 96, 60), (106, 72, 44), (230, 200, 150), (40, 90, 80)),     # sportsbook
    'carpet_salon': ((14, 64, 44), (18, 78, 54), (10, 54, 36), (220, 180, 100), (120, 30, 40)),      # high-limit salon
    # The Grand Meridian: midnight and silver
    'carpet_meridian': ((24, 30, 58), (30, 38, 70), (20, 24, 48), (196, 196, 210), (150, 40, 70)),   # casino floor
    'carpet_lobby': ((96, 70, 40), (110, 82, 48), (84, 60, 34), (240, 214, 150), (30, 60, 90)),      # hotel lobby
    'carpet_penthouse': ((16, 14, 16), (24, 20, 22), (12, 10, 12), (214, 170, 90), (110, 20, 30)),   # penthouse salon
}


def carpet(name='carpet'):
    """Deco fan carpet: overlapping gold-edged scallops, with a contrasting fleck at each fan's heart."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    base, a, b, edge, heart_c = COLOURWAYS[name]
    img = np.tile(srgb(*base), (N, N, 1))
    cells = 4
    fan_a, fan_b, gold, teal = srgb(*a), srgb(*b), srgb(*edge), srgb(*heart_c)
    # paint rows back to front so each row of scallops overlaps the one above it
    for row in range(cells * 2 + 2, -2, -1):
        cy = row / (cells * 2) + 1 / (cells * 2)
        for col in range(-1, cells + 2):
            cx = (col + (0.5 if row % 2 else 0)) / cells
            dx = (x - cx + .5) % 1 - .5
            dy = y - cy
            dy = (dy + .5) % 1 - .5
            r = np.sqrt(dx * dx + dy * dy) * cells
            a = np.arctan2(dx, -dy)
            inside = (r < .5) & (dy < 0)
            ribs = (np.cos(a * 18) > .55) & (r > .16)
            bands = ((r * 10).astype(int) % 2 == 0)
            c = np.where(bands[..., None], fan_a, fan_b)
            c = np.where(ribs[..., None], c * 1.1, c)
            img = np.where(inside[..., None], c, img)
            edge = inside & (r > .465)
            img = np.where(edge[..., None], gold, img)
            arc = inside & (r > .29) & (r < .31)
            img = np.where(arc[..., None], gold * .8, img)
            heart = inside & (r < .1)
            img = np.where(heart[..., None], teal, img)
    # woven pile noise so it reads as carpet rather than print
    rng = np.random.default_rng(3)
    grain = rng.normal(1, .055, (N, N, 1)).astype(np.float32)
    img = np.clip(img * grain, 0, 1)
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.png'))


WALLS = {'damask': ((30, 84, 76), (52, 118, 104)), 'damask_desert': ((150, 86, 58), (182, 112, 80)), 'damask_silver': ((40, 44, 70), (82, 88, 120))}


def damask(name='damask'):
    """Quiet tone-on-tone diamond lattice for the upper walls."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    base, line = (srgb(*c) for c in WALLS[name])
    u = (x * 6 + y * 3) % 1
    v = (x * 6 - y * 3) % 1
    lat = (np.abs(u - .5) < .02) | (np.abs(v - .5) < .02)
    du, dv = np.abs(u - .0 if False else ((u + .5) % 1) - .5), np.abs(((v + .5) % 1) - .5)
    dot = (du + dv) < .12
    img = np.where((lat | dot)[..., None], line, base)
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.png'))


def terrazzo(name, base, chips):
    """Poured terrazzo: a pale (or dark) ground scattered with stone chips, and brass divider strips."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    rng = np.random.default_rng(11)
    img = np.tile(srgb(*base), (N, N, 1)) * rng.normal(1, .03, (N, N, 1)).astype(np.float32)
    for k in range(900):
        cx, cy, r = rng.random(), rng.random(), rng.uniform(.002, .007)
        d = ((x - cx + .5) % 1 - .5) ** 2 + ((y - cy + .5) % 1 - .5) ** 2 * rng.uniform(.6, 1.6)
        img = np.where((d < r * r)[..., None], srgb(*chips[k % len(chips)]), img)
    strip = ((x * 2) % 1 < .006) | ((y * 2) % 1 < .006)
    img = np.where(strip[..., None], srgb(190, 150, 80), img)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.png'))


def pavement():
    """Poured sidewalk: pale slabs with dark joints every quarter."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    rng = np.random.default_rng(5)
    img = np.tile(srgb(214, 208, 198), (N, N, 1)) * rng.normal(1, .04, (N, N, 1)).astype(np.float32)
    joint = ((x * 4) % 1 < .012) | ((y * 4) % 1 < .012)
    img = np.where(joint[..., None], srgb(96, 88, 78), img)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'pavement.png'))


def asphalt():
    """Night asphalt with fine aggregate."""
    rng = np.random.default_rng(9)
    img = np.tile(srgb(40, 40, 46), (N, N, 1)) * rng.normal(1, .12, (N, N, 1)).astype(np.float32)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'asphalt.png'))



# ---- the modern resort look (CE_LOOK: a clean and bright, b bold colour, c luxe) ------------------------
LOOK = os.environ.get('CE_LOOK', 'a')
# Per room: base, big shape colour, second shape colour, accent dots, fine line.
MODERN = {
    'carpet': ((44, 30, 120), (232, 40, 140), (30, 200, 215), (255, 200, 60), (255, 255, 255)),        # main floor: indigo, magenta, teal
    'carpet_gold': ((205, 150, 45), (255, 222, 120), (160, 50, 150), (255, 255, 255), (120, 60, 20)),  # Gold Room
    'carpet_velvet': ((110, 30, 150), (255, 90, 175), (80, 215, 255), (255, 205, 80), (255, 255, 255)),  # Velvet Lounge
    'carpet_plum': ((190, 20, 75), (255, 180, 60), (255, 110, 170), (255, 255, 255), (60, 10, 40)),    # Showroom
    'carpet_turq': ((20, 160, 170), (255, 120, 95), (255, 228, 120), (255, 255, 255), (10, 80, 90)),    # Oasis floor
    'carpet_sand': ((235, 195, 135), (40, 170, 165), (255, 115, 90), (255, 255, 255), (150, 100, 50)),  # sportsbook
    'carpet_salon': ((15, 120, 85), (255, 205, 90), (240, 240, 230), (255, 120, 160), (5, 60, 40)),     # high-limit salon
    'carpet_meridian': ((70, 30, 140), (255, 200, 70), (90, 220, 255), (255, 100, 190), (255, 255, 255)),  # Meridian floor
    'carpet_lobby': ((240, 220, 185), (190, 145, 60), (130, 70, 170), (255, 255, 255), (150, 110, 60)), # hotel lobby
    'carpet_penthouse': ((24, 20, 30), (230, 180, 70), (190, 40, 100), (255, 255, 255), (120, 90, 40)), # penthouse
}
MODERN_WALLS = {
    'a': {'damask': ((236, 233, 228), (214, 196, 160)), 'damask_desert': ((246, 228, 208), (232, 190, 150)), 'damask_silver': ((226, 226, 240), (190, 190, 222))},
    'b': {'damask': ((205, 185, 245), (170, 140, 225)), 'damask_desert': ((255, 196, 175), (240, 150, 130)), 'damask_silver': ((175, 232, 238), (120, 200, 212))},
    'c': {'damask': ((26, 24, 30), (160, 125, 60)), 'damask_desert': ((42, 32, 28), (175, 132, 70)), 'damask_silver': ((22, 22, 32), (150, 150, 175))},
}


def look_colours(c):
    """Shift a room's colourway for the chosen look: bolder for b, darker jewel tones with gold for c."""
    base, a, b, dot, line = [np.array(x, dtype=np.float32) for x in c]
    if LOOK == 'b':
        base, a = a * .85, base * .6 + a * .4      # the bright colour becomes the ground
    elif LOOK == 'c':
        base, a, line = base * .35, np.array((230, 180, 70), np.float32), np.array((230, 180, 70), np.float32)
    return [tuple(np.clip(x, 0, 255)) for x in (base, a, b, dot, line)]


def modern_carpet(name):
    """A resort carpet: a few big rings and discs on a strong ground, some confetti dots and fine arcs.
    Kept calm enough that the games on it read first.
    Seamless: every shape wraps at the tile edges."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    base, ca, cb, dot, line = (srgb(*c) for c in look_colours(MODERN[name]))
    img = np.tile(base, (N, N, 1))
    rng = np.random.default_rng(sum(map(ord, name)))
    wrap = lambda d: (d + .5) % 1 - .5
    for k in range(8):                                      # a few big rings and discs, in two colours
        cx, cy, r = rng.random(), rng.random(), rng.uniform(.12, .24)
        d = np.sqrt(wrap(x - cx) ** 2 + wrap(y - cy) ** 2)
        col = ca if k % 2 else cb
        if k % 3 == 0:
            img = np.where((d < r)[..., None], col, img)
            img = np.where(((d < r * .55) & (d > r * .45))[..., None], line, img)
        else:
            img = np.where(((d < r) & (d > r * .72))[..., None], col, img)
    for k in range(4):                                      # fine sweeping arcs
        cx, cy, r = rng.random(), rng.random(), rng.uniform(.15, .35)
        d = np.sqrt(wrap(x - cx) ** 2 + wrap(y - cy) ** 2)
        img = np.where((np.abs(d - r) < .0035)[..., None], line, img)
    for k in range(70):                                     # confetti dots
        cx, cy, r = rng.random(), rng.random(), rng.uniform(.004, .009)
        d = wrap(x - cx) ** 2 + wrap(y - cy) ** 2
        img = np.where((d < r * r)[..., None], dot if k % 3 else ca, img)
    grain = rng.normal(1, .035, (N, N, 1)).astype(np.float32)  # pile, so it reads as carpet
    img = np.clip(img * grain, 0, 1)
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.png'))

if __name__ == '__main__':
    for name in MODERN:
        modern_carpet(name)
    WALLS.update(MODERN_WALLS[LOOK])
    pavement()
    asphalt()
    for name in WALLS:
        damask(name)
    terrazzo('terrazzo', (226, 216, 196), [(180, 90, 70), (60, 120, 120), (120, 110, 100), (240, 240, 235)])
    terrazzo('terrazzo_dark', (26, 24, 30), [(120, 40, 140), (40, 110, 160), (90, 90, 100), (200, 190, 170)])
    print('textures written')
