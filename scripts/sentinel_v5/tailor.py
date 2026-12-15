"""Cut of the V5 hood. U follows the face welt; V runs from brim to nape."""
from math import pi, tau, sin, cos, exp
from mathutils import Vector as V

from sentinel_v4 import parts as geo, finish as m
from . import finish as f
from .forms import (K, place, group, grid, carry, lines, disc, ring,
                    blend, curve, edge)

# Left shoulder to brow to right shoulder. Landmarks on five arches then two
# returning darts, tabulated in the same perspective as the face sections.
ARCHES = [
 [(674,1334,368),(498,1261,336),(433,1124,293),(440,972,244),(443,786,206),
  (405,610,178),(423,433,212),(462,329,304),(530,263,394),(598,191,475),
  (720,154,501),(881,205,515),(1051,291,493),(1192,415,445),(1272,555,383),
  (1312,717,328),(1390,906,307),(1440,1045,287),(1410,1184,310),(1315,1258,361),(1118,1351,409)],
 [(664,1336,230),(524,1235,202),(481,1126,161),(494,937,125),(490,790,141),
  (452,618,37),(465,448,79),(506,320,184),(588,217,276),(664,152,299),
  (802,107,329),(962,125,320),(1145,207,275),(1281,355,245),(1360,514,219),
  (1419,680,190),(1470,840,145),(1537,1015,116),(1501,1147,139),(1385,1224,193),(1152,1331,247)],
 [(663,1281,44),(580,1212,28),(556,1064,-33),(550,913,-60),(533,779,-59),
  (495,619,-101),(506,460,-48),(546,330,15),(626,217,55),(720,128,113),
  (881,70,155),(1078,76,124),(1262,146,89),(1408,299,48),(1494,468,17),
  (1550,623,-24),(1607,813,-61),(1647,962,-96),(1598,1090,-86),(1433,1191,-30),(1204,1302,27)],
 [(738,1254,-144),(641,1191,-157),(616,1050,-235),(602,894,-262),(582,757,-263),
  (571,623,-249),(569,463,-217),(590,354,-198),(654,226,-162),(770,136,-105),
  (943,63,-61),(1154,69,-89),(1327,123,-136),(1465,248,-166),(1559,455,-211),
  (1622,623,-236),(1692,778,-273),(1710,968,-275),(1646,1080,-271),(1467,1171,-240),(1287,1262,-192)],
 [(802,1231,-252),(744,1159,-269),(706,1027,-340),(674,890,-382),(659,768,-407),
  (654,650,-420),(662,502,-384),(687,397,-350),(761,278,-325),(840,184,-306),
  (1006,133,-267),(1176,133,-288),(1339,208,-321),(1457,324,-355),(1540,501,-376),
  (1605,640,-407),(1669,782,-410),(1695,937,-401),(1624,1058,-392),(1495,1145,-371),(1318,1231,-294)],
 [(831,1226,-337),(802,1165,-405),(785,1072,-450),(767,961,-449),(753,859,-497),
  (757,730,-513),(776,641,-509),(811,530,-485),(901,432,-491),(991,390,-497),
  (1091,352,-462),(1217,373,-454),(1340,435,-441),(1426,526,-462),(1511,644,-491),
  (1553,752,-510),(1574,863,-495),(1573,944,-482),(1511,1063,-457),(1428,1148,-421),(1330,1226,-341)],
 [(860,1232,-410),(884,1179,-459),(906,1124,-483),(932,1062,-515),(950,995,-522),
  (960,933,-524),(981,867,-535),(1009,816,-545),(1041,776,-553),(1078,749,-555),
  (1124,744,-563),(1185,751,-556),(1230,788,-549),(1274,828,-552),(1306,872,-546),
  (1329,936,-529),(1351,994,-512),(1364,1042,-495),(1376,1110,-479),(1372,1172,-468),(1353,1231,-441)]
]
ARCHES=[list(map(V,row)) for row in ARCHES]


def g(t):
    return exp(-t*t)


def hood(u,v):
    x,y,d=curve([curve(row,u) for row in ARCHES],v)
    s=(u-.5)*2
    a=abs(s)
    # Broad compressions to either side of the face, pulled toward the
    # shoulder tabs. The smaller diagonal ripples slacken along the hem.
    q=v+.013*sin(17*s+13*v)+.016*cos(8*s-11*v)
    drape=0.
    for pos,tilt,spread,height in [(.081,-.038,.022,19),(.165,.143,.028,22),
                                  (.296,-.137,.031,36),(.412,.165,.052,29)]:
        t=(q-pos-tilt*(a-.49))/spread
        drape+=height*(.49*g(t+1.34)-g(t))*g((a-.57)/.44)
    drape+=5.4*sin(48*q+15*s)+2.91*sin(77*q-29*s)+1.7*sin(131*q+47*s)
    drape+=(5*sin(24*s+13*v)+3.48*sin(51*s-19*v)+1.3*sin(126*s))*g(v/.178)
    t=a+.028*cos(4*v+2*s)+.148*v
    drape+=(26*g((t-.77)/.063)-27*g((t-.83)/.028)+17*g((t-.86)/.035))*g((v-.17)/.28)
    # Tension radiates from the side adjusters. Pinch each fold at its
    # anchor, let it broaden on the loose skirt and die away at the welt.
    side=g((a-.59)/.244)
    phase=q-.097*(a-.53)-.023*sin(8*a+1.2)
    drape+=(15*g((phase-.12)/.022)-19*g((phase-.154)/.023)
            +18*g((phase-.222)/.042)-14*g((phase-.30)/.028))*side
    drape+=g((a-.23)/.17)*(8.2*sin(q*92+21*a)+2.7*sin(q*159-6*a))*g(v/.36)
    drape*= (.38+.62*blend(v/.064))*(1-.71*v*v)
    # Gather the two tails *inside* the collar. A cut-off welt suspended
    # above the scarf is particularly visible when the chin lifts.
    tuck=blend((a-.92)/.08)*(1-blend(v/.44))
    x+=tuck*(108 if s<0 else -109)
    y+=tuck*(205 if s<0 else 181)
    d-=tuck*58
    bend=min(1.,a*2.57)*pi/2
    x+=(-1 if s<0 else 1)*drape*sin(bend)
    y-=drape*cos(bend)
    d+=drape*(.64-v)+12*sin(18*u+2*v)+7*sin(49*u-11*v)+6*sin(82*u+9*v)
    return place(x,y,d)


def frame(fn,u,v):
    a=fn(min(u+.00027,1.),v)-fn(max(u-.00027,0.),v)
    b=fn(u,min(v+.00027,1.))-fn(u,max(v-.00027,0.))
    return a.cross(b).normalized()


def lifted(fn,u,v,amount):
    return fn(u,v)+frame(fn,u,v)*(K*amount)


def sew(name,fn,count,mat=f.thread,r=.96):
    # Separate stretches of thread sewn through the material on each turn.
    stitches=[]
    for i in range(count):
        a,b=fn((i+.1)/count),fn((i+.85)/count)
        stitches.append([a,a.lerp(b,.5)+V((0,-.16,.17)),b])
    lines(name,stitches,r,mat,1)


def ribbon(name,fn,length,width,material,thickness=2.4):
    carry(grid(name,fn,length,width,material,thickness,uv_scale=(length*.0075,width*.012)))
    for v in (.12,.87):
        seam=lambda t:lifted(fn,t,v,1.78)
        sew(name+' · thread',seam,length,f.linen,1.07)


def hood_assembly():
    group('08h  |   Outerwear / hood')
    shell=carry(grid('Hood · ripstop outer',hood,256,148,f.canvas,5.7,
                     uv_scale=(2.34,1.0)))
    shell.data.materials.append(f.lining)
    shell.modifiers['Shell thickness'].material_offset=1
    # Cloth turns back into the opening. A second raised seam on the inner
    # side gives a real shadow line right up to the two buried endpoints.
    def inner(u,v):
        t=.001+.156*v
        return lifted(hood,u,t,-11.7-1.23*sin(v*pi))
    carry(grid('Hood · facing',inner,274,24,f.lining,1.9,reverse=True,uv_scale=(2.6,.16)))
    for j in (.015,.064):
        lines('Hood · hem cord',[[inner(i/400,j) for i in range(401)]],2.,f.facing,2)
    sew('Hood · inner stitch',lambda u:inner(u,.098),307,f.linen,1.09)
    # Nape lining closes the bottom of the deep pocket behind the head.
    # Its free edges are buried in the return of the hood and shoulder yoke.
    def nape(u,v):
        x=655+u*916
        return place(x,1476-v*657,-242-141*sin(pi*u)+19*sin(19*u+4*v))
    carry(grid('Hood · nape lining',nape,62,42,f.lining,4,uv_scale=(.7,.41)))
    # A turned lip, two lines of actual saddle stitches and the sewn-in lining.
    def lip(u,v):
        t=.0004+.057*v
        return lifted(hood,u,t,5.4+1.21*sin(pi*v))
    ribbon('Bound face · fold',lip,264,13,f.canvas,2.6)
    for t,r,mat in [(0.,6.75,f.facing),(.057,2.35,f.facing),(.007,1.9,m.rubber)]:
        line=[lifted(hood,i/444,t,2.34) for i in range(445)]
        carry(lines('Hood · piping',[line],r,mat,3))
    # Thick worn welt folded back on itself with a darker inner facing.
    def binding(u,v):
        p=hood(u,.006)
        n=frame(hood,u,.006)
        a=(hood(min(1,u+.0003),.006)-hood(max(0,u-.0003),.006)).normalized()
        b=a.cross(n)
        angle=-.38+v*3.14
        r=(7.7+.6*sin(400*u)+.26*sin(759*u))*K
        return p+(n*cos(angle)+b*sin(angle))*r
    carry(grid('Hood · rolled canvas',binding,442,14,f.bias,1.12,uv_scale=(3.7,.028)))
    sew('Hood · edge wear',lambda t:binding(t,.271),367,f.linen,.68)
    sew('Bound face · topstitch',lambda t:lip(t,.78),291,f.thread,1.02)
    sew('Bound face · hem',lambda t:lip(t,.16),310,f.thread,.88)

    for u0 in (.496,.582):
        def dart(u,v):
            a=u0-.034*u+.009*(v-.5)
            b=.001+.765*u
            return lifted(hood,a,b,5.91+1.38*sin(v*pi))
        # The seam travels across U as V increases, so reverse the tape
        # width in the mapping to retain the outer normal.
        def dart_top(a,b):
            return dart(a,1-b)
        ribbon('Hood · crown dart',dart_top,87,7,f.canvas,2.72)
        sew('Dart · bright stitch',lambda t:dart_top(t,.31),84,f.thread,1.03)
    # Abraded yarn along the face edge: many short strands anchored at
    # one or both ends to the roll. None of them enlarge the live proxy.
    from random import Random
    rng=Random(237)
    fuzz=[]
    for i in range(1420):
        u=rng.uniform(.03,.97)
        p=hood(u,.001)
        n=frame(hood,u,.001)
        axis=(hood(u+.00035,.001)-p).normalized()
        around=axis.cross(n)
        phase=rng.uniform(-1.6,1.6)
        radial=n*sin(phase)+around*cos(phase)
        start=p+radial*3.51
        height=rng.uniform(.21,1.06) if i%11 else rng.uniform(.75,3.1)
        end=start+radial*height+axis*rng.uniform(-2.1,2.1)
        fuzz.append([start,start.lerp(end,.58)+n*.49,end])
    lines('Hood · short nap',fuzz,.20,f.linen,0)
    # Two cotton load adjusters sit on the crown, not in a screen-space layer.
    for j,(a,b) in enumerate([(.653,.678),(.719,.743)]):
        def wrap(u,v):
            t=.117+u*.453+(.025 if j else 0)
            k=b+(a-b)*v-.007*u-.006*sin(pi*u)
            return lifted(hood,k,t,10.4+2.7*sin(pi*v))
        ribbon('Hood · load tape',wrap,62,12,f.strap,4.1)
        for k in (.024,.032,.043):
            lines('Hood · bartack',[[wrap(k,i/14) for i in range(15)]],.88,f.thread,1)
        if not j:
            eye,axis=grommet(wrap,.08,.52,20)
    # Ring seat for the upper cord. Route and terminals follow the local
    # orientation of the shell even where the normal points sideways.
    q,n=grommet(hood,.646,.134,19)
    # Tie back through the second eyelet, with the crossover in front of
    # the returning end. Keep the loop clear of the press studs.
    a=lifted(hood,.685,.196,37)
    b=lifted(hood,.702,.156,46)
    path=[q-n*3,q+n*5+V((4,-1,-2)),q+n*6+V((16,1,-15)),
          a+V((1,-6,5)),b+V((3,-8,-12)),b+V((-6,-22,-23)),
          b+V((-24,-25,-20)),b+V((-29,-27,1)),b+V((-17,-27,10)),
          b+V((1,-19,-3)),eye+axis*11+V((7,0,-18)),eye+axis*6,eye-axis*4]
    cord=[curve(path,i/160) for i in range(161)]
    braid('Hood · service loop',cord,6.25)
    ring('Hood · keeper',cord[109],(cord[111]-cord[107]).normalized(),-6,9,9.12,5.8,f.peat)
    for u,v,sign in [(.097,.033,-1),(.858,.051,1)]:
        p,n=grommet(hood,u,v,21)
        attach=p+n*12
        if sign>0:
            path=[p+n*2,attach,place(1491,1152,416),place(1490,1220,491),
                  place(1482,1298,537),place(1494,1363,552)]
        else:
            path=[p+n*2,attach,place(431,1169,345),place(419,1239,416),
                  place(426,1301,441),place(441,1375,484)]
        line=[curve(path,i/84) for i in range(85)]
        braid('Hood · lace',line,6.25)
        tip=(line[-1]-line[-4]).normalized()
        carry(disc('Hood · aglet',line[-1],tip,-16,20,8.45,f.steel,1.4))
        for z in (-14,12):
            ring('Hood · aglet lip',line[-1],tip,z,z+3,9.65,8.1,f.bronze)


def braid(name,route,r):
    """Twisted cotton. Transport the moving frame through the tight bends."""
    carry(lines(name,[route],r,f.cord,3))
    yarns=[[] for _ in range(7)]
    phase=0.
    tangent=(route[1]-route[0]).normalized()
    axis=geo.frame(tangent)[0]
    for i,p in enumerate(route):
        if i:
            phase+=(p-route[i-1]).length*.31
        tangent=(route[min(i+1,len(route)-1)]-route[max(0,i-1)]).normalized()
        axis=(axis-tangent*axis.dot(tangent)).normalized()
        normal=tangent.cross(axis)
        for j,thread in enumerate(yarns):
            step=phase+j*tau/len(yarns)
            thread.append(p+(axis*cos(step)+normal*sin(step))*K*(r-.18))
    lines(name+' · braid',yarns,.87,f.facing,1)


def grommet(fn,u,v,r):
    p=fn(u,v)
    n=frame(fn,u,v).lerp(V((0,-1,0)),.43).normalized()
    carry(disc('Hood · eyelet',p,n,-9,7,r,m.black,1.3))
    ring('Hood · facing',p,n,3.2,8.2,r+3,r-1,f.iron,1.3)
    ring('Hood · rim',p,n,7.4,9.6,r+2,r-2,f.iron,1.3)
    disc('Hood · hole',p,n,7.,7.83,r-4,m.dark,1.)
    return p+n*(7.7*K),n


def mantle(u,v):
    # Bias-cut tube. The lowest point on the rolled upper lip is offset to
    # the left; the right-hand return runs inside the hood at shoulder level.
    a=(u-.5)*tau
    c,s=cos(a),sin(a)
    top=-287-55*c+18*sin(2*a+.48)-18*cos(3*a+.33)-21*max(0.,s)**3
    bottom=-545-164*max(0,c)**2+26*s
    z=bottom+(top-bottom)*v
    t=v+(.083*sin(3*a+.21)+.068*sin(5*a+1.43*v))*sin(pi*v)
    width=25*sin(v*pi)+19*g((t-.82)/.12)-17*g((t-.697)/.067)
    width+=33*g((t-.51)/.132)-11*g((t-.334)/.073)
    width+=5.7*sin(a*8+12*v)+4.5*sin(16*a+6*t)+2.3*cos(31*a-6*v)
    width+=1.5*sin(39*a+8*v)*sin(17*a-11*v)
    # A diagonal fold from the return across the front, gathering into
    # the outside of the shoulder pad instead of a stack of uniform ribs.
    crease=v-.21*a-.057*sin(7*a+6*v)
    width+=g((a+.26)/.96)*(19*g((crease-.78)/.065)-17*g((crease-.84)/.04))
    return V(((344-101*v+width)*s-9,-29-(271-29*v+width)*c,
              z+3*sin(14*a+v*3)+2*cos(21*a-5*t)))


def collar():
    group('08c  |   Outerwear / collar')
    carry(grid('Mantle · bias wrap',mantle,300,92,f.cowl,9,True,uv_scale=(2.03,.37)))
    def facing(u,v):
        # Thin binding on the lip, opening onto the inside of the cowl.
        a=(u-.5)*tau
        return mantle(u,1.).lerp(V((218*sin(a)-9,-24-218*cos(a),mantle(u,1.).z-52)),v) + V((0,0,15*sin(pi*v)))
    carry(grid('Mantle · folded lining',facing,240,18,f.lining,4,True,uv_scale=(1.7,.12)))
    rim=lambda u:mantle(u,1.)+V((0,0,1.34))
    carry(lines('Rolled cowl · binding',[[rim(i/420) for i in range(421)]],7.9,f.facing,3))
    for j in (.936,.981):
        sew('Mantle · parallel lockstitch',lambda t:lifted(mantle,t,j,2),244,
            f.thread if j>.93 else f.linen,1.19)


def build():
    hood_assembly()
    collar()
    harness()


def harness():
    group('08c  |   Outerwear / collar')
    # A padded yoke rolls over the top of each clavicle. Stations go from
    # a front-facing belt section over the roll to the return behind it.
    cuts=[
        [(1218,2034,589,428),(1349,1795,539,410),(1435,1554,426,411),
         (1559,1371,310,414),(1674,1218,136,436),(1745,1166,-77,367),(1730,1291,-227,271)],
        [(464,2034,507,259),(431,1813,461,256),(417,1619,399,233),
         (436,1412,315,206),(489,1308,131,196),(561,1261,-69,177),(607,1365,-220,165)]
    ]
    for side,nodes in enumerate(cuts):
        stations=list(map(V,nodes))
        def pad(u,v):
            cx,y,d,w=curve(stations,v)
            t=u-.5
            lateral=t*w
            # Quilting is compressed under the tensioned centre strap.
            # Keep a broad radius here; a sharp fold would invert an
            # offset surface and split the smaller of the two straps.
            ripples=3.7*sin(25*u+8*v)+2.7*cos(12*u-30*v)
            roll=.127*w*(1-4*t*t)+ripples*(.14+blend((abs(t)-.15)/.3))
            return place(cx+lateral,y+lateral*(.37 if not side else .14)-roll*blend((v-.5)/.31),
                         d+roll*(1.4-1.6*v))
        carry(grid('Yoke · padded cover',pad,66,100,f.canvas,33,uv_scale=(.354,.81)))
        for u in (.026,.972):
            carry(lines('Yoke · round piping',[[pad(u,i/164) for i in range(165)]],9.2,f.facing,3))
            sew('Yoke · outer edge',lambda t:lifted(pad,u+.024*(1-2*u),t,3.4),127,
                f.thread,1.18)
        def tape(u,v):
            width=.292 if not side else .411
            return lifted(pad,.5+width*(u-.5),.912*v,10.7+2.3*sin(u*pi))
        carry(grid('Harness · shoulder tape',tape,22,114,f.strap,4.82,uv_scale=(.211,.963)))
        for u in (.07,.925):
            sew('Harness · pin stitch',lambda t:lifted(tape,u,t,1.24),114,f.linen)
        for v0 in [.071,.219,.539,.712,.867]:
            def keeper(u,v):
                h=11.1+14.6*blend(min(u,1-u)/.225)
                return lifted(pad,.15+u*.7,v0+.046*v,h+2.9*sin(pi*v))
            carry(grid('Harness · keeper',keeper,48,11,f.strap,5.45,uv_scale=(.343,.079)))
            for v in (.106,.897):
                sew('Harness · lock',lambda t:lifted(keeper,t,v,1.4),27,f.linen)
            for u in (.113,.134,.866,.887):
                sew('Harness · bar tack',lambda t:lifted(keeper,u,t,1.46),8,f.thread,.78)
        # Forged slide buckle with a real rectangular slot and centre shaft.
        v0=.452 if side else .412
        p=lifted(tape,.5,v0,21)
        x=(tape(.54,v0)-tape(.46,v0)).normalized()
        n=frame(tape,.5,v0)
        y=n.cross(x)
        w=(tape(1,v0)-tape(0,v0)).length*.5+8.6
        h=33 if not side else 24
        def buckle(a,b):
            return p+x*a+y*b
        shape=[(-w,-h),(w,-h),(w,h),(-w,h)]
        carry(geo.panel('Harness · forged buckle',buckle,shape,f.steel,10,8,
           [edge([(-w+7,-h+7),(w-7,-h+7),(w-7,h-7),(-w+7,h-7)],4)],1.1,6))
        carry(disc('Harness · pivot',p,x,-w/K,w/K,9.8,f.iron))
        ring('Harness · clasp',p,x,-.776*w/K,.776*w/K,12.35,9.1,f.peat)
        # Webbing doubles back through the slide. Bend in the plane of the
        # crossbar rather than projecting the flat strap through it.
        def fold(u,v):
            start=tape(.06+u*.88,v0+.064)
            centre=p+x*(u-.5)*1.51*w
            if v<.43:
                return start.lerp(centre+n*10.7,v/.43)
            if v<.78:
                theta=(v-.43)/.35*pi
                return centre+10.7*(n*cos(theta)-y*sin(theta))
            return (centre-n*10.7).lerp(tape(.06+u*.88,v0+.091), (v-.78)/.22)
        carry(grid('Harness · buckle return',fold,16,40,f.strap,3.26,reverse=True,uv_scale=(.174,.299)))
        for u in (.088,.913):
            sew('Harness · return stitch',lambda t:fold(u,t)-frame(fold,u,t)*.82,21,f.linen)
