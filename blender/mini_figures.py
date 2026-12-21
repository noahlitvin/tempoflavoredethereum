"""The atrium's miniature visitors. Coordinates on each rig are in metres.
Local forward is -Y. All moving parts are modelled in joint-local space."""
from math import sin, cos, pi, tau
from mathutils import Vector
from studio import ball, rod, box, line, link, loop, FRAMES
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


def oval(parent, p, size, color, name='Ceramic', twist=0):
    ob = attach(parent, ball(name, p, size, color))
    ob.rotation_euler.y = twist
    return ob


def stick(parent, p, q, r, color, r2=None, name='Stem'):
    return attach(parent, rod(name,p,q,r,color,r2))


def tube(parent, p, q, r, color, r2=None):
    stick(parent,p,q,r,color,r2)
    oval(parent,p,(r,r,r),color)
    s = r if r2 is None else r2
    oval(parent,q,(s,s,s),color)


def slab(parent, p, size, color, bevel=.018):
    return attach(parent, box('Soft edge', p, size, color, bevel))


def rim(parent, xyz, r, gauge, color, n=64):
    x,y,z = xyz
    attach(parent, line('Turned rim', [(x+r*cos(tau*i/n),y+r*sin(tau*i/n),z) for i in range(n)], gauge, color, True))


def arc(parent, xyz, size, color, drop=.02, gauge=.005):
    x,y,z = xyz
    attach(parent, line('Curve',[(x+size*i/6,y,z-drop*(1-(i/6)**2)) for i in range(-6,7)],gauge,color))


def head(body, z, complexion, hair, style, phase):
    h = pivot(body, 'A curious glance', (0,-.027,z))
    h.rotation_euler.x = -.115
    loop(h,'rotation_euler',2,.325,phase)
    loop(h,'rotation_euler',0,.143,phase+1)
    oval(h,(0,0,0),(.211,.19,.222),complexion,'Porcelain head')
    for sign in [-1,1]:
        # Tiny glossy ink eyes. The understated painted features read from afar.
        eye = pivot(h,'Blink',(sign*.079,-.177,.002))
        oval(eye,(0,0,0),(.018,.012,.027),ink,'Dot eye')
        oval(eye,(-sign*.004,-.010,.009),(.005,.004,.006),snow,'Glint')
        # Two short blinks per loop. Raising sine to an even power keeps
        # scale nearly constant at all other times, including the loop seam.
        eye.driver_add('scale',2).driver.expression = f'1-.91*sin((frame-1)*{tau/FRAMES}+({phase}))**142'

        oval(h,(sign*.205,.004,-.013),(.035,.03,.045),complexion,'Ear')
        oval(h,(sign*.116,-.152,-.047),(.03,.01,.013),blush,'Blush').rotation_euler.z = sign*.60
    arc(h,(0,-.184,-.048),.031,ink,.014,.004)
    # Ellipsoidal fitted hair cap, cut well above the eyes.
    oval(h,(0,.021,.104),(.231,.202,.159),hair,'Crown')
    oval(h,(0,.091,.018),(.22,.14,.209),hair,'Nape')
    if style == 'curls':
        for i in range(14):
            theta = tau*i/14
            oval(h,(.17*cos(theta),.027+.15*sin(theta),.16+.012*sin(theta*5)),(.087,.081,.09),hair,'Curl')
        oval(h,(0,.02,.184),(.184,.158,.105),hair,'Curl')
    else:
        oval(h,(-.061,-.125,.155),(.168,.087,.08),hair,'Swept fringe',-.39)
        oval(h,(.118,-.106,.148),(.104,.081,.075),hair,'Swept fringe',.55)
    if style in ('bob','long'):
        length = .25 if style == 'long' else .143
        oval(h,(0,.14,.041-length),(.224,.1,length+.08),hair,'Hair')
        for sign in [-1,1]:
            oval(h,(sign*.194,0,.08-length*.73),(.063,.123,length+.03),hair,'Locks',-sign*.12)
    if style in ('bun','pony'):
        oval(h,(0,.131,.266),(.119,.116,.105),hair,'Topknot')
        rim(h,(0,.13,.203),.091,.012,gold)
        if style == 'pony':
            oval(h,(0,.242,.058),(.108,.112,.247),hair,'Ponytail').rotation_euler.x = .28
    if style == 'wave':
        for i in range(4):
            oval(h,(-.163+.102*i,-.06,.208),(.071,.133,.082),hair,'Waves',-.3)


def chair(o):
    stick(o,(0,0,.013),(0,0,.043),.273,indigo,.245)
    stick(o,(0,0,.043),(0,0,.373),.09,snow,.055)
    stick(o,(0,0,.336),(0,0,.414),.105,snow,.234)
    oval(o,(0,0,.411),(.289,.255,.058),iris,'Cushion')
    slab(o,(0,.204,.63),(.474,.091,.45),snow,.044).rotation_euler.x=-.1
    oval(o,(0,.236,.712),(.232,.056,.17),snow,'Shell back')


def fan(hand):
    for i in range(-1,2):
        card = pivot(hand,'His hand',(.005*i,0,.03))
        card.rotation_euler.y = .46*i
        card.location.y = .009*i
        slab(card,(0,0,.086),(.116,.008,.173),snow,.003)
        slab(card,(0,-.005,.086),(.098,.003,.154),iris,.001)
        slab(card,(0,-.007,.086),(.034,.004,.034),snow,.001).rotation_euler.y = pi/4
        oval(card,(0,.006,.12),(.021,.004,.021),coral)


def person(name, x,y,angle, look,pose,phase):
    skin,hair,style,shirt,pants = look
    o = pivot(None,name,(x,y,0),angle)
    seated = pose in ('deal','draw','listen')
    low = pose in ('play','think')
    waist = .537 if seated else .189 if low else .747
    if seated: chair(o)
    for s in (-1,1):
        hip = (s*.106,0,waist)
        if low:
            knee = (s*.29,-.243,.113)
            ankle = (-s*.095,-.355,.155 if s==1 else .083)
            foot = (-s*.171,-.365,.143 if s==1 else .072)
        elif seated:
            knee = (s*.13,-.353,.419)
            ankle = (s*.146,-.321,.103)
            foot = (s*.146,-.37,.073)
        else:
            knee = (s*.117,-.034,.419)
            ankle = (s*.16,.04*s,.107)
            foot = (s*.16,.04*s-.048,.07)
        tube(o,hip,knee,.1,pants,.087)
        tube(o,knee,ankle,.087,pants,.068)
        shoe = oval(o,foot,(.084,.133,.068),snow,'Sneaker')
        if low: shoe.rotation_euler.z = -s*1.3
        else:
            oval(o,(foot[0],foot[1],.035),(.086,.133,.032),indigo,'Sole')
    oval(o,(0,0,waist),(.204,.126,.118),pants)
    torso = pivot(o,'Breathing',(0,0,waist))
    torso.rotation_euler.x = .132 if low else .05
    loop(torso,'rotation_euler',0,.032,phase+.2)
    slab(torso,(0,0,.2),(.404,.272,.406),shirt,.115)
    slab(torso,(0,0,.089),(.405,.27,.09),shirt,.044)
    oval(torso,(0,0,.364),(.192,.128,.072),shirt)
    stick(torso,(0,0,.35),(0,0,.5),.093,skin)
    stick(torso,(0,0,.385),(0,0,.439),.132,snow,.101,'Collar')
    head(torso,.624,skin,hair,style,phase)
    for s in [-1,1]:
        shoulder = (s*.203,0,.335)
        elbow = (s*.258,-.129,.167)
        wrist = (s*.19,-.352,.188)
        cards = False
        if pose in ('deal','draw'):
            if (pose == 'deal') == (s == 1):
                wrist = (s*.176,-.318,.363)
                cards = True
            else:
                elbow = (s*.259,-.189,.204)
                wrist = (s*.117,-.421,.26)
        if pose == 'show':
            elbow = (s*.328,-.12,.229)
            wrist = (s*.38,-.293,.457 if s == 1 else .304)
        if pose == 'listen':
            wrist = (s*.146,-.362,.252)
        if low:
            elbow = (s*.251,-.151,.132)
            wrist = (s*.148,-.434,.013)
            if pose == 'think' and s == -1:
                wrist = (-.083,-.235,.355)
        if pose == 'chat':
            if s == 1: wrist = (s*.165,-.302,.345)
            else: wrist = (s*.26,-.094,-.091)
        if pose == 'read':
            wrist = (s*.117,-.306,.224)
        cuff = Vector(wrist)-Vector(elbow)
        tube(torso, shoulder,elbow,.086,shirt,.074)
        arm = pivot(torso,'Gesture',elbow)
        tube(arm,(0,0,0),cuff*.78,.074,shirt,.062)
        stick(arm,cuff*.74,cuff*.84,.064,snow,.06)
        hand = pivot(arm,'Hand',cuff)
        oval(hand,(0,0,0),(.061,.065,.063),skin)
        if cards: fan(hand)
        if pose == 'read' and s == 1:
            slab(hand,(-.117,0,.04),(.224,.024,.263),ink,.008).rotation_euler.x = -.32
        amount = .157 if cards or pose == 'show' or pose == 'chat' else .05
        loop(arm,'rotation_euler',0,amount,phase+(s if pose != 'read' else 0)*.56)
        if pose != 'read':
            loop(arm,'rotation_euler',2,.145 if pose=='play' else .064,phase+s*.7)
    return o


def table(x,y,r):
    o = pivot(None,'Tulip table',(x,y,0))
    stick(o,(0,0,.007),(0,0,.058),r*.62,iris,r*.54)
    stick(o,(0,0,.058),(0,0,.29),r*.37,snow,.089)
    stick(o,(0,0,.29),(0,0,.593),.089,snow,.147)
    stick(o,(0,0,.593),(0,0,.642),.147,snow,r*.77)
    stick(o,(0,0,.628),(0,0,.695),r,snow,name='Ceramic top')
    rim(o,(0,0,.648),r,.012,gold)
    rim(o,(0,0,.695),r-.04,.005,iris)
    return o


def pet(name,loc,az,fur,dog=False,rest=False):
    o = pivot(None,name,loc,az)
    z = .16 if rest else .338
    oval(o,(0,.069,z*.67),(.15,.281 if rest else .175,z*.65),fur,'Coat')
    for s in (-1,1):
        oval(o,(s*.079,-.051,z*.46),(.059,.063,z*.4),fur,'Paw')
        oval(o,(s*.083,-.116,.049),(.063,.113,.049),snow,'Paw')
    h = pivot(o,'Who’s there?',(0,-.128 if rest else -.048,z+.074))
    loop(h,'rotation_euler',2,.34,az+.4)
    loop(h,'rotation_euler',1,.09,az)
    oval(h,(0,0,0),(.16,.153,.142),fur,'Head')
    for s in (-1,1):
        if dog:
            oval(h,(s*.147,0,.001),(.049,.082,.118),cinnamon,'Ear',-s*.24)
        else:
            stick(h,(s*.087,0,.071),(s*.123,0,.192),.072,fur,.009,'Ear')
        oval(h,(s*.06,-.139,.014),(.014,.012,.017),ink,'Eye')
    oval(h,(0,-.133,-.03),(.072,.058,.051),snow,'Muzzle')
    oval(h,(0,-.186,-.015),(.026,.017,.019),ink,'Nose')
    if dog: oval(h,(0,-.165,-.078),(.023,.013,.021),blush,'Tongue')
    rim(o,(0,0,z*.95),.13,.024,iris if dog else coral)
    tail = pivot(o,'Flick',(0,.192,z*.56))
    loop(tail,'rotation_euler',2,.38,az)
    curve=[(.18*(1-cos(t*pi/28)),.20*sin(t*pi/28),(.26 if dog else -.043)*t/28) for t in range(29)]
    attach(tail,line('Tail',curve,.031,fur))
    oval(tail,curve[-1],(.044,.044,.044),snow)


def build():
    global ink,snow,iris,indigo,gold,coral,blush,cinnamon
    def paint(hexcode, roughness=.49, metallic=0):
        return mat('Porcelain • '+hexcode,hexcode,roughness,metallic)
    ink,snow,iris,indigo = map(paint,['#20204b','#fffaf7','#9071e5','#42478d'])
    blush,coral,cinnamon = map(paint,['#ed8278','#fc8667','#af553a'])
    gold = paint('#fec065',.29,.58)
    peach,umber,tan = map(paint,['#ffbe96','#a45c46','#d98257'])
    aqua,blue,lilac,mint = map(paint,['#42d6c6','#698de8','#d3a8fa','#b8fff3'])
    left = table(-4,-2.45,.736)
    person('The dealer',-4.16,-1.464,.16,(tan,indigo,'bob',blue,ink),'deal',.2)
    person('The challenger',-3.084,-2.858,-1.99,(peach,iris,'bob',lilac,iris),'draw',2.4)
    pet('Butterscotch',(-4.858,-3.198,0),2.12,paint('#f7ad64'),True)
    for i,(x,y,a) in enumerate([(-.172,.18,.52),(-.286,.135,.68),(.204,-.086,1.146),(.166,-.161,1.39),(-.33,-.23,.15)]):
        card = pivot(left,'Trick',(x,y,.701+i*.004),a)
        slab(card,(0,0,0),(.129,.183,.009),snow,.004)
        slab(card,(0,0,.006),(.049,.049,.004),coral if i%2 else ink,.002).rotation_euler.z=pi/4
    slab(left,(-.44,.034,.728),(.142,.19,.064),lilac,.009)
    for i,(x,y) in enumerate([(.26,.21),(.17,.23),(.14,.13),(.35,-.082),(-.132,-.24),(-.009,.03)]):
        for j in range(i%3+1):
            stick(left,(x,y,.696+j*.016),(x,y,.712+j*.016),.044,[iris,coral,aqua][i%3])
    right = table(4.9,0,.592)
    person('The demonstrator',5.19,.828,-.34,(umber,aqua,'wave',blue,coral),'show',3.7)
    person('A question',4.357,-.735,2.5,(tan,ink,'bun',coral,indigo),'listen',1.6)
    for i,(x,y,z,r,m) in enumerate([(-.34,.12,1.312,.141,mint),(-.10,-.1,1.082,.107,iris),(.131,-.082,1.301,.073,gold),(-.31,.05,1.624,.058,coral)]):
        sphere = oval(right,(x,y,z),(r,r,r),m,'Kinetic demonstration')
        loop(sphere,'location',2,.102,i*1.6)
        loop(sphere,'location',0,.056,i*1.6+.4)
        rim(right,(x,y,.698),r,.009,m)
    board=pivot(None,'The strategy game',(2.4,-2.6,0),.244)
    slab(board,(0,0,.027),(2.498,1.478,.048),coral,.022)
    slab(board,(0,0,.054),(2.42,1.406,.023),lilac,.011)
    slab(board,(0,0,.098),(.754,.794,.063),gold,.026)
    for x in range(-3,4):
        for y in range(-3,4):
            if (x+y)%2==0:
                slab(board,(x*.102,y*.102,.132),(.101,.101,.008),snow,.004)
    for i,(x,y) in enumerate([(-3,2),(-2,-1),(-1,3),(-2,1),(-3,-2),(-1,-2),(0,1),(3,-3),(2,1),(1,2),(3,1),(2,0),(1,-1),(0,-3)]):
        stick(board,(x*.102,y*.102,.137),(x*.102,y*.102,.176),.043,indigo if i<7 else coral)
    for sign,pose,look in [(-1,'play',(peach,ink,'curls',aqua,blue)),(1,'think',(tan,cinnamon,'long',mint,iris))]:
        person('Strategist',2.4+sign*.828,-2.6+sign*.206,.244-sign*pi/2,look,pose,sign*1.36).location.z=.061
    person('On the promenade',-3.86,1.53,1.16,(umber,ink,'curls',lilac,indigo),'read',1.)
    person('On the promenade',-2.826,1.501,-1.22,(peach,cinnamon,'pony',coral,iris),'chat',4.)
    pet('Snowdrop',(-1.551,-1.648,0),.468,snow)
    pet('Midnight',(.325,-3.786,0),-1.04,indigo,rest=True)
    person('Balcony • companions',-7.15,-1.19,1.82,(peach,iris,'bun',mint,blue),'chat',3.2).location.z=2.61
    person('Balcony • companions',-7.18,-.46,.89,(tan,cinnamon,'wave',snow,iris),'read',.19).location.z=2.61
    person('Balcony • lookout',7.15,2.28,-1.36,(umber,ink,'pony',lilac,indigo),'chat',2.72).location.z=2.61
