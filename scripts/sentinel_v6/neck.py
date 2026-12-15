"""Physical head gimbal, two telescoping outriggers and a low service collar.

Every bearing is in object dimensions. The demo rotates a *second* target
under the animator's control, so changing frame never overwrites a hand pose.
"""
from math import radians, tau

import bpy

from . import markings as paint, materials as m
from .machining import (MM, SIDES, V, X, Y, Z, bilateral, bolt_circle, bolts, die, disc,
                        group, lathe, line, p, plane, put, ring, rounded, side, sphere,
                        tube)
from .optics import arc

PIVOT = p(0.,-27.,-171.)
BASE = p(0.,-27.,-415.)
ROD, BARREL, BOOT = 137., 140., 21.
CONTROL = '00 • Girar cabeza'
DEMO = '01 • Recorrido'


def control(name, position, size, kind='PLAIN_AXES'):
    target = put(name, None)
    target.location = position*MM
    target.empty_display_type = kind
    target.empty_display_size = size*MM
    return target


def bind(parts, target):
    inverse = target.matrix_world.inverted()
    for o in parts:
        o.parent = target
        o.matrix_parent_inverse = inverse


def gimbal(scene):
    # Reorganise the workbench's collections without merging any parts.
    parts = tuple(scene.objects)
    children = tuple(scene.collection.children)
    head = group('01 | Cabeza')
    for c in children:
        head.children.link(c)
        scene.collection.children.unlink(c)
    group('00 | Control')
    ctl = control(CONTROL,PIVOT,204.,'CIRCLE')
    ctl.show_in_front = True
    ctl.color = (1.,.34,.023,1.)
    ctl.lock_location = ctl.lock_scale = (True,True,True)
    ctl['Giro'] = 'R Z / R X / R Y. Alt R para el centro.'
    demo = control(DEMO,V(),42.)
    demo.parent = ctl
    demo.hide_select = True
    bpy.context.view_layer.update()
    bind(parts,demo)
    return ctl,demo


def child(folder, name):
    c = group(name)
    folder.children.link(c)
    bpy.context.scene.collection.children.unlink(c)
    return c


def bearing(folder,head):
    c = child(folder,'13 | Articulación')
    # Moving bell and two clevises seat into the underside of the cranium.
    disc('Cervical • bell',PIVOT,Z,-14.,33.,89.,m.smoke,2.4,96)
    ring('Cervical • gasket',PIVOT,Z,-17.,-8.,90.5,77.,m.rubber,1.,96)
    ring('Cervical • knurled seat',PIVOT,Z,-19.,-14.,87.,75.,m.ash,.74,96)
    disc('Cervical • knuckle',PIVOT,Z,-34.,-8.,76.,m.black,2.3,80)
    ring('Cervical • joint band',PIVOT,Z,-31.,-20.,78.,73.,m.bronze,.95,96)
    ring('Cervical • bright edge',PIVOT,Z,-29.,-27.,78.7,75.,m.ash,.32,96)
    bolt_circle(PIVOT-Z*19.,-Z,81.,14,2.84,m.graphite)
    for s in SIDES:
        n = X*s
        at = upper(s)
        disc('Cervical • fork '+side(s),at,n,-57.,1.,18.86,m.smoke,1.83,48)
        disc('Cervical • lock '+side(s),at,n,1.,18.,15.74,m.black,1.19,48)
        ring('Cervical • bearing',at,n,13.,19.,13.,8.1,m.ash,.71,48)
        disc('Cervical • adjuster',at,n,15.,19.1,8.,m.bronze,.35,8)
        disc('Cervical • slot',at,n,18.,19.2,4.13,m.dark,0.,6)
        arm = plane(p(92.,-34.,-153.),X).other(s)
        outline = [(-51,18),(-20,23),(28,19),(42,-12),
                   (16,-32),(-13,-32),(-49,-18)]
        die('Cervical • shoulder '+side(s),arm,outline,m.graphite,34.,8.,2.)
        bolts(arm,[(25,2,4.),(8,-19,3.7)],m.black)
    bind(tuple(c.objects),head)
    for o in c.objects:
        o['joint'] = True


def pedestal(folder):
    child(folder,'14 | Apoyo')
    lathe('Base • plinth',BASE,Z,[(-9,146),(-8,155),(-4,156),(1,156),(1,151),
          (6,151),(12,161),(26,161),(33,155),(33,129),(-9,129)],m.black,1.4,128)
    disc('Base • back',BASE,Z,-7.,28.,139.,m.smoke,1.7,96)
    disc('Base • foot',BASE,Z,-11.,-6.,137.,m.rubber,1.3,96)
    ring('Base • lower band',BASE,Z,4.,8.,155.,146.,m.ash,.7,128)
    ring('Base • rubber strip',BASE,Z,13.,17.,162.,155.,m.saddle,.88,128)
    ring('Base • indexing strip',BASE,Z,18.6,20.,161.5,156.,m.ash,.21,128)
    ring('Base • bearing surface',BASE,Z,29.,34.,153.,128.,m.graphite,.68,112)
    disc('Base • inset',BASE,Z,26.,30.,127.,m.black,1.,96)
    bolt_circle(BASE+Z*34.,Z,143.,16,4.,m.ash,.196)
    ring('Base • lower ring',BASE,Z,-12.,-9.,124.,72.,m.smoke,.51,96)
    bolt_circle(BASE-Z*12.,-Z,112.,12,3.,m.titan)
    disc('Base • isolator',BASE,Z,-12.,-9.,55.,m.black,1.)
    for i in range(6):
        a = -tau/4+tau*(i+.5)/6.
        arc('Base • cover',BASE,Z,a-.457,a+.457,156.,164.,20.8,30.3,
            m.graphite if i%3 else m.bronze)
    for s in SIDES:
        at = lower(s)
        disc('Base • trunnion',at,Z,-21.,-1.,25.,m.smoke,1.31)
        ring('Base • end stop',at,Z,-4.,1.,25.7,15.,m.ash,.84)
        bolt_circle(at+Z*1.,Z,21.6,8,2.3,m.black)
        sphere('Base • spherical seat',at,(16.1,16.1,16.1),m.graphite)
    # Small recessed registration marks in the upper plate of the stand.
    top = plane(BASE+Z*30.,Z,Y)
    paint.serial(top,-16.,-112.,32.,6.7,m.ash,141)
    for s in SIDES:
        paint.tally(top,s*24.-5,-114.,3,9.,2.28)


def spindle(folder):
    child(folder,'15 | Columna')
    # The stationary stack stops short of the moving bell. A concentric
    # ball, centred on the true pivot, fills the socket during inclination.
    sphere('Stem • ball',PIVOT,(63.,63.,63.),m.graphite)
    disc('Stem • spindle',BASE,Z,24.,193.,48.,m.black,2.,80)
    ring('Stem • foundation',BASE,Z,29.,44.,84.,46.,m.smoke,1.34,96)
    ring('Stem • brass foot',BASE,Z,37.,46.,77.,52.,m.bronze,1.16,96)
    ring('Stem • bottom stop',BASE,Z,45.,58.,66.,45.,m.graphite,1.13,96)
    ring('Stem • fillet',BASE,Z,48.,52.,68.,64.,m.ash,.75,96)
    for i in range(9):
        h = 58.+i*13.71
        ring('Stem • bellows',BASE,Z,h,h+10.6,57.,47.,m.rubber,2.,64)
        ring('Stem • divider',BASE,Z,h+9.,h+14.,51.,44.,
             m.bronze if i==3 else m.smoke,.74,64)
    ring('Stem • cup',BASE,Z,179.,194.,56.,46.,m.saddle,1.15,96)
    ring('Stem • polished seat',BASE,Z,184.,188.,57.,51.,m.titan,.88,80)
    # Forward guide, behind the line of the nose and under the returning jaw.
    face = plane(p(0.,39.,-312.),p(0.,1.,-.094))
    yoke = bilateral([(27,82),(42,65),(42,31),(27,12),(27,-37),
                      (20,-47),(20,-62)])
    die('Stem • frontal guide',face.offset(-6.),yoke,m.black,31.,6.,1.86)
    cap = bilateral([(27,67),(39,56),(38,28),(23,9),(23,-32),(16,-44)])
    die('Stem • upper cap',face,cap,m.graphite,12.,6.,1.68,4.6,
        [rounded(bilateral([(19,50),(24,43),(24,31),(13,19)]),4.)],m.ash)
    for i in range(3):
        plate = [(x,z-21*i) for x,z in bilateral([(16,8),(16,-2),(12,-7)])]
        die('Stem • guide step',face.offset(2.+.3*i),plate,m.bronze,9.,2.5,.7)
        line('Stem • guide lip',face, [(-11,4.-21*i),(11,4.-21*i)],m.ash,.66,2.+.3*i)
    bolts(face,[(s*u,z,r) for s in SIDES for u,z,r in
                [(31,36,4.16),(19,10,2.95),(20,-28,2.68)]],m.black)
    for i in range(3):
        h = 26+i*7
        line('Stem • bus',face,[(-24,h),(24,h)],m.bronze if i==0 else m.smoke,2.21,-2.)
    # Full return circuit on the aft side, including separate cable cradles.
    back = plane(p(0.,-86.,-315.),Y)
    plate = bilateral([(17,67),(31,50),(33,-39),(21,-57)])
    die('Stem • rear spine',back,plate,m.graphite,20.,6.,1.55,5.)
    bolts(back,[(s*23,z,3.61) for z in (-29,36) for s in SIDES],m.black)
    for i in range(7):
        z = 39.-12.*i
        plate = [(-14,z),(14,z),(12,z-8),(-12,z-8)]
        die('Stem • heat sink',back.offset(5.),plate,m.smoke,8.,1.56,.71,4.,rim=m.ash)
    for s in SIDES:
        tube('Stem • return '+side(s), [
            p(s*79,-84,-380),p(s*77,-90,-350),p(s*61,-87,-304),
            p(s*51,-76,-269),p(s*46,-54,-242),p(s*33,-41,-227)],
            8.32,m.black,4.63,m.graphite)
        tube('Stem • feed '+side(s), [
            p(s*94,-54,-380),p(s*95,-56,-361),p(s*83,-52,-342),
            p(s*63,-54,-306),p(s*51,-60,-271),p(s*32,-45,-236)],5.75,m.saddle)
        tube('Stem • loom '+side(s), [
            p(s*48,48,-387),p(s*48,45,-351),p(s*45,34,-319),
            p(s*47,25,-282),p(s*42,20,-255),p(s*19,1,-224)],
            6.77,m.black,3.2,m.smoke)
        for x,y in ((79,-84),(94,-54)):
            at = p(s*x,y,-385)
            disc('Stem • sleeve',at,Z,-7.,11.,12.5,m.smoke,.67,36)
            ring('Stem • press ferrule',at,Z,8.,14.,13.,8.,m.bronze,.71,36)


def lower(s):
    return p(68.*s,74.,-374.)


def upper(s):
    return p(116.*s,4.,-177.)


def follow(name, origin, opposite, n, reverse):
    follower = control(name,V(),54.,'SINGLE_ARROW')
    follower.rotation_mode = 'QUATERNION'
    follower.rotation_quaternion = n.to_track_quat('Z','Y')
    follower.constraints.new('COPY_LOCATION').target = origin
    aim = follower.constraints.new('DAMPED_TRACK')
    aim.target = opposite
    aim.track_axis = 'TRACK_NEGATIVE_Z' if reverse else 'TRACK_Z'
    return follower


def hydraulic(folder, head, s):
    label = side(s)
    c = child(folder,'16 | Pistón '+label)
    name = 'Piston '+label
    a,b = lower(s),upper(s)
    n = (b-a).normalized()
    foot = control(name+' • foot',a,14.,'SPHERE')
    socket = control(name+' • socket',b,15.,'SPHERE')
    bind([socket],head)
    rod = follow(name+' • rod',foot,socket,n,False)
    barrel = follow(name+' • barrel',socket,foot,n,True)
    foot['limits_mm'] = [BOOT,ROD,BARREL]
    # The rest matrices of both followers already include their constraints.
    bpy.context.view_layer.update()
    shaft = disc(name+' • polished ram',a,n,12.,ROD,7.48,m.nickel,.67,48)
    shaft['chrome'] = True
    disc(name+' • piston boot',a,n,3.,17.,13.8,m.black,.92,48)
    ring(name+' • bronze sleeve',a,n,10.,17.,14.2,11.7,m.gold,.79,48)
    ring(name+' • lower collar',a,n,17.,BOOT,12.,7.42,m.titan,.5,48)
    rods = {o for o in c.objects if o.type=='MESH'}
    lathe(name+' • barrel shell', b,n,[(-136.,13.4),(-132.,15.1),(-65.,15.1),
          (-59.,13.8),(-59.,7.92),(-136.,7.92)],m.gun,.94,56)
    ring(name+' • oil seal',b,n,-BARREL,-131.,12.7,7.68,m.rubber,.87,48)
    ring(name+' • upper seal',b,n,-75.,-23.,13.6,7.81,m.black,.94,48)
    for depth,length,r,material in [
        (137.,9.,15.91,m.gold),(129.,4.,15.8,m.saddle),(126.,1.5,15.45,m.ash),
        (84.,5.,16.2,m.saddle),(78.,11.,16.91,m.gold),(68.,4.,16.57,m.smoke)]:
        ring(name+' • gland',b,n,-depth,length-depth,r,10.2,material,.64,48)
    for i in range(8):
        pos = -64.+i*4.73
        ring(name+' • bellows',b,n,pos,pos+3.88,16.12,12.,
             m.rubber if 0<i<7 else m.graphite,.99,48)
    disc(name+' • upper cup',b,n,-34.,-9.,16.84,m.black,1.44,56)
    ring(name+' • brass retainer',b,n,-32.,-27.,17.28,16.13,m.bronze,.77,48)
    sphere(name+' • spherical bush',b,(19.1,19.1,19.1),m.graphite)
    sleeves = {o for o in c.objects if o.type=='MESH'}-rods
    bind(rods,rod)
    bind(sleeves,barrel)
    for obj in rods | sleeves:
        obj['actuator'] = (0 if s<0 else 2)+int(obj in sleeves)


def motion(scene, ctl, demo):
    scene.frame_start,scene.frame_end = 1,192
    scene.render.fps = 24
    # Neutral is not an oblique presentation pose. The static mesh and the
    # neutral assembly have identical vertex coordinates in world space.
    samples = [
        (1,0,0,0), (13,0,0,0), (45,-3.5,-1.67,-21.), (55,-2.,-1.46,-23.),
        (68,-1.65,-1.49,-23.), (89,4.1,.21,-4.2), (121,2.,1.54,22.9),
        (138,.4,1.52,22.4), (150,-4.,1.11,19.4), (184,0,0,0), (193,0,0,0)]
    for frame,x,y,z in samples:
        demo.rotation_euler = tuple(radians(t) for t in (x,y,z))
        demo.keyframe_insert('rotation_euler',frame=frame,group='Giro de prueba')
    demo.animation_data.action.name = 'V6 | Límites de inspección'
    for frame,name in [(1,'Frente'),(55,'Izquierda'),(121,'Derecha'),(184,'Frente')]:
        scene.timeline_markers.new(name,frame=frame)
    scene.frame_set(1)
    ctl.select_set(True)
    bpy.context.view_layer.objects.active = ctl
    instructions = bpy.data.texts.new('00 • Sentinel V6')
    instructions.write(
        'SENTINEL   04  /  V6     —    1 mm en taller, 1 m en escena.\n'
        'Frente real: cuadro 1 y Numpad 1. Orbitar: botón medio.\n'
        'Seleccioná 00 • Girar cabeza (selección inicial). R Z gira, R X inclina, Alt R centra.\n'
        'Barra espaciadora: giro de prueba, 8 s. Shift + Flecha izquierda: volver al inicio.\n'
        'Ocultá 02 | Cuello para aislar el cabezal. 01 | Cabeza tiene las piezas por conjuntos.\n'
        'Shift + Alt + Z: superposiciones de la vista.\n'
        'F12: estudio frontal, Cycles. No hay láminas de referencia ni texturas proyectadas.\n')


def build():
    scene = bpy.context.scene
    ctl,demo = gimbal(scene)
    folder = group('02 | Cuello')
    bearing(folder,demo)
    pedestal(folder)
    spindle(folder)
    for s in SIDES:
        hydraulic(folder,demo,s)
    motion(scene,ctl,demo)
    scene['articulated'] = True
