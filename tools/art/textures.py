# Generates the seamless carpet and wall-covering textures. Run with system python (needs numpy + Pillow).
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
os.makedirs(OUT, exist_ok=True)
N = 1024


def srgb(*c):
    return np.array(c, dtype=np.float32) / 255


def carpet():
    """Deco fan carpet: overlapping gold-edged scallops on oxblood, with a teal fleck at each fan's heart."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    img = np.tile(srgb(112, 24, 40), (N, N, 1))
    cells = 4
    fan_a, fan_b, gold, teal = srgb(124, 28, 44), srgb(100, 20, 36), srgb(168, 112, 66), srgb(44, 84, 78)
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
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, 'carpet.png'))


def damask():
    """Quiet tone-on-tone diamond lattice for the upper walls."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    base, line = srgb(30, 84, 76), srgb(52, 118, 104)
    u = (x * 6 + y * 3) % 1
    v = (x * 6 - y * 3) % 1
    lat = (np.abs(u - .5) < .02) | (np.abs(v - .5) < .02)
    du, dv = np.abs(u - .0 if False else ((u + .5) % 1) - .5), np.abs(((v + .5) % 1) - .5)
    dot = (du + dv) < .12
    img = np.where((lat | dot)[..., None], line, base)
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, 'damask.png'))


if __name__ == '__main__':
    carpet()
    damask()
    print('textures written')
