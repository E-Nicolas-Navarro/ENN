"""Original Cycles finishes; no external bitmap textures."""
import bpy


def surface(name, rgb, rough=.4, metal=0., glow=0., transmission=0.):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb,1)
    if not mat.use_nodes:
        mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb,1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if glow:
        bs.inputs['Emission Color'].default_value = (*rgb,1)
        bs.inputs['Emission Strength'].default_value = glow
    if transmission:
        bs.inputs['Transmission Weight'].default_value = transmission
        bs.inputs['IOR'].default_value = 1.46
        bs.inputs['Thin Film Thickness'].default_value = 385
        bs.inputs['Thin Film IOR'].default_value = 1.32
    return mat


def network(mat):
    nt = mat.node_tree
    def add(kind, x, y, **params):
        node = nt.nodes.new("ShaderNode"+kind)
        node.location = (x,y)
        for slot,val in params.items():
            if isinstance(val,bpy.types.NodeSocket):
                nt.links.new(val,node.inputs[slot])
            else:
                node.inputs[slot].default_value = val
        return node
    return add, nt.links.new, nt.nodes.get("Principled BSDF")


def ramp(add, signal, x, y, colors):
    node = add('ValToRGB',x,y,Fac=signal)
    stops = node.color_ramp.elements
    for i,(t,rgb) in enumerate(colors):
        e = stops[i] if i<2 else stops.new(t)
        e.position = t
        e.color = (*rgb,1)
    return node.outputs[0]


def alloy(name, rgb, rough, metal, paint=False):
    mat = surface(name,rgb,rough,metal)
    add,connect,bs = network(mat)
    coord = add('TexCoord',-1300,0).outputs['Object']
    def noise(scale,y,detail):
        return add('TexNoise',-1050,y,Vector=coord,Scale=scale,Detail=detail,
                   Roughness=.68).outputs['Fac']
    tooth = noise(1450,-480,2)
    pores = noise(165,-80,5)
    base = noise(19,340,6)
    mottling = add('MixRGB',-805,390,Fac=.48,Color1=base,Color2=pores).outputs[0]
    color = ramp(add,mottling,-575,460,[
        (.28,tuple(v*.22 for v in rgb)),(.395,tuple(v*.78 for v in rgb)),
        (.59,tuple(v*1.08 for v in rgb)),(.71,tuple(v*1.26 for v in rgb))])
    if paint:
        # Chipped paint favours convex edges; broad faces retain quiet areas.
        edge = add('NewGeometry',-1100,810).outputs['Pointiness']
        wear = add('Math',-820,880)
        wear.operation='MULTIPLY_ADD'
        connect(edge,wear.inputs[0])
        wear.inputs[1].default_value=2.4
        wear.inputs[2].default_value=-1.20
        a = add('Math',-580,820)
        a.operation = 'ADD'
        connect(wear.outputs[0],a.inputs[0])
        connect(pores,a.inputs[1])
        amount = ramp(add,a.outputs[0],-360,840,[(.714,(0,0,0)),(.77,(1,1,1))])
        color = add('MixRGB',-110,660,Fac=amount,Color1=color,Color2=(.074,.06,.048,1)).outputs[0]
        bs.inputs['Coat Weight'].default_value=.12
        bs.inputs['Coat Roughness'].default_value=.32
    connect(color,bs.inputs['Base Color'])
    variation = add('MapRange',-525,0,Value=mottling,**{'From Min':.28,'From Max':.7,
                    'To Min':max(.06,rough-.13),'To Max':rough+.135})
    connect(variation.outputs[0],bs.inputs['Roughness'])
    bump = add('Bump',-345,-310,Height=tooth,Strength=.27,Distance=.00014)
    connect(bump.outputs['Normal'],bs.inputs['Normal'])
    return mat


ivory = alloy("01 · Dolomite / fired enamel",(.576,.516,.397),.41,.24,True)
sand = alloy("02 · Warm grey / ceramic",(.32,.289,.221),.44,.24,True)
black = alloy("03 · Hard anodized",(.018,.025,.031),.33,.72)
titan = alloy("04 · Washed titanium",(.26,.27,.269),.31,.9)
nickel = alloy("05 · Bright cut",(.56,.59,.6),.20,.96)
gun = alloy("06 · Phosphate",(.095,.111,.115),.38,.74)
rubber = alloy("07 · Elastomer",(.011,.012,.013),.58,.06)
brass = alloy("08 · Brass",(.40,.175,.042),.30,.85)
amber = alloy("09 · Ochre ID",(.92,.302,.022),.39,.22,True)
ink = surface("10 · Transfer / carbon",(.019,.022,.022),.55)
dark = surface("11 · Light trap",(.002,.004,.006),.6)
glass = surface("12 · Fluorite window",(.87,.963,.989),.036,0,transmission=1)
lens = surface("13 · Multi coated glass",(.007,.027,.037),.1,.56)
pilot = surface("14 · Powered iris", (1,.172,.012), .24,.15, 2.8)
core = surface("15 · Core", (1,.22,.024), .15,.1, 8)
coated = surface("16 · AR weather shield",(.866,.934,.99),.048,0,transmission=1)
coated.node_tree.nodes.get("Principled BSDF").inputs['IOR'].default_value=1.52


def portrait_detail():
    """Tune the existing E materials for the texel footprint of the live portrait.

    Called in the export process only. Reuse the original object/UV coordinates
    so grain, wear and threads agree in the main and alternate camera views.
    """
    def overlay(signal, amount):
        base = bs.inputs['Base Color']
        mix = add('MixRGB', 0, 0, Fac=amount, Color1=base.links[0].from_socket, Color2=signal)
        mix.blend_type = 'OVERLAY'
        connect(mix.outputs[0], base)

    for mat in bpy.data.materials:
        code = mat.name.split(' ')[0]
        if code not in ('E01', 'E02', 'E03', 'E04', 'E05', 'E06', '04', '05', '18', '19'):
            continue
        add, connect, bs = network(mat)
        nodes = mat.node_tree.nodes
        tooth = nodes['Noise Texture']
        if code in ('18', '19'):
            # The original fine nap averages out at portrait distance. Tint
            # individual warp and weft yarns as well as varying their height.
            tooth.inputs['Scale'].default_value = 545
            for wave in [n for n in nodes if n.type == 'TEX_WAVE']:
                wave.inputs['Scale'].default_value = 90 if wave.bands_direction == 'X' else 108
                wave.inputs['Distortion'].default_value = 4.1
                wave.inputs['Detail Scale'].default_value = 24
                overlay(wave.outputs['Fac'], .24)
            overlay(tooth.outputs['Fac'], .8)
        else:
            if code in ('E01', 'E02', 'E05'):
                # Fine pores in the glaze, separate from the broad mottling.
                tooth.inputs['Scale'].default_value = 630
                nodes['Noise Texture.001'].inputs['Scale'].default_value = 205
                overlay(tooth.outputs['Fac'], .49)
            else:
                # Stretch the machining grain along each part's local axes.
                tooth.inputs['Scale'].default_value = 490
                source = tooth.inputs['Vector'].links[0].from_socket
                brush = add('VectorMath', -1230, -500, Vector=source)
                brush.operation = 'MULTIPLY'
                brush.inputs[1].default_value = (.12, .25, 1.)
                connect(brush.outputs[0], tooth.inputs['Vector'])
                overlay(tooth.outputs['Fac'], .68)
