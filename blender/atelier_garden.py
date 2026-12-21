"""Open garden, banana leaves, and perspective grid in the roof."""
from math import pi, cos, sin, tau
from random import Random
from mathutils import Vector
from studio import mesh, box, line, rod, loop, group, layer, FRAMES
from miniature import mat


UP = Vector((0,0,1))


def polar(a):
    return Vector((cos(a),sin(a),0))


def breeze(rig, phase, amplitude):
    # A breeze crosses the court, followed by a smaller returning ripple.
    # Both periods divide the duration of the eight-second shot exactly.
    wave = f'((frame-1)*{tau/FRAMES}+({phase}))'
    driver = rig.driver_add('rotation_euler', 1).driver
    driver.expression = f'{amplitude}*(sin({wave})+.29*sin({wave}*2+.61))'
    loop(rig, 'rotation_euler', 0, amplitude*.46, phase+.68)
    loop(rig, 'rotation_euler', 2, amplitude*.62, phase-.46)


def hedge(y, height, tint, rng):
    # Low rolling groups of foliage with separate masses in depth. A single
    # mesh per row keeps the distant silhouette inexpensive to render.
    verts, faces = [], []
    x = -18.
    while x < 18:
        width = rng.uniform(.32,1.12)
        h = height*(1 + .17*sin(1.2*x+y) + rng.uniform(-.16,.19))
        center = Vector((x, y+rng.uniform(-.28,.28), .30))
        n = 18
        offset = len(verts)
        for row,(radius,z) in enumerate(((.84,-.1),(1,.52),(.84,.81),(.54,.94),(.25,1))):
            for i in range(n):
                a = tau*i/n
                scallop = 1+.075*sin(7*a+x)+.042*cos(5*a+y)
                d = polar(a)*radius*width*scallop
                d.y *= .84
                verts.append(center+d+UP*h*(z+rng.uniform(-.044,.044)))
                if row:
                    k=offset+row*n+i
                    q=offset+row*n+(i+1)%n
                    faces.append((k-n,q-n,q,k))
        faces.append(tuple(range(len(verts)-n,len(verts))))
        x += width*.96
    row=mesh('Cloud hedge',verts,faces,tint)
    for face in row.data.polygons:
        face.use_smooth=True


def palm(x, y, base, h, lean, tones, bark, rng):
    root=Vector((x,y,base))
    skew=rng.uniform(-.38,.38)
    def trunk(t):
        return root+Vector((lean*t*(1.63-.63*t),skew*t*t,h*t))

    # Continuous curved trunk, with a slight swelling at each leaf scar.
    verts, faces = [], []
    n = 10
    for i in range(29):
        t=i/28
        r=.028*h*(1-.46*t+.16*cos(t*tau))*(.94 if i%2 else 1)
        for j in range(n):
            verts.append(trunk(t)+r*polar(j*tau/n))
            if i:
                u=i*n+j
                v=i*n+(j+1)%n
                faces.append((u-n,v-n,v,u))
    stem=mesh('Coconut stem',verts,faces,bark)
    for f in stem.data.polygons:
        f.use_smooth=True

    # Tiered pinnae with deeply split edges. The separate crowns roll
    # independently around the tip of the curved trunk.
    crown=trunk(1)
    for tier,count in enumerate((7,5,3)):
        verts, faces = [], []
        for j in range(count):
            a=tau*j/count+tier*.64+x*.53+rng.uniform(-.14,.14)
            d,s=polar(a),polar(a+pi*.5)
            length=h*(.39,.34,.24)[tier]*rng.uniform(.85,1.12)
            arch=(.58,.92,1.35)[tier]*rng.uniform(.91,1.08)
            fall=(1.16,1.01,.82)[tier]
            bow=rng.uniform(-.18,.18)
            for k in range(23):
                t=k/22
                m=crown+length*(d*t+UP*(arch*t-fall*t*t)+s*bow*t*t)
                w=h*.073*sin(pi*t)**.61
                for side in (-1,0,1):
                    split=rng.uniform(.32,.68) if k%2 and k>2 else 1
                    verts.append(m+w*split*(s*side+abs(side)*(d*.38-UP*(.54+.33*t))))
                if k:
                    i=len(verts)-3
                    faces.extend([(i-3,i,i+1,i-2),(i-2,i+1,i+2,i-1)])
        fan=mesh('Palm • arching crown',verts,faces,tones[tier])
        for face in fan.data.polygons:
            face.use_smooth=True
        breeze(group('Sea breeze',crown,[fan]), .69*x+.32*tier, .052+.009*tier)


def grove():
    layer('08  •  A grove beyond the steps')
    rng=Random(97)
    drift=[mat('Haze '+c,c) for c in ('#d6e6ff','#b8d2fc','#d4f0ff')]
    for i,tint in enumerate(drift):
        hedge(12.75-1.37*i,1.27-.31*i,tint,rng)
    tones=[mat('Grove '+c,c) for c in ('#a5c4ee','#badafa','#c8dcff')]
    bark=mat('Distant bark','#f2cfc6')
    for x,y,h,lean in [(-13.,8.,3.3,.56),(-10.,8.,4.1,.3),(-8.76,8.,3.45,.22),
                       (-6.56,8.,2.2,.03),(-3.6,9.3,3.14,-.41),(-3.,9.,2.73,.22),
                       (2.67,9.6,2.35,-.3),(3.5,8.68,3.67,.53),(6.,9.4,3.,.4),
                       (8.,8.,3.45,-.28),(9.5,8.,3.4,.44),(13.,8.6,3.9,-.6)]:
        palm(x,y,.315,h,lean,tones,bark,rng)


def banana(center, count, scale, tones, rng):
    for i in range(count):
        angle=2.4*i+rng.uniform(-.25,.25)
        d,s=polar(angle),polar(angle+pi/2)
        base=center+d*.21*scale
        fraction=i/count
        h=scale*(.85+1.39*fraction)*rng.uniform(.8,1.12)
        r=scale*(1.38-.79*fraction)*rng.uniform(.85,1.16)
        w=scale*rng.uniform(.19,.30)
        twist=rng.uniform(-1.02,.87)
        roll=rng.uniform(-.91,.88)
        tint=rng.choice(tones)
        verts, rib, faces = [], [], []
        cuts=[rng.sample(range(9,29),3) for _ in range(2)]
        for k in range(33):
            t=k/32
            mid=base+d*(r*t**1.42)+UP*h*(1.63*t-.94*t*t)+s*.088*sin(t*pi)*scale
            rib.append(mid)
            side=s*cos(roll+twist*t)+UP*sin(roll+twist*t)
            normal=UP*cos(roll+twist*t)-s*sin(roll+twist*t)
            w0=w*sin(pi*t)**.58*(.46+.93*t)
            # The centre vein stays intact where wind tears the edges.
            # Each half curls down at the margin of the blade.
            for j in (-2,-1,0,1,2):
                u=j/2
                if abs(j)==2 and k in cuts[int(j>0)]:
                    u*=rng.uniform(.52,.76)
                ridge=.21*abs(u)+.11*sin(pi*abs(u))+.053*u*sin(7*pi*t+angle)
                verts.append(mid+w0*(side*u+normal*ridge+d*.27*abs(u)))
            if k:
                for j in range(4):
                    q=k*5+j
                    faces.append((q-5,q,q+1,q-4))
        blade=mesh('Musa • split leaf',verts,faces,tint[0])
        blade.data.materials.append(tint[1])
        for f in blade.data.polygons:
            f.material_index=(f.index%4)//2
            f.use_smooth=True
        vein=line('Musa • pale vein',rib[:-1:2],.007*scale,tint[1])
        breeze(group('Rustle',base,[blade,vein]),.61*center.x+.48*center.y+.47*sin(angle),.045+.021*fraction)


def border(x, pairs):
    # A ground layer hides the roots and spills over the bed's coping.
    rng=Random(round(x*100))
    verts,faces,indices=[],[],[]
    colors=[m for pair in pairs for m in pair]
    for j in range(8):
        for i in range(5):
            center=Vector((x+(i-2)*.88+rng.uniform(-.12,.12),-2.61+j+rng.uniform(-.1,.1),.445))
            for k in range(8):
                a=k*2.4+i+j
                d,s=polar(a),polar(a+pi/2)
                size=rng.uniform(.41,.76)
                tint=2*rng.randrange(len(pairs))
                for u in range(7):
                    t=u/6
                    m=center+size*(d*t+UP*(t*(1.23-1.32*t)+k*.037*t))
                    w=size*.28*sin(pi*t)**.57
                    verts.extend((m-w*s,m+w*UP*.38,m+w*s))
                    if u:
                        q=len(verts)-3
                        faces.extend([(q-3,q,q+1,q-2),(q-2,q+1,q+2,q-1)])
                        indices.extend((tint,tint+1))
    vines=mesh('Creeping ground cover',verts,faces,colors[0])
    for color in colors[1:]:
        vines.data.materials.append(color)
    for face in vines.data.polygons:
        face.material_index=indices[face.index]
        face.use_smooth=True


def courtyard():
    layer('09  •  Musa')
    rng=Random(29)
    pairs=[(mat('Musa '+a,a),mat('Musa '+b,b)) for a,b in [
        ('#969efa','#bbcaff'),('#80a3f0','#aedafa'),('#79c1f4','#a4e8ff'),('#af9ff4','#cec5ff')]]
    ivory=mat('Garden stone','#fff9f5')
    gold=mat('Garden trim','#ffcfaa')
    soil=mat('Indigo pool','#8399de')
    tones=[mat('Fan '+c,c) for c in ('#8095e7','#8cafef','#b7ccff')]
    bark=mat('Peach bark','#f9c39e')
    for sign in (-1,1):
        # Continue the forecourt to the sides, beyond the open colonnades.
        x=sign*11.48
        box('Garden plinth',(x,.92,.16),(4.28,7.96,.32),ivory,.055)
        box('Brass reveal',(x,.92,.31),(4.32,8,.052),gold,.012)
        box('Garden coping',(x,.92,.375),(4.42,8.1,.095),ivory,.028)
        box('Planting bed',(x,.92,.431),(4.10,7.78,.026),soil)
        border(x,pairs)
        palm(x,1.78,.43,4.42 if sign<0 else 3.98,-sign*.89,tones,bark,rng)
        palm(x+.94*sign,3.55,.43,2.97,.49*sign,tones,bark,rng)
        for dx,y,scale in [(-.97,-1.83,1.08),(.64,-1.63,1.4),(-.44,.45,1.08),
                           (.87,1.19,.96),(-1.02,2.82,1.26),(.65,3.6,1.13)]:
            banana(Vector((x+dx*sign,y,.44)),10,scale,pairs,rng)
        banana(Vector((sign*5.89,-5.58,.035)),22,1.43,pairs,rng)


def build():
    grove()
    courtyard()
    layer('10  •  Open upper gallery')
    white=mat('Upper wall','#fffcfc')
    celeste=mat('Upper glazing','#b4d9ff')
    peach=mat('Gilding','#ffd4b1')
    def height(y):
        # A shallow pitch on the glass canopies, rising towards the vault.
        return .035*(min(y,4.55)-4.55)

    def roof(name,position,size,material):
        canopy=box(name,position,size,material)
        for v in canopy.data.vertices:
            v.co.z+=height(v.co.y+position[1])

    for sign in (-1,1):
        x=6.734*sign
        y=-1.97
        dz=height(y)
        rod('Upper stoa',(x,y,3.34),(x,y,5.76+dz),.169,white,.147,28)
        for z0,z1,r,m in [(3.416,3.57,.215,white),(3.57,3.59,.208,peach),(3.59,3.65,.18,white)]:
            rod('Molding',(x,y,z0),(x,y,z1),r,m,n=32)
        for i in range(5):
            x0=x+.154*cos(pi*(i+.46)/5)
            y0=y-.154*sin(pi*(i+.46)/5)
            rod('Flute',(x0,y0,3.65),(x0,y0,5.76+dz),.011,white,n=6)
        for z,r,m in [(5.746,.161,white),(5.787,.168,peach),(5.838,.193,white)]:
            rod('Capital',(x,y,z-.026+dz),(x,y,z+.026+dz),r,m,n=32)
        box('Abacus',(x,y,5.9+dz),(.424,.424,.094),white)
        for x,y in [(sign*6.73,.62),(sign*4.145,3.685),(sign*8.38,3.79),(sign*8.61,-1.97)]:
            rod('Arcade',(x,y,3.27),(x,y,5.96+height(y)),.134,white,.121,n=28)
            for z,r in [(3.36,.174),(5.836,.154),(5.882,.164),(5.916,.182)]:
                if z>4: z+=height(y)
                rod('Cornice',(x,y,z-.027),(x,y,z+.027),r,white,n=24)
        # L-shaped roofs cover the upper walks and leave the trees open to the sky.
        for z,h,m in [(5.57,.051,peach),(5.64,.096,white),(5.76,.151,celeste),(5.882,.08,white)]:
            box('Clerestory',(sign*5.66,4.55,z),(6.4,.42,h),m)
        for z,h,m in [(5.934,.06,white),(5.98,.031,peach),(6.028,.052,white)]:
            for x,y,w,d in [(7.66,-2.31,2.44,.095),(6.46,.49,.067,5.6),(8.86,1.37,.067,7.42),
                            (5.66,5.07,6.42,.095),(2.46,4.19,.067,1.75),(4.46,3.31,4,.095)]:
                roof('Canopy edge',(sign*x,y,z),(w,d,h),m)
        for i in range(8):
            x=sign*(2.86+i*.80)
            n=2 if i<5 else 8
            for j in range(n):
                y=4.63-j*.88 if j<2 else 2.84-(j-2)*.936
                d=.88 if j<2 else .936
                roof('Glazed roof',(x,y,5.98),(.79,d-.01,.064),celeste)
                roof('Lateral beam',(x,y-.5*d,5.98),(.81,.018,.086),white)
                roof('Longitudinal beam',(x-sign*.40,y,5.98),(.018,d,.09),white)
