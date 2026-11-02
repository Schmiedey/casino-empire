# The casino shell, baked once with global illumination, plus the title-screen hero shot.
import bpy, math, os
from mathutils import Vector
from common import OUT, mat, tex_mat, box, cyl, sph, tube, text, palette, add_sun, set_world

GRID, WALL, DOOR_Y, DOOR_H = 24, 2.4, 12, 1.5


def wall_x_run(g0, g1, P, damask):
    """Wall along game y=0 (Blender y=0), from gx=g0 to g1, room side facing -Y."""
    L, cx = g1 - g0, (g0 + g1) / 2
    box(L, .16, WALL, cx, .08, 0, damask, bevel=0)
    box(L, .03, .62, cx, -.015, 0, P['walnut'], bevel=.004)
    box(L, .05, .05, cx, -.03, .62, P['brass'], bevel=.008)
    box(L, .06, .1, cx, -.03, 0, P['walnut_dk'], bevel=.006)
    box(L, .08, .1, cx, -.04, WALL - .1, P['walnut'], bevel=.012)
    box(L, .02, .02, cx, -.08, WALL - .12, P['brass'], bevel=0)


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


def entrance(P):
    y0, y1 = -DOOR_Y, -(DOOR_Y + 1)
    cy = (y0 + y1) / 2
    glow = mat('exterior', (.1, .25, .4), .5, emit=(.3, .42, .7), power=.9)
    box(.04, 1, DOOR_H, -.14, cy, 0, glow, bevel=0)  # dusk beyond the doors
    # door frame and lintel
    box(.16, 1, WALL - DOOR_H, -.08, cy, DOOR_H, mat('dmk_lintel', (.012, .05, .045), .8), bevel=0)
    for y in (y0 - .05, y1 + .05):
        box(.22, .1, DOOR_H + .08, -.03, y, 0, P['brass'], bevel=.012)
    box(.26, 1.04, .1, -.03, cy, DOOR_H, P['brass'], bevel=.012)
    # marquee canopy with bulbs
    box(.5, 1.5, .1, .16, cy, DOOR_H + .12, P['walnut_dk'], bevel=.02)
    sign = mat('marquee', (1, .82, .4), .3, emit=(1, .74, .3), power=4.)
    box(.04, 1.3, .18, .43, cy, DOOR_H + .24, P['black'], bevel=0)
    text('CASINO', .15, .46, cy, DOOR_H + .33, sign, rot=(math.pi / 2, 0, math.pi / 2), depth=.008)
    for i in range(16):
        t = i / 15
        sph(.018, .42, cy - .72 + 1.44 * t, DOOR_H + .2, P['bulb'], seg=10)
        sph(.018, .42, cy - .72 + 1.44 * t, DOOR_H + .46, P['bulb'], seg=10)
    # red runner over the reserved tiles
    runner = mat('runner', (.42, .02, .03), .85)
    box(3, .8, .012, 1.5, cy, 0, runner, bevel=0)
    for y in (cy - .4, cy + .4):
        box(3, .025, .014, 1.5, y, 0, P['brass'], bevel=0)


def build_shell():
    P = palette()
    carpet = tex_mat('carpet', os.path.join(OUT, 'carpet.png'), scale=.2)
    damask = tex_mat('damask', os.path.join(OUT, 'damask.png'), scale=.5, rough=.7, wall=True)
    box(GRID, GRID, .3, GRID / 2, -GRID / 2, -.32, P['walnut_dk'], bevel=.01)  # slab, kept below the carpet
    box(GRID, GRID, .001, GRID / 2, -GRID / 2, -.001, carpet, bevel=0)
    tube([(0, -GRID - .03, -.03), (GRID + .03, -GRID - .03, -.03), (GRID + .03, 0, -.03)], .022, P['brass'])
    wall_x_run(0, GRID, P, damask)
    wall_y_run(0, DOOR_Y, P, damask)
    wall_y_run(DOOR_Y + 1, GRID, P, damask)
    box(.2, .2, WALL + .04, -.08, .08, 0, P['walnut_dk'], bevel=.01)
    for i in range(2, GRID, 4):
        if i != 10 and i != 14:
            pilaster(i + 2, -.05, True, P)
        sconce(i, -.11, 0, -1, P)
    for j in range(2, GRID, 4):
        if j not in (10, 14):
            sconce(.11, -j, 1, 0, P)
        pilaster(.05, -(j + 2), False, P)
    entrance(P)
    # the house name in lit brass letters on the long wall
    sign = mat('wallsign', (1, .8, .42), .3, emit=(1, .72, .34), power=3.2)
    text('CASINO  EMPIRE', .62, 12, -.1, 1.72, sign, depth=.03)
    # The walls are behind everything, so they light the room but must not shade it from the sun.
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE', 'FONT') and o.dimensions.z > .02:
            o.visible_shadow = False


def lights_for_room():
    add_sun((52, 0, -12), 2.3, (1, .84, .66), 28)
    add_sun((68, 0, 92), 1.1, (.86, .84, 1), 40)
    set_world((.4, .3, .27), .62)
    # pools of warm light from unseen ceiling cans, so the floor is not evenly lit
    for gx in (4, 12, 20):
        for gy in (4, 12, 20):
            l = bpy.data.lights.new('can', 'SPOT')
            l.energy, l.color, l.spot_size, l.spot_blend, l.shadow_soft_size = 650, (1, .78, .55), math.radians(100), 1., .9
            o = bpy.data.objects.new('can', l)
            o.location = (gx, -gy, 7)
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
    o.location = (16, -19.5, 1.05)
    d = Vector((8.5, -5.5, .85)) - o.location
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o
