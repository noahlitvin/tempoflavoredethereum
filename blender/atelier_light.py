"""Violet and turquoise washes printed through the paper around the floating jewel."""
from math import cos, sin, tau, exp
from miniature import mat
from studio import layer, mesh, loop, FRAMES


def build(scene):
    layer('12  •  Vapour')
    scene.cycles.transparent_max_bounces=16
    scene.cycles.min_transparent_bounces=16
    scene.view_layers[0].pass_alpha_threshold=.99
    # White light disappears on white paper. Each veil transmits the drawing
    # underneath, with a graded tint to preserve saturated hues on light backgrounds.
    m=mat('Luminous ink','#a9dfff')
    m.cycles.emission_sampling='NONE'
    tree=m.node_tree
    tree.nodes.clear()
    connect=tree.links.new
    def node(kind,x,y):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=x,y
        return n
    colors=node('VertexColor',-920,260)
    colors.layer_name='Prism'
    uv=node('TexCoord',-1140,-120)
    split=node('SeparateXYZ',-920,-120)
    connect(uv.outputs['Generated'],split.inputs[0])
    def op(kind,x,a,b=0):
        n=node('Math',x,-120)
        n.operation=kind
        for k,v in enumerate((a,b)):
            if isinstance(v,(int,float)): n.inputs[k].default_value=v
            else: connect(v,n.inputs[k])
        return n.outputs[0]
    phase=node('Value',-720,-360)
    phase.outputs[0].driver_add('default_value').driver.expression=f'(frame-1)*{tau/FRAMES}'
    pulse=op('SINE',-300,op('SUBTRACT',-480,op('MULTIPLY',-700,split.outputs[2],6.5),phase.outputs[0]))
    amount=op('MULTIPLY',290,op('ADD',90,op('MULTIPLY',-100,pulse,.18),.94),colors.outputs['Alpha'])
    # Follow a circle through a 4D noise field. Two dimensions track the
    # veil and the other two carry the curl back to its exact starting state.
    drift=node('CombineXYZ',-200,-600)
    connect(split.outputs[0],drift.inputs[0])
    connect(op('MULTIPLY',-480,op('COSINE',-680,phase.outputs[0]),.19),drift.inputs[1])
    connect(split.outputs[2],drift.inputs[2])
    noise=node('TexNoise',30,-570)
    noise.noise_dimensions='4D'
    noise.inputs['Scale'].default_value=3.25
    noise.inputs['Detail'].default_value=3.
    noise.inputs['Roughness'].default_value=.51
    noise.inputs['Distortion'].default_value=.71
    connect(drift.outputs[0],noise.inputs[0])
    connect(op('MULTIPLY',-460,op('SINE',-685,phase.outputs[0]),.19),noise.inputs['W'])
    billows=op('SUBTRACT',395,op('MULTIPLY',262,noise.outputs['Fac'],7.4),3.02)
    billows.node.use_clamp=True
    amount=op('MULTIPLY',462,amount,billows)
    amount=op('MINIMUM',516,amount,.72)
    clear=node('BsdfTransparent',715,290)
    transmission=node('MixRGB',506,320)
    transmission.inputs[1].default_value=(1,1,1,1)
    transmission.inputs[2].default_value=(0,0,0,1)
    connect(amount,transmission.inputs[0])
    connect(transmission.outputs[0],clear.inputs[0])
    light=node('Emission',715,44)
    connect(colors.outputs['Color'],light.inputs[0])
    connect(amount,light.inputs[1])
    add=node('AddShader',943,182)
    connect(clear.outputs[0],add.inputs[0])
    connect(light.outputs[0],add.inputs[1])
    connect(add.outputs[0],node('OutputMaterial',1140,180).inputs[0])

    def veil(label,rows,cols,sample):
        verts,faces,tones=[],[],[]
        for j in range(rows+1):
            for i in range(cols):
                position,rgba=sample(j/rows,tau*i/cols)
                verts.append(position)
                tones.extend(rgba)
                k=j*cols+i
                l=j*cols+(i+1)%cols
                if j: faces.append((k-cols,l-cols,l,k))
        ob=mesh(label,verts,faces,m)
        ob.location=(0,.65,.615)
        pigment=ob.data.color_attributes.new('Prism','FLOAT_COLOR','POINT')
        pigment.data.foreach_set('color',tones)
        return ob

    def tint(angle,white):
        q=.5+.5*cos(angle)
        base=(.38-.36*q,.025+.77*q,1.25)
        return tuple(v+(1.45-v)*white for v in base)

    def pool(t,a):
        r=1.53*t
        white=.82*exp(-3*r*r)
        return (r*cos(a),r*sin(a),0),(*tint(a,white),.74*(1-t*t)**2)
    veil('Reflection',36,96,pool)

    # A stack of gently bowed veils models the vapour above the pool.
    # Radial falloff leaves no hard edge against the drawing behind it.
    for k in range(5):
        turn=tau*k/5
        side=(-1,1,-1,1,0)[k]
        def cloud(t,a):
            r=t*(1+.09*sin(3*a+turn)+.06*cos(2*a-turn))
            x=(1.16+.22*sin(turn))*r*cos(a)
            z=(1.32+.14*cos(turn))*r*sin(a)
            x+=.18*sin(4.7*z+turn)+side*.29*z
            y=.37*t*t+.11*cos(turn+z)*x
            q=.47+.48*side
            color=(.41-.4*q,.025+.74*q,1.15)
            if not side: color=(1.09,1.16,1.7)
            alpha=(.56 if side else .96)*(1-t*t)**2.15
            alpha*=min(1,max(0,(z+.78)*3))
            return (x,y,z),(*color,alpha)
        wisp=veil('Mist',30,96,cloud)
        wisp.location=(side*(.53+.19*sin(turn)),.10+.19*k,1.54+.17*cos(turn))
        loop(wisp,'rotation_euler',1,.29,turn)
        loop(wisp,'scale',2,.18,turn+.46)
        loop(wisp,'location',0,.15,turn+.93)
        loop(wisp,'location',2,.185,turn+.15)
