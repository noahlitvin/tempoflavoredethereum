"""Inside the portico. Adult studies in the round. Coordinates on each rig are in metres.
Local forward is -Y. All moving parts are modelled in joint-local space."""
from math import sin, cos, pi, tau
from mathutils import Vector
from studio import mesh, ball, rod, box, line, link, loop, FRAMES
from miniature import mat


def attach(parent, child):
    if parent:
        child.parent = parent
    return child


def pivot(parent, name, xyz, az=0):
    obj = attach(parent, link(name, None))
    obj.location = xyz
    obj.rotation_euler.z = az
    obj.empty_display_size = .04
    return obj


def gesture(joint, axis, angle, phase, beats=1, hold=4):
    """A short action with a long rest, repeated an integer number of times per loop."""
    channel = joint.driver_add('rotation_euler',axis)
    t = f'((frame-1)*{tau*beats/FRAMES}+({phase}))'
    channel.driver.expression = f'{joint.rotation_euler[axis]}+({angle})*(.5+.5*cos({t}))**{hold}'


def oval(parent, p, size, color, name='Ceramic', twist=0):
    ob = attach(parent, ball(name, p, size, color))
    ob.rotation_euler.y = twist
    return ob


def stick(parent, p, q, r, color, r2=None, name='Stem'):
    return attach(parent, rod(name,p,q,r,color,r2))


def slab(parent, p, size, color, bevel=.018):
    return attach(parent, box('Soft edge', p, size, color, bevel))


def rim(parent, xyz, r, gauge, color, n=64):
    x,y,z = xyz
    attach(parent, line('Turned rim', [(x+r*cos(tau*i/n),y+r*sin(tau*i/n),z) for i in range(n)], gauge, color, True))


def stroke(parent,points,r=.0025,color=None):
    return attach(parent,line('Brush stroke',points,r,color or ink))


def loft(parent, name, sections, color, pleat=0, n=20):
    """Profile sections go from bottom to top as z, radius x, radius y, y, x."""
    verts,faces=[],[]
    for j,section in enumerate(sections):
        z,xr,yr,y,x=(*section,*([0]*(5-len(section))))
        for i in range(n):
            t=tau*i/n
            f=1+pleat*sin(7*t+z)
            verts.append((x+xr*cos(t)*f,y+yr*sin(t)*f,z))
            if j:
                a,b=n*j+i,n*j+(i+1)%n
                faces.append((a-n,b-n,b,a))
    faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
    ob=attach(parent,mesh(name,verts,faces,color))
    for poly in ob.data.polygons:
        poly.use_smooth = poly.index<len(faces)-2
    return ob


def cut(parent, name, a, b, profile, m, fold=0):
    delta=Vector(b)-Vector(a)
    ob=loft(parent,name,[(d*delta.length,r,r*.925) for d,r in profile],m,fold)
    ob.location=a
    ob.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
    return ob


def head(body, skin, hair, style, phase, lean):
    h = pivot(body, 'Turn to listen', (0,-.039,.677))
    h.rotation_euler.x = lean
    # Watch the table, briefly look up to a companion, then return to play.
    loop(h,'rotation_euler',2,.247,phase)
    gesture(h,0,-.30 if lean>0 else .172,phase+.6,2 if style in ('bun','curls') else 1)
    gesture(h,1,.088*sin(phase+1),phase-.2)
    loft(h,'Chin · cheek · temple',[
        (-.108,.017,.028,-.055),(-.094,.045,.057,-.037),(-.064,.068,.073,-.018),
        (-.038,.076,.084,-.011),(-.013,.084,.092,-.005),(.007,.084,.093,-.001),
        (.029,.083,.093,-.002),(.07,.08,.092,.001),(.103,.06,.066,.003),
        (.114,.035,.039)],skin)
    # The profile of the nose is also visible in three-quarter view.
    loft(h,'Bridge',[(-.050,.006,.009,-.099),(-.043,.012,.013,-.106),
        (-.03,.012,.014,-.103),(.012,.009,.009,-.090)],skin)
    stroke(h,[(-.004,-.116,-.043),(.004,-.115,-.048),(.011,-.103,-.046)],.0015)
    stroke(h,[(-.018,-.093,-.066),(-.003,-.094,-.068),(.012,-.093,-.067)],.002)
    for s in (-1,1):
        oval(h,(s*.083,0,-.022),(.013,.019,.026),skin,'Ear')
        stroke(h,[(s*.014,-.098,.010),(s*.032,-.093,.017),(s*.051,-.081,.018),(s*.060,-.071,.014)],.0026)
        eye=pivot(h,'Lids',(0,0,-.007))
        stroke(eye,[(s*.021,-.096,-.003),(s*.033,-.092,0),(s*.047,-.085,.001),(s*.055,-.078,.003)],.0022)
        oval(eye,(s*.036,-.091,-.005),(.0044,.003,.005),ink,'Iris')
        eye.driver_add('scale',2).driver.expression=f'1-.86*sin((frame-1)*{tau/FRAMES}+({phase}))**122'
    # Open-front hair shell. Lower contour follows a wave from nape to part.
    verts,faces=[],[]
    long=style in ('long','bob')
    n=52
    for j in range(11):
        u=j*.1
        for i in range(n):
            a=i*tau/n
            face=max(0,min(1,(-sin(a)-.22)*2.7))
            face=face**2*(3-2*face)
            base=(-.336 if style=='long' else -.122 if style=='bob' else -.079)
            hairline=.054+.008*sin(4*a+phase)+.008*sin(7*a)
            z=base*(1-face)+hairline*face
            z=z+(0.140-z)*u
            factor=max(.0001,1-(max(z-.052,0)/.09)**2)**.48
            if style=='curls': factor*=1+.064*sin(11*a+u*3)
            if long:
                factor*=1+(1-u)*(.22+.043*sin(8*a-3*u))
                z+=.018*(1-u)**3*sin(4*a+phase)
            if not long and z<0: factor*=1+z*3.8
            # A swept hem and fuller crown read clearly from above.
            sweep=max(0,-z-.092) if style=='long' else 0
            verts.append((cos(a)*.105*factor+.23*sweep,sin(a)*.117*factor+.011+.39*sweep,z))
            if j:
                k,l=j*n+i,j*n+(i+1)%n
                faces.append((k-n,l-n,l,k))
    faces.append(tuple(range(n*10,n*11)))
    haircap=attach(h,mesh('Hair · '+style,verts,faces,hair))
    for p in haircap.data.polygons: p.use_smooth=True
    if style in ('bun','pony'):
        oval(h,(0,.106,.121),(.064,.066,.063),hair,'Twist')
        rim(h,(0,.106,.098),.061,.009,gold,32)
        if style=='pony':
            pony=pivot(h,'Tied at crown',(0,.106,.105))
            loft(pony,'Ponytail',[(-.414,.009,.013,.101,.051),(-.36,.038,.043,.068,.03),
                (-.29,.048,.05,.051,.006),(-.17,.055,.054,.079,-.024),
                (-.081,.047,.047,.061),(.012,.028,.038,0)],hair,.046)
            loop(pony,'rotation_euler',1,.15,phase-.82)
            gesture(pony,0,.093,phase+.12)
    elif style=='curls':
        for i in range(9):
            a=i*tau/9
            oval(h,(.068*cos(a),.082*sin(a),.091+.014*sin(5*a)),(.042,.041,.045),hair,'Curl')
    elif style=='wave':
        for s in (-1,1):
            oval(h,(s*.076,-.012,.075),(.061,.085,.046),hair,'Swept temple',s*.68)
        oval(h,(-.02,-.044,.116),(.09,.067,.046),hair,'Swoop',-.22)
    elif style=='bob':
        for s in (-1,1):
            oval(h,(s*.092,-.023,-.023),(.026,.049,.109),hair,'Side lock',-s*.17)
    return h


def chair(o):
    mint_seat=mat('Pigment • #bcddff','#bcddff',.49,0)
    stick(o,(0,0,.013),(0,0,.043),.255,indigo,.245)
    stick(o,(0,0,.043),(0,0,.373),.052,snow,.027)
    stick(o,(0,0,.336),(0,0,.414),.083,snow,.222)
    oval(o,(0,0,.411),(.26,.237,.046),iris,'Cushion')
    loft(o,'Curved back',[(.377,.188,.046,.128),(.433,.222,.041,.183),
        (.529,.103,.023,.205),(.592,.092,.021,.219),(.699,.152,.022,.231),
        (.745,.177,.025,.241),(.781,.139,.018,.249)],mint_seat)


def fan(hand):
    for i in range(-1,2):
        card = pivot(hand,'His hand',(.005*i,0,.03))
        card.rotation_euler.y = .46*i
        card.location.y = .009*i
        slab(card,(0,0,.086),(.116,.008,.173),snow,.003)
        slab(card,(0,-.005,.086),(.098,.003,.154),iris,.001)
        slab(card,(0,-.007,.086),(.034,.004,.034),snow,.001).rotation_euler.y = pi/4
        oval(card,(0,.006,.12),(.021,.004,.021),coral)


def cues(part, attr, axis, keys):
    """Beat sheet, in frames. Blender eases the joints through successive poses."""
    for frame, value in keys:
        getattr(part,attr)[axis]=value
        part.keyframe_insert(data_path=attr,index=axis,frame=frame)


def swallow(parent):
    # The paper swallow starts in the keeper's palm, banks round the front
    # of the gallery and flutters back to the same perch.
    perch=pivot(parent,'Paper aviary',(0,0,0),-parent.rotation_euler.z)
    bird=pivot(perch,'Origami swallow',(0,0,0))
    bird.scale=(1.26,1.26,1.26)
    path=[
        # frame, xyz relative to the keeper, heading, bank, pitch
        (1,-.42,-.22,1.43,-1.38,0,0),
        (19,-.42,-.22,1.43,-1.38,0,0),
        (26,-.39,-.18,1.26,-1.13,.03,.24),
        (34,-.42,-.42,1.72,-.42,-.14,-.63),
        (45,-.57,-1.68,2.26,-.25,-.33,-.08),
        (65,-3.11,-3.13,2.23,-1.07,-.31,.38),
        (89,-5.43,-3.78,1.62,-2.22,-.59,.23),
        (109,-4.39,-2.63,1.76,-4.01,-.52,-.29),
        (133,-1.77,-1.94,2.07,-4.61,-.26,-.51),
        (148,-.65,-1.46,2.13,-3.69,.25,.05),
        (166,-.42,-.22,1.46,-1.80,-.04,.32),
        (172,-.42,-.22,1.38,-1.38,.0,.09),
        (181,-.42,-.22,1.43,-1.38,.0,0),
        (193,-.42,-.22,1.43,-1.38,.0,0)]
    for k in range(6):
        cues(bird,'location' if k<3 else 'rotation_euler',(0,1,2,2,1,0)[k],
             [(row[0],row[k+1]) for row in path])
    for s in (-1,1):
        attach(bird,mesh('Folded breast',[(0,-.213,.039),(.054*s,-.006,.021),
            (0,.152,0),(0,.023,-.067)],[(0,1,3),(3,1,2)],gold))
        attach(bird,mesh('Forked tail',[(0,.026,-.023),(.072*s,.24,.051),
            (0,.116,.032)],[(0,1,2)],coral))
        wing=pivot(bird,'Crease',(s*.021,0,.013))
        attach(wing,mesh('Vellum',[(0,-.106,0),(s*.334,.061,.077),
            (s*.133,.097,-.007),(0,.062,.003)],[(0,1,2),(2,3,0)],snow))
        attach(wing,mesh('Vermilion tips',[(s*.334,.061,.077),
            (s*.227,.003,.051),(s*.133,.097,-.007)],[(0,1,2)],blush))
        wave=f'((frame-1)*{tau/FRAMES})'
        wing.driver_add('rotation_euler',1).driver.expression=(
            f'{s}*(-.47+.45*sin({wave})**2+(.09+.64*sin({wave})**2)*sin(11*{wave}))')


def wardrobe(torso,head,pose):
    if pose in ('read','chat','bird'):
        # Diagonal strap is modelled on both sides to keep its silhouette
        # when the spectator turns towards the rail.
        stroke(torso,[(-.13,-.083,.032),(-.054,-.116,.18),(.046,-.141,.356),
            (.135,-.067,.493),(.141,.009,.516),(.114,.084,.446),
            (.015,.125,.319),(-.157,.092,.053)],.017,ink)
        bag=pivot(torso,'Satchel',(-.157,.02,.016),.71)
        slab(bag,(0,0,0),(.208,.104,.155),cinnamon,.026)
        slab(bag,(0,-.047,.036),(.198,.031,.082),coral,.011)
        oval(bag,(0,-.068,.01),(.018,.008,.018),gold)
        loop(bag,'rotation_euler',0,.074,.32)
    if pose in ('play','listen'):
        # Contrasting tied kerchief, visible over the back of the shoulder.
        loft(torso,'Silk neckerchief',[(.488,.132,.096),(.522,.116,.091),(.552,.083,.074)],gold,.03)
        tie=pivot(torso,'Silk tails',(0,.095,.503))
        for s in (-1,1):
            attach(tie,mesh('Bias cut',[(0,0,0),(s*.059,.019,-.011),
                (s*.082,.108,-.168),(s*.037,.084,-.14)],[(0,1,2),(0,2,3)],coral))
        loop(tie,'rotation_euler',1,.19,.78)
    if pose in ('draw','bird'):
        # A ceramic flower barrette.
        for i in range(5):
            a=i*tau/5
            oval(head,(-.106,.021+.029*cos(a),.053+.029*sin(a)),(.017,.018,.018),snow)
        oval(head,(-.121,.021,.053),(.015,.017,.017),gold)


def cat_ball():
    # Local -Y points along the path of the ball. Its equator rolls at
    # distance / radius and retraces its rotation exactly after the return.
    track=pivot(None,'Fetch',(-1.821,-2.896,0),1.258)
    ball=pivot(track,'Striped ball',(0,0,.092))
    oval(ball,(0,0,0),(.092,)*3,coral)
    rim(ball,(0,0,0),.092,.014,iris,32)
    for s in (-1,1):
        rim(ball,(0,0,s*.043),.081,.008,snow,32)
    stops=[(1,-.365),(45,-.365),(51,-.614),(65,-1.415),(77,-1.79),
           (118,-1.79),(123,-1.602),(138,-.711),(153,-.365),(193,-.365)]
    cues(ball,'location',1,stops)
    cues(ball,'rotation_euler',0,[(f,-y/.092) for f,y in stops])


def person(name, x,y,angle, look,pose,phase):
    skin,hair,style,shirt,pants = look
    o=pivot(None,name,(x,y,0),angle)
    seated=pose in ('deal','draw','listen')
    low=pose in ('play','think')
    waist=.538 if seated else .162 if low else .897
    if seated: chair(o)
    for s in (-1,1):
        hip=(s*.085,0,waist)
        if low:
            knee=(s*.31,-.286,.128)
            ankle=(-s*.03,-.367,.161 if s==1 else .077)
            foot=(-s*.125,-.362,.132 if s==1 else .062)
        elif seated:
            knee=(s*.107,-.396,.466)
            ankle=(s*.124,-.401+s*.104,.094)
            foot=(ankle[0],ankle[1]-.059,.046)
        else:
            knee=(s*.112,-.046,.473)
            ankle=(s*.131,.091*s,.098)
            foot=(ankle[0],ankle[1]-.063,.046)
        cut(o,'Trousers · pleat',hip,knee,[(-.13,.047),(.0,.094),(.21,.1),(.69,.081),(.91,.073),(1.10,.068)],pants,.03)
        cut(o,'Trousers · turn-up',knee,ankle,[(-.085,.061),(.03,.082),(.11,.074),(.38,.079),(.84,.056),(.91,.063),(.97,.06),(1,.061)],pants,.04)
        shoe=pivot(o,'Loafer',foot,(-s*1.55 if low else s*.135))
        loft(shoe,'Sole',[(-.045,.052,.128),(-.028,.054,.132)],indigo)
        loft(shoe,'Upper',[(-.029,.056,.131),(.002,.053,.126),(.017,.052,.103,.009),(.047,.049,.062,.047),(.067,.044,.056,.043)],snow)
    torso=pivot(o,'Breathing',(0,0,waist))
    torso.rotation_euler.x=.234 if low else .083 if seated else .031
    torso.rotation_euler.y=.039*sin(phase)
    gesture(torso,0,.081 if low else .034 if seated else .061,phase,2 if pose=='show' else 1)
    loop(torso,'rotation_euler',2,.041 if low else .087,phase-.86)
    loft(torso,'Waistband',[(-.091,.114,.073),(-.061,.155,.092),(.002,.17,.113),(.02,.142,.093)],pants)
    loft(torso,'Tunic',[(-.006,.173,.126),(.055,.17,.116),(.092,.152,.107),(.128,.159,.114),
        (.153,.152,.104),(.23,.14,.096),(.354,.174,.127,-.012),(.411,.184,.117,-.008),
        (.467,.195,.091),(.494,.166,.082),(.521,.083,.066,-.006)],shirt,.022)
    stick(torso,(0,-.009,.467),(0,-.027,.637),.061,skin,.051)
    loft(torso,'Linen collar',[(.499,.095,.074,-.011),(.533,.071,.067,-.011),(.543,.072,.069,-.01)],snow)
    if pose in ('deal','show','read'):
        attach(torso,mesh('Pale lapel',[(-.105,-.089,.511),(.105,-.089,.511),(0,-.162,.292)],[(0,2,1)],snow))
        for side in (-1,1):
            stroke(torso,[(side*.102,-.093,.517),(0,-.165,.292)],.0035,indigo)
    stroke(torso,[(-.114,-.086,.135),(-.063,-.112,.111),(.066,-.101,.087)],.002,indigo)
    face=head(torso,skin,hair,style,phase,.24 if low or pose in ('read','deal','draw') else -.073)
    wardrobe(torso,face,pose)
    if pose=='bird':
        swallow(o)
        gesture(torso,1,.138,-2.5)
    for s in (-1,1):
        shoulder=(s*.168,.0,.436)
        elbow=(s*.247,-.049,.153)
        wrist=(s*.171,-.318,.176)
        cards=False
        if pose in ('deal','draw'):
            if (pose=='deal')==(s==1):
                wrist=(s*.188,-.292,.339)
                cards=True
            else:
                elbow=(s*.245,-.124,.247)
                wrist=(s*.123,-.395,.276)
        if pose=='show':
            elbow=(s*.301,-.094,.196)
            wrist=(s*.291,-.235,.451 if s==1 else .373)
        if pose=='listen' and s==1:
            elbow=(.318,-.082,.216)
            wrist=(.239,-.252,.441)
        if low:
            elbow=(s*.234,-.163,.188)
            wrist=(s*.135,-.416,.141)
            if pose=='think' and s==-1:
                elbow=(-.126,-.172,.197)
                wrist=(-.065,-.17,.462)
        if pose=='bird':
            if s==1:
                elbow=(.232,-.144,.247)
                wrist=(.137,-.349,.418)
            else:
                elbow=(-.218,-.018,.152)
                wrist=(-.206,-.065,-.113)
        if pose=='chat':
            if s==1: wrist=(s*.165,-.263,.345)
            else: wrist=(s*.238,-.065,-.115)
        if pose=='read': wrist=(s*.117,-.313,.225)
        cuff=Vector(wrist)-Vector(elbow)
        sleeve=snow if pose in ('deal','draw') else shirt
        upper=pivot(torso,'Shoulder',shoulder)
        reach=Vector(elbow)-Vector(shoulder)
        cut(upper,'Shoulder to elbow',(0,0,0),reach,[(-.169,.019),(-.128,.059),(.023,.077),
            (.352,.078),(.62,.066),(.82,.076),(.88,.068),(1.071,.059),(1.144,.038)],sleeve,.023)
        arm=pivot(upper,'Gesture',reach)
        cut(arm,'Long sleeve',(0,0,0),cuff,[(-.138,.026),(-.046,.063),(.02,.069),(.113,.076),
            (.20,.064),(.5,.068),(.839,.048),(.884,.055),(.90,.05)],sleeve,.024)
        stick(arm,cuff*.872,cuff*.981,.049,snow,.043)
        hand=pivot(arm,'Hand',cuff)
        palm=Vector((0,-.05,.046)) if cards or pose=='show' else cuff.normalized()*.075
        cut(hand,'Palm',(0,0,0),palm, [(-.26,.029),(.33,.033),(.94,.039),(1,.035)],skin)
        for finger in range(4):
            u=(finger-1.5)*.017
            start=palm+Vector((u,0,0))
            tip=start+palm*(.67-.096*abs(finger-1))+Vector((0,.01,-.02))
            stick(hand,start,tip,.011,skin,.007,'Fingers')
        stick(hand,palm*.35,palm*.97+Vector((-s*.043,0,.022)),.017,skin,.011,'Thumb')
        if cards: fan(hand)
        if pose=='read' and s==1:
            slab(hand,(-.117,-.064,.043),(.234,.024,.276),indigo,.008).rotation_euler.x=-.32
        # The shoulder leads. Elbow and wrist follow instead of swinging as one unit.
        if name=='On the promenade' and ((pose=='read' and s==-1) or (pose=='chat' and s==1)):
            from atelier_trade import trade_arm
            trade_arm(o,torso,face,upper,arm,hand,s)
        elif pose=='bird' and s==1:
            cues(upper,'rotation_euler',0,[(1,0),(19,0),(26,.27),(35,-.69),
                (58,-.22),(83,.35),(122,.35),(152,-.15),(166,-.06),(172,.11),(181,0),(193,0)])
            cues(arm,'rotation_euler',0,[(1,0),(19,0),(26,.06),(36,-.3),
                (58,.05),(86,.59),(123,.59),(155,-.18),(166,.0),(179,0),(193,0)])
            gesture(hand,1,-.83,-1.18)
        elif pose=='read':
            loop(arm,'rotation_euler',0,.074,phase)
        elif cards:
            gesture(upper,0,-.164,phase)
            gesture(arm,0,-.205,phase-.13)
            loop(hand,'rotation_euler',1,.234,phase-.51)
        elif pose=='play' and s==-1:
            cues(upper,'rotation_euler',0,[(1,.16),(24,.16),(37,-.124),(49,-.41),(68,.16),
                (117,.16),(136,-.4),(149,-.12),(163,.16),(193,.16)])
            cues(arm,'rotation_euler',2,[(1,.12),(37,.12),(49,-.19),(66,.12),
                (120,.12),(136,-.31),(149,.04),(163,.12),(193,.12)])
            cues(arm,'rotation_euler',0,[(1,0),(37,.095),(43,.21),(49,.45),(62,0),
                (120,0),(136,.55),(142,.39),(149,.18),(164,0),(193,0)])
        elif pose in ('deal','draw'):
            gesture(upper,0,-.25,phase)
            gesture(arm,0,.255,phase-.09)
            gesture(arm,2,-s*.202,phase-.17)
        elif pose=='show' or (s==1 and pose in ('chat','listen')):
            beat=phase+1.5*s
            gesture(upper,1,-s*.25,beat,2)
            gesture(arm,0,-.35,beat-.28,2)
            gesture(hand,2,s*.52,beat-.53,2)
            loop(arm,'rotation_euler',2,.23,beat)
        else:
            loop(arm,'rotation_euler',0,.043,phase+.76*s)
    return o


def table(x,y,r):
    o=pivot(None,'Tablecloth',(x,y,0))
    stick(o,(0,0,.035),(0,0,.695),r*.82,snow)
    stick(o,(0,0,.661),(0,0,.695),r,snow)
    verts,faces=[],[]
    n=120
    for j in range(4):
        for i in range(n):
            a=tau*i/n
            wave=.76*sin(23*a)+.33*sin(35*a)
            z=(.086+.028*wave,.426,.655,.694)[j]
            d=r+(.062*wave+.047,.031*wave+.027,.012,.005)[j]
            verts.append((d*cos(a),d*sin(a),z))
            if j:
                k,l=j*n+i,j*n+(i+1)%n
                faces.append((k-n,l-n,l,k))
    attach(o,mesh('Draped damask',verts,faces,snow))
    attach(o,line('Gathered hem',verts[:n],.005,indigo,True))
    rim(o,(0,0,.695),r,.006,indigo)
    return o


def pet(name,loc,az,fur,dog=False,rest=False):
    o = pivot(None,name,loc,az)
    z = .15 if rest else .51 if dog else .388
    if rest:
        oval(o,(0,.081,.111),(.154,.302,.11),fur,'Curled flank')
    else:
        loft(o,'Haunches to ruff',[(.015,.135,.156,.092),(.079,.163,.205,.088),
            (z*.39,.149,.164,.064),(z*.64,.123,.142,.022),
            (z*.78,.135,.144,-.005),(z,.084,.081,-.039)],fur)
    for s in (-1,1):
        oval(o,(s*.096,.124,.108),(.108,.161,.105 if rest else .134),fur,'Hind leg')
        if not dog and s==(1 if rest else -1):
            strike=118 if rest else 45
            paw=pivot(o,'Swat',(s*.081,-.074,.113 if rest else .267))
            end=(-s*.073,-.22 if rest else -.112,-.081 if rest else -.225)
            stick(paw,(0,0,0),end,.059,fur,.036,'Foreleg')
            oval(paw,end,(.049,.083,.035),snow,'Paw')
            cues(paw,'rotation_euler',0,[(1,0),(strike-17,0),
                (strike-6,-.88 if rest else -1.9),(strike,-.19 if rest else -.66),
                (strike+6,-.32 if rest else -.74),(strike+18,0),(193,0)])
        else:
            if not rest:
                stick(o,(s*.074,-.118,.031),(s*.089,-.074,z*.652),.036,fur,.065,'Foreleg')
            oval(o,(s*.074,-.244 if rest else -.148,.033),(.048,.146 if rest else .074,.034),snow,'Paw')
    h = pivot(o,'Who’s there?',(0,-.17 if rest else -.078,z+.048),.106)
    h.scale=(.90,.97,.97) if dog else (.76,.82,.82)
    h.rotation_euler.x=-.48 if dog else -.14
    loop(h,'rotation_euler',2,.43,az+.4)
    gesture(h,1,.26,az,2)
    if dog:
        gesture(h,0,-.262,az+.87)
    else:
        strike=118 if rest else 45
        cues(h,'rotation_euler',0,[(1,.12),(strike-25,.12),(strike-9,.68),
            (strike+1,.53),(strike+20,-.14),(strike+32,.12),(193,.12)])
        if rest:
            cues(h,'location',2,[(1,.196),(92,.196),(113,.286),(129,.253),(145,.196),(193,.196)])
    oval(h,(0,0,0),(.16,.153,.142),fur,'Head')
    for s in (-1,1):
        ear=pivot(h,'Pricked ear',(s*.097,0,.078))
        if dog:
            loft(ear,'Folded ear',[(-.216,.022,.042,.009,s*.098),(-.157,.054,.074,.003,s*.095),
                (-.046,.041,.082,.006,s*.069),(.031,.034,.045,0,s*.024)],cinnamon)
            gesture(ear,1,-s*.188,az+.65*s,2)
        else:
            stick(ear,(0,0,0),(s*.036,0,.126),.072,fur,.009,'Ear')
            gesture(ear,1,s*.295,az+1.4*s,3,14)
        oval(h,(s*.06,-.139,.014),(.014,.012,.017),ink,'Eye')
    oval(h,(0,-.145,-.039),(.081,.109 if dog else .057,.056),snow,'Muzzle')
    oval(h,(0,-.242 if dog else -.19,-.015),(.034,.02,.022),ink,'Nose')
    if dog: oval(h,(0,-.196,-.095),(.023,.013,.035),blush,'Tongue')
    if not rest:
        rim(o,(0,-.029,z*.843),.119,.021,iris if dog else coral)
        oval(o,(0,-.157,z*.784),(.027,.011,.032),gold,'Brass tag')
    tail = pivot(o,'Flick',(0,.262 if rest else .207,.092))
    if dog:
        tail.driver_add('rotation_euler',2).driver.expression=(
            f'.93*sin((frame-1)*{7*tau/FRAMES})*(.58+.42*sin((frame-1)*{2*tau/FRAMES}))')
    else:
        gesture(tail,2,-.61,az,2,5)
    curve=[(.172*(1-cos(t*pi/28)),.273*sin(t*pi/28),(.116 if dog else -.056)*t/28) for t in range(29)]
    attach(tail,line('Tail',curve,.031,fur))
    oval(tail,curve[-1],(.044,.044,.044),snow)


def build():
    global ink,snow,iris,indigo,gold,coral,blush,cinnamon
    def paint(hexcode, roughness=.49, metallic=0):
        return mat('Pigment • '+hexcode,hexcode,roughness,metallic)
    ink,snow,iris,indigo = map(paint,['#23206b','#fffaf7','#a992f5','#5356ab'])
    blush,coral,cinnamon = map(paint,['#ed8278','#ffb791','#be776d'])
    gold = paint('#fec065',.29,.58)
    peach,umber,tan = map(paint,['#ffbe96','#b97965','#e6a081'])
    aqua,blue,lilac,mint = map(paint,['#82e6e0','#859ff1','#d3a8fa','#b8fff3'])
    left = table(-4,-2.45,.736)
    person('The dealer',-4.16,-1.464,.16,(tan,indigo,'bob',blue,ink),'deal',.2)
    person('The challenger',-2.776,-2.869,-1.90,(peach,iris,'bob',lilac,iris),'draw',2.4)
    pet('Butterscotch',(-5.124,-3.22,0),2.14,paint('#f7ad64'),True)
    for i,(x,y,a) in enumerate([(-.172,.18,.52),(-.286,.135,.68),(.204,-.086,1.146),(.166,-.161,1.39),(-.33,-.23,.15)]):
        card = pivot(left,'Trick',(x,y,.701+i*.004),a)
        slab(card,(0,0,0),(.129,.183,.009),snow,.004)
        slab(card,(0,0,.006),(.049,.049,.004),coral if i%2 else ink,.002).rotation_euler.z=pi/4
    slab(left,(-.44,.034,.728),(.142,.19,.064),lilac,.009)
    for i,(x,y) in enumerate([(.26,.21),(.17,.23),(.14,.13),(.35,-.082),(-.132,-.24),(-.009,.03)]):
        for j in range(i%3+1):
            stick(left,(x,y,.696+j*.016),(x,y,.712+j*.016),.044,[iris,coral,aqua][i%3])
    right = table(4.9,0,.592)
    presenter=person('The demonstrator',5.19,.828,-.34,(umber,aqua,'wave',blue,coral),'show',3.7)
    student=person('A question',4.197,-.778,2.393,(tan,ink,'bun',coral,indigo),'listen',1.6)
    import atelier_orrery
    atelier_orrery.build(right,presenter,student,mint)
    board=pivot(None,'The strategy game',(2.4,-2.6,0),.244)
    slab(board,(0,0,.027),(2.498,1.478,.048),coral,.022)
    slab(board,(0,0,.054),(2.42,1.406,.023),lilac,.011)
    slab(board,(0,0,.098),(.754,.794,.063),gold,.026)
    for x in range(-3,4):
        for y in range(-3,4):
            if (x+y)%2==0:
                slab(board,(x*.102,y*.102,.132),(.101,.101,.008),snow,.004)
    for i,(x,y) in enumerate([(-3,2),(-3,-1),(-1,3),(-2,1),(-3,-2),(-1,-2),(0,1),(3,-3),(2,1),(1,2),(3,1),(2,0),(1,-1),(0,-3)]):
        piece=pivot(board,'Token',(x*.102,y*.102,.137))
        stick(piece,(0,0,0),(0,0,.039),.043,indigo if i<7 else coral)
        if i==1:
            # The player considers a diagonal move then slides the token back.
            cues(piece,'location',0,[(1,-.306),(37,-.306),(49,-.204),(136,-.204),(149,-.306),(193,-.306)])
            cues(piece,'location',1,[(1,-.102),(37,-.102),(49,-.204),(136,-.204),(149,-.102),(193,-.102)])
            cues(piece,'location',2,[(1,.137),(37,.137),(43,.186),(49,.137),
                (136,.137),(142,.186),(149,.137),(193,.137)])
    for sign,pose,look in [(-1,'play',(peach,ink,'curls',aqua,blue)),(1,'think',(tan,cinnamon,'long',mint,iris))]:
        person('Strategist',2.4+sign*.828,-2.6+sign*.206,.244-sign*pi/2,look,pose,sign*1.36).location.z=.061
    from atelier_trade import exchange
    exchange()
    person('On the promenade',-3.965,1.501,1.36,(umber,ink,'curls',lilac,indigo),'read',1.)
    person('On the promenade',-2.735,1.501,-1.36,(peach,cinnamon,'pony',coral,iris),'chat',4.)
    cat_ball()
    pet('Snowdrop',(-1.821,-2.896,0),1.258,snow)
    pet('Midnight',(.325,-3.59,0),1.258-pi,indigo,rest=True)
    person('Balcony • companions',-7.15,-1.19,1.82,(peach,iris,'bun',mint,blue),'chat',3.2).location.z=2.61
    person('Balcony • companions',-7.18,-.46,.89,(tan,cinnamon,'wave',snow,iris),'read',.19).location.z=2.61
    person('Balcony • lookout',7.15,2.28,-1.36,(umber,ink,'pony',lilac,indigo),'bird',2.72).location.z=2.61
