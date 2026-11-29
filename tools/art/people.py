# Stylized jointed characters for Las Vegas 1962. Each frame is posed by rotating pivot empties.
import bpy, math
from common import mat, box, cyl, sph, tube, palette

SKIN = [
    (.72, .46, .32), (.55, .30, .18), (.30, .15, .08), (.13, .06, .035), (.80, .55, .40), (.90, .72, .62)
]
HAIR = {
    'black': (.01, .008, .008), 'brown': (.08, .035, .015), 'blond': (.62, .42, .13),
    'platinum': (.92, .88, .76), 'red': (.35, .06, .02), 'grey': (.52, .52, .52), 'silver': (.76, .76, .80)
}

VARIANTS = {
    # Classic Casino Guests
    'guest_a': dict(skin=0, hair='short', hc='brown', top=(.05, .09, .22), bot=(.04, .05, .1), jacket=True, lapel=True, tie=(.5, .03, .03), shoe_style='spectator'),
    'guest_b': dict(skin=4, hair='bob', hc='blond', top=(.5, .02, .04), bot=(.5, .02, .04), dress=True, pearls=True, shoe_style='heels'),
    'guest_c': dict(skin=2, hair='short', hc='black', top=(.65, .45, .12), bot=(.12, .08, .05), belt=True, shoe_style='oxford'),
    'guest_d': dict(skin=1, hair='bun', hc='black', top=(.02, .3, .28), bot=(.02, .3, .28), dress=True, pearls=True, shoe_style='heels'),
    'guest_e': dict(skin=4, hair='short', hc='grey', top=(.55, .5, .38), bot=(.2, .16, .1), jacket=True, lapel=True, shoe_style='oxford'),
    'guest_f': dict(skin=3, hair='afro', hc='black', top=(.45, .1, .4), bot=(.04, .03, .05), gold_chain=True),
    'guest_g': dict(skin=0, hair='bob', hc='red', top=(.75, .7, .55), bot=(.03, .08, .2), skirt=True, shoe_style='heels'),
    'guest_h': dict(skin=1, hair='short', hc='black', top=(.2, .35, .14), bot=(.25, .2, .14), hawaii=True, belt=True),
    
    # VIPs & Staff
    'whale': dict(skin=0, hair='short', hc='grey', top=(.7, .5, .12), bot=(.015, .015, .02), jacket=True, lapel=True, tie=(.015, .015, .02), shades=True, watch=True, pocket_square=(.85, .84, .8)),
    'cheater': dict(skin=2, hair='short', hc='black', top=(.03, .03, .04), bot=(.02, .02, .03), trench=True, hat='fedora', shades=True),
    'dealer': dict(skin=1, hair='pompadour', hc='brown', top=(.85, .84, .8), bot=(.012, .012, .016), vest=(.015, .015, .02), bow=True, garters=True),
    'guard': dict(skin=3, hair='short', hc='black', top=(.02, .05, .14), bot=(.012, .02, .05), guard_coat=True, cap='guard', badge=True),
    'entertainer': dict(skin=2, hair='pompadour', hc='black', top=(.88, .85, .78), bot=(.012, .012, .016), jacket=True, lapel='satin', bow=True, pocket_square=(.7, .02, .02), shoe_style='spectator'),
    'janitor': dict(skin=4, hair='short', hc='brown', top=(.05, .3, .32), bot=(.05, .3, .32), cap='janitor', keys=True),
    
    # 1962 Vegas Legends
    'boss': dict(skin=0, hair='slick', hc='silver', top=(.1, .09, .1), bot=(.08, .07, .08), jacket=True, vest=(.07, .06, .07), lapel='satin', tie=(.6, .45, .1), watch_chain=True, badge=True, shoe_style='spectator'),
    'crooner': dict(skin=0, hair='pompadour', hc='black', top=(.03, .04, .07), bot=(.02, .025, .04), jacket=True, lapel='satin', bow=True, watch=True, pocket_square=(.7, .02, .02), shoe_style='spectator'),
    'starlet': dict(skin=5, hair='marilyn', hc='platinum', top=(.6, .02, .04), bot=(.6, .02, .04), dress=True, fur_stole=True, pearls=True, shoe_style='heels'),
    'tycoon': dict(skin=4, hair='slick', hc='grey', top=(.74, .66, .52), bot=(.74, .66, .52), jacket=True, hat='stetson', bolo=True, western_buckle=True, cigar=True, shoe_style='boots'),
    'card_sharp': dict(skin=2, hair='slick', hc='black', top=(.85, .84, .8), bot=(.03, .03, .04), vest=(.06, .06, .08), hat='fedora', garters=True, mustache='pencil', pocket_square=(.8, .1, .1)),
    'socialite': dict(skin=0, hair='beehive', hc='black', top=(.02, .28, .16), bot=(.02, .28, .16), dress=True, opera_gloves=True, cat_eye=True, pearls=True, shoe_style='heels'),
    'tourist': dict(skin=4, hair='short', hc='brown', top=(.78, .7, .2), bot=(.75, .72, .64), camp_shirt=True, visor=True, camera=True, belt=True, shoe_style='loafer'),
    'mogul': dict(skin=1, hair='pompadour', hc='grey', top=(.34, .04, .08), bot=(.02, .02, .025), jacket=True, lapel='satin', shades=True, watch=True, pocket_square=(.85, .84, .8), gold_ring=True),
    
    # 8 Brand New Golden Age Additions
    'showgirl': dict(skin=4, hair='marilyn', hc='blond', top=(.85, .72, .2), bot=(.85, .72, .2), dress=True, headdress='showgirl', pearls=True, shoe_style='heels'),
    'magician': dict(skin=0, hair='slick', hc='black', top=(.03, .03, .03), bot=(.02, .02, .02), jacket=True, vest=(.85, .84, .8), cape=True, hat='tophat', bow=True, mustache='handlebar'),
    'elvis': dict(skin=0, hair='pompadour', hc='black', top=(.08, .08, .1), bot=(.05, .05, .06), jacket=True, high_collar=True, belt=True, western_buckle=True, aviators=True, shoe_style='boots'),
    'spy': dict(skin=0, hair='slick', hc='brown', top=(.18, .18, .2), bot=(.12, .12, .14), trench=True, hat='fedora', shades=True, briefcase=True),
    'madam': dict(skin=4, hair='bob', hc='red', top=(.45, .04, .08), bot=(.03, .03, .04), jacket=True, lapel='satin', skirt=True, hat='pillbox', pearls=True, shoe_style='heels'),
    'dice_roller': dict(skin=0, hair='short', hc='brown', top=(.8, .2, .15), bot=(.1, .1, .15), camp_shirt=True, hat='trilby', dice_cup=True, shoe_style='loafer'),
    'bouncer': dict(skin=1, hair='flattop', hc='black', top=(.12, .12, .14), bot=(.08, .08, .1), bouncer=True, lapel=True, tie=(.02, .02, .02), shades=True),
    'waitress': dict(skin=5, hair='bob', hc='blond', top=(.6, .03, .06), bot=(.02, .02, .03), dress=True, hat='fascinator', tray=True, shoe_style='heels'),

    # High Roller & Syndicate Roster (Batch 3)
    'mob_boss': dict(skin=0, hair='slick', hc='black', top=(.08, .08, .1), bot=(.06, .06, .08), jacket=True, lapel='satin', tie=(.85, .84, .8), hat='fedora', rose=True, cigar=True, gold_ring=True, shoe_style='spectator'),
    'jazz_sax': dict(skin=3, hair='short', hc='black', top=(.32, .05, .1), bot=(.02, .02, .03), turtleneck=True, hat='beret', shades=True, sax=True, shoe_style='loafer'),
    'duster_cowboy': dict(skin=0, hair='short', hc='brown', top=(.45, .28, .12), bot=(.12, .1, .08), duster=True, hat='stetson', bandana=True, shoe_style='boots'),
    'heiress': dict(skin=5, hair='bob', hc='platinum', top=(.85, .65, .72), bot=(.85, .65, .72), jacket=True, skirt=True, hat='picture', pearls=True, handbag=True, shoe_style='heels'),
    'champagne_hostess': dict(skin=4, hair='bun', hc='brown', top=(.06, .06, .08), bot=(.06, .06, .08), dress=True, sash=True, champagne=True, shoe_style='heels'),
    'pit_boxman': dict(skin=1, hair='slick', hc='grey', top=(.88, .86, .82), bot=(.02, .02, .03), vest=(.03, .03, .04), visor=True, garters=True, dice_stick=True, shoe_style='oxford'),
    'matador': dict(skin=0, hair='slick', hc='black', top=(.05, .45, .55), bot=(.05, .45, .55), jacket=True, epaulettes=True, sash=True, hat='montera', shoe_style='loafer'),
    'adventurer': dict(skin=4, hair='short', hc='grey', top=(.65, .6, .45), bot=(.6, .55, .4), safari=True, hat='pith', binoculars=True, belt=True, shoe_style='boots'),
}

DIRS = {'s': (1, 1), 'n': (-1, -1), 'e': (1, -1), 'se': (1, 0), 'ne': (0, -1)}
WALK = 6

def pivot(name, loc, parent):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    e.parent = parent
    bpy.context.collection.objects.link(e)
    return e

def limb(parent, loc, r0, r1, length, m, name):
    j = pivot(name, loc, parent)
    cyl(r0, length, 0, 0, -length, m, seg=14, parent=j)
    sph(r0, 0, 0, 0, m, seg=12, parent=j)
    return j

def build(v):
    d = VARIANTS[v]
    P = palette()
    skin = mat(f'skin{d["skin"]}', SKIN[d['skin']], .5)
    hair = mat(f'hair{d["hc"]}', HAIR[d['hc']], .5)
    top = mat(f'top_{v}', d['top'], .55)
    bot = mat(f'bot_{v}', d['bot'], .6)
    satin = mat(f'satin_{v}', (.018, .018, .022), .18, clear=.5)
    shirt_col = mat('shirt_white', (.88, .86, .82), .45)
    gold = mat('brass_gold', (.85, .62, .18), .22, metal=1.)
    chrome = P['chrome']
    shoe_col = mat(f'shoe_{v}', (.012, .01, .01), .3, clear=.4)
    pearl_col = mat('pearl', (.94, .92, .88), .15, clear=.6)
    fur_col = mat('fur_white', (.92, .9, .86), .9)
    turquoise = mat('turquoise', (.1, .62, .58), .25, clear=.3)

    jk = {}
    root = pivot('root', (0, 0, 0), None)
    body = pivot('body', (0, 0, .5), root)
    jk.update(root=root, body=body)

    # Legs & Shoes
    st = d.get('shoe_style', 'oxford')
    is_dress = d.get('dress') or d.get('skirt')
    for side, name in ((-1, 'L'), (1, 'R')):
        hip = limb(body, (side * .058, 0, .0), .048, None, .21, bot, 'hip' + name)
        knee = limb(hip, (0, 0, -.21), .04, None, .21, skin if is_dress else bot, 'knee' + name)
        if st == 'heels':
            box(.065, .13, .04, 0, -.025, -.255, shoe_col if not is_dress else top, bevel=.014, parent=knee)
            cyl(.012, .035, 0, .03, -.288, shoe_col, seg=10, parent=knee)
        elif st == 'spectator':
            box(.075, .15, .045, 0, -.025, -.255, shoe_col, bevel=.016, parent=knee)
            box(.062, .07, .022, 0, -.015, -.235, shirt_col, bevel=.008, parent=knee)
        elif st == 'boots':
            box(.078, .16, .052, 0, -.025, -.255, mat('boot_tan', (.35, .22, .1), .4), bevel=.016, parent=knee)
            box(.065, .04, .02, 0, .04, -.27, P['walnut_dk'], bevel=.008, parent=knee)
        else:
            box(.075, .15, .045, 0, -.025, -.255, shoe_col, bevel=.016, parent=knee)
        jk['hip' + name], jk['knee' + name] = hip, knee

    # Torso
    sph(.11, 0, 0, .02, bot, sc=(1.2 if d.get('bouncer') else 1.1, .8, .7), seg=18, parent=body)
    cyl(.105, .27, 0, 0, .01, top, seg=20, parent=body).scale = (1.25 if d.get('bouncer') else 1.12, .76, 1)
    sph(.115, 0, 0, .27, top, sc=(1.3 if d.get('bouncer') else 1.18, .78, .55), seg=18, parent=body)
    if is_dress:
        cyl(.2, .26, 0, 0, -.24, bot, r2=.09, seg=24, parent=body).scale = (1, .85, 1)

    # Cape & Duster
    if d.get('cape'):
        cyl(.14, .42, 0, .05, -.2, P['black'], r2=.2, seg=20, parent=body).scale = (1.2, .5, 1)
        cyl(.138, .4, 0, .048, -.19, P['red'], r2=.19, seg=20, parent=body).scale = (1.18, .48, 1)
    if d.get('duster'):
        cyl(.135, .38, 0, 0, -.22, mat('leather_duster', (.2, .12, .06), .5), r2=.18, seg=20, parent=body).scale = (1.15, .8, 1)

    # Belt / Buckle / Dice Cup / Sash
    if d.get('belt') or d.get('western_buckle'):
        cyl(.114, .035, 0, 0, .01, mat('belt_leather', (.08, .04, .02), .4), seg=20, parent=body).scale = (1.13, .77, 1)
        if d.get('western_buckle'):
            box(.065, .015, .042, 0, -.088, .022, gold, bevel=.004, parent=body)
            box(.048, .016, .028, 0, -.089, .022, turquoise, bevel=.003, parent=body)
        else:
            box(.045, .014, .03, 0, -.086, .022, gold, bevel=.004, parent=body)
    if d.get('dice_cup'):
        cyl(.028, .05, .09, -.04, .02, mat('dice_cup', (.08, .5, .15), .6), seg=12, parent=body)
    if d.get('sash'):
        cyl(.114, .05, 0, 0, .01, gold if v == 'champagne_hostess' else P['red'], seg=20, parent=body).scale = (1.14, .78, 1)

    # Shirt & Collar
    if d.get('jacket') or d.get('vest') or d.get('trench') or d.get('guard_coat') or d.get('bouncer'):
        box(.032, .012, .2, 0, -.083, .12, shirt_col, bevel=0, parent=body)
        box(.024, .014, .026, -.024, -.088, .26, shirt_col, rot=(0, .25, -.2), parent=body)
        box(.024, .014, .026, .024, -.088, .26, shirt_col, rot=(0, -.25, .2), parent=body)
    if d.get('turtleneck'): cyl(.07, .06, 0, 0, .26, P['black'], seg=16, parent=body)
    if d.get('bandana'): cyl(.072, .04, 0, -.02, .24, P['red'], seg=14, parent=body).scale = (1.1, 1.2, 1)
    if d.get('epaulettes'):
        for s in (-1, 1): box(.05, .06, .014, s * .13, 0, .29, gold, bevel=.002, parent=body)

    # High Collar (Elvis bolero)
    if d.get('high_collar'):
        cyl(.07, .06, 0, .02, .26, top, r2=.08, seg=16, parent=body).scale = (1.2, 1, 1)

    # Lapels & Vests
    lap = d.get('lapel')
    if lap:
        lm = satin if lap == 'satin' else top
        for s in (-1, 1): box(.034, .016, .19, s * .042, -.086, .11, lm, bevel=.004, rot=(0, -s * .14, 0), parent=body)
    if d.get('vest'):
        cyl(.112, .2, 0, 0, .07, mat(f'vest_{v}', d['vest'], .4), seg=20, parent=body).scale = (1.12, .78, 1)
        box(.045, .012, .2, 0, -.088, .08, shirt_col, bevel=0, parent=body)
    if d.get('watch_chain'):
        tube([(-.03, -.092, .13), (0, -.094, .10), (.03, -.092, .13)], .004, gold, parent=body)

    # Neckwear
    if d.get('bow'):
        box(.02, .014, .02, 0, -.094, .285, satin, bevel=.002, parent=body)
        for s in (-1, 1): box(.032, .012, .024, s * .03, -.093, .285, satin, bevel=.003, parent=body)
    elif d.get('tie'):
        box(.026, .01, .17, 0, -.09, .12, mat(f'tie_{v}', d['tie'], .4), bevel=0, parent=body)
        box(.022, .012, .008, 0, -.092, .15, gold, bevel=.002, parent=body)
    elif d.get('bolo'):
        for s in (-1, 1):
            cyl(.005, .2, s * .01, -.088, .08, P['black'], seg=8, parent=body)
            cyl(.007, .03, s * .01, -.088, .06, chrome, seg=8, parent=body)
        sph(.02, 0, -.092, .22, turquoise, sc=(1, .6, 1.3), seg=10, parent=body)
    if d.get('pearls'):
        for i in range(7):
            ang = -math.pi * .8 + math.pi * .6 * (i / 6)
            sph(.012, math.cos(ang) * .055, math.sin(ang) * .06 - .04, .25, pearl_col, seg=8, parent=body)
    if d.get('fur_stole'):
        cyl(.135, .085, 0, .02, .21, fur_col, r2=.15, seg=22, parent=body).scale = (1.25, 1.1, 1)
        for s in (-1, 1): cyl(.055, .16, s * .115, -.04, .08, fur_col, r2=.038, seg=16, rot=(.2, s * .1, 0), parent=body)

    # Accessories on body
    if d.get('pocket_square'):
        box(.024, .01, .022, -.058, -.088, .22, mat(f'psq_{v}', d['pocket_square'], .3), bevel=.002, rot=(0, 0, .28), parent=body)
    if d.get('badge'): sph(.018, .05, -.088, .22, gold, sc=(1, .6, 1.3), seg=10, parent=body)
    if d.get('keys'): cyl(.02, .006, .08, -.06, .01, gold, seg=12, rot=(math.pi / 2, 0, 0), parent=body)
    if d.get('rose'): sph(.014, -.055, -.088, .22, P['red'], seg=8, parent=body)
    if d.get('safari'):
        for s in (-1, 1): box(.035, .012, .04, s * .045, -.088, .18, top, bevel=.003, parent=body)
    if d.get('binoculars'):
        box(.055, .03, .035, .04, -.095, .12, P['black'], bevel=.003, parent=body)
        tube([(-.08, 0, .28), (.04, -.09, .14), (.09, 0, .05)], .005, mat('binoc_strap', (.2, .12, .06), .6), parent=body)
    if d.get('sax'):
        tube([(0, -.06, .22), (.04, -.09, .1), (.02, -.1, 0), (-.03, -.08, .04)], .012, gold, parent=body)
        cyl(.025, .04, -.03, -.08, .04, gold, r2=.045, seg=12, rot=(math.pi / 4, 0, 0), parent=body)
    if d.get('hawaii'):
        for x, z in ((-.05, .2), (.05, .12), (-.03, .06), (.06, .24)): sph(.02, x, -.083, z, mat('flower', (.9, .6, .1), .5), seg=8, parent=body)
    if d.get('camp_shirt'):
        for x in (-.04, .04): box(.015, .01, .24, x, -.082, .12, shirt_col, bevel=0, parent=body)
    if d.get('camera'):
        box(.065, .035, .045, .04, -.095, .12, mat('camera_body', (.15, .15, .15), .3), bevel=.004, parent=body)
        cyl(.016, .02, .04, -.11, .12, chrome, seg=14, rot=(math.pi / 2, 0, 0), parent=body)
        tube([(-.08, 0, .28), (.04, -.09, .14), (.09, 0, .05)], .005, mat('strap', (.3, .18, .08), .6), parent=body)

    # Arms & Props
    is_gloves = d.get('opera_gloves')
    for side, name in ((-1, 'L'), (1, 'R')):
        sh = limb(body, (side * .142, 0, .27), .036, None, .15, top if not is_gloves else mat('glove_black', (.012, .012, .015), .3), 'sh' + name)
        el = limb(sh, (0, 0, -.15), .03, None, .13, top if not is_gloves else mat('glove_black', (.012, .012, .015), .3), 'el' + name)
        sph(.032, 0, 0, -.15, skin if not is_gloves else mat('glove_black', (.012, .012, .015), .3), seg=10, parent=el)
        if d.get('garters'): cyl(.034, .022, 0, 0, -.04, P['black'], seg=14, parent=el)
        if side == -1 and d.get('watch'):
            cyl(.034, .018, 0, 0, -.12, gold, seg=14, parent=el)
            box(.012, .024, .01, 0, -.03, -.12, gold, bevel=.002, parent=el)
        if side == 1 and d.get('gold_ring'): sph(.012, 0, -.025, -.15, gold, seg=8, parent=el)
        if side == 1 and d.get('handbag'):
            box(.03, .08, .07, 0, -.04, -.14, mat('bag', (.9, .88, .85), .3), bevel=.004, parent=el)
            tube([(0, -.03, -.1), (0, -.04, -.07), (0, -.05, -.1)], .003, gold, parent=el)
        # Cocktail Tray (Waitress)
        if side == -1 and d.get('tray'):
            cyl(.12, .01, 0, -.06, -.16, gold, seg=20, parent=el)
            for ox in (-.03, .03): cyl(.02, .035, ox, -.06, -.15, mat('c_glass', (.85, .9, .95), .1, clear=1.), seg=10, parent=el)
        # Agent Briefcase
        if side == -1 and d.get('briefcase'):
            box(.03, .12, .09, 0, 0, -.22, mat('b_case', (.15, .1, .06), .4), bevel=.004, parent=el)
            tube([(0, -.02, -.16), (0, 0, -.14), (0, .02, -.16)], .004, gold, parent=el)
        if side == -1 and d.get('champagne'):
            cyl(.022, .09, 0, -.04, -.14, mat('c_bottle', (.05, .2, .08), .2, clear=1.), seg=12, parent=el)
            cyl(.01, .03, 0, -.04, -.08, gold, seg=10, parent=el)
        if side == -1 and d.get('dice_stick'):
            tube([(0, 0, -.14), (0, -.08, -.35), (0, -.14, -.42)], .005, mat('wood_rattan', (.4, .25, .1), .5), parent=el)
            box(.06, .015, .015, 0, -.14, -.42, mat('wood_rattan', (.4, .25, .1), .5), parent=el)
        jk['sh' + name], jk['el' + name] = sh, el

    # Head & Face
    head = pivot('head', (0, 0, .4), body)
    jk['head'] = head
    cyl(.036, .06, 0, 0, -.06, skin, seg=12, parent=head)
    sph(.115, 0, 0, .06, skin, sc=(.95, .95, 1.05), seg=24, parent=head)
    sph(.015, 0, -.116, .058, skin, seg=8, parent=head)
    for s in (-1, 1):
        sph(.018, s * .106, 0, .06, skin, sc=(.6, .8, 1.1), seg=10, parent=head)
        sph(.017, s * .046, -.106, .065, mat('eye', (.008, .008, .01), .2), seg=10, parent=head)
    if d.get('shades'):
        box(.18, .014, .036, 0, -.112, .075, P['black'], bevel=.004, parent=head)
        for s in (-1, 1): sph(.006, s * .085, -.105, .08, gold, seg=6, parent=head)
    elif d.get('aviators'):
        box(.18, .014, .038, 0, -.112, .072, mat('glass_dark', (.02, .02, .02), .1), bevel=.004, parent=head)
        box(.19, .015, .004, 0, -.114, .092, gold, bevel=.002, parent=head)
    elif d.get('cat_eye'):
        box(.18, .014, .036, 0, -.112, .075, P['black'], bevel=.004, parent=head)
        for s in (-1, 1): cyl(.018, .012, s * .088, -.11, .092, P['black'], seg=8, rot=(0, s * .4, 0), parent=head)
    if d.get('mustache'):
        if d['mustache'] == 'handlebar':
            box(.07, .012, .014, 0, -.115, .044, hair, bevel=.002, parent=head)
            for s in (-1, 1): cyl(.008, .02, s * .042, -.114, .05, hair, seg=6, rot=(0, s * .6, 0), parent=head)
        else: box(.055, .01, .012, 0, -.114, .042, hair, bevel=.002, parent=head)
    if d.get('cigar'):
        cyl(.008, .065, .03, -.12, .035, mat('cigar', (.28, .15, .08), .7), seg=8, rot=(math.pi / 2 - .2, .3, 0), parent=head)
        sph(.008, .045, -.17, .045, mat('cigar_ash', (.6, .6, .6), .9), seg=6, parent=head)

    # Hair
    hst = d.get('hair')
    if hst in ('short', 'slick', 'bob', 'bun'): sph(.118, 0, .045, .105, hair, sc=(1, .95, .9), seg=20, parent=head)
    if hst == 'bob': sph(.125, 0, .065, .04, hair, sc=(1.05, .8, 1.05), seg=20, parent=head)
    if hst == 'bun':
        sph(.065, 0, .095, .19, hair, seg=14, parent=head)
        box(.04, .008, .008, 0, .09, .22, gold, bevel=.002, parent=head)
    if hst == 'afro': sph(.16, 0, .03, .1, hair, seg=22, parent=head)
    if hst == 'flattop': box(.19, .18, .08, 0, .02, .11, hair, bevel=.012, parent=head)
    if hst == 'pompadour':
        sph(.122, 0, .03, .115, hair, sc=(1, 1.05, .95), seg=20, parent=head)
        cyl(.085, .08, 0, -.03, .145, hair, seg=16, rot=(math.pi / 6, 0, 0), parent=head).scale = (1, .8, 1)
    if hst == 'marilyn':
        sph(.126, 0, .04, .11, hair, sc=(1.05, 1, 1), seg=20, parent=head)
        for s in (-1, 1): sph(.075, s * .09, -.01, .08, hair, sc=(.8, .9, 1.2), seg=14, parent=head)

    # Showgirl Headdress
    if d.get('headdress') == 'showgirl':
        for i in range(5):
            ang = -math.pi * .35 + math.pi * .7 * (i / 4)
            cyl(.028, .19, math.cos(ang + math.pi/2) * .05, -.02, .15 + math.sin(ang + math.pi/2) * .06, mat('feather', (.95, .8, .85), .9), seg=10, rot=(0, -ang, 0), parent=head).scale = (.5, 1.4, 1)
        cyl(.118, .025, 0, 0, .115, gold, seg=20, parent=head)
        sph(.015, 0, -.115, .13, P['red'], seg=8, parent=head)

    # Hats
    hat = d.get('hat')
    if hat == 'fedora' or hat == 'trilby':
        c = mat(f'hat_{v}', (.03, .03, .035) if hat == 'fedora' else (.7, .6, .45), .5)
        cyl(.19, .012, 0, 0, .132, c, seg=24, parent=head).scale = (1.05, 1.2, 1)
        cyl(.11, .09, 0, -.01, .136, c, r2=.095, seg=20, parent=head).scale = (.92, 1.05, 1)
        cyl(.112, .02, 0, -.01, .145, P['red'] if hat == 'fedora' else P['black'], seg=20, parent=head).scale = (.93, 1.06, 1)
    elif hat == 'tophat':
        cyl(.17, .012, 0, 0, .13, P['black'], seg=22, parent=head)
        cyl(.105, .16, 0, 0, .135, P['black'], seg=20, parent=head)
        cyl(.107, .022, 0, 0, .145, P['red'], seg=20, parent=head)
    elif hat == 'stetson':
        c = mat('stetson_tan', (.74, .64, .5), .45)
        cyl(.22, .014, 0, 0, .125, c, seg=28, parent=head).scale = (1.05, 1.25, 1)
        for s in (-1, 1): cyl(.06, .012, s * .16, 0, .145, c, seg=16, rot=(0, s * .45, 0), parent=head).scale = (.6, 1.8, 1)
        cyl(.115, .11, 0, 0, .13, c, r2=.095, seg=24, parent=head).scale = (.9, 1.05, 1)
        cyl(.118, .018, 0, 0, .135, P['black'], seg=24, parent=head).scale = (.91, 1.06, 1)
    elif hat == 'pillbox':
        cyl(.11, .045, 0, .02, .135, mat(f'hat_{v}', d['top'], .5), seg=20, rot=(.15, 0, 0), parent=head)
        sph(.014, 0, -.08, .15, gold, seg=8, parent=head)
    elif hat == 'fascinator':
        cyl(.06, .015, .06, 0, .14, P['red'], seg=14, rot=(0, .3, 0), parent=head)
        cyl(.015, .1, .06, -.02, .15, P['black'], seg=8, rot=(0, .5, .2), parent=head)
    elif hat == 'beret':
        cyl(.15, .035, 0, .02, .12, P['black'], seg=20, rot=(.15, .2, 0), parent=head).scale = (1.1, 1.1, .7)
        sph(.01, 0, .02, .15, P['black'], seg=6, parent=head)
    elif hat == 'picture':
        cyl(.25, .012, 0, 0, .125, mat(f'hat_{v}', d['top'], .4), seg=28, parent=head).scale = (1.1, 1.15, 1)
        cyl(.11, .06, 0, 0, .13, mat(f'hat_{v}', d['top'], .4), seg=20, parent=head)
    elif hat == 'montera':
        cyl(.15, .06, 0, 0, .12, P['black'], seg=20, parent=head).scale = (1.3, .8, 1)
        for s in (-1, 1): sph(.04, s * .16, 0, .13, P['black'], seg=10, parent=head)
    elif hat == 'pith':
        cyl(.21, .014, 0, 0, .118, mat('khaki', (.7, .65, .5), .6), seg=24, parent=head).scale = (1.05, 1.2, 1)
        sph(.115, 0, 0, .14, mat('khaki', (.7, .65, .5), .6), sc=(.95, 1.05, .8), seg=20, parent=head)
    cap = d.get('cap')
    if cap == 'guard':
        cyl(.125, .07, 0, 0, .11, mat('guard_navy', (.02, .05, .14), .5), r2=.125, seg=20, parent=head)
        box(.15, .1, .012, 0, -.13, .115, P['black'], bevel=.004, parent=head)
        sph(.015, 0, -.12, .155, gold, sc=(1, .4, 1.2), seg=8, parent=head)
    elif cap == 'janitor':
        cyl(.125, .07, 0, 0, .11, mat('janitor_cap', (.5, .35, .05), .5), r2=.12, seg=20, parent=head)
        box(.15, .1, .012, 0, -.13, .115, P['black'], bevel=.004, parent=head)
    if d.get('visor'):
        cyl(.18, .012, 0, -.03, .11, mat('visor_green', (.05, .8, .3), .1, clear=1.), seg=24, parent=head).scale = (1.1, 1.3, 1)
        cyl(.12, .025, 0, 0, .105, shirt_col, seg=20, parent=head)

    return jk

def pose(j, anim, frame):
    rad = math.radians
    hipL = hipR = kneeL = kneeR = shL = shR = elL = elR = 0.
    bob = 0.
    if anim == 'walk':
        ph = 2 * math.pi * frame / WALK
        hipL, hipR = 30 * math.sin(ph), -30 * math.sin(ph)
        kneeL, kneeR = 40 * max(0, -math.sin(ph - .5)), 40 * max(0, math.sin(ph - .5))
        shL, shR = -24 * math.sin(ph), 24 * math.sin(ph)
        elL = elR = 18
        bob = .012 * abs(math.cos(ph))
    elif anim == 'idle':
        shL, shR, elL, elR = 3, 3, 8, 8
    elif anim == 'play':
        shL, shR = 52, 52
        elL, elR = (48, 62) if frame == 0 else (62, 44)
    for n, a in (('hipL', hipL), ('hipR', hipR), ('shL', shL), ('shR', shR)): j[n].rotation_euler = (rad(-a), 0, 0)
    j['kneeL'].rotation_euler = (rad(kneeL), 0, 0)
    j['kneeR'].rotation_euler = (rad(kneeR), 0, 0)
    j['elL'].rotation_euler = (rad(-elL), 0, 0)
    j['elR'].rotation_euler = (rad(-elR), 0, 0)
    j['body'].location = (0, 0, .5 + bob)

def face(j, dx, dy):
    j['root'].rotation_euler = (0, 0, math.atan2(dx, dy))

def frames():
    out = [('idle', 0)] + [('walk', i) for i in range(WALK)] + [('play', i) for i in range(2)]
    return out
