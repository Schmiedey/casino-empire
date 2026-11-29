# The casino shell, baked once with global illumination, plus the title-screen hero shot.
import bpy, math, os
from mathutils import Vector
from common import OUT, LOOK, mat, tex_mat, box, cyl, sph, tube, text, palette, add_sun, set_world

WALL = 2.4
PART_H = .85         # partition walls stay low so the rooms behind them read
# LED cove colour per look (a clean: ice blue, b bold: magenta, c luxe: warm gold).
LED = {'a': (.45, .85, 1), 'b': (1, .2, .75), 'c': (1, .72, .3)}[LOOK]


def led():
    return mat('led_cove', LED, .3, emit=LED, power=9.)
# One entry per casino. Must match properties.js: grid, rooms (floor texture, x, y, w, h), blocked areas,
# doorways (as gaps in the partitions) and the front doors, which open onto tile (entry, grid - 1).
# partitions: ('x', at, from, to, gaps) is a wall on the line x=at; 'y' runs along y=at.
LAYOUTS = {
    'empire': dict(grid=24, entry=12, wall='damask', name='CASINO  EMPIRE',
                   rooms=[('carpet', 0, 12, 24, 12), ('carpet_gold', 12, 0, 12, 12), ('carpet_velvet', 0, 6, 12, 6), ('carpet_plum', 0, 0, 12, 6)],
                   partitions=[('y', 12, 0, 24, [(5, 7), (17, 19)]), ('x', 12, 0, 12, [(8, 10)]), ('y', 6, 0, 12, [(5, 7)])],
                   stage=(2, 0, 8, 2), gilt=[(13, 24)], signs=[('THE GOLD ROOM', 18, .34)], extras=[]),
    'oasis': dict(grid=32, entry=16, wall='damask_desert', name='THE  OASIS',
                  rooms=[('carpet_turq', 0, 16, 32, 16), ('carpet_sand', 0, 0, 12, 16), ('carpet_salon', 12, 0, 8, 16), ('terrazzo', 20, 0, 12, 16)],
                  partitions=[('y', 16, 0, 32, [(5, 7), (15, 17), (25, 27)]), ('x', 12, 0, 16, [(7, 9)]), ('x', 20, 0, 16, [(7, 9)])],
                  stage=None, gilt=[(12.5, 20)], glass=(20, 32), light=1.35, signs=[('SALON', 16, .3)], extras=['pool', 'tote_board']),
    'meridian': dict(grid=40, entry=20, wall='damask_silver', name='GRAND  MERIDIAN',
                     rooms=[('carpet_meridian', 0, 20, 40, 20), ('carpet_lobby', 0, 0, 14, 20), ('terrazzo_dark', 14, 0, 14, 20), ('carpet_penthouse', 28, 0, 12, 20)],
                     partitions=[('y', 20, 0, 40, [(6, 8), (20, 22), (33, 35)]), ('x', 14, 0, 20, [(9, 11)]), ('x', 28, 0, 20, [(9, 11)])],
                     stage=None, gilt=[(28.5, 40)], light=1.6, signs=[('PENTHOUSE', 34, .3)], extras=['elevators', 'dj_riser']),
}
L, GRID, ROOMS, STAGE, ENTRY_X = {}, 24, [], None, 12


def use(name):
    """Pick the casino the next build_shell() makes."""
    global L, GRID, ROOMS, STAGE, ENTRY_X
    L = LAYOUTS[name]
    GRID, ROOMS, STAGE, ENTRY_X = L['grid'], L['rooms'], L['stage'], L['entry']


use('empire')


def wall_x_run(g0, g1, P, damask):
    """Wall along game y=0 (Blender y=0), from gx=g0 to g1, room side facing -Y."""
    L, cx = g1 - g0, (g0 + g1) / 2
    box(L, .16, WALL, cx, .08, 0, damask, bevel=0)
    box(L, .03, .62, cx, -.015, 0, P['walnut'], bevel=.004)
    box(L, .05, .05, cx, -.03, .62, P['brass'], bevel=.008)
    box(L, .06, .1, cx, -.03, 0, P['walnut_dk'], bevel=.006)
    box(L, .08, .1, cx, -.04, WALL - .1, P['walnut'], bevel=.012)
    box(L, .02, .02, cx, -.08, WALL - .12, P['brass'], bevel=0)
    box(L, .03, .05, cx, -.09, WALL - .32, led(), bevel=0)   # LED cove strip
    box(L, .03, .03, cx, -.07, .66, led(), bevel=0)


def wall_y_run(g0, g1, P, damask):
    """Wall along game x=0 (Blender x=0), from gy=g0 to g1, room side facing +X."""
    L, cy = g1 - g0, -(g0 + g1) / 2
    box(.16, L, WALL, -.08, cy, 0, damask, bevel=0)
    box(.03, L, .62, .015, cy, 0, P['walnut'], bevel=.004)
    box(.05, L, .05, .03, cy, .62, P['brass'], bevel=.008)
    box(.06, L, .1, .03, cy, 0, P['walnut_dk'], bevel=.006)
    box(.08, L, .1, .04, cy, WALL - .1, P['walnut'], bevel=.012)
    box(.02, L, .02, .08, cy, WALL - .12, P['brass'], bevel=0)


def sconce(x, y, nx, ny, P):
    lamp = mat('sconce', (1, .85, .6), .4, emit=(1, .66, .32), power=14.)
    z = 1.62
    box(.14 if ny else .03, .03 if ny else .14, .3, x, y, z - .15, P['brass'], bevel=.006)
    cyl(.06, .2, x + nx * .08, y + ny * .08, z - .08, lamp, r2=.085, seg=16)
    l = bpy.data.lights.new('s', 'POINT')
    l.energy, l.color, l.shadow_soft_size = 3.5, (1, .66, .34), .1
    o = bpy.data.objects.new('s', l)
    o.location = (x + nx * .22, y + ny * .22, z)
    bpy.context.collection.objects.link(o)


def pilaster(x, y, along_x, P):
    w, d = (.34, .08) if along_x else (.08, .34)
    box(w, d, WALL - .1, x, y, 0, P['walnut_dk'], bevel=.01)
    for i in (-1, 0, 1):
        fx, fy = (i * .08, 0) if along_x else (0, i * .08)
        nudge = (0, -.05) if along_x else (.05, 0)
        box(.03 if along_x else .02, .02 if along_x else .03, WALL - .5, x + fx + nudge[0], y + fy + nudge[1], .2, P['brass'], bevel=0)


def partition_x(gx, y0, y1, gaps, P):
    """Low wall on the line x=gx from y0 to y1 with door gaps [(a, b)] in tile units."""
    _partition(True, gx, y0, y1, gaps, P)


def partition_y(gy, x0, x1, gaps, P):
    _partition(False, gy, x0, x1, gaps, P)


def _partition(vertical, at, a, b, gaps, P):
    lamp = mat('postlamp', (1, .86, .6), .3, emit=(1, .7, .36), power=6.)
    cuts = [a] + [v for g in gaps for v in g] + [b]
    for k in range(0, len(cuts), 2):
        s0, s1 = cuts[k], cuts[k + 1]
        if s1 - s0 < .01:
            continue
        L, mid = s1 - s0, (s0 + s1) / 2
        if vertical:
            box(.14, L, PART_H, at, -mid, 0, P['walnut'], bevel=.01)
            box(.2, L, .05, at, -mid, PART_H, P['brass'], bevel=.01)
            box(.06, L, .025, at, -mid, PART_H + .05, led(), bevel=0)
            box(.18, L, .1, at, -mid, 0, P['walnut_dk'], bevel=.006)
        else:
            box(L, .14, PART_H, mid, -at, 0, P['walnut'], bevel=.01)
            box(L, .2, .05, mid, -at, PART_H, P['brass'], bevel=.01)
            box(L, .06, .025, mid, -at, PART_H + .05, led(), bevel=0)
            box(L, .18, .1, mid, -at, 0, P['walnut_dk'], bevel=.006)
    for g in gaps:  # brass door posts with glass globes
        for v in g:
            x, y = (at, -v) if vertical else (v, -at)
            box(.2, .2, PART_H + .3, x, y, 0, P['walnut_dk'], bevel=.015)
            box(.24, .24, .05, x, y, PART_H + .3, P['brass'], bevel=.01)
            sph(.09, x, y, PART_H + .45, lamp, seg=16)


def stage(P):
    x, y, w, h = STAGE
    cx, cy = x + w / 2, -(y + h / 2)
    box(w, h, .3, cx, cy, 0, P['walnut'], bevel=.02)
    box(w, .05, .05, cx, -(y + h), .27, P['brass'], bevel=.01)
    foot = mat('footlight', (1, .9, .7), .3, emit=(1, .78, .45), power=8.)
    for i in range(int(w * 2)):
        sph(.035, x + .25 + i * .5, -(y + h) + .06, .33, foot, seg=10)
    velvet = mat('curtain', (.32, .01, .04), .7)
    for i in range(int(w * 4)):  # pleated curtain along the back of the stage
        box(.26, .12 if i % 2 else .2, 1.45, x + .125 + i * .25, -y - .08, .3, velvet, bevel=.03)
    box(w + .3, .24, .2, cx, -y - .1, 1.75, P['brass'], bevel=.02)
    for sx in (x + 1.5, x + w - 1.5):
        l = bpy.data.lights.new('stagespot', 'SPOT')
        l.energy, l.color, l.spot_size, l.spot_blend = 900, (1, .82, .6), math.radians(40), .6
        o = bpy.data.objects.new('stagespot', l)
        o.location = (sx, cy - 4, 6)
        o.rotation_euler = (Vector((sx, cy, .3)) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(o)


def gold_panels(P, x0=13, x1=24):
    """Gilded panels on the back wall behind a high-limit room."""
    gilt = mat('gilt', (.95, .7, .28), .22, 1.)
    for gx in range(int(x0), int(x1), 2):
        box(1.6, .02, 1.05, gx + .5, -.04, .7, gilt, bevel=.01)
        box(1.7, .025, .04, gx + .5, -.045, 1.78, P['brass'], bevel=.004)


def palm_tree(x, y):
    bark = mat('bark', (.16, .1, .05), .9)
    frond = mat('frond', (.04, .16, .05), .7)
    for k in range(6):
        cyl(.09 - k * .008, .5, x + k * .03, y, k * .48, bark, r2=.08 - k * .008, seg=10)
    top = 2.9
    for k in range(8):
        a = k * math.pi / 4
        sph(.6, x + .2 + math.cos(a) * .45, y + math.sin(a) * .45, top - .1, frond, sc=(1, .22, .05), seg=12, rot=(0, .35, a))


def street_lamp(x, y):
    P = palette()
    glow = mat('streetglobe', (1, .9, .7), .3, emit=(1, .8, .5), power=10.)
    cyl(.05, 2.4, x, y, 0, P['black'], r2=.035, seg=12)
    box(.5, .05, .05, x, y + .2, 2.35, P['black'], bevel=0)
    sph(.13, x, y + .42, 2.25, glow, seg=16)
    l = bpy.data.lights.new('streetlamp', 'POINT')
    l.energy, l.color, l.shadow_soft_size = 120, (1, .78, .5), .2
    o = bpy.data.objects.new('streetlamp', l)
    o.location = (x, y + .42, 2.1)
    bpy.context.collection.objects.link(o)


def street(P):
    """Sidewalk, curb and two lanes of the Strip along the front of the casino (game y GRID to GRID + 7)."""
    pave = tex_mat('pavement', os.path.join(OUT, 'pavement.png'), scale=.5, rough=.85)
    tar = tex_mat('asphalt', os.path.join(OUT, 'asphalt.png'), scale=.3, rough=.95)
    curb = mat('curb', (.42, .4, .37), .8)
    paint = mat('lanepaint', (.9, .78, .3), .6)
    # long enough to run off both edges of the frame; pack.py fades the ends into the dark
    n, cx, G = GRID + 72, GRID / 2, GRID
    box(n, 2.2, .3, cx, -(G + 1.1), -.3, pave, bevel=0)
    box(n, .14, .26, cx, -(G + 2.2), -.4, curb, bevel=.01)
    box(n, 5, .3, cx, -(G + 4.7), -.45, tar, bevel=0)
    for gx in range(-36, G + 36, 2):
        box(1, .1, .01, gx + .5, -(G + 4.7), -.15, paint, bevel=0)
    box(n, 1.2, .3, cx, -(G + 7.8), -.32, pave, bevel=0)
    # palms and lamps keep the same spacing from the doors at every size (empire: as before)
    palms = [-25.5, -18.5, -10.5, -1, 4.5, 10.5, 17.5, 24.5]
    lamps = [-22, -15, -8.5, 1.5, 7.5, 14, 21]
    while palms[-1] < G - ENTRY_X + 12:
        palms.append(palms[-1] + 7)
        lamps.append(lamps[-1] + 7)
    for dx in palms:
        palm_tree(ENTRY_X + dx, -(G + 1.5))
    for dx in lamps:
        street_lamp(ENTRY_X + dx, -(G + 1.8))


def frontage(P):
    """Window line along the front edge (game y=GRID): walnut sill and brass mullions, open at the doors."""
    for a, b in ((0, ENTRY_X - 1), (ENTRY_X + 2, GRID)):
        n, mid = b - a, (a + b) / 2
        box(n, .16, .14, mid, -GRID, 0, P['walnut_dk'], bevel=.01)
        box(n, .06, .04, mid, -GRID, .62, P['brass'], bevel=.006)
        for gx in range(int(a), int(b) + 1):
            box(.04, .05, .62, gx, -GRID, 0, P['brass'], bevel=0)


def front_entrance(P):
    """Doors at tiles x ENTRY_X-1..ENTRY_X+1 on the front edge, a canopy over the sidewalk, a red runner."""
    x0, x1 = ENTRY_X - 1, ENTRY_X + 2
    cx = (x0 + x1) / 2
    for gx in (x0, x1):
        box(.2, .2, 1.35, gx, -GRID, 0, P['brass'], bevel=.015)
    box(3.6, 1.9, .1, cx, -(GRID + 1), 1.35, P['walnut_dk'], bevel=.02)
    box(3.7, .06, .06, cx, -(GRID + 1.95), 1.4, P['brass'], bevel=.01)
    sign = mat('marquee', (1, .82, .4), .3, emit=(1, .74, .3), power=4.)
    box(3.4, .04, .3, cx, -(GRID + 1.98), 1.47, P['black'], bevel=0)
    text('CASINO', .2, cx, -(GRID + 2.01), 1.62, sign, rot=(math.pi / 2, 0, 0), depth=.008)
    for i in range(18):
        t = i / 17
        sph(.018, cx - 1.65 + 3.3 * t, -(GRID + 2), 1.44, P['bulb'], seg=10)
        sph(.018, cx - 1.65 + 3.3 * t, -(GRID + 2), 1.8, P['bulb'], seg=10)
    for gx in (x0 + .3, x1 - .3):  # canopy posts at the curb side
        cyl(.04, 1.35, gx, -(GRID + 1.85), 0, P['brass'], seg=12)
    runner = mat('runner', (.42, .02, .03), .85)
    box(1, 5, .012, ENTRY_X + .5, -(GRID - .5), 0, runner, bevel=0)
    for gx in (ENTRY_X, ENTRY_X + 1):
        box(.025, 5, .014, gx, -(GRID - .5), 0, P['brass'], bevel=0)


def glass_wall(g0, g1, P):
    """A window wall along the back (game y=0) onto a desert dusk: glass, bronze mullions, far mesas."""
    glass = mat('windowglass', (.55, .6, .65), .03, glass=1.)
    sky = mat('dusk', (1, .5, .3), .5, emit=(1, .46, .26), power=1.4)
    mesa = mat('mesa', (.12, .05, .08), .9)
    box(g1 - g0, .04, WALL, (g0 + g1) / 2, .04, 0, glass, bevel=0)
    for gx in range(int(g0), int(g1) + 1):
        box(.06, .1, WALL, gx, .04, 0, P['brass_dk'], bevel=0)
    box(g1 - g0, .1, .12, (g0 + g1) / 2, .04, 0, P['walnut_dk'], bevel=.01)
    box(g1 - g0, .05, WALL, (g0 + g1) / 2, 1.2, 0, sky, bevel=0)  # the view: no taller than the wall, so it reads as a window
    for x, w, h in ((g0 + 1.5, 3, .9), (g0 + 5, 4, .6), (g1 - 3, 4.5, 1.1)):
        box(w, .3, h, x, 1, 0, mesa, bevel=.05)


def pool(P):
    """The pool on the deck: tiled coping, glowing water, a ladder, palms at two corners. Fills the pool block."""
    x, y, w, h = 23, 3, 6, 6
    cx, cy = x + w / 2, -(y + h / 2)
    coping = mat('coping', (.82, .78, .7), .6)
    water = mat('poolwater', (.04, .42, .56), .04, emit=(.05, .45, .6), power=.7, clear=1.)
    tile = mat('pooltile', (.05, .32, .42), .3)
    box(w, h, .1, cx, cy, 0, coping, bevel=.02)
    box(w - .6, h - .6, .02, cx, cy, .1, tile, bevel=0)
    box(w - .7, h - .7, .03, cx, cy, .11, water, bevel=0)
    for gx in (x + w - .9, x + w - .6):
        tube([(gx, -(y + .35), .1), (gx, -(y + .35), .6), (gx, -(y + .05), .6)], .025, P['chrome'])
    for px, py in ((x + .35, y + .35), (x + w - .35, y + h - .35)):
        palm_tree(px - .2, -py)


def tote_board(P):
    """The sportsbook's tote board on the back wall: rows of lit odds and three TV sets."""
    x0, x1 = 1.5, 10.5
    cx = (x0 + x1) / 2
    box(x1 - x0, .14, 1.4, cx, -.14, .85, P['black'], bevel=.02)
    box(x1 - x0 + .2, .16, .06, cx, -.15, 2.26, P['brass'], bevel=.01)
    amber = mat('tote_amber', (1, .6, .15), .3, emit=(1, .55, .1), power=5.)
    green = mat('tote_green', (.3, 1, .4), .3, emit=(.25, 1, .35), power=5.)
    for r in range(6):
        for c in range(14):
            if (r * 7 + c * 3) % 5 == 0:
                continue
            box(.42, .02, .12, x0 + .4 + c * .62, -.22, 1.95 - r * .19, green if c < 3 else amber, bevel=0)
    text('RACE  &  SPORTS  BOOK', .26, cx, -.23, 2.05, green, depth=.01)
    tv = mat('tv_glow', (.4, .6, 1), .2, emit=(.35, .55, 1), power=3.)
    for k in range(3):
        box(1.1, .1, .7, x0 + 1.5 + k * 3, -.14, .05, P['walnut_dk'], bevel=.02)
        box(.9, .02, .5, x0 + 1.5 + k * 3, -.2, .15, tv, bevel=.01)


def elevators(P):
    """Hotel lobby: a bank of brass elevator doors with dial indicators, under a lit HOTEL sign."""
    brass = P['brass']
    dial = mat('dial', (1, .8, .45), .3, emit=(1, .72, .35), power=4.)
    for gx in (3, 7, 11):
        box(1.6, .1, 1.8, gx, -.1, 0, P['walnut_dk'], bevel=.02)
        for s in (-.36, .36):
            box(.7, .03, 1.65, gx + s, -.16, .02, brass, bevel=.004)
        cyl(.24, .02, gx, -.16, 2.1, P['black'], rot=(math.pi / 2, 0, 0), seg=24)
        tube([(gx + math.cos(a) * .2, -.18, 2.1 + math.sin(a) * .2) for a in [i * math.pi / 12 for i in range(13)]], .015, dial)
    text('HOTEL', .4, 7, -.2, 2.5, mat('hotelsign', (1, .85, .5), .3, emit=(1, .78, .4), power=6.), depth=.02)


def dj_riser(P):
    """Nightclub: a raised DJ riser with a light-up edge, and an LED wall behind it."""
    x, y, w, h = 18, 0, 6, 2
    cx, cy = x + w / 2, -(y + h / 2)
    led = [mat('led_magenta', (1, .1, .8), .3, emit=(1, .1, .75), power=7.), mat('led_cyan', (.1, .8, 1), .3, emit=(.1, .75, 1), power=7.)]
    box(w, h, .4, cx, cy, 0, P['black'], bevel=.02)
    box(w, .04, .06, cx, -(y + h), .36, led[0], bevel=0)
    for k in range(8):
        for r in range(4):
            box(.6, .04, .4, 14.9 + k * 1.6, -.1, .9 + r * .45, led[(k + r) % 2], bevel=0)
    text('CLUB  MERIDIAN', .36, 21, -.14, 2.7, led[1], depth=.02)


EXTRAS = {'pool': pool, 'tote_board': tote_board, 'elevators': elevators, 'dj_riser': dj_riser}


def build_shell():
    P = palette()
    damask = tex_mat(L['wall'], os.path.join(OUT, L['wall'] + '.png'), scale=.5, rough=.7, wall=True)
    box(GRID, GRID, .3, GRID / 2, -GRID / 2, -.32, P['walnut_dk'], bevel=.01)  # slab, kept below the carpet
    for name, x, y, w, h in ROOMS:
        m = tex_mat(name, os.path.join(OUT, name + '.png'), scale=.12)  # one carpet repeat every 8 tiles
        box(w, h, .001, x + w / 2, -(y + h / 2), -.001, m, bevel=0)
    tube([(GRID + .03, -GRID - .03, -.03), (GRID + .03, 0, -.03)], .022, P['brass'])
    glass = L.get('glass')
    if glass:
        wall_x_run(0, glass[0], P, damask)
        glass_wall(glass[0], glass[1], P)
    else:
        wall_x_run(0, GRID, P, damask)
    wall_y_run(0, GRID, P, damask)
    box(.2, .2, WALL + .04, -.08, .08, 0, P['walnut_dk'], bevel=.01)
    # pilasters stay clear of partitions, signs and glass; sconces light the solid wall
    keep_clear = [p[1] for p in L['partitions'] if p[0] == 'x'] + [sx for _, sx, _ in L['signs']] + [sx for sx in (2.5, 6, 9.5) if 'tote_board' in L['extras']]
    for i in range(2, GRID, 4):
        if glass and i >= glass[0] - 1:
            continue
        if all(abs(i + 2 - k) > 1.5 for k in keep_clear):
            pilaster(i + 2, -.05, True, P)
        sconce(i, -.11, 0, -1, P)
    for j in range(2, GRID, 4):
        sconce(.11, -j, 1, 0, P)
        pilaster(.05, -(j + 2), False, P)
    for x0, x1 in L['gilt']:
        gold_panels(P, x0, x1)
    for kind, at, a, b, gaps in L['partitions']:
        (partition_x if kind == 'x' else partition_y)(at, a, b, gaps, P)
    if STAGE:
        stage(P)
    for e in L['extras']:
        EXTRAS[e](P)
    frontage(P)
    front_entrance(P)
    street(P)
    # the house name in lit brass letters on the long wall, and room names over their doors
    sign = mat('wallsign', (1, .8, .42), .3, emit=(1, .72, .34), power=3.2)
    text(L['name'], .62, .1, -GRID * .75, 1.72, sign, rot=(math.pi / 2, 0, math.pi / 2), depth=.03)
    for label, sx, size in L['signs']:
        text(label, size, sx, -.1, 1.95, sign, depth=.02)
    # The walls are behind everything, so they light the room but must not shade it from the sun.
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE', 'FONT') and o.dimensions.z > .02 and o.location.y > -(GRID - 1):
            o.visible_shadow = False


def lights_for_room():
    # A bright resort: a clean white key, a cool fill, a bright world, white ceiling cans, and coloured LED washes.
    add_sun((52, 0, -12), 3.0, (1, .97, .93), 28)
    add_sun((68, 0, 92), 1.7, (.86, .9, 1), 40)
    k = L.get('light', 1)  # the bigger casinos are lit a little harder
    set_world((.78, .78, .84), 1.15 * k)
    # pools of warm light from unseen ceiling cans, so the floor is not evenly lit
    for gx in range(3, GRID, 6):
        for gy in range(3, GRID, 6):
            l = bpy.data.lights.new('can', 'SPOT')
            l.energy, l.color, l.spot_size, l.spot_blend, l.shadow_soft_size = 900 * k, (1, .97, .92), math.radians(100), 1., .9
            o = bpy.data.objects.new('can', l)
            o.location = (gx, -gy, 7)
            bpy.context.collection.objects.link(o)
    led_washes()


def led_washes():
    """Coloured light washing down the back walls from the LED coves."""
    for i, g in enumerate(range(2, GRID, 5)):
        for (x, y) in ((g, -.4), (.4, -g)):
            l = bpy.data.lights.new('wash', 'POINT')
            l.energy, l.color, l.shadow_soft_size = 160, LED if i % 2 else (1, .4, .85), .5
            o = bpy.data.objects.new('wash', l)
            o.location = (x, y, WALL - .3)
            bpy.context.collection.objects.link(o)


def ceiling(P):
    """Only the title shot sees a ceiling: dark coffers and a grid of warm can lights."""
    top = box(40, 40, .2, 12, -12, 3.5, mat('ceil', (.012, .007, .005), .6), bevel=0)
    top.visible_shadow = False
    can = mat('canlamp', (1, .8, .55), .3, emit=(1, .72, .42), power=16.)
    for gx in range(0, 25, 3):
        for gy in range(0, 25, 3):
            cyl(.13, .02, gx, -gy, 3.48, can, seg=20).visible_shadow = False
    for gx in range(0, 25, 6):
        box(.14, 40, .12, gx, -12, 3.38, P['brass_dk'], bevel=0).visible_shadow = False
    for gy in range(0, 25, 6):
        box(40, .14, .12, 12, -gy, 3.38, P['brass_dk'], bevel=0).visible_shadow = False


def hero_camera():
    c = bpy.data.cameras.new('hero')
    c.lens = 42
    c.dof.use_dof, c.dof.aperture_fstop, c.dof.focus_distance = True, 1.3, 7.5
    o = bpy.data.objects.new('hero', c)
    o.location = (16, -23.3, 1.05)
    d = Vector((8.5, -9.3, .85)) - o.location
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o
