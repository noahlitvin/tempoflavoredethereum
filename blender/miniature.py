"""The Court of Ether. Build a complete miniature set in world space."""
import sys, math, argparse, random
from pathlib import Path
from functools import lru_cache
from math import sin, cos, pi, tau, radians
import bpy
from mathutils import Vector
ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.dont_write_bytecode = True
sys.modules['miniature'] = sys.modules[__name__]
from studio import link, group, layer, mesh, box, line, ball, rod, loop, linear, FRAMES, new_scene

@lru_cache(None)
def mat(name, colorhex, roughness=.5, metallic=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = linear(colorhex)
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Roughness'].default_value = roughness
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Coat Weight'].default_value = .16 if roughness < .42 else .035
    p.inputs['Coat Roughness'].default_value = .24
    return m

def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

def configure(args):
    s = new_scene()
    s.render.engine = 'CYCLES'
    if args.metal:
        pref = bpy.context.preferences.addons['cycles'].preferences
        pref.compute_device_type='METAL'
        pref.get_devices()
        for d in pref.devices:
            d.use = d.type == 'METAL'
        s.cycles.device = 'GPU'
    s.render.threads_mode='FIXED'
    s.render.threads=4
    s.render.use_persistent_data=True
    s.cycles.samples=args.samples
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=2
    s.cycles.glossy_bounces=2
    s.cycles.transmission_bounces=3
    s.cycles.use_denoising=True
    s.cycles.use_animated_seed=False
    s.cycles.sample_clamp_indirect=3
    s.cycles.use_adaptive_sampling=False
    s.cycles.caustics_reflective=False
    s.cycles.caustics_refractive=False
    s.render.resolution_x,s.render.resolution_y = 3200,1920
    s.render.resolution_percentage=args.scale
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.compression=12
    s.view_settings.view_transform='Khronos PBR Neutral'
    s.view_settings.exposure=-.63
    s.frame_start,s.frame_end,s.render.fps=1,FRAMES,24
    layer('01  •  Portrait studio')
    s.world = bpy.data.worlds.new('Silk cyclorama')
    tree=s.world.node_tree
    bg=tree.nodes.get('Background')
    bg.inputs[0].default_value=(.69,.81,1,1)
    bg.inputs[1].default_value=.55
    rays=tree.nodes.new('ShaderNodeLightPath')
    white=tree.nodes.new('ShaderNodeBackground')
    white.inputs[0].default_value=(1,1,1,1)
    white.inputs[1].default_value=64
    mix=tree.nodes.new('ShaderNodeMixShader')
    tree.links.new(rays.outputs['Is Camera Ray'],mix.inputs[0])
    tree.links.new(bg.outputs[0],mix.inputs[1])
    tree.links.new(white.outputs[0],mix.inputs[2])
    tree.links.new(mix.outputs[0],tree.nodes.get('World Output').inputs[0])
    def softbox(name, xyz, energy, size, color, target=(0,0,1)):
        light=bpy.data.lights.new(name,'AREA')
        light.energy,light.shape,light.size,light.color=energy,'DISK',size,color
        obj=link(name,light)
        obj.location=xyz
        aim(obj,target)
    softbox('Warm morning • key',(-8,-7,15),2700,4.4,(1,.84,.69))
    softbox('Sky • fill',(8,-4,10),640,9,(.53,.78,1))
    softbox('Apricot • rim',(4,8,10),1400,5,(1,.78,.67))
    softbox('Pool • bounce',(-3,-1,4),100,3,(.39,.86,1))
    cam=bpy.data.cameras.new('Portrait lens')
    obj=link('Camera • clockwork sweep',cam)
    cam.lens=args.lens
    cam.sensor_fit='HORIZONTAL'
    target=Vector((0,.24,args.target))
    distance=cam.lens*args.width/36
    el,az = radians(args.elevation), radians(args.azimuth)
    obj.location=target+Vector((cos(el)*sin(az),-cos(el)*cos(az),sin(el)))*distance
    aim(obj,target)
    cam.dof.use_dof=True
    cam.dof.focus_distance=distance-.5
    cam.dof.aperture_fstop=args.stop
    cam.dof.aperture_blades=8
    rig=group('Clockwork • slow return',target,[obj])
    loop(rig,'rotation_euler',2,.033)
    s.camera=obj
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.region_3d.view_perspective='CAMERA'
                v.overlay.show_overlays=False
                v.shading.color_type='MATERIAL'
    return s

def court():
    layer('02  •  Celadon, enamel and brushed brass')
    rand=random.Random(438)
    brass=mat('Pale brass','#e9b472',.24,.7)
    cobalt=mat('Ultramarine enamel','#3d448c',.26,.15)
    milk=mat('Porcelain','#fff6f0',.27)
    blue=mat('Periwinkle lacquer','#99adf0',.26,.14)
    teal=mat('Verdigris grout','#699cb6',.58)
    for z,h,x,y,m in [(-.71,.2,17.1,10,cobalt),(-.584,.09,17.34,10.16,brass),
                      (-.39,.32,17.54,10.34,blue),(-.23,.07,17.65,10.45,brass),
                      (-.14,.135,17.78,10.58,milk),(-.08,.06,17.6,10.4,teal)]:
        box('Stepped plinth',(0,0,z),(x,y,h),m,min(.075,h*.35))
    tiles=[mat('Glaze '+c,c,.32) for c in ('#c1e1f4','#c8e7f6','#d5eaf8','#cde4f3','#d5ecf9')]
    for i in range(22):
        for j in range(13):
            x,y=(i-10.5)*.8,(j-6)*.8
            box('Celadon tile',(x,y,-.03),(.788,.788,.06),rand.choice(tiles),.013)
    for i in range(56):
        x=(i-27.5)*.31
        box('Fluting',(x,-5.175,-.385),(.238,.038,.213),milk,.017)
    layer('03  •  Kinetic sculpture')
    def xyz(r,a,z):
        return (r*cos(a),.65+r*sin(a),z)
    def ring(radius,z,w,m):
        line('Gold fillet',[xyz(radius,i*tau/144,z) for i in range(144)],w,m,True)
    for radius,z,w,m in [(2.11,.006,.009,brass),(2.05,.006,.021,milk),(1.85,.006,.013,cobalt)]:
        ring(radius,z,w,m)
    def tier(z1,z2,r1,r2,m):
        rod('Rotunda', (0,.65,z1),(0,.65,z2),r1,m,r2,128)
    for h,m in enumerate([cobalt,milk,brass,milk,blue,milk]):
        z,r=[(0,1.73),(.08,1.7),(.16,1.58),(.21,1.54),(.43,1.58),(.48,1.65)][h]
        tier(z,z+[.08,.08,.05,.22,.05,.1][h],r,r,m)
        ring(r,z+.006,.018,m)
    ring(1.61,.579,.03,brass)
    ring(1.27,.583,.017,blue)
    tier(.58,.61,1.15,1.15,mat('Iris pool','#6fbce6',.18,.23))
    for i in range(24):
        a=tau*i/24
        mesh('Cloisonné', [xyz(1.551,a-.098,.22),xyz(1.551,a+.098,.22),xyz(1.555,a,.425)],[(0,1,2)],blue)
        ball('Stud',xyz(1.94,a,.016),(.037,.037,.014),brass)
    materials=[]
    for c in ('#7d93ff','#60eedb','#c789ff','#755ae8','#3f72da','#89b6ff','#b495fb','#6ccbf1'):
        m=mat('Sapphire • '+c,c,.19,.27)
        p=m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Emission Color'].default_value=linear(c)
        p.inputs['Emission Strength'].default_value=.16
        p.inputs['Coat Weight'].default_value=.5
        materials.append(m)
    parts=[]
    # A four-sided cut, with the upper diamond catching the studio softboxes.
    mid=[xyz(1.37,-pi/2+i*pi/2,2.85) for i in range(4)]
    bottom=[xyz(1.37,-pi/2+i*pi/2,2.43 if i%2 else 1.55) for i in range(4)]
    def gem(name,verts,faces,indices):
        ob=mesh(name,verts,faces,materials[indices[0]])
        for i in indices[1:]: ob.data.materials.append(materials[i])
        for i,f in enumerate(ob.data.polygons): f.material_index=i
        bevel=ob.modifiers.new('Lapidary bevel','BEVEL')
        bevel.width=.019
        bevel.segments=3
        parts.append(ob)
    cap=[(i,(i+1)%4,4) for i in range(4)]
    keel=[((i+1)%4,i,5) for i in range(4)]
    gem('Ether • crown',mid+[(0,.65,5.27),(0,.65,1.98)],cap+keel,[1,7,2,6,4,3,0,3])
    gem('Ether • chevron',bottom+[(0,.65,1.49),(0,.65,.68)],cap+keel,[4,2,3,4,6,3,5,0])
    pivot=group('Ether • balance', (0,.65,2.8),parts)
    pivot.location.z+=.28
    pivot.rotation_euler=(radians(-32),0,radians(22))
    loop(pivot,'location',2,.13,.1)
    loop(pivot,'rotation_euler',2,.17,.4)
    loop(pivot,'rotation_euler',0,.025,1.1)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for key,value in [('width',25.3),('elevation',36.),('azimuth',22.),('target',1.3),('lens',72.),('stop',.25)]:
        p.add_argument('--'+key, type=float,default=value)
    p.add_argument('--metal',action='store_true')
    p.add_argument('--scale',type=int,default=30)
    p.add_argument('--samples',type=int,default=8)
    p.add_argument('--frames',type=int,nargs='*',default=[1])
    p.add_argument('--loop',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--out',type=Path,default=ROOT/'output'/'mini')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    args.out=args.out.resolve()
    args.out.mkdir(parents=True,exist_ok=True)
    scene=configure(args)
    court()
    for name,module in [('04  •  Gallery','mini_arch'),('04b  •  Alpine relief','mini_hills'),('05  •  Botanic collection','mini_plants'),('06  •  Community','mini_figures')]:
        layer(name)
        __import__(module).build()
    import mini_light
    mini_light.build(scene)
    scene.frame_set(1)
    scene.render.filepath='//frames/mini-'
    if args.save:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out/'Miniature.blend'),compress=True)
    for i in range(1,FRAMES+1) if args.loop else args.frames:
        scene.frame_set(i)
        scene.render.filepath=str(args.out/f'mini-{i:04d}.png')
        bpy.ops.render.render(write_still=True)
