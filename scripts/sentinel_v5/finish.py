"""Photographic palette for glazed stoneware, worn metal and dyed canvas."""
from sentinel_v4.finish import alloy, surface, network, ramp

bone = alloy('V5 · Pumice / pearl',(.64,.595,.51),.41,.23,True)
chalk = alloy('V5 · Ecru / lip',(.75,.70,.62),.385,.19,True)
grey = alloy('V5 · Dolomite / side',(.388,.403,.426),.439,.26,True)
slate = alloy('V5 · Fired grey / cheek facets',(.239,.243,.250),.51,.21,True)
slate.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=.28
satin = alloy('V5 · Milled plateau',(.212,.185,.148),.391,.87)
clad = alloy('V5 · Blued bronze',(.053,.046,.039),.451,.72)
grate = alloy('V5 · Dark gauze',(.085,.082,.071),.418,.73)
iron = alloy('V5 · Manganese',(.056,.062,.074),.355,.77)
peat = alloy('V5 · Parkerised bronze',(.077,.063,.046),.42,.74)
bronze = alloy('V5 · Bronze / oil',(.40,.293,.15),.30,.86)
steel = alloy('V5 · Warm steel',(.279,.262,.229),.265,.92)
tin = alloy('V5 · Machined edges',(.62,.57,.49),.23,.94)
oxide = surface('V5 · Boot black',(.011,.012,.015),.45,.33)
signal = surface('V5 · Road paint',(.499,.135,.012),.65,.04)
stencil = surface('V5 · Recessed serial',(.381,.341,.297),.61,.17)
white = surface('V5 · Inverse stencil',(.646,.612,.58),.47,.18)
umber = surface('V5 · Burnished stencil',(.128,.101,.07),.56,.26)
ruby = surface('V5 · Deep copper',(.21,.043,.012),.23,.78)
orange = surface('V5 · Gas discharge', (1,.42,.021),.21,.14,3.15)
hot = surface('V5 · Gold focus', (1,.618,.131),.17,.12,7.57)
distant = surface('V5 · Range return', (1,.47,.11),.24,.32,3.12)
glass = surface('V5 · Outer element',(.967,.921,.825),.012,.0,transmission=1.)
coat = glass.node_tree.nodes.get('Principled BSDF')
coat.inputs['IOR'].default_value = 1.33
coat.inputs['Thin Film Thickness'].default_value = 476.
coat.inputs['Coat Weight'].default_value = .13
coat.inputs['Coat Roughness'].default_value = .035
iris = surface('V5 · Tinted stop',(.012,.0026,.0012),.24,.73)
nitride = surface('V5 · Coated pickup',(.655,.623,.742),.015,.0,transmission=1.)
nitride.node_tree.nodes.get('Principled BSDF').inputs['IOR'].default_value=1.23
violet = surface('V5 · Nitride',(.004,.003,.013),.118,.77)
olive = surface('V5 · Anti-reflection',(.027,.067,.065),.164,.65)
blacking = surface('V5 · Mesh back',(.003,.002,.002),.93)
graphite = surface('V5 · Carbon',(.016,.016,.018),.48,.22)
cord = alloy('V5 · Lace',(.012,.014,.016),.69,.035)
thread = surface('V5 · Waxed thread',(.28,.245,.177),.73)
facing = surface('V5 · Bias tape',(.054,.060,.060),.72)
linen = surface('V5 · Stitch in shade',(.122,.098,.065),.66)


def fabric(name, base, frequency=196):
    """UV follows each pattern piece. Warp crosses weft with a finer rough nap."""
    mat = surface(name, base, .71)
    add,link,bs=network(mat)
    coords=add('TexCoord',-1580,70)
    unworn=coords.outputs['Object']
    uv=coords.outputs['UV']
    dirt=add('TexNoise',-1310,580,Vector=unworn,Scale=27,Detail=6,Roughness=.68)
    grain=add('TexNoise',-1320,-780,Vector=unworn,Scale=2480,Detail=2)
    weft=[]
    for i,axis in enumerate('XY'):
        wave=add('TexWave',-1300,140-390*i,Vector=uv,Scale=frequency,Distortion=.88,
                 **{'Detail Scale':4.6})
        wave.bands_direction=axis
        weft.append(wave.outputs[0])
    yarn=add('MixRGB',-920,-55,Fac=.89,Color1=weft[0],Color2=weft[1])
    yarn.blend_type='MULTIPLY'
    heights=add('MixRGB',-750,-371,Fac=.23,Color1=yarn.outputs[0],Color2=grain.outputs[0])
    bump=add('Bump',-355,-275,Strength=.57,Distance=.00054,Height=heights.outputs[0])
    link(bump.outputs['Normal'],bs.inputs['Normal'])
    # Visible broken weave at portrait resolution; not a screen-space noise
    # pass. A lower frequency fibre cloud survives the web texture mip chain.
    lint=add('TexNoise',-1030,870,Vector=unworn,Scale=428,Detail=2.6,Roughness=.77)
    fibre=add('MixRGB',-730,825,Fac=.44,Color1=dirt.outputs['Fac'],Color2=lint.outputs['Fac'])
    fleck = add('MixRGB',-730,450,Fac=.54,Color1=fibre.outputs[0],Color2=yarn.outputs[0])
    col = ramp(add,fleck.outputs[0],-389,500,
               [(.253,tuple(.18*c for c in base)),(.422,base),(.61,tuple(3.38*c for c in base)),
                (.726,tuple(5.17*c for c in base))])
    link(col,bs.inputs['Base Color'])
    bs.inputs['Sheen Weight'].default_value=.076
    bs.inputs['Sheen Tint'].default_value=(.18,.162,.13,1.)
    bs.inputs['Specular IOR Level'].default_value=.255
    return mat


canvas = fabric('V5 · Washed graphite sailcloth',(.046,.042,.035),112)
lining = fabric('V5 · Felt lining',(.069,.068,.055),123)
cowl = fabric('V5 · Carbon / bias wrap',(.018,.017,.014),107)
bias = fabric('V5 · Cotton facing',(.062,.057,.047),105)
strap = fabric('V5 · Webbing',(.039,.038,.032),76)


# Fine, sparse staining on glazed panels. Brighter edge chips are already
# provided by the metal tooling behind the glaze and the rolled trim.
for mat in [bone,chalk,grey,slate]:
    add,link,bs=network(mat)
    p=add('TexCoord',-1150,1280).outputs['Object']
    pits=add('TexNoise',-913,1280,Vector=p,Scale=205,Detail=5,Roughness=.74)
    stain=ramp(add,pits.outputs[0],-628,1290,
               [(.24,(.68,)*3),(.41,(.014,)*3),(.614,(.058,)*3),(.718,(.96,)*3)])
    col=bs.inputs['Base Color']
    tint=add('MixRGB',-350,1320,Fac=stain,Color1=col.links[0].from_socket,Color2=(.039,.022,.011,1))
    link(tint.outputs[0],col)
for mat in [signal,white,umber]:
    mat.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=.148


# Abrasion concentrates on exposed tool marks. A short, physical occlusion
# radius retains a little cutting oil at the inner shoulder of the vent,
# around the counterbores and along the pin interfaces.
for mat in (peat,satin,clad,steel,iron,bone,chalk,grey,slate):
    add,link,bs=network(mat)
    base=bs.inputs['Base Color']
    tint=base.links[0].from_socket
    if mat in (peat,clad,satin,iron):
        p=add('TexCoord',-1290,1710).outputs['Object']
        marks=add('TexNoise',-1050,1710,Vector=p,Scale=218,Detail=5,Roughness=.72)
        dirt=ramp(add,marks.outputs['Fac'],-740,1710,
                  [(.24,(.203,)*3),(.49,(.515,)*3),(.68,(.739,)*3),(.78,(.92,)*3)])
        mixer=add('MixRGB',-400,1710,Fac=.47,Color1=tint,Color2=dirt)
        mixer.blend_type='OVERLAY'
        tint=mixer.outputs[0]
    shadow=add('AmbientOcclusion',-614,2080,Distance=.016)
    shadow.samples=4
    factor=.46 if mat in (clad,peat,satin,iron,steel) else .225
    mix=add('MixRGB',-45,1380,Fac=factor,Color1=tint,Color2=shadow.outputs['AO'])
    mix.blend_type='MULTIPLY'
    link(mix.outputs[0],base)
