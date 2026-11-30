# The neighbourhood around each casino: the rest of the Strip, the rival next door, the house's own hotel tower,
# a fountain plaza, parking and a skyline fading into the haze. Baked per casino in two lights (render.py -- district
# prop=<id>), drawn behind the casino by district.js, which adds the sky and everything that moves.
#
# The backdrop is drawn before the casino, so whatever stands in front of the building or beside its open (front and
# right) edges must stay low, or the casino would cover it: tall things go behind the back walls or well to the side.
# Grid coordinates (gx, gy) as in the game; Blender's y is -gy.
import bpy, math
from common import mat, tex_mat, box, cyl, sph, text, palette, add_sun, set_world, OUT, EMIT, LIGHTS
import room as RM
import props as PR

NIGHT = []      # (emission strength socket, day value, night value)
POINTS = {'beacons': [], 'searchlights': [], 'jets': [], 'pool': None}


def lot(a, b, c, d, h, m, z=-.33, bevel=0.):
    """A block covering gx a..b and gy c..d, its base at z."""
    return box(b - a, d - c, h, (a + b) / 2, -(c + d) / 2, z, m, bevel=bevel)


def glowing(name, color, power, day=.25):
    """An emissive material that is dimmed in the day bake and full at night."""
    m = mat(name, color, .3, emit=color, power=power)
    s = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
    NIGHT.append((s, s.default_value * day, s.default_value))
    return m


def facade(name, glass, frame, cols=.42, rows=.56, share=.24, lit=(1, .8, .52)):
    """Curtain wall: a window grid along the face (x + y) and up z, with a share of windows lit at night."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
    n = nt.nodes.new
    co, sep, add, comb = n('ShaderNodeTexCoord'), n('ShaderNodeSeparateXYZ'), n('ShaderNodeMath'), n('ShaderNodeCombineXYZ')
    nt.links.new(co.outputs['Object'], sep.inputs[0])
    nt.links.new(sep.outputs['X'], add.inputs[0])
    nt.links.new(sep.outputs['Y'], add.inputs[1])
    nt.links.new(add.outputs[0], comb.inputs['X'])
    nt.links.new(sep.outputs['Z'], comb.inputs['Y'])
    br = n('ShaderNodeTexBrick')
    br.offset, br.squash = 0, 1
    br.inputs['Color1'].default_value, br.inputs['Color2'].default_value = (0, 0, 0, 1), (1, 1, 1, 1)
    br.inputs['Scale'].default_value, br.inputs['Mortar Size'].default_value = 1, .05
    br.inputs['Brick Width'].default_value, br.inputs['Row Height'].default_value = cols, rows
    nt.links.new(comb.outputs[0], br.inputs['Vector'])
    mix = n('ShaderNodeMix')
    mix.data_type = 'RGBA'
    sock = lambda socks, ident: next(x for x in socks if x.identifier == ident)
    sock(mix.inputs, 'A_Color').default_value, sock(mix.inputs, 'B_Color').default_value = (*glass, 1), (*frame, 1)
    nt.links.new(br.outputs['Fac'], sock(mix.inputs, 'Factor_Float'))  # Fac is 1 on the mortar: the frames
    nt.links.new(sock(mix.outputs, 'Result_Color'), b.inputs['Base Color'])
    rough = n('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value, rough.inputs['To Max'].default_value = .16, .45
    nt.links.new(br.outputs['Fac'], rough.inputs['Value'])
    nt.links.new(rough.outputs['Result'], b.inputs['Roughness'])
    b.inputs['Metallic'].default_value = .55
    b.inputs['Coat Weight'].default_value = .25
    # lit windows: a random share of the panes, never the frames
    pick = n('ShaderNodeMath')
    pick.operation, pick.inputs[1].default_value = 'GREATER_THAN', 1 - share
    nt.links.new(br.outputs['Color'], pick.inputs[0])
    pane = n('ShaderNodeMath')
    pane.operation = 'SUBTRACT'
    pane.inputs[0].default_value = 1
    nt.links.new(br.outputs['Fac'], pane.inputs[1])
    on = n('ShaderNodeMath')
    on.operation = 'MULTIPLY'
    nt.links.new(pick.outputs[0], on.inputs[0])
    nt.links.new(pane.outputs[0], on.inputs[1])
    varied = n('ShaderNodeMath')                                     # some rooms brighter than others
    varied.operation = 'MULTIPLY_ADD'
    varied.inputs[1].default_value, varied.inputs[2].default_value = 2.2, -1.1
    nt.links.new(br.outputs['Color'], varied.inputs[0])
    lit_on = n('ShaderNodeMath')
    lit_on.operation = 'MULTIPLY'
    nt.links.new(on.outputs[0], lit_on.inputs[0])
    nt.links.new(varied.outputs[0], lit_on.inputs[1])
    level = n('ShaderNodeValue')
    strength = n('ShaderNodeMath')
    strength.operation = 'MULTIPLY'
    nt.links.new(lit_on.outputs[0], strength.inputs[0])
    nt.links.new(level.outputs[0], strength.inputs[1])
    nt.links.new(strength.outputs[0], b.inputs['Emission Strength'])
    b.inputs['Emission Color'].default_value = (*lit, 1)
    NIGHT.append((level.outputs[0], 0., 3. * EMIT))
    return m


def tower(a, b, c, d, h, fac, cap, crown=None, sign=None, sign_m=None, beacon=True, lights=0):
    """A hotel tower on lot a..b x c..d, h high, with a parapet, rooftop plant and an optional crown and name."""
    lot(a, b, c, d, h + .33, fac, bevel=.04)
    lot(a - .15, b + .15, c - .15, d + .15, .35, cap, z=h, bevel=.02)
    w, dd = b - a, d - c
    box(w * .4, dd * .4, .9, (a + b) / 2 - w * .15, -(c + d) / 2, h + .35, cap, bevel=.03)
    if crown:
        lot(a + .6, b - .6, c + .6, d - .6, 1.6, crown, z=h + .35, bevel=.03)
        lot(a + 1.4, b - 1.4, c + 1.4, d - 1.4, 1.1, crown, z=h + 1.95, bevel=.03)
    if sign:
        size = min(2.3, w / (len(sign) * .6))
        text(sign, size, (a + b) / 2, -d - .06, h - size, sign_m, depth=.06)
    top = h + (3.1 if crown else 1.3)
    if beacon:
        POINTS['beacons'].append([round(a + .5, 2), round(c + .5, 2), round(top, 2)])
        POINTS['beacons'].append([round(b - .5, 2), round(c + .5, 2), round(top, 2)])
    for _ in range(lights):
        POINTS['searchlights'].append([round((a + b) / 2, 2), round((c + d) / 2, 2), round(top, 2)])


def parked_car(gx, gy, turn, paint, z=0.):
    before = set(bpy.data.objects)
    PR.car(paint)
    p = bpy.data.objects.new('parked', None)
    bpy.context.collection.objects.link(p)
    for o in set(bpy.data.objects) - before - {p}:
        if o.parent is None:
            o.parent = p
    p.location, p.rotation_euler = (gx, -gy, z), (0, 0, turn)


def shrub(gx, gy, m, r=.32):
    sph(r, gx, -gy, r * .55, m, sc=(1, 1, .7), seg=10)


def build():
    """The surroundings for the casino last picked with RM.use(); call after RM.build_shell()."""
    G, E = RM.GRID, RM.ENTRY_X
    P = palette()
    plaza = mat('plaza', (.32, .3, .28), .8)
    desert = mat('desert', (.34, .26, .18), .95)
    pave = tex_mat('pavement', OUT + '/pavement.png', scale=.5, rough=.85)
    tar = tex_mat('asphalt', OUT + '/asphalt.png', scale=.3, rough=.95)
    gravel = mat('gravel', (.5, .42, .33), .95)
    lawn = mat('lawn', (.13, .26, .09), .9)
    leaf = mat('agave', (.18, .32, .2), .8)
    paint = mat('stall_paint', (.92, .92, .9), .6)
    white = mat('stucco', (.88, .87, .85), .5)
    graphite = mat('graphite', (.08, .08, .1), .35, clear=.5)
    gold = P['brass']
    silver = mat('silver_trim', (.8, .82, .86), .2, 1.)
    water = mat('fountain_water', (.01, .16, .26), .04, clear=1.)
    wn = water.node_tree.nodes['Principled BSDF']
    wn.inputs['Emission Color'].default_value = (.15, .65, 1, 1)
    NIGHT.append((wn.inputs['Emission Strength'], 0., 2.2 * EMIT))

    # ---- ground: plaza out to the haze, the median and car park across the Strip, a service road behind ----
    lot(-36, G + 36, -36, G, .3, desert)
    for a, b, c, d in ((-28, -2, -8, G), (-1, G + 1, -8, -.5), (G + 1, G + 33, -17, G), (-14, -1, -20, -7)):
        lot(a, b, c, d, .31, plaza)                                    # concrete aprons around the buildings
    for gx in range(-30, G + 32, 6):
        RM.street_lamp(gx, 18.2)                                       # the service road
        RM.street_lamp(gx + 3, -(G + 15.5))                            # the car park across the Strip
    lot(-36, G + 36, G + 8.4, G + 22, .3, tar)
    lot(-36, G + 36, G + 8.4, G + 10.2, .36, gravel)
    for gx in range(-34, G + 34, 3):
        shrub(gx + .5, G + 9.3, leaf, .36)
    for gx in range(-34, G + 34, 2):
        box(.08, 3.6, .01, gx, -(G + 12.6), .01, paint, bevel=0)
    for i, gx in enumerate(range(-30, G + 30, 5)):
        if i % 3 != 1:
            parked_car(gx + 1, G + 12.6, math.pi / 2, (.75, .75, .78) if i % 2 else (.05, .07, .12))
    lot(-36, G + 36, -22.5, -18.5, .32, tar)
    for gx in range(-34, G + 34, 3):
        box(1.2, .1, .01, gx, 20.5, -.01, mat('lanepaint', (.9, .78, .3), .6), bevel=0)

    # ---- left: the rival, The Silver Spur: a low casino on the Strip, its tower behind, a pylon by the road ----
    lot(-26, -4, 3, G - 6, 3.6, white, bevel=.03)
    lot(-26.2, -3.8, 2.8, G - 5.8, .45, silver, z=3.27)
    shop = mat('shopfront', (.03, .05, .07), .05, .6, clear=1.)
    box(21.2, .05, 1.3, -15, -(G - 6.03), .2, shop, bevel=0)
    box(.05, G - 9.4, 1.3, -3.97, -(G / 2 - 1.5), .2, shop, bevel=0)
    for gx in range(-25, -4, 2):
        box(.12, .3, 3.2, gx + .5, -(G - 6.1), 0, silver, bevel=0)
    red = glowing('spur_neon', (1, .08, .12), 9.)
    box(21.6, .06, .18, -15, -(G - 6.04), 2.55, red, bevel=0)
    box(.06, G - 9, .18, -3.96, -(G / 2 - 1.5), 2.55, red, bevel=0)
    text('THE  SILVER  SPUR', .95, -15, -(G - 6.08), 1.75, glowing('spur_letters', (1, .86, .62), 6.), depth=.05)
    lot(-17, -13, G - 6, G - 3, .08, graphite, z=1.7)                    # porte-cochere roof
    for gx, gy in ((-16.7, G - 3.3), (-13.3, G - 3.3)):
        cyl(.1, 1.75, gx, -gy, -.03, silver, seg=12)
    lot(-17, -13, G - 6, G, .05, tar, z=-.04)
    tower(-22, -9, -6, 0, 17, facade('spur_glass', (.02, .05, .1), (.72, .74, .78)), silver, sign='SILVER  SPUR',
          sign_m=glowing('spur_crown', (1, .2, .25), 8.), lights=1)
    for gx, gy in ((-7, G - 1.6),):                                     # roadside pylon, set back behind the sidewalk
        box(.35, .35, 6.2, gx - 1.1, -gy, 0, graphite)
        box(.35, .35, 6.2, gx + 1.1, -gy, 0, graphite)
        box(3.2, .5, 2.6, gx, -gy, 5.6, white, bevel=.06)
        text('SILVER', .62, gx, -gy - .27, 7.35, red, depth=.04)
        text('SPUR', .78, gx, -gy - .27, 6.45, glowing('spur_pylon', (1, .86, .62), 7.), depth=.04)
        sph(.28, gx, -gy, 8.5, glowing('spur_star', (1, .9, .7), 10.), seg=12)
    for gx in (-25, -21, -17, -11, -7):
        RM.palm_tree(gx, -(G - 4.5))

    # ---- behind the house: its own hotel tower on a podium, a parking garage to the left ----
    lot(1, G - 1, -6.5, -1.2, 3.1, white, bevel=.03)
    lot(.8, G - .8, -6.7, -1, .3, gold, z=2.75)
    half = 5 + G * .12
    cx = G * .55
    tower(cx - half, cx + half, -13, -7, 20 + G * .2,
          facade('house_glass', (.22, .13, .03), (.94, .92, .88), lit=(1, .78, .45)), gold, crown=gold,
          sign=RM.L['name'], sign_m=glowing('house_crown', (1, .78, .4), 8.), lights=2)
    deck = mat('garage_deck', (.55, .54, .52), .8)
    for k in range(5):
        lot(-12, -3, -19, -8, .22, deck, z=k * 1.05 - .03)
        box(9, .12, .5, -7.5, 8.05, k * 1.05 + .19, white, bevel=0)
    for gx in (-11.8, -7.5, -3.2):
        for gy in (-18.8, -13.5, -8.2):
            box(.25, .25, 4.25, gx, -gy, 0, white, bevel=0)
    for i, gx in enumerate((-11, -9.4, -7.8, -6.2, -4.6)):
        if i != 2:
            parked_car(gx, -16.8, math.pi / 2, ((.5, .02, .05), (.9, .9, .9), (.04, .42, .42), (.1, .1, .12), (.6, .5, .3))[i], z=4.39)

    # ---- right: the Starlite tower at the back, a fountain plaza beside the casino, a low pavilion past it ----
    tower(G + 5, G + 14, -15, -6, 25, facade('starlite_glass', (.1, .03, .2), (.78, .72, .9), lit=(.85, .8, 1)),
          graphite, crown=silver, sign='STARLITE', sign_m=glowing('starlite_sign', (.75, .4, 1), 8.), lights=1)
    lot(G + 3, G + 16, -6, .5, 2.6, graphite, bevel=.03)
    box(13, .06, .16, G + 9.5, -.53, 2.1, glowing('starlite_band', (.55, .35, 1), 7.), bevel=0)
    x0, x1, y0, y1 = G + 6, G + 19, 6, G - 3
    lot(x0 - .4, x1 + .4, y0 - .4, y1 + .4, .45, white, bevel=.04)    # coping
    lot(x0, x1, y0, y1, .47, water)
    POINTS['pool'] = [x0, y0, x1 - x0, y1 - y0]
    for i in range(7):
        for j in range(2):
            POINTS['jets'].append([round(x0 + 1 + i * (x1 - x0 - 2) / 6, 2), round(y0 + (y1 - y0) * (.33 + j * .34), 2)])
    for gy in range(int(y0), int(y1) + 1, 4):
        RM.palm_tree(G + 4, -gy)
        RM.palm_tree(x1 + 1.8, -(gy + 2))
    for gx, gy in ((x0 - 1.2, y0 - 1.2), (x1 + 1.2, y0 - 1.2), (x0 - 1.2, y1 + 1.2), (x1 + 1.2, y1 + 1.2)):
        RM.street_lamp(gx, -gy)
    lot(x0 - 2, x1 + 3, y1 + 1.4, G + .2, .36, lawn)
    lot(G + 24, G + 31, 2, G - 4, 2.3, white, bevel=.03)
    lot(G + 23.6, G + 31.4, 1.6, G - 3.6, .14, gold, z=1.95)
    box(.06, G - 7, .6, G + 23.97, -(G / 2 - 1), 1.2, glowing('pavilion_glow', (1, .85, .6), 3.), bevel=0)

    # ---- the far skyline: towers past the service road, fading into the haze ----
    far = [(-30, 20, 'spur'), (-16, 28, 'a'), (-2, 22, 'b'), (G + 1, 31, 'a'), (G + 18, 24, 'b'), (G + 30, 19, 'a')]
    glass = {'a': facade('far_a', (.02, .1, .12), (.8, .82, .85)), 'b': facade('far_b', (.14, .09, .04), (.85, .83, .78)),
             'spur': facade('far_c', (.06, .08, .14), (.6, .65, .75), lit=(.8, .9, 1))}
    for gx, h, k in far:
        tower(gx, gx + 7, -32, -25, h, glass[k], graphite, beacon=True)


def fade(x0, x1, y0, y1, edge):
    """Every surface fades to transparent outside gx x0..x1, gy y0..y1, over edge tiles: the backdrop dissolves into
    the haze the sky is drawn with, instead of ending in a hard line."""
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not out or not out.inputs['Surface'].links:
            continue
        src = out.inputs['Surface'].links[0].from_socket
        geo, sep = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(geo.outputs['Position'], sep.inputs[0])
        alpha = None
        for axis, lo, hi in (('X', x0, x1), ('Y', -y1, -y0)):
            for a, b in ((lo - edge, lo), (hi + edge, hi)):
                r = nt.nodes.new('ShaderNodeMapRange')
                r.interpolation_type, r.clamp = 'SMOOTHSTEP', True
                r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b
                nt.links.new(sep.outputs[axis], r.inputs['Value'])
                if alpha is None:
                    alpha = r.outputs['Result']
                else:
                    mul = nt.nodes.new('ShaderNodeMath')
                    mul.operation = 'MULTIPLY'
                    nt.links.new(alpha, mul.inputs[0])
                    nt.links.new(r.outputs['Result'], mul.inputs[1])
                    alpha = mul.outputs[0]
        clear, mix = nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(alpha, mix.inputs['Fac'])
        nt.links.new(clear.outputs[0], mix.inputs[1])
        nt.links.new(src, mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])


def light(kind):
    """day: the room's sun and sky, panes dark. night: a low moon, lamps and windows on, signs at full."""
    night = kind == 'night'
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.data.type != 'SUN':
            o.visible_glossy = False
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.data.type == 'SUN':
            o.hide_render = night != o.name.startswith('moon')
    if night:
        if not any(o.name.startswith('moon') for o in bpy.data.objects):
            m = add_sun((40, 0, 150), .18, (.55, .62, 1), 6)
            m.name = 'moon'
            LIGHTS.remove(m)
            m.hide_render = False
        set_world((.04, .045, .12), .45)
    else:
        set_world((.78, .78, .84), 1.15 * RM.L.get('light', 1))
    for sock, day, full in NIGHT:
        sock.default_value = full if night else day
