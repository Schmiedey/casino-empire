# Scene kit shared by every art script: engine setup, isometric camera, lights, materials, primitives.
import bpy, bmesh, math, os, json
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'out')
FONT = '/System/Library/Fonts/Supplemental/Futura.ttc'
TILE_W = 64
SCALE = 3  # sprites are rendered at 3x the game's base tile size
PPU = TILE_W / math.sqrt(2) * SCALE  # pixels per Blender unit
ELEV = math.radians(30)  # sin(30deg) = 0.5, which gives the game's 2:1 tile
EMIT = .42  # global trim on emissive materials, tuned so lights keep their color under AgX

_mats = {}
LIGHTS = []
meta = {}


def setup_engine(samples=64, persistent=False, gpu=False):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'  # small sprites: the CPU is quicker than Metal once kernel compiles and scene sync are counted
    if gpu:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        s.cycles.device = 'GPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.use_persistent_data = persistent
    s.view_settings.view_transform = 'AgX'
    try:
        s.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    LIGHTS.clear()


def clear_props():
    keep = {id(l) for l in LIGHTS}
    for o in list(bpy.data.objects):
        if o.type != 'CAMERA' and o.name not in {l.name for l in LIGHTS}:
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if not m.users:
            bpy.data.meshes.remove(m)
    for c in list(bpy.data.curves):
        if not c.users:
            bpy.data.curves.remove(c)


def iso_camera(res_x, res_y, target=(0, 0, 0)):
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = max(res_x, res_y) / PPU
    cam.clip_end = 400
    o = bpy.data.objects.new('cam', cam)
    bpy.context.collection.objects.link(o)
    t = Vector(target)
    d = Vector((math.cos(ELEV) / math.sqrt(2), -math.cos(ELEV) / math.sqrt(2), math.sin(ELEV)))
    o.location = t + d * 60
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = res_x, res_y
    s.render.resolution_percentage = 100
    bpy.context.view_layer.update()
    return o


def anchor_px(cam, point=(0, 0, 0)):
    """Pixel position of a world point in the current render."""
    from bpy_extras.object_utils import world_to_camera_view
    s = bpy.context.scene
    c = world_to_camera_view(s, cam, Vector(point))
    return c.x * s.render.resolution_x, (1 - c.y) * s.render.resolution_y


def add_sun(rot, energy, color, angle=30):
    d = bpy.data.lights.new('sun', 'SUN')
    d.energy, d.color, d.angle = energy, color, math.radians(angle)
    o = bpy.data.objects.new(f'sun{len(LIGHTS)}', d)
    o.rotation_euler = [math.radians(a) for a in rot]
    bpy.context.collection.objects.link(o)
    LIGHTS.append(o)
    return o


def set_world(color, strength):
    w = bpy.data.worlds.get('w') or bpy.data.worlds.new('w')
    w.use_nodes = True
    n = w.node_tree.nodes['Background']
    n.inputs[0].default_value = (*color, 1)
    n.inputs[1].default_value = strength
    bpy.context.scene.world = w


def rig_lights():
    # Warm tungsten key from upper screen-left, cool fill from the right, oxblood bounce off the carpet.
    add_sun((52, 0, -12), 3.4, (1.0, 0.83, 0.64), 28)
    add_sun((62, 0, 95), 0.75, (0.62, 0.74, 1.0), 45)
    add_sun((180, 0, 0), 0.5, (0.8, 0.22, 0.2), 80)
    set_world((0.36, 0.28, 0.26), 0.55)


def set_pass(kind, catcher=None, subjects=()):
    """kind: beauty | glow | shadow. Adjusts lights, world and visibility for that pass."""
    for l in LIGHTS:
        l.hide_render = kind == 'glow' or (kind == 'shadow' and l is not LIGHTS[0])
    # A steep, soft light for the shadow layer: short contact shadows that stay inside the sprite frame.
    LIGHTS[0].rotation_euler = [math.radians(v) for v in ((20, 0, -40) if kind == 'shadow' else (52, 0, -12))]
    LIGHTS[0].data.angle = math.radians(45 if kind == 'shadow' else 28)
    if kind == 'glow':
        set_world((0, 0, 0), 0)
    elif kind == 'beauty':
        set_world((0.36, 0.28, 0.26), 0.55)
    else:
        set_world((1, 1, 1), 0.35)
    if catcher:
        catcher.hide_render = kind != 'shadow'
    for o in subjects:
        o.visible_camera = kind != 'shadow'


def mat(name, color=(.5, .5, .5), rough=.5, metal=0., emit=None, power=0., clear=0., glass=0.):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = clear
    b.inputs['Transmission Weight'].default_value = glass
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = power * EMIT
    _mats[name] = m
    return m


def tex_mat(name, path, scale=1., rough=.9, wall=False):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(path)
    co = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale, scale, scale)
    if wall:  # axis-aligned walls: run the texture along whichever horizontal axis the wall follows, and up Z
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        add = nt.nodes.new('ShaderNodeMath')
        comb = nt.nodes.new('ShaderNodeCombineXYZ')
        nt.links.new(co.outputs['Object'], sep.inputs[0])
        nt.links.new(sep.outputs['X'], add.inputs[0])
        nt.links.new(sep.outputs['Y'], add.inputs[1])
        nt.links.new(add.outputs[0], comb.inputs['X'])
        nt.links.new(sep.outputs['Z'], comb.inputs['Y'])
        nt.links.new(comb.outputs[0], mp.inputs['Vector'])
    else:
        nt.links.new(co.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], img.inputs['Vector'])
    nt.links.new(img.outputs['Color'], b.inputs['Base Color'])
    _mats[name] = m
    return m


# Palette: linear-space colors picked to read as a 1962 Vegas interior.
def palette():
    return dict(
        walnut=mat('walnut', (.075, .03, .014), .38, clear=.3),
        walnut_dk=mat('walnut_dk', (.03, .012, .007), .42, clear=.2),
        brass=mat('brass', (.8, .55, .2), .28, 1.),
        brass_dk=mat('brass_dk', (.35, .22, .08), .4, 1.),
        chrome=mat('chrome', (.8, .82, .85), .12, 1.),
        leather=mat('leather', (.018, .01, .009), .45, clear=.2),
        ivory=mat('ivory', (.82, .72, .55), .5),
        black=mat('black', (.012, .012, .014), .35),
        white=mat('white', (.85, .84, .8), .45),
        bulb=mat('bulb', (1, .85, .6), .3, emit=(1, .72, .38), power=3.5),
        marble=mat('marble', (.75, .72, .68), .15, clear=.5),
        red=mat('red', (.5, .02, .02), .3, clear=.4),
    )


def _attach(o, m, parent, collection=True):
    if m is not None:
        o.data.materials.append(m)
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def _mesh(bm, name='m', smooth=False, angle=.6):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=angle)
    return bpy.data.objects.new(name, me)


def box(w, d, h, x=0, y=0, z=0, m=None, bevel=.012, rot=(0, 0, 0), parent=None):
    """Box whose base sits at height z, centered on x,y."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    o = _mesh(bm, 'box')
    o.location, o.rotation_euler = (x, y, z), rot
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 2, 'ANGLE'
    return _attach(o, m, parent)


def cyl(r, h, x=0, y=0, z=0, m=None, r2=None, seg=32, rot=(0, 0, 0), parent=None):
    """Cylinder/cone with its base at z (before rotation)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    o = _mesh(bm, 'cyl', True)
    o.location, o.rotation_euler = (x, y, z), rot
    return _attach(o, m, parent)


def sph(r, x=0, y=0, z=0, m=None, sc=(1, 1, 1), seg=24, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg // 2), radius=r)
    o = _mesh(bm, 'sph', True, 3.1)
    o.location, o.scale, o.rotation_euler = (x, y, z), sc, rot
    return _attach(o, m, parent)


def prism(outline, z0, z1, m=None, bevel=.0, parent=None):
    """Extrudes a closed XY outline from z0 to z1."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in outline]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _mesh(bm, 'prism', True, .7)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 3, 'ANGLE'
    return _attach(o, m, parent)


def tube(pts, r, m=None, closed=False, res=4, parent=None, taper=None):
    c = bpy.data.curves.new('tube', 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth, c.bevel_resolution, c.use_fill_caps = r, res, True
    sp = c.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
        if taper:
            sp.points[i].radius = taper(i / max(1, len(pts) - 1))
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new('tube', c)
    c.materials.append(m)
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def text(s, size, x=0, y=0, z=0, m=None, rot=(math.pi / 2, 0, 0), depth=.01, parent=None):
    """Upright text facing -Y by default, centered on x and z."""
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.size, c.extrude, c.align_x, c.align_y = s, size, depth, 'CENTER', 'CENTER'
    try:
        c.font = bpy.data.fonts.load(FONT, check_existing=True)
    except RuntimeError:
        pass
    o = bpy.data.objects.new('t', c)
    o.location, o.rotation_euler = (x, y, z), rot
    c.materials.append(m)
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def oval(a, b, p=2.6, n=72):
    """Superellipse outline: p=2 is an ellipse, higher is more of a rounded rectangle."""
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        pts.append((a * math.copysign(abs(c) ** (2 / p), c), b * math.copysign(abs(s) ** (2 / p), s)))
    return pts


def ring(cx, cy, z, r, wire, m, n=40):
    return tube([(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), z) for i in range(n)], wire, m, closed=True, res=1)


def render_to(name):
    os.makedirs(OUT, exist_ok=True)
    s = bpy.context.scene
    s.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


def save_meta(path='meta.json'):
    p = os.path.join(OUT, path)
    old = {}
    if os.path.exists(p):
        with open(p) as f:
            old = json.load(f)
    old.update(meta)
    with open(p, 'w') as f:
        json.dump(old, f)
