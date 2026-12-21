"""A lens of moving water that bends the landscape beyond the walkway."""
from math import sin, cos, tau, pi, exp
from miniature import mat
from studio import mesh, layer, FRAMES


def lens(scene):
    scene.cycles.max_bounces=1
    scene.cycles.transmission_bounces=1
    m=mat('Iridescent glass','#92b3ff')
    m.cycles.emission_sampling='NONE'
    tree=m.node_tree
    tree.nodes.clear()
    connect=tree.links.new
    def node(kind,x,y):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=x,y
        return n
    col=node('VertexColor',-550,200)
    col.layer_name='Nacre'
    refract=node('BsdfRefraction',-120,320)
    refract.inputs['Roughness'].default_value=0
    refract.inputs['IOR'].default_value=1.32
    transmit=node('VertexColor',-550,390)
    transmit.layer_name='Tint'
    connect(transmit.outputs[0],refract.inputs['Color'])
    light=node('Emission',-100,50)
    connect(col.outputs['Color'],light.inputs[0])
    add=node('AddShader',180,182)
    connect(refract.outputs[0],add.inputs[0])
    connect(light.outputs[0],add.inputs[1])
    connect(add.outputs[0],node('OutputMaterial',412,180).inputs[0])
    plate=node('OutputAOV',-98,-180)
    plate.aov_name='Pigment'
    connect(transmit.outputs[0],plate.inputs['Color'])
    return m


def build(scene):
    layer('13  •  Looking glass')
    glass=lens(scene)
    verts,faces,tint,pigment=[],[],[],[]
    count=256
    rings=108
    ripples=[]
    for j in range(rings+1):
        r=max(.0003,j/rings)
        for i in range(count):
            a=tau*i/count
            x,z=3.66*r*cos(a),3.71*r*sin(a)
            # A quiet centre and a more strongly curved lip.
            y=8.52-.47*(1-r**2)-.13*exp(-((r-.84)*8)**2)
            # Set the foot into the promenade at a constant depth, like a pool.
            weight=min(1,max(0,(1.37+z-.31)/.48))
            y=8.25+(y-8.25)*weight
            verts.append((x,y,1.37+z))
            k=j*count+i
            l=j*count+(i+1)%count
            if j: faces.append((k-count,k,l,l-count))
            rim=exp(-((r-.933)*11)**2)
            depth=.39+.37*r+.13*rim
            blue=.5+.5*cos(3*a+1.1+1.9*r)
            tint.extend((1-depth*.975,1-depth*(.83+.12*blue),1-depth*.445,1))
            lustre=.20*rim+.49*exp(-((r-.972)*120)**2)
            pigment.extend((lustre*(.20+.75*blue),lustre*(1-.44*blue),.035+lustre,1))
            # Two periodic offsets in quadrature make a travelling ripple.
            ripples.append((weight*.068*r**1.7,27*r+2*a+.57*sin(5*a)))
    ob=mesh('Looking glass',verts,faces,glass)
    for poly in ob.data.polygons: poly.use_smooth=True
    for label,values in [('Nacre',pigment),('Tint',tint)]:
        attr=ob.data.color_attributes.new(label,'FLOAT_COLOR','POINT')
        attr.data.foreach_set('color',values)
    ob.shape_key_add(name='Still')
    for f,fn in ((cos,'sin'),(sin,'cos')):
        key=ob.shape_key_add(name='Wave '+fn)
        key.slider_min=-1
        for pt,(amplitude,a) in zip(key.data,ripples):
            pt.co.y+=amplitude*f(a)
        key.driver_add('value').driver.expression=f'{fn}((frame-1)*{tau/FRAMES})'
    corona()
    reflection()


def corona():
    """Two moving arcs of light and little points drifting through the glass."""
    from random import Random
    from studio import loop
    rng=Random(560)
    m=light_material()
    for k in range(3):
        verts,faces,colors=[],[],[]
        def point(x,z,power,tone):
            verts.append((x,0,z))
            colors.extend((*[v*power for v in tone],1))
        frost=(.66,1,1.11)
        rose=(1,.51,.32)
        def arc(radius,width,start,end,intensity,tone):
            for j in range(181):
                t=j/180
                angle=start+(end-start)*t
                amplitude=sin(t*pi)**.6
                idx=len(verts)
                for dr in (-1,0,1):
                    r=radius+width*dr*amplitude
                    point(r*cos(angle),r*sin(angle),intensity*(1-abs(dr))*amplitude,tone)
                if j:
                    for i in (idx,idx+1): faces.append((i-3,i-2,i+1,i))
        # Asymmetric crescents, like the caustics along a blown glass rim.
        for r,start,end in [[(3.31,-.16,2.33),(3.18,1.77,3.48)],
                            [(3.03,.12,1.42),(3.27,1.22,3.25)],
                            [(2.76,1.67,2.62),(3.48,.38,2.84)]][k]:
            arc(r,.026,start,end,.86,frost if k!=1 else rose)
            arc(r,.14,start,end,.12,frost)
        for i in range(20):
            a=rng.uniform(.03,pi-.03)
            r=rng.uniform(1.21,3.29)
            x,z=r*cos(a),r*sin(a)
            size=rng.uniform(.017,.043)
            glint=i%6==0
            if glint: size=.108
            idx=len(verts)
            point(x,z,1.54,frost)
            for j in range(16):
                t=tau*j/16
                s=size*(.23+.88*cos(2*t)**8) if glint else size
                point(x+s*cos(t),z+s*sin(t)*(1.34 if glint else 1.),0,frost)
                faces.append((idx,idx+1+j,idx+1+(j+1)%16))
        flecks=mesh('Star paths',verts,faces,m)
        flecks.location=(0,7.86+.042*k,1.35)
        attr=flecks.data.color_attributes.new('Light','FLOAT_COLOR','POINT')
        attr.data.foreach_set('color',colors)
        loop(flecks,'rotation_euler',1,.108+.04*k,2.1*k)


def reflection():
    # Spread the colours of the glass over the floor between the piers.
    # Foreground walkers naturally occlude the reflection.
    m=mat('Glass reflected on stone','#c2baf3')
    tree=m.node_tree
    tree.nodes.clear()
    m.cycles.emission_sampling='NONE'
    col=tree.nodes.new('ShaderNodeVertexColor')
    col.layer_name='Iris'
    shade=tree.nodes.new('ShaderNodeEmission')
    clear=tree.nodes.new('ShaderNodeBsdfTransparent')
    transmit=tree.nodes.new('ShaderNodeMath')
    transmit.operation='SUBTRACT'
    transmit.inputs[0].default_value=1.
    mix=tree.nodes.new('ShaderNodeAddShader')
    out=tree.nodes.new('ShaderNodeOutputMaterial')
    draw=tree.links.new
    draw(col.outputs[1],transmit.inputs[1])
    draw(transmit.outputs[0],clear.inputs[0])
    draw(col.outputs[0],shade.inputs[0])
    draw(col.outputs[1],shade.inputs[1])
    draw(shade.outputs[0],mix.inputs[0])
    draw(clear.outputs[0],mix.inputs[1])
    draw(mix.outputs[0],out.inputs[0])
    verts,faces,colors=[],[],[]
    steps=200
    for j in range(80):
        t=j/79
        for i in range(steps+1):
            f=2*i/steps-1
            x=f*3.52
            y=8.29-3.74*t
            w=.44*(1-t)**1.3*(1-f**8)
            rays=cos(f*19+t*1.6+sin(t*31)*.44)
            white=.16*rays+.73*exp(-((t-.094+.087*f*f)*97)**2)
            colors.extend((.27+.14*f+white,.39-.09*f+white,1.08+white,w))
            verts.append((x,y,.322))
            q=len(verts)-1
            if i*j: faces.append((q-steps-2,q-1,q,q-steps-1))
    obj=mesh('Pool of sky',verts,faces,m)
    attr=obj.data.color_attributes.new('Iris','FLOAT_COLOR','POINT')
    attr.data.foreach_set('color',colors)


def light_material():
    m=mat('Light caught in glass','#d4fbff')
    m.cycles.emission_sampling='NONE'
    tree=m.node_tree
    tree.nodes.clear()
    emit=tree.nodes.new('ShaderNodeEmission')
    transparent=tree.nodes.new('ShaderNodeBsdfTransparent')
    add=tree.nodes.new('ShaderNodeAddShader')
    out=tree.nodes.new('ShaderNodeOutputMaterial')
    ink=tree.nodes.new('ShaderNodeVertexColor')
    ink.layer_name='Light'
    ink.location=(-440,170)
    emit.location=(-220,170)
    transparent.location=(-220,-40)
    out.location=(240,90)
    tree.links.new(ink.outputs[0],emit.inputs[0])
    tree.links.new(emit.outputs[0],add.inputs[0])
    tree.links.new(transparent.outputs[0],add.inputs[1])
    tree.links.new(add.outputs[0],out.inputs[0])
    return m
