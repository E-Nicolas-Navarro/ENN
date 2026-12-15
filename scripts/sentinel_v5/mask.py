"""The characteristic broken white bridge, recessed grilles and lower carriage."""
from math import cos, sin
from mathutils import Matrix, Vector as V
from sentinel_v4 import finish as m, parts as geo
from . import finish as f
from .forms import (K, place, plane, inset, group, carry, disc, ring, plate, press,
                    seal, mark, fasten, scuff, barcode, edge, grille)


def nose():
    group('04a  |   Upper bridge')
    d=plane(723,594,402,.51,-.10)
    flange=[(654,580),(667,554),(768,533),(787,560),(756,643),(699,655)]
    port=[(673,584),(683,566),(761,553),(769,568),(748,630),(706,637)]
    plate('Bridge · plenum',[(643,577),(669,541),(771,525),(803,564),
        (780,666),(691,694)],inset(d,-18),m.black,55,8,3)
    plate('Bridge · backing',[(656,580),(667,553),(768,529),
           (793,561),(759,649),(699,663)],inset(d,-14),f.iron,19,5,1.7,8)
    press('Bridge · stepped grille',flange,d,f.peat,12,6,3,6,[edge(port,6)],rim=f.tin)
    seal('Bridge · daylight',inset(d,-.56),edge(flange,6),f.tin,.69)
    seal('Bridge · recess',inset(d,-1.8),edge(port,6),m.black,1.78)
    grille('Bridge',d,port,5.9,f.tin)
    fasten(d,[(669,573,6),(771,554,6)],f.tin)
    latch=plane(736,679,396,.58,-.11)
    press('Bridge · riser',[(697,650),(767,638),(773,690),(707,714)],latch,
           f.satin,19,5,2.1,6)
    press('Bridge · hinge cleft',[(712,688),(718,681),(751,677),(763,687),(762,701),(716,709)],
          inset(latch,3),m.black,9,4,1.56,4,rim=f.peat,live=False)
    slot=[(717,650),(751,643),(748,659),(720,665)]
    press('Bridge · detent',slot,inset(latch,3),m.black,5,2,1.1,4,live=False)
    seal('Bridge · lower stop',inset(latch,3),[(723,660),(747,656)],f.peat,1.,False)
    for x,y in [(702,653),(754,644)]:
        seal('Bridge · jamb',latch,[(x,y),(x+5,y+44)],f.peat,1.8,False,1.1)
        seal('Bridge · cutting line',latch,[(x+1,y),(x+6,y+44)],f.tin,.7,False,2.7)
    key=plane(789,604,431,.24,.01)
    press('Receptor · seat',[(775,625),(791,580),(807,584),(790,632)],
          key,m.black,66,5,1.9,5,live=False)
    for i in range(3):
        for j in range(2):
            x,y=794-i*4.1+j*4.29,588+i*11+j*2.
            mark('Receptor · contacts',key,[(x,y),(x+3.56,y+1),(x-.44,y+10),
                 (x-3.4,y+9)],m.pilot if i+j==2 else f.signal)
    a,b=place(718,705,417),place(756,698,434)
    n=(b-a).normalized()
    span=(b-a).length/K
    carry(disc('Bridge · hinge pin',a,n,-9,span+8,10,m.black,1.4))
    ring('Bridge · hinge',a,n,0,span,13,9.1,f.bronze,2)
    fasten(plane(736,705,440,.42,0),[(736,704,2.6)],f.steel)
    for j in (0,span-5):
        ring('Bridge · stop',a,n,j,j+4.7,14,7.6,f.iron)


def caution(d,x,y,size,angle):
    shape=[(x+size*cos(angle+t),y+size*sin(angle+t)) for t in [0,2.0944,4.1888]]
    seal('Transfer · service warning',d,edge(shape,2),f.umber,.69,True,.84)
    mark('Transfer · caution',d,[(x-1,y-3),(x+1,y-3),(x+1,y+1.8),(x-.6,y+1.8)],f.umber)


def malar():
    group('04b  |   Cheek keys')
    core=plane(737,752,431,.365,-.175)
    far=plane(653,821,370,.94,-.41)
    near=plane(813,774,422,-.31,-.28)
    wing=plane(899,812,403,-.068,-.33)
    # A return behind each break gives continuous thickness when turning.
    plate('Bridge · carrier',[(655,786),(711,709),(753,682),(846,749),(922,765),
         (959,855),(907,893),(755,802),(717,817),(674,897),(625,829)],
         plane(752,775,332,.14,-.13),m.black,62,11,2.2)
    # A folded sill behind the overhang keeps the stepped slot separate
    # from the segmented bridge. Its dark return is seen below the bevel.
    def sill(x,y):
        return 416-.18*(y-796)-(.455 if x<758 else .38)*abs(x-758)
    press('Bridge · undercut',[(682,793),(704,766),(761,763),(799,794),
          (841,820),(834,846),(762,800),(717,806),(696,882),(677,854)],
          sill,f.iron,34,6,2.8,7,rim=f.steel,axial=True)
    seal('Bridge · lip',sill,[(699,858),(714,803),(763,797),(819,831)],f.peat,1.35,False)
    press('Bridge · nose',[(695,709),(715,698),(721,714),(755,707),
         (756,695),(781,686),(763,792),(710,799),(695,862),(664,784)],
         core,f.chalk,29,7,4.4,7,rim=f.bone)
    press('Bridge · sun cheek',[(630,794),(665,775),(684,820),
          (698,850),(688,910),(628,857)],far,f.bone,21,7,2.6,7,rim=f.grey)
    press('Bridge · near facet',[(776,685),(796,693),(823,725),
          (878,748),(838,839),(757,795)],near,f.grey,23,7,2.8,8)
    press('Bridge · lateral wing',[(877,748),(951,745),(998,809),
          (912,882),(839,839)],wing,f.slate,24,9,3.5,7,rim=f.grey)
    for d,points in [(far,[(633,802),(660,786),(685,837),(694,849)]),
                     (core,[(697,838),(710,794),(759,787)]),
                     (near,[(762,791),(835,835),(874,750)]),
                     (wing,[(842,835),(910,874),(989,809)])]:
        seal('Bridge · bevel wear',d,points,f.peat,.87,False,.81)
    seal('Bridge · return',near,[(769,782),(771,763)],f.umber,.81,False)
    caution(wing,879,781,6.2,-.7)
    seal('Bridge · keyline',wing,[(874,757),(943,755),(952,765)],f.umber,.62,False)
    mark('Transfer · orange tab',core,[(719,721),(750,717),(748,722),(719,726)],f.signal)
    caution(core,733,732,7,1.49)
    caution(far,673,869,9.,-.42)
    caution(far,663,805,7.,.45)
    caution(wing,951,778,9.,.8)
    caution(wing,896,842,10.,.96)
    barcode(wing,919,847,46,5,-.72,.61,f.umber,8)
    mark('Transfer · pin',wing,[(956,815),(960,812),(963,816),(959,820)],f.signal)
    fasten(core,[(683,784,5.5)])
    fasten(near,[(795,727,6.4),(847,764,7.2)],f.steel)
    fasten(far,[(638,819,4.7)],f.steel)
    scuff(core,[(710,789,-.2,23),(762,767,-1.5,17),(711,750,1.56,12)])
    scuff(far,[(634,855,.63,33),(684,875,1.9,24)])
    barcode(far,636,856,31,3.7,.76,.05,f.umber,4)
    mark('Transfer · cheek tab',far,[(635,856),(638,858),(639,862),(635,859)],f.signal)
    seal('Bridge · index',near,[(763,779),(767,767),(765,781)],f.peat,.76,False,1.)
    seal('Bridge · bevel fleck',near,[(765,792),(773,797),(797,808)],f.steel,.77,False,1.06)
    seal('Bridge · nick',near,[(821,797),(824,800),(821,799)],f.peat,.87,False,1.14)
    scuff(near,[(792,791,.54,19)])
    # Short cheek / brass knuckle / long outside rail, three independent pieces.
    rail=plane(1080,709,368,-.39,-.23)
    plate('Cheek · bolster',[(970,727),(1053,656),(1209,642),(1169,736),
          (1022,802)],inset(rail,-16),f.peat,31,11,3.1)
    press('Cheek · zygomatic',[(980,733),(1063,663),(1199,648),(1160,728),
          (1024,786)],rail,f.grey,17,9,2.1,8)
    seal('Cheek · relief',rail,[(1000,733),(1069,677),(1181,660),
          (1153,719),(1035,771),(1020,765)],f.peat,.87,False,.86)
    fasten(rail,[(1128,698,10.8),(1166,673,7)],f.peat)
    barcode(rail,1024,731,64,13,-.21,.22)
    barcode(rail,1080,745,48,4,-.38,.32,f.umber,67)
    scuff(rail,[(1006,752,.68,25),(1047,694,-.66,26),(1143,659,.04,13)])
    outer=plane(593,788,235,1.16,-.24)
    press('Cheek · far',[(561,735),(615,777),(611,846),(576,825)],
          outer,f.bone,20,8,2.1,6)
    barcode(outer,583,786,20,13,.54,.26)
    for x,y,dep,ax,ay,delta in [(961,766,390,48,-32,-29),(603,783,183,49,31,154)]:
        for i in range(3):
            offset=i*(12 if x>700 else 1.5)
            a=place(x+offset,y+i*17,dep-i*14)
            b=place(x+offset+ax,y+ay+i*17,dep+delta-i*14)
            n=(b-a).normalized()
            span=(b-a).length/K
            carry(disc('Cheek · hinge',a,n,-5,span+6,9,f.iron if i==2 else f.bronze,1.2))
            for j in (4,span-11):
                ring('Cheek · band',a,n,j,j+6,10,8.3,f.steel if i%2 else f.peat)
            for j in (.36,.43,.61):
                t=span*j
                ring('Cheek · shoulder',a,n,t,t+2.4,9.69,8.3,f.satin if j==.36 else f.peat)


def side():
    group('05b  |   Mandibular hinges')
    rail=plane(1016,881,318,-.147,-.122)
    slot=[(936,920),(949,876),(986,843),(1110,759),(1093,858),(968,954)]
    press('Throat · cutaway',[(887,967),(920,936),(922,876),(1089,741),
        (1140,743),(1119,862),(968,976),(902,1010)],rail,
        f.peat,29,11,2.3,8,[edge(slot,16)])
    seal('Throat · trim',rail,edge(slot,16),m.titan,2.1)
    fasten(rail,[(940,967,10),(925,889,6),(1029,810,6),(1071,784,4)],f.steel)
    plate('Throat · shadow',slot,inset(rail,-31),m.black,36,12,2.3,8)
    # Each blade has a straight local X pin; the exporter retains just its
    # front face for the three independent 3 mm web actuators.
    centre=place(964,916,340)
    up=V((-.59,.06,.807)).normalized()
    front=V((-.11,-.99,.0))
    right=up.cross(front).normalized()
    front=right.cross(up).normalized()
    rotation=Matrix((right,-front,up)).transposed()
    for i in range(3):
        coords=geo.rounded([(-7.25,1.5),(7.25,1.5),(7.25,-1.5),(-7.25,-1.5)],.94,5)
        fin=geo.mesh('Filter · fin '+str(i+1),[(x,0,z) for x,z in coords],
                 [tuple(reversed(range(len(coords))))],f.bronze,center=(0,0,0))
        fin.rotation_euler=rotation.to_euler()
        fin.location=(centre+up*(1-i)*6)*.001
        wall=fin.modifiers.new('Seat','SOLIDIFY')
        wall.thickness=.003
        wall.offset=-1
        geo.fillet(fin,.57,False)
    group('05d  |   Jaw / near')
    near=plane(1044,994,337,-.186,-.249)
    shape=[(918,1028),(945,990),(1000,962),(1066,917),(1137,851),
           (1162,870),(1138,959),(977,1140),(943,1128)]
    plate('Jaw · gasket',[(900,1022),(997,953),(1146,836),(1185,873),
          (1141,977),(975,1153),(922,1148)],inset(near,-23),m.black,53,26,4.2)
    press('Jaw · ramus',shape,near,f.slate,31,25,4.4,8,rim=f.grey)
    seal('Jaw · relief line',near,edge([(927,1029),(950,997),(1010,965),(1070,922),
           (1138,864),(1150,878),(1125,954),(973,1126),(951,1117)],20),f.umber,.71,True,.98)
    fasten(near,[(960,1045,9.4),(970,1106,8.4),(1110,930,8.6)],f.iron)
    for i in range(5):
        x,y=987+12*i,1052-10.5*i
        mark('Transfer · jaw',near,[(x,y),(x+6,y-5),(x+15,y-35),(x+9,y-30)],f.signal)
    scuff(near,[(1114,892,-.75,31),(1010,970,-.55,23),(946,1064,1.16,42)])
    group('05e  |   Jaw / far')
    def far(x,y):
        return 269+.82*(x-709)-.19*(y-1043)-.0049*(x-716)**2
    press('Jaw · port',[(630,942),(645,930),(691,986),(731,1015),
          (755,1088),(742,1165),(718,1153)],far,f.bone,32,16,5.8,7,rim=f.grey)
    seal('Jaw · sun rebate',far,[(642,945),(685,987),(725,1016),(743,1080)],f.umber,.76,False,.87)
    scuff(far,[(690,1038,1.13,19),(719,1094,-1.7,21)])
    fasten(far,[(719,1076,9),(734,1131,8)],m.gun)
    group('05b  |   Mandibular hinges')
    plate('Jaw · lower bearer',[(928,1156),(970,1144),(1150,958),(1184,990),
          (1021,1189),(932,1192)],inset(near,-56),f.iron,61,19,4.2)
    seal('Jaw · runner',inset(near,-39),[(992,1143),(1137,991)],f.steel,4,False)
    a=place(945,1127,289)
    n=V((.742,-.639,-.198)).normalized()
    carry(disc('Chin · journal',a,n,-118,-10,43,m.black))
    carry(ring('Chin · bushing',a,n,-12,5,39,29,f.iron))
    ring('Chin · collar',a,n,3,6,38,35,f.satin)
    disc('Chin · lock',a,n,-10,3,28,m.rubber)
    ring('Chin · washer',a,n,1,4,25,21,f.peat)


def chin():
    group('05c  |   Chin and skid')
    def d(x,y):
        return 374+.138*(x-831)-.29*(y-1100)-.00195*(x-831)**2-.00115*(y-1106)**2
    plate('Chin · jaw stock',[(746,1088),(757,1045),(880,1033),(920,1048),
           (931,1160),(915,1187),(801,1195),(749,1142)],inset(d,-26),f.iron,52,18,3.5)
    # Re-entrant lower contour: the skid nests in the opening rather than
    # sitting on top of a continuous patch of white enamel.
    shape=[(738,1077),(757,1043),(774,1042),(781,1062),(843,1058),(856,1034),
           (880,1030),(916,1053),(910,1142),(939,1187),(898,1195),(874,1155),
           (857,1109),(788,1114),(790,1161),(812,1206),(788,1202),(761,1162)]
    press('Chin · armour',shape,d,f.chalk,34,13,3.4,6,rim=f.bone)
    press('Chin · lap',[(768,1043),(861,1033),(844,1062),(778,1067)],
          inset(d,-3),f.chalk,20,8,1.8,5,rim=f.bone)
    seal('Chin · lap line',d,[(773,1045),(781,1062),(843,1058),(856,1034)],f.peat,.76,False,-.83)
    # Two slopes meet at the rolled heel; no transverse step or floating
    # block. The black seal stays under the entire perimeter of the shoe.
    shoe=plane(830,1154,372,.105,-.215)
    heel=plane(830,1154,372,.042,-.897)
    def gasket(x,y):
        return min(shoe(x,y),heel(x,y),d(x,y))-10.
    press('Chin · foot seal',[(778,1106),(859,1101),(885,1163),(902,1201),
          (811,1208),(782,1169)],gasket,f.iron,32,9,2.54,6,axial=True)
    press('Chin · bumper',[(789,1118),(854,1112),(868,1152),(793,1159)],
          shoe,f.satin,17,8,2.4,5,rim=f.steel)
    press('Chin · underside',[(793,1156),(867,1150),(896,1201),(815,1207)],
          heel,f.peat,18,6,2.6,5,rim=f.satin,axial=True)
    seal('Chin · step',d,[(881,1040),(902,1061),(897,1147),(918,1181)],f.peat,.86,False,1.14)
    seal('Chin · return',d,[(883,1042),(895,1049),(905,1062)],f.steel,1.3,False,1.26)
    fasten(d,[(760,1089,8),(878,1077,8.3)],f.iron)
    for x,y in [(803,1129),(844,1125)]:
        slot=edge([(x-5.1,y-3.9),(x+5.1,y-3.9),(x+6.5,y+3.9),(x-4.1,y+4.1)],3.1)
        mark('Chin · keyway',shoe,slot,f.iron,1.14)
        seal('Chin · key bezel',shoe,slot,f.tin,.78,True,1.25)
        seal('Chin · driver',shoe,[(x-3,y+.51),(x+3,y+.17)],f.peat,1.19,False,1.23)
    seal('Chin · ridge',shoe,[(793,1151),(798,1121),(850,1117),(859,1131)],f.tin,.75,False,1.27)
    fasten(heel,[(815,1179,5),(870,1171,5),(828,1199,2.36),(884,1190,2.4)],f.steel)
    fasten(d,[(771,1137,2.4),(773,1147,2.5),(880,1126,2.5),(882,1136,2.5)],f.bronze)
    scuff(d,[(891,1054,.97,15),(905,1135,1.14,20),(819,1088,1.5,8)])
