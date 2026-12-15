"""Surface finishes for the object, independent of the studio and the view."""
from sentinel_v4.finish import (surface, alloy, black, titan, nickel, gun,
                                rubber, brass, ink, dark)

shell = alloy('V6 | Bone ceramic', (.613, .577, .496), .394, .23, True)
ivory = alloy('V6 | Frosted enamel', (.659, .637, .574), .399, .19, True)
grey = alloy('V6 | Side glaze', (.388, .39, .387), .419, .239, True)
slate = alloy('V6 | Basalt ceramic', (.254, .256, .258), .458, .213, True)
graphite = alloy('V6 | Cast graphite', (.063, .071, .077), .417, .691)
smoke = alloy('V6 | Oxidised manganese', (.043, .048, .058), .383, .78)
bronze = alloy('V6 | Patinated bronze', (.119, .092, .068), .412, .711)
saddle = alloy('V6 | Dark bronze', (.063, .052, .042), .442, .766)
gold = alloy('V6 | Oiled brass', (.433, .288, .144), .309, .89)
ash = alloy('V6 | Warm nickel', (.305, .277, .226), .314, .888)
silver = alloy('V6 | Bright bevel', (.61, .542, .441), .239, .928)
copper = surface('V6 | Lacquered copper', (.225, .058, .013), .308, .758)
carbon = surface('V6 | Matte carbon', (.007, .009, .011), .571, .12)
gauze = surface('V6 | Inconel wire', (.282, .268, .225), .387, .738)
red = surface('V6 | Sealing wax', (.38, .036, .008), .52, .13)
orange = surface('V6 | Calibration ochre', (.722, .239, .012), .524, .14)
stencil = surface('V6 | Stencil oxide', (.094, .075, .052), .573, .24)
chalk = surface('V6 | Marking cream', (.652, .602, .503), .583, .198)
blackout = surface('V6 | Violet aperture', (.006, .003, .008), .196, .65)
ruby = surface('V6 | Inner baffle', (.044, .009, .006), .245, .63)
jade = surface('V6 | AR stop', (.012, .059, .046), .185, .67)
light = surface('V6 | Locator', (1., .328, .024), .23, .06, 2.54)
hot = surface('V6 | Amber cathode', (1., .632, .069), .143, .12, 9.19)
range_light = surface('V6 | Return', (.978, .504, .119), .263, .22, .84)
lens = surface('V6 | Coated crown glass', (.972, .927, .831), .016, .0, transmission=1.)
crystal = surface('V6 | Violet objective', (.732, .691, .789), .021, .0, transmission=1.)

for glass, ior, film in ((lens, 1.364, 456.), (crystal, 1.42, 334.)):
    bs = glass.node_tree.nodes.get('Principled BSDF')
    bs.inputs['IOR'].default_value = ior
    bs.inputs['Thin Film Thickness'].default_value = film
    bs.inputs['Coat Weight'].default_value = .143
    bs.inputs['Coat Roughness'].default_value = .021
    glass.diffuse_color = (.123, .186, .194, .11)
    glass['optical'] = True
