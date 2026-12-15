"""Mandibular arch: an actual U-section from the chin to the two pivots."""
from math import cos, sin

from . import markings as paint, materials as m
from .machining import (SIDES, X, Surface, bilateral, body, bolt_circle, bolts, die,
                        disc, group, lathe, line, p, plane, ring, rounded, screw, side,
                        tube)
from .optics import pickup

HINGE = (144., -10., -91.)


def span(u,z):
    a = u/159.
    return p(152.*sin(a)*(1.+.00094*(z+130.)),
             -3.+172.*cos(a)*(1.+.00047*(z+115.)),z)


arch = Surface(span)
malar = Surface(lambda u,z:p(172.*sin(u/173.),182.*cos(u/173.)-6.,z))
chin = Surface(lambda x,z:p(x,191.-.113*(z+195)-.0058*(z+203)**2-.0063*x*x,z))


def zygoma(s):
    name = side(s)
    d = malar.other(s)
    support = [(100,-50),(147,-6),(186,-7),(225,-13),(202,-60),
               (157,-78),(131,-82),(122,-81)]
    die('Zygoma • undercut '+name, d.offset(-10),support,m.black,29.,6.,1.69,5.)
    path = [(111,-49),(138,-27),(165,-21),(211,-16),(195,-45),(188,-50),
            (132,-78)]
    die('Zygoma • seat '+name,d.offset(-3.8),path,m.smoke,10.,5.,1.5,4.)
    die('Zygoma • malar panel '+name,d,path,m.grey,8.6,4.81,1.32,4.,rim=m.ash)
    bolts(d, [(176,-36,4.7),(197,-25.6,2.83)],m.smoke)
    paint.serial(d,132,-52,28,6.13,m.ink,725+s)
    paint.serial(d,141,-59,12,2.27,m.stencil,106)
    paint.bar(d,158,-53,4.,1.59,m.stencil)
    line('Zygoma • fold',d,[(120,-48),(142,-31),(163,-26),(192,-22)],
         m.stencil,.41,.19)
    paint.rub(d,[(124,-48,6,3),(140,-68,8,5),(168,-33,-3,3)],55+s)
    # Headphone wiring lies behind the outside corner of the orbit.
    tube('Zygoma • upper lead', [p(157*s,55,1),p(151*s,75,-13),
         p(151*s,71,-32),p(152*s,53,-49)],5.4,m.rubber,3.65,m.graphite)


def channel(s):
    d = arch.other(s)
    name = side(s)
    outline = [(53,-92),(84,-73),(145,-48),(188,-30),(217,-25),(237,-47),
               (245,-69),(212,-112),(131,-174),(63,-196),(55,-182)]
    cavity = rounded([(73,-132),(107,-94),(147,-68),(183,-54),(197,-58),
                      (186,-97),(158,-129),(101,-162),(87,-164),(76,-155)],7.)
    die('Cheek • deep well '+name,d.offset(-24.),outline,m.carbon,22.,6.,1.5)
    die('Cheek • inner return '+name,d.offset(-4.),outline,m.black,24.,6.2,1.6,5.,[cavity])
    die('Cheek • channel '+name,d,outline,m.graphite,9.,6.2,1.3,4.1,[cavity],m.ash)
    line('Cheek • bright reveal',d,cavity,m.titan,.54,-.04,True)
    bolts(d,[(69,-165,4.67),(77,-173,2.64),(182,-48,3.67),(202,-76,4.),(137,-62,3.6)],m.ash)
    foot = [(86,-133),(96,-111),(121,-93),(140,-90),(150,-102),
            (139,-132),(109,-153),(94,-156),(87,-150)]
    die('Cheek • sensor bed '+name,d.offset(-18),foot,m.saddle,10.,5.,1.3)
    # Both sensors sit on the same curved cross-section and aim outward.
    x,z = 119.5,-121.
    n = d.normal(x,z)
    pt = d(x,z,3.2)
    pickup('Suborbital '+name, pt,n,18.35,True,m.blackout)
    ring('Sensor • shroud',pt,n,-12,-4.6,21.5,19.34,m.titan,.48)
    ring('Sensor • front guard',pt,n,-6.,-3.8,21.8,20.26,m.bronze,.47)
    die('Cheek • collector foot '+name,d.offset(-12.5),
        [(84,-136),(105,-124),(108,-142),(100,-152),(87,-153)],
        m.graphite,14.,3.2,.91)
    for i in range(3):
        u,z = 87+i*1.63,-137.-i*5.1
        louvre = [(u,z),(u+13.14,z+6.9),(u+13.44,z+3.54),(u+.8,z-3.)]
        die('Cheek • collector fin',d.offset(-4),louvre,m.gold,11.,.79,.41,3.)
    tube('Cheek • braided feed', [d(133,-107,-9),d(148,-102,-11),
         d(163,-94,-13),d(174,-74,-11),d(173,-61,-7)],5.33,m.black,2.36,m.ash)
    tube('Cheek • return', [d(108,-103,-10),d(123,-89,-17),
         d(146,-78,-18),d(153,-65,-17)],3.18,m.bronze)
    if s > 0:
        paint.caution(d,159,-55,.78,m.ash)
    else:
        paint.bar(d,144,-57,12,1.49,m.ash)


def ramus(s):
    d = arch.other(s)
    name = side(s)
    support = [(24,-194),(76,-182),(140,-144),(206,-91),(225,-71),(253,-69),
               (291,-105),(260,-133),(200,-159),(124,-214),(61,-248),(31,-248)]
    die('Jaw • rail '+name,d.offset(-4.5),support,m.black,36.,10.,1.93,5.)
    pad = [(43,-195),(90,-178),(156,-136),(207,-100),(225,-106),
           (212,-141),(177,-174),(88,-233),(59,-247),(42,-238)]
    die('Jaw • load carrier '+name,d.offset(1.3),pad,m.smoke,14.,9.,1.89,5.,rim=m.ash)
    guard = [(49,-200),(60,-191),(97,-177),(171,-132),(193,-116),
             (201,-120),(193,-151),(178,-166),(85,-229),(65,-239),(53,-236)]
    outer = d.offset(8.9)
    die('Jaw • enamel sweep '+name,outer,guard,m.shell if s>0 else m.ivory,9.8,9.,
        2.04,4.6,rim=m.grey)
    bolts(outer,[(65,-205,3.8),(68,-228,3.86),(168,-147,4.21)],m.smoke)
    for j in range(4):
        u,z = 82+8.35*j,-204+5.15*j
        paint.bar(outer,u,z,4.13,12.8,m.orange,4.8)
    line('Jaw • scribe',outer,[(137,-155),(171,-135),(189,-123)],m.stencil,.29,.11)
    paint.rub(outer,[(142,-175,7,5),(79,-225,12,4),(145,-155,-7,-6)],112+s)
    line('Jaw • perimeter rail',d,[(67,-243),(111,-218),(186,-162),(201,-151)],
         m.ash,1.24,1.4)
    # A hard transverse hinge ties the inclined member into the temporal cup.
    pt = p(HINGE[0]*s,*HINGE[1:])
    n = s*X
    disc('Condyle • bush '+name,pt,n,-39.3,7.3,31.5,m.black,2.)
    ring('Condyle • seal',pt,n,3.,9.,29.,21.24,m.rubber,1.4)
    lathe('Condyle • contact face',pt,n,[(7,24),(11,25),(15,22),(15,17),(6,17)],
          m.ash,.81)
    ring('Condyle • brass undercut',pt,n,13.,14.9,21.5,20.,m.gold)
    disc('Condyle • lock',pt,n,8.,15.,17.,m.smoke,1.)
    ring('Condyle • lock washer',pt,n,14.,16.,13.,10.,m.graphite)
    disc('Condyle • cap',pt,n,14.3,16.3,8.,m.black,.41,12)
    disc('Condyle • hex',pt,n,16.1,16.46,4.,m.dark,0.,6)
    bolt_circle(pt+n*15,n,19,6,1.28,m.graphite)
    bolts(d.offset(1.),[(215,-109,4.),(184,-105,3.66)],m.titan)


def mentum():
    group('09 | Chin closure')
    body('Chin • heel',[(32,32,29,-264,124,.06),(44,46,35,-253,122,.089),
         (48,55,48,-242,119,.16),(52,57,53,-213,118,.21),
         (48,54,50,-199,120,.16),(38,43,41,-181,124,.11)],m.smoke,(2,4))
    # Flexible break between the breathing cartridge and the removable
    # shoe. In profile the sill carries the lip instead of a gap to daylight.
    sill = Surface(lambda x,z:p(x,194.5+.67*(z+186.)-.0023*x*x,z))
    die('Chin • throat isolator',sill,bilateral([(25,-182.5),(29,-189.8),(28,-194.)]),
        m.rubber,6.64,2.8,.88,4.)
    # A straight backing rail prevents the rising heel of an inclined
    # extrusion from cutting through the last rows of the breathing mesh.
    die('Chin • throat backing',plane(p(0.,192.,-189.)),
        bilateral([(24.,6.),(28.,0.),(25.,-5.)]),m.rubber,28.,2.4,.73,4.)
    die('Chin • pressure band',sill.offset(.47),bilateral([(23,-186.7),(24,-188.2)]),
        m.ash,1.27,.47,.22,3.)
    seat = bilateral([(34,-187.5),(47,-197.),(44,-233.),(34,-264.)])
    die('Chin • closure base',chin.offset(-6.4),seat,m.black,26.,9.,2.81,4.6)
    front = [(32,-188),(45,-198),(42,-223),(43,-235),(33,-263),(21,-263),(18,-229),
             (14,-224),(-14,-224),(-18,-229),(-21,-263),(-33,-263),(-43,-235),
             (-42,-223),(-45,-198),(-32,-188)]
    die('Chin • ceramic shoe',chin,front,m.ivory,14.,6.1,2.,3.66,rim=m.grey)
    bolts(chin,[(-31,-209,3.72),(31,-209,3.72)],m.graphite)
    line('Chin • latch impression',chin,[(-21,-189),(-17,-196),(-15,-197),
         (15,-197),(17,-196),(21,-189)],m.ash,.4,.14)
    paint.rub(chin,[(4,-220,1,8),(-32,-225,4,4)],22)
    for s in SIDES:
        bolts(chin,[(s*25.,-233,1.26),(s*25.,-237.,1.07)],m.gold)
        pt = p(s*39,137,-226)
        disc('Chin • pin '+side(s),pt,s*X,-16,11,18,m.rubber,1.4)
        ring('Chin • bush',pt,s*X,8,13,15,11,m.ash,.84)
        disc('Chin • retainer',pt,s*X,8,14,10.8,m.black,.85)
        screw(pt+s*X*14,s*X,5.,m.saddle)
    # The contrast shoe rounds underneath the chin instead of stopping
    # on a cut plane at the bottom of the frontal view.
    tip = Surface(lambda x,z:p(x,195.-.006*x*x-.017*(z+233.)**2,z))
    pad = bilateral([(14.9,-226),(17.,-232),(19.,-257),(18.,-265)])
    die('Chin • lower shoe',tip,pad,m.ash,19.,4.8,1.3,3.76,rim=m.silver)
    bolts(tip,[(s*x,z,r) for s in SIDES for x,z,r in
               [(9.,-232,2.67),(11.,-252,2.33),(9.,-261.,1.85)]],m.graphite)
    line('Chin • band',tip,[(-16,-242),(16,-242)],m.bronze,.39,.14)


def build():
    group('08 | Cheek channels')
    for s in SIDES:
        zygoma(s)
        channel(s)
    group('09 | Jaw links')
    for s in SIDES:
        ramus(s)
    mentum()
