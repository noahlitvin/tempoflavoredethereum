"""Stonework and sky reflections specific to the elevated Illustration view."""
from math import pi, sqrt
from miniature import mat
from studio import box, mesh, rod


def shoulder(side, stone, trim):
    # Curved haunch between the clerestory and the back of the arch. The
    # spring line and outer radius match the masonry in mini_arch.
    verts, faces = [], []
    for i in range(17):
        x = 1.78 + i * .92 / 16
        z = 2.24 + sqrt(4.08 ** 2 - x ** 2)
        for y, h in ((4.37, z), (4.37, 5.92), (4.72, 5.92), (4.72, z)):
            verts.append((side * x, y, h))
        if i:
            for j in range(4):
                a, b = 4*i + j, 4*i + (j+1) % 4
                faces.append((a-4, b-4, b, a))
    faces.extend([(3, 2, 1, 0), (64, 65, 66, 67)])
    if side > 0:
        faces = [tuple(reversed(f)) for f in faces]
    mesh('Spandrel • carved haunch', verts, faces, stone)
    box('Spandrel • stringcourse', (side*2.10, 4.55, 5.95), (.74, .46, .085), trim, .013)


def skylight(side, glaze):
    # Cut broad streaks of reflected sky against each pane, keeping muntins
    # clear. One mesh for all the glass highlights on each wing.
    verts, faces = [], []
    for i in range(8):
        x = 2.86 + .8*i
        for j in range(2 if i < 5 else 8):
            y = 4.63 - .88*j if j < 2 else 2.84 - .936*(j-2)
            half = .44 if j < 2 else .468
            def surface(v):
                return .035 * min(0, v - 4.55)
            low, high = surface(y-half+.005), surface(y+half-.005)
            for start, width in ((5.4, .41), (6., .11), (7.91, .78), (8.89, .16), (10.43, .38)):
                # Clip the diagonal between the edges of the pane.
                poly = [(x+dx, y+dy) for dx, dy in (
                    (-.38, .018-half), (.38, .018-half),
                    (.38, half-.018), (-.38, half-.018))]
                for cut, sign in ((start, 1), (start+width, -1)):
                    clipped = []
                    for a, b in zip(poly, poly[1:]+poly[:1]):
                        u, v = [sign * (p[0] + .67*p[1] - cut) for p in (a, b)]
                        if u >= 0:
                            clipped.append(a)
                        if u*v < 0:
                            clipped.append(tuple(p + (q-p)*u/(u-v) for p, q in zip(a, b)))
                    poly = clipped
                if len(poly) < 3:
                    continue
                indices = tuple(range(len(verts), len(verts)+len(poly)))
                faces.append(indices if side > 0 else indices[::-1])
                for u, v in poly:
                    t = (v-y+half-.005)/(2*half-.01)
                    verts.append((side*u, v, 6.014 + low + t*(high-low)))
    mesh('Verrière • light on glass', verts, faces, glaze)


def build():
    ivory = mat('Upper wall', '#fffcfc')
    apricot = mat('Gilding', '#ffd4b1')
    blue = mat('Spandrel • sky shadow', '#dbe7ff')
    glaze = mat('Verrière • morning', '#cff2ff')
    for side in (-1, 1):
        shoulder(side, blue, ivory)
        skylight(side, glaze)
        for x, y in ((6.73, .62), (4.145, 3.685), (8.38, 3.79), (8.61, -1.97)):
            x *= side
            # The back pair stands on the floor, clear of the balustrade.
            if y > 3:
                box('Pier • dado', (x, y, 2.94), (.303, .303, .66), ivory, .014)
                box('Pier • foot', (x, y, 2.67), (.37, .37, .12), blue, .013)
            rod('Pier • torus', (x,y,3.264), (x,y,3.34), .18, ivory, .162)
            rod('Pier • ring', (x,y,3.383), (x,y,3.42), .158, apricot)
            z = 5.82 + .035*(y-4.55)
            rod('Capital • neck', (x,y,z-.105), (x,y,z-.066), .136, apricot)
            rod('Capital • bell', (x,y,z-.066), (x,y,z+.01), .128, ivory, .16)
            box('Capital • tablet', (x,y,z+.091), (.393,.393,.069), ivory, .012)
        for x in (6.89, 8.65):
            box('Rail • lozenge', (side*x, -2.208, 2.985), (.107,.016,.107),
                apricot, .006).rotation_euler.y = pi/4
