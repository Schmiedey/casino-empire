# The title screen's art: the neon sign logo (rendered dark, and lit in two bulb-chase phases, so the
# page can switch it on) and the key art, a street-level view of the casino at dusk.
import bpy, math, os
from mathutils import Vector
import common as C
from common import mat, box, cyl, sph, tube, palette

FONTS = '/System/Library/Fonts/Supplemental/'
SCRIPT, BLOCK = FONTS + 'SignPainter.ttc', FONTS + 'Impact.ttf'
PINK, ICE, GOLD, WARM = (1, .16, .5), (.3, .82, 1), (1, .72, .25), (1, .9, .7)


def neon(name, color, lit, power=14.):
    """A glass tube: glowing when lit, pale dead glass when the sign is off."""
    if lit:
        return mat(name + '_on', color, .3, emit=color, power=power)
    return mat(name + '_off', tuple(.16 + .1 * c for c in color), .12, clear=1.)


def sign_text(body, font, size, x, z, m, outline=0., depth=0., rot=0., shear=0., offset=0.):
    """Text standing in the XZ plane, facing -Y. outline > 0 draws it as neon tubing along the letter edges."""
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.size, c.align_x, c.align_y, c.shear, c.offset = body, size, 'CENTER', 'CENTER', shear, offset
    c.font = bpy.data.fonts.load(font, check_existing=True)
    if outline:
        c.fill_mode, c.bevel_depth, c.bevel_resolution = 'NONE', outline, 3
    else:
        c.extrude = depth
    o = bpy.data.objects.new('t', c)
    o.location, o.rotation_euler = (x, 0, z), (math.pi / 2, rot, 0)
    c.materials.append(m)
    bpy.context.collection.objects.link(o)
    return o


def logo(state):
    """state: 'off', or 'a' / 'b' for the two phases of the bulb chase."""
    lit = state != 'off'
    P = palette()
    # "Casino" in script: pink tubing along the letters, on a rising baseline, tucked over the block word
    sign_text('Casino', SCRIPT, 2.0, -.8, 1.0, neon('n_pink', PINK, lit, 4.5), outline=.03, rot=math.radians(-6))
    # "EMPIRE": heavy channel letters with a lit amber face, edged in ice-blue tubing
    face = mat('face_on', (1, .6, .12), .4, emit=(1, .48, .04), power=2.6) if lit else mat('face_off', (.4, .37, .36), .35)
    sign_text('EMPIRE', BLOCK, 2.35, 0, -.35, face, depth=.05)
    sign_text('EMPIRE', BLOCK, 2.35, 0, -.35, P['chrome'], depth=.11).location.y = .12
    sign_text('EMPIRE', BLOCK, 2.35, 0, -.35, neon('n_ice', ICE, lit, 6.), outline=.02).location.y = -.07
    # a starburst in the gap over the end of the word
    cx, cz = 1.78, 1.02
    star = neon('n_star', WARM, lit, 7.)
    for k in range(8):
        a, r = k * math.pi / 4, (.46 if k % 2 == 0 else .26)
        tube([(cx + math.cos(a) * .1, 0, cz + math.sin(a) * .1), (cx + math.cos(a) * r, 0, cz + math.sin(a) * r)], .016, star)
    sph(.055, cx, 0, cz, star, seg=12)
    # the marquee rail under the word: a chrome bar of bulbs that chase
    n = 29
    box(4.7, .06, .05, 0, .02, -1.26, P['chrome'], bevel=.01)
    for i in range(n):
        on = lit and (i % 2 == 0) == (state == 'a')
        m = mat('bulb_on', WARM, .3, emit=(1, .8, .45), power=9.) if on else mat('bulb_dim', (.42, .36, .26), .25, clear=1.)
        sph(.052, -2.26 + i * 4.52 / (n - 1), -.03, -1.26, m, seg=12)


def logo_camera(res_x=1800, res_y=1000):
    cam = bpy.data.cameras.new('logo')
    cam.type, cam.ortho_scale = 'ORTHO', 5.5
    o = bpy.data.objects.new('logo', cam)
    o.location, o.rotation_euler = (0, -20, .12), (math.pi / 2, 0, 0)
    bpy.context.collection.objects.link(o)
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = res_x, res_y, 100
    return o


def logo_lights(lit):
    """A soft front light so the dark sign still reads as glass and chrome; the lit sign mostly lights itself."""
    C.add_sun((70, 0, 20), 1.6 if not lit else .5, (.8, .84, 1), 60)
    C.set_world((.3, .3, .42), .5 if not lit else .2)


# ---- key art: the casino from across the Strip at dusk ------------------------------------------------
def dusk_sky():
    """Camera rays see a bright sunset (blue overhead, pink, then gold on the horizon); everything else gets a strong lilac ambient."""
    w = bpy.data.worlds.new('dusk')
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    path, mix = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeMixRGB')
    nt.links.new(tc.outputs['Window'], sep.inputs[0])
    nt.links.new(sep.outputs['Y'], ramp.inputs[0])
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = .44, (1, .62, .22, 1)        # gold on the horizon
    els[1].position, els[1].color = 1., (.03, .08, .5, 1)        # deep clear blue overhead
    for pos, col in ((.52, (1, .22, .42, 1)), (.63, (.6, .16, .78, 1)), (.8, (.14, .16, .72, 1))):
        e = els.new(pos)
        e.color = col
    mix.inputs[1].default_value = (.44, .4, .72, 1)
    nt.links.new(path.outputs['Is Camera Ray'], mix.inputs[0])
    nt.links.new(ramp.outputs['Color'], mix.inputs[2])
    nt.links.new(mix.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.
    bpy.context.scene.world = w


def point(x, y, z, energy, color=(1, .96, .9), size=.3):
    l = bpy.data.lights.new('p', 'POINT')
    l.energy, l.color, l.shadow_soft_size = energy, color, size
    o = bpy.data.objects.new('p', l)
    o.location = (x, y, z)
    bpy.context.collection.objects.link(o)


def skyline():
    """Far towers of the Strip behind the casino: dark slabs with bands of lit windows and a few neon edges."""
    import random
    random.seed(11)
    glass = [mat('tower_blue', (.16, .2, .5), .3, clear=.6), mat('tower_teal', (.06, .32, .4), .3, clear=.6), mat('tower_rose', (.45, .14, .4), .3, clear=.6)]  # glass towers that catch the sunset
    win = [mat('win_warm', (1, .8, .5), .4, emit=(1, .74, .4), power=6.), mat('win_cool', (.6, .8, 1), .4, emit=(.5, .78, 1), power=5.)]
    edge = [mat('edge_pink', PINK, .3, emit=PINK, power=10.), mat('edge_ice', ICE, .3, emit=ICE, power=10.)]
    def tower(i, x, y, w, d, h, face):
        # face: +1 if the lit side looks toward -Y (the far side of the street looks back with -1)
        box(w, d, h, x, y, 0, glass[i % 3], bevel=0)
        fy = y - face * (d / 2 + .03)
        for k in range(int(h / .9)):
            if random.random() < .88:
                box(w * random.uniform(.45, .9), .05, .22, x, fy, 1.2 + k * .9, win[(i + k) % 2], bevel=0)
        if i % 2 == 0:
            for sx in (-w / 2, w / 2):
                box(.1, .1, h, x + sx, fy, 0, edge[i % 2], bevel=0)
    for i, x in enumerate(range(-46, 60, 7)):                   # behind the casino
        tower(i, x, random.uniform(10, 34), random.uniform(4, 6.5), 4, random.uniform(7, 19), 1)
    for i, x in enumerate(range(-150, -6, 9)):                  # the Strip running away to the left, both sides
        tower(i + 1, x, random.uniform(-17, -8), random.uniform(5, 8), 6, random.uniform(5, 22), 1)
        tower(i + 2, x + 4, random.uniform(-52, -43), random.uniform(5, 8), 6, random.uniform(6, 24), -1)


def keyart(place, layout, PR, PE, RM):
    """Builds the dusk scene and its camera. place/layout come from render.py (the hero shot's furniture)."""
    import props_rooms as PRR
    P = palette()
    RM.use('empire')
    RM.build_shell()
    G, EX = RM.GRID, RM.ENTRY_X
    place(layout + [('craps_table', 18, -17), ('big_wheel', 4.5, -21.5), ('cashier_cage', 21, -14), ('champagne_tower', 16.5, -21.5),
                    ('slot_machine', 20, -21.5), ('slot_machine', 21.3, -21.5), ('diamond_slot', 22.6, -21.5)])
    # the building closed in for a street view: a lit ceiling, a crown along the front, the side wall
    white, gold = P['walnut'], P['brass']
    box(G, G, .2, G / 2, -G / 2, 3.0, mat('soffit', (.9, .9, .92), .5), bevel=0)
    can = mat('can_white', (1, .97, .9), .3, emit=(1, .95, .85), power=7.)
    for gx in range(2, G, 3):
        for gy in range(2, G, 3):
            cyl(.16, .02, gx, -gy, 2.98, can, seg=16)
    for gx in range(3, G, 6):
        for gy in range(3, G, 6):
            point(gx, -gy, 2.7, 420)
    RM.led_washes()
    box(G + .5, .5, 1.1, G / 2, -(G + .05), 3.0, white, bevel=.02)
    box(G + .6, .56, .08, G / 2, -(G + .05), 4.1, gold, bevel=.01)
    box(G + .6, .56, .06, G / 2, -(G + .05), 2.96, gold, bevel=.01)
    for z, col, nm in ((3.32, PINK, 'crown_pink'), (3.78, ICE, 'crown_ice')):
        box(G + .2, .04, .05, G / 2, -(G + .32), z, mat(nm, col, .3, emit=col, power=12.), bevel=0)
    box(.3, G, 4.1, G + .15, -G / 2, 0, white, bevel=.01)
    # a starburst on the crown over the doors, the same mark as the logo's
    star = mat('crown_star', WARM, .3, emit=(1, .82, .5), power=14.)
    for k in range(8):
        a, r = k * math.pi / 4, (1.25 if k % 2 == 0 else .7)
        tube([(EX + .5 + math.cos(a) * .22, -(G + .36), 4.75 + math.sin(a) * .22), (EX + .5 + math.cos(a) * r, -(G + .36), 4.75 + math.sin(a) * r)], .035, star)
    sph(.14, EX + .5, -(G + .36), 4.75, star, seg=14)
    point(EX + .5, -(G + 1.2), 4.6, 300, (1, .8, .5))
    skyline()
    # the Strip: wet asphalt, a limousine at the red carpet, traffic, the pylon sign
    tar = bpy.data.materials.get('asphalt')
    if tar:
        tar.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .16
    def put(builder, x, y, rz=0.):
        before = set(bpy.data.objects)
        builder()
        p = bpy.data.objects.new('p', None)
        bpy.context.collection.objects.link(p)
        for o in set(bpy.data.objects) - before - {p}:
            if o.parent is None:
                o.parent = p
        p.location, p.rotation_euler = (x, y, 0), (0, 0, rz)
    put(PRR.limo, EX - 1.2, -(G + 3.2), math.pi)
    box(600, 400, .1, -60, -30, -.27, mat('ground', (.12, .11, .2), .35), bevel=0)   # the city floor, out to the horizon
    put(lambda: PR.car((.5, .02, .05)), EX - 14, -(G + 3.2), math.pi)
    put(lambda: PR.sign(3), EX - 3.5, -(G + .85))
    # people: arrivals on the carpet and the sidewalk, players at the tables
    def person(v, x, y, dx, dy, anim='idle', frame=0):
        j = PE.build(v)
        PE.face(j, dx, dy)
        PE.pose(j, anim, frame)
        j['root'].location = (x, y, 0)
    for v, x, y, dx, dy, anim, f in (
            ('starlet', EX + .3, -(G + 1.6), 0, 1, 'walk', 1), ('crooner', EX + .9, -(G + 1.9), 0, 1, 'walk', 4),
            ('whale', EX + .5, -(G - 1.4), 0, 1, 'walk', 2), ('guard', EX - .9, -(G + .5), 0, -1, 'idle', 0),
            ('guest_a', EX + 4, -(G + 1.2), -1, 0, 'walk', 0), ('guest_g', EX + 4.6, -(G + .9), -1, 0, 'walk', 3),
            ('tourist', EX - 6, -(G + 1.3), 1, 0, 'walk', 5), ('guest_f', EX + 8, -(G + 1.4), -1, 0, 'walk', 2),
            ('guest_b', 9.2, -17.4, 1, 1, 'play', 0), ('guest_h', 10.8, -17.5, -1, 1, 'play', 1), ('dealer', 10, -15, 0, -1, 'idle', 0),
            ('guest_c', 13.2, -21.2, 1, 1, 'play', 1), ('socialite', 15, -21.4, -1, 1, 'play', 0), ('dealer', 14, -19, 0, -1, 'idle', 0),
            ('mogul', 17.2, -18.2, 1, 1, 'play', 0), ('guest_d', 19, -18.3, -1, 1, 'play', 1), ('janitor', 7, -20.5, 1, 0, 'walk', 2)):
        person(v, x, y, dx, dy, anim, f)
    dusk_sky()
    C.add_sun((66, 0, 37), 3.1, (1, .74, .52), 18)                 # the low sun, behind the camera, warm on the fronts
    C.add_sun((40, 0, -150), .9, (.7, .7, 1), 60)                  # cool sky fill from the far side
    # camera: across the street, the doors right of centre, the left third left quiet for the logo and menu
    cam = bpy.data.cameras.new('key')
    cam.lens = 30
    cam.dof.use_dof, cam.dof.aperture_fstop, cam.dof.focus_distance = True, 2.4, 16.
    o = bpy.data.objects.new('key', cam)
    o.location = (23.5, -35.8, 1.45)
    o.rotation_euler = (Vector((5, -23, 2.9)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = 2400, 1350
    s.render.film_transparent = False
