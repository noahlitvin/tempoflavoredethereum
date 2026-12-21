"""The open court. An animated pen and wash elevation for Tempo-flavored Ethereum."""
import argparse, random, sys
from math import sin, cos, radians, tau
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.dont_write_bytecode = True
import miniature as mini
from miniature import mat
from studio import mesh, box, layer, loop, linear, FRAMES
from atelier_ink import wash, ink

CAMERA_FRAMES = 2 * FRAMES


def repeat_choreography():
    """Keep the eight-second character beats independent of the camera."""
    for action in bpy.data.actions:
        for layer in action.layers:
            for strip in layer.strips:
                for channels in strip.channelbags:
                    for curve in channels.fcurves:
                        curve.modifiers.new('CYCLES')


def terrace():
    # Reuse the plinth and jewel, then extend the paving beyond the camera.
    mini.court()
    for o in list(bpy.data.objects):
        if o.name.startswith(('Stepped plinth','Celadon tile','Fluting')):
            bpy.data.objects.remove(o,do_unlink=True)
    ether=bpy.data.objects['Ether • balance']
    for k,i in [('rotation_euler',0),('rotation_euler',2),('location',2)]:
        ether.driver_remove(k,i)
    ether.rotation_euler=(-.24,0,.06)
    ether.scale=(.776,)*3
    ether.location.z=3.14
    loop(ether,'location',2,.158,.1)
    loop(ether,'rotation_euler',2,.193,.4)
    loop(ether,'rotation_euler',0,.02,1.1)
    layer('03b  •  Sky reflected in the stone')
    porcelain=mat('Flagstone','#e3f2fc')
    grout=mat('Crosshatch','#9bffff')
    box('Court',(0,0,-.06),(36,19,.114),porcelain)
    for i in range(-20,21):
        box('Joint',(i*.655,0,-.002),( .015,19,.005),grout)
    for i in range(-14,15):
        box('Joint',(0,i*.655,-.003),(36,.015,.005),grout)
    box('Promenade',(0,9,.15),(35,9,.34),mat('Promenade','#f2f7ff'))


def distance():
    layer('05  •  A study of distance')
    rng=random.Random(209)
    for n,(y,base,hexcode) in enumerate([(27,.13,'#eff4ff'),(22,1.31,'#ffefe9'),(17,1.45,'#dbebfd')]):
        points=[]
        for i in range(-245,246):
            x=i*.12
            z=base+.88*sin(.54*x+n)+.48*cos(.94*x-2*n)+.16*sin(3.8*x)+rng.uniform(-.07,.07)
            points.extend([(x,y,-7),(x,y,z)])
        mesh('Foothills',points,[(i,i+1,i+3,i+2) for i in range(0,len(points)-2,2)],mat('Hill '+str(n),hexcode))


def build(args):
    scene=mini.configure(args)
    scene.frame_end=CAMERA_FRAMES
    # Expand the film gate above the courtyard, keeping the ground anchored.
    scene.render.resolution_x,scene.render.resolution_y=1920,1392
    scene.camera.data.shift_y=.171
    scene.render.dither_intensity=0
    scene.view_settings.view_transform='Standard'
    scene.view_settings.exposure=0
    scene.cycles.max_bounces=0
    scene.cycles.use_denoising=False
    scene.camera.data.dof.use_dof=False
    rig=scene.camera.parent
    rig.driver_remove('rotation_euler',2)
    # Track sideways on a level rail. A small horizontal lens shift locks
    # the centre plane, so only the foreground and distance drift in parallax.
    rig.name='Gallery • level track'
    rail=.67
    azimuth=radians(args.azimuth)
    travel=f'{rail}*sin((frame-1)*{tau/CAMERA_FRAMES})'
    for axis,component in enumerate((cos(azimuth),sin(azimuth))):
        rig.driver_add('location',axis).driver.expression=(
            f'{rig.location[axis]}+({component})*{travel}')
    scene.camera.data.driver_add('shift_x').driver.expression=(
        f'-{travel}/{args.width}')
    for obj in list(bpy.data.objects):
        if obj.type=='LIGHT': bpy.data.objects.remove(obj,do_unlink=True)
    for node in scene.world.node_tree.nodes:
        if node.bl_idname=='ShaderNodeBackground':
            node.inputs[0].default_value=linear('#fdfdfd')
            node.inputs[1].default_value=1
    terrace()
    distance()
    for name,module in [('04  •  Gallery','mini_arch'),('04b  •  Glazing and capitals','atelier_gallery'),('06  •  Conservatory','mini_plants'),('07  •  Community','atelier_people'),('07b  •  Pas de deux','atelier_walk'), ('08  •  Landscape','atelier_garden')]:
        layer(name)
        __import__(module).build()
    for o in bpy.data.objects:
        if o.name.startswith('Balcony • companions'):
            o.location.x-=.72 if o.location.y < -.9 else 0.
            o.location.y+=.33
        if o.name.startswith('Balcony • lookout'):
            o.location.y=-.97
            o.location.x+=.71
    # Keep flat pigment separate from grain and shading for contour detection.
    plates=scene.view_layers[0].aovs.add()
    plates.name='Pigment'
    for m in bpy.data.materials:
        if m.users and m.node_tree: wash(m)
    import atelier_light
    atelier_light.build(scene)
    import atelier_portal
    atelier_portal.build(scene)
    import atelier_trail
    atelier_trail.build()
    import atelier_orrery
    atelier_orrery.glow()
    repeat_choreography()
    ink(scene)
    scene.world.mist_settings.start=args.lens*args.width/36
    return scene


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for key,value in [('width',24.5),('elevation',24.),('azimuth',0.),('target',2.02),('lens',40.),('stop',3.0)]:
        p.add_argument('--'+key,type=float,default=value)
    p.add_argument('--metal',action='store_true')
    p.add_argument('--scale',type=int,default=100)
    p.add_argument('--samples',type=int,default=16)
    p.add_argument('--frames',type=int,nargs='*',default=[1])
    p.add_argument('--loop',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--out',type=Path,default=ROOT/'output'/'atelier')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    args.out=args.out.resolve()
    args.out.mkdir(parents=True,exist_ok=True)
    scene=build(args)
    scene.frame_set(1)
    scene.render.filepath='//output/atelier/frame-'
    if args.save:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out/'Atelier.blend'),compress=True)
    for i in range(1,scene.frame_end+1) if args.loop else args.frames:
        scene.frame_set(i)
        scene.render.filepath=str(args.out/f'frame-{i:04d}.png')
        bpy.ops.render.render(write_still=True)
