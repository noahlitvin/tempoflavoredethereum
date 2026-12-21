"""Hand-keyed market scene. Palm targets and payment share the same timing."""
from math import pi, tau, sqrt, sin, cos
from mathutils import Vector, Quaternion
from studio import FRAMES
import atelier_people as p


# Stage offsets from the centre of the counter, in metres.
CENTER = Vector((-3.35,1.23,0))


def curve(t,*rows):
    for (a,*v),(b,*w) in zip(rows,rows[1:]):
        if t<=b:
            s=(t-a)/(b-a)
            if len(v)==1: return (v[0]+(w[0]-v[0])*s*s*(3-2*s),)
            return Vector(v).lerp(Vector(w),s*s*(3-2*s))
    return Vector(rows[-1][1:])


def buyer(f):
    return curve(f,(1,.48,-.02,1.07),(13,.44,.02,1.04),(26,.36,-.08,1.49),
        (34,.32,-.11,1.23),(40,.26,-.11,1.51),(45,.22,-.08,1.65),
        (60,.34,-.06,1.19),(84,.39,-.06,1.13),(99,.299,-.09,1.21),
        (116,.135,-.108,1.34),(127,.135,-.108,1.34),(141,.32,-.11,1.56),
        (157,.31,-.11,1.43),(175,.41,-.064,.96),(187,.48,-.02,1.07),(193,.48,-.02,1.07))


def seller(f):
    return curve(f,(1,-.36,-.07,1.19),(18,-.19,-.13,1.24),(32,-.25,-.09,1.19),
        (48,-.20,-.11,1.53),(56,-.223,-.11,1.45),(62,-.26,-.11,1.15),
        (68,-.29,-.15,1.35),(78,-.23,-.174,1.0),(83,-.28,-.098,1.135),
        (91,-.25,-.09,1.01),(106,-.205,-.108,1.42),(116,-.135,-.108,1.34),
        (127,-.135,-.108,1.34),(142,-.26,-.124,1.175),(161,-.15,-.12,1.42),
        (179,-.36,-.07,1.19),(193,-.36,-.07,1.19))


def trade_arm(root,torso,face,upper,arm,hand,side):
    sale=side<0
    for axis in (0,2):
        torso.driver_remove('rotation_euler',axis)
        face.driver_remove('rotation_euler',axis)
    torso.rotation_euler.y=0
    for f in range(1,FRAMES+2):
        lean,look=curve(f,(1,.05,.22),(27,.094,-.05),(36,.08,.06),
            (46,.026,-.44),(57,.061,-.16),(79,.163,.39),(94,.167,.33),
            (112,.162,.03),(127,.157,.01),(144,.04,-.04),(158,.061,.02),
            (174,.04 if sale else .191,.29),(190,.05,.22),(193,.05,.22))
        torso.rotation_euler.x=lean
        face.rotation_euler.x=look
        torso.keyframe_insert('rotation_euler',index=0,frame=f)
        face.keyframe_insert('rotation_euler',index=0,frame=f)
        # Solve from the shoulder in the tilting torso's local frame. Keep the
        # elbow out and down as the hands meet at the ribbon on the parcel.
        aim=CENTER+(seller(f) if sale else buyer(f))
        local=root.rotation_euler.to_quaternion().inverted() @ (aim-root.location)
        target=torso.rotation_euler.to_quaternion().inverted() @ (local-torso.location)-upper.location
        a,b=arm.location.copy(),hand.location.copy()
        b+=b.normalized()*.058
        d=min(target.length,a.length+b.length-.001)
        axis=target.normalized()
        outward=Vector((side*.61,.15,-1))
        pole=(outward-axis*outward.dot(axis)).normalized()
        advance=(d*d+a.length_squared-b.length_squared)/(2*d)
        hinge=axis*advance+pole*sqrt(max(0,a.length_squared-advance*advance))
        q=a.rotation_difference(hinge)
        for joint,orientation in ((upper,q),(arm,b.rotation_difference(q.inverted() @ (axis*d-hinge)))):
            joint.rotation_mode='QUATERNION'
            if joint.rotation_quaternion.dot(orientation)<0: orientation=-orientation
            joint.rotation_quaternion=orientation
            joint.keyframe_insert('rotation_quaternion',frame=f)


def exchange():
    # A linen counter with a scalloped, striped front and a shallow till.
    stand=p.pivot(None,'Market · cloth counter',CENTER)
    p.slab(stand,(0,.015,.44),(.578,.603,.86),p.indigo,.021)
    p.slab(stand,(0,.015,.886),(.658,.671,.069),p.snow,.02)
    for k in range(7):
        x=(k-3)*.09
        m=p.coral if k%2 else p.snow
        p.slab(stand,(x,-.325,.581),(.091,.027,.668),m,.009)
        p.oval(stand,(x,-.325,.246),(.045,.014,.047),m)
    p.slab(stand,(0,-.342,.831),(.63,.015,.032),p.gold)
    p.slab(stand,(-.006,-.349,.584),(.169,.016,.169),p.ink,.006).rotation_euler.y=pi/4
    p.slab(stand,(-.006,-.359,.592),(.094,.016,.094),p.gold,.004).rotation_euler.y=pi/4
    p.slab(stand,(-.187,-.179,.939),(.238,.095,.039),p.ink,.009)
    coin=p.pivot(stand,'Payment · coin',(0,0,0))
    p.stick(coin,(0,-.022,0),(0,.022,0),.123,p.gold)
    p.slab(coin,(0,-.024,0),(.104,.014,.104),p.snow,.006).rotation_euler.y=pi/4
    packet=p.pivot(stand,'Purchase · bow',(0,0,0))
    p.slab(packet,(0,0,0),(.273,.249,.211),p.iris,.012)
    p.slab(packet,(0,0,.085),(.285,.258,.059),p.indigo,.005)
    p.slab(packet,(0,0,0),(.041,.263,.235),p.gold,.002)
    p.slab(packet,(0,0,0),(.296,.043,.238),p.gold,.002)
    for s in (-1,1):
        p.oval(packet,(s*.042,0,.146),(.052,.034,.024),p.gold,'Ribbon',s*-.36)
    for f in range(1,FRAMES+2):
        if f<40:
            coin.location=buyer(f)+Vector((0,-.021,.078))
        elif f<=56:
            t=(f-40)/16
            coin.location=buyer(40).lerp(seller(56),t)+Vector((0,-.021,.078+2.18*t*(1-t)))
        else:
            coin.location=seller(f)+Vector((0,-.021,.078))
        coin.rotation_euler.x=-.36+tau*2*min(1,max(0,(f-40)/16))
        coin.scale=(curve(f,(1,.001),(12,.001),(21,1),(71,1),(80,.001),(193,.001))[0],)*3
        if f<91:
            packet.location=(-.115,-.09,1.041)
        elif f<122:
            packet.location=seller(f)+Vector((.135,0,.011))
        else:
            packet.location=buyer(f)+Vector((-.135,0,.011))
        packet.scale=(curve(f,(1,1),(159,1),(175,.001),(177,.001),(191,1),(193,1))[0],)*3
        if f>=176:
            packet.location=(-.115,-.09,1.041)
        for item in (packet,coin):
            for name in ('location','scale','rotation_euler'):
                item.keyframe_insert(name,frame=f)
