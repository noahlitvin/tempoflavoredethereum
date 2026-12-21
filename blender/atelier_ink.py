"""Pigment ramps and plate separation for the court."""
import bpy
from studio import linear

pigments = {
    'Loggia • warm alabaster':'#fffdf9', 'Loggia • lime plaster':'#f9f7ff',
    'Loggia • satin brass':'#ffcfb8', 'Loggia • lapis stripe':'#adc6f6',
    'Pale brass':'#ffcfa9','Ultramarine enamel':'#757be0','Iris pool':'#9be6ff',
    'Sapphire • #60eedb':'#9cfff5','Sapphire • #b495fb':'#cfbcff',
    'Sapphire • #755ae8':'#799dff','Sapphire • #3f72da':'#c29afb','Sapphire • #7d93ff':'#759bfc',
    'Pigment • #23206b':'#38398b','Pigment • #5356ab':'#737bdf',
    'Pigment • #be776d':'#e79e92','Pigment • #b97965':'#ce8e82'
}
pigments.update({'Botanic • #'+k:'#'+v for k,v in zip(
    '435aa2 5877c6 3985af 69c5cc 566fce 8496ee 39758e 57a8b4 856fc3 ab9ae3 459997 77d8c2 4f50a7 7265c8 5373a0 97c6e1 ecaa81 edb896 f7c997'.split(),
    '8797ef b3c0ff 859fee aecffb 95a9fa c5cfff 83a6e7 b7d8ff a794fc d9bcff 69b0f5 94eafa 8d84fa b4abfc 94adff c8dafa ffbc9b ffd4c3 ffdfcb'.split())})


def wash(m):
    name=m.name
    if name in pigments: m.diffuse_color=linear(pigments[name])
    n=m.node_tree.nodes
    link=m.node_tree.links.new
    n.clear()
    def node(k,x,y=0):
        o=n.new('ShaderNode'+k)
        o.location=x,y
        return o
    output=node('OutputMaterial',700)
    emission=node('Emission',490)
    geom=node('NewGeometry',-680)
    d=node('VectorMath',-455)
    d.operation='DOT_PRODUCT'
    d.inputs[1].default_value=(-.34,-.53,.776)
    link(geom.outputs['Normal'],d.inputs[0])
    ramp=node('ValToRGB',-210)
    r,g,b,_=m.diffuse_color
    shades=ramp.color_ramp
    shades.interpolation='EASE'
    shades.elements[0].color=(.76*r+.02*b,.80*g,.96*b,1)
    shades.elements[1].color=(1.045*r,1.04*g,1.015*b,1)
    shades.elements[1].position=.90
    if name.startswith(('Sapphire','Hill','Crosshatch')): ramp.inputs[0].default_value=.63
    else: link(d.outputs['Value'],ramp.inputs[0])
    # Grain stays fixed to the paper, including during the camera move.
    uv=node('TexCoord',-720,-430)
    grain=node('TexNoise',-455,-430)
    grain.inputs['Scale'].default_value=810.
    grain.inputs['Detail'].default_value=2.
    link(uv.outputs['Window'],grain.inputs[0])
    paper=node('MixRGB',212)
    paper.blend_type='OVERLAY'
    paper.inputs[0].default_value=.42
    link(ramp.outputs[0],paper.inputs[1])
    plate=node('OutputAOV',195,260)
    plate.aov_name='Pigment'
    plate.inputs['Color'].default_value=m.diffuse_color
    link(grain.outputs[0],paper.inputs[2])
    link(paper.outputs[0],emission.inputs[0])
    link(emission.outputs[0],output.inputs[0])
    m.cycles.emission_sampling='NONE'


def ink(scene):
    layer=scene.view_layers[0]
    layer.use_pass_normal=True
    layer.use_pass_mist=True
    scene.world.mist_settings.start=16.
    scene.world.mist_settings.depth=19.
    scene.world.mist_settings.falloff='LINEAR'
    tree=bpy.data.node_groups.new('Indigo plate','CompositorNodeTree')
    scene.compositing_node_group=tree
    tree.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    link=tree.links.new
    def node(k,x,y=0):
        o=tree.nodes.new(k)
        o.location=x,y
        return o
    r=node('CompositorNodeRLayers',-950)
    def pen(source,y,weight):
        f=node('CompositorNodeFilter',-700,y)
        f.inputs['Type'].default_value='Sobel'
        link(r.outputs[source],f.inputs['Image'])
        scale=node('ShaderNodeMath',-490,y)
        scale.operation='MULTIPLY'
        scale.inputs[1].default_value=weight
        link(f.outputs[0],scale.inputs[0])
        return scale.outputs[0]
    # Draw both hard surface folds and adjacent fields of different colour.
    normals=pen('Normal',0,.177)
    color=pen('Pigment',-240,.43)
    ink=node('ShaderNodeMath',-250)
    ink.operation='ADD'
    ink.use_clamp=True
    link(normals,ink.inputs[0])
    link(color,ink.inputs[1])
    mix=node('ShaderNodeMix',20)
    mix.data_type='RGBA'
    curve=node('ShaderNodeMath',-250,-208)
    curve.operation='POWER'
    curve.inputs[1].default_value=.805
    link(ink.outputs[0],curve.inputs[0])
    link(curve.outputs[0],mix.inputs[0])
    link(r.outputs['Image'],mix.inputs[6])
    mix.inputs[7].default_value=linear('#242888')
    # Aerial perspective lightens ink and pigment together.
    haze=node('ShaderNodeMath',0,-310)
    haze.operation='MULTIPLY'
    haze.inputs[1].default_value=.31
    link(r.outputs['Mist'],haze.inputs[0])
    sky=node('ShaderNodeMix',250)
    sky.data_type='RGBA'
    link(haze.outputs[0],sky.inputs[0])
    link(mix.outputs[2],sky.inputs[6])
    sky.inputs[7].default_value=linear('#fdfdfd')
    output=node('NodeGroupOutput',520)
    link(sky.outputs[2],output.inputs[0])
