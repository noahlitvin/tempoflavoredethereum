"""Cutaway loggias and grand arch for the miniature courtyard.

The arch stones have real extrados, intrados and reveal surfaces. Everything is
laid out in metres on the court instead of projected from the front elevation.
"""
from math import pi, cos, sin, tau
from studio import box, rod, mesh, ball
from miniature import mat


def build():
    plaster = mat("Loggia • lime plaster", "#fff3df", .64)
    marble = mat("Loggia • warm alabaster", "#fffaf2", .32)
    blue = mat("Loggia • cornflower ceramic", "#abcdf7", .27)
    sky = mat("Loggia • glacier glaze", "#b8e6ff", .19)
    lapis = mat("Loggia • lapis stripe", "#53669d", .26)
    pale = mat("Loggia • periwinkle", "#ced6f4", .42)
    peach = mat("Loggia • apricot", "#ffc7aa", .48)
    gold = mat("Loggia • satin brass", "#e6ad67", .30, .63)
    glass = mat("Loggia • sea glass", "#89dbdc", .22)

    def drum(x, y, z, z1, r, m, r1=None):
        rod("Turned stone", (x,y,z), (x,y,z1), r, m, r1, n=40)

    def column(x, y, bottom, top, r):
        # Shallow concave channels between rounded arrises. The slight swell
        # in the lower third gives the shaft its classical entasis.
        b = bottom
        t = top
        box("Column plinth", (x,y,b+.073), (r*2.94,r*2.94,.146), marble, .022)
        drum(x,y,b+.146,b+.192,r*1.32,pale)
        drum(x,y,b+.192,b+.245,r*1.32,marble,r*1.11)
        drum(x,y,b+.245,b+.282,r*1.09,gold)
        levels = [(b+.282,1.03), (b+.335,1), (b+.67,.996),
                  (t-.36,.90), (t-.30,.94)]
        verts, faces = [], []
        n = 16*6
        for j,(z,scale) in enumerate(levels):
            for i in range(n):
                angle = tau*i/n
                radius = r*scale*(1-.097*abs(sin(i*pi/6))**.78)
                verts.append((x+cos(angle)*radius,y+sin(angle)*radius,z))
                if j:
                    a, c = n*j+i, n*j+(i+1)%n
                    faces.append((a-n,c-n,c,a))
        faces += [tuple(reversed(range(n))), tuple(range(n*(len(levels)-1),n*len(levels)))]
        mesh("Sixteen flutes", verts, faces, marble)
        drum(x,y,t-.30,t-.265,r*1.0,gold)
        drum(x,y,t-.265,t-.21,r*1.03,marble)
        drum(x,y,t-.21,t-.123,r*1.03,plaster,r*1.34)
        drum(x,y,t-.123,t-.085,r*1.37,pale)
        box("Abacus", (x,y,t-.043), (r*2.96,r*2.96,.088), marble, .018)

    def arch(x, y, z, inner, outer, depth, material, start=0, end=pi, steps=80):
        # Cross-section around the y axis, following radial and tangential
        # directions explicitly to avoid twisted n-gons on the soffit.
        verts, faces = [], []
        for i in range(steps+1):
            a = start+(end-start)*i/steps
            for radius,side in ((inner,-1),(outer,-1),(outer,1),(inner,1)):
                verts.append((x+radius*cos(a),y+side*depth*.5,z+radius*sin(a)))
            if i:
                for j in range(4):
                    q = 4*i+j
                    w = 4*i+(j+1)%4
                    faces.append((q-4,w-4,w,q))
        faces += [(3,2,1,0), tuple(range(4*steps,4*steps+4))]
        obj = mesh("Vaulted rib",verts,faces,material)
        for poly in obj.data.polygons:
            if poly.index < steps*4 and poly.index%4 in (1,3):
                poly.use_smooth = True
        return obj

    # Central triumphal arch. Rings overlap by a hair to prevent light leaks.
    yc, spring = 4.515, 2.24
    arch(0,yc,spring,3.55,4.09,1.16,plaster)
    arch(0,yc,spring,3.51,3.555,1.135,blue)
    for dy in (-.57,.57):
        arch(0,yc+dy,spring,3.485,3.63,.155,marble)
        arch(0,yc+dy,spring,3.625,3.66,.124,gold)
        arch(0,yc+dy,spring,3.951,4.066,.177,marble)
        arch(0,yc+dy,spring,4.05,4.093,.129,peach)
    for dy in (-.40,.40):
        arch(0,yc+dy,spring,3.48,3.52,.04,lapis)
    # Radial voussoirs with a coloured central keystone.
    for i in range(31):
        a, b = pi*i/31, pi*(i+1)/31
        m = peach if i==15 else (marble if i%2 else plaster)
        arch(0,3.92,spring,3.665,3.95,.068,m,a+.002,b-.002,5)
    arch(0,3.84,spring,3.53,4.143,.20,marble,pi*.484,pi*.516,8)
    box("Keystone inlay", (0,3.729,6.102), (.201,.032,.201), gold,.012).rotation_euler.y = pi/4
    box("Keystone glaze", (0,3.71,6.102), (.139,.027,.139), glass,.011).rotation_euler.y = pi/4
    for i in range(3):
        y0=3.60+i*.33
        box("Threshold", (0,(5.19+y0)/2,.054+i*.108), (7.28,5.19-y0,.108), marble,.022)
        box("Stair nosing", (0,y0,.069+i*.108), (7.22,.016,.017), gold,.006)
    for side in (-1,1):
        x = side*3.83
        box("Gate pier", (x,yc,spring/2), (.58,1.16,spring), plaster,.025)
        box("Impost", (x,yc,spring-.072), (.79,1.37,.15), marble,.023)
        column(x,3.75,0,spring,.212)
        box("Crown tablet", (x,3.75,spring+.078), (.68,.68,.156), marble, .03)
        box("Crown tablet inlay", (x,3.75,spring+.125), (.69,.69,.022), gold,.007)

    def gallery(x0, x1, y0, y1, nx, ny):
        x,y = (x0+x1)/2,(y0+y1)/2
        w,d = abs(x1-x0), y1-y0
        for name,z,h,tint,extra in (
            ("Ceiling",2.258,.079,blue,-.02),
            ("Drip edge",2.322,.067,marble,.015),
            ("Peach frieze",2.42,.14,peach,-.04),
            ("Pinstripe",2.49,.027,lapis,.006),
            ("Cornice",2.535,.072,marble,.048),
        ):
            box(name, (x,y,z), (w+extra,d+extra,h), tint, .012)
        dx,dy = (x1-x0)/nx, d/ny
        for i in range(nx):
            for j in range(ny):
                cx,cy = x0+dx*(i+.5),y0+dy*(j+.5)
                tint = blue if i in (0,nx-1) else (sky if (i+j)%4 else pale)
                box("Glazed gallery tile", (cx,cy,2.59), (abs(dx)-.013,dy-.013,.04), tint,.008)

    def rail(x0,y0,x1,y1,n):
        dx,dy = (x1-x0)/n,(y1-y0)/n
        def ledge(z,w,h,m):
            box("Balustrade",((x1+x0)/2,(y0+y1)/2,z),(abs(dx*n)+w,abs(dy*n)+w,h),m,min(h/3,.02))
        ledge(2.68,.16,.14,marble)
        ledge(2.776,.117,.058,pale)
        ledge(3.181,.12,.054,pale)
        ledge(3.25,.168,.088,marble)
        ledge(3.303,.127,.022,gold)
        for i in range(n+1):
            x,y=x0+i*dx,y0+i*dy
            if i in (0,n) or i%8==0:
                box("Finial block",(x,y,2.974),(.206,.206,.73),marble,.022)
                box("Finial cap",(x,y,3.348),(.216,.216,.047), gold,.012)
                ball("Celadon finial",(x,y,3.437),(.093,.093,.093),glass)
            else:
                drum(x,y,2.79,3.16,.037,marble,.029)

    for s in (-1,1):
        gallery(6.58*s,8.77*s,-2.2,5.17,4,14)
        gallery(4.13*s,6.58*s,3.30,5.17,5,4)
        rail(6.68*s,-2.10,6.68*s,3.29,21)
        rail(6.89*s,-2.10,8.65*s,-2.10,7)
        rail(8.65*s,-1.85,8.65*s,4.01,24)
        rail(4.27*s,3.402,6.48*s,3.402,8)
        for x in (6.89,8.46):
            for y in (-1.89,.90,4.12):
                column(x*s,y,0,2.22,.166)
        # Upper arches connect the open balconies to the central reveal.
        for x in (4.16,6.34,8.52):
            column(x*s,4.60,2.61,4.14,.167)
            box("Spandrel seat",(x*s,4.60,4.145),(.46,.64,.10),marble,.02)
        for x in (5.25,7.43):
            arch(x*s,4.60,4.18,.955,1.22,.55,plaster,steps=36)
            arch(x*s,4.60,4.18,.929,.957,.51,pale,steps=36)
            arch(x*s,4.315,4.18,.937,1.018,.084,marble,steps=36)
            arch(x*s,4.315,4.18,1.03,1.054,.052,gold,steps=36)
            arch(x*s,4.60,4.18,1.194,1.237,.605,peach,steps=36)
        # Small celestial lamps on the exposed corner landings.
        for y in (-1.22,1.74):
            x=8.38*s
            drum(x,y,2.61,2.745,.141,marble,.101)
            drum(x,y,2.745,3.783,.034,gold)
            drum(x,y,3.76,3.82,.105,lapis,.135)
            ball("Opaline lantern",(x,y,3.945),(.16,.16,.16),marble)
            drum(x,y,4.08,4.135,.070,gold,.024)
