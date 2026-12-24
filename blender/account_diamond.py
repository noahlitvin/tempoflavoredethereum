r"""Standalone account illustration.

blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/account_diamond.py --
cwebp -crop 4 3 1192 894 -resize 1200 900 -q 96 -sharp_yuv blender/output/account-diamond.png -o public/brand/account-diamond.webp

Animation with Metal on Apple silicon. Render the closing pose for verification
but exclude it from the video. Trim the denoiser edges as in the still above.
Ramp up detail around the loop boundary to keep fine trim from flickering.

blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/account_diamond.py -- --loop
ffmpeg -framerate 24 -start_number 1 -i blender/output/account/frame-%04d.png \
    -frames:v 192 -an -vf "crop=954:716:3:2,scale=960:720:flags=lanczos:out_color_matrix=bt709,setsar=1" \
    -c:v libx264 -threads 3 -crf 15 -preset slow -pix_fmt yuv420p \
    -x264-params 'zones=0,1,q=4/2,3,q=9/4,6,q=13/185,187,q=13/188,189,q=9/190,191,q=4' \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart \
    public/brand/account-diamond.mp4

Mobile uses a wider lens. Crop the first frame identically for the poster.

blender -b --factory-startup -t 4 --python-exit-code 1 -P blender/account_diamond.py -- --loop --mobile
ffmpeg -framerate 24 -start_number 1 -i blender/output/account-mobile/frame-%04d.png \
    -frames:v 192 -an -vf "crop=792:594:4:3,scale=800:600:flags=lanczos:out_color_matrix=bt709,setsar=1" \
    -c:v libx264 -threads 3 -crf 15 -preset slow -pix_fmt yuv420p \
    -x264-params 'zones=0,1,q=4/2,3,q=9/4,6,q=13/185,187,q=13/188,189,q=9/190,191,q=4' \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart \
    public/brand/account-diamond-mobile.mp4
ffmpeg -i blender/output/account-mobile/frame-0001.png \
    -vf "crop=792:594:4:3,scale=800:600:flags=lanczos,setsar=1" \
    -frames:v 1 blender/output/account-mobile/poster.png
cwebp -q 96 -sharp_yuv blender/output/account-mobile/poster.png -o public/brand/account-diamond-mobile.webp
"""
from math import cos, sin, tau, radians, exp
from pathlib import Path
import sys

import bpy

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import miniature as mini
import atelier_light
import mini_light
from studio import group, layer, mesh, linear, loop, FRAMES


def shadow():
    layer('Studio floor')
    m = mini.mat('Shadow on white', '#ffffff')
    tree = m.node_tree
    tree.nodes.clear()
    colour = tree.nodes.new('ShaderNodeVertexColor')
    colour.layer_name = 'Shade'
    emit = tree.nodes.new('ShaderNodeEmission')
    output = tree.nodes.new('ShaderNodeOutputMaterial')
    tree.links.new(colour.outputs[0], emit.inputs[0])
    tree.links.new(emit.outputs[0], output.inputs[0])
    m.cycles.emission_sampling = 'NONE'
    verts, faces, shades = [], [], []
    n = 128
    for j in range(101):
        r = .001 + .033 * j
        for i in range(n):
            a = tau * i / n
            x, y = r * cos(a), r * sin(a)
            verts.append((x, y + .65, -.001))
            dim = .4 * exp(-((r - 1.64) * 7) ** 2)
            dim += .54 * exp(-((x-.14)**2 + (y-.1)**2) / 3.4)
            dim *= max(0, min(1, (2.84-r)*1.8))**2
            shades.extend((1 - dim, 1 - dim, 1 - .48*dim, 1))
            k = j*n + i
            l = j*n + (i+1)%n
            if j:
                faces.append((k-n, l-n, l, k))
    floor = mesh('Contact shadow', verts, faces, m)
    floor.visible_diffuse = floor.visible_glossy = False
    attr = floor.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT')
    attr.data.foreach_set('color', shades)


def build(preview, movie=False, mobile=False):
    from types import SimpleNamespace
    # configure() uses lens * width / 36 for distance. Hold the camera in
    # place as the shorter mobile lens brings more white space into view.
    lens = 87 if mobile else 96
    args = SimpleNamespace(metal=movie, samples=6 if preview else 24,
        scale=50 if preview else 100, width=9.25 * 96 / lens, elevation=20, azimuth=0,
        target=2.59, lens=lens, stop=5)
    scene = mini.configure(args)
    scene.render.resolution_x, scene.render.resolution_y = 1200, 900
    scene.render.dither_intensity = 0
    scene.camera.data.dof.use_dof = False
    scene.view_settings.view_transform = 'Standard'
    for node in scene.world.node_tree.nodes:
        if node.type == 'BACKGROUND' and node.inputs[1].default_value > 1:
            node.inputs[1].default_value = 1
    mini.court()
    for ob in list(bpy.data.objects):
        if ob.name.startswith(('Stepped plinth', 'Celadon tile', 'Fluting')):
            bpy.data.objects.remove(ob, do_unlink=True)
    gem = bpy.data.objects['Ether • balance']
    gem.animation_data_clear()
    gem.rotation_euler = (radians(-34), 0, radians(3))
    gem.location.z = 3.28
    # Open up the V at this viewing angle for readability on small screens.
    vertices = bpy.data.objects['Ether • chevron'].data.vertices
    for vertex, offset in zip(vertices, (-.14,.11,-.14,.11,-.14,-.06)):
        vertex.co.z += offset
    mini_light.build(scene)
    atelier_light.build(scene)
    shadow()
    scene.view_settings.exposure = 0
    for obj in bpy.data.objects:
        if obj.name.startswith('Prismatic rays'):
            obj.scale.z = .54
            values = obj.data.color_attributes['Spectrum'].data
            for value in values:
                value.color[3] *= .28
        if obj.name.startswith('Mist'):
            obj.scale.x *= 1.3
            for value in obj.data.color_attributes['Prism'].data:
                value.color[3] *= 1.6
    for material in bpy.data.materials:
        if material.name.startswith("Sapphire"):
            p = material.node_tree.nodes.get('Principled BSDF')
            p.inputs['Coat Weight'].default_value=.22
            p.inputs['Roughness'].default_value=.32
            p.inputs['Specular IOR Level'].default_value=.22
    for key, color in [('#60eedb','#828aff'),('#b495fb','#ceaeff'),('#89b6ff','#7c87ff')]:
        material=bpy.data.materials['Sapphire • '+key]
        p=material.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=linear(color)
    for name, colors in [
        ('crown', ['#685cff','#52caff','#896aff','#d3bcff','#e4d7ff','#7752fe']),
        ('chevron', ['#8c94ff','#a16fff','#d3bcff','#5a87ff','#a793ff','#6af2ff'])]:
        obj = bpy.data.objects['Ether • '+name]
        attr = obj.data.color_attributes.new('Radiance', 'FLOAT_COLOR', 'POINT')
        for v,c in zip(attr.data,colors):
            v.color = linear(c)
    for m in bpy.data.materials:
        if m.name.startswith('Sapphire'):
            node = m.node_tree.nodes.new('ShaderNodeVertexColor')
            node.layer_name = 'Radiance'
            p = m.node_tree.nodes.get('Principled BSDF')
            m.node_tree.links.new(node.outputs[0],p.inputs['Emission Color'])
            p.inputs['Emission Strength'].default_value=.24
    for light in bpy.data.lights:
        if light.type == 'POINT':
            light.animation_data_clear()
            light.energy = 23
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.32
    for light in bpy.data.lights:
        light.energy *= .42
    scene.frame_set(1)
    return scene


def animate(scene, mobile=False):
    # The pose repeats at FRAMES + 1.
    scene.camera.parent.animation_data_clear()
    scene.camera.parent.rotation_euler.z = 0
    gem = bpy.data.objects['Ether • balance']
    # Two rises per turn keep the crystal moving as its spin changes direction.
    phase = f'((frame-1)*{tau/FRAMES})'
    # Advance the enamel band and brass studs by one of their 24 repeats
    # per loop. The circular tiers stay fixed, so their highlights stay steady.
    trim = [obj for obj in scene.objects if obj.name.startswith(('Cloisonné', 'Stud'))]
    base = group('Rotunda • turntable', (0, .65, 0), trim)
    base.driver_add('rotation_euler', 2).driver.expression = f'-{phase}/24'
    gem.driver_add('location', 2).driver.expression = (
        f'{gem.location.z} + .155*sin(2*{phase})')
    loop(gem, 'rotation_euler', 2, .129)
    loop(gem, 'rotation_euler', 0, .024, 0)
    for light in bpy.data.lights:
        if light.type == 'POINT':
            energy = light.energy
            polarity = 1 if 'violet' in light.name else -1
            light.driver_add('energy').driver.expression = (
                f'{energy}*(1+{.32*polarity}*sin({phase})+.15*sin(2*{phase}))')
    scene.render.resolution_x, scene.render.resolution_y = (800, 600) if mobile else (960, 720)
    scene.cycles.samples = 8
    scene.cycles.denoising_use_gpu = True


if __name__ == '__main__':
    movie = '--loop' in sys.argv or '--benchmark' in sys.argv
    mobile = '--mobile' in sys.argv
    scene = build('--preview' in sys.argv, movie, mobile)
    if movie:
        animate(scene, mobile)
        benchmark = '--benchmark' in sys.argv
        name = 'account-mobile' if mobile else 'account'
        folder = ROOT / 'output' / (name + '-test' if benchmark else name)
        frames = (1, 25, 73, FRAMES + 1) if benchmark else range(1, FRAMES + 2)
        for frame in frames:
            scene.frame_set(frame)
            scene.render.filepath = str(folder / f'frame-{frame:04d}.png')
            bpy.ops.render.render(write_still=True)
    else:
        name = 'account-diamond-mobile.png' if mobile else 'account-diamond.png'
        scene.render.filepath = str(ROOT / 'output' / name)
        bpy.ops.render.render(write_still=True)
