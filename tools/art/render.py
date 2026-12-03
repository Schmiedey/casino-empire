# Blender entry point: blender -b --factory-startup -P tools/art/render.py -- <groups> [only=name,name]
# Groups: props people room hero icons title. Raw frames and anchors go to tools/art/out for pack.py.
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C
from common import OUT, meta
import props as PR
import people as PE
import room as RM

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
only = next((a[5:].split(',') for a in argv if a.startswith('only=')), None)
groups = [a for a in argv if not a.startswith(('only=', 'pct=', 'prop=', 'tag='))]
# tag=name: a look-development render, saved as <key>_<tag>.png and left out of meta.json so pack.py ignores it.
TAG = next((a[4:] for a in argv if a.startswith('tag=')), None)


def render_props():
    C.setup_engine(96)
    C.clear_scene()
    C.rig_lights()
    for name, (fn, w, h, res) in PR.PROPS.items():
        if only and name not in only:
            continue
        C.clear_props()
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']:
            bpy.data.objects.remove(o)
        cam = C.iso_camera(res, res, target=(0, 0, PR.TARGET_Z.get(name, .55 if res > 192 else .05)))
        fn()
        subjects = [o for o in bpy.data.objects if o.type not in ('CAMERA', 'LIGHT', 'EMPTY')]
        pivot = bpy.data.objects.new('pivot', None)
        bpy.context.collection.objects.link(pivot)
        for o in subjects:
            o.parent = pivot
        bpy.ops.mesh.primitive_plane_add(size=12)
        catcher = bpy.context.active_object
        catcher.is_shadow_catcher = True
        rots = range(1) if name.startswith('trash') else PR.ROTS.get(name, range(4))
        for rot in rots:
            pivot.rotation_euler = (0, 0, -rot * math.pi / 2)
            bpy.context.view_layer.update()
            key = f'{name}_{rot}'
            meta[key] = {'anchor': C.anchor_px(cam), 'res': res}
            for kind, spp, pct in (('beauty', 96, 100), ('glow', 24, 50), ('shadow', 24, 50)):
                if os.path.exists(os.path.join(OUT, f'{key}__{kind}.png')):
                    continue
                C.set_pass(kind, catcher, subjects)
                bpy.context.scene.cycles.samples = spp
                bpy.context.scene.render.resolution_percentage = pct
                C.render_to(f'{key}__{kind}')
            print('DONE', key, flush=True)
        C.save_meta()


def render_people():
    C.setup_engine(28, persistent=True)
    C.clear_scene()
    C.rig_lights()
    res = 256
    for v in PE.VARIANTS:
        if only and v not in only:
            continue
        C.clear_props()
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']:
            bpy.data.objects.remove(o)
        cam = C.iso_camera(res, res, target=(0, 0, .5))
        j = PE.build(v)
        t0 = time.time()
        for dn, (dx, dy) in PE.DIRS.items():
            PE.face(j, dx, dy)
            for anim, f in PE.frames():
                PE.pose(j, anim, f)
                bpy.context.view_layer.update()
                key = f'{v}_{dn}_{anim}{f}'
                meta[key] = {'anchor': C.anchor_px(cam), 'res': res}
                if not os.path.exists(os.path.join(OUT, key + '.png')):
                    C.render_to(key)
        print('DONE', v, round(time.time() - t0), 's', flush=True)
        C.save_meta()


# Which casino the room group bakes: prop=oasis (default empire). Bigger casinos are framed wider and
# rendered at DENSITY of the empire's pixels per unit, so the image stays a sensible size.
PROP = next((a[5:] for a in argv if a.startswith('prop=')), 'empire')
DENSITY = {'empire': 1, 'oasis': 1, 'meridian': .8}


MASK = 'mask' in argv  # room group: render the floor mask instead of the beauty bake


def floor_mask():
    """Flat colours instead of the lit bake: each room's carpet in its own pure colour (red, green, blue,
    yellow in ROOMS order), everything else a holdout, so whatever stands in front of a floor cuts it out.
    themes.js tints exactly these pixels."""
    s = bpy.context.scene
    s.cycles.samples = 1
    s.cycles.use_denoising = False
    s.render.filter_size = 0.01
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    colors = [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1, 1, 0)]
    flat = {}
    for i, (name, *_rest) in enumerate(RM.ROOMS):
        m = bpy.data.materials.new(f'mask_{name}')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        em = nt.nodes.new('ShaderNodeEmission')
        em.inputs['Color'].default_value = (*colors[i], 1)
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
        flat[name] = m
    hold = bpy.data.materials.new('mask_holdout')
    hold.use_nodes = True
    hold.node_tree.nodes.clear()
    h = hold.node_tree.nodes.new('ShaderNodeHoldout')
    o = hold.node_tree.nodes.new('ShaderNodeOutputMaterial')
    hold.node_tree.links.new(h.outputs['Holdout'], o.inputs['Surface'])
    for ob in bpy.data.objects:
        if ob.type == 'LIGHT':
            ob.hide_render = True
        if not hasattr(ob.data, 'materials'):
            continue
        for slot in ob.material_slots:
            slot.material = flat.get(slot.material.name if slot.material else '', hold)
        if not ob.material_slots:
            ob.data.materials.append(hold)


def render_room():
    C.setup_engine(220, gpu=True)
    C.clear_scene()
    RM.use(PROP)
    RM.build_shell()
    RM.lights_for_room()
    if MASK:
        floor_mask()
    if TAG:  # look development: dress the main floor so the whole look can be judged
        place(HERO_LAYOUT)
    k = RM.GRID / 24
    res_x, res_y = round(4096 * k * DENSITY[PROP]), round(2816 * k * DENSITY[PROP])
    # keep room pixels per unit at the sprite scale's 5/6 (empire: under 4K wide)
    # the frame takes in the street along the front, so it is centred lower and a little wider
    cam = C.iso_camera(res_x, res_y, target=(RM.GRID / 2, -(RM.GRID / 2 + 3.5), .3))
    cam.data.ortho_scale = 44 * k
    bpy.context.view_layer.update()
    s = res_x / (44 * k)
    key = ('room' if PROP == 'empire' else f'room_{PROP}') + ('_mask' if MASK else '') + (f'_{TAG}' if TAG else '')
    meta[key] = {'anchor': C.anchor_px(cam), 'res': res_x, 'ppu': s}
    for arg in argv:
        if arg.startswith('pct='):
            bpy.context.scene.render.resolution_percentage = int(arg[4:])
            bpy.context.scene.cycles.samples = 48
    C.render_to(key)
    if not TAG:
        C.save_meta()


# The neighbourhood (district.py), baked in day and night light at a lower density than the room: it is the
# background, and a little softness reads as distance. Pixels per Blender unit; the game draws 45.25 at zoom 1.
DISTRICT_PPU = {'empire': 28, 'oasis': 26, 'meridian': 24}


def render_district():
    import district as DI
    C.setup_engine(128, gpu=True)
    C.clear_scene()
    RM.use(PROP)
    RM.build_shell()
    RM.lights_for_room()
    DI.build()
    G = RM.GRID
    DI.fade(-20, G + 20, -16, G + 10, 16)
    # frame everything that is not faded out: the ground to its transparent edge, and the tower tops
    pts = [(-36, -32, 0), (G + 36, -32, 0), (-36, G + 26, 0), (G + 36, G + 26, 0)] + [tuple(b) for b in DI.POINTS['beacons']]
    sx = [(gx - gy) * 32 for gx, gy, z in pts]
    sy = [(gx + gy) * 16 - z * 39.19 for gx, gy, z in pts]
    w, h = max(sx) - min(sx), max(sy) - min(sy)
    cx, cy = (max(sx) + min(sx)) / 2, (max(sy) + min(sy)) / 2
    gx, gy = (cx / 32 + cy / 16) / 2, (cy / 16 - cx / 32) / 2       # the ground point under the frame's centre
    zoom1, ppu = 64 / 2 ** .5, DISTRICT_PPU[PROP]
    res_x, res_y = round(w / zoom1 * ppu), round(h / zoom1 * ppu)
    cam = C.iso_camera(res_x, res_y, target=(gx, -gy, 0))
    cam.data.ortho_scale = max(w, h) / zoom1
    bpy.context.view_layer.update()
    key = 'district' if PROP == 'empire' else f'district_{PROP}'
    meta[key] = {'anchor': C.anchor_px(cam), 'res': res_x, 'ppu': ppu, 'points': DI.POINTS}
    print('DISTRICT', key, res_x, res_y, flush=True)
    pct = next((int(a[4:]) for a in argv if a.startswith('pct=')), 100)
    for kind, spp in (('day', 128), ('night', 192)):
        DI.light(kind)
        bpy.context.scene.cycles.samples = spp if pct == 100 else 32
        bpy.context.scene.render.resolution_percentage = pct
        C.render_to(f'{key}_{kind}' + (f'_{TAG}' if TAG else ''))
    if not TAG:
        C.save_meta()


HERO_LAYOUT = [('roulette_table', 10, -16), ('blackjack_table', 14, -20), ('blackjack_table', 6, -19), ('poker_table', 9, -22),
               ('drink_bar', 3, -15.5), ('lounge_sofa', 18, -16), ('decor_plant', 20, -19), ('decor_plant', 13, -13.2)] + \
              [('slot_machine' if i % 3 else 'diamond_slot', 4 + i * 1.3, -13.4) for i in range(7)]


def place(layout):
    """Builds props into the room scene at Blender (x, y) positions."""
    for name, x, y in layout:
        before = set(bpy.data.objects)
        PR.PROPS[name][0]()
        p = bpy.data.objects.new('p', None)
        bpy.context.collection.objects.link(p)
        for o in set(bpy.data.objects) - before - {p}:
            if o.parent is None:
                o.parent = p
        p.location = (x, y, 0)


def render_hero():
    C.setup_engine(256, gpu=True)
    C.clear_scene()
    RM.build_shell()
    RM.lights_for_room()
    # on the main floor (game y 12 to 24), looking in from the Strip toward the Lounge and the Showroom stage
    layout = HERO_LAYOUT
    place(layout)
    RM.ceiling(C.palette())
    C.set_world((.55, .55, .6), .5)
    RM.hero_camera()
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = 1920, 1080
    s.render.film_transparent = False
    C.render_to('hero')


def render_title():
    """The title screen: the neon sign logo in three states, then the dusk key art (title.py)."""
    import title as T
    pct = next((int(a[4:]) for a in argv if a.startswith('pct=')), 100)
    for state in ('off', 'a', 'b'):
        if only and f'logo_{state}' not in only:
            continue
        C.setup_engine(96 if pct == 100 else 24)
        C.clear_scene()
        T.logo(state)
        T.logo_lights(state != 'off')
        T.logo_camera()
        bpy.context.scene.render.resolution_percentage = pct
        C.render_to(f'logo_{state}')
    if not only or 'keyart' in only:
        C.setup_engine(256 if pct == 100 else 48, gpu=True)
        C.clear_scene()
        T.keyart(place, HERO_LAYOUT, PR, PE, RM)
        bpy.context.scene.render.resolution_percentage = pct
        C.render_to('keyart')


def render_icons():
    C.setup_engine(64)
    P = C.palette
    C.clear_scene()
    C.rig_lights()
    def cocktail():
        p = P()
        g = C.mat('cgl', (.8, .85, .9), .05, clear=1.)
        C.cyl(.2, .03, m=g); C.cyl(.03, .5, z=.02, m=g)
        C.cyl(.03, .32, z=.5, m=C.mat('coc', (.75, .2, .1), .1, clear=1.), r2=.34, seg=32)
        C.sph(.05, .14, -.05, .86, p['red'], seg=12)
        C.tube([(.14, -.05, .86), (.3, -.1, 1.05)], .008, p['brass'])
    def chips():
        c = PR.chips_of()
        for i, (x, y, n) in enumerate(((-.2, 0, 9), (.15, .1, 6), (.05, -.25, 12))):
            for k in range(n):
                C.cyl(.2, .05, x, y, k * .055, c[(i + (k // 3)) % 4] if k % 3 else C.mat('chip_edge', (.8, .78, .72), .4), seg=28)
    def book():
        p = P()
        C.box(.9, .62, .05, z=0, m=C.mat('cover', (.02, .16, .1), .4), bevel=.01)
        C.box(.82, .54, .1, z=.05, m=p['ivory'], bevel=.004)
        C.box(.05, .63, .06, z=.0, m=p['brass'], bevel=.004, y=0)
        C.tube([(-.3, -.1, .16), (-.05, -.1, .16)], .012, p['black']); C.tube([(.08, .1, .16), (.32, .1, .16)], .012, p['black'])
    def trophy():
        p = P()
        C.box(.4, .4, .12, m=p['walnut'], bevel=.015)
        C.cyl(.1, .06, z=.12, m=p['brass'], r2=.05); C.cyl(.035, .24, z=.16, m=p['brass'])
        C.cyl(.1, .36, z=.4, m=p['brass'], r2=.24, seg=32)
        for s in (-1, 1):
            C.tube([(s * .17, 0, .7), (s * .32, 0, .68), (s * .3, 0, .52), (s * .14, 0, .48)], .018, p['brass'])
    def bust():
        C.clear_props()
        PE.build('dealer')
    def wardrobe():
        p = P()
        gold = C.mat('brass_gold', (.85, .62, .18), .22, metal=1.)
        satin = C.mat('lapel_satin', (.018, .018, .022), .15, clear=.6)
        suit = C.mat('suit_charcoal', (.08, .075, .085), .5)
        shirt_col = C.mat('shirt_w', (.92, .9, .86), .4)
        tie_col = C.mat('tie_red', (.65, .05, .05), .3)
        hat_col = C.mat('hat_black', (.03, .03, .035), .45)
        C.cyl(.18, .025, 0, 0, .012, gold, seg=24)
        C.cyl(.02, .25, 0, 0, .12, gold, seg=16)
        C.cyl(.09, .15, 0, 0, .26, suit, seg=20).scale = (1.1, .75, 1)
        C.cyl(.11, .2, 0, 0, .36, suit, seg=20).scale = (1.16, .78, 1)
        C.sph(.115, 0, 0, .46, suit, sc=(1.16, .78, .5), seg=20)
        C.box(.034, .015, .18, 0, -.082, .38, shirt_col)
        for s in (-1, 1):
            C.box(.024, .014, .026, s * .024, -.086, .46, shirt_col, rot=(0, -s * .25, s * .2))
            C.box(.035, .016, .18, s * .042, -.086, .37, satin, bevel=.004, rot=(0, -s * .14, 0))
        C.box(.025, .012, .15, 0, -.09, .36, tie_col, bevel=.002)
        C.box(.022, .014, .008, 0, -.093, .39, gold, bevel=.002)
        C.box(.024, .01, .022, -.058, -.088, .43, gold, bevel=.002, rot=(0, 0, .28))
        C.tube([(-.035, -.092, .32), (0, -.095, .29), (.035, -.092, .32)], .004, gold)
        C.cyl(.03, .08, 0, 0, .48, gold, seg=16)
        C.sph(.04, 0, 0, .54, gold, seg=16)
        C.cyl(.19, .012, 0, .01, .56, hat_col, seg=24, rot=(.1, -.12, 0)).scale = (1.05, 1.2, 1)
        C.cyl(.11, .09, 0, 0, .57, hat_col, r2=.095, seg=20, rot=(.1, -.12, 0)).scale = (.92, 1.05, 1)
        C.cyl(.112, .02, 0, 0, .58, p['red'], seg=20, rot=(.1, -.12, 0)).scale = (.93, 1.06, 1)
    def rope():
        p = P()
        velvet = C.mat('rope_velvet', (.35, .01, .04), .6)
        for x in (-.4, .4):
            C.cyl(.12, .04, x, 0, 0, p['brass'], seg=24)
            C.cyl(.035, .7, x, 0, .04, p['brass'], seg=16)
            C.sph(.07, x, 0, .76, p['brass'], seg=16)
        C.tube([(-.4, 0, .66), (0, -.02, .42), (.4, 0, .66)], .04, velvet)
    icons = {'rooms': rope, 'build': PR.palm, 'games': PR.PROPS['slot_machine'][0], 'amenities': cocktail, 'staff': bust, 'wardrobe': wardrobe, 'finance': chips, 'research': book, 'goals': trophy}
    for name, fn in icons.items():
        C.clear_props()
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']:
            bpy.data.objects.remove(o)
        ht = {'rooms': .4, 'build': .5, 'games': .72, 'amenities': .5, 'staff': .75, 'wardrobe': .4, 'finance': .3, 'research': .08, 'goals': .4}[name]
        cam = C.iso_camera(256, 256, target=(0, 0, ht))
        cam.data.ortho_scale = {'rooms': 1.3, 'build': 1.6, 'games': 1.9, 'amenities': 1.35, 'staff': .9, 'wardrobe': .92, 'finance': 1.3, 'research': 1.35, 'goals': 1.3}[name]
        fn()
        for l in C.LIGHTS:
            l.hide_render = False
        C.render_to(f'icon_{name}')


for g in groups:
    {'props': render_props, 'people': render_people, 'room': render_room, 'district': render_district, 'hero': render_hero, 'icons': render_icons, 'title': render_title}[g]()
