"""Build the floating ether sculpture and tiled court, then assemble the shot.

Run with Blender 5.2 in background mode. See README.md in this directory.
"""
import argparse
import sys
import math
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True
from studio import (P, ground, mat, layer, link, line, mesh, rod, ball, group, loop,
                    WIDTH, HEIGHT, FOCAL, HORIZON, FRAMES, new_scene)
import garden
import pavilion


def setup(args):
    scene = new_scene()
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 0
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_animated_seed = False
    scene.render.use_persistent_data = True
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 4
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.resolution_percentage = args.scale
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 15
    scene.view_settings.view_transform = 'Standard'
    scene.frame_start, scene.frame_end, scene.render.fps = 1, FRAMES, 24
    scene.world = bpy.data.worlds.new("Pearl skylight")
    sky = scene.world.node_tree.nodes.get("Background")
    sky.inputs['Color'].default_value = (1.0, .995, .995, 1)
    sky.inputs['Strength'].default_value = 1
    layer("01  •  Camera and skylight")
    camera = bpy.data.cameras.new('Illustration gate')
    camera.sensor_fit = 'HORIZONTAL'
    camera.lens = FOCAL*camera.sensor_width/WIDTH
    camera.shift_y = (HORIZON-HEIGHT/2)/WIDTH
    camera.clip_end = 180
    obj = link("Atrium • locked camera", camera)
    obj.rotation_euler = (math.pi/2, 0, 0)
    scene.camera = obj
    sun = bpy.data.lights.new('Winter sun', 'SUN')
    sun.energy, sun.angle = 1.25, .32
    sun.color = (1, .966, .946)
    link("Key • tall western windows", sun).rotation_euler = (.42, -.68, -.09)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.region_3d.view_perspective = 'CAMERA'
                space.overlay.show_overlays = False
                space.shading.light = 'FLAT'
                space.shading.color_type = 'MATERIAL'
    return scene


def court():
    layer("02  •  Celadon tile and blue grout")
    tile = mat('Milk glass', '#daf3ff')
    grout = mat('Turquoise inlay', '#84d8f4')
    mesh('Courtyard floor', [(-30,2,-1.6),(30,2,-1.6),(30,60,-1.6),(-30,60,-1.6)],[(0,1,2,3)],tile)
    for i in range(-25,26):
        x = .69*i
        line('Grout |',[(x,2,-1.6),(x,48,-1.6)],.009,grout)
    for i in range(63):
        d = i*.69+4.5
        line('Grout —',[(-17,d,-1.6),(17,d,-1.6)],.009,grout)
    # Small washes under bodies retain the painted contact shadows from the
    # illustration. Tile inlays cross them, anchoring them to the floor.
    shade = [mat("Cast shadow "+str(i), c) for i,c in enumerate(
        ('#c9e6fc','#b7def8','#a7d4f2','#9dcbea'))]
    places = [(1415,883,1.92,.91), (1350,994,.22,.25), (1620,1101,.39,.18),
              (1973,1095,.34,.29),(1650,993,.88,.78),(1617,884,.4,.34),
              (1682,882,.36,.31),(1181,887,.45,.27),(1220,890,.44,.27),
              (2065,999,.72,.31),(2150,996,.56,.5)]
    for px,py,sx,sy in places:
        p = ground(px,py)
        for i,m in enumerate(shade):
            f = 1.18-i*.15
            circle = [(p.x+sx*f*math.cos(a),p.y+sy*f*math.sin(a),-1.599+i*.0006)
                      for a in (j*math.tau/48 for j in range(48))]
            mesh('Pool of shadow', circle, [tuple(range(48))],m)
    layer("03  •  Porcelain plinth")
    ink, chalk, trim = mat('Cobalt rim','#25278a'),mat('Porcelain','#ffffff'),mat('Wisteria','#c3c2ff')
    x, d = -.11,22
    def ring(z, radius, r, color):
        pts = [(x+radius*math.cos(t),d+radius*math.sin(t),z) for t in (i*math.tau/128 for i in range(128))]
        line('Thrown rim',pts,r,color,True)
    tier = [(-1.60,1.70,trim),(-1.53,1.70,chalk),(-1.46,1.53,chalk),
            (-1.19,1.48,trim),(-1.14,1.57,chalk),(-1.09,1.51,chalk),(-1.055,1.46,trim)]
    for (z,r,color),(z2,r2,_) in zip(tier,tier[1:]):
        rod('Thrown porcelain',(x,d,z),(x,d,z2),r,color,r2,n=128)
        ring(z,r,.012,ink)
    ring(-1.055,1.46,.014,ink)
    ring(-1.052,1.33,.013,trim)
    for i in range(14):
        a = i*math.tau/14
        def at(angle, radius, z):
            return Vector((x+radius*math.cos(angle),d+radius*math.sin(angle),z))
        pts=[at(a-.112,1.62,-1.516),at(a,1.559,-1.319),at(a+.112,1.62,-1.516)]
        mesh('Triangle enamel',pts,[(0,1,2)],trim)
        line('Engraved peak',pts,.012,ink)


def ether():
    layer("04  •  Kinetic prismatic ether")
    dark = mat("Enamel edges","#292495")
    facets = [mat("Prism • "+c, c, .04) for c in
              ('#c6b6fc','#8bfbed','#739af7','#caa3fc','#b2cafe','#99defb')]
    d = 22
    focus = P(1415,517,d)
    objects = []
    def facet(points, color):
        objects.append(mesh('Cut crystal',points,[(0,1,2)],facets[color]))
    # The front ridge is closer to the lens. Four-sided radial construction
    # preserves the two-piece silhouette as it rocks around the vertical axis.
    top, foot = P(1415,261,d), P(1415,767,d)
    left, right = P(1261,519,d), P(1569,519,d)
    mid = [left,P(1415,449,d-1.64),right,P(1415,449,d+1.64)]
    join = P(1415,610,d-.02)
    lower = [P(1261,550,d),P(1415,642,d-1.64),P(1569,550,d),P(1415,642,d+1.64)]
    # Facets tied to the visible keel, with a thin negative-space chevron.
    for a,b,c in [(0,1,0),(1,2,1),(2,3,4),(3,0,5)]:
        facet([mid[a],mid[b],top],c)
        facet([mid[b],mid[a],join], [2,3,4,5][a])
        facet([lower[a],lower[b],foot], [2,3,5,4][a])
        for pts in [[top,mid[a],join], [mid[a],mid[b]], [foot,lower[a],lower[b]]]:
            objects.append(line('Indigo arris', pts,.015,dark))
    rig = group('Ether • 8 s levitation',focus,objects)
    loop(rig,'location',2,.096)
    loop(rig,'rotation_euler',2,.085,.4)
    loop(rig,'rotation_euler',0,.016,.94)


def build(args):
    scene = setup(args)
    court()
    ether()
    layer("05  •  Galleries and distant hills")
    pavilion.build()
    layer("06  •  Palm garden")
    garden.build()
    if not args.set_only:
        import figures
        layer("07  •  Community")
        figures.build()
    scene.frame_set(1)
    scene.render.filepath = '//frames/atrium-'
    args.out.mkdir(exist_ok=True, parents=True)
    if args.save:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out/'Atrium.blend'), compress=True)
    for index in (range(1, FRAMES+1) if args.loop else args.frames):
        scene.frame_set(index)
        scene.render.filepath = str(args.out/f'atrium-{index:04d}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=lambda p:Path(p).resolve(), default=ROOT/'output')
    parser.add_argument('--save', action='store_true')
    parser.add_argument('--set-only', action='store_true')
    parser.add_argument('--scale', type=int, default=50)
    parser.add_argument('--samples', type=int, default=4)
    parser.add_argument('--frames', type=int, nargs='*', default=[1])
    parser.add_argument('--loop', action='store_true', help='Render all 192 frames')
    build(parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []))
