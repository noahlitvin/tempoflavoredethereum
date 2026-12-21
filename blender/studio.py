"""Shared perspective rig, drawing materials and lightweight mesh constructors."""
from math import cos, sin, tau
import bpy
from mathutils import Vector, Matrix

WIDTH, HEIGHT, FOCAL, HORIZON = 2850, 1200, 2000, 735
FRAMES = 192
collection = None


def new_scene():
    """Start with a clean scene and keep local paths out of shared files."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.use_stamp_filename = False
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'FILE_BROWSER':
                params = area.spaces.active.params
                # Shortening the path alone leaves the old bytes in the .blend.
                params.directory = b'/' * len(params.directory)
                params.directory = b'//'
    return scene


def P(u, v, d):
    """Unproject a position on the illustrated composition, at depth d metres."""
    return Vector(((u-WIDTH/2)*d/FOCAL, d, (HORIZON-v)*d/FOCAL))


def ground(u, v):
    return P(u, v, 3200/(v-HORIZON))


def layer(name):
    global collection
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)


def link(name, data):
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    return obj


def linear(hexcode):
    code = hexcode.lstrip('#')
    def channel(i):
        value = int(code[i:i+2], 16)/255
        return ((value+.055)/1.055)**2.4 if value > .04045 else value/12.92
    return tuple(channel(i) for i in (0, 2, 4)) + (1,)


def mat(name, color, glow=0.0):
    """Illustrated shading using real surface normals, stable across frames.

    The ramp softly compresses highlights and gives form to rounded objects
    while leaving a nearly paper-white sunlit side. Shadow tone is violet.
    """
    m = bpy.data.materials.new(name)
    m.diffuse_color = linear(color)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    def node(kind, x, y):
        item = nodes.new(kind)
        item.location = (x,y)
        return item
    output = node('ShaderNodeOutputMaterial', 400, 0)
    wash = node('ShaderNodeEmission', 160, 0)
    wash.inputs[1].default_value = 1 + .30*glow
    geometry = node('ShaderNodeNewGeometry', -740, 0)
    light = node('ShaderNodeVectorMath', -510, 0)
    light.operation = 'DOT_PRODUCT'
    light.inputs[1].default_value = (-.39,-.6,.69)
    ramp = node('ShaderNodeValToRGB', -245, 0)
    shades = ramp.color_ramp
    shades.interpolation = 'EASE'
    r,g,b,_ = m.diffuse_color
    if name.startswith('Atrium'):
        shades.elements[0].color = (.90*r,.925*g,.985*b,1)
    else:
        shades.elements[0].color = (.67*r+.015*b, .70*g, .88*b, 1)
    shades.elements[0].position = 0
    shades.elements[1].color = (r*1.06,g*1.045,b*1.02,1)
    shades.elements[1].position = .86
    middle = shades.elements.new(.47)
    middle.color = (r*.963,g*.97,b*.989,1)
    links.new(geometry.outputs['Normal'],light.inputs[0])
    if name in ('Atrium · fff7f2','Atrium · fff0e8','Atrium · eff4ff'):
        ramp.inputs[0].default_value = .52
    else:
        links.new(light.outputs['Value'],ramp.inputs[0])
    links.new(ramp.outputs[0],wash.inputs[0])
    links.new(wash.outputs[0],output.inputs['Surface'])
    m.cycles.emission_sampling = 'NONE'
    return m


def mesh(name, verts, faces, m):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    data.materials.append(m)
    return link(name, data)


def box(name, center, sizeXYZ, m, bevel=0):
    x,y,z = (s*.5 for s in sizeXYZ)
    verts = [(u*x,v*y,w*z) for w in (-1,1) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
    faces = [(3,2,1,0),(4,5,6,7)] + [(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    obj = mesh(name, verts, faces, m)
    obj.location = center
    if bevel:
        mod = obj.modifiers.new("Rounded edges", "BEVEL")
        mod.width, mod.segments = bevel, 3
    return obj


def ball(name, center, radiiXYZ, m):
    n, rings = 24, 14
    x,y,z = radiiXYZ
    verts = [(0,0,z)]
    faces = []
    for j in range(1,rings):
        a = tau*j/(rings*2)
        for i in range(n):
            b = tau*i/n
            verts.append((x*cos(b)*sin(a), y*sin(b)*sin(a), z*cos(a)))
            k = (j-1)*n+1
            l,r = k+i,k+(i+1)%n
            faces.append((0,l,r) if j==1 else (l-n,l,r,r-n))
            if j == rings-1:
                faces.append((l,1+(rings-1)*n,r))
    verts.append((0,0,-z))
    obj = mesh(name, verts, faces, m)
    obj.location = center
    for f in obj.data.polygons:
        f.use_smooth = True
    return obj


def rod(name, start, end, radius, m, r2=None, n=24):
    start, end = Vector(start), Vector(end)
    axis = (end-start).normalized()
    a = axis.orthogonal().normalized()
    b = axis.cross(a)
    verts = [p+(a*cos(tau*i/n)+b*sin(tau*i/n))*r
             for p,r in [(start, radius),(end, radius if r2 is None else r2)] for i in range(n)]
    faces = [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    faces.extend([tuple(reversed(range(n))),tuple(range(n,n*2))])
    obj = mesh(name, verts, faces, m)
    for poly in obj.data.polygons:
        poly.use_smooth = poly.index < n
    return obj


def line(name, points, radius, m, closed=False):
    data = bpy.data.curves.new(name,"CURVE")
    data.dimensions = '3D'
    weight = 1.6 if name == 'Pen stroke' else 1.32 if max(m.diffuse_color[:2]) < .4 else 1.0
    data.bevel_depth, data.bevel_resolution = radius * weight, 1
    data.use_fill_caps = True
    curve = data.splines.new('POLY')
    curve.points.add(len(points)-1)
    curve.points.foreach_set('co', [c for p in points for c in (*p,1)])
    curve.use_cyclic_u = closed
    data.materials.append(m)
    return link(name, data)


def group(name, origin, objects):
    obj = link(name, None)
    obj.empty_display_size = .2
    obj.location = origin
    for child in objects:
        child.parent = obj
        child.matrix_parent_inverse = Matrix.Translation(-Vector(origin))
    return obj


def loop(obj, attribute, index, amplitude, phase=0):
    value = getattr(obj,attribute)[index]
    curve = obj.driver_add(attribute, index)
    curve.driver.expression = f'{value}+({amplitude})*sin((frame-1)*{tau/FRAMES}+({phase}))'
