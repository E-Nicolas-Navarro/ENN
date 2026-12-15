"""Physical camera and a west-facing, late afternoon service court."""
import bpy
from math import radians
from mathutils import Vector as V, Matrix

from sentinel_v4 import parts as geo, finish as m
from .forms import HEIGHT, CY, K, FOCAL, WIDTH, MM, group, put, place


def area(name, pos, target, size, energy, color):
    data=bpy.data.lights.new(name,'AREA')
    data.shape='RECTANGLE'
    data.size,data.size_y=size
    data.energy=energy
    data.color=color
    obj=put(name,data)
    obj.location=pos
    obj.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler()
    return obj


def setup(scene):
    scene.render.engine='CYCLES'
    scene.cycles.samples=64
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=10
    scene.cycles.diffuse_bounces=3
    scene.cycles.glossy_bounces=5
    scene.cycles.transmission_bounces=8
    scene.cycles.sample_clamp_indirect=4.
    scene.render.resolution_x=1600
    scene.render.resolution_y=2000
    scene.render.resolution_percentage=100
    scene.render.filter_size=1.12
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Cloud cover')
    scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes['Background']
    sky.inputs['Color'].default_value=(.76,.797,.905,1.)
    sky.inputs['Strength'].default_value=.21
    group('10   |   Portrait / lights')
    photo=bpy.data.cameras.new('Sentinel · portrait lens')
    photo.sensor_fit='HORIZONTAL'
    photo.lens=photo.sensor_width*FOCAL/WIDTH
    cam=put('Camera · West window',photo)
    cam.location=(0.,-FOCAL*K*MM,(HEIGHT-CY)*K*MM)
    cam.rotation_euler=(radians(90),0.,0.)
    photo.dof.use_dof=True
    photo.dof.aperture_fstop=3.15
    photo.dof.focus_distance=(cam.location-place(890,642,428)*MM).length
    scene.camera=cam

    key=bpy.data.lights.new('Low winter sun','SUN')
    key.energy=6.36
    key.angle=radians(6.8)
    key.color=(1.,.765,.521)
    sun=put('Winter sun',key)
    sun.location=(-2,-1,1)
    sun.rotation_euler=V((1.54,1.,-.83)).to_track_quat('-Z','Y').to_euler()
    area('Sky portal',(-.8,-1.,.95),(0,-.1,0),(1.3,1.12),11,(.82,.91,1.))
    area('East wall',(.74,-.51,.38),(0,0,0),(.54,1.31),9.4,(.65,.78,1.))
    area('Coping',(.35,.52,1.38),(0,-.05,.06),(1.4,.9),28,(1.,.93,.82))
    area('Apron',(-.41,-.71,-.76),(0,-.1,-.11),(1.2,.56),3.1,(1.,.83,.66))

    # A narrow bounce reaches the temple bearing and the machined edges
    # under the cheek without lifting the whole lining to grey.
    area('Reflected skylight',(.23,-.69,-.127),(.072,-.087,-.106),
         (.12,.51),.55,(.92,.94,1.))
    area('Limestone bounce',(-.29,-.57,-.192),(-.147,-.15,-.144),
         (.33,.22),.43,(1.,.78,.55))

    cool=area('Hinge edge',(.178,-.241,.156),(.101,-.13,-.109),
              (.14,.09),.193,(.751,.84,1.))
    cool.data.diffuse_factor=.36

    group('11   |   Service court')
    shade=m.alloy('Set · Shadows',(.184,.198,.186),.75,.04)
    stucco=m.alloy('Set · Ecru cast concrete',(.467,.425,.349),.79,.02)
    panel=m.alloy('Set · Shuttering',(.216,.199,.179),.71,.04)
    glass=m.surface('Set · Glazing',(.146,.176,.179),.31,.59,.56)
    dark=m.surface('Set · Glazing in shadow',(.061,.075,.083),.43,.18)
    geo.box('Facade',(0,2960,0),(7200,120,4350),shade,3)
    for j in range(-4,5):
        x=432*j+155
        geo.box('Opening',(x,2820,10),(426,60,3370),dark if j%4==0 else glass,8)
        geo.box('Jamb',(x+206,2680,0),(42,298,3190),shade,4)
        geo.box('Casement',(x-178,2740,0),(11,140,2930),m.gun,2)
        geo.box('Cross bar',(x,2695,117),(373,64,38),m.black,4)
    for x in (-2010,-1058,-694,404,1622):
        geo.box('Pier',(x,2330,0),(196,590,3990),panel,11)
        geo.box('Lining',(x-94,2310,0),(9,610,4000),stucco,2)
    for z in (-770,497,1570):
        geo.box('Landing slab',(0,2340,z),(6600,810,181),stucco,6)
        geo.box('Soffit',(0,2270,z-128),(6590,648,74),shade,5)
        geo.box('Parapet',(0,2000,z+115),(6200,110,35),panel,3)
        geo.box('Railing',(0,2080,z+255),(6110,29,30),shade,4)
        for i in range(-7,8):
            geo.box('Standard',(i*346,2070,z+177),(21,26,164),m.gun,2)
    # Look down a slightly oblique walkway. The break in the foreground
    # slab and the shadow of the next bay keep the facade out of focus.
    swing=Matrix.Rotation(radians(-7.8),3,'Y') @ Matrix.Rotation(radians(14),3,'Z')
    for o in geo.current.objects:
        o.location=swing @ (o.location-V((0,2.41,0)))+V((0,2.41,.063))
        o.rotation_euler=swing.to_euler()
    wing=geo.box('Next bay',(-2350,1440,1260),(1560,940,2810),shade,13)
    wing.rotation_euler.y=radians(-10)
    # Mullioned bright bounce visible in the meniscus, outside the frame.
    bounce=m.surface('Set · Opposite arcade',(.54,.814,.855),.38,0.,1.4)
    amber=m.surface('Set · Reflected sun',(1.,.72,.34),.48,0.,4.1)
    for i in range(6):
        for j in range(2):
            card=geo.box('Arcade · reflection',(-1460,-1480+i*359,390+360*j-84*i),
                         (18,314,320),amber if i==2 else bounce,0)
            card.rotation_euler.x=radians(-13)
            card.visible_shadow=False
            card.visible_diffuse=False
            card.visible_camera=False
    bpy.context.view_layer.update()
