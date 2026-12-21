"""Palm court herbarium. Plant roots and canopy tips use the art director's
camera coordinates. All stems, folded leaves, and ink contours are geometry.
"""
from math import cos, pi, sin, tau
from random import Random

from mathutils import Vector
from studio import P, group, loop, mat, mesh

R = Random(47257)
X, Y, Z = (Vector(v) for v in [(1, 0, 0), (0, 1, 0), (0, 0, 1)])


class Spray:
    """Batch the many pinnae, veins and contour strokes of one moving part."""
    def __init__(self):
        self.points, self.faces, self.paint = [], [], []

    def polygon(self, points, color):
        n = len(self.points)
        self.points.extend(points)
        self.faces.append(tuple(range(n, n + len(points))))
        self.paint.append(color)

    def tube(self, path, size, color, end=None, sides=4):
        previous = None
        axis = Y
        for j, p in enumerate(path):
            tangent = (path[min(j+1, len(path)-1)] - path[max(0, j-1)]).normalized()
            if abs(tangent.dot(axis)) > .999:
                axis = X
            a = tangent.cross(axis).normalized()
            axis = a.cross(tangent)
            r = size if end is None else size + (end-size)*j/(len(path)-1)
            ring = len(self.points)
            self.points.extend(p + (a*cos(tau*i/sides) + axis*sin(tau*i/sides))*r
                               for i in range(sides))
            if previous is not None:
                for i in range(sides):
                    k = (i+1) % sides
                    self.faces.append((previous+i, previous+k, ring+k, ring+i))
                    self.paint.append(color)
            previous = ring

    def finish(self, name, root=None, amplitude=0):
        colors = list(dict.fromkeys(self.paint))
        obj = mesh(name, self.points, self.faces, colors[0])
        for color in colors[1:]:
            obj.data.materials.append(color)
        indices = {m: i for i, m in enumerate(colors)}
        obj.data.polygons.foreach_set("material_index", [indices[c] for c in self.paint])
        if amplitude:
            pivot = group(name + " • petiole", root, [obj])
            phase = R.random()*tau
            loop(pivot, "rotation_euler", 1, amplitude, phase)
            loop(pivot, "rotation_euler", 2, amplitude*.65, phase+.85)
        return obj


def curve(a, b, c, t):
    return a*(1-t)**2 + b*2*t*(1-t) + c*t*t


def trunk(start, bend, end, width, label):
    """Curved taper, sunlit flank, old frond scars."""
    s = Spray()
    points = [P(*p) for p in (start, bend, end)]
    n = 23
    path = [curve(*points, j/n) for j in range(n+1)]
    w = width*start[2]/2000
    s.tube(path, w, bark, .42*w, 12)
    flanks = [[], []]
    for j, p in enumerate(path):
        t = j/n
        radius = w*(1-.58*t)
        along = (path[min(j+1, n)]-path[max(j-1, 0)]).normalized()
        view = p.normalized()
        side = along.cross(view).normalized()
        near = along.cross(side)
        for k, sign in enumerate((-1, 1)):
            flanks[k].append(p + side*radius*sign)
        if 0 < j < n:
            arc = [p + radius*(side*cos(i*pi/8) + near*sin(i*pi/8)) +
                   along*((.24*i/8 + .17*sin(i*pi/8))*radius) for i in range(9)]
            s.tube(arc, .057*w, shadow, .025*w)
            s.tube([arc[3], arc[3]+along*radius*.46-side*radius*.15], .05*w, ink, .01*w)
    for flank in flanks:
        s.tube(flank, .092*w, ink, .061*w)
    # A loose collar of fruit closes the stem and seats the frond bases.
    for i, (x,y,r) in enumerate([(-.56,.41,.51), (.56,.69,.54), (.02,.16,.66), (-.11,.92,.44)]):
        u,v,d = end
        c = P(u+x*width,v+y*width,d-(.62+i*.16)*w)
        rim = [c + r*w*(X*cos(j*tau/14)+Z*sin(j*tau/14)) for j in range(15)]
        for first, second in zip(rim,rim[1:]):
            s.polygon([first,second,c-Y*r*w],under[(i+1)%3])
        s.tube(rim, .05*w, ink)
    s.finish(label + " • ringed stem")


def feather(s, root, elbow, end, unit, length, strong, colors, outline, density):
    """Pinnate palm leaf with an arching rachis and alternating curled blades."""
    def spine(t):
        return curve(root, elbow, end, t)

    path = [spine(i/17) for i in range(18)]
    s.tube(path, unit*2.5, outline, unit*.35)
    s.tube([p-Y*unit*1.7 for p in path], unit*1.35, colors[0], .13*unit)
    # Two opposing ranks of leaflets tipped down by gravity.
    arch = (end-root).normalized()
    left = Vector((-arch.z, 0, arch.x)).normalized()
    if left.z > 0:
        left = -left
    for side in (-1, 1):
        for i in range(density):
            t = (i+R.uniform(.12, .88))/density*.96 + .035
            p = spine(t)
            axis = (spine(t+.015)-p).normalized()
            width = (spine(min(1, t+1/density))-p).length*.52
            scale = (.2 + .8*sin(pi*t)**.52) * R.uniform(.78, 1.08)
            reach = length*scale*unit
            outward = (left*side*.47 - Z*.75 + Y*side*.46).normalized()
            tip = p + (outward + axis*(.27+t*.52))*reach
            fold = (p+tip)*.5 + Y*(side*.18*reach) + Z*.12*reach
            if strong:
                p1, p2 = fold-axis*width, fold+axis*width
                apex = fold-Y*(width*.45)
                s.polygon([p, p1, tip, apex], colors[0])
                s.polygon([p, apex, tip, p2], colors[1])
                s.tube([p,p1,tip,p2], unit*1.32, outline, unit*.77)
            else:
                s.polygon([p, fold-axis*width, tip, fold+axis*width], R.choice(colors))
                s.tube([p, fold-axis*width, tip], unit*.9, outline, unit*.4)


def crown(anchor, fronds, label, scale=1, distant=False):
    u,v,d = anchor
    root = P(*anchor)
    unit = d/2000*scale
    for i, (x1,y1,x2,y2,length) in enumerate(fronds):
        s = Spray()
        elbow = P(u+x1*scale, v+y1*scale, d + unit*R.uniform(-44, 44))
        end = P(u+x2*scale, v+y2*scale, d + unit*R.uniform(-106, 106))
        feather(s, root, elbow, end, unit, length, not distant,
                R.choice(palettes) if not distant else haze, ink if not distant else mist,
                19 if not distant else 8)
        s.finish(f"{label} • plume {i+1:02}", root, R.uniform(.008,.021) if not distant else 0)


def banana_leaf(s, root, elbow, end, w, unit, colors, orientation):
    """Long cupped musa blade with naturally split margins and a folded midrib."""
    def spine(t):
        return curve(root, elbow, end, t)

    s.tube([spine(i/16) for i in range(17)], unit*2.4, ink, unit*.48)
    s.tube([spine(i/16)-Y*unit*1.9 for i in range(17)], unit*1.25, vein, unit*.25)
    for sign in (-1, 1):
        edge = []
        for j in range(43):
            t = j/42
            p = spine(t)
            tangent = (end-elbow)*t + (elbow-root)*(1-t)
            tangent.normalize()
            normal = tangent.cross(Y).normalized()*sign
            # Irregular inward cuts alternate with broad sections of intact margin.
            cut = R.uniform(.11,.58) if 3 < j < 41 and j%5 == 0 and R.random() > .17 else 1
            width = unit*w*max(0, sin(pi*t))**.65*cut
            roll = orientation+sin(t*pi*.9)*.22
            q = p + width*(normal*cos(roll) + Y*(sign*sin(roll)-.19) + tangent*(.42-t*.25))
            q += Z*width*.06*sin(t*14)
            if j:
                s.polygon([prev_p,p,q,edge[-1]] if sign==1 else [p,prev_p,edge[-1],q],
                          colors[0 if sign==1 else 1])
            if j in [9,19,29,39]:
                s.tube([p, q.lerp(p,.18)], unit*.49, shadow, .11*unit)
            edge.append(q)
            prev_p = p
        s.tube(edge, 1.56*unit, ink, unit*1.17)


def musa(u,v,d,scale,label,blades):
    root = P(u,v,d)
    # Tubular pseudostem below the blade rosette extends to the floor.
    s = Spray()
    s.tube([root,Vector((root.x,root.y,-1.60))],d*.004*scale,shadow,d*.007*scale,8)
    s.finish(label + " • stem")
    for i, (mx,my,x,y,w) in enumerate(blades):
        s = Spray()
        mid = P(u+mx*scale, v+my*scale, d+R.uniform(-.05,.04)*d)
        end = P(u+x*scale, v+y*scale, d+R.uniform(-.095,.095)*d)
        banana_leaf(s, root, mid, end, w, d*scale/2000, R.choice(palettes), R.uniform(-.8,.8))
        s.finish(f"{label} • leaf {i+1:02}", root, R.uniform(.006,.017))


def hedge(u, v, d, width, height, label, far=False):
    """Scalloped, layered clusters hiding the lower wall and tree roots."""
    s = Spray()
    for row in range(3):
        for i in range(9):
            x = u + width*(i/8-.5)
            z = v - height*(.65-row*.28)*R.uniform(.76, 1.1)
            depth = d*(1-.035*row)+R.uniform(-.005,.005)*d
            radius = width*R.uniform(.078,.13)
            tip = P(x,z+height*.16,depth-radius*depth/2400)
            last = []
            for j in range(49):
                a = tau*j/48
                k = 1+R.uniform(-.1,.07)
                point = P(x+radius*k*cos(a),z+height*.5*k*sin(a),depth)
                if last:
                    s.polygon([last[-1],point,tip], haze[row%2] if far else under[row])
                last.append(point)
            s.tube(last, d/2000*(.8 if far else 1.1), mist if far else shadow)
    s.finish(label)


def build():
    global ink, shadow, vein, bark, palettes, under, haze, mist
    R.seed(47257)
    ink = mat("Frond • ultramarine", "#29278d")
    shadow = mat("Frond • periwinkle ink", "#5253ab")
    bark = mat("Palm • apricot bark", "#ffd7b8")
    vein = mat("Frond • pearl", "#bee8fa")
    def paints(names):
        return [mat("Garden • "+x, "#"+x) for x in names.split()]
    palettes = [paints(pair) for pair in ("acbfff 849ce6", "b3dcff 96b3fd", "c1caff 96a4ee",
                                          "97d9ff a2b1f4", "c8c4ff 919be3")]
    under = paints("b9dcf9 a9c7f4 9db7f8")
    haze = paints("e6efff d6e7fb")
    mist = mat("Distance • washed ink", "#a5bde6")
    west = [(-120,-87,-210,50,49),(-60,-141,-168,-78,56),(-25,-80,140,-130,40),
            (145,-91,202,-14,52),(85,-20,195,59,46),(68,40,166,122,52),
            (-126,54,-165,150,45),(75,64,115,182,41),(26,20,58,226,53)]
    east = [(-87,-165,-255,-25,75),(-100,-43,-195,-53,46),(-8,-124,-125,-210,55),
            (18,-134,137,-162,54),(36,-146,108,-56,49),(41,-50,248,4,72),
            (146,-11,241,118,73),(119,89,127,225,71),(-173,15,-221,197,63),
            (-101,24,-115,247,65),(0,74,-9,190,71)]
    # Backlit palm silhouettes on the distant path.
    for u,v,d,scale in [(1155,568,46,.175),(1224,635,58,.13),(1608,627,51,.14),(1688,500,43,.18),(1768,439,50,.22)]:
        s=Spray()
        path=[curve(P(u,v,d),P(u+18,718,d),P(u+42,735+3200/d,d),j/14) for j in range(15)]
        s.tube(path,2*d/2000,mist,5*d/2000,8)
        s.finish("Promenade • distant stem")
        crown((u,v,d),east[::2],"Promenade",scale,True)
    hedge(1220,800,37,519,86,"Distant meadow • west",True)
    hedge(1706,797,36,462,112,"Distant meadow • east",True)
    hedge(459,809,18,510,82,"Fern bed • west")
    hedge(2526,809,18,632,77,"Fern bed • east")
    trunk((450,990,12.55),(638,497,12.0),(717,65,11.5),18,"West palm")
    trunk((3030,966,13.8),(2180,552,12.6),(2051,150,11.7),24,"East palm")
    crown((717,65,11.5),west,"West palm")
    crown((2051,150,11.7),east,"East palm")
    banana = [(-27,-181,-178,-97,24),(-4,-123,98,-127,31),
              (-82,-105,-235,-8,30),(59,-126,187,-67,28),
              (-148,-29,-188,51,27),(142,-91,214,9,31),
              (-81,-9,-113,93,42),(41,-103,107,47,30)]
    musa(506,833,10.1,.8,"West banana",banana)
    musa(2359,777,10.2,.66,"East banana",banana)
    musa(2673,746,8.9,1.18,"Overhang",banana+[(35,-148,99,-188,19)])
    hedge(245,1020,7.4,850,132,"West bluebells")
    hedge(2590,1021,7.5,614,129,"East bluebells")
    crown((16,882,7.0),[(186,-196,297,-132,55),(86,-120,278,-69,55),
                        (33,-204,171,-257,50),(-68,-188,-70,-206,54)],"Fan fern")
    crown((351,989,6.8),[(-46,-170,56,-220,39),(-61,-197,-153,-160,42),
                         (20,-139,183,-116,44)],"West fern",.91)
    crown((2400,966,6.9),west[::2],"East fern",.74)
    musa(285,1037,5.52,1.34,"West foreground",[
        (-52,-107,-200,-96,34),(-91,-19,-208,147,38),(44,-126,155,-165,43),
        (31,-152,274,-98,36),(97,-65,202,70,38),(145,-49,256,132,30),
        (-5,27,98,168,46)])
    musa(2444,1042,6.1,.95,"East foreground",banana)
    musa(2805,1097,5.73,1.2,"East closeup",banana)
    crown((2362,1230,4.7),[(-101,-143,-215,-37,53),(-85,-107,-142,-91,47),
                           (87,-186,198,-112,61),(-6,-132,64,-209,47)],"Maidenhair",1.15)
    hedge(2766,1275,4.2,708,108,"Right border")
    hedge(117,1252,4.1,466,93,"Left border")
    # Underplanting follows the curve of the tables. Close to the lens, the
    # outer leaves fan out of frame, breaking up the silhouettes of shrubs.
    hedge(2594,877,8.2,569,111,"East garden • rosemary")
    hedge(2756,966,7.9,409,150,"East garden • myrtle")
    hedge(2680,1121,6.6,714,145,"East garden • laurel")
    hedge(2552,1199,5.35,584,139,"East garden • ground cover")
    hedge(2506,1242,4.15,804,110,"East garden • near edge")
    hedge(204,1110,5.3,502,124,"West garden • ground cover")
    hedge(230,1212,4.5,505,120,"West garden • near edge")
    hedge(36,936,6.5,180,133,"West garden • lily bed")
    musa(-15,860,6.15,1.05,"Corner • traveller's palm",[
        (-26,-157,51,-197,32),(84,-167,242,-174,36),
        (30,-107,-36,-181,29)])
    musa(279,1034,4.9,1.06,"Corner • giant plantain",[
        (58,-188,223,-229,37),(76,-145,338,-130,41),
        (221,-54,313,44,29),(102,-36,223,136,45),
        (-99,-89,-258,-110,37),(-174,-38,-234,165,60)])
    musa(2364,1178,4.55,1.04,"Corner • aralia",[
        (-132,-110,-433,-6,46),(-49,-198,-289,-136,34),
        (96,-195,244,-125,44),(188,-155,272,-27,56)])
    musa(2788,1170,4.95,1.15,"Corner • agave",[
        (-97,-137,-231,-45,40),(23,-119,-87,-192,45),
        (63,-139,96,-169,39)])
