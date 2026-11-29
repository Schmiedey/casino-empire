# Room items (roomitems.js) and the Showroom's stage acts. Same conventions as props.py:
# units are tiles, the model faces -Y at rot 0 and is centered on its footprint.
import math, random
from common import mat, box, cyl, sph, prism, tube, text, oval, ring, palette
import props as PR


def craps():
    """A 2x3 craps tub: tall padded rail, green layout with the pass line, dice and the stickman's stick."""
    P = palette()
    felt = mat('felt_craps', (.01, .14, .06), .9)
    line = mat('craps_line', (.85, .84, .78), .5)
    a, b = .94, 1.44
    for x, y in ((0, -.8), (0, .8)):
        cyl(.12, .06, x, y, 0, P['brass_dk'], r2=.1)
        cyl(.07, .3, x, y, .03, P['walnut_dk'])
    prism(oval(a, b, p=6), .3, .62, P['walnut'], .012)
    prism(oval(a - .12, b - .12, p=6), .3, .5, felt)
    tube([(x, y, .66) for x, y in oval(a - .03, b - .03, p=6)], .07, P['leather'], closed=True, res=3)
    tube([(x, y, .57) for x, y in oval(a - .01, b - .01, p=6)], .016, P['brass'], closed=True, res=2)
    tube([(x, y, .505) for x, y in oval(a * .7, b * .78, p=6)], .008, line, closed=True, res=1)   # pass line
    for y in (-.6, .6):
        box(.9, .22, .004, 0, y, .505, mat('craps_field', (.5, .06, .03), .6), bevel=0)
        text('FIELD', .08, 0, y, .51, line, rot=(0, 0, 0), depth=.002)
    for i, (x, y, r) in enumerate(((.15, .1, .3), (.26, .02, 1.1))):
        box(.07, .07, .07, x, y, .505, mat('dice', (.75, .02, .03), .1, clear=1.), bevel=.012, rot=(0, 0, r))
    tube([(-.5, -.3, .7), (.1, .1, .52)], .008, mat('stick', (.4, .25, .1), .6))
    cols = PR.chips_of()
    for i in range(8):
        t = 2 * math.pi * i / 8 + .3
        PR.chip_stack((a - .14) * math.cos(t), (b - .14) * math.sin(t), .69, 2 + i % 4, cols[i % 4])


def big_wheel():
    """The Big Six money wheel on a walnut cabinet, with a short betting layout in front."""
    P = palette()
    box(1.7, .5, .82, y=.35, m=P['walnut'], bevel=.02)
    box(1.76, .56, .05, y=.35, z=.82, m=P['brass_dk'], bevel=.01)
    felt = mat('felt_wheel', (.03, .08, .2), .9)
    box(1.7, .8, .3, y=-.4, m=P['walnut_dk'], bevel=.02)
    box(1.62, .72, .02, y=-.4, z=.3, m=felt, bevel=0)
    colors = [(.6, .03, .03), (.02, .2, .45), (.7, .5, .05), (.03, .3, .1), (.5, .05, .35), (.85, .84, .8)]
    for i in range(6):
        box(.22, .3, .004, -.65 + i * .26, -.4, .32, mat(f'wslot{i}', colors[i], .5), bevel=0)
    cyl(.07, .2, 0, .35, .87, P['brass'])
    hub = (0, .3, 1.55)
    cyl(.68, .06, *hub, m=P['brass'], rot=(math.pi / 2, 0, 0), seg=64)
    cyl(.64, .07, *hub, m=P['walnut'], rot=(math.pi / 2, 0, 0), seg=64)
    for i in range(24):
        a = 2 * math.pi * i / 24
        x, z = math.cos(a) * .46, math.sin(a) * .46
        box(.11, .02, .2, x, .26, hub[2] + z, mat(f'wslot{i % 6}', colors[i % 6], .5), bevel=0, rot=(0, -a + math.pi / 2, 0))
        cyl(.015, .05, math.cos(a + .13) * .6, .24, hub[2] + math.sin(a + .13) * .6, P['brass'], rot=(math.pi / 2, 0, 0), seg=8)
    cyl(.1, .1, 0, .24, hub[2], P['brass'], rot=(math.pi / 2, 0, 0), seg=24)
    for i in range(12):  # marquee bulbs around the rim
        a = 2 * math.pi * i / 12
        sph(.03, math.cos(a) * .72, .26, hub[2] + math.sin(a) * .72, P['bulb'], seg=8)
    box(.06, .06, .16, 0, .24, hub[2] + .74, mat('clapper', (.6, .03, .03), .4), bevel=.01)


def salon():
    """A private high-limit table: gold felt, a velvet rope around it and a little brass lamp."""
    P = palette()
    PR.felt_table(2, 2, mat('felt_gold', (.32, .2, .02), .85), 4, trim=P['brass'], chips=12)
    velvet = mat('rope_velvet', (.35, .01, .04), .6)
    posts = [(-.92, -.92), (.92, -.92), (.92, .92), (-.92, .92)]
    for x, y in posts:
        cyl(.06, .02, x, y, 0, P['brass'], seg=16)
        cyl(.022, .55, x, y, .02, P['brass'], seg=12)
        sph(.04, x, y, .6, P['brass'], seg=12)
    for (x0, y0), (x1, y1) in ((posts[0], posts[1]), (posts[1], posts[2])):
        tube([(x0, y0, .52), ((x0 + x1) / 2, (y0 + y1) / 2, .38), (x1, y1, .52)], .018, velvet)
    cyl(.012, .32, -.55, .45, .43, P['brass'], seg=8)
    cyl(.09, .1, -.55, .45, .75, mat('lampshade', (.9, .7, .35), .5, emit=(1, .75, .4), power=2.5), r2=.05, seg=20)


def cigar_bar():
    """A short humidor bar: walnut counter, glass cabinet of cigar boxes, leather stools."""
    P = palette()
    box(1.92, .42, .62, y=-.1, m=P['walnut_dk'], bevel=.02)
    box(2, .5, .05, y=-.1, z=.62, m=mat('cigar_top', (.18, .08, .03), .3, clear=.8), bevel=.012)
    tube([(-.95, -.36, .14), (.95, -.36, .14)], .016, P['brass'])
    glass = mat('humidor_glass', (.6, .55, .4), .05, glass=1.)
    box(1.8, .22, 1.2, y=.3, m=P['walnut'], bevel=.01)
    lit = mat('humidor_lit', (1, .7, .35), .4, emit=(1, .62, .3), power=1.2)
    box(1.66, .012, .8, y=.185, z=.3, m=lit, bevel=0)
    for row, z in enumerate((.34, .62, .9)):
        for i in range(7):
            c = [(.25, .1, .04), (.45, .2, .06), (.15, .05, .02)][(i + row) % 3]
            box(.18, .12, .08, -.66 + i * .22, .27, z, mat(f'cbox{c}', c, .5), bevel=.004)
    box(1.7, .02, .86, y=.18, z=.28, m=glass, bevel=0)
    text('CIGARS', .12, 0, .19, 1.06, mat('cigar_neon', (1, .7, .3), .3, emit=(1, .6, .2), power=6.), depth=.006)
    for x in (-.6, 0, .6):
        cyl(.012, .42, x, -.55, 0, P['brass'], seg=8)
        cyl(.13, .06, x, -.55, .42, P['leather'], seg=20)
    cyl(.05, .03, .4, -.15, .67, mat('ashtray', (.5, .5, .5), .2, 1.), seg=16)
    tube([(.38, -.15, .7), (.48, -.18, .71)], .012, mat('cigar', (.3, .14, .05), .7))


def champagne_tower():
    """A champagne tower: a pyramid of coupes on a gold-trimmed table, glowing with poured champagne."""
    P = palette()
    cloth = mat('tower_cloth', (.85, .84, .8), .6)
    glass = mat('coupe', (.95, .95, .92), .03, glass=1.)
    fizz = mat('champagne_glow', (1, .82, .45), .2, emit=(1, .78, .4), power=1.6)
    cyl(.08, .45, 0, 0, 0, P['brass'], r2=.05, seg=16)
    cyl(.42, .05, 0, 0, .45, cloth, seg=40)
    cyl(.43, .02, 0, 0, .44, P['brass'], seg=40)
    z = .5
    for ring_r, n in ((.3, 8), (.19, 6), (.09, 3), (0, 1)):
        spots = [(0, 0)] if n == 1 else [(math.cos(2 * math.pi * k / n) * ring_r, math.sin(2 * math.pi * k / n) * ring_r) for k in range(n)]
        if ring_r == .3:
            spots.append((0, 0))
        for x, y in spots:
            cyl(.008, .07, x, y, z, glass, seg=8)
            cyl(.055, .035, x, y, z + .07, glass, r2=.07, seg=16)
            cyl(.05, .02, x, y, z + .08, fizz, r2=.062, seg=16)
        z += .11
    tube([(.05, .02, z + .05), (.16, .08, z + .22)], .035, mat('bottle_green', (.02, .18, .06), .1, clear=1.))
    cyl(.04, .03, .16, .08, z + .24, P['brass'], seg=12)


def piano_bar():
    """A baby grand ringed by a curved bar top, with a brandy snifter for tips."""
    P = palette()
    lacquer = mat('piano_black', (.006, .006, .008), .12, clear=1.)
    rail = oval(.92, .92, p=2.2)
    pts = [(x, y) for x, y in rail if y < .25]
    prism(oval(.92, .92, p=2.2), 0, .14, P['walnut_dk'], .01)
    tube([(x, y, .6) for x, y in pts], .09, P['walnut'], res=3)
    tube([(x, y, .45) for x, y in pts], .05, P['walnut_dk'], res=2)
    tube([(x, y, .12) for x, y in pts], .012, P['brass'], res=1)
    # the piano
    prism([(x, y) for x, y in oval(.48, .34, p=2.4)], .42, .6, lacquer, .01)
    for x, y in ((-.3, -.1), (.3, -.1), (0, .25)):
        cyl(.03, .42, x, y + .05, 0, lacquer, seg=10)
    box(.64, .14, .03, 0, -.28, .55, P['white'], bevel=.003)
    for i in range(10):
        box(.025, .07, .02, -.27 + i * .06, -.25, .575, P['black'], bevel=0)
    box(.66, .02, .06, 0, -.21, .62, lacquer, bevel=.004)
    box(.7, .02, .4, .05, .2, .6, lacquer, bevel=.004, rot=(-.8, 0, 0))   # lid propped open
    box(.36, .2, .04, 0, -.55, .4, P['leather'], bevel=.02)                 # bench
    for x in (-.15, .15):
        cyl(.015, .4, x, -.55, 0, P['walnut_dk'], seg=8)
    snifter = mat('snifter', (.9, .9, .85), .03, glass=1.)
    sph(.06, .5, -.5, .72, snifter, seg=14)
    lamp = mat('bar_lamp', (1, .8, .5), .4, emit=(1, .75, .4), power=3.)
    for a in (-.8, 0, .8):
        sph(.04, math.sin(a) * .75, -math.cos(a) * .75, .72, lamp, seg=10)


def booth():
    """A horseshoe booth in red velvet around a small round table with cocktails."""
    P = palette()
    velvet = mat('booth_velvet', (.3, .01, .05), .6)
    back = [(math.cos(t) * .8, math.sin(t) * .8 + .05) for t in [math.pi * (.0 + i / 30) for i in range(31)]]
    tube([(x, y, .3) for x, y in back], .16, velvet, res=3)
    tube([(x * 1.05, y * 1.05 + .02, .62) for x, y in back], .12, velvet, res=3)
    tube([(x * 1.08, y * 1.08 + .02, .8) for x, y in back], .02, P['brass'], res=1)
    prism(oval(.86, .86, p=2), 0, .16, P['walnut_dk'], .01)
    cyl(.05, .5, 0, .05, 0, P['brass'], seg=12)
    cyl(.38, .04, 0, .05, .5, P['marble'], seg=40)
    cyl(.39, .015, 0, .05, .49, P['brass'], seg=40)
    for x, y, c in ((-.12, -.05, (.6, .1, .2)), (.14, .12, (.75, .5, .1))):
        cyl(.03, .1, x, y, .54, mat(f'cocktail{c}', c, .05, clear=1.), r2=.05, seg=14)
    cyl(.035, .1, 0, .15, .54, mat('candle_glass', (1, .45, .2), .2, emit=(1, .4, .15), power=3.), seg=14)


def jukebox():
    """A 1950s jukebox: rounded walnut cabinet, glowing arch, chrome grille."""
    P = palette()
    glow = mat('juke_glow', (1, .5, .2), .3, emit=(1, .45, .15), power=7.)
    glow2 = mat('juke_glow2', (.3, .7, 1), .3, emit=(.25, .65, 1), power=6.)
    box(.66, .5, .9, m=P['walnut'], bevel=.04)
    arch = [(math.cos(t) * .33, 0, .9 + math.sin(t) * .3) for t in [math.pi * i / 24 for i in range(25)]]
    tube([(x, -.18, z) for x, y, z in arch], .06, glow, res=2)
    tube([(x * .82, -.2, .9 + (z - .9) * .82) for x, y, z in arch], .03, glow2, res=2)
    sph(.3, 0, .02, .9, P['walnut'], sc=(1.1, .8, 1), seg=24)
    box(.46, .02, .28, 0, -.25, .78, mat('juke_window', (.6, .5, .3), .1, glass=1.), bevel=.01)
    for i in range(7):
        box(.4, .02, .02, 0, -.255, .18 + i * .06, P['chrome'], bevel=0)
    for x in (-.3, .3):
        tube([(x, -.26, .05), (x, -.26, .85)], .03, glow, res=2)


def theatre_seats():
    """A row of four tip-up theatre seats in red plush on brass standards."""
    P = palette()
    plush = mat('seat_plush', (.4, .015, .04), .65)
    for i in range(4):
        x = -.72 + i * .48
        box(.4, .38, .1, x, -.02, .36, plush, bevel=.04)
        box(.4, .1, .5, x, .2, .46, plush, bevel=.05, rot=(-.15, 0, 0))
        box(.4, .02, .4, x, .26, .5, P['walnut'], bevel=.01, rot=(-.15, 0, 0))
    for i in range(5):
        x = -.96 + i * .48
        box(.06, .44, .5, x, .05, 0, mat('seat_iron', (.06, .04, .03), .4, .8), bevel=.01)
        box(.07, .3, .04, x, -.02, .52, P['walnut'], bevel=.01)
        sph(.02, x, -.24, .3, P['brass'], seg=8)


def supper_booth():
    """A supper-club booth for two pairs: tablecloth, lamp, plates and a champagne bucket."""
    P = palette()
    leather = mat('supper_leather', (.12, .02, .02), .45, clear=.3)
    for y in (-.62, .62):
        box(1.7, .5, .3, 0, y, .12, leather, bevel=.05)
        box(1.7, .14, .62, 0, y * 1.25, .3, leather, bevel=.05)
        box(1.72, .1, .04, 0, y * 1.25, .92, P['walnut'], bevel=.01)
    box(1.4, .6, .04, 0, 0, .55, P['white'], bevel=.01)
    for x in (-.5, .5):
        box(.04, .04, .52, x, 0, .03, P['walnut_dk'], bevel=0)
    for x, y in ((-.45, -.15), (.45, -.15), (-.45, .15), (.45, .15)):
        cyl(.1, .01, x, y, .59, P['white'], seg=24)
    lamp = mat('supper_lamp', (1, .75, .45), .4, emit=(1, .7, .4), power=3.)
    cyl(.012, .22, 0, 0, .59, P['brass'], seg=8)
    cyl(.08, .08, 0, 0, .8, lamp, r2=.045, seg=20)
    cyl(.07, .15, .25, .05, .59, P['chrome'], r2=.08, seg=20)
    tube([(.25, .05, .7), (.27, .03, .85)], .025, mat('champagne', (.02, .12, .05), .1, clear=1.))


# ---- stage acts: 4x2 sets, centered on the stage ----------------------------------
def _figure(x, y, suit, skin=(.62, .42, .3), hair=(.02, .015, .01), dress=False):
    """A simple performer: the people sprites are too small to read on a stage this far away."""
    skin_m = mat(f'skin{skin}', skin, .5)
    s = mat(f'suit{suit}', suit, .45)
    if dress:
        cyl(.18, .8, x, y, 0, s, r2=.09, seg=20)
    else:
        for dx in (-.06, .06):
            cyl(.05, .45, x + dx, y, 0, s, seg=10)
        cyl(.13, .4, x, y, .45, s, r2=.11, seg=16)
    cyl(.035, .06, x, y, .84, skin_m, seg=10)
    sph(.09, x, y, .96, skin_m, seg=16)
    sph(.093, x, y + .01, 1.0, mat(f'hair{hair}', hair, .5), sc=(1, 1, .7), seg=16)
    for dx in (-.15, .15):
        tube([(x + dx, y, .82), (x + dx * 1.2, y - .05, .55)], .035, s)


def _spot(x, y):
    P = palette()
    beam = mat('spot_floor', (1, .9, .7), .5, emit=(1, .88, .65), power=2.)
    cyl(.5, .004, x, y, .002, beam, seg=40)


def act_singer():
    P = palette()
    _spot(0, 0)
    _figure(0, 0, (.5, .02, .06), skin=(.75, .55, .42), hair=(.85, .75, .45), dress=True)
    cyl(.012, 1.1, .25, -.2, 0, P['chrome'], seg=8)
    cyl(.1, .015, .25, -.2, 0, P['chrome'], seg=16)
    sph(.04, .22, -.18, 1.1, P['chrome'], seg=10)
    piano_bar_mini(1.1, .3)


def piano_bar_mini(x, y):
    lacquer = mat('piano_black', (.006, .006, .008), .12, clear=1.)
    prism([(px + x, py + y) for px, py in oval(.5, .34, p=2.4)], .42, .6, lacquer, .01)
    for dx, dy in ((-.3, -.1), (.3, -.1), (0, .25)):
        cyl(.03, .42, x + dx, y + dy, 0, lacquer, seg=10)
    box(.7, .02, .4, x, y + .1, .6, lacquer, bevel=.004, rot=(-.8, 0, 0))


def act_comedian():
    P = palette()
    brick = mat('brick', (.35, .08, .05), .8)
    for i in range(6):
        for j in range(5):
            box(.36, .06, .16, -1.1 + i * .4 + (j % 2) * .2, .7, .06 + j * .18, brick, bevel=.01)
    _spot(0, 0)
    _figure(0, 0, (.08, .1, .22))
    cyl(.012, 1.05, .2, -.2, 0, P['chrome'], seg=8)
    cyl(.1, .015, .2, -.2, 0, P['chrome'], seg=16)
    sph(.04, .18, -.18, 1.05, P['chrome'], seg=10)
    cyl(.16, .02, -.6, .2, .6, P['walnut'], seg=20)
    for dx in (-.08, .08):
        cyl(.015, .6, -.6 + dx, .2, 0, P['brass'], seg=8)
    cyl(.035, .14, -.6, .2, .62, mat('water_glass', (.8, .85, .9), .05, glass=1.), seg=12)


def act_magician():
    P = palette()
    _spot(0, 0)
    _figure(.4, 0, (.015, .015, .02))
    sph(.093, .4, .01, 1.0, P['black'], sc=(1, 1, .7), seg=16)
    cyl(.07, .18, .4, 0, 1.04, P['black'], seg=16)                # top hat
    cyl(.12, .01, .4, 0, 1.04, P['black'], seg=20)
    gold = mat('magic_gold', (.8, .6, .15), .25, 1.)
    star = mat('magic_star', (1, .85, .4), .3, emit=(1, .8, .35), power=4.)
    box(1.1, .5, .5, -.6, .1, .3, mat('magic_box', (.35, .02, .08), .4), bevel=.02)   # the box, sawn in half
    box(.04, .56, .7, -.6, .1, .2, P['chrome'], bevel=0)
    for x in (-1.05, -.15):
        box(.05, .45, .45, x, .1, .32, gold, bevel=.01)
    for i in range(5):
        sph(.03, -1.0 + i * .2, -.16, .7, star, seg=8)
    for x in (-1.0, -.2):
        box(.08, .3, .3, x, .1, 0, P['walnut_dk'], bevel=.01)
    cyl(.01, .4, .7, -.15, .8, P['black'], rot=(0, .9, 0), seg=8)   # wand


def act_band():
    P = palette()
    stand = mat('band_stand', (.85, .84, .78), .5)
    for i, x in enumerate((-1.4, -.7, 0, .7, 1.4)):
        box(.4, .1, .45, x, .55, .2, stand, bevel=.01)          # bandstand fronts
        text('E', .2, x, .49, .3, mat('band_letter', (.7, .5, .1), .3, 1.), depth=.004)
        _figure(x, .75, (.015, .015, .02) if i % 2 else (.85, .82, .72))
    # drum kit
    for x, y, r, h in ((1.5, -.1, .2, .25), (1.2, .1, .12, .2), (1.75, .15, .14, .22)):
        cyl(r, h, x, y, .1, mat('drum_shell', (.6, .02, .04), .3, clear=.8), seg=24)
        cyl(r, .01, x, y, .1 + h, P['white'], seg=24)
    cyl(.18, .01, 1.85, -.3, .7, P['brass'], seg=24)
    cyl(.01, .7, 1.85, -.3, 0, P['chrome'], seg=8)
    # upright bass and the singer
    sph(.2, -1.6, -.2, .5, mat('bass_wood', (.35, .14, .04), .3, clear=.8), sc=(1, .5, 1.6), seg=20)
    tube([(-1.6, -.2, .8), (-1.6, -.2, 1.5)], .02, P['black'])
    _spot(0, -.3)
    _figure(0, -.3, (.6, .45, .1), skin=(.55, .38, .27), dress=True)
    cyl(.012, 1.1, .22, -.5, 0, P['chrome'], seg=8)
    sph(.04, .2, -.48, 1.1, P['chrome'], seg=10)


# ---- The Oasis ---------------------------------------------------------------------
def ticket_window():
    """A sportsbook ticket window: walnut counter, brass grille, a lit RACES sign and a stack of tickets."""
    P = palette()
    box(1.9, .5, .95, y=.1, m=P['walnut'], bevel=.02)
    box(1.96, .56, .05, y=.1, z=.95, m=P['marble'], bevel=.01)
    for i in range(9):
        box(.015, .02, .7, -.8 + i * .2, -.12, 1.0, P['brass'], bevel=0)
    box(1.7, .03, .03, 0, -.12, 1.7, P['brass'], bevel=0)
    sign = mat('races_neon', (.3, 1, .4), .3, emit=(.25, 1, .35), power=6.)
    box(1.6, .1, .3, 0, .1, 1.75, P['black'], bevel=.01)
    text('RACES', .2, 0, .04, 1.81, sign, depth=.006)
    for k in range(4):
        box(.16, .1, .005, .5 + k * .02, -.05, .955 + k * .006, mat('ticket', (.85, .8, .55), .6), bevel=0, rot=(0, 0, k * .2))


def tote():
    """A free-standing tote board: three columns of lit odds on a black frame."""
    P = palette()
    amber = mat('tote_amber', (1, .6, .15), .3, emit=(1, .55, .1), power=5.)
    green = mat('tote_green', (.3, 1, .4), .3, emit=(.25, 1, .35), power=5.)
    for x in (-1.3, 1.3):
        box(.12, .3, 1.9, x, 0, 0, P['walnut_dk'], bevel=.01)
    box(2.8, .18, 1.2, 0, 0, .8, P['black'], bevel=.02)
    for r in range(7):
        for c in range(9):
            box(.22, .02, .09, -1.1 + c * .275, -.1, 1.82 - r * .14, green if c == 0 else amber, bevel=0)
    text('TOTE', .16, 0, -.1, 2.02, green, depth=.006)


def cabana():
    """A striped poolside cabana: four posts, a canvas roof and a daybed with towels."""
    P = palette()
    stripe = [mat('canvas_w', (.88, .86, .8), .7), mat('canvas_t', (.05, .45, .45), .7)]
    for x in (-.85, .85):
        for y in (-.85, .85):
            cyl(.035, 1.5, x, y, 0, P['white'], seg=10)
    for k in range(8):
        box(.24, 1.9, .03, -.84 + k * .24, 0, 1.5 + (.12 if k in (3, 4) else (.06 if k in (2, 5) else 0)), stripe[k % 2], bevel=0)
    for k in range(8):
        box(.24, .03, .35, -.84 + k * .24, .93, 1.2, stripe[k % 2], bevel=0)
    box(1.4, 1.0, .3, 0, .15, 0, P['white'], bevel=.04)
    box(1.4, 1.0, .1, 0, .15, .3, mat('cushion_t', (.05, .45, .45), .8), bevel=.04)
    box(.5, .3, .05, -.3, -.1, .41, mat('towel', (.95, .55, .45), .9), bevel=.02)
    cyl(.18, .02, .55, -.6, .45, P['white'], seg=20)
    cyl(.02, .45, .55, -.6, 0, P['chrome'], seg=8)


def pool_bar():
    """A thatched tiki-modern bar: bamboo front, a turquoise top, a fringe of straw."""
    P = palette()
    bamboo = mat('bamboo', (.55, .4, .18), .6)
    for i in range(14):
        cyl(.06, .9, -.88 + i * .135, -.15, 0, bamboo, seg=10)
    box(1.95, .5, .05, 0, -.05, .9, mat('tiki_top', (.05, .5, .52), .2, clear=1.), bevel=.012)
    box(1.8, .2, .9, 0, .3, 0, P['walnut'], bevel=.01)
    straw = mat('straw', (.6, .45, .2), .9)
    for x in (-.9, .9):
        cyl(.05, 1.7, x, .3, 0, bamboo, seg=10)
    box(2.2, .9, .08, 0, .1, 1.72, straw, bevel=.02)
    for i in range(22):
        box(.1, .02, .22, -1.05 + i * .1, -.34, 1.52, straw, bevel=0)
    for x, c in ((-.4, (1, .5, .1)), (.1, (.9, .2, .4)), (.5, (.2, .7, .9))):
        cyl(.04, .14, x, -.12, .95, mat(f'tiki{c}', c, .1, clear=1.), r2=.05, seg=14)


def lounge_chair():
    """A pool chaise: white slats on a chrome frame, a folded towel."""
    P = palette()
    for x in (-.25, .25):
        tube([(x, .4, .25), (x, -.2, .25), (x, -.42, .55)], .015, P['chrome'])
        for y in (.4, -.25):
            cyl(.012, .25, x, y, 0, P['chrome'], seg=8)
    for k in range(9):
        box(.5, .06, .02, 0, .38 - k * .07, .26, P['white'], bevel=.005)
    for k in range(4):
        box(.5, .06, .02, 0, -.27 - k * .05, .31 + k * .07, P['white'], bevel=.005, rot=(.9, 0, 0))
    box(.4, .2, .05, 0, .2, .29, mat('towel', (.95, .55, .45), .9), bevel=.02)


# ---- The Grand Meridian ----------------------------------------------------------
def front_desk():
    """The hotel front desk: a curved marble counter, a brass bell and a key rack behind."""
    P = palette()
    box(1.9, .5, .95, y=0, m=P['marble'], bevel=.03)
    box(1.96, .56, .05, y=0, z=.95, m=P['walnut_dk'], bevel=.01)
    box(1.9, .03, .05, 0, -.26, .7, P['brass'], bevel=0)
    box(1.9, .15, 1.6, 0, .4, 0, P['walnut'], bevel=.01)
    for r in range(3):
        for c in range(8):
            box(.1, .02, .1, -.7 + c * .2, .32, .9 + r * .2, P['walnut_dk'], bevel=0)
            cyl(.012, .08, -.7 + c * .2, .31, .86 + r * .2, P['brass'], seg=6)
    sph(.06, .5, -.05, 1.0, P['brass'], sc=(1, 1, .7), seg=16)
    cyl(.012, .06, .5, -.05, 1.04, P['brass'], seg=8)
    text('RECEPTION', .1, 0, .32, 1.45, mat('recep', (1, .85, .5), .3, emit=(1, .78, .4), power=4.), depth=.004)


def bell_cart():
    """A brass luggage cart piled with suitcases and a hatbox."""
    P = palette()
    box(.8, .5, .04, 0, 0, .12, P['brass'], bevel=.01)
    for x in (-.3, .3):
        for y in (-.2, .2):
            cyl(.06, .03, x, y, .05, P['black'], rot=(math.pi / 2, 0, 0), seg=14)
    for x in (-.38, .38):
        tube([(x, 0, .12), (x, 0, 1.0)], .02, P['brass'])
    tube([(-.38, 0, 1.0), (0, 0, 1.18), (.38, 0, 1.0)], .02, P['brass'])
    cases = [(.6, .38, .25, (.3, .05, .05)), (.5, .32, .2, (.08, .2, .3)), (.4, .28, .18, (.55, .4, .2))]
    z = .16
    for w, d, h, c in cases:
        box(w, d, h, 0, 0, z, mat(f'case{c}', c, .5), bevel=.03)
        z += h
    cyl(.12, .15, .1, 0, z, mat('hatbox', (.85, .75, .6), .6), seg=20)


def dj_booth():
    """A DJ booth: a lit front panel, two turntables and a mixer."""
    P = palette()
    led = mat('led_magenta', (1, .1, .8), .3, emit=(1, .1, .75), power=7.)
    box(1.9, .6, .95, m=P['black'], bevel=.03)
    box(1.7, .02, .5, 0, -.31, .2, led, bevel=0)
    box(1.96, .66, .04, 0, 0, .95, P['chrome'], bevel=.01)
    for x in (-.55, .55):
        box(.5, .4, .06, x, 0, .99, P['black'], bevel=.01)
        cyl(.17, .02, x, 0, 1.05, mat('vinyl', (.02, .02, .02), .2), seg=32)
        cyl(.04, .022, x, 0, 1.055, mat('label', (.9, .2, .3), .5), seg=16)
    box(.4, .35, .07, 0, 0, .99, P['walnut_dk'], bevel=.01)
    for k in range(5):
        box(.03, .1, .02, -.12 + k * .06, 0, 1.06, P['chrome'], bevel=0)


def dance_floor():
    """A light-up dance floor: a grid of glowing tiles in a chrome frame."""
    P = palette()
    cols = [mat('df_magenta', (1, .1, .8), .3, emit=(1, .1, .75), power=3.), mat('df_cyan', (.1, .8, 1), .3, emit=(.1, .75, 1), power=3.),
            mat('df_amber', (1, .6, .1), .3, emit=(1, .55, .1), power=3.), mat('df_dark', (.03, .03, .05), .2)]
    box(1.96, 1.96, .06, m=P['chrome'], bevel=.01)
    for i in range(6):
        for j in range(6):
            box(.3, .3, .02, -.8 + i * .32, -.8 + j * .32, .06, cols[(i * 7 + j * 3) % 4], bevel=.005)


def bottle_table():
    """Bottle service: a low round table with an ice bucket and sparklers, and a crescent sofa."""
    P = palette()
    velvet = mat('club_velvet', (.04, .02, .08), .5)
    back = [(math.cos(t) * .8, math.sin(t) * .8 + .05) for t in [math.pi * (i / 30) for i in range(31)]]
    tube([(x, y, .25) for x, y in back], .17, velvet, res=3)
    tube([(x * 1.06, y * 1.06 + .02, .55) for x, y in back], .12, velvet, res=3)
    cyl(.4, .05, 0, .05, .38, P['black'], seg=40)
    cyl(.41, .02, 0, .05, .36, P['chrome'], seg=40)
    cyl(.05, .38, 0, .05, 0, P['chrome'], seg=12)
    cyl(.12, .16, 0, .05, .43, P['chrome'], r2=.14, seg=24)
    for k, c in enumerate(((.02, .25, .08), (.9, .85, .7))):
        cyl(.035, .22, -.04 + k * .08, .05, .5, mat(f'bottle{c}', c, .08, clear=1.), seg=12)
    spark = mat('sparkler', (1, .9, .6), .3, emit=(1, .85, .5), power=12.)
    for k in range(2):
        tube([(-.04 + k * .08, .05, .72), (-.06 + k * .12, .05, .88)], .006, P['chrome'])
        sph(.035, -.06 + k * .12, .05, .9, spark, seg=10)


def penthouse_baccarat():
    """A 2x3 baccarat table in black felt with gold trim and a gold chip rack."""
    P = palette()
    PR.felt_table(2, 3, mat('felt_black', (.015, .012, .02), .85), 7, trim=mat('gold_trim', (.9, .66, .22), .2, 1.), chips=15)


# ---- spectacle (spectacle.js, street.js, the Finance page) ----------------------------
def armored_car():
    """A 1960s armored truck: a steel box on a short cab, riveted, with a brass BANK plate. Nose toward +X."""
    P = palette()
    steel = mat('armor_green', (.09, .14, .1), .35, .6)
    glass = mat('carglass', (.02, .04, .06), .05, clear=1.)
    tyre = mat('tyre', (.02, .02, .02), .8)
    head = mat('headlamp', (1, .95, .8), .2, emit=(1, .92, .7), power=10.)
    for x in (-.6, .65):
        for y in (-.36, .36):
            cyl(.17, .14, x, y, .17, tyre, rot=(math.pi / 2, 0, 0), seg=20)
            cyl(.08, .145, x, y, .17, P['chrome'], rot=(math.pi / 2, 0, 0), seg=16)
    box(1.95, .78, .22, 0, 0, .18, steel, bevel=.03)
    box(1.3, .8, .78, -.3, 0, .38, steel, bevel=.04)                  # the strongbox
    box(.6, .76, .5, .62, 0, .38, steel, bevel=.06)                    # the cab
    box(.05, .6, .24, .93, 0, .58, glass, bevel=.02)
    for y in (-.39, .39):
        box(.3, .02, .2, .62, y, .62, glass, bevel=.01)
        for k in range(6):
            sph(.012, -.85 + k * .22, y * 1.03, 1.1, P['chrome'], seg=6)
            sph(.012, -.85 + k * .22, y * 1.03, .45, P['chrome'], seg=6)
        box(.5, .02, .18, -.3, y * 1.02, .72, P['brass'], bevel=.01)
    text('BANK', .12, -.3, -.42, .76, mat('bank_plate', (.05, .05, .05), .4), depth=.004)
    for y in (-.25, .25):
        sph(.05, .97, y, .32, head, seg=10)
    tube([(.99, -.36, .2), (.99, .36, .2)], .03, P['chrome'])
    box(.06, .3, .3, -.96, 0, .6, P['chrome'], bevel=.01)               # rear door handle plate


# ---- theme decor (themes.js) ------------------------------------------------------------
def tiki_statue():
    """A carved tiki on a lava-rock base, flanked by two bamboo torches."""
    P = palette()
    wood = mat('tiki_wood', (.28, .14, .06), .7)
    dark = mat('tiki_dark', (.08, .04, .02), .7)
    rock = mat('lava_rock', (.08, .07, .07), .95)
    flame = mat('torch_flame', (1, .55, .15), .3, emit=(1, .5, .1), power=12.)
    bamboo = mat('bamboo', (.55, .4, .18), .6)
    sph(.3, 0, 0, .05, rock, sc=(1.2, 1.1, .5), seg=14)
    cyl(.17, .95, 0, .05, .15, wood, r2=.15, seg=16)
    for z in (.45, .78):                                    # carved brows, eyes and mouth
        box(.3, .05, .05, 0, -.13, z + .08, dark, bevel=.01)
        for x in (-.07, .07):
            sph(.04, x, -.15, z, P['ivory'], seg=10)
        box(.18, .05, .07, 0, -.14, z - .1, dark, bevel=.02)
    cyl(.22, .06, 0, .05, 1.1, wood, seg=16)
    for x in (-.36, .36):
        cyl(.025, 1.25, x, .2, 0, bamboo, seg=8)
        cyl(.05, .1, x, .2, 1.25, bamboo, r2=.07, seg=10)
        sph(.06, x, .2, 1.42, flame, sc=(1, 1, 1.6), seg=10)


def atomic_lamp():
    """A Space Age floor lamp: a chrome tripod and a starburst of glowing globes."""
    P = palette()
    glow = mat('atomic_glow', (.7, .95, 1), .3, emit=(.6, .9, 1), power=8.)
    teal = mat('atomic_teal', (.05, .55, .6), .25, clear=1.)
    for k in range(3):
        a = k * 2 * math.pi / 3
        tube([(math.cos(a) * .3, math.sin(a) * .3, 0), (0, 0, .7)], .02, P['chrome'])
    cyl(.025, .6, 0, 0, .7, P['chrome'], seg=10)
    sph(.12, 0, 0, 1.35, teal, seg=20)
    for k in range(10):
        a, b = k * 2.4, (k % 5) * .55 - 1.1
        dx, dy, dz = math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)
        tube([(0, 0, 1.35), (dx * .4, dy * .4, 1.35 + dz * .4)], .01, P['chrome'])
        sph(.05, dx * .42, dy * .42, 1.35 + dz * .42, glow, seg=10)
    tube([(-.25, -.25, .02), (.25, -.25, .02)], .015, teal)


def deco_fountain():
    """A stepped Art Deco fountain in black marble and gold, with a lit jet of water."""
    P = palette()
    black = mat('deco_black', (.015, .015, .02), .15, clear=1.)
    gold = mat('deco_gold', (.95, .7, .25), .2, 1.)
    water = mat('fountain_water', (.6, .85, 1), .05, emit=(.5, .8, 1), power=1.5, glass=.6)
    for k, (r, h) in enumerate(((.42, .12), (.32, .14), (.2, .16))):
        z = sum((.12, .14, .16)[:k])
        cyl(r, h, 0, 0, z, black, seg=8)
        cyl(r + .01, .02, 0, 0, z + h - .01, gold, seg=8)
    cyl(.38, .02, 0, 0, .11, water, seg=24)
    cyl(.05, .45, 0, 0, .42, gold, seg=12)
    for k in range(4):                                     # gold fan rays around the column
        a = k * math.pi / 2 + math.pi / 4
        box(.02, .16, .32, math.cos(a) * .07, math.sin(a) * .07, .5, gold, bevel=0, rot=(0, 0, a))
    tube([(0, 0, .87), (0, 0, 1.15)], .025, water)
    for k in range(6):
        a = k * math.pi / 3
        tube([(0, 0, 1.15), (math.cos(a) * .2, math.sin(a) * .2, 1.05), (math.cos(a) * .3, math.sin(a) * .3, .5)], .012, water)


def limo():
    """A long black Cadillac limousine with whitewalls, chrome trim and a row of tinted windows. Nose toward +X, three tiles long."""
    P = palette()
    body = mat('limo_black', (.01, .01, .012), .12, clear=1.)
    glass = mat('limo_glass', (.02, .025, .04), .04, clear=1.)
    tyre = mat('tyre', (.02, .02, .02), .8)
    white = mat('whitewall', (.9, .88, .84), .6)
    head = mat('headlamp', (1, .95, .8), .2, emit=(1, .92, .7), power=10.)
    tail = mat('taillamp', (.6, .02, .02), .3, emit=(1, .05, .05), power=6.)
    for x in (-1.05, 1.05):
        for y in (-.36, .36):
            cyl(.16, .12, x, y, .16, tyre, rot=(math.pi / 2, 0, 0), seg=20)
            cyl(.1, .125, x, y, .16, white, rot=(math.pi / 2, 0, 0), seg=20)
    box(2.9, .76, .26, 0, 0, .15, body, bevel=.08)
    box(2.6, .78, .03, 0, 0, .29, P['chrome'], bevel=.01)
    box(1.9, .68, .24, -.15, 0, .4, glass, bevel=.07)
    box(1.95, .72, .05, -.15, 0, .62, body, bevel=.03)
    for k in range(4):                                     # door pillars between the windows
        box(.05, .7, .24, -1.0 + k * .55, 0, .4, body, bevel=0)
    for y in (-.3, .3):
        box(.45, .06, .1, -1.25, y, .36, body, bevel=.03)    # tailfins
        sph(.045, -1.45, y, .34, tail, seg=10)
        sph(.055, 1.45, y, .3, head, seg=12)
    for x in (1.47, -1.47):
        tube([(x, -.37, .18), (x, .37, .18)], .03, P['chrome'])
    box(.06, .04, .03, 1.2, 0, .44, P['chrome'], bevel=0)    # hood ornament


def vault(stage):
    """The house vault, seen through its open round door: shelves that fill as the bankroll grows (stage 1 to 4)."""
    P = palette()
    steel = mat('vault_steel', (.42, .43, .45), .3, 1.)
    dark = mat('vault_dark', (.12, .12, .13), .5, .5)
    bills = mat('bills', (.35, .5, .3), .7)
    band = mat('bill_band', (.85, .75, .4), .5)
    gold = mat('goldbar', (1, .75, .25), .18, 1.)
    bag = mat('moneybag', (.55, .45, .3), .8)
    box(2, 2, .06, m=dark, bevel=0)
    box(2, .12, 1.7, 0, .94, 0, steel, bevel=.01)                        # back wall
    box(.12, 2, 1.7, -.94, 0, 0, steel, bevel=.01)                       # side wall
    for z in (.45, .9, 1.35):                                           # shelves on both walls
        box(1.7, .4, .03, .05, .7, z, P['walnut_dk'], bevel=.005)
        box(.4, 1.1, .03, -.7, .2, z, P['walnut_dk'], bevel=.005)
    random.seed(stage)
    per_shelf = (2, 5, 8, 9)[stage - 1]
    for z in (.45, .9, 1.35)[: (1, 2, 3, 3)[stage - 1]]:
        for k in range(per_shelf):
            x, y = -.7 + k * .18, .7
            for h in range(1 + random.randint(0, stage)):
                box(.15, .09, .05, x, y, z + .03 + h * .05, bills, bevel=.005)
                box(.04, .092, .052, x, y, z + .03 + h * .05, band, bevel=0)
        if stage >= 3:
            for k in range(5):
                box(.12, .2, .06, -.7, -.25 + k * .22, z + .03, gold, bevel=.01)
    if stage == 4:                                                      # overflowing onto the floor
        for k in range(9):
            x, y = random.uniform(-.5, .6), random.uniform(-.6, .4)
            for h in range(random.randint(1, 4)):
                box(.15, .09, .05, x, y, .06 + h * .05, bills, bevel=.005, rot=(0, 0, random.uniform(0, 3)))
        for x, y in ((.4, -.3), (.65, .05), (.2, .2)):
            sph(.16, x, y, .2, bag, sc=(1, 1, 1.2), seg=16)
            cyl(.05, .08, x, y, .38, bag, seg=10)
    # the round door, swung open flat against the side wall at the front, so it frames the shelves rather than hiding them
    cyl(.5, .1, -.83, -.62, .8, steel, rot=(0, math.pi / 2, 0), seg=48)
    cyl(.42, .02, -.77, -.62, .8, dark, rot=(0, math.pi / 2, 0), seg=40)
    for k in range(6):
        a = k * math.pi / 3
        tube([(-.76, -.62 + math.cos(a) * .12, .8 + math.sin(a) * .12), (-.76, -.62 + math.cos(a) * .34, .8 + math.sin(a) * .34)], .018, P['chrome'])
    cyl(.07, .05, -.75, -.62, .8, P['chrome'], rot=(0, math.pi / 2, 0), seg=16)
    lamp = mat('vault_lamp', (1, .9, .7), .3, emit=(1, .85, .6), power=5.)
    sph(.06, -.2, .5, 1.62, lamp, seg=12)


ROOM_PROPS = {
    'craps_table': (craps, 2, 3, 640),
    'big_wheel': (big_wheel, 2, 2, 512),
    'salon_table': (salon, 2, 2, 512),
    'cigar_bar': (cigar_bar, 2, 1, 512),
    'champagne_tower': (champagne_tower, 1, 1, 320),
    'piano_bar': (piano_bar, 2, 2, 512),
    'cocktail_booth': (booth, 2, 2, 512),
    'jukebox': (jukebox, 1, 1, 320),
    'theatre_seats': (theatre_seats, 2, 1, 512),
    'supper_booth': (supper_booth, 2, 2, 512),
    'ticket_window': (ticket_window, 2, 1, 512),
    'bet_board': (tote, 3, 1, 640),
    'cabana': (cabana, 2, 2, 512),
    'pool_bar': (pool_bar, 2, 1, 512),
    'lounge_chair': (lounge_chair, 1, 1, 320),
    'front_desk': (front_desk, 2, 1, 512),
    'bell_cart': (bell_cart, 1, 1, 320),
    'dj_booth': (dj_booth, 2, 1, 512),
    'dance_floor': (dance_floor, 2, 2, 512),
    'bottle_table': (bottle_table, 2, 2, 512),
    'penthouse_baccarat': (penthouse_baccarat, 2, 3, 640),
    'tiki_statue': (tiki_statue, 1, 1, 384),
    'atomic_lamp': (atomic_lamp, 1, 1, 384),
    'deco_fountain': (deco_fountain, 1, 1, 384),
    'armored_car': (armored_car, 2, 1, 512),
    'limo': (limo, 3, 1, 640),
    'vault_1': (lambda: vault(1), 2, 2, 512),
    'vault_2': (lambda: vault(2), 2, 2, 512),
    'vault_3': (lambda: vault(3), 2, 2, 512),
    'vault_4': (lambda: vault(4), 2, 2, 512),
    'act_singer': (act_singer, 4, 2, 1024),
    'act_comedian': (act_comedian, 4, 2, 1024),
    'act_magician': (act_magician, 4, 2, 1024),
    'act_band': (act_band, 4, 2, 1024),
}
ROOM_TARGET_Z = {'tiki_statue': .7, 'atomic_lamp': .7, 'deco_fountain': .55, 'vault_1': .7, 'vault_2': .7, 'vault_3': .7, 'vault_4': .7, 'bet_board': .9, 'cabana': .8, 'pool_bar': .8, 'big_wheel': .8, 'act_singer': .5, 'act_comedian': .5, 'act_magician': .5, 'act_band': .5}
ROOM_ROTS = {k: (0,) for k in ROOM_PROPS if k.startswith(('act_', 'vault_'))}
ROOM_ROTS['armored_car'] = ROOM_ROTS['limo'] = (0, 2)
