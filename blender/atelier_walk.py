"""Pas de deux. Four arcs over the crystal, choreographed in an eight-second loop.
A planted foot drives each turn. Free flight is ballistic, and the prop stays
in the dancer's palm throughout the recovery and the next throw.
"""
from math import pi, tau, sin, cos, sqrt
from mathutils import Vector, Quaternion
from miniature import mat
from studio import FRAMES, mesh
import atelier_people as people
from atelier_people import pivot, oval, stick, stroke, cut, loft, head

DOWN = Vector((0, 0, -1))
UP = -DOWN
X = Vector((1,0,0))
Y = Vector((0,1,0))


def rotation(a):
    return Quaternion(UP,a)


def key(joint,frame,location,orientation):
    joint.location = location
    joint.rotation_mode = 'QUATERNION'
    if joint.rotation_quaternion.dot(orientation)<0:
        orientation = -orientation
    joint.rotation_quaternion = orientation
    joint.keyframe_insert('location',frame=frame)
    joint.keyframe_insert('rotation_quaternion',frame=frame)


def legs(root,pants):
    result = {}
    for side in (-1,1):
        thigh=pivot(root,'Ballet · hip',(0,0,0))
        shin=pivot(root,'Ballet · knee',(0,0,0))
        shoe=pivot(root,'Ballet · shoe',(0,0,0))
        cut(thigh,'Folded twill',(0,0,0),(0,0,-.435),
            [(-.13,.064),(.05,.098),(.34,.091),(.78,.079),(1.08,.078)],pants,.028)
        cut(shin,'Tapered calf',(0,0,0),(0,0,-.416),
            [(-.10,.061),(.06,.079),(.38,.082),(.89,.063),(.99,.066)],pants,.035)
        loft(shoe,'Rubber sole',[(0,.051,.128),(.02,.054,.131)],people.snow)
        loft(shoe,'Sneaker',[(.018,.054,.13),(.047,.055,.119),(.083,.049,.072,.036),
            (.123,.046,.056,.049)],people.indigo)
        stroke(shoe,[(-.047,-.042,.063),(0,-.057,.074),(.047,-.042,.063)],.01,people.snow)
        result[side]=thigh,shin,shoe
    return result


def smooth(a,b,t):
    x = min(1., max(0., (t-a)/(b-a)))
    return x*x*(3-2*x)


def curve(t, *knots):
    for (a,x),(b,y) in zip(knots,knots[1:]):
        if t<=b:
            return x+(y-x)*smooth(a,b,t)
    return knots[-1][1]


def pose(direction, clock):
    # Local coordinates: -Y points toward the other dancer.
    t=(clock-(0 if direction==1 else 48))%192
    beat=t%96
    big=t<96
    turn=smooth(18,56,t-96)
    spin=smooth(12,26,t-96)*(1-smooth(49,63,t-96))
    reach=curve(beat,(0,1.),(6,.76),(14,0),(68,0),(75,1),(78,.97),(86,0),(91,.12),(96,1))
    # A flexion before take-off, an extended reach and a deep plié on landing.
    half_flight=8 if big else 6
    plunge=curve(beat,(0,0),(10,.19),(23,0),(56,0),(73-half_flight,1),
                 (78-half_flight,0),(78+half_flight,0),(81+half_flight,1),(96,0))
    air=max(0,1-((beat-78)/half_flight)**2)
    lift=air*.5*9.81*(half_flight/24)**2
    center=Vector((-direction*2.25,6.06,.324))
    base=direction*1.37
    heading=rotation(base-direction*tau*turn)
    # Rotate the pelvis around the supporting ankle instead of sliding the
    # planted shoe across the terrace.
    anchor=Vector((-direction*.122,-.128,0))
    center+=rotation(base)@anchor-heading@anchor
    waist=Vector((-.085*direction*spin,.058*plunge-.08*spin,
                  .889+lift-.205*plunge+.021*spin))
    tilt=.058+.285*plunge-.153*reach
    cant=rotation(direction*(.261*reach-.13*plunge-.117*sin(tau*beat/96)))
    body=cant @ Quaternion(X,tilt) @ Quaternion(Y,-direction*.119*reach)
    arms={}
    for side in (-1,1):
        if side==-direction:
            pitch=curve(beat,(0,-1.86),(4,-2.29),(15,-.34),(37,-.18),(54,-.45),
                (65,.47),(75,-2.39 if big else -1.75),(78,-2.03 if big else -1.59),
                (85,-.29),(90,-.19),(96,-1.86))
            bend=curve(beat,(0,-.34),(5,-.16),(25,-.97),(51,-.89),(65,-.29),
                       (76,-.20),(78,-.24),(85,-1.33),(90,-1.11),(96,-.34))
            spread=.08+.81*spin
        else:
            pitch=.32+.8*reach-.52*plunge+.17*cos(tau*beat/96)
            bend=-.45-.86*plunge
            spread=.28+.68*reach+.98*spin
        shoulder=Quaternion(Y,-side*spread) @ Quaternion(X,pitch)
        elbow=Quaternion(X,bend)
        arms[side]=shoulder,elbow
    return center,heading,waist,body,arms,spin,lift,air,plunge


def palm(direction,clock):
    center,heading,waist,body,arms,*_=pose(direction,clock)
    side=-direction
    shoulder,elbow=arms[side]
    hand=Vector((.178*side,0,.45))+shoulder @ (
        Vector((.053*side,0,-.29))+elbow @ Vector((0,0,-.315)))
    return center+heading @ (waist+body @ hand)+Vector((0,0,.101))


def trajectory(frame):
    clock=(frame-1+12)%192
    beat=clock%48
    side=1 if clock%96<48 else -1
    if beat>=30:
        return palm(-side,clock)
    release=palm(side,clock-beat)
    catch=palm(-side,clock-beat+30)
    u=beat/30
    # 1.25 seconds aloft at 24 fps, with a little depth to the arc.
    p=release.lerp(catch,u)
    p.z+=.5*9.81*(30/24)**2*u*(1-u)
    return p


def legs_pose(limbs,frame,waist,direction,spin,lift,air,plunge):
    for side,(thigh,shin,shoe) in limbs.items():
        front=side==-direction
        fold=spin if not front else 0.
        sole=Vector((side*.122,-.128 if front else .128,0))
        if front:
            sole.y-=.175*air
            sole.z+=lift+.105*air
        else:
            sole.y+=.333*air+.114*fold
            sole.x+=side*(.184*fold+.085*air)
            sole.z+=lift+.241*air+.349*fold
        roll=.67*air+.87*fold
        orient=rotation(side*(.112+.32*fold)) @ Quaternion(X,roll)
        key(shoe,frame,sole,orient)
        ankle=sole+orient @ Vector((0,.047,.091))
        hip=waist+Vector((side*.086,0,0))
        axis=ankle-hip
        length=axis.length
        axis.normalize()
        bend=Vector((side*(.19+.64*fold+.19*plunge),-1,0))
        pole=(bend-axis*axis.dot(bend)).normalized()
        along=(length*length+.435**2-.416**2)/(2*length)
        knee=hip+axis*along+pole*sqrt(max(.0001,.435**2-along**2))
        key(thigh,frame,hip,DOWN.rotation_difference(knee-hip))
        key(shin,frame,knee,DOWN.rotation_difference(ankle-knee))


def performer(direction):
    mint=direction<0
    root=pivot(None,'Evening star · east' if mint else 'Evening star · west',(0,0,0))
    skin=mat('Sunlit cheeks','#d18f77' if mint else '#ffbe99')
    shirt=mat('Silk','#67e1d9' if mint else '#ff996e')
    pants=mat('Crepe','#746aae' if mint else '#708aea')
    hair=people.cinnamon if mint else people.ink
    hinges=legs(root,pants)
    torso=pivot(root,'Lift',(0,0,0))
    loft(torso,'Belt',[(-.081,.133,.108),(-.021,.168,.118),(.092,.159,.112)],pants)
    loft(torso,'Jersey',[(-.006,.18,.14),(.084,.167,.135),(.22,.15,.111),(.383,.183,.125),
        (.464,.201,.106),(.507,.134,.096),(.53,.081,.074)],shirt,.024)
    stick(torso,(0,0,.48),(0,-.03,.636),.058,skin,.054)
    loft(torso,'Crew neck',[(.5,.11,.083),(.541,.083,.077)],people.snow)
    loft(torso,'Gold sash',[(.035,.183,.14),(.078,.174,.14)],people.gold)
    if mint:
        loft(torso,'Pleated silk',[(-.228,.30,.248),(-.123,.216,.192),(.035,.165,.131)],shirt,.115,40)
    crown=head(torso,skin,hair,'pony' if mint else 'curls',pi*direction,-.06)
    for axis in range(3):
        crown.driver_remove('rotation_euler',axis)
    arms={}
    for s in (-1,1):
        arm=pivot(torso,'Extension',(s*.178,0,.45))
        elbow=pivot(arm,'Catch',(s*.053,0,-.29))
        cut(arm,'Silk sleeve',(0,0,0),elbow.location,[(-.137,.039),(.05,.077),(.25,.081),(.8,.069),
            (1.12,.06)],shirt,.03)
        stick(elbow,(0,0,0),(0,0,-.24),.065,shirt,.046)
        stick(elbow,(0,0,-.234),(0,0,-.262),.047,people.gold)
        oval(elbow,(0,0,-.312),(.035,.042,.073),skin,'Hand')
        arms[s]=arm,elbow

    for f in range(1,FRAMES+2):
        clock=(f-1+12)%192
        center,heading,waist,body,angles,spin,lift,air,plunge=pose(direction,clock)
        key(root,f,center,heading)
        key(torso,f,waist,body)
        legs_pose(hinges,f,waist,direction,spin,lift,air,plunge)
        for side,(arm,elbow) in arms.items():
            key(arm,f,arm.location,angles[side][0])
            key(elbow,f,elbow.location,angles[side][1])
        target=trajectory(f)-center-heading @ (waist+body @ crown.location)
        turn=(heading @ body).inverted() @ target.normalized()
        look=-.59*turn.z
        key(crown,f,crown.location,rotation(.48*turn.x) @ Quaternion(X,look))


def comet():
    star=pivot(None,'Evening star',(0,0,0))
    facets=[mat('Prism '+c,c) for c in ('#65fdff','#fffef9','#b79bff','#fff2ba')]
    points=[(0,-.028,0),(0,.04,0)]
    faces=[]
    for i in range(16):
        t=tau*i/16
        r=(.226 if i%4==0 else .168) if i%2==0 else .088
        points.append((r*cos(t),0,r*sin(t)))
        faces.extend([(0,2+i,2+(i+1)%16),(1,2+(i+1)%16,2+i)])
    gem=mesh('Starlight',points,faces,facets[0])
    gem.parent=star
    for m in facets[1:]: gem.data.materials.append(m)
    for p in gem.data.polygons: p.material_index=(p.index//2)%4
    for f in range(1,FRAMES+2):
        u=(f-1)/FRAMES
        key(star,f,trajectory(f),Quaternion(X,-.39) @ Quaternion(Y,tau*6*u))


def build():
    performer(1)
    performer(-1)
    comet()
