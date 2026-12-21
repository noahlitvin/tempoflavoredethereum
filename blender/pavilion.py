"""Procedural stone, glazed galleries and mountain silhouettes for the atrium.

The reference is a drawing with a few distinct vanishing points. The curves
below specify the edges of the architecture in the camera's frame. Projecting
each end to its own depth preserves the perspective exaggeration of that
drawing while building a dimensional set.
"""

from functools import lru_cache
from math import cos, pi, sin, sqrt
from random import Random

from studio import P, line, mat, mesh, rod

CENTER = 1415
WHITE = 'fffefd'
IVORY = 'fff0e3'
INK = '3439a4'
MIST = '939fd5'
LILAC = 'd7deff'
SKY = 'a9ccf6'
SEAM = 'e1f4ff'


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def interpolate_screen(a, b, t):
    """Subdivide a perspective edge evenly in absolute depth, not in pixels."""
    depth = a[2] + (b[2] - a[2]) * t
    f = t * b[2] / depth
    return (*lerp(a[:2], b[:2], f), depth)


@lru_cache(maxsize=None)
def stone(color):
    # Slightly luminous whites preserve the almost paper-white limestone.
    return mat('Atrium · ' + color, '#' + color, glow=0.13)


def stroke(name, points, color=MIST, width=1.8, closed=False):
    # Offset the stroke fractionally toward the eye to keep it on the surface.
    pts = [P(x, y, d - 0.012) for x, y, d in points]
    depth = sum(p[2] for p in points) / len(points)
    return line(name, pts, width * depth / 4000, stone(color), closed=closed)


def strip(name, rail_a, rail_b, color):
    n = len(rail_a)
    verts = [P(*point) for point in (*rail_a, *rail_b)]
    faces = [(i, i+1, n+i+1, n+i) for i in range(n-1)]
    return mesh(name, verts, faces, stone(color))


def arc(apex, radius, end, d):
    angle = 1.466
    return [
        (CENTER + radius * sin(t),
         apex + (end - apex) * (1 - cos(t)) / (1 - cos(angle)), d)
        for t in (angle * i / 80 for i in range(-80, 81))
    ]


def vault():
    # The two archivolts terminate in flared mouldings. The barrel connects
    # them in depth, above a tall open passage out to the mountains.
    front = arc(78, 557, 578, 25)
    middle = arc(97, 539, 580, 25)
    back = arc(225, 417, 620, 32)
    inner = arc(242, 405, 636, 32.12)
    strip('Spandrel', [(x, 47, d) for x, _, d in front], front, WHITE)
    strip('Carved archivolt', front, middle, WHITE)
    strip('Vault soffit', middle, back, 'dfebfc')
    strip('Back reveal', back, inner, WHITE)
    for rail in (front, middle, back, inner):
        stroke('Vault ink', rail)
    # Side reveals taper away toward the terrace opening.
    for i in (0, -1):
        x, y, d = middle[i]
        xx, yy, dd = back[i]
        base = [(x, 825, d), (xx, 835, dd)]
        strip('Portal cheek', [middle[i], back[i]], base, 'efefff')
        stroke('Portal arris', [back[i], base[-1]])
        # Cornice at the spring line of the vault.
        prev = [middle[i], back[i]]
        for dh, color in [(12, WHITE), (23, IVORY), (29, LILAC), (35, WHITE)]:
            edge = [(u, v + dh * 25 / dist, dist) for u, v, dist in (middle[i], back[i])]
            strip('Impost', prev, edge, color)
            stroke('Impost seam', edge)
            prev = edge

    # Birch and stone courses in the central lintel.
    prev = [(690, 48, 25.04), (2140, 48, 25.04)]
    for v, depth, color in [(54, 24.96, LILAC), (63, 24.93, WHITE),
                             (70, 24.97, MIST), (84, 24.99, IVORY)]:
        width = 730 if v < 84 else 590
        edge = [(CENTER-width, v, depth), (CENTER+width, v, depth)]
        strip('Crown moulding', prev, edge, color)
        stroke('Crown seam', edge, MIST, 1.6)
        prev = edge
    # The bright grid above is a real curved pane with thin glazing bars.
    sky = [(CENTER + i * 140, 50, 25.08) for i in range(-10, 11)]
    near = [(CENTER + i * 189, -180 + i*i*0.45, 18.7) for i in range(-10, 11)]
    strip('Atrium canopy', sky, near, SKY)
    for p, q in zip(sky, near):
        stroke('Glazing bars', [p, q], SEAM, 1.6)


def galleries(side):
    """A glass coffered gallery, including its cut-back front corner."""
    def m(u, v, d):
        return (CENTER + side * (CENTER - u), v, d)

    def apron(edges):
        last = None
        for x, y, xx, yy, color in edges:
            edge = [m(-2400, y, 11.75), m(x, y, 11.75), m(xx, yy, 25)]
            if last is not None:
                strip('Gallery profile', last, edge, color)
                stroke('Corner trim', [last[1], edge[1]], MIST, 1.55)
            stroke('Gallery trim', edge, MIST, 1.7)
            last = edge
        return last

    def ceiling(path, far_left, rows, pitch):
        a, b = path[-2:]
        c = m(far_left, b[1], b[2])
        strip('Opaline glass ceiling', [path[0], a], [c, b], SKY)
        for i in range(1, rows):
            t = i / rows
            u = interpolate_screen(path[0], c, t)
            v = interpolate_screen(a, b, t)
            stroke('Transverse coffer', [u, v], SEAM, 2.1)
        for i in range(1, pitch):
            a_grid = lerp(a, path[0], i / pitch)
            b_grid = lerp(b, c, i / pitch)
            stroke('Coffer rebate', [a_grid, b_grid], SEAM, 1.8)

    lower = apron([
        (231, 125, 850, 491, WHITE),
        (233, 135, 853, 498, WHITE),
        (284, 286, 872, 557, WHITE),
        (287, 298, 874, 563, 'eef1ff'),
        (300, 334, 880, 580, IVORY),
        (302, 345, 883, 588, 'c6d4f2'),
    ])
    ceiling(lower, -380, 10, 18)
    upper = apron([
        (335, -173, 774, 294, WHITE),
        (274, -52, 790, 323, WHITE),
        (280, -40, 793, 330, LILAC),
        (304, -20, 798, 343, IVORY),
        (324, 0, 803, 354, 'c6d4f2'),
    ])
    ceiling(upper, -380, 10, 18)
    prev = lower[-1]
    for v, color in [(600, WHITE), (608, LILAC), (625, IVORY), (631, WHITE)]:
        edge = m(883, v, 25)
        strip('Gallery fascia', [m(-650, prev[1], 25), prev], [m(-650, v, 25), edge], color)
        stroke('Fascia rim', [m(-650, v, 25), edge], MIST, 1.6)
        prev = edge


def column(u, v, depth, half_width, ink):
    """Carve each of the twelve flutes around a tapered limestone shaft."""
    center = P(u, 735, depth)
    r = depth * half_width / (2000 * sqrt(1 + ((u - 1425) / 2000) ** 2))
    bottom = -1.60
    top = (735 - v) * depth / 2000
    n = 12
    step = 2*pi/n
    ink_r = depth * (0.93 if depth > 18 else 1.30) / 2000

    def point(t, radius, z):
        return (center.x + radius * cos(t), center.y + radius * sin(t), z)

    # Actual channeled cross sections catch the moving reflections from
    # the centrepiece even when ambient occlusion is disabled.
    outline = []
    for i in range(n):
        for j in range(8):
            t = i * step + j / 8 * step
            radial = r * (1 - 0.065 * sin(j * pi / 8))
            outline.append((t, radial))
    body = []
    faces = []
    levels = [(bottom + 0.36*r, 1.03), (bottom + 1.1*r, 1.025),
              (top - 1.45*r, 1.0), (top - 0.8*r, 1.0)]
    for j, (z, scale) in enumerate(levels):
        for i, (t, local_r) in enumerate(outline):
            body.append(point(t, local_r * scale, z))
            if j == 0:
                continue
            N = len(outline)
            a = i + (j-1) * N
            b = (i + 1) % N + (j-1) * N
            faces.append((a, b, b+N, a+N))
    mesh('Fluted limestone', body, faces, stone(WHITE))

    for i in range(n):
        angle = step * i
        pts = [point(angle, r * scale, z) for z, scale in levels]
        line('Flute ink', pts, ink_r, stone(ink))
        lip = [point(angle+j*step/12, r*(1-0.065*sin(j*pi/12)),
                     top-r*(1.11 - 0.24*sin(j*pi/12))) for j in range(13)]
        line('Flute lip', lip, ink_r*0.74, stone(ink))

    # Profile rings at the base and capital. Each annular tier includes a
    # crisp line at the radial edge.
    def collar(profile, origin, sign):
        for (h, k), (hh, kk) in zip(profile, profile[1:]):
            z, zz = origin + sign*r*h, origin + sign*r*hh
            rod('Travertine moulding', point(0, 0, z), point(0, 0, zz),
                k*r, stone(WHITE), r2=kk*r)
            ring = [point(i*pi/36, r*k, z) for i in range(72)]
            line('Capital rim', ring, ink_r*0.9, stone(ink), closed=True)

    collar([(0,1.36), (.12,1.36), (.19,1.23), (.30,1.19), (.33,1.11), (.52,1.03)], bottom, 1)
    collar([(0,1.39), (.27,1.39), (.4,1.24), (.62,1.22), (.74,1.09), (.82,1.01)], top, -1)


def mountains():
    """Low-contrast layers of overlapping ridges, well beyond the garden."""
    rng = Random(9)
    contours = [
        (96, 'fff7f2', [
            (500, 660), (810, 515), (945, 638), (1070, 575), (1157, 520),
            (1184, 517), (1205, 528), (1280, 591), (1320, 612), (1376, 678),
            (1480, 689), (1575, 702), (1900, 882), (2400, 880)]),
        (84, 'fff0e8', [
            (540, 924), (1175, 801), (1398, 753), (1562, 688), (1740, 590),
            (1830, 536), (2005, 501), (2053, 523), (2490, 618)]),
        (72, 'eff4ff', [
            (450, 770), (1020, 645), (1108, 708), (1173, 699), (1272, 756),
            (1390, 770), (1516, 731), (1578, 679), (1641, 717), (1735, 668),
            (1850, 694), (2100, 611), (2320, 702)]),
    ]
    for d, color, ridge in contours:
        crest, foot = [], []
        for a, b in zip(ridge, ridge[1:]):
            count = max(2, round((b[0]-a[0])/10))
            for i in range(count):
                x, y = lerp(a, b, i / count)
                drift = rng.uniform(-1, 1) * (1 if d == 84 else 7 if d == 72 else 2.2)
                depth = d + rng.uniform(-1.75, 1.75)
                crest.append((x, y + drift, depth))
                foot.append((x, 956, d-5))
        strip('Mountain ridge', crest, foot, color)
        stroke('Mountain crest', crest, 'cbd6ed', 2.05)


def build():
    mountains()
    vault()
    for side in (-1, 1):
        galleries(side)
    for u, v, depth, radius, ink in [
        (233, -60, 8.40, 56, INK),
        (732, -54, 14.7, 42, INK),
        (1042, 23, 23.1, 26, '656ab7'),
        (1808, -36, 20.7, 31, '555daf'),
        (2182, -48, 13.3, 47, INK),
    ]:
        column(u, v, depth, radius, ink)
