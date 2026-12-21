"""A table-top planetarium. The speaker opens an armillary, the student answers."""
from math import tau, sin, cos
from studio import FRAMES, mesh

lights = []


def build(right, presenter, student, mint):
    from atelier_people import pivot, rim, stick, oval, cues, gold, iris, coral, indigo, snow
    lights.clear()

    # The hand on the viewer's left sweeps out the plane of the rings.
    def direct(actor, sign, reach, nod):
        body = next(c for c in actor.children if c.name.startswith('Breathing'))
        shoulder = next(c for c in body.children if c.name.startswith('Shoulder') and c.location.x*sign>0)
        elbow = next(c for c in shoulder.children if c.name.startswith('Gesture'))
        face = next(c for c in body.children if c.name.startswith('Turn to listen'))
        for joint, axis in [(shoulder, 1), (elbow, 0), (face, 0)]:
            joint.driver_remove('rotation_euler', axis)
        cues(face, 'rotation_euler', 0, nod)
        for joint, axis, index in [(shoulder,1,1), (shoulder,0,2), (elbow,0,3)]:
            cues(joint, 'rotation_euler', axis, [(row[0], row[index]) for row in reach])

    direct(presenter, -1,
        [(1,.80,-.15,.53),(25,.80,-.15,.53),(40,1.04,-.32,.54),
         (69,.23,-.63,1.77),(83,.08,-.59,1.84),(101,.08,-.61,1.79),
         (122,1.24,-.24,.32),(138,1.05,-.08,.13),(160,.80,-.15,.53),(193,.80,-.15,.53)],
        [(1,-.06),(32,-.06),(69,.4),(99,.38),(137,-.19),(166,-.06),(193,-.06)])
    direct(student, 1,
        [(1,-.16,-.67,.04),(19,-.4,-.92,.19),(32,-.17,-.75,.13),
         (71,-.1,-.14,1.4),(110,-.1,-.14,1.4),(155,-.16,-.67,.04),(193,-.16,-.67,.04)],
        [(1,-.44),(26,-.43),(75,.12),(101,.14),(147,-.52),(180,-.44),(193,-.44)])

    # An engraved dial stays behind on the linen when the mechanism lifts off.
    foot=(-.16,-.03)
    stick(right,(*foot,.695),(*foot,.73),.29,indigo)
    stick(right,(*foot,.73),(*foot,.745),.27,snow)
    rim(right,(*foot,.747),.19,.012,gold)
    for i in range(8):
        a=tau*i/8
        stick(right,(foot[0]+.21*cos(a),foot[1]+.21*sin(a),.75),
              (foot[0]+.25*cos(a),foot[1]+.25*sin(a),.75),.007,indigo)

    sun = pivot(right,'A demonstration of the heavens',(-.81,0,1.91))
    cues(sun,'location',0,[(1,-.81),(42,-.81),(82,foot[0]),(105,foot[0]),(143,-.85),(169,-.81),(193,-.81)])
    cues(sun,'location',2,[(1,1.91),(26,1.91),(41,2.01),(81,.865),(104,.865),
                           (140,2.05),(168,1.91),(193,1.91)])
    def open_ring(ob, delay, closed):
        for frame,scale in [(1,1),(36+delay,1),(67+delay,closed),(105+delay,closed),
                            (140+delay,1.05),(159+delay,1),(193,1)]:
            ob.scale=(scale,)*3
            ob.keyframe_insert('scale',frame=frame)

    open_ring(sun,0,.54)
    planet=oval(sun,(0,0,0),(.18,)*3,mint,'Celadon')
    lights.append((planet,.315))
    # Canted planes put the moving moons above and below the speaker's hand.
    for i,(radius,tilt,roll,phase,speed,size,m) in enumerate([
        (.374, .09, .72, 2.10, 2, .087, iris),
        (.535, .24,-.83,-2.91, 1, .069, gold),
    ]):
        plane=pivot(sun,'Ecliptic',(0,0,0),-.15)
        plane.rotation_euler.x=tilt
        plane.rotation_euler.y=roll
        open_ring(plane,-7+i*6,.055)
        rim(plane,(0,0,0),radius,.009,indigo)
        rotor=pivot(plane,'Revolution',(0,0,0))
        rotor.driver_add('rotation_euler',2).driver.expression=(
            f'{phase}+(frame-1)*{speed*tau/FRAMES}')
        for side in (-1,1):
            r=size if side==1 else size*.64
            moon=oval(rotor,(side*radius,0,0),(r,)*3,m if side==1 else coral,'Enamel')
            lights.append((moon,r*1.7))


def glow():
    """Apply a luminous overprint after the contour pigments have been set."""
    from atelier_portal import light_material
    material=light_material()
    for obj,r in lights:
        verts,faces,colors=[],[],[]
        for j,(distance,energy) in enumerate([(.001,.29),(.52,.19),(.67,.072),(1.,0)]):
            for i in range(24):
                a=i*tau/24
                verts.append((r*distance*cos(a),0,r*distance*sin(a)))
                colors.extend((energy*.75,energy,energy*.96,1))
                if j:
                    a=24*j+i
                    b=24*j+(i+1)%24
                    faces.append((a-24,b-24,b,a))
        ob=mesh('Light over enamel',verts,faces,material)
        ob.parent=obj
        ob.location=(0,-r*.6,r*.25)
        ob.rotation_euler.x=-.4
        ob.visible_shadow=False
        attr=ob.data.color_attributes.new('Light','FLOAT_COLOR','POINT')
        attr.data.foreach_set('color',colors)
