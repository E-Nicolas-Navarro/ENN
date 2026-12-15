"""Access panels, thermal ducts and the service end of the head."""
from math import atan2, cos, pi, sin, sqrt, tau

from . import markings as paint, materials as m
from .machining import (SIDES, V, X, Surface, bilateral, body, bolt_circle, bolts, die,
                        disc, group, line, p, plane, ring, rounded, side, tube)
from .skull import REAR, RAD, TOP, contour, dome


def crown(u,v):
    # Radial distance across the material, measured from the pole.
    rho = sqrt(u*u+v*v)
    return contour(RAD*atan2(u,-v),218.*pi/2-rho)


def lower(u,z):
    a = u/RAD
    r = 176. + .189*z - .00156*z*z
    length = 185.5 + .176*z - .00168*z*z
    return p(r*sin(a)*(1.+.055*cos(a)**2),-17.5+length*cos(a),z)


back = Surface(lambda u,v:contour(REAR+u,v))
belt = Surface(lower)
nape = Surface(lambda u,z:lower(REAR+u,z))


def spine():
    group('11 | Dorsal hatch')
    lid = Surface(crown)
    shape = bilateral([(31,52),(40,38),(40,-31),(27,-49)])
    die('Vault • expansion seal',lid.offset(1.29),shape,m.smoke,5.6,7.,1.1,4.5)
    rim = bilateral([(30,49),(37,38),(37,-30),(26,-46)])
    die('Vault • service hatch',lid.offset(3.37),rim,m.grey,4.1,6.,1.06,4.,
        [rounded([(-19,26),(19,26),(16,37),(-16,37)],2.2)],m.ash)
    die('Vault • lifting latch',lid.offset(2.4),[(-13,29),(13,29),(10,35),(-10,35)],
        m.bronze,3.,1.4,.59)
    bolts(lid.offset(3.37), [(s*u,v,r) for s in SIDES for u,v,r in
          [(28,35,2.86),(24,-31,2.86)]],m.smoke)
    paint.serial(lid.offset(3.37),-19,-22,38,7.55)
    paint.tally(lid.offset(3.37),-12,-8,3,12.,4.38)
    for s in SIDES:
        line('Vault • raised bead',lid,[(s*46,-32),(s*47,38),(s*34,56)],m.silver,.71,.11)

    vents = []
    for i in range(6):
        z = 49.+i*11.34
        w = 52.-1.45*i
        vents.append(rounded([(-w,z),(w,z),(w-1.,z+5.72),(-w+1.,z+5.72)],2.24,4))
    cover = bilateral([(68,TOP),(68,126),(85,114),(85,57),(64,43),(64,21),(43,6)])
    die('Occiput • plenum',back.offset(-7.42),cover,m.black,18.,6.,1.63,6.)
    die('Occiput • heat exchanger',back,cover,m.slate,8.,6.4,1.3,5.7,vents,m.ash)
    for i in range(6):
        z = 49.34+i*11.34
        w = 53.-1.45*i
        line('Plenum • lip',back,[(-w,z),(w,z)],m.titan,.6,-1.54)
    bolts(back,[(s*u,v,r) for s in SIDES for u,v,r in
         [(62.,60.,3.32),(61.,102.,3.32),(49.,179.,4.),(48.,31.,3.52)]],m.graphite)
    # Positive identification on the side opposite the eyes.
    paint.en_mark(back,-53,128)
    paint.serial(back,-24,26,48,7.8,m.chalk)
    for s in SIDES:
        paint.bar(back,s*60-2.4,124.,4.8,34.,m.orange)


def shroud():
    group('11 | Rear panel set')
    for s in SIDES:
        d = belt.other(s)
        name = side(s)
        path = [(355,-12),(369,3),(383,0),(414,-15),(464,-4),(467,-75),
                (450,-97),(455,-126),(361,-161),(315,-143),(310,-99),
                (327,-78),(363,-62)]
        # Two removable side skins and a split line for the terminal box.
        die('Occiput • underpan '+name,d.offset(-6),path,m.smoke,19.,8.,1.69,6.)
        die('Occiput • cover '+name,d,path,m.grey,9.4,8.,1.43,6.,rim=m.ash)
        bolts(d,[(390,-24,4.),(449,-18,3.66),(369,-134,4.63),(438,-105,3.35),
                 (334,-115,3.26)],m.black)
        split = [(353,-76),(390,-70),(411,-56),(462,-49)]
        line('Occiput • upper joint',d,split,m.ink,.76,.14)
        line('Occiput • upper lip',d,[(u,z-1.6) for u,z in split],m.ash,.52,.14)
        paint.serial(d,395,-91,42.,7.2,m.stencil,775+s)
        paint.tally(d,356,-118,4,19.,6.2)
        paint.rub(d,[(437,-47,3,23),(347,-139,6,3),(403,-26,17,-6)])
        cheek = [(286,-86),(335,-71),(342,-77),(310,-100),(312,-143),
                 (291,-160),(246,-155),(223,-126),(229,-107),(263,-104)]
        die('Occiput • rear bearing arm '+name,d.offset(-4.),cheek,m.graphite,
            22.,6.,1.88,5.,rim=m.titan)
        bolts(d.offset(-4.),[(277,-118,3.94),(291,-144,4.8)],m.ash)
        # Spring clip at the horizontal line over the service arm.
        clip = [(284,-98),(311,-85),(313,-90),(284,-104)]
        die('Occiput • catch',d.offset(-1.4),clip,m.gold,6.,1.6,.57)
        tube('Occiput • gland', [d(305,-74,-16),d(309,-88,-6),d(304,-100,1),
             d(293,-121,3),d(274,-139,-2)],4.74,m.rubber,3.47,m.bronze)
        # Return from the ear to the upper rear skin, underneath the seam.
        mount = dome.other(s)
        ledge = [(348,7),(377,21),(385,-3),(418,-21),(494,-5),(499,-36),
                 (412,-50),(379,-46),(359,-30)]
        die('Occiput • deck joint '+name,mount.offset(-8.),ledge,m.black,20.,6.,1.5,6.)
        for i in range(4):
            a = 411.+12.*i
            z = (-18+.24*(a-411))
            line('Deck • index',d,[(a,z-9),(a+3,z-3)],m.ash,.88,-2.)

    # The collar follows the same convex section as the terminal panel;
    # the extra material bridges the offset to the smaller rear skull.
    die('Nape • socket foundation', nape.offset(-13.2),
        bilateral([(89,33),(135,5),(127,-101),(83,-149),(37,-171)]),
        m.black,33.,10.,2.6,6.)
    shape = bilateral([(56,44),(62,25),(98,-4),(101,-69),(83,-98),
                       (95,-122),(74,-158),(32,-178)])
    die('Nape • back box',nape.offset(-2.3),shape,m.graphite,24.,7.,1.44,6.)
    pocket = rounded(bilateral([(41,-36),(61,-61),(52,-114),(31,-134)]),8.)
    die('Nape • rear bracket',nape,bilateral([(41,20),(94,-4),(98,-70),
        (78,-97),(91,-119),(65,-147),(34,-160)]),m.black,9.,6.,1.23,6.,[pocket])
    plate = bilateral([(43,24),(66,5),(64,-14),(48,-25)])
    die('Nape • terminal top',nape.offset(2.65),plate,m.ash,8.,6.,1.16,4.)
    bolts(nape.offset(2.65),[(s*51,0,3.82) for s in SIDES],m.black)
    deck = nape.offset(4.21)
    die('Nape • diagnostic',deck,bilateral([(36,11),(42,0),(36,-12)]),m.saddle,5.,3.,.86,4.)
    for i in range(7):
        x = (i-3)*9
        paint.bar(deck,x-2.71,-3.5,5.42,7.,m.light if i==0 else m.orange if i<4 else m.carbon)
    for s in SIDES:
        d = nape.other(s)
        plate = [(60,-27),(86,-20),(91,-68),(72,-94),(68,-70)]
        die('Nape • strain plate',d.offset(3.1),plate,m.smoke,10.,4.,1.21,4.,rim=m.ash)
        bolts(d.offset(3.1),[(75,-37,3.34),(79,-63,3.7)],m.titan)
        bolts(d,[(57,-120,4.),(32,-149,3.65)],m.ash)
    # A blind circular plug with a small weather cover and an indexing band.
    centre = nape(0,-81,3.)
    n = nape.normal(0,-81)
    disc('Nape • terminal',centre,n,-21.,2.,34.,m.carbon,1.)
    ring('Nape • indexing band',centre,n,-5.,5.,32.71,29.,m.ash)
    ring('Nape • boot',centre,n,-1.,6.3,28.87,20.13,m.smoke)
    ring('Nape • rim',centre,n,3.2,6.3,21.1,18.31,m.gold)
    disc('Nape • plug',centre,n,.3,3.9,17.86,m.saddle)
    bolt_circle(centre+n*6.3,n,25.,8,2.47,m.titan)
    u = V((-1,0,0))
    v = n.cross(u)
    for i in range(7):
        t = tau*i/7.
        at = centre+11.*(u*cos(t)+v*sin(t))
        disc('Nape • contact',at,n,3.,5.2,2.37,m.gold,.32,20)
    disc('Nape • datum',centre,n,3.,6.8,4.67,m.black,.23,8)


def underframe():
    group('12 | Palate and underside')
    # Support the two branches of the jaw in depth as they curl around
    # the underside. The central cervical cup seats into the rear ring.
    body('Palate • catch frame',[
        (27.,23.,24.,-261.,120.,.23),(43.,27.,32.,-253.,120.,.23),
        (62.,35.,57.,-224.,106.,.18),(79.,39.,79.,-204.,92.,.156),
        (102.,56.,94.,-180.,81.,.14),(116.,78.,124.,-146.,53.,.136),
        (124.,101.,136.,-124.,37.,.128)],m.graphite,(1,3,5))
    for s in SIDES:
        plate = plane(p(43.,162.,-222.),p(1.,.236,-.03)).other(s)
        wedge = [(-12,24),(12,26),(29,11),(31,-18),(12,-38),(-11,-34)]
        die('Chin • sidewall '+side(s),plate,wedge,m.saddle,17.,6.,1.3,5.,rim=m.ash)
        bolts(plate,[(.7,14.,3.41),(1.,-17.,3.1)],m.titan)
        plate = plane(p(77.,64.,-202.),p(.94,-.31,-1.)).other(s)
        shape = [(-32,33),(24,40),(44,12),(42,-21),(18,-35),(-23,-49),(-49,-34)]
        die('Palate • jaw return '+side(s),plate,shape,m.smoke,26.,10.,1.75,6.)
        bolts(plate,[(-18.,-30.,3.81),(27.,-11.,3.8)],m.ash)
    cap = plane(p(0,116,-257),p(0,-.52,-1.),X)
    die('Palate • underside',cap,bilateral([(20,34),(26,26),(27,-22),(17,-33)]),
        m.saddle,20.,6.,1.1)
    for i in range(5):
        x = (i-2)*6.6
        paint.bar(cap,x-1.4,-19.,2.8,38.,m.carbon)
    bolts(cap,[(0,-26,3.),(0,26.,3.)])


def build():
    spine()
    shroud()
    underframe()
