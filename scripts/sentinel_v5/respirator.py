"""A projecting six-sided breather with a flared, recessed port.

The raised bridge and the upper catch share one arris. The two sides climb
from different cheek sockets, turning under at the joint above the chin. A
cross-section can be read directly from the tool path in casting().
"""
from math import cos, sin, tau
from mathutils import Vector as V
from sentinel_v4 import finish as m
from . import finish as f
from .forms import (K, grille, plane, point, normal, inset, edge, group, press,
                    carry, mesh, fasten, seal, scuff, barcode, disc, ring, plate, pipe)


# Heights from the original section datum. The ramp above the break is
# tilted towards the light. It and the lower casting meet at y=872, x=786.
front = plane(786,872,469,.27,-.42)
left = plane(720,944,352,1.23,-.35)
right = plane(877,924,355,-.322,-.231)


def upper(x,y):
    return front(x,y)+1.34*(y-872+.091*(x-786))


# Corresponding corners, from the far shoulder clockwise. The near side
# spreads out to the jaw; the far side foreshortens against the white nose.
FOOT = [(719,877),(801,870),(862,955),(878,1031),(763,1044),(739,988)]
RIDGE = [(732,877),(786,872),(850,964),(863,1024),(767,1031),(744,984)]
PORT = [(751,940),(808,935),(838,962),(853,1016),(774,1022),(748,978)]
THROAT = [(762,948),(805,944),(830,969),(841,1007),(781,1010),(760,977)]


def between(a,b,t):
    return [V(p).lerp(V(q),t) for p,q in zip(a,b)]


def casting():
    """Loft a single piece all the way around the opening and back.

    Each row is a forming station: outline, setback, die radius, material
    of the *next* strip and whether this edge is a hard fold. The wall
    behind the mesh continues into the chassis, not across the opening.
    """
    stations=[
        (FOOT,93,11,f.iron,True),
        (between(FOOT,RIDGE,.16),74,11,f.clad,False),
        (between(FOOT,RIDGE,.89),6,9,f.peat,False),
        (between(FOOT,RIDGE,.957),1.7,8,f.satin,False),
        (RIDGE,0,8,f.clad,True),
        (PORT,0,12,f.peat,True),
        (between(PORT,THROAT,.21),1.4,11,f.satin,False),
        (between(PORT,THROAT,.69),10.5,10,f.iron,False),
        (between(PORT,THROAT,.91),13,10,m.black,True),
        (THROAT,13.5,10,m.rubber,False),
        (between(PORT,THROAT,1.25),16,9,m.black,False),
        (between(PORT,THROAT,1.32),22,9,f.blacking,True),
        (between(PORT,THROAT,1.32),93,9,f.iron,True),
    ]
    verts,faces=[],[]
    for path,depth,r,_,_ in stations:
        rail=edge(path,r)
        # Corresponding straight runs are subdivided at the same fractions
        # even on the longer arcs; avoid fans across the tapering sidewalls.
        for i,p in enumerate(rail):
            q=rail[(i+1)%len(rail)]
            verts.extend(point(front,*p.lerp(q,j/6),-depth) for j in range(6))
    n=len(verts)//len(stations)
    for i in range(len(stations)):
        j=(i+1)%len(stations)
        for k in range(n):
            a,b=k,(k+1)%n
            faces.append((i*n+a,j*n+a,j*n+b,i*n+b))
    obj=carry(mesh('Muzzle · throat',verts,faces,None))
    obj['relief_mm']=93*K
    obj['mesh_setback_mm']=30*K
    data=obj.data
    for i,(_,_,_,mat,_) in enumerate(stations):
        if mat.name not in data.materials:
            data.materials.append(mat)
        index=data.materials.find(mat.name)
        for j in range(n):
            data.polygons[n*i+j].material_index=index
    for e in data.edges:
        a,b=e.vertices
        if a//n==b//n and stations[a//n][4]:
            e.use_edge_sharp=True
    return obj


def bridge():
    # Splayed shoulders under the small, stepped top facet.
    plate('Muzzle · jamb',[(767,813),(793,802),(849,839),(834,884),(795,891),(765,870)],
          plane(789,843,386,-.18,-.10),f.iron,48,5,2.54,7)
    seat=plane(818,870,394,.105,-.19)
    press('Muzzle · locking cleat',[(786,872),(804,822),(844,844),(819,906)],
          seat,f.iron,39,5,2.45,5,rim=f.satin,axial=True)
    fasten(seat,[(823,857,7.3)],f.steel)
    seal('Muzzle · cleat bevel',seat,[(815,831),(797,874),(816,898)],f.iron,1.3,False,1.1)
    slot=[(720,810),(778,805),(770,838),(733,844)]
    press('Muzzle · top break',[(709,805),(792,797),(786,873),(730,878),(713,854)],
          upper,f.satin,52,5,2.87,5,[edge(slot,6)],rim=f.tin,axial=True)
    plate('Muzzle · latch well',slot,inset(upper,-33),m.dark,13,4,1.45,5)
    press('Muzzle · latch',[(727,815),(774,811),(770,831),(735,835)],
          inset(upper,-15),f.peat,12,4,1.83,4,rim=f.steel,axial=True)
    press('Muzzle · key',[(721,804),(761,799),(760,808),(727,811)],
          plane(740,809,405,.21,-.09),f.peat,13,2,.9,5,axial=True)
    seal('Muzzle · notch rim',upper,[(727,832),(734,844),(768,840),(772,833)],f.tin,1.,False,.79)
    seal('Muzzle · latch lip',inset(upper,-14),[(736,830),(768,826)],f.iron,1.62,False)
    seal('Muzzle · crest',upper,[(733,875),(775,871),(784,871)],f.peat,1.04,False,1.1)
    scuff(upper,[(740,865,-.1,14),(773,867,-1.4,12)])


def lock(d,x,y,r):
    """A bronze locking ferrule at the bottom of a bored, tapered pocket."""
    p,n=point(d,x,y),normal(d,x,y)
    carry(disc('Muzzle · bearing socket',p,n,-25,-14,r*1.35,m.black,.57))
    carry(ring('Muzzle · recess',p,n,-18,-2,r*1.21,r*.73,f.iron,.83))
    ring('Muzzle · key well',p,n,-17,-4,r*.764,r*.63,m.black,.87)
    ring('Muzzle · key bezel',p,n,-13,-1.62,r*.627,r*.396,f.bronze,1.45)
    ring('Muzzle · turned edge',p,n,-1.96,-1.53,r*.58,r*.545,f.tin,.15)
    carry(disc('Muzzle · lock',p,n,-15,-4.25,r*.392,m.dark,.62))
    disc('Muzzle · socket',p,n,-5,-3.41,r*.294,f.peat,.41)
    disc('Muzzle · hex',p,n,-3.42,-3.1,r*.20,m.black,0,6)


def cheeks():
    def bore(x,y,rx,ry):
        return [(x+rx*cos(tau*i/48),y+ry*sin(tau*i/48)) for i in range(48)]
    press('Muzzle · port cheek',[(683,909),(708,844),(733,878),(746,975),
          (754,1014),(739,1027),(700,1008),(695,963)],left,f.peat,42,9,3.,6,
          [bore(718,944,11.2,16.65)],rim=f.satin,axial=True)
    press('Muzzle · inset cheek',[(697,891),(705,859),(724,878),(733,918),(706,907)],
          inset(left,4.),f.peat,14,4,1.86,5,rim=f.steel)
    press('Muzzle · right casting',[(779,873),(796,875),(818,909),(846,843),(916,873),(923,938),
           (891,970),(894,1002),(867,1037),(846,969)],
           right,f.peat,48,8,3.48,7,[bore(877,924,22.,22.)],rim=f.satin,axial=True)
    seal('Muzzle · key edge',right,[(828,905),(842,923),(873,962),(881,986)],f.iron,.72,False)
    seal('Muzzle · shoulder',right,[(821,913),(849,852),(893,880),(912,884)],f.iron,.73,False)
    seal('Muzzle · return edge',left,[(695,956),(701,962),(734,982)],f.tin,1.3,False,1.14)
    seal('Muzzle · side slot',left,[(707,908),(730,923)],f.satin,1.18,False)
    seal('Muzzle · port catch',left,[(696,955),(704,1001),(727,1017)],f.peat,.88,False)
    lock(right,877,924,22)
    lock(left,718,944,16)
    fasten(left,[(722,995,8.4)],f.tin)
    fasten(inset(left,4),[(710,891,5.7)],f.tin)
    press('Muzzle · dog',[(880,874),(893,881),(881,896),(870,892)],
          inset(right,3.17),f.bronze,9,4,1.48,4,rim=f.peat,live=False)
    seal('Muzzle · fork',right,[(877,881),(871,892),(881,898),(893,885)],m.black,1.3,False,1.9)
    scuff(right,[(838,934,.54,44),(879,968,-1.33,13),(908,881,.02,17)])


def build():
    group('05a  |   Respirator')
    base=plane(805,912,237,.09,-.17)
    plate('Muzzle · carriage',[(615,791),(829,768),(1035,780),(1158,872),(1072,992),
           (969,1091),(819,1106),(700,1027),(641,932)],base,m.black,58,19,4)
    casting()
    bridge()
    cheeks()
    # The gauze is another 8 units behind the rubber step. Include its
    # recessed carrier in the live proxy so parallax survives decimation.
    throat=between(PORT,THROAT,1.17)
    grille('Vent',inset(front,-24.8),throat,5.28,f.grate)
    seal('Muzzle · lower trim',inset(front,-7.2),[(769,1001),(778,1017),(843,1011)],
         f.tin,.93,False,.6)
    for i in range(2):
        barcode(front,750+2*i,911+6.1*i,41,3.34,-.081,.32,f.stencil,i)
    scuff(front,[(747,884,1.31,9),(829,968,1.17,11)])
    plate('Muzzle · isolation pad',[(751,1013),(858,999),(883,1031),(784,1043)],
          plane(804,1032,373,.2,-.46),m.black,22,8,2.5,6)
    # Paired rocker links bridge the seam above the contrasting chin.
    rocker=plane(903,1022,340,-.23,-.06)
    for shape,d,bolts in [
        ([(708,1001),(755,1013),(779,1045),(752,1069)],plane(741,1034,319,.58,-.23),
         [(748,1042,6),(734,1027,4.6)]),
        ([(863,1028),(892,998),(949,986),(933,1042),(902,1059)],rocker,
         [(910,1027,7.2),(925,1016,6)])]:
        press('Muzzle · rocker',shape,d,f.peat,32,8,2.4,6,rim=f.steel)
        fasten(d,bolts,f.steel)
    press('Muzzle · index tab',[(881,1024),(892,1010),(903,1015),(892,1030)],
          inset(rocker,2),f.iron,9,4,1.3,4,rim=f.tin,live=False)
    # Curved lower shelf around the far rangefinder.
    sill=plane(676,957,235,.91,-.33)
    press('Muzzle · sensor sill',[(610,839),(628,852),(656,941),(718,990),(725,1014),
          (676,986),(633,919)],sill,f.steel,27,8,1.9,7)
    seal('Muzzle · sensor return',sill,[(627,872),(650,934),(705,989)],f.iron,2.41,False)
    carry(pipe('Muzzle · curved sling',[(621,841,242),(630,878,244),(648,927,255),
            (680,965,281),(712,987,308)],6.27,f.steel))
    pipe('Muzzle · corrugated sleeve',[(642,846,257),(638,875,246),(647,904,233),
         (662,923,220),(687,936,209)],7.1,m.rubber,3.62,f.peat)
