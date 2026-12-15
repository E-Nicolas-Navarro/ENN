"""Sentinel E in daylight. All fittings are in millimetres in the rest rig."""
from math import cos, exp, radians, sin, tau

import bpy
from mathutils import Vector as V

from . import finish as m
from .garment import hood, mantle
from .parts import FRONT, box, disc, frame, grid, group, panel, ring, strands


def material(code):
    return next(mat for mat in bpy.data.materials if mat.name.startswith(code + ' ·'))


def rivet(p, n, radius=4):
    disc('Field · counterbore', p, n, -2, .6, radius, m.black, .28)
    disc('Field · bolt', p, n, .4, 1.1, radius*.76, m.titan, .3)
    disc('Field · drive', p, n, 1, 1.34, radius*.42, m.dark, .05, 6)


def mask(scene):
    group('02   |   Split optical carrier')
    root = scene.objects['Head · rest pose']
    before = set(scene.objects)
    bone, grey, steel = material('E01'), material('E02'), material('E04')
    scene.objects['Optical deck'].active_material = m.black
    scene.objects['Silk-cut edge'].active_material = m.gun
    scene.objects['Raised brow / inner bevel'].active_material = m.black
    # Preserve both optical axes, the moving diaphragm and the front glass.
    # Stepped annuli expose more of the individual mechanisms than a flat visor.
    for x, z, size in [(52, 12, 1.), (-71, 10, .714)]:
        u, v, n = frame((.00228*x, -1, -.018))
        p = V((x, -206.75+.00114*x*x, z))
        for back, front, outer, bore, mat in [
            (0, 8, 60, 43, m.black), (4, 10, 52, 41, m.gun),
            (9, 11, 50, 49, m.nickel), (9, 12, 47, 39, m.black),
            (11, 12.5, 42, 41, m.brass), (11, 14, 40, 36, m.black),
        ]:
            ring('Field · lens step', p, n, back, front, outer*size, bore*size, mat, .48, 96)
        # Seat the focusing stop just under the dust shield, in front of
        # the old deep aperture. The exporter tracks these named surfaces.
        if x > 0:
            scene.objects['Iris · warm return'].name = 'Iris · rear stop'
            disc('Field · baffle', p, n, -2, -.8, 40, m.dark)
            for back,front,outer,bore,mat in [
                (-1,2,38,32,m.gun), (2,4,34,31,m.brass),
                (-1,2,30,24,m.black), (1,2.6,25,24,m.nickel),
                (-1,1,23,17,m.gun), (.5,2,19,17,m.brass),
            ]:
                ring('Field · aperture',p,n,back,front,outer,bore,mat,.3,96)
            ring('Iris · warm return',p,n,-.6,1,11,7,material('14'),.23,96)
        for j in range(6):
            a = tau*j/6+.28
            rivet(p + (u*cos(a)+v*sin(a))*56*size+n*8, n, 3.6*size)

    def shield(name, shape, mat, y, bolts, centre=8):
        def face(x, z):
            return V((x, y+.00118*x*x+.00025*(z-centre)**2, z))
        panel(name+' · gasket', lambda x,z: face(x,z)-FRONT*3, shape, m.rubber, 24, 6, bevel=2)
        panel(name, face, shape, mat, 9, 5, bevel=1.45, pitch=4)
        for x,z in bolts:
            rivet(face(x,z), frame((.00236*x,-1,.0005*(z-centre)))[2])
    shield('Brow saddle', [(-97,99),(52,99),(25,87),(-2,67),(-19,36),
           (-34,36),(-57,64),(-102,76)], grey, -224, [(-71,85),(8,86)])
    shield('Centre key', [(-55,86),(4,86),(-16,50),(-34,50)], m.black, -229, [])
    shield('Latch', [(-48,81),(-6,81),(-18,56),(-32,56)], steel, -232, [])
    for z in (20,27,34):
        box('Key lug',(-22,-222,z),(18,9,4),m.brass,1)
    shield('Nasal shield', [(-41,-36),(-29,-12),(-15,-12),(8,-49),(34,-60),
          (19,-89),(-6,-81),(-35,-82),(-56,-98),(-94,-59)], bone, -240, [(-65,-64)])
    shield('Lower socket', [(39,-62),(67,-63),(111,-40),(94,-71),(48,-101),(24,-91)],
           grey, -237, [(49,-80)])
    shield('Cheekbone', [(103,-68),(121,-42),(131,-11),(178,-2),(168,-39),(129,-62)],
           grey, -234, [(135,-36)])
    for x,z in [(89,63),(119,6),(105,-39)]:
        n = frame((.00228*x,-1,.0005*z))[2]
        p = V((x,-228+.00114*x*x,z))
        disc('Field · lug',p,n,-19,0,10,m.black,1)
        ring('Field · bearing race',p,n,0,1.4,8.7,6.3,steel)
        rivet(p,n,5)
    scene.objects['Bridge · keyed saddle'].active_material = m.black
    shield('Respirator', [(-45,-103),(-30,-88),(-3,-88),(44,-107),(39,-129),(-36,-129)],
           m.gun, -238, [(-30,-113),(27,-114)])
    shield('Intake', [(-27,-97),(-8,-97),(10,-108),(1,-124),(-14,-124)],
           m.black, -242, [])
    shield('Chin inset', [(-37,-219),(-27,-195),(24,-195),(38,-219),(25,-243),(-28,-243)],
           m.gun, -224, [(-26,-216),(26,-216)], -207)
    shield('Catch', [(-19,-207),(19,-207),(14,-245),(-14,-245)], grey, -227, [], -207)
    box('Catch · release',(0,-227,-228),(16,4,6),m.black,1)
    # Keep the fittings in head-local coordinates, including in the exploded study.
    for o in set(scene.objects)-before:
        o.parent = root


def neck():
    group('06   |   Cervical guides')
    for side in (-1,1):
        p = V((side*137,-126,-194))
        n = V((-side*.25,-.06,-1)).normalized()
        disc('Guide · chrome shaft',p,n,0,202,13,m.nickel,1)
        for a,b,r,mat in [(5,53,20,m.gun),(46,52,21,m.titan),(54,60,17,m.brass),
                          (109,120,18,m.brass),(120,128,21,m.titan),(128,215,23,m.gun)]:
            disc('Guide · sleeve',p,n,a,b,r,mat,.8)
        for i in range(6):
            disc('Guide · boot',p,n,132+i*8,137+i*8,25,m.rubber,1)
    for z in range(-375,-269,19):
        box('Spine · lamella',(-5,-129,z),(74,64,14),m.gun,3)
        box('Spine · leading edge',(-5,-161,z+3),(61,3,4),m.titan,1)


def sailcloth(scene):
    binding, thread = material('20'), material('21')
    for code, tone in [('18',.038), ('19',.022), ('20',.016)]:
        add, link, bs = m.network(material(code))
        noise = add('TexNoise', -1140, 750, Vector=add('TexCoord',-1410,750).outputs['Object'],
                    Scale=27, Detail=7, Roughness=.74)
        dye = m.ramp(add, noise.outputs['Fac'], -820, 780,
                     [(t, (value, value*.966, value*.94)) for t,value in
                      [(.28, tone*.31), (.51, tone), (.61, tone*1.85), (.74, tone*4.1)]])
        link(dye, bs.inputs['Base Color'])
    group('08   |   Hood fastenings')
    # Follow the same pattern as the original cloth, including the posed folds.
    def surface(u,v,offset):
        p = hood(u,v)
        normal = (hood(u+.0001,v)-p).cross(hood(u,v+.0001)-p).normalized()
        if normal.x < 0:
            normal.negate()
        return p+normal*offset, normal

    def tape(u,v):
        return surface(.662+.034*u-.008*v, .048+.37*v, 9)[0]
    grid('Hood · cinch', tape, 14, 64, binding, 4, uv_scale=(.06,.24))
    for u in (.09,.91):
        strands('Hood · cinch seam', [[tape(u,(k+t)/35) for t in (.08,.72)] for k in range(35)],.72,thread)
    p,n = surface(.678,.091,11)
    disc('Hood · stud',p,n,-6,3,10,m.black,1)
    ring('Hood · stud lip',p,n,2,4,9,6,m.titan,.35)
    p,n = surface(.719,.082,5)
    disc('Hood · eyelet',p,n,-5,0,11,m.black,.7)
    ring('Hood · eyelet lip',p,n,0,3,10,7,m.titan,.6)
    u,v,_ = frame(n)
    loop = [p+u*14*cos(tau*i/48)+v*(19*sin(tau*i/48)-16)+n*7 for i in range(49)]
    strands('Hood · wire pull',[loop],2.4,m.titan)
    for u in (.582,.732):
        line = [surface(u, .01+i*.004, 2)[0] for i in range(168)]
        strands('Hood · reinforced seam',[line],2.4,binding)
        stitches = [[surface(u+.004,.012+(i+t)*.011,2)[0] for t in (0,.62)] for i in range(60)]
        strands('Hood · topstitch', stitches,.72,thread)
    # Shape the visor as a single arch. Move the hems, hardware and stitches
    # with the shell; preserve the original grid indices for the cloth solver.
    bpy.context.view_layer.update()
    for ob in scene.objects:
        if not ob.name.startswith(('Hood','Bound face','Parallel welt','Dart','Hem','Nap')):
            continue
        world = ob.matrix_world
        local = world.inverted()
        points = ob.data.vertices if ob.type == 'MESH' else (p for s in ob.data.splines for p in s.points)
        for point in points:
            p = world @ point.co.xyz
            lift = max(0.,min(1.,(p.z-.04)/.18))
            p.z += .064*lift*exp(-((p.x+.056)/.186)**2)
            p.x += .065*lift*exp(-((p.x+.29)/.13)**2)
            point.co.xyz = local @ p
    group('08   |   Shoulder webbing')
    for side in (-1,1):
        def belt(u,v):
            a = .5+side*(.132+.036*(u-.5)-.036*v)
            b = .16+.829*v
            p = mantle(a,b)
            n = (mantle(a+.0001,b)-p).cross(mantle(a,b+.0001)-p).normalized()
            return p+n*(7+2*sin(u*3.14))
        grid('Webbing',belt,18,80,binding,8,uv_scale=(.105,.54))
        for u in (.06,.94):
            strands('Binding seam',[[belt(u,(i+t)/57) for t in (0,.7)] for i in range(57)],.85,thread)
        for v in (.6,.67,.84):
            strands('Keeper',[[belt(i/28,v) for i in range(29)]],6,m.rubber)


def patina():
    # Dark, irregular chips in the glaze, not noise in screen space.
    for code in ('E01','E02'):
        add, link, bs = m.network(material(code))
        base = bs.inputs['Base Color']
        pits = add('TexNoise', -880, 1160, Vector=add('TexCoord',-1210,1160).outputs['Object'],
                   Scale=158, Detail=4, Roughness=.62)
        wear = m.ramp(add, pits.outputs['Fac'], -560, 1160,
                      [(.36,(.42,)*3), (.52,(.02,)*3), (.658,(.05,)*3), (.716,(1,)*3)])
        mix = add('MixRGB', -250, 1100, Fac=wear, Color1=base.links[0].from_socket,
                  Color2=(.043,.036,.027,1))
        link(mix.outputs[0],base)


def courtyard(scene):
    # The old window slats still shade indirect rays even when invisible to camera.
    for o in scene.objects:
        if o.name.startswith(('Slat','Mullion','Return vent','Dust in light','High light',
                              'Cast upright','Rebate','Shaded reveal','Cill','Shed /')):
            o.hide_render = True
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .32
    for name,energy,color in [
        ('Winter sun', 6.4, (1,.795,.56)), ('Sky portal', 13, (.91,.94,1)),
        ('Blue wall', 22, (.70,.79,1)), ('Roof light', 52, (1,.9,.75)),
        ('Steel deck', 6, (.86,.92,1)),
    ]:
        light = scene.objects[name].data
        light.energy, light.color = energy, color
    sun = scene.objects['Winter sun']
    sun.data.angle = radians(6)
    sun.rotation_euler = V((1.52,1,-.72)).to_track_quat('-Z','Y').to_euler()
    group('11   |   Service courtyard')
    cement = m.alloy('Limestone',(.44,.417,.37),.78,.01)
    shade = m.alloy('Weathered concrete',(.13,.127,.12),.86,.02)
    glass = m.surface('Reflected sky',(.155,.178,.19),.33,.46,.37)
    box('Facade',(-900,2680,120),(7200,120,4200),shade,12)
    for j in range(-5,3):
        x = 617*j
        box('Glazing',(x,2530,0),(555,50,2940),glass,4)
        box('Frame',(x+276,2490,0),(34,110,2940),m.gun,4)
        box('Window bar',(x+60,2490,0),(17,85,2940),m.black,3)
    for x in (-2220,-1490,-355,640):
        box('Column',(x,2010,0),(208,480,3800),shade,7)
    for z in (-730,516):
        box('Lintel',(-870,2190,z),(6200,810,207),cement,6)
        box('Drip',(-870,1800,z-117),(6200,112,27),shade,2)
    scene.camera.data.dof.aperture_fstop = 2.4
    scene.camera.data.dof.focus_distance = (scene.camera.location -
        scene.objects['Optical meniscus'].matrix_world.translation).length
    scene.camera.rotation_euler.rotate_axis('Z',radians(4))


def dress(scene):
    assert 'Forehead · rolled edge' in scene.objects
    scene['sentinel_field'] = True
    mask(scene)
    neck()
    patina()
    sailcloth(scene)
    courtyard(scene)
    bpy.context.view_layer.update()
