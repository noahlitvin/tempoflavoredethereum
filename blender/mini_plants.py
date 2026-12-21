"""Hand-built coconut palms, heliconias and potted banana plants for the court."""
from math import sin, cos, tau, pi
from random import Random
from mathutils import Vector
from studio import mesh, rod, line, ball, group, loop
from miniature import mat


def build():
    rng = Random(3515)
    rand = rng.uniform
    up = Vector((0,0,1))
    def paint(tone, rough=.42):
        return mat('Botanic • '+tone,tone,rough)
    def direction(a):
        return Vector((cos(a),sin(a),0))

    milk = paint('#fff8e9',.24)
    celadon = paint('#99dae2',.25)
    indigo = paint('#404877',.27)
    bronze = mat('Loggia • satin brass', '#e6ad67', .30, .63)
    bark = [paint(c,.58) for c in ['#ecaa81','#edb896','#f7c997','#bed0af']]
    shoots = [paint(c) for c in ['#f8756d','#ff985a','#ffca55','#fff4d8']]
    potting = paint('#50516b',.65)
    # Two contrasting faces on each natural fold in the glazed leaves.
    pairs = [(paint(a,.33),paint(b,.39)) for a,b in (
            ('#435aa2','#5877c6'),('#3985af','#69c5cc'),('#566fce','#8496ee'),
            ('#39758e','#57a8b4'),('#856fc3','#ab9ae3'),('#459997','#77d8c2'),
            ('#4f50a7','#7265c8'),('#5373a0','#97c6e1'))]

    def folded(name,verts,faces,pair):
        obj=mesh(name,verts,faces,pair[0])
        obj.data.materials.append(pair[1])
        for face in obj.data.polygons:
            face.material_index = face.index % 2
            face.use_smooth = True
        return obj

    def groundcover(center, radius):
        # Silver pebbles and low spreading vines cover the open soil at the
        # foot of the largest specimens. Keep the wind seeds independent.
        seed = Random(round(center.x*100 + center.y*97))
        stones = [paint(c,.5) for c in ('#d7c6b9','#baccec','#aa97b8','#b8ded8')]
        verts, faces, colors = [], [], []
        for ring, n in ((.36,6),(.58,11),(.746,16)):
            for i in range(n):
                a = i*tau/n + ring*2 + seed.uniform(-.095,.095)
                p = center+direction(a)*radius*(ring+seed.uniform(-.039,.04))
                r = seed.uniform(.06,.134)*radius
                start=len(verts)
                tint=seed.randrange(4)
                for j in range(3):
                    for k in range(8):
                        b = tau*k/8
                        flat = direction(a)*cos(b)*.81+direction(a+pi/2)*sin(b)
                        verts.append(p+r*(flat*(1,.91,.49)[j]+up*(-.046,.323,.566)[j]))
                        if j:
                            t=start+j*8+k
                            l=start+j*8+(k+1)%8
                            faces.append((t-8,l-8,l,t))
                            colors.append(tint)
                faces.append(tuple(range(start+16,start+24)))
                colors.append(tint)
        obj=mesh('Polished pebbles',verts,faces,stones[0])
        for m in stones[1:]:
            obj.data.materials.append(m)
        for poly in obj.data.polygons:
            poly.material_index=colors[poly.index]
            poly.use_smooth=True
        for i in range(10):
            a=i*tau/10+seed.uniform(-.24,.24)
            d,s=direction(a),direction(a+pi/2)
            p=center+radius*d*.41
            verts,faces=[],[]
            reach=seed.uniform(.61,.92)
            rise=seed.uniform(.68,1.09)
            for j in range(9):
                t=j/8
                w=radius*.19*sin(t*pi)**.66
                mid=p+radius*(d*t*reach + up*t*(rise*(1-t)-.46*max(0, t-.72)+.052))
                verts.extend((mid-s*w + up*w*.32,mid,mid+s*w + up*w*.32))
                if j:
                    k=j*3
                    faces.extend(((k-3,k,k+1,k-2),(k-2,k+1,k+2,k-1)))
            folded("Trailing vine", verts, faces, pairs[seed.choice([1,3,5,7])])

    def pot(origin, r, h, ceramic):
        # A stepped foot, glazed body, brass fillet and a rolled lip.
        x,y,z=origin
        profile = [(0,.68,indigo),(.09,.69,bronze),(.14,.76,ceramic),
                   (.24,.83,ceramic),(.70,.973,ceramic),(.8,.98,bronze),
                   (.83,.986,ceramic),(.89,1.02,ceramic),(.96,1.02,ceramic),
                   (1,.99,ceramic),(1,.884,ceramic),(.92,.884,potting)]
        for (b,r1,color),(t,r2,_) in zip(profile,profile[1:]):
            if b==t:
                line('Porcelain lip',[(x+.94*r*cos(a*tau/48),y+.94*r*sin(a*tau/48),z+h)
                    for a in range(48)],r*.052,ceramic,True)
                continue
            if t<b:
                # The soil should sit inside the rim, visible from above.
                rod('Dark compost',(x,y,z+h*.95),(x,y,z+h*1.003),r*.882,potting,n=40)
            else:
                rod('Turned porcelain',(x,y,z+h*b),(x,y,z+h*t),r*r1,color,r*r2,n=40)
        center = Vector((x,y,z+h))
        if r > .5:
            groundcover(center, r)
        return center

    def pinna(origin, angle, reach, lift, fall, tint, phase):
        # Curve of the central rib, in radial, lateral and vertical axes.
        d,s = direction(angle),direction(angle+pi/2)
        bend = rand(-.19,.19)
        def spine(t):
            return origin + d*reach*t + s*bend*t**2 + up*(lift*t - fall*t**2)
        rib = line('Swaying rachis',[spine(i/18) for i in range(19)],.017,tint[1])
        verts, faces = [], []
        for k in (-1,1):
            for i in range(17):
                t=.065 + i*.054 + rand(-.009,.009)
                u=spine(t)
                length = (sin(pi*t)**.66*.45+.081)*rand(.89,1.10)
                fore = (.13+t*.21)*rand(.8,1.15)
                half = (.035+.042*sin(pi*t))*(reach/2.05)
                drop = rand(.67,1.06)
                start = len(verts)
                for j in range(5):
                    v=j*.25
                    axis=u+s*k*length*v+d*fore*v+up*length*(.15*v-drop*v**2)
                    wid = half*(1.0-.96*v**1.7)
                    tangent = d + up*((lift-2*fall*t)/reach)
                    verts.extend((axis-tangent*wid,axis+up*wid*.32,axis+tangent*wid))
                    if j:
                        n = start+j*3
                        faces.extend([(n-3,n-2,n+1,n),(n-2,n-1,n+2,n+1)])
        leaf=folded("Coconut • folded pinnae",verts,faces,tint)
        rig=group("Trade winds",origin,[leaf,rib])
        loop(rig,'rotation_euler',0,.049*cos(angle)+.028,phase)
        loop(rig,'rotation_euler',1,.053*sin(angle),phase+.92)
        loop(rig,'rotation_euler',2,.037,phase-.41)

    def palm(s):
        base=pot((s*5.83,2.075,0),.653,.547,milk)
        h = 4.05 if s>0 else 3.84
        def stem(t):
            return base+Vector((-s*(1.40*t-.45*t*t),-.395*t,h*t))
        for i in range(25):
            t=i/25
            a,b=stem(t),stem((i+1)/25)
            r=.195-.09*t+.022*cos(t*tau)
            rod('Ringed palm',a,b,r,rng.choice(bark[:3]),r*.92,n=16)
            rod('Palm node',a,a.lerp(b,.11),r*1.028,bark[0],r*1.018,n=16)
        crown=stem(1)
        rod('Crown shaft',crown-up*.21,crown+up*.22,.12,bark[3],.183,n=20)
        for i in range(7):
            point=crown+direction(i*tau/7)*rand(.10,.20)-up*rand(.00,.17)
            ball('Young coconut',point,(.115,.115,.134),rng.choice([bark[0],bark[3],bark[1]]))
        for tier,n in enumerate((7,6,4)):
            for i in range(n):
                a=i*tau/n+tier*.56+.38*s+rand(-.10,.10)
                reach=rand(.88,1.07)*(1.91,2.18,1.52)[tier]
                if sin(a)>.7: reach=min(reach,1.71)
                if s*cos(a)>.7: reach=min(reach,1.75)
                lift = (1.04,1.79,2.13)[tier]*rand(.86,1.13)
                fall = (1.88,1.99,1.38)[tier]*rand(.90,1.1)
                tint = pairs[rng.choice(((0,3,6),(0,1,2,3),(1,2,5,7))[tier])]
                pinna(crown+up*(tier*.066),a,reach,lift,fall,tint,a*.63+s*.65+tier*.4)
        return base

    def banana(base, scale, angle, rise, reach, tint, phase, move=False):
        d,s=direction(angle),direction(angle+pi/2)
        extent = rand(.145,.25)
        roll = rand(-.72,.72)
        twist = rand(-.29,.29)
        verts, faces, spine=[],[],[]
        for i in range(15):
            t = i/14
            m=base + scale*(d*reach*t**1.36 + s*twist*t**2 + up*(rise*t*(1.7-.89*t)))
            spine.append(m)
            # A few small cuts along the blade echo the torn edges of Musa.
            w = extent*scale*(max(.0,sin(pi*t))**.66 + .015)*(1.22*t+.33)
            a = roll*(t-.3)
            axis = s*cos(a)+up*sin(a)
            front = up*cos(a)-s*sin(a)
            v1 = .47 if i in (7,11) and rng.random()<.37 else 1
            v2 = .37 if i in (8,12) and rng.random()<.37 else 1
            verts.extend([m-axis*w*v1+front*w*.34,m,m+axis*w*v2+front*w*.34])
            if i:
                n=i*3
                faces.extend([(n-3,n,n+1,n-2),(n-2,n+1,n+2,n-1)])
        blade=folded("Paradise leaf",verts,faces,tint)
        midrib=line("Pale midrib",spine[:-1],.009*scale,tint[1])
        if move:
            rig=group("Breeze in the bananas",base,[blade,midrib])
            loop(rig,'rotation_euler',1,.057,phase)

    def lily(origin,a,height):
        d,s=direction(a),direction(a+pi/2)
        tip=origin+height*(d*.21 + up*.91)
        rod("Heliconia stem", origin,tip, .012,pairs[3][0],n=8)
        for i in range(5):
            p = tip+up*(height*.041*i)
            delta = (s*(-1)**i*.109+up*.116+d*.049)*(1-i*.088)
            rod("Porcelain bract", p,p+delta, .057-i*.004,shoots[i//2],.009,n=10)
        rod("Heliconia bloom",p,p+up*.11,.032,shoots[3],.002,n=8)

    def tuft(center, scale, bloom=0, count=20):
        for i in range(count):
            a=2.40*i+rand(-.23,.23)
            v=i/count
            rise=rand(.64,.94)+.85*v
            reach=rand(.82,1.16)-.59*v
            base=center+direction(a)*.14*scale
            banana(base,scale,a,rise,reach,rng.choice(pairs),i*1.98,i%4==1)
        for i in range(bloom):
            a = i*tau/bloom + .61
            lily(center+direction(a)*.26*scale,a,rand(1.12,1.55)*scale)

    for side in (-1,1):
        root=palm(side)
        tuft(root,.51,count=15)
        tuft(pot((side*7.47,-3.79,0),.897,.64,milk),1.15,4,26)
        tuft(pot((side*6.18,-3.91,0),.42,.42,celadon),.62,1,15)
        tuft(pot((side*6.28,-2.77,0),.54,.54,milk),.78,2,18)
        tuft(pot((side*7.751,-2.46,0),.384,.36,celadon),.63,1,14)
        tuft(pot((side*7.73,.16,0),.6,.69,milk),.9,2,18)
        tuft(pot((side*7.83,3.64,0),.546,.45,milk),.88,2,16)
        tuft(pot((side*4.99,3.00,0),.426,.421,celadon),.64,1,15)
        tuft(pot((side*7.60,3.735,2.61),.39,.44,milk),.64,1,14)
