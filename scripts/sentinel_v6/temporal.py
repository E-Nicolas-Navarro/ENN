"""Lateral bearings with transverse shafts, interlocked reeved harnesses."""
from math import tau

from . import materials as m, markings as paint
from .machining import (SIDES, X, bolt_circle, bolts, circle, die, disc, group, lathe,
                        line, p, plane, ring, rounded, screw, side, tube)
from .optics import arc
from .skull import dome


def gallery(s):
    # An opening around the upper bank of the bearing exposes the wiring
    # that arrives from the oblong maintenance hatch in the parietal tile.
    d = dome.other(s)
    border = [(230,36),(352,36),(379,12),(375,-12),(350,-39),(333,-46),
              (320,-32),(311,-7),(230,-4)]
    port = rounded([(239,29),(348,29),(361,13),(348,-11),(323,-14),
                    (314,1),(246,3)],6.)
    die('Temple • bridge '+side(s),d,border,m.graphite,9.,6.,1.42,5.,[port],m.ash)
    die('Temple • cable tray',d.offset(-12.),border,m.black,20.,6.,1.9)
    for j,(u,mat) in enumerate([(246,m.bronze),(269,m.black),(297,m.rubber),
                               (328,m.copper),(346,m.smoke)]):
        tube('Temple • harness', [d(u,35,-13),d(u+4.,23,-6.2),
             d(u+3.,14,-5.),d(u-2.,-6.,-7.)], 3.71,
             mat, 2.41 if j%2==0 else None,m.graphite,False)
    bolts(d,[(238.,8.,3.13),(360.,-10.,3.34)],m.black)
    lower = [(326,-20),(347,-18),(370,7),(394,-11),(403,-42),(366,-92),(319,-98),
             (278,-112),(236,-103),(244,-84),(305,-76),(320,-61)]
    band = d.offset(-8.)
    die('Temple • rear saddle',band,lower,m.smoke,23.,7.,1.6,6.,rim=m.titan)
    bolts(band,[(346,-51,4.36),(321,-79,3.4),(377,-35,3.21)],m.graphite)
    paint.bar(band,295,-90,22.,3.4,m.orange)


def drum(s):
    name = side(s)
    c,n = p(s*154.,-32.,-9.),X*s
    disc('Auditory • pad '+name,c,n,-24.,11.,63.,m.black,1.53,88)
    ring('Auditory • flange',c,n,9.,14.,62.,48.,m.graphite,.79,88)
    lathe('Auditory • shell '+name,c,n,
          [(10,57),(16,58.3),(22,55),(26,51.5),(26,40.4),(23,38),(11,38)],m.smoke,.88,96)
    ring('Auditory • slip ring',c,n,13.,18.,58.45,55.,m.ash,.59,96)
    ring('Auditory • tool fence',c,n,24.,26.4,51.3,49.6,m.titan,.28,96)
    for j in range(3):
        a = j*tau/3 + .293
        arc('Auditory • wear block',c,n,a+.18,a+1.89,40.5,48.51,25.3,27.,
            m.ash if s>0 else m.graphite)
        arc('Auditory • witness',c,n,a+.73,a+.914,43.,45.8,26.9,27.22,
            m.orange if j==2 else m.stencil)
    bolt_circle(c+n*26.78,n,44.36,6,2.65,m.black,.84)
    disc('Auditory • well',c,n,-4,12.,45.,m.carbon)
    ring('Auditory • liner',c,n,8.,25.74,39.,35.6,m.rubber)
    ring('Auditory • ground race',c,n,9.,22.,36.2,32.,m.titan)
    ring('Auditory • contact race',c,n,11.,20.3,32.31,29.4,m.bronze)
    bolt_circle(c+n*20.,n,30.7,12,1.28,m.ash,.375)
    for i in range(4):
        ring('Auditory • convolution',c,n,11.,19.+i*.78,28-i*3.44,26-i*3.44,m.graphite,.57,80)
    if s>0:
        lock = plane(p(180.36,-32.,-9.),X)
        cover = [(-9,29),(-6,38),(1,41),(6,38),(10,24),(17,5),(30,-12),(31,-21),
                 (26,-27),(14,-26),(-16,-26),(-27,-27),(-32,-19),(-30,-12),(-17,6)]
        die('Auditory • retaining clover',lock,cover,m.saddle,10.,6.4,1.29,4.,
            [circle(0,0,10.41)],m.ash)
        bolts(lock,[(0,32,4.),(-22,-18,4.14),(21,-18,4.14)],m.titan)
        line('Auditory • index',lock,[(-7,-21),(7,-21)],m.ash,.68)
    else:
        # The secondary cartridge has an exposed castellated centre rather
        # than a locking clover. Both shaft centres remain coaxial.
        ring('Auditory • range washer',c,n,15.,26.2,21.2,15.2,m.ash,.39)
        for i in range(10):
            a = i*tau/10
            arc('Auditory • tooth',c,n,a,a+.38,15.4,20.8,26.,27.5,m.smoke)
    disc('Auditory • axle '+name,c,n,11.,29.,10.21,m.black,.67)
    ring('Auditory • retainer',c,n,23.,30.,14.28,9.37,m.graphite,.68,64)
    ring('Auditory • seal',c,n,29.2,30.,10.16,7.13,m.gold,.23)
    disc('Auditory • head',c,n,24.,31.,6.82,m.smoke,1.1)
    disc('Auditory • spindle socket',c,n,30.,31.2,3.24,m.dark,.14,6)


def yoke(s):
    n = X*s
    pt = p(157*s,44.,13.)
    disc('Temple • forward bush',pt,n,-20.,14.,23.4,m.black,.96)
    lathe('Temple • secondary dial',pt,n,[(11.,21.4),(17.,21.4),(20.,18.),
          (20.,13.),(12.,13.)],m.ash if s>0 else m.smoke,.59)
    ring('Temple • dial bearing',pt,n,17.4,20.,14.,11.45,m.saddle)
    disc('Temple • dial face',pt,n,12.,19.67,11.88,m.graphite)
    disc('Temple • dial slot',pt,n,19.3,20.3,6.2,m.black,.21,8)
    arc('Temple • alignment',pt,n,2.878,3.319,14.,17.,19.54,20.43,m.orange)
    bolt_circle(pt+20*n,n,15.55,6,1.64,m.smoke,.17)
    # An angled brace runs from the forward boss down to the jaw pivot.
    brace = plane(p(158,0,0),X).other(s)
    pad = [(-18,-6),(-39,-6),(-53,-18),(-59,-43),(-42,-72),(-22,-88),(-3,-98),
           (23,-96),(30,-68),(5,-51)]
    die('Temple • forked brace '+side(s),brace,pad,m.smoke,18.2,7.,1.21,4.,
        [rounded([(-30,-41),(-38,-24),(-47,-31),(-53,-42),(-40,-58)],4.)],m.ash)
    bolts(brace,[(-25,-24,3.12),(-51,-33,2.69),(-39,-66,3.45)],m.ash)
    tube('Temple • power sleeve', [p(166*s,5,-42),p(171*s,22,-54),
         p(169*s,29,-68),p(157*s,17,-84)],5.12,m.black,3.58,m.titan)
    tube('Temple • pilot cable', [p(173*s,39,33),p(173*s,31,39),
         p(173*s,22,48),p(171*s,20,57)],2.65,m.titan)
    for j in range(2):
        q = p(156*s,38.+14*j,-24.-(j%2)*10)
        disc('Temple • bypass',q,n,-4.,7.,6.3,m.graphite,.67,32)
        ring('Temple • bypass lining',q,n,6.,8.4,6.5,5.24,m.titan,.28,36)
        screw(q+7*n,n,4.9,m.black)


def build():
    for s in SIDES:
        group('10 | Temporal drive '+side(s))
        gallery(s)
        drum(s)
        yoke(s)
