"""Cranium, separated optical saddles and the upper half of the mask."""
from math import cos, sin, sqrt, tau
from mathutils import Vector as V

from sentinel_v4 import finish as m, parts as geo
from sentinel_v4.decals import MARK
from . import finish as f
from .forms import (K, curve, place, plane, inset, group, carry, grid, disc,
                    ring, plate, press, circle, seal, mark, fasten, edge, scuff, barcode)


def dome(x,y):
    # Spherical crown flattens a little at the hairline. Continue tangent
    # through the side lip so the outside bevel never folds back on itself.
    q=1-((x-933)/432)**2-((y-637)/540)**2
    return 20+402*(sqrt(q) if q>.075 else .274+(q-.075)/.548)


def chassis():
    group('01   |   Magnesium chassis')
    # Transverse sections: height, centre line, half breadth, orbital floor,
    # rear vault and position of the parting line. The chin recedes on the
    # far side, rather than using one continuously scaled sphere.
    sections=list(map(V,[(153,939,21,10),(171,933,125,64),(221,932,221,116),
        (302,932,291,142),(425,936,354,178),(555,938,388,193),
        (664,937,386,182),(747,940,375,183),(818,944,352,178),
        (902,942,331,168),(985,933,291,166),(1052,912,253,148),
        (1118,884,184,141),(1176,866,111,95),(1185,864,20,20)]))
    rear=[12,130,216,292,378,407,419,419,408,399,370,328,238,85,20]
    split=[0,0,0,0,0,0,0,5,11,25,33,57,94,146,162]
    def vault(u,v):
        y,cx,width,front=curve(sections,v)
        t=u*tau
        depth=curve(split,v)+cos(t)*(front if cos(t)>0 else curve(rear,v))
        return place(cx+sin(t)*width,y,depth)
    carry(grid('Skull · vault',vault,104,88,m.black,4,True,True))

    # The broad uninterrupted arch behind all forehead joints forms the
    # reveal at the two metal-to-ceramic steps.
    plate('Skull · brow rail',[(540,618),(537,536),(565,431),(628,322),(688,255),
          (810,185),(963,170),(1106,236),(1214,365),(1233,494),(1136,486),
          (1034,554),(925,525),(815,568),(769,601),(655,620),(570,599)],
          inset(dome,-30),f.iron,47,15,3,13)
    # A full occipital half and cheek carriers support the ear pivots from behind.
    plate('Skull · temporal support',[(1040,365),(1174,369),(1255,425),(1308,519),
          (1324,682),(1300,829),(1257,948),(1178,1004),(1066,991),(1075,852),
          (991,746),(1007,607)],plane(1123,664,205,-.49,-.09),m.black,108,31,5)
    plate('Skull · far return',[(543,561),(628,534),(752,669),(740,971),
          (647,938),(580,824),(552,732)],plane(618,693,177,.88,-.08),f.iron,45,26,3)
    for x,y,d,r in [(1210,543,202,89),(1206,885,238,64)]:
        p,n=place(x,y,d),V((.77,-.622,-.14)).normalized()
        carry(disc('Temple · boss',p,n,-114,-13,r,m.black,4))
        carry(ring('Temple · bearing',p,n,-14,4,r*.85,r*.61,f.iron,2.2))
        ring('Temple · bright race',p,n,4,6,r*.83,r*.774,f.steel)
        disc('Temple · seal',p,n,-12,5,r*.594,m.rubber,2)
        ring('Temple · hub',p,n,1,7,r*.48,r*.39,f.peat)
        disc('Temple · centre',p,n,4,9,r*.36,f.iron,1.4)
        disc('Temple · hex',p,n,8.9,9.4,r*.16,m.dark,0,6)
        u,v,n=geo.frame(n)
        for j in range(8):
            a=tau*j/8
            q=p+K*((u*cos(a)+v*sin(a))*.704*r+n*4.05)
            disc('Temple · screw',q,n,0,1.25,4,f.steel if j==4 else m.black,.35,8)


def brow():
    group('01a  |   Enamel crown')
    main=[(565,567),(552,529),(585,390),(636,312),(710,244),(762,221),
        (694,291),(664,333),(673,348),(802,324),(879,211),(988,207),
        (927,341),(950,380),(928,434),(912,504),(793,546),
        (754,493),(687,506),(650,577)]
    port=[(565,567),(548,602),(548,678),(539,621),(535,547),(554,455),
          (592,363),(639,304),(728,226),(674,287),(640,313),(588,391),(555,528)]
    side=[(990,207),(1096,252),(1137,315),(1169,372),(1134,406),(1142,443),
          (1162,466),(1036,529),(927,504),(915,504),(931,434),(953,380),(930,341)]
    press('Crown · principal',main,dome,f.bone,20,12,3.5,10,rim=f.grey)
    plate('Crown · port',port,dome,f.grey,21,6,2,8)
    press('Crown · 04',side,dome,f.slate,19,10,3.15,10,rim=f.steel)
    seal('Crown · swept rim',dome,[(566,559),(641,564),(667,521),(682,500)],f.steel,.52,False,1.2)
    seal('Crown · swept rim',dome,[(768,499),(797,532),(913,490),(944,491),
        (1038,515),(1148,463)],f.peat,.56,False,1.3)
    seal('Crown · lower rebate',dome,[(611,542),(619,562),(634,563)],f.umber,.44,False)
    # The dorsal latch lies in a genuine notch between the two lobes.
    top=inset(dome,-7)
    plate('Latch · cover',[(740,207),(829,170),(917,173),(804,323),(657,348),(663,306)],
          top,f.iron,14,11,2.3)
    plate('Latch · catch',[(691,313),(799,293),(794,322),(674,345)],inset(top,12),
          f.steel,6,4,1.3)
    plate('Latch · keeper',[(718,294),(769,284),(766,295),(713,305)],inset(top,18),
          f.tin,8,2,1.4,6,live=False)
    seal('Latch · bale',inset(top,17),[(680,335),(691,313),(788,294),(796,311)],
         f.tin,2.6,False,1.7)
    fasten(dome,[(565,472,10),(636,541,9),(802,509,10),(911,398,12),
                 (952,350,8),(1105,420,11),(1128,454,7)],f.steel)
    press('Brow · locking tab',[(675,512),(681,493),(750,480),(767,505)],
          inset(dome,6),f.chalk,12,3,1.4,6)
    fasten(inset(dome,6),[(691,501,3),(746,491,3)])
    plate('Brow · view slit',[(662,562),(678,523),(759,508),(772,528),(761,546)],
          plane(723,537,360,.53,.01),m.black,33,9,1.8)
    plate('Brow · slot lip',[(680,546),(690,524),(764,513),(758,536)],
          plane(722,530,372,.5,.01),f.steel,16,5,1.45)
    plate('Brow · slot',[(698,536),(700,525),(754,517),(751,528)],
          plane(722,530,377,.5,.01),m.dark,6,1.8,.65)
    seal('Brow · inner bar',plane(722,530,380,.5,.01),[(701,531),(748,524)],f.bronze,1.72,False)

    group('07   |   Transfers / crown')
    for part in MARK:
        mark('Transfer · ENN',dome,[(655+.216*x-.036*y,420-.048*x+.326*y) for x,y in part],m.ink)
    barcode(dome,782,401,87,20,-.20,.045)
    # Two bridges in the zero and the split leg of the four.
    for shape in [
        [(0,0),(6,0),(6,4),(4,4),(4,16),(6,16),(6,20),(0,20)],
        [(7,0),(13,0),(13,20),(7,20),(7,16),(9,16),(9,4),(7,4)],
        [(16,5),(25,5),(25,9),(21,9),(27,20),(23,20),(16,8)],
        [(26,0),(30,0),(30,5),(32,5),(32,9),(30,9),(30,19),(26,12)]]:
        mark('Transfer · 04',dome,[(983+1.93*x-.358*y,446-.404*x-2.05*y) for x,y in shape],m.ink)
    for i in range(3):
        x,y=784+i*13,457-i*2.52
        mark('Transfer · echelon',dome,[(x,y),(x+7,y-1),(x+16,y-29),(x+9,y-27)],m.ink)
        x,y=998+i*16.6,496-5.1*i
        mark('Transfer · tally',dome,[(x,y),(x+9,y-3),(x+17,y-36),(x+8,y-34)],f.signal)
    mark('Transfer · datum',dome,[(623,333),(639,327),(610,406),(595,496),(579,501),(594,409)],
         f.signal,1.3)
    for i in range(2):
        y=509+8*i
        mark('Transfer · datum',dome,[(579,y),(594,y-3),(594,y+2.5),(579,y+5.5)],f.signal)
    scuff(dome,[(887,273,1.63,39),(911,476,2.47,43),(865,506,-.69,30),
          (753,362,-.87,41),(682,360,-1.04,22),(1089,463,-1.8,41),
          (956,458,3.36,37),(609,528,1.37,24),(634,391,.5,21)])


def saddles():
    group('02   |   Optical rail / saddles')
    near=plane(895,642,365,.233,.007)
    far=plane(639,690,255,.73,.01)
    # Separate goggle wells; the clear ports extend behind the rolled rims.
    arch=[(752,601),(777,545),(929,503),(1036,529),(1074,664),(953,775),
          (842,762),(768,709)]
    plate('Survey · isolator',arch,inset(near,-16),m.rubber,70,13,2.5,
          holes=[circle(909,643,72,77)])
    plate('Survey · receiver',[(773,622),(799,558),(932,514),(1021,537),
          (1048,646),(1014,696),(951,746),(876,751),(809,720)],
          near,f.iron,18,19,2.25,9,[circle(912,644,70,76)])
    seal('Survey · frame',near,[(792,589),(806,559),(931,518),(1015,539),
        (1039,637),(1016,684)],m.gun,2.2,False)
    fasten(near,[(932,538,10),(1018,616,9),(981,628,9),(813,574,5)],f.steel)
    plate('Range · isolator',[(544,614),(569,558),(666,571),(758,637),
        (732,743),(650,812),(560,740)],inset(far,-12),m.rubber,37,12,2.4,9,[circle(662,689,39,48)])
    plate('Range · receiver',[(552,619),(571,579),(665,594),(727,660),
        (689,745),(638,782),(573,735)],far,f.iron,18,8,1.6,9,[circle(658,691,42,52)])
    fasten(far,[(593,596,9),(587,682,6),(594,722,8),(617,749,6)],f.steel)
    seal('Range · rim',far,[(563,637),(579,590),(612,593)],f.peat,2.,False)
    # Depth sensor window on the camera side.
    flank=plane(1119,558,369,-.427,.16)
    shape=[(1035,534),(1158,476),(1164,540),(1170,587),(1188,637),(1050,656)]
    slot=[(1062,544),(1144,503),(1126,538),(1068,571)]
    plate('Temple · pressure seal',shape,inset(flank,-13),m.black,55,13,3)
    press('Temple · clearance light',[(1039,536),(1155,479),(1160,547),
           (1165,585),(1186,634),(1053,652)],flank,f.slate,16,12,2.2,8,[edge(slot,10)])
    plate('Temple · light shield',slot,inset(flank,-5),f.ruby,10,10,1.2,5,live=False)
    plate('Temple · luminous insert',[(1072,545),(1134,514),(1123,537),(1078,560)],
          inset(flank,-1),f.orange,6,8,1.1,5,live=False)
    fasten(flank,[(1146,606,11)],m.black)
    for j in range(2):
        y=603+j*17
        mark('Transfer · parallel',flank,[(1070,y),(1118,y-23),(1119,y-14),(1071,y+10)],f.signal)
    mark('Transfer · key',flank,[(1113,634),(1126,631),(1127,642),(1114,644)],f.umber)
    scuff(flank,[(1059,568,1.49,32),(1156,547,.76,12)])


def temporal():
    """Stepped harness carrier, return fittings and the hinge under the jaw."""
    group('03   |   Relay mounts')
    rail=plane(1149,766,259,-.55,-.2)
    press('Mastoid · stay',[(1124,710),(1213,680),(1198,741),(1169,788),
           (1181,830),(1144,869),(1104,884)],rail,f.iron,59,12,3.5,9,rim=m.gun)
    press('Mastoid · return',[(1133,749),(1190,714),(1177,744),
          (1131,814)],inset(rail,2.9),m.black,20,9,1.85,6)
    fasten(rail,[(1165,751,13),(1188,707,6),(1153,834,8)],f.tin)
    # The knuckle projects past the jam nut, under a separate U-shaped strap.
    p=place(1206,884,252)
    n=V((.656,-.745,-.10)).normalized()
    carry(disc('Ear · knuckle',p,n,-89,11,56,f.iron,2.7))
    ring('Ear · shoulder',p,n,-2,14,54,43,f.bronze,2.)
    ring('Ear · swivel',p,n,12,18,48,31,f.steel,2.2)
    ring('Ear · lock',p,n,15,18,31,19,m.black)
    ring('Ear · washer',p,n,17,21,17,13,f.peat)
    disc('Ear · socket',p,n,14,21,11,m.black,.6,6)
    guide=plane(1101,1021,265,-.27,-.22)
    press('Jaw · link',[(980,1136),(1136,951),(1179,940),(1172,979),
          (1012,1150)],guide,f.iron,49,13,2.89,9,rim=f.steel)
    press('Jaw · keep',[(1078,1049),(1130,981),(1157,976),(1139,1006)],
          inset(guide,5),m.black,10,4,2.1,6)
    fasten(guide,[(1152,948,9),(1113,1018,4.9)],f.steel)
    seal('Jaw · machined edge',guide,[(999,1132),(1149,971)],f.tin,1.05,False,.85)
    # Notch cut around the return lever under the near lens.
    key=plane(967,707,460,.13,.16)
    press('Survey · release key',[(945,704),(961,679),(986,697),(969,724)],
          key,f.peat,31,5,1.64,5,rim=f.tin)
    barcode(key,970,698,9,9,.65,-.6,f.white)
    p=place(971,574,383)
    n=V((-.38,-.91,-.07)).normalized()
    hoop=ring('Secondary · socket plate',p,n,-33,-4,52,41,f.peat,3.)
    carry(hoop)
    press('Range · keeper',[(584,715),(605,720),(627,778),(609,795),(577,751)],
          plane(599,743,237,.76,-.37),f.peat,42,5,1.9,6)
    fasten(plane(599,743,237,.76,-.37),[(595,725,8.1),(612,761,4.3)],f.tin)
    # Port-side armour seam closes between the two hinges.
    d=plane(670,883,261,.55,-.32)
    press('Jaw · port shoe',[(599,821),(622,817),(705,855),(683,904),
          (631,894)],d,m.black,35,7,2)
    seal('Jaw · port reveal',d,[(615,847),(634,882),(677,898)],f.bronze,2.5,False,1.3)
