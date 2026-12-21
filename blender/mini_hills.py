"""Stacked, die-cut relief behind the central arch, like a toy theatre."""
from studio import mesh, rod, ball, linear
from miniature import mat

def build():
    # The three staggered silhouettes follow the arched opening.
    def relief(name,y,pts,m):
        n=len(pts)
        verts=[(x,y+t,z) for t in (0,.095) for x,z in pts]
        faces=[tuple(range(n))[::-1],tuple(range(n,n*2))]
        for i in range(n):
            j=(i+1)%n
            faces.append((i,j,j+n,i+n))
        ob=mesh(name,verts,faces,m)
        bevel=ob.modifiers.new('Polished edge','BEVEL')
        bevel.width=.022
        bevel.segments=3
    for i,(color,points) in enumerate([
        ('#c4cff5',[(-3.62,2.82),(-2.72,3.41),(-1.93,2.9),(-1.2,2.52),(-.57,2.76),(.63,2.1),(1.88,3.10),(2.32,3.35),(2.9,3.96),(3.25,3.49),(3.62,3.3)]),
        ('#9faef3',[(-3.62,2.55),(-2.85,2.17),(-1.65,1.92),(-1.33,1.69),(-.84,1.74),(.23,2.38),(1.04,2.64),(1.38,2.81),(1.78,2.55),(2.19,2.3),(2.55,2.53),(3.62,3)]),
        ('#78bfd6',[(-3.62,1.08),(-2.67,1.43),(-2.36,1.64),(-1.4,1.2),(-.38,1.32),(.8,1.15),(1.74,1.74),(2.1,1.76),(2.9,2.26),(3.62,2.07)])]):
        m=mat('Horizon '+str(i),color,.48)
        shader=m.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Emission Color'].default_value=linear(color)
        shader.inputs['Emission Strength'].default_value=.54
        relief('Cut enamel • foothills',5.18-i*.118,[(-3.62,.10)]+[(x,z*.78) for x,z in points]+[(3.62,.10)],m)
    m=mat('Honey sun','#ffbf73',.28,.15)
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Color'].default_value=linear('#ffb15e')
    shader.inputs['Emission Strength'].default_value=1.3
    rod('Solstice pin',(1.43,5.29,.30),(1.43,5.29,3.62),.023,mat('Solar stem','#ddb272',.35,.52))
    rod('Solstice medallion',(1.43,5.205,3.23),(1.43,5.295,3.23),.49,m,n=72)
    leaves=mat('Cypress','#5385ae',.46)
    spring=mat('Laurel','#64bebd',.55)
    for i,(x,z) in enumerate([(-3,.88),(-2.7,.65),(-2.25,.96),(-1.78,.74),(1.5,.55),(2,.94),(2.46,1.3),(2.91,1.6),(3.2,.88)]):
        rod('Distant trunk',(x,4.80,.38),(x,4.80,.6+z*.53),.024,m)
        ball('Miniature cypress',(x,4.80,.62+z*.54),(.16,.12,z*.5),spring if i%2 else leaves)
