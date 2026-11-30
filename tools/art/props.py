# 3D models for every placeable object. Units are tiles; each model faces -Y at rot 0 and is centered on its footprint.
import math, random
from common import mat, box, cyl, sph, prism, tube, text, oval, ring, palette


def roof(w, d, z, inset, P):
    """Top of a booth seen from the iso camera: leather inlay inside a brass border."""
    box(w - .12, d - .12, .012, z=z, m=inset, bevel=0)
    tube([(-w / 2 + .06, -d / 2 + .06, z + .012), (w / 2 - .06, -d / 2 + .06, z + .012), (w / 2 - .06, d / 2 - .06, z + .012), (-w / 2 + .06, d / 2 - .06, z + .012)], .012, P['brass'], closed=True, res=1)
    cyl(.2, .02, z=z + .012, m=P['brass'], seg=8)
    cyl(.14, .04, z=z + .03, m=P['brass_dk'], r2=.1, seg=8)


def chip_stack(x, y, z, n, m):
    edge = mat('chip_edge', (.8, .78, .72), .4)
    for i in range(n):
        cyl(.052, .016, x, y, z + i * .018, m if i % 3 else edge, seg=20)


def chips_of():
    return [mat('c_red', (.5, .02, .02), .35), mat('c_blue', (.02, .07, .4), .35), mat('c_blk', (.01, .01, .012), .35), mat('c_gold', (.75, .5, .06), .35)]


def slot(accent, body, gem=False):
    P = palette()
    glow = mat(f'glow{accent}', accent, .3, emit=accent, power=.8)
    b = mat(f'body{body}', body, .22, .35, clear=.8)
    box(.68, .58, .08, z=0, m=P['brass_dk'])
    box(.62, .52, .56, z=.08, m=b, bevel=.03)
    box(.64, .28, .05, y=-.2, z=.62, m=P['walnut'], bevel=.015)  # button deck
    for i, c in enumerate([(1, .2, .1), (1, .75, .1), (.2, 1, .3)]):
        cyl(.03, .018, -.14 + i * .14, -.25, .67, mat(f'btn{i}', c, .2, emit=c, power=4.), seg=16)
    box(.62, .44, .46, y=.03, z=.62, m=b, bevel=.03)
    box(.5, .02, .28, y=-.195, z=.74, m=P['black'], bevel=.004)
    win = mat('reelface', (.9, .88, .8), .4, emit=(1, .95, .85), power=.45)
    seven = mat('seven', (.6, .02, .02), .4)
    for i in range(3):
        box(.135, .01, .22, -.155 + i * .155, -.208, .77, win, bevel=0)
        text('7', .17, -.155 + i * .155, -.215, .88, seven, depth=.002)
    box(.5, .02, .04, y=-.205, z=.7, m=glow, bevel=0)
    # marquee head with bulbs
    cyl(.31, .42, y=-.18, z=1.08, m=b, rot=(-math.pi / 2, 0, 0), seg=40)
    box(.62, .42, .1, y=.03, z=1.02, m=b, bevel=0)
    cyl(.24, .02, y=-.195, z=1.08, m=glow, rot=(math.pi / 2, 0, 0), seg=40)
    for i in range(9):
        a = math.pi * i / 8
        sph(.018, .275 * math.cos(a), -.2, 1.08 + .275 * math.sin(a), P['bulb'], seg=10)
    box(.62, .02, .05, y=-.17, z=.96, m=P['brass'], bevel=0)
    tube([(.33, 0, .62), (.37, 0, .66), (.37, -.04, .9)], .012, P['chrome'])
    sph(.035, .37, -.04, .92, P['red'], seg=16)
    box(.3, .08, .05, y=-.26, z=.3, m=P['brass_dk'], bevel=.01)  # coin tray
    if gem:
        ice = mat('ice', (.4, .8, 1), .05, emit=(.5, .85, 1), power=3.)
        sph(.09, 0, -.05, 1.46, ice, sc=(1, 1, 1.3), seg=5)


def felt_table(w, h, felt, seats, trim=None, chips=6, shoe=True):
    P = palette()
    a, b = w / 2 - .06, h / 2 - .06
    trim = trim or P['brass']
    for x, y in ((0, -b * .45), (0, b * .45)):
        cyl(.1, .06, x, y, 0, P['brass_dk'], r2=.08)
        cyl(.06, .3, x, y, .03, P['walnut_dk'])
    prism(oval(a, b), .3, .4, P['walnut'], .012)
    prism(oval(a - .1, b - .1), .4, .425, felt)
    out = oval(a - .02, b - .02)
    tube([(x, y, .44) for x, y in out], .075, P['leather'], closed=True, res=3)
    tube([(x, y, .35) for x, y in out], .018, trim, closed=True, res=2)
    tube([(x, y, .428) for x, y in oval(a * .62, b * .62)], .006, trim, closed=True, res=1)
    cols = chips_of()
    random.seed(int(w * 10 + h + seats))
    for i in range(seats):
        t = 2 * math.pi * i / seats + .4
        rx, ry = (a - .3) * math.cos(t), (b - .3) * math.sin(t)
        ring(rx, ry, .428, .085, .005, trim, 24)
        chip_stack(rx, ry, .427, random.randint(2, 5), cols[i % 4])
    for i in range(chips):
        chip_stack(-.28 + (i % 3) * .13, .1 * (i // 3) - .05, .427, 3 + i % 4, cols[i % 4])
    if shoe:
        box(.14, .22, .08, .3, .1, .427, P['black'], bevel=.01, rot=(0, 0, .3))
        for i in range(3):
            box(.11, .16, .004, -.1 + i * .15, -.28, .428, P['white'], bevel=0, rot=(0, 0, .2 * i))


def roulette():
    P = palette()
    w, h = 2, 3
    a, b = w / 2 - .06, h / 2 - .06
    felt = mat('felt_green', (.012, .16, .08), .9)
    for y in (-.9, 0, .9):
        cyl(.06, .3, 0, y, .02, P['walnut_dk'])
    prism(oval(a, b, 5), .3, .4, P['walnut'], .012)
    prism(oval(a - .08, b - .08, 5), .4, .425, felt)
    tube([(x, y, .435) for x, y in oval(a - .02, b - .02, 5)], .07, P['leather'], closed=True, res=3)
    # number layout on the near half
    red, blk = mat('l_red', (.42, .02, .02), .7), mat('l_blk', (.012, .012, .012), .7)
    for i in range(2):
        for j in range(6):
            box(.3, .22, .004, -.17 + i * .34, -1.1 + j * .25, .426, red if (i + j) % 2 else blk, bevel=0)
    tube([(-.36, -1.25, .432), (.36, -1.25, .432), (.36, .28, .432), (-.36, .28, .432)], .006, P['brass'], closed=True, res=1)
    # wheel on the far half
    cx, cy = 0, .78
    cyl(.58, .08, cx, cy, .42, P['walnut'], r2=.56, seg=64)
    cyl(.5, .012, cx, cy, .5, P['brass'], seg=64)
    n = 18
    for k in range(n):
        t0, t1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        out = [(cx, cy)] + [(cx + .45 * math.cos(t0 + (t1 - t0) * s / 4), cy + .45 * math.sin(t0 + (t1 - t0) * s / 4)) for s in range(5)]
        pocket = mat('p_green', (.02, .3, .1), .4) if k == 0 else (red if k % 2 else blk)
        prism(out, .51, .52, pocket)
    cyl(.17, .05, cx, cy, .52, P['brass'], r2=.05, seg=32)
    tube([(cx - .13, cy, .59), (cx + .13, cy, .59)], .012, P['brass'])
    tube([(cx, cy - .13, .59), (cx, cy + .13, .59)], .012, P['brass'])
    cyl(.018, .09, cx, cy, .55, P['brass'], seg=12)
    sph(.024, cx + .36, cy - .12, .54, P['white'], seg=12)
    cols = chips_of()
    for i, (x, y) in enumerate([(-.17, -.7), (.17, -.45), (-.17, -.2), (.17, -.95), (.55, -.3), (-.55, -.3)]):
        chip_stack(x, y, .427, 2 + i % 4, cols[i % 4])


def card_fans(w, h, seats, n, gap, draw):
    """Calls draw(x, y, angle, k) for n pieces fanned in front of every seat of a felt_table."""
    a, b = w / 2 - .58, h / 2 - .58
    for i in range(seats):
        t = 2 * math.pi * i / seats + .4
        for k in range(n):
            off = (k - (n - 1) / 2) * gap
            draw(a * math.cos(t) - off * math.sin(t), b * math.sin(t) + off * math.cos(t), t + math.pi / 2, k)


def three_card():  # the $250 middle-tier table: royal blue felt, three cards to a hand
    P = palette()
    felt_table(2, 2, mat('felt_royal', (.012, .05, .32), .9), 5, shoe=False)
    back = mat('card_back', (.5, .02, .05), .5)
    card_fans(2, 2, 5, 3, .075, lambda x, y, r, k: box(.085, .13, .004, x, y, .428 + k * .003, P['white'], bevel=0, rot=(0, 0, r + (k - 1) * .28)))
    for k in range(3):  # the dealer's hand, face down
        box(.085, .13, .004, .2 + (k - 1) * .075, .2, .428 + k * .003, back, bevel=0, rot=(0, 0, (k - 1) * .28))


def pai_gow():  # the $300 middle-tier table: amber felt, black tiles, a brass dice cup
    P = palette()
    felt_table(2, 3, mat('felt_amber', (.5, .14, .01), .9), 6, shoe=False)
    tile = mat('tile_blk', (.012, .012, .016), .2, clear=1.)
    card_fans(2, 3, 6, 4, .075, lambda x, y, r, k: box(.06, .12, .03, x, y, .428, tile, bevel=.006, rot=(0, 0, r)))
    for k in range(8):  # the woodpile, two tiles high
        for lvl in range(2):
            box(.06, .12, .03, -.26 + k * .075, .32, .428 + lvl * .032, tile, bevel=.006)
    cyl(.06, .1, .22, -.16, .428, P['brass'], r2=.08, seg=24)
    for k in range(3):
        box(.04, .04, .04, .02 + k * .07, -.2 + (k % 2) * .06, .428, P['white'], bevel=.006, rot=(0, 0, .5 * k))


def bar():
    P = palette()
    box(1.92, .42, .62, y=-.1, m=P['walnut'], bevel=.02)
    for i in range(6):
        box(.26, .012, .44, -.8 + i * .32, -.312, .08, P['walnut_dk'], bevel=.004)
    box(2, .5, .05, y=-.1, z=.62, m=P['marble'], bevel=.012)
    tube([(-.95, -.36, .14), (.95, -.36, .14)], .016, P['brass'])
    for x in (-.8, -.27, .27, .8):
        tube([(x, -.32, .14), (x, -.36, .14)], .01, P['brass'])
    # backbar with a lit shelf of bottles
    box(1.92, .2, 1.26, y=.3, m=P['walnut_dk'], bevel=.01)
    lit = mat('backlight', (1, .75, .4), .4, emit=(1, .68, .32), power=.9)
    box(1.72, .012, .62, y=.195, z=.5, m=lit, bevel=0)
    box(1.76, .1, .02, y=.15, z=.72, m=P['brass'], bevel=0)
    box(1.76, .1, .02, y=.15, z=.5, m=P['brass'], bevel=0)
    colors = [(.4, .1, .02), (.02, .25, .1), (.5, .3, .03), (.03, .1, .3), (.35, .02, .15), (.6, .55, .4)]
    for row, z in enumerate((.52, .74)):
        for i in range(11):
            c = colors[(i * 3 + row) % 6]
            g = mat(f'bottle{c}', c, .08, clear=1.)
            x = -.78 + i * .156
            cyl(.03, .11, x, .15, z, g, seg=12)
            cyl(.012, .05, x, .15, z + .11, g, seg=8)
    glow = mat('barneon', (1, .35, .55), .3, emit=(1, .2, .45), power=6.)
    text('COCKTAILS', .13, 0, .19, 1.13, glow, depth=.006)
    for x in (-.55, 0, .55):
        cyl(.03, .012, x, -.16, .67, mat('coaster', (.2, .03, .03), .6), seg=12)
        cyl(.022, .07, x, -.16, .68, mat('tumbler', (.75, .45, .1), .1, clear=1.), seg=12)


def cage():
    P = palette()
    box(1.84, 1.84, .56, m=P['walnut'], bevel=.02)
    box(1.92, 1.92, .05, z=.56, m=P['marble'], bevel=.012)
    n = 13
    for i in range(n):
        u = -.88 + i * 1.76 / (n - 1)
        for x, y in ((u, -.9), (u, .9), (-.9, u), (.9, u)):
            cyl(.009, .66, x, y, .6, P['brass'], seg=8)
    for z in (.62, .94, 1.26):
        tube([(-.9, -.9, z), (.9, -.9, z), (.9, .9, z), (-.9, .9, z)], .012, P['brass'], closed=True, res=1)
    box(1.96, 1.96, .12, z=1.26, m=P['walnut_dk'], bevel=.02)
    roof(1.96, 1.96, 1.38, mat('cagetop', (.012, .1, .06), .5), P)
    box(1.72, 1.72, .012, z=1.255, m=mat('cagelamp', (1, .85, .6), .4, emit=(1, .78, .5), power=1.1), bevel=0)
    glow = mat('cagesign', (1, .8, .35), .3, emit=(1, .72, .28), power=7.)
    text('CASHIER', .2, 0, -.99, 1.32, glow, depth=.008)
    text('CASHIER', .2, .99, 0, 1.32, glow, rot=(math.pi / 2, 0, math.pi / 2), depth=.008)
    cols = chips_of()
    for i in range(10):
        chip_stack(-.6 + i * .13, -.74 + (i % 2) * .06, .61, 5 + (i * 3) % 4, cols[i % 4])
    # teller inside: a banker's lamp
    box(.5, .2, .4, 0, .4, .6, P['walnut_dk'])
    cyl(.1, .02, -.5, .1, .61, P['brass'])
    tube([(-.5, .1, .62), (-.5, .1, .8)], .01, P['brass'])
    box(.2, .06, .04, -.5, .1, .8, mat('lampshade', (.02, .45, .15), .2, emit=(.1, .9, .3), power=1.5), bevel=.01)


def atm():
    P = palette()
    body = mat('atmbody', (.09, .13, .17), .3, .5, clear=.5)
    box(.6, .46, .1, m=P['brass_dk'])
    box(.56, .42, 1.02, z=.1, m=body, bevel=.025)
    box(.46, .04, .34, y=-.21, z=.68, m=P['black'], bevel=.006)
    screen = mat('atmscreen', (.2, .8, .95), .2, emit=(.25, .85, 1), power=3.5)
    box(.4, .012, .28, y=-.232, z=.71, m=screen, bevel=0)
    box(.5, .16, .05, y=-.26, z=.56, m=P['chrome'], bevel=.01, rot=(.3, 0, 0))
    for i in range(3):
        for j in range(3):
            box(.04, .01, .025, -.06 + i * .06, -.34, .59 + j * .0, P['black'], bevel=0)
    box(.3, .02, .03, y=-.215, z=.34, m=P['black'], bevel=0)
    sign = mat('atmsign', (.25, .75, 1), .3, emit=(.25, .75, 1), power=5.)
    box(.56, .42, .12, z=1.12, m=P['brass'], bevel=.015)
    text('ATM', .1, 0, -.216, 1.14, sign, depth=.006)


def restroom():
    P = palette()
    tile = mat('rtile', (.03, .2, .19), .25, clear=.6)
    box(1.84, 1.84, 1.2, m=tile, bevel=.02)
    box(1.92, 1.92, .1, z=1.2, m=P['walnut_dk'], bevel=.02)
    box(1.9, 1.9, .14, m=P['walnut'], bevel=.01)
    roof(1.92, 1.92, 1.3, mat('rtop', (.02, .08, .09), .5), P)
    tube([(-.92, -.92, .62), (.92, -.92, .62), (.92, .92, .62), (-.92, .92, .62)], .012, P['brass'], closed=True, res=1)
    sign = mat('wcsign', (.5, 1, .85), .3, emit=(.45, 1, .8), power=4.5)
    door = mat('rdoor', (.09, .04, .02), .35, clear=.4)
    box(.56, .02, .94, y=-.925, z=.14, m=door, bevel=.006)
    box(.02, .56, .94, x=.925, z=.14, m=door, bevel=.006)
    sph(.025, .2, -.945, .6, P['brass'], seg=12)
    sph(.025, .945, -.2, .6, P['brass'], seg=12)
    text('WC', .16, 0, -.945, .9, sign, depth=.006)
    text('WC', .16, .945, 0, .9, sign, rot=(math.pi / 2, 0, math.pi / 2), depth=.006)


def palm():
    P = palette()
    leaf = mat('leaf', (.03, .2, .05), .45)
    leaf2 = mat('leaf2', (.05, .28, .06), .45)
    cyl(.17, .3, z=0, m=P['brass'], r2=.22, seg=8)
    cyl(.2, .02, z=.29, m=mat('soil', (.02, .012, .008), .9))
    tube([(0, 0, .3), (.01, .01, .55), (0, 0, .78)], .03, mat('trunk', (.08, .05, .02), .9), taper=lambda t: 1 - .4 * t)
    random.seed(5)
    for i in range(11):
        a = 2 * math.pi * i / 11 + random.random() * .3
        L = .46 + random.random() * .14
        pts = []
        for s in range(8):
            t = s / 7
            pts.append((math.cos(a) * L * t, math.sin(a) * L * t, .78 + .22 * t - .5 * t * t))
        tube(pts, .05, leaf if i % 2 else leaf2, res=1, taper=lambda t: 1.1 * (1 - t) ** .6 + .05)


def sofa():
    P = palette()
    velvet = mat('velvet', (.26, .012, .05), .62)
    for x in (-.85, .85):
        for y in (-.32, .32):
            cyl(.025, .1, x, y, 0, P['brass'], r2=.018)
    box(1.86, .72, .14, z=.1, m=P['walnut'], bevel=.02)
    for x in (-.45, .45):
        box(.86, .62, .13, x, -.04, .24, velvet, bevel=.05)
    box(1.86, .2, .46, y=.28, z=.24, m=velvet, bevel=.07)
    for x in (-.45, .45):
        for z in (.45, .58):
            sph(.016, x, .178, z, P['brass'], seg=8)
    for x in (-.91, .91):
        cyl(.1, .68, x, 0, .3, velvet, rot=(math.pi / 2, 0, 0), seg=24)
        box(.18, .68, .22, x, 0, .08, velvet, bevel=.04)


def car(paint):
    """A two-tone 1957 sedan, nose toward +X, two tiles long."""
    P = palette()
    body = mat(f'carpaint{paint}', paint, .18, clear=1.)
    roof = mat('carroof', (.85, .82, .75), .25, clear=1.)
    glass = mat('carglass', (.02, .04, .06), .05, clear=1.)
    chrome = mat('chrome', (.9, .9, .92), .12, 1.)
    tyre = mat('tyre', (.02, .02, .02), .8)
    white = mat('whitewall', (.9, .88, .84), .6)
    head = mat('headlamp', (1, .95, .8), .2, emit=(1, .92, .7), power=10.)
    tail = mat('taillamp', (.6, .02, .02), .3, emit=(1, .05, .05), power=6.)
    for x in (-.58, .62):
        for y in (-.34, .34):
            cyl(.15, .12, x, y, .15, tyre, rot=(math.pi / 2, 0, 0), seg=20)
            cyl(.09, .125, x, y, .15, white, rot=(math.pi / 2, 0, 0), seg=20)
    box(1.92, .74, .26, 0, 0, .14, body, bevel=.08)
    box(1.7, .76, .03, 0, 0, .27, chrome, bevel=.01)          # side trim
    box(.92, .64, .24, -.12, 0, .38, glass, bevel=.09)        # cabin glass
    box(.84, .58, .035, -.14, 0, .6, roof, bevel=.015)
    for y in (-.3, .3):                                       # tailfins
        box(.42, .06, .12, -.78, y, .36, body, bevel=.03)
        sph(.04, -.96, y, .34, tail, seg=10)
    for x, m in ((.98, head), (-.98, tail)):
        tube([(x, -.36, .17), (x, .36, .17)], .03, chrome)    # bumpers
    for y in (-.25, .25):
        sph(.055, .97, y, .3, head, seg=12)


def sign(tier):
    """The casino's sign on the sidewalk: grows from a lit board to a starburst tower as the stars rise."""
    P = palette()
    neon_red = mat('signred', (1, .2, .25), .3, emit=(1, .15, .2), power=9.)
    neon_gold = mat('signgold', (1, .78, .35), .3, emit=(1, .7, .3), power=8.)
    h = (1.6, 2.8, 4.0)[tier - 1]
    cyl(.08, h * .35, 0, 0, 0, P['black'], seg=12)
    box(.5, .2, h * .65, 0, 0, h * .35, P['walnut_dk'], bevel=.02)
    for x in (-.25, .25):
        box(.03, .23, h * .65, x, 0, h * .35, P['brass'], bevel=0)
    letters = 'CASINO'
    step = h * .58 / len(letters)
    for i, ch in enumerate(letters):
        text(ch, step * .8, 0, -.11, h * .97 - step * (i + .5), neon_red, depth=.01)
    for i in range(int(h * 6)):
        z = h * .36 + i * (h * .62) / int(h * 6)
        for x in (-.21, .21):
            sph(.018, x, -.11, z, P['bulb'], seg=8)
    if tier >= 2:  # a cabinet across the pylon
        box(1.3, .24, .32, 0, 0, h * .3, P['black'], bevel=.02)
        text('EMPIRE', .2, 0, -.13, h * .3 + .16, neon_gold, depth=.01)
        for i in range(14):
            sph(.016, -.6 + i * .092, -.13, h * .3 + .02, P['bulb'], seg=8)
            sph(.016, -.6 + i * .092, -.13, h * .3 + .3, P['bulb'], seg=8)
    if tier >= 3:  # starburst on top
        sph(.16, 0, 0, h + .15, neon_gold, seg=16)
        for k in range(12):
            a = k * math.pi / 6
            tube([(0, 0, h + .15), (math.cos(a) * .55, -.02, h + .15 + math.sin(a) * .55)], .018, neon_gold)


def cup():
    P = palette()
    cyl(.05, .13, z=.05, m=mat('paper', (.85, .8, .72), .6), r2=.07, rot=(math.pi / 2 - .1, 0, .7), seg=16)


def spill():
    sph(.24, z=.004, m=mat('spill', (.5, .25, .04), .05, clear=1.), sc=(1, .72, .025), seg=24)


# name -> (builder, footprint w, footprint h, render size in px)
PROPS = {
    'slot_machine': (lambda: slot((1, .25, .5), (.3, .02, .05)), 1, 1, 320),
    'diamond_slot': (lambda: slot((.35, .75, 1), (.02, .09, .32), gem=True), 1, 1, 320),
    'blackjack_table': (lambda: felt_table(2, 2, mat('felt_green', (.012, .16, .08), .9), 4), 2, 2, 512),
    'poker_table': (lambda: felt_table(2, 2, mat('felt_plum', (.1, .015, .17), .9), 5, chips=9), 2, 2, 512),
    'baccarat_table': (lambda: felt_table(2, 3, mat('felt_wine', (.25, .01, .04), .9), 7, chips=12), 2, 3, 640),
    'roulette_table': (roulette, 2, 3, 640),
    'three_card_table': (three_card, 2, 2, 512),
    'pai_gow_table': (pai_gow, 2, 3, 640),
    'drink_bar': (bar, 2, 1, 512),
    'cashier_cage': (cage, 2, 2, 512),
    'atm': (atm, 1, 1, 320),
    'restroom': (restroom, 2, 2, 512),
    'decor_plant': (palm, 1, 1, 320),
    'lounge_sofa': (sofa, 2, 1, 512),
    'trash_cup': (cup, 1, 1, 192),
    'trash_spill': (spill, 1, 1, 192),
    # street dressing, drawn by street.js rather than placed by the player
    'car_teal': (lambda: car((.04, .42, .42)), 2, 1, 512),
    'car_cherry': (lambda: car((.5, .02, .05)), 2, 1, 512),
    'sign_1': (lambda: sign(1), 1, 1, 512),
    'sign_2': (lambda: sign(2), 1, 1, 768),
    'sign_3': (lambda: sign(3), 1, 1, 1024),
}
# Camera height for tall props, so the whole thing fits the frame (default .55).
TARGET_Z = {'sign_1': .8, 'sign_2': 1.3, 'sign_3': 1.9}
# Only these facings are rendered for props that never rotate freely (default: all four).
ROTS = {'car_teal': (0, 2), 'car_cherry': (0, 2), 'sign_1': (0,), 'sign_2': (0,), 'sign_3': (0,)}

# Room items and stage acts live in their own file to keep this one readable.
from props_rooms import ROOM_PROPS, ROOM_TARGET_Z, ROOM_ROTS  # noqa: E402 (needs the helpers above)
PROPS.update(ROOM_PROPS)
TARGET_Z.update(ROOM_TARGET_Z)
ROTS.update(ROOM_ROTS)
