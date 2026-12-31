"""Blender as a layer: a lit, transparent image sequence the film composites with k.seq().

    from blender_kit import *
    reset(900, frames=36); o = shape(svg_path, depth=.35, bevel=.06, mat=glossy('#FF3B1F')); studio(); spin(o, 360); render(OUT)
Run: python3 engine/backends/blender_run.py films/x/hero_scene.py films/x/hero      (pip bpy, or a blender binary)
"""
import math, os, sys
import bpy
from mathutils import Vector
OUT = os.environ.get('DISTILL_OUT', 'layer')
def lin(h):
    c = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return [*(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c), 1]
def reset(size=900, frames=36, fps=60, samples=48, lens=85, dist=9, height=None):
    """Empty scene, orthographically calm camera on -Y looking at the origin. Alpha background, Standard view so brand colours survive"""
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.device = 'CPU'
    s.render.resolution_x, s.render.resolution_y = (size, height or size); s.render.film_transparent = True; s.frame_start, s.frame_end = 0, frames - 1; s.render.fps = fps; s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.use_persistent_data = True; s.render.use_motion_blur = False
    c = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); s.collection.objects.link(c); c.data.lens = lens; c.location = (0, -dist, 0); c.rotation_euler = (math.pi / 2, 0, 0); s.camera = c; s.world = bpy.data.worlds.new('World'); return c
def material(name, color, rough=.25, metal=0., coat=0., emit=0., transmission=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); 
    for k, v in {'Base Color': lin(color), 'Roughness': rough, 'Metallic': metal, 'Coat Weight': coat, 'Coat Roughness': .05, 'Emission Color': lin(color), 'Emission Strength': emit, 'Transmission Weight': transmission}.items():
        if k in b.inputs: b.inputs[k].default_value = v
    return m
glossy = lambda c: material('glossy', c, .22, coat=1.); matte = lambda c: material('matte', c, .85); chrome = lambda c='#E8E8EC': material('chrome', c, .08, 1.); glass = lambda c='#FFFFFF': material('glass', c, .03, transmission=1.)
def shape(svg, depth=.3, bevel=.05, mat=None, scale=1.):
    """Extrude an SVG path string (y down, about 2 units across) into a bevelled solid facing the camera"""
    import tempfile; p = tempfile.mktemp('.svg'); open(p, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4" viewBox="0 0 4 4"><path d="{svg}"/></svg>')
    if not hasattr(bpy.types, 'IMPORT_CURVE_OT_svg'): bpy.ops.preferences.addon_enable(module='io_curve_svg')
    old = set(bpy.data.objects); bpy.ops.import_curve.svg(filepath=p); obs = [o for o in bpy.data.objects if o not in old]; bpy.ops.object.select_all(action='DESELECT')
    xs = [bz for o in obs for sp in o.data.splines for bz in sp.bezier_points]; lo = [min(b.co[i] for b in xs) for i in (0, 1)]; hi = [max(b.co[i] for b in xs) for i in (0, 1)]; k = 2 * scale / max(hi[0] - lo[0], hi[1] - lo[1]); mid = Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0))
    for b in xs: # normalise the control points, so depth and bevel are in scene units
        b.handle_left_type = b.handle_right_type = 'FREE'; b.co, b.handle_left, b.handle_right = [(v - mid) * k for v in (b.co.copy(), b.handle_left.copy(), b.handle_right.copy())]
    e = bpy.data.objects.new('Rig', None); bpy.context.scene.collection.objects.link(e)
    for o in obs:
        d = o.data; loops = [_round(_flat(sp), bevel * 1.25) for sp in d.splines]; d.splines.clear(); d.dimensions = '2D'; d.fill_mode = 'BOTH'; d.extrude = depth / 2 - bevel; d.bevel_depth = bevel; d.bevel_resolution = 8; d.offset = -bevel
        for pts in loops:
            sp = d.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True; sp.use_smooth = True
            for q, v in zip(sp.points, pts): q.co = (v.x, v.y, 0, 1)
        o.location = (0, 0, 0); o.scale = (1, 1, 1); o.rotation_euler = (math.pi / 2, 0, 0); o.parent = e
        if mat: d.materials.clear(); d.materials.append(mat)
    return e
def _flat(sp, n=28):
    """Bezier loop to points, without duplicates"""
    out = []; bs = list(sp.bezier_points)
    for a, b in zip(bs, bs[1:] + bs[:1]):
        P = [Vector(v[:2]) for v in (a.co, a.handle_right, b.handle_left, b.co)]; bend = sum(abs((P[3] - P[0]).cross(p - P[0])) for p in P[1:3]); m = n if bend > 1e-5 else 1
        for i in range(m): t = i / m; u = 1 - t; out.append(P[0] * u ** 3 + P[1] * 3 * u * u * t + P[2] * 3 * u * t * t + P[3] * t ** 3)
    res = []
    for p in out:
        if not res or (p - res[-1]).length > 1e-4: res.append(p)
    while len(res) > 2 and (res[0] - res[-1]).length < 1e-4: res.pop()
    return res
def _round(pts, r):
    """Fillet hard corners: a bevel wider than its corner folds over itself"""
    n = len(pts); hard = {i for i in range(n) if (pts[i] - pts[i - 1]).angle(pts[(i + 1) % n] - pts[i]) > .35}
    if not hard: return pts
    per = [0.]
    for i in range(n): per.append(per[-1] + (pts[(i + 1) % n] - pts[i]).length)
    total = per[-1]
    def at(s):
        s %= total; i = next(i for i in range(n) if per[i + 1] >= s); return pts[i].lerp(pts[(i + 1) % n], (s - per[i]) / max(1e-9, per[i + 1] - per[i]))
    H = sorted(hard); cut = {}
    for q, i in enumerate(H): cut[i] = min(r, .45 * ((per[H[(q + 1) % len(H)]] - per[i]) % total or total), .45 * ((per[i] - per[H[q - 1]]) % total or total))
    out = []
    for i in range(n):
        if i in cut:
            a, b, c = at(per[i] - cut[i]), pts[i], at(per[i] + cut[i]); out += [a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t for t in (k / 10 for k in range(11))]
        elif all(min((per[i] - per[h]) % total, (per[h] - per[i]) % total) > cut[h] for h in H): out.append(pts[i])
    return out
def ball(r=1, mat=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=96, ring_count=48); o = bpy.context.object; bpy.ops.object.shade_smooth(); mat and o.data.materials.append(mat); return o
def area(loc, size, power, color='#FFFFFF', target=(0, 0, 0)):
    d = bpy.data.lights.new('Area', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size if isinstance(size, tuple) else (size, size); d.energy = power; d.color = lin(color)[:3]; o = bpy.data.objects.new('Area', d); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def studio(key=520, fill=130, rim=420, tint='#FFFFFF', world=.25):
    """Tall softbox left, low fill right, strip behind. Reflections do the modelling"""
    area((-4, -4.5, 4), (2.4, 5), key); area((5, -4, -1), (4, 4), fill, tint); area((2.5, 4, 4), (6, 1), rim); w = bpy.context.scene.world; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = lin(tint); bg.inputs[1].default_value = world
def key(o, path, pairs, ease='BEZIER'):
    """key(rig, 'rotation_euler', [(0, (0,0,0)), (18, (0,0,3.1))])"""
    for f, v in pairs: setattr(o, path, v); o.keyframe_insert(path, frame=f)
def spin(o, degrees=360, axis=2):
    s = bpy.context.scene; bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'; r = list(o.rotation_euler)
    key(o, 'rotation_euler', [(0, tuple(r)), (s.frame_end + 1, tuple(v + (math.radians(degrees) if i == axis else 0) for i, v in enumerate(r)))])
def render(out=OUT, only=None):
    s = bpy.context.scene; os.makedirs(out, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out.rstrip('/') + '.blend'))
    for f in only or range(s.frame_start, s.frame_end + 1): s.frame_set(f); s.render.filepath = os.path.abspath(f'{out}/{f:04}.png'); bpy.ops.render.render(write_still=True)
