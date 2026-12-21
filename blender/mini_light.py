"""Kinetic illumination in the miniature. A pair of alternating lights and
translucent concentric cones with a soft shoulder and upward-running waves.
"""
import bpy
from math import tau, sin, cos
from studio import loop, layer, link, mesh, linear, FRAMES, line
from miniature import mat

def build(scene):
    layer('07  •  Light well')
    scene.cycles.transparent_max_bounces=12
    origin=(0,.65,.614)
    # Keep the facets clear by concentrating the light on either side.
    def source(name,xyz,color,energy,phase):
        light=bpy.data.lights.new(name,'POINT')
        light.color=linear(color)[:3]
        light.shadow_soft_size=.29
        light.energy=energy
        light.driver_add('energy').driver.expression=f'{energy}*(1+.34*sin((frame-1)*{tau/FRAMES}+{phase}))'
        obj=link(name,light)
        obj.location=xyz

    source('Iris • violet',(-.51,.48,1.13),'#9054ff',65,.8)
    source('Iris • turquoise',(.56,.83,1.04),'#2bffea',48,3.5)

    ring=mat('Shard of glass','#b9ffff',.18,.04)
    p=ring.node_tree.nodes.get('Principled BSDF')
    p.inputs['Emission Color'].default_value=linear('#8edbff')
    p.inputs['Emission Strength'].default_value=2.6
    for radius,r in [(.64,.008),(.88,.014),(.93,.005)]:
        line('Halo',[(radius*cos(i*tau/160),.65+radius*sin(i*tau/160),.611) for i in range(160)],r,ring,True)
    m=mat('Polar light','#a7fcff')
    m.cycles.emission_sampling='NONE'
    n=m.node_tree.nodes
    connect=m.node_tree.links.new
    n.clear()
    def node(t,x,y=0):
        a=n.new('ShaderNode'+t)
        a.location=x,y
        return a
    def op(kind,a,b,x,y):
        v=node('Math',x,y)
        v.operation=kind
        for i,k in enumerate((a,b)):
            if isinstance(k,(float,int)): v.inputs[i].default_value=k
            else: connect(k,v.inputs[i])
        return v.outputs[0]
    phase=node('Value',-1200,90)
    phase.label='Phase'
    phase.outputs[0].driver_add('default_value').driver.expression=f'(frame-1)*{tau/FRAMES}'
    split=node('SeparateXYZ',-970,-220)
    uv=node('TexCoord',-1200,-215)
    connect(uv.outputs['Generated'],split.inputs[0])
    rise=op('MULTIPLY',split.outputs['Z'],11,-760,-210)
    angle=op('SUBTRACT',rise,phase.outputs[0],-540,-160)
    wave=op('SINE',angle,0,-324,-140)
    crest=op('ADD',op('MULTIPLY',wave,.34,-116,-164),1,100,-130)
    facing=node('LayerWeight',-336,-450)
    gain=op('SUBTRACT',1,facing.outputs['Facing'],-107,-427)
    soft=op('MULTIPLY',op('POWER',gain,.55,91,-429),crest,354,-183)
    spectrum=node('VertexColor',-222,336)
    spectrum.layer_name='Spectrum'
    strength=op('MULTIPLY',spectrum.outputs['Alpha'],soft,575,24)
    emit=node('Emission',802,242)
    connect(spectrum.outputs[0],emit.inputs['Color'])
    connect(strength,emit.inputs['Strength'])
    clear=node('BsdfTransparent',810,-97)
    both=node('AddShader',1042,94)
    connect(clear.outputs[0],both.inputs[0])
    connect(emit.outputs[0],both.inputs[1])
    out=node('OutputMaterial',1240,85)
    connect(both.outputs[0],out.inputs['Surface'])

    violet=linear('#9951ff')
    teal=linear('#1df9f2')
    iris=linear('#928dff')
    # Emissive shells have camera visibility only. Soft point sources handle
    # bounced light, reflections in the crystal and spill on the terrace.
    for j,(start,stop,height,power) in enumerate([
        (.23,1.55,3.88,.79),(.53,2.04,3.87,.61),(.86,2.51,3.68,.61),(.92,2.81,3.51,.59)]):
        verts=[]
        faces=[]
        colors=[]
        count=144
        for i in range(29):
            t=i/28
            r=start+(stop-start)*t
            for k in range(count):
                a=k*tau/count
                verts.append((r*cos(a),r*sin(a),t*height))
                q=.5+.5*cos(a-.38+.35*j+.36*t)
                saturation=abs(q-.5)*2
                rgb=[(v*(1-q)+w*q)*saturation+u*(1-saturation) for u,v,w in zip(iris,violet,teal)]
                streaks=.41+.29*sin(11*a+.08*j)+.06*cos(21*a)+1.08*max(0,cos(13*a+.23*j))**12
                colors.extend((*rgb[:3],power*(1-t)**1.51*streaks*(.26+1.87*cos(a-.38)**2)))
                p=i*count+k
                l=i*count+(k+1)%count
                if i: faces.append((p-count,l-count,l,p))
        o=mesh('Prismatic rays',verts,faces,m)
        o.location=origin
        o.visible_diffuse=o.visible_glossy=o.visible_transmission=o.visible_shadow=o.visible_volume_scatter=False
        pigment=o.data.color_attributes.new('Spectrum','FLOAT_COLOR','POINT')
        pigment.data.foreach_set('color',colors)
        for f in o.data.polygons:
            f.use_smooth=True
        loop(o,'rotation_euler',2,.095,.39*j)
