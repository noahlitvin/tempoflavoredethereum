"""A ribbon of starlight, sampled along the dancers' throw."""
from math import cos, sin, tau
from mathutils import Vector
from atelier_portal import light_material
from atelier_walk import trajectory, smooth
from studio import mesh, layer, FRAMES


def build():
    layer('14  •  Starlight')
    material=light_material()
    faces,colors=[],[]
    profile=[(-1,0),(-.44,.16),(-.12,.63),(0,1.55),(.12,.63),(.44,.16),(1,0)]
    count=22
    for j in range(count+1):
        t=j/count
        for i,(_,light) in enumerate(profile):
            v=light*(1-t)**1.2
            colors.extend((v*(.48+t),v*(1-.72*t),1.32*v,1))
            if j and i:
                k=j*len(profile)+i
                faces.append((k-8,k-7,k,k-1))

    # A wash of light over the facets, including during the catch.
    start=len(colors)//4
    for j,brightness in enumerate([3,1.27,.26,.089,0]):
        for i in range(24):
            colors.extend((.79*brightness,brightness,1.13*brightness,1))
            if j:
                a=start+24*j+i
                b=start+24*j+(i+1)%24
                faces.append((a-24,b-24,b,a))

    def points(frame):
        origin=trajectory(frame)
        beat=(frame-1+12)%48
        for j in range(count+1):
            t=j/count
            delay=min(beat,9*t)
            f=frame-delay
            center=trajectory(f)
            vel=trajectory(f+.05)-trajectory(f-.05)
            normal=Vector((-vel.z,0,vel.x)).normalized()
            width=.156*(1-.8*t)*smooth(0,3,beat)*(1-smooth(30,38,beat))
            for d,_ in profile:
                yield center+normal*(d*width)+Vector((0,-.056,.022))
        for radius in (.001,.042,.11,.208,.37):
            for i in range(24):
                a=tau*i/24
                yield origin+Vector((radius*cos(a),-.105,.043+radius*sin(a)))

    ob=mesh('Comet',list(points(1)),faces,material)
    ob.visible_shadow=False
    attr=ob.data.color_attributes.new('Light','FLOAT_COLOR','POINT')
    attr.data.foreach_set('color',colors)
    ob.shape_key_add(name='Release')
    keys=ob.data.shape_keys
    keys.use_relative=False
    for f in range(2,FRAMES+2):
        k=ob.shape_key_add(name=f'Flight {f}')
        k.interpolation='KEY_LINEAR'
        k.data.foreach_set('co',[c for v in points(f) for c in v])
    keys.driver_add('eval_time').driver.expression=f'((frame-1)%{FRAMES})*10'
