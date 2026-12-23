"""Every burger ingredient as its own model, rendered alone on a transparent background from one fixed camera,
so the website can stack the pictures. Also renders the finished-burger hero, the fries and the drinks.

  python burger.py <out dir> layers|hero|sides [width height samples]
"""
import sys, os, math, random, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Quaternion

ELEV = math.radians(30)      # camera height above the horizon
SPAN = 1.9                   # width of the picture in world units (a burger is 1.1 wide)
rnd = random.Random(5)

# ---------- small helpers ----------
def weld(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    return o
def rev(prof, mat, seg=96, x=0, y=0, z=0):
    o = lathe(x, y, z, prof, mat, seg); o.modifiers.clear(); return weld(o)
def disc(r, h, b0, b1=None, n=8):
    """profile of a puck with rounded bottom (b0) and top (b1) edges"""
    b1 = b0 if b1 is None else b1; k = max(2, int((r - b0) / .05)); P = [((r - b0) * i / k, 0) for i in range(k)]
    P += [(r - b0 + b0 * math.cos(a), b0 + b0 * math.sin(a)) for a in [-math.pi / 2 + i / n * math.pi / 2 for i in range(n + 1)]]
    P += [(r - b1 + b1 * math.cos(a), h - b1 + b1 * math.sin(a)) for a in [i / n * math.pi / 2 for i in range(n + 1)]]
    return P + [((r - b1) * i / k, h) for i in range(k - 1, -1, -1)]
def lumpy(o, strength, size, sub=2):
    if sub: mod(o, 'SUBSURF', levels=sub, render_levels=sub)
    t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = size
    m = mod(o, 'DISPLACE', texture=t, strength=strength, texture_coords='LOCAL'); m.mid_level = .5; return o
def polar(na, nr, fn, mat):
    """a surface over a disc: fn(rho 0..1, theta) -> (radius, z)"""
    def p(u, v):
        th, rho = (u + .5) * math.tau, v + .5; rr, z = fn(rho, th); return (rr * math.cos(th), rr * math.sin(th), z)
    return grid(1, 1, na, nr, p, mat)
def band(x, y, z, ri, ro, h, mat, seg=72):
    v = []; f = []
    for i in range(seg):
        a = i / seg * math.tau; c, s_ = math.cos(a), math.sin(a)
        v += [(ri * c, ri * s_, 0), (ro * c, ro * s_, 0), (ro * c, ro * s_, h), (ri * c, ri * s_, h)]
    for i in range(seg):
        a, b = i * 4, ((i + 1) % seg) * 4
        for k in range(4): f.append((a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4))
    o = mesh('band', v, f, mat, True); o.location = (x, y, z); weld(o)
    mod(o, 'BEVEL', width=min(.012, (ro - ri) / 2.6), segments=3); return o
def wob(th, seed, amp=.1, k=3):
    return 1 + amp * noise.noise(Vector((math.cos(th) * k, math.sin(th) * k, seed)))

# ---------- materials ----------
def m_crown():
    m = Mat('crown', '#b8651f', .34); m.set('Coat Weight', .35); m.set('Coat Roughness', .25)
    pos = m.node('SeparateXYZ'); m.link(m.node('TexCoord').outputs['Object'], pos.inputs[0])
    t = m.node('Math', operation='MULTIPLY'); t.inputs[1].default_value = 1 / .38; m.link(pos.outputs['Z'], t.inputs[0])
    col = m.ramp(t.outputs[0], [(.0, '#edc47c'), (.2, '#dba048'), (.6, '#bb6a22'), (1., '#934a15')])
    col = m.mix(col, m.ramp(m.noise(m.coord(), 5, 4, .6), [(.3, .82), (.7, 1.)]), .8)
    m.link(col, m.b.inputs['Base Color']); m.set('Subsurface Weight', .08); m.bump(m.noise(m.coord(), 30, 4, .6), .08, .01); return m.m
def m_heel():
    m = Mat('heel', '#cf8f43', .42); m.set('Coat Weight', .2)
    g = m.node('NewGeometry'); n = m.node('SeparateXYZ'); m.link(g.outputs['Normal'], n.inputs[0])
    topf = m.ramp(n.outputs['Z'], [(.75, 0.), (.95, 1.)]); v = m.coord()
    crumb = m.ramp(m.noise(v, 9, 5, .65), [(.25, '#c58a40'), (.5, '#ecd09a'), (.8, '#f6e6bf')])
    crust = m.ramp(m.noise(v, 4, 3, .6), [(.3, '#c07a2f'), (.7, '#d9a055')])
    m.link(m.mix(crust, crumb, topf, 'MIX'), m.b.inputs['Base Color'])
    vo = m.node('TexVoronoi'); vo.inputs['Scale'].default_value = 60; m.link(v, vo.inputs['Vector']); m.bump(vo.outputs['Distance'], .5, .012)
    m.link(m.ramp(topf, [(0, .4), (1, .85)]), m.b.inputs['Roughness']); return m.m
def m_beef():
    m = Mat('beef', '#3a1c0e', .55); m.set('Coat Weight', .1); m.set('Coat Roughness', .35); v = m.coord()
    n1 = m.noise(v, 6, 6, .7); n2 = m.noise(v, 42, 4, .7)
    col = m.ramp(n1, [(.3, '#2e1307'), (.52, '#5f2c12'), (.75, '#874a1f')])
    w = m.node('TexWave', bands_direction='X'); w.inputs['Scale'].default_value = 2.3; w.inputs['Distortion'].default_value = .5; m.link(v, w.inputs['Vector'])
    col = m.mix(col, m.ramp(w.outputs['Fac'], [(.8, 1.), (.93, .28)]), .85)
    m.link(col, m.b.inputs['Base Color']); m.link(m.ramp(n2, [(.3, .42), (.7, .8)]), m.b.inputs['Roughness'])
    vo = m.node('TexVoronoi'); vo.inputs['Scale'].default_value = 48; m.link(v, vo.inputs['Vector']); m.bump(vo.outputs['Distance'], .7, .015)
    m.bump(m.noise(v, 14, 3, .6), .5, .03); return m.m
def m_chicken():
    m = Mat('chicken', '#c9822b', .72); v = m.coord()
    col = m.ramp(m.noise(v, 7, 5, .7), [(.25, '#9c5513'), (.5, '#cf8a2e'), (.75, '#ebb85a')])
    m.link(col, m.b.inputs['Base Color']); m.set('Subsurface Weight', .1)
    vo = m.node('TexVoronoi'); vo.inputs['Scale'].default_value = 26; m.link(v, vo.inputs['Vector']); m.bump(vo.outputs['Distance'], .9, .03)
    m.bump(m.noise(v, 60, 3, .7), .5, .01); return m.m
def m_plain(name, col, rough, sss=0., coat=0., radius=None):
    m = Mat(name, col, rough)
    if sss: m.set('Subsurface Weight', sss); m.set('Subsurface Scale', .05)
    if radius: m.set('Subsurface Radius', radius)
    if coat: m.set('Coat Weight', coat); m.set('Coat Roughness', .12)
    return m
def m_lettuce():
    m = Mat('lettuce', '#6fae32', .5); m.set('Coat Weight', .0); m.set('Subsurface Weight', .3); m.set('Subsurface Radius', (.3, .8, .15)); m.set('Subsurface Scale', .04)
    L = m.node('VectorMath', operation='LENGTH'); m.link(m.node('TexCoord').outputs['Object'], L.inputs[0])
    t = m.node('Math', operation='MULTIPLY'); t.inputs[1].default_value = 1 / .68; m.link(L.outputs['Value'], t.inputs[0])
    col = m.ramp(t.outputs[0], [(.0, '#b9d76a'), (.45, '#9cc94f'), (.8, '#63a428'), (1., '#3f861b')])
    col = m.mix(col, m.ramp(m.noise(m.coord(), 9, 4, .6), [(.3, .8), (.7, 1.)]), .7)
    m.link(col, m.b.inputs['Base Color']); m.bump(m.noise(m.coord(), 22, 3, .6), .35, .01); return m.m
def m_tomato():
    """a slice seen from above: skin, a wall of flesh, seed chambers between spokes, a pale core"""
    m = Mat('tomato', '#c4261a', .3); m.set('Coat Weight', .12); m.set('Subsurface Weight', .25); m.set('Subsurface Radius', (1., .2, .1)); m.set('Subsurface Scale', .04)
    o = m.node('TexCoord').outputs['Object']; sp = m.node('SeparateXYZ'); m.link(o, sp.inputs[0])
    L = m.node('VectorMath', operation='LENGTH'); m.link(o, L.inputs[0])
    ang = m.node('Math', operation='ARCTAN2'); m.link(sp.outputs['Y'], ang.inputs[0]); m.link(sp.outputs['X'], ang.inputs[1])
    k = m.node('Math', operation='MULTIPLY'); k.inputs[1].default_value = 2.5; m.link(ang.outputs[0], k.inputs[0])
    si = m.node('Math', operation='SINE'); m.link(k.outputs[0], si.inputs[0]); ab = m.node('Math', operation='ABSOLUTE'); m.link(si.outputs[0], ab.inputs[0])
    spoke = m.ramp(ab.outputs[0], [(.12, 0.), (.38, 1.)]); ringm = m.ramp(L.outputs['Value'], [(.075, 0.), (.11, 1.), (.215, 1.), (.24, 0.)])
    ch = m.node('Math', operation='MULTIPLY'); m.link(spoke, ch.inputs[0]); m.link(ringm, ch.inputs[1])
    v = m.coord(); sd = m.node('TexVoronoi'); sd.inputs['Scale'].default_value = 34; m.link(v, sd.inputs['Vector'])
    dots = m.node('Math', operation='MULTIPLY'); m.link(m.ramp(sd.outputs['Distance'], [(.0, 1.), (.2, 0.)]), dots.inputs[0]); m.link(ch.outputs[0], dots.inputs[1])
    col = m.mix(m.ramp(m.noise(v, 7, 3, .6), [(.3, '#d5402d'), (.7, '#e8604a')]), '#9c120c', ch.outputs[0], 'MIX'); col = m.mix(col, '#f0cf7c', dots.outputs[0], 'MIX')
    m.link(col, m.b.inputs['Base Color']); m.bump(ch.outputs[0], -.25, .01); return m.m
def m_bacon():
    m = Mat('bacon', '#8a2b1c', .32); m.set('Coat Weight', .3); v = m.coord((1.1, 10, 1)); n = m.noise(v, 1.7, 4, .6, 1.3)
    col = m.ramp(n, [(.33, '#e2b47c'), (.43, '#a2422a'), (.58, '#6a2012'), (.7, '#d9a368'), (.8, '#7c2a17')])
    m.link(col, m.b.inputs['Base Color']); m.set('Subsurface Weight', .15)
    m.bump(m.noise(m.coord(), 45, 3, .7), .5, .006); return m.m
def m_egg():
    m = Mat('egg', '#fbf7ee', .22); m.set('Coat Weight', .3); m.set('Subsurface Weight', .2)
    L = m.node('VectorMath', operation='LENGTH'); m.link(m.node('TexCoord').outputs['Object'], L.inputs[0])
    col = m.ramp(L.outputs['Value'], [(.36, '#fbf7ee'), (.47, '#f3e2bd'), (.54, '#c98d3d')])
    m.link(col, m.b.inputs['Base Color']); m.bump(m.noise(m.coord(), 16, 3, .6), .25, .008); return m.m
def m_special():
    m = Mat('special', '#ee9a5c', .38); m.set('Coat Weight', .15); m.set('Subsurface Weight', .15); v = m.coord(); m.bump(m.noise(v, 9, 3, .6), .5, .02)
    sd = m.node('TexVoronoi'); sd.inputs['Scale'].default_value = 38; m.link(v, sd.inputs['Vector'])
    m.link(m.mix('#ee9a5c', '#8a3a1c', m.ramp(sd.outputs['Distance'], [(.0, 1.), (.2, 0.)]), 'MIX'), m.b.inputs['Base Color']); return m.m

# ---------- ingredients (each sits on z = 0) ----------
def board():
    rev(disc(.82, .06, .02), wood('#6b4428', '#43281a', 1.4, 'x', .45), 128)
def bun_bottom():
    lumpy(rev(disc(.565, .24, .1, .035), m_heel()), .016, .5, 1)
def bun_top():
    a, b = .575, .33
    prof = [(0, 0), (a - .05, 0)] + [(a - .05 + .05 * math.cos(t), .05 + .05 * math.sin(t)) for t in [-math.pi / 2 + i / 6 * math.pi / 2 for i in range(1, 7)]]
    prof += [(a * math.cos(t), .05 + b * math.sin(t)) for t in [i / 22 * math.pi / 2 for i in range(1, 23)]]
    lumpy(rev(prof, m_crown()), .014, .6, 1)
    seed = rev([(0, -.0065), (.011, -.0045), (.015, 0), (.011, .0045), (0, .0065)], m_plain('seed', '#f3e2b8', .5, .2).m, 10); seed.location = (0, 0, -40)
    for i in range(150):
        t = rnd.uniform(.32, 1.5); th = rnd.uniform(0, math.tau); p = Vector((a * math.cos(t) * math.cos(th), a * math.cos(t) * math.sin(th), .05 + b * math.sin(t)))
        n = Vector((math.cos(t) / a * math.cos(th), math.cos(t) / a * math.sin(th), math.sin(t) / b)).normalized()
        o = link(bpy.data.objects.new('seed', seed.data)); o.location = p + n * .004; o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = n.to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), rnd.uniform(0, math.tau)); o.scale = (1, rnd.uniform(1.7, 2.1), 1)
def beef():
    o = lumpy(rev(disc(.57, .16, .06), m_beef(), 128), .035, .13); lumpy(o, .014, .04, 0)
def chicken():
    o = lumpy(rev(disc(.55, .18, .08), m_chicken(), 128), .08, .15); lumpy(o, .03, .045, 0)
def cheese():
    def p(u, v):
        r = math.hypot(u, v); d = max(0, r - .5); return (u, v, .016 - 2.3 * d ** 1.6 + .004 * noise.noise(Vector((u * 5, v * 5, 1))))
    o = grid(1.02, 1.02, 44, 44, p, m_plain('cheese', '#f08c0a', .46, .3, .0, (1., .45, .08)).m); o.rotation_euler[2] = math.radians(45)
    mod(o, 'SOLIDIFY', thickness=.028, offset=0); mod(o, 'SUBSURF', levels=2, render_levels=2)
def lettuce():
    for k, (R_, rot, z0) in enumerate(((.66, 0, 0), (.6, 1.1, .018))):
        def f(rho, th, k=k, R_=R_):
            a = .09 * rho ** 2.6; out = R_ * wob(th, 3 + k, .09, 2.2)
            z = .025 + a * math.sin(9 * th + 2.5 * rho + k) + .6 * a * math.sin(17 * th + 1.3) + .025 * noise.noise(Vector((rho * math.cos(th) * 3, rho * math.sin(th) * 3, k + 7)))
            return (out * rho ** .9, z)
        o = polar(160, 22, f, m_lettuce()); o.rotation_euler[2] = rot; o.location.z = z0
        mod(o, 'SOLIDIFY', thickness=.008); mod(o, 'SUBSURF', levels=1, render_levels=1)
def tomato():
    mt = m_tomato()
    for i, ang in enumerate((1.4, 3.6, 5.6)):
        o = rev(disc(.285, .055, .022), mt, 72, .245 * math.cos(ang), .245 * math.sin(ang), .012 * i)
        o.rotation_euler = (rnd.uniform(-.05, .05) + .04 * i, rnd.uniform(-.05, .05), rnd.uniform(0, 6))
def onion():
    w = m_plain('onion', '#f6eef3', .22, .5, .3, (.9, .6, .8)).m; s_ = m_plain('skin', '#93307a', .28, .3, .3).m
    for i, (r, x, y) in enumerate(((.33, -.12, .06), (.26, .16, -.1), (.21, .02, .2), (.29, .1, .08), (.17, -.22, -.18))):
        for o in (band(x, y, .012 * i, r - .034, r, .052, w), band(x, y, .012 * i + .002, r - .003, r + .006, .048, s_)):
            o.scale = (1, rnd.uniform(.9, 1), 1); o.rotation_euler = (rnd.uniform(-.04, .04), rnd.uniform(-.04, .04), i * 1.3)
def pickles():
    mp = Mat('pickle', '#9aa53c', .34); mp.set('Coat Weight', .1); mp.set('Subsurface Weight', .4); mp.set('Subsurface Radius', (.5, .8, .1)); mp.set('Subsurface Scale', .04)
    L = mp.node('VectorMath', operation='LENGTH'); mp.link(mp.node('TexCoord').outputs['Object'], L.inputs[0])
    mp.link(mp.mix(mp.ramp(L.outputs['Value'], [(.0, '#b3bd52'), (.09, '#93a334'), (.13, '#5d7018')]), mp.ramp(mp.noise(mp.coord(), 40, 3, .6), [(.3, .85), (.7, 1.)]), .8), mp.b.inputs['Base Color'])
    for i, ang in enumerate((.6, 2.2, 3.7, 5.3)):
        o = rev(disc(.145, .036, .012), mp.m, 48, .27 * math.cos(ang), .27 * math.sin(ang), .006 * i)
        for v in o.data.vertices: v.co.z += .006 * math.sin(v.co.x * 95) * (1 if v.co.z > .018 else .4)
        o.rotation_euler = (rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), rnd.uniform(0, 3))
def bacon():
    mb = m_bacon()
    for k, (rot, y0, z0) in enumerate(((.32, .1, 0), (-.3, -.08, .02), (.05, .0, .035))):
        def p(u, v, k=k):
            return (u, v * (1 + .1 * math.sin(u * 9 + k)) + .014 * math.sin(u * 31 + k), .03 + .03 * math.sin(u * 21 + k * 2) + .012 * math.sin(u * 47 + v * 30) + .01 * noise.noise(Vector((u * 6, v * 6, k))))
        o = grid(1.28, .23, 90, 10, p, mb); o.rotation_euler[2] = rot; o.location = (0, y0, z0)
        mod(o, 'SOLIDIFY', thickness=.016, offset=0); mod(o, 'SUBSURF', levels=1, render_levels=1)
def egg():
    def f(rho, th):
        out = .5 * wob(th, 11, .16, 1.6) * wob(th, 4, .05, 6)
        return (out * rho, .012 + .03 * (1 - rho ** 3) + .006 * noise.noise(Vector((rho * math.cos(th) * 9, rho * math.sin(th) * 9, 2))) + .012 * rho ** 6 * math.sin(23 * th))
    o = polar(140, 20, f, m_egg()); mod(o, 'SOLIDIFY', thickness=.012); mod(o, 'SUBSURF', levels=1, render_levels=1)
    rev([(.155 * math.cos(t), .085 * math.sin(t)) for t in [i / 16 * math.pi / 2 for i in range(17)]][::-1][::-1], m_plain('yolk', '#f7a300', .1, .4, .7, (1., .6, .1)).m, 64, .07, -.05, .03)
def squiggle(col):
    pts = []; n = 9
    for i in range(n):
        x = -.4 + .8 * i / (n - 1); pts.append((x, (.34 if i % 2 else -.34) * math.sqrt(max(.05, 1 - (x / .47) ** 2)), .016))
    o = tube(pts, .027, m_plain('sauce', col, .14, .2, .6).m, 16); o.scale = (1, 1, .6); o.rotation_euler[2] = .5
def ketchup(): squiggle('#b3150d')
def mustard(): squiggle('#eab40c')
def special():
    def f(rho, th):
        out = .46 * wob(th, 21, .2, 1.4) * wob(th, 8, .07, 5); return (out * rho, .008 + .022 * (1 - rho ** 4))
    o = polar(120, 14, f, m_special()); mod(o, 'SUBSURF', levels=1, render_levels=1)

# name -> (builder, how much the next layer sits above it)
LAYERS = {'board': (board, .06), 'bun_bottom': (bun_bottom, .225), 'beef': (beef, .14), 'chicken': (chicken, .16), 'cheese': (cheese, .03), 'lettuce': (lettuce, .055),
          'tomato': (tomato, .06), 'onion': (onion, .06), 'pickles': (pickles, .04), 'bacon': (bacon, .06), 'egg': (egg, .05), 'ketchup': (ketchup, .02), 'mustard': (mustard, .02),
          'special': (special, .02), 'bun_top': (bun_top, .38)}

# ---------- sides and drinks ----------
def fries(kind='fries'):
    c = {'fries': ('#ecbb4e', '#c9892b', '#f6dc8c'), 'kamote': ('#e2802c', '#b3561b', '#f2a552')}[kind]
    m = Mat('fry', c[0], .55); v = m.coord(); m.set('Subsurface Weight', .25); m.set('Subsurface Scale', .04)
    m.link(m.ramp(m.noise(v, 5, 3, .6), [(.3, c[1]), (.55, c[0]), (.85, c[2])]), m.b.inputs['Base Color']); m.bump(m.noise(v, 55, 3), .25, .004)
    paper = Mat('paper', '#d8341e', .75).m
    o = lathe(0, 0, 0, [(.26, 0), (.36, .62), (.35, .62), (.25, .012), (0, .012)], paper, 4, False); o.rotation_euler[2] = math.radians(45)
    r = random.Random(3 if kind == 'fries' else 8)
    for i in range(46):
        L = r.uniform(.42, .8); o = box(0, 0, 0, .06, .06, L, m.m, .014)
        o.location = (r.uniform(-.17, .17), r.uniform(-.17, .17), r.uniform(.12, .32)); o.rotation_euler = (r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(0, 3))
def drink(col='#c9d23a'):
    """a paper cup with a lid and a straw; the band's colour says which drink it is"""
    paper = Mat('cup', '#f4ecdc', .7); paper.bump(paper.noise(paper.coord(), 40, 3, .6), .05, .002)
    lathe(0, 0, 0, [(.2, 0), (.205, .01), (.272, .95), (0, .95)], paper.m, 72)
    lathe(0, 0, 0, [(.226, .3), (.2315, .3), (.2565, .64), (.251, .64)], Mat('band', col, .55).m, 72)
    for z in (.2, .24): lathe(0, 0, 0, [(.2145 + .0705 * z, z), (.2165 + .0705 * z, z), (.2165 + .0705 * (z + .02), z + .02), (.2145 + .0705 * (z + .02), z + .02)], Mat('stripe', '#d8341e', .55).m, 72)
    lid = Mat('lid', '#fbfaf6', .28); lid.set('Coat Weight', .3)
    lathe(0, 0, 0, [(.279, .915), (.289, .925), (.289, .965), (.272, .985), (.2, 1.02), (.07, 1.03), (0, 1.03)], lid.m, 72)
    tube([(.04, .02, 1.0), (.06, .0, 1.2), (.1, -.03, 1.46)], .02, Mat('straw', '#d8341e', .45).m, 8)

# ---------- studio ----------
def studio(span=SPAN, target=(0, 0, .08), clear=True):
    s = reset(); s.render.film_transparent = clear; s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    bg = next(x for x in s.world.node_tree.nodes if x.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, .97, .93, 1); bg.inputs[1].default_value = .35
    area((-1.8, -2.4, 2.8), 2.4, 230, '#fff3e2', (0, 0, .1)); area((2.6, -1.5, 1.2), 2.2, 55, '#ffe6cf', (0, 0, .1)); area((.9, 2.6, 2.0), 1.6, 110, '#fff6ea', (0, 0, .2))
    d = Vector((0, -math.cos(ELEV), math.sin(ELEV))); cam = camera(tuple(Vector(target) + d * 8), target, 50); cam.data.type = 'ORTHO'; cam.data.ortho_scale = span; return s

if __name__ == '__main__':
    out, mode = sys.argv[1:3]; w, h, sa = (int(x) for x in sys.argv[3:6]) if len(sys.argv) > 5 else (1000, 750, 32); os.makedirs(out, exist_ok=True); t0 = time.time()
    if mode == 'layers':
        for name, (fn, rise) in LAYERS.items():
            if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','): continue
            studio(); fn(); render(f'{out}/{name}.png', w, h, sa, .25, 6500, 'AgX - Punchy'); print('LAYER', name, round(time.time() - t0, 1), flush=True)
        json.dump({'span': SPAN, 'cos': math.cos(ELEV), 'rise': {k: v[1] for k, v in LAYERS.items()}}, open(f'{out}/layers.json', 'w'))
    if mode == 'sides':
        for name, fn in (('fries', lambda: fries('fries')), ('kamote', lambda: fries('kamote')), ('soda', lambda: drink('#c9d23a')), ('tea', lambda: drink('#d98a2c')), ('cola', lambda: drink('#4a2112'))):
            if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','): continue
            studio(1.75, (0, 0, .58)); fn(); render(f'{out}/{name}.png', w, h, sa, .25, 6500, 'AgX - Punchy'); print('SIDE', name, round(time.time() - t0, 1), flush=True)
    if mode in ('hero', 'combo'):
        s = studio(clear=False); [bpy.data.objects.remove(o) for o in list(s.objects) if o.type in ('LIGHT', 'CAMERA')]
        bg = next(x for x in s.world.node_tree.nodes if x.type == 'BACKGROUND'); bg.inputs[0].default_value = (.02, .018, .016, 1); bg.inputs[1].default_value = 1
        z = 0
        dx = -.8 if mode == 'combo' else 0
        for name in ('board', 'bun_bottom', 'special', 'lettuce', 'tomato', 'beef', 'cheese', 'bacon', 'onion', 'bun_top') if mode == 'hero' else ('board', 'bun_bottom', 'lettuce', 'tomato', 'beef', 'cheese', 'onion', 'pickles', 'ketchup', 'bun_top'):
            before = set(s.objects); LAYERS[name][0]()
            for o in [o for o in s.objects if o not in before]: o.location.z += z; o.location.x += dx
            z += LAYERS[name][1]
        slate = Mat('slate', '#161413', .55); slate.bump(slate.noise(slate.coord(), 3, 6, .7), .3, .02); slate.bump(slate.noise(slate.coord(), 60, 3, .6), .2, .003)
        box(0, 3, -.3, 30, 30, .3, slate.m, 0); box(0, 7, 0, 30, .3, 12, Mat('wall', '#1c1917', .9).m, 0)
        area((-2.6, -2.2, 3.0), 2.2, 520, '#fff0dc', (0, 0, .5)); area((2.8, 2.6, 2.4), 1.6, 650, '#ffb070', (0, 0, .6)); area((3.2, -1.6, 1.0), 2.4, 60, '#ffe2c4', (0, 0, .4)); area((-2.4, 2.8, 1.6), 1.4, 260, '#ffd9b0', (0, 0, .7))
        if mode == 'combo':                                   # the same table with fries and a drink beside the burger
            for fn, at, k in ((lambda: fries('fries'), (.55, .45, 0), 1.25), (lambda: drink('#c9d23a'), (1.42, -.05, 0), 1.22)):
                before = set(s.objects); fn()
                for o in [o for o in s.objects if o not in before]: o.location = Vector(at) + k * o.location; o.scale = k * Vector(o.scale)
            camera((.15, -6.3, 1.95), (.22, 0, .72), 54, 8, 6.3); render(f'{out}/combo.png', w, h, sa, .0, 6200, 'AgX - Punchy'); print('COMBO', round(time.time() - t0, 1), flush=True)
        else:
            camera((-1.25, -4.3, 1.25), (.62, 0, .52), 62, 5.6, 4.45)
            render(f'{out}/hero.png', w, h, sa, .0, 6200, 'AgX - Punchy'); print('HERO', round(time.time() - t0, 1), flush=True)
    print('ALLDONE', round(time.time() - t0, 1), flush=True)
