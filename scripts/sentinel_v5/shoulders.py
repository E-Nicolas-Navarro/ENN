"""Load bearing frame, neck castings and the paired dampers."""
import bpy
from mathutils import Vector as V

from sentinel_v4 import parts as geo, finish as m
from . import finish as f
from .forms import (K, Z, place, plane, inset, group, carry, disc, ring, press,
                    seal, fasten, pipe, turn, barcode)


# All dimensions are measured along the telescoping axis. The 103.4 mm
# shaft remains inside the bore even at full extension, and its tip stops
# short of the upper gland even at full compression.
SHAFT_END = 188
BOOT_END = 28
GLAND = 98


def anchor(name, pos, parent):
    target=geo.put(name,None)
    target.empty_display_type='SPHERE'
    target.empty_display_size=.012
    target.location=pos*geo.MM
    target.parent=parent
    target.matrix_parent_inverse=parent.matrix_world.inverted()
    return target


def follower(name, pos, opposite, axis, negative=False):
    # Track in world space so rotation of the head doesn't twist the
    # cylinder with respect to the shaft. Neither part inherits scale.
    o=geo.put(name,None)
    o.empty_display_type='SINGLE_ARROW'
    o.empty_display_size=.049
    o.rotation_mode='QUATERNION'
    o.rotation_quaternion=axis.to_track_quat('Z','Y')
    o.constraints.new('COPY_LOCATION').target=pos
    aim=o.constraints.new('DAMPED_TRACK')
    aim.target=opposite
    aim.track_axis='TRACK_NEGATIVE_Z' if negative else 'TRACK_Z'
    return o


def damper(side,lo,hi,shoulder,head):
    name='Damper '+side
    parts=group('05p  |   '+name)
    a,b=place(*lo),place(*hi)
    axis=(b-a).normalized()
    length=(b-a).length/K
    base=anchor(name+' · foot',a,shoulder)
    joint=anchor(name+' · socket',b,head)
    rod=follower(name+' · rod',base,joint,axis)
    cylinder=follower(name+' · casing',joint,base,axis,True)
    base['travel']=[x*K*geo.MM for x in (BOOT_END,GLAND,SHAFT_END)]
    # The two rig controls must be evaluated before taking their inverse
    # bind matrices, or subsequent turns will rotate around the origin.
    bpy.context.view_layer.update()
    shaft=carry(disc('Damper · chrome rod',a,axis,0,SHAFT_END,14,m.nickel,1.6))
    shaft['chrome']=True
    carry(disc('Damper · boot',a,axis,-14,24,26,f.iron,2))
    for z in (17,BOOT_END-5):
        ring('Damper · lower collar',a,axis,z,z+5,24.5,13.8,f.bronze)
    moving=set(parts.objects)
    carry(turn('Damper · barrel',a,axis,[(103,26),(117,30),(254,30),(258,26),
         (258,14.5),(103,14.5)],f.steel,1.7))
    for z,mat,r,h in [(GLAND,m.black,23,6),(104,f.bronze,31,13),(117,f.iron,31,7),
                      (239,f.iron,31,7),(246,f.bronze,32,21),(267,m.black,31,9)]:
        carry(ring('Damper · gland',a,axis,z,z+h,r,14.55,mat,1.3))
    for z in (106,114,243,250,263):
        ring('Damper · gland groove',a,axis,z,z+1.4,32.4,30,f.peat,.31)
    carry(disc('Damper · bellows core',a,axis,274,length-6,26,m.rubber))
    for i in range(12):
        z=279+7.2*i
        ring('Damper · bellows',a,axis,z,z+6,32,24,f.iron if i in (0,11) else m.black,1.74)
    carry(disc('Damper · upper bush',b,axis,-68,-9,38,m.black,2))
    ring('Damper · upper collar',b,axis,-41,-31,40,34,f.bronze,1.6)
    carry(geo.sphere('Damper · trunnion',b,(24,24,24),f.iron))
    socket=V((.23,-1,.12)).normalized()
    ring('Damper · trunnion lock',b,socket,38,46,19,13,f.steel)
    disc('Damper · trunnion insert',b,socket,39,46,13,m.black,1,12)
    for o in parts.objects:
        if o.type!='MESH':
            continue
        target=rod if o in moving else cylinder
        o.parent=target
        o.matrix_parent_inverse=target.matrix_world.inverted()
        o['actuator']=(0 if side=='L' else 2)+int(target==cylinder)


def stem():
    group('05   |   Neck and bearing')
    p=place(987,1444,42)
    carry(disc('Spindle',p,Z,-59,443,148,f.iron,5))
    for i in range(11):
        t=i*31
        carry(ring('Spindle · joint',p,Z,t,t+23,179,141,m.black if i%2 else f.peat,3.6))
        ring('Spindle · cap',p,Z,t+6,t+11,181,172,f.steel)
    d=plane(989,1274,232,.18,-.13)
    cover=[(856,1144),(1024,1055),(1103,1101),(1092,1250),
           (1045,1312),(948,1317),(895,1265)]
    press('Yoke · shield',cover,d,f.peat,54,15,5)
    fasten(d,[(1071,1154,11),(1076,1226,9),(911,1235,10),(952,1263,6)],f.steel)
    press('Yoke · inner seat',[(883,1156),(1047,1107),(1061,1195),(1031,1243),(941,1244)],
          inset(d,13),f.iron,32,13,4)
    seal('Yoke · step',inset(d,18),[(899,1186),(942,1236),(1027,1234),(1044,1213)],
         f.steel,2.,False)
    press('Yoke · rubber pad',[(910,1176),(1035,1153),(1024,1201),(940,1206)],
          inset(d,26),m.rubber,15,8,2)
    press('Yoke · lower link',[(915,1278),(954,1298),(1042,1286),
          (1083,1257),(1057,1417),(950,1446)],inset(d,-21),f.iron,58,13,4)
    for i in range(3):
        y=1300+42*i
        press('Trachea · link',[(960,y),(1034,y-4),(1022,y+28),(965,y+31)],
              inset(d,5),f.steel,29,8,3.3)
    for x in [925,1047]:
        seal('Yoke · upright',inset(d,2),[(x,1293),(x+19,1400)],f.tin,6,False)
    for path,r,mat in [
            ([(1251,894,151),(1277,998,133),(1201,1187,157),(1189,1291,139),(1238,1385,95)],14,f.iron),
            ([(1274,823,114),(1307,940,84),(1297,1076,103),(1277,1171,98),(1311,1307,62)],17,m.black),
            ([(712,1079,112),(747,1199,131),(719,1305,114),(708,1411,51)],18,f.iron),
            ([(1073,1065,194),(1102,1148,214),(1111,1225,200),(1089,1355,191)],9,f.steel)]:
        carry(pipe('Loom · sleeved',path,r,m.rubber,3.7,mat))
        for a,b in [(path[0],path[1]),(path[-1],path[-2])]:
            p=place(*a)
            n=(place(*b)-p).normalized()
            carry(disc('Loom · socket',p,n,-27,36,r+7,m.black,2))
            ring('Loom · boot',p,n,34,49,r+6,r-1,f.bronze,1.3)
    # Clavicle harness and thrust races disappear into the collar.
    q=place(975,1485,34)
    carry(disc('Atlas · foundation',q,Z,-140,65,348,m.black,6))
    carry(ring('Atlas · thrust bearing',q,Z,61,113,306,215,f.steel,6))
    ring('Atlas · gasket',q,Z,113,128,269,218,m.rubber,3)
    bear=plane(804,1401,339,.19,.24)
    press('Atlas · front cuff',[(700,1340),(763,1362),(879,1388),(900,1454),(734,1456)],
           bear,f.steel,36,20,4)
    fasten(bear,[(838,1411,12)],f.tin)


def build(shoulder,head):
    damper('L',(883,1416,261),(808,1037,156),shoulder,head)
    damper('R',(1092,1399,251),(1196,996,146),shoulder,head)
    stem()
    group('06   |   Shoulders')
    carry(geo.sphere('Core',place(1022,1814,-45),(407,179,284),m.black))
    for x,y,z,n in [(445,1547,-13,(-.82,-.55,0)),(1741,1446,46,(.816,-.57,.061))]:
        p=place(x,y,z)
        n=V(n).normalized()
        carry(disc('Shoulder · cap',p,n,-216,82,169,f.iron,4))
        for j in range(5):
            carry(ring('Shoulder · collar',p,n,-50+26*j,-36+26*j,191,171,m.black if j%2 else f.steel,3.6))
    rim=plane(1872,1510,187,-.36,.05)
    press('Shoulder · shell',[(1758,1725),(1776,1501),(1858,1356),(2075,1231),
          (2208,1307),(2284,1738),(2023,1861)],rim,f.grey,46,66,7.4,16)
    barcode(rim,1948,1396,83,21,-.55,.28)
    press('Shoulder · far shell',[(108,1813),(219,1458),(329,1369),(434,1362),
          (361,1669),(324,1892)],plane(312,1491,169,.8,.1),f.bone,70,67,8,16)
