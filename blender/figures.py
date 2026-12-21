"""The atrium community, games, two cats and dog.

Coordinates here are camera marks (pixels on the 2850 × 1200 composition).
Each spline station adds a radius and optional depth toward the lens. Garments,
limbs and hair are lofts with a round or compressed section, finished in ink.
"""
from math import cos, sin, tau, hypot
from studio import P, mat, mesh, ball, line, group, loop


class Drawing:
    def __init__(self, depth, stroke, weight=1.5, origin=(0, 0), scale=1):
        self.d = depth
        self.ink = stroke
        self.w = weight
        self.x, self.y = origin
        self.s = scale
        self.unit = scale * depth / 2000
        self.objects = []

    def p(self, x, y, fore=0):
        return P(self.x + x*self.s, self.y + y*self.s, self.d - fore*self.unit)

    def trace(self, coords, col=None, width=1, close=False):
        pts = [self.p(*p) for p in coords]
        obj = line('Pen stroke', pts, self.w*self.unit*width, col or self.ink, close)
        self.objects.append(obj)
        return obj

    def form(self, label, col, stations, thickness=.75, edge=True):
        # Loft through a series of circular sections. End caps close the volume.
        # Round the corners of each limb and garment while preserving cuffs.
        if len(stations) >= 3:
            points = [tuple(p)+(0,)*(4-len(p)) for p in stations]
            stations = [points[0]] + [
                tuple((1-t)*x+t*y for x,y in zip(a,b))
                for a,b in zip(points, points[1:]) for t in (.19, .81)
            ] + [points[-1]]
        n = 16
        verts, faces, left, right = [], [], [], []
        for i, station in enumerate(stations):
            x,y,r = station[:3]
            f = station[3] if len(station)>3 else 0
            a = stations[max(0,i-1)]
            b = stations[min(len(stations)-1,i+1)]
            dx, dy = b[1]-a[1], a[0]-b[0]
            k = r/max(.01,hypot(dx,dy))
            left.append((x+dx*k,y+dy*k,f))
            right.append((x-dx*k,y-dy*k,f))
            for j in range(n):
                c = cos(tau*j/n)
                verts.append(self.p(x+dx*k*c, y+dy*k*c, f+r*thickness*sin(tau*j/n)))
                if i:
                    v, u = i*n+j, i*n+(j+1)%n
                    faces.append((v-n,u-n,u,v))
        faces += [tuple(reversed(range(n))), tuple(range(len(verts)-n,len(verts)))]
        obj = mesh(label,verts,faces,col)
        for poly in obj.data.polygons:
            poly.use_smooth = True
        self.objects.append(obj)
        if edge:
            self.trace(left+right[::-1],close=True)
        return obj

    def oval(self, label, col, x, y, rx, ry, fore=0, thickness=1, edge=True):
        obj = ball(label,self.p(x,y,fore),tuple(v*self.unit for v in (rx,rx*thickness,ry)),col)
        self.objects.append(obj)
        if edge:
            self.trace([(x+rx*cos(i*tau/32),y+ry*sin(i*tau/32),fore)
                        for i in range(32)],close=True)
        return obj

    def board(self, label, col, a,b,c,d):
        corners = [a,b,c,d]
        front = [self.p(*p) for p in corners]
        back = [self.p(x,y,f-3) for x,y,f in corners]
        faces = [(0,1,2,3),(7,6,5,4)] + [(i,i+4,(i+1)%4+4,(i+1)%4) for i in range(4)]
        self.objects.append(mesh(label,front+back,faces,col))
        self.trace(corners,close=True)

    def head(self, x,y,r,skin,hair,turn=0,f=0):
        self.oval('Hair • volume',hair,x,y-3,r*1.14,r*1.2,f-6)
        shift = turn*r*.4
        xx = x+shift
        self.form('Face',skin,[(xx,y-r, .18*r,f+9),(xx,y-.73*r,.75*r,f+9),
                  (xx,y-.1*r,.92*r,f+9),(xx,y+.48*r,.78*r,f+9),
                  (xx,y+.89*r,.47*r,f+9),(xx,y+r,.17*r,f+9)],1)
        # Forelock with a folded-over edge
        self.form('Fringe',hair,[(x-r*.88,y-r*.17,.07*r,f+14),
                  (x-r*.55,y-r*.74,.30*r,f+r*.78),
                  (x+r*.05,y-r*.82,.35*r,f+r*.85),
                  (x+r*.58,y-r*.97,.15*r,f+r*.77),
                  (x+r*.82,y-r*.3,.08*r,f+14)],.5)
        if turn:
            self.oval('Ear',skin,xx-turn*r*.82,y+r*.15,r*.18,r*.26,f+r*.78)
        for sign in (-1,1):
            if turn and sign==turn:
                continue
            u=xx+(sign*.36+turn*.5)*r
            a=f+r+12
            self.trace([(u-.14*r,y-.27*r,a),(u,y-.32*r,a),(u+.12*r,y-.29*r,a)],width=.7)
            self.oval('Eye',self.ink,u,y-.04*r,r*.079,r*.055,a,edge=False)
        a=f+r+13
        nose=xx+turn*r*.53
        self.trace([(nose,y+.08*r,a),(nose+.06*r,y+.29*r,a),(nose-.04*r,y+.3*r,a)],width=.6)
        self.trace([(nose-.15*r,y+.54*r,a),(nose,y+.55*r,a),(nose+.14*r,y+.50*r,a)],width=.72)


def cafe_table(x,v,d,r,cloth,ink):
    # Tablecloth, turned rim, and slightly gathered hem.
    a=Drawing(d,ink)
    top = a.p(x,v)
    radius = r*a.unit
    n=96
    verts,faces=[],[]
    for layer,(z,scale) in enumerate([(top.z,1),(top.z-.035,1.015),(-1.46,1.055),(-1.54,1.06)]):
        for j in range(n):
            t=j*tau/n
            dr=radius*(scale+layer*.007*cos(t*24))
            h=z+(.024*sin(t*24) if layer==3 else 0)
            verts.append((top.x+dr*cos(t),top.y+dr*sin(t),h))
            if layer:
                k=layer*n+j
                nxt=layer*n+(j+1)%n
                faces.append((k-n,k,nxt,nxt-n))
    faces.append(tuple(range(n)))
    mesh('Draped circular table',verts,faces,cloth)
    for i in (0,3):
        line('Table • piping',verts[i*n:(i+1)*n],a.unit*1.45,ink,True)
    for j in range(0,n,4):
        line('Table • pleat',[verts[2*n+j],verts[3*n+j]],a.unit*.88,ink)


def close_players(c):
    ink,white=c['ink'],c['chalk']
    cafe_table(758,1036,5.2,346,white,ink)
    a=Drawing(6.37,ink,1.7)
    # Blue sweater, with a white turtleneck and sleeves resting on the table.
    a.form('Knit vest',c['cornflower'],[(777,845,36),(780,856,61),(778,875,92),(778,925,75),(778,994,66)],.52)
    a.form('Roll collar',white,[(778,843,18,14),(779,855,18,31),(779,886,2,56)],.31)
    a.head(775,808,41,c['peach'],c['denim'],f=24)
    a.trace([(757,854,51),(779,888,65),(801,854,51)],width=.89)
    a.trace([(757,861,51),(779,895,65),(801,861,51)],width=.74)
    a.form('Sleeve • left',c['mist'],[(700,892,20,8),(708,926,23,15),(729,970,25,55),
            (751,978,20,88),(817,979,17,115)])
    a.form('Sleeve • right',c['mist'],[(856,887,17,8),(876,934,20,31),(880,986,17,83)])
    a.board('Cards • held',c['denim'],(850,906,125),(873,902,125),(872,953,125),(849,952,125))
    a.form('Hand • left',c['peach'],[(818,983,11,117),(829,973,12,128),
            (835,949,13,140),(846,943,10,142),(868,945,4,142)])
    for i in range(3):
        a.trace([(839,948+i*5,157),(850,946+i*5,157),(863-i*2,950+i*4,157)],width=.67)

    a.trace([(803,962,140),(801,979,143),(805,994,143)],width=.91)
    a=Drawing(4.46,ink,1.65)
    a.form('Chair • shell',white,[(1212,993,18,-115),(1190,1071,15,-110),
           (1165,1160,25,-100),(1124,1171,21,-70),(1000,1170,18,-50)])
    a.form('Violet trousers',c['violet'],[(906,1236,41),(949,1137,41),(989,1107,42),
           (1087,1112,47),(1139,1118,32)])
    a.form('Blouse • violet',c['violet'],[(1120,855,27),(1129,872,48),(1128,902,81),
            (1120,971,60),(1110,1049,44),(1104,1103,62)],.59)
    a.form('Neck',c['chalk'],[(1117,832,19),(1119,866,19)])
    a.head(1128,813,42,c['chalk'],c['lilac'],-1)
    a.form('Bob • back',c['lilac'],[(1128,758,9,33),(1138,764,21,36),
            (1143,784,28,43),(1147,824,27,46),(1145,852,28,48)],.64)
    a.oval('Earring',c['aqua'],1104,861,4,8,61)
    a.form('Bent arm',c['chalk'],[(1067,954,22,37),(1041,975,18,62),(1007,1010,16,79),
            (1012,1017,15,87),(1044,1005,14,88),(1073,982,10,82)])
    a.form('Far arm • playing cards',c['chalk'],[(1125,914,21,-54),(1097,978,19,-50),
            (1041,981,15,-43),(1008,958,13,22),(990,930,10,79)])
    a.form('Blouse • sleeve',c['lavender'],[(1085,915,16,61),(1081,939,31,70),(1054,977,28,81)],.65)
    a.form('Hand • cards',c['chalk'],[(991,936,8,82),(982,921,10,90),(987,899,6,91)])
    for i,key in enumerate(['denim','lilac','aqua']):
        x=964+12*i
        a.board('Cards • fan',c[key],(x,864-i*2,96+i*4),(x+24,859+i*6,96+i*4),
                (998+i,911,96+i*4),(979+i*4,914,96+i*4))
    for i in range(3):
        a.trace([(979,916+i*5,119),(975,909+i*5,119),(982,905+i*5,119),
                 (991,909+i*5,119)],width=1.1)

    # Tabletop keepsakes and the game in progress.
    a=Drawing(5.2,ink,1.1)
    for i,x in enumerate([612,637,807,834,846]):
        y=1007+i%3*6
        a.board('Cards • on table',c[['violet','white','aqua','white','denim'][i]],
                (x,y,30),(x+36,y-5,30),(x+61,y+7,30),(x+24,y+12,30))
    for x,y in [(691,999),(871,1001),(903,1013),(920,1030),(899,1035),(663,1030),(845,1000),(940,1023)]:
        a.oval('Game token',c['butter'],x,y,8,3,35)
    # The apricot dog peering up over the cropped foreground.
    a=Drawing(3.85,ink,1.9)
    a.oval('Dog • right ear',c['salmon'],706,1041,19,20,-10)
    a.oval('Dog • left ear',c['salmon'],657,1046,17,17,-7)
    a.form('Dog • coat',c['salmon'],[(678,1041,9),(676,1061,42),(681,1094,39),
          (664,1164,52),(660,1226,66)])
    for s in [-1,1]:
        a.form('Dog • floppy ear',c['salmon'],[(674+s*24,1058,8,13),
              (674+s*41,1080,12,26),(674+s*50,1098,4,36)])


def small_person(a,x,y,h,suit,hair,skin,turn=1,pose=0,detail=False):
    b=Drawing(a.d,a.ink,a.w,(x,y),h/200)
    # Local skeleton in 200-unit body height. Tiny changes of stride break symmetry.
    for s in (-1,1):
        foot=12*s+pose*s*8
        b.form('Trousers',suit,[(10*s,99,12,-3),(11*s,140,10,-6),(foot,184,7,-4)])
        b.form('Shoes',hair,[(foot,184,6,-4),(foot+turn*3,194,6,0),(foot+turn*10,195,3,1)])
    b.form('Shirt',suit,[(0,36,10),(0,45,21),(0,58,25),(0,92,20),(0,109,24)],.56)
    for s in (-1,1):
        f=6 if s==-turn else -7
        wrist=86 if s==turn and pose else 112
        b.form('Arm',suit,[(s*20,51,7,f),(s*(25+pose*5),78,7,f),(s*25,wrist,5,f+4)])
        b.oval('Hand',skin,s*25,wrist+5,5,7,f+5)
    b.oval('Head',skin,0,23,15,18,2)
    b.form('Hair',hair,[(-turn*11,29,4,8),(-turn*10,14,8,9),(0,9,10,13),(turn*13,12,4,12)])
    if detail:
        b.trace([(turn*3,21,21),(turn*10,20,21)],width=.83)
        b.trace([(turn*5,30,21),(turn*10,31,21)],width=.64)
        b.trace([(-14,47,20),(0,61,21),(14,47,20)],width=.87)
    return b


def workshop(c):
    ink=c['ink']
    cafe_table(1100,929,10.6,156,c['chalk'],ink)
    cafe_table(1991,909,10.1,168,c['white'],ink)
    # Laptop, standing discussion in the left aisle.
    a = Drawing(13.0,ink,1.46)
    small_person(a,907,651,326,c['lavender'],c['denim'],c['white'],1,1,True)
    small_person(a,991,663,314,c['salmon'],c['salmon'],c['peach'],-1,0,True)
    a.form('Long hair',c['coral'],[(1002,666,8),(1006,675,16),(1009,719,16),
            (1014,759,24),(1026,788,4)])
    a.board('Notebook • display',c['cornflower'],(932,790,76),(943,757,76),
            (985,757,76),(975,790,76))
    a.board('Notebook • keyboard',c['white'],(902,793,77),(977,789,77),
            (971,799,78),(911,801,78))
    a.form('Supporting arm',c['lavender'],[(877,754,11,60),(862,783,14,66),(912,798,10,68)])
    a.oval('Hand',c['peach'],910,796,10,6,76)
    a.form('Gesture',c['peach'],[(969,811,11,80),(963,773,8,90),(976,741,6,94)])
    a.trace([(970,742,97),(966,733,97),(957,722,97)],width=2)
    # Standing platform host and companion, near right.
    a=Drawing(12.0,ink,1.45)
    small_person(a,1861,650,350,c['aqua'],c['coral'],c['white'],-1,0,True)
    a.form('Peplum • blouse',c['chalk'],[(1861,713,16,33),(1862,735,33,42),(1862,781,26,40)])
    a.form('Extended arm',c['chalk'],[(1837,736,10,42),(1815,756,13,64),(1781,777,8,82)])
    a.oval('Dancer • wrist',c['peach'],1774,781,9,5,85)
    a.form('Coin demonstration • card',c['mist'],[(1780,778,2,88),(1779,793,2,88)])
    a.trace([(1833,776,72),(1860,782,73),(1890,776,72)],width=1.58)
    a.form('Hair • swept',c['salmon'],[(1872,660,6,30),(1883,678,9,31),(1893,738,9,30),(1900,760,2,30)])
    # Speaker's ochre high-waisted pants, shirt, broad indigo lapels.
    for side in (-1,1):
        x=2140+side*26
        a.form('Host • slacks',c['salmon'],[(x,798,26),(x+side*10,851,33),
               (x+side*18,979,21)])
        a.oval('Host • shoes',ink,x+side*20,991,26,11)
    a.form('Host • shirt',c['denim'],[(2140,656,23),(2140,670,53),(2140,689,68),
           (2140,731,48),(2140,789,42),(2140,801,39)],.71)
    a.form('Host • placket',c['chalk'],[(2141,664,14,14),(2141,679,24,50),
            (2141,727,3,64)],.34)
    a.head(2144,634,29,c['peach'],c['aqua'],0,f=19)
    a.form('Host • sleeve',c['denim'],[(2090,680,16,18),(2061,729,17,41),
           (2058,740,14,61),(2066,690,11,66)])
    a.form('Host • sleeve',c['denim'],[(2191,688,16,26),(2208,742,14,52),
           (2203,751,16,57),(2174,726,12,64)])
    for x,y in [(2066,688),(2174,722)]:
        a.form('Host • palm',c['peach'],[(x,y,9,74),(x+1,y-14,9,75),(x+2,y-22,5,76)])
        for i in range(3):
            a.form('Fingertip',c['peach'],[(x-5+i*5,y-16,2.8,76),(x-3+i*6,y-29+i*3,2,76)],edge=False)
    # A constellation of gently floating shapes.
    for i,(x,y,r,k) in enumerate([(2034,650,5,'aqua'),(2006,698,22,'lavender'),
                     (1971,680,7,'mist'),(2054,761,22,'aqua'),(2015,740,4,'coral'),
                     (2095,683,29,'violet'),(2042,789,6,'butter')]):
        b=Drawing(11.15,ink,1.3)
        b.oval('Kinetic • sphere',c[k],x,y,r*(.49 if i==1 else 1),r)
        b.oval('Glint',c['white'],x-.2*r,y-.38*r,r*.14,r*.2,r,edge=False)
        motion=group('Demonstration • float',b.p(x,y),b.objects)
        loop(motion,'location',2,.022+.009*(i%3),i*1.4)
    # Seated listener. Silhouette seen from behind.
    a=Drawing(8.78,ink,1.46)
    a.form('Listener • legs',c['violet'],[(1963,970,35,0),(2039,991,33,0),(2071,1070,18,2)])
    a.oval('Listener • slippers',c['chalk'],2067,1080,24,11)
    a.form('Listener • tunic',c['salmon'],[(1969,800,16),(1971,819,24),
           (1977,830,48),(1982,850,69),(1980,897,60),(1980,945,53),(1982,985,69)],.75)
    a.oval('Listener • head',c['lilac'],1966,773,29,37,12)
    a.oval('Listener • bun',c['denim'],1953,749,17,15,31)
    a.trace([(1938,772,28),(1949,792,35),(1965,800,45),(1986,789,38)],width=.9)
    a.form('Listener • sleeve',c['salmon'],[(1927,850,17),(1906,892,19),(1912,907,9)])
    a.form('Listener • sleeve',c['salmon'],[(2031,848,17),(2064,897,18),(2086,856,12)])
    a.form('Listener • hand',c['peach'],[(2085,855,9),(2091,837,9),(2100,828,4)])
    a.trace([(2093,836,12),(2100,824,11),(2110,820,11)],width=1.25)
    # Suspended-back tulip chair with a thin steel spindle.
    a.oval('Chair • seat',c['white'],1972,1005,54,10,12)
    a.form('Chair • back',c['white'],[(1968,879,30,75),(1969,900,40,79),
           (1976,942,29,86),(1972,996,14,85)],.25)
    a.form('Chair • spindle',c['chalk'],[(1973,1005,5,24),(1973,1081,4,24)])
    a.oval('Chair • foot',c['white'],1973,1092,57,12,24)


def picnic(c):
    a=Drawing(11.26,c['ink'],1.47,origin=(-22,0))
    a.board('Picnic blanket',c['peach'],(1555,933,-150),(1744,932,-151),
            (1834,1018,185),(1638,1018,185))
    # Two cross-legged players on the central mat.
    a.form('Minter • tucked leg',c['aqua'],[(1544,968,21),(1605,959,20),
            (1609,918,14),(1624,952,11)])
    a.form('Minter • torso',c['aqua'],[(1580,880,14),(1563,894,26),(1542,928,24),
            (1540,961,24),(1559,976,16)])
    a.form('Minter • crossed leg',c['aqua'],[(1549,968,16,33),(1592,985,17,38),
            (1639,966,10,41)])
    a.head(1590,864,20,c['white'],c['violet'],1)
    a.form('Minter • arm',c['aqua'],[(1560,900,11,28),(1574,945,11,34),
            (1616,960,7,46)])
    a.oval('Hand',c['white'],1625,963,12,6,50)
    a.form('Minter • arm',c['aqua'],[(1574,900,10,-12),(1591,935,10,-12),
            (1621,946,6,0)])
    a.oval('Hand',c['white'],1624,948,10,6,9)
    a=Drawing(11.02,c['ink'],1.47,origin=(-53,0))
    a.form('Partner • tunic',c['white'],[(1794,854,15),(1795,877,25),(1790,931,31)])
    a.form('Partner • long hair',c['lavender'],[(1797,820,9),(1795,829,22),(1794,888,30)],.8)
    a.head(1797,841,15,c['white'],c['lilac'],-1,f=24)
    a.form('Partner • crossed leg',c['lavender'],[(1790,935,24),(1774,968,17),(1726,969,11)])
    a.oval('Shoe',c['mist'],1708,969,16,10)
    a.form('Partner • sleeve',c['white'],[(1804,866,9,36),(1812,906,9,42),
            (1781,926,6,51)])
    a.form('Partner • reaching hand',c['peach'],[(1780,925,5,50),(1772,928,4,55),(1760,929,3,56)])
    a.form('Partner • left sleeve',c['mist'],[(1783,865,8,17),(1768,892,6,19),(1758,917,5,19)])
    a.trace([(1783,859,51),(1794,870,52),(1803,858,51)],width=.86)
    a.board('Laptop • keyboard',c['white'],(1733,939,15),(1775,939,15),(1787,950,15),(1743,951,15))
    a.board('Laptop • display',c['denim'],(1717,904,22),(1755,907,22),(1773,939,22),(1733,939,22))
    a=Drawing(11.25,c['ink'],1.35,origin=(-29,0))
    for i,(x,y) in enumerate([(1642,944),(1664,945),(1681,947),(1701,944),(1711,992),(1732,990)]):
        a.oval('Token • game',c['aqua'] if i%2 else c['violet'],x,y,6,4,110)
    a.board('Puzzle • prism',c['lilac'],(1657,998,124),(1674,980,124),
            (1687,997,124),(1664,1005,124))


def cats(c):
    a=Drawing(11.85,c['ink'],1.4)
    a.oval('Cat • haunch',c['white'],1356,967,27,30)
    a.form('Cat • chest',c['white'],[(1333,931,15,5),(1341,948,19,12),
           (1345,972,12,11),(1342,991,11,15)])
    a.oval('Cat • paw',c['white'],1337,992,11,5,26)
    a.oval('Cat • cheek',c['white'],1332,931,20,17,26)
    for s in (-1,1):
        a.form('Cat • ear',c['white'],[(1331+s*10,922,7,29),(1331+s*15,907,1,29)],.52)
        a.oval('Cat • eye',c['ink'],1328+s*7,929,1.8,2.3,45,edge=False)
        for v in (932,936):
            a.trace([(1329+s*10,v,46),(1329+s*24,v+s*2,46)],width=.52)
    a.oval('Cat • nose',c['ink'],1328,934,2,1.5,47,edge=False)
    a.form('Cat • tail',c['white'],[(1371,977,6),(1387,982,5),(1384,992,5),(1364,1000,4),(1354,999,3)])

    a=Drawing(8.27,c['ink'],1.43)
    a.form('Cat • resting',c['violet'],[(1531,1091,3),(1557,1090,6),(1585,1081,15),
           (1611,1086,14),(1654,1082,18),(1681,1086,14),(1695,1092,4)])
    a.oval('Cat • resting head',c['violet'],1580,1069,17,17,5)
    for s in (-1,1):
        a.form('Cat • ear',c['violet'],[(1580+s*9,1061,7,6),(1580+s*13,1046,1,6)])
    a=Drawing(8.27,c['ink'],1.28)
    a.form('Cat • hooked tail',c['violet'],[(1680,1084,6),(1697,1089,6),(1709,1100,5),
             (1704,1107,4),(1682,1113,4),(1667,1113,3)])
    tail=group('Resting cat • swish',a.p(1680,1084),a.objects)
    loop(tail,'rotation_euler',2,.21,1.23)


def promenade(c):
    # Fainter outlines on the sunlit terrace and gallery levels.
    for i,(x,y,h,key) in enumerate([
        (1175,691,202,'frost'),(1224,708,189,'haze'),(1250,730,137,'haze'),
        (1294,726,117,'haze'),(1327,737,102,'fog'),(1529,728,114,'haze'),
        (1608,704,179,'bisque'),(1680,708,181,'bisque')]):
        d=3200/(y+h-735)
        a=Drawing(d,c['plum'] if i>5 else c['paleink'],1.03)
        small_person(a,x,y,h,c[key],c['haze'] if i<6 else c['peach'],
                     c['fog'] if i<6 else c['bisque'],1-i%2*2,i%2,i>=6)
    for x,y,h,d in [(362,588,238,17),(444,580,231,17.3),(106,15,243,12.75),
                    (410,163,216,15.7),(545,276,182,17.2),(598,281,185,18.45),
                    (2322,230,188,17.45),(2473,119,201,15.1),(2514,85,230,14.2)]:
        a=Drawing(d,c['paleink'],1.02)
        small_person(a,x,y,h,c['bisque'] if x==444 else c['haze'],
                     c['lavender'],c['frost'],1 if x<1400 else -1,int(x)%2)
    for i,(x,y,r,k) in enumerate([(433,517,26,'lilac'),(513,555,39,'frost'),(410,544,19,'mist')]):
        a=Drawing(14.5,c['paleink'],1.24)
        a.oval('Gallery • globe',c[k],x,y,r,r)
        globe=group('Gallery • suspended light',a.p(x,y),a.objects)
        loop(globe,'location',2,.05,2*i)


def build():
    swatches={
        'ink':'#272695', 'plum':'#756193', 'paleink':'#909adc',
        'white':'#fffefe', 'chalk':'#fffdff', 'mist':'#e4edff',
        'cornflower':'#9cb8ff', 'denim':'#809ff7', 'violet':'#c0a6fa',
        'lavender':'#c6c8ff', 'lilac':'#e3c6ff', 'aqua':'#9ff7f7',
        'peach':'#ffd1bc','salmon':'#ffc6ae','coral':'#ffa99d',
        'butter':'#fff1b7','bisque':'#ffe8d7', 'frost':'#d1f7ff',
        'haze':'#dfe6ff', 'fog':'#fff5f1',
    }
    colors={k:mat('Community • '+k,v,.06) for k,v in swatches.items()}
    promenade(colors)
    workshop(colors)
    picnic(colors)
    cats(colors)
    close_players(colors)
