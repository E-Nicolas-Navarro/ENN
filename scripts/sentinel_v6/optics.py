"""Two different objective cartridges in a single transverse machined rail."""
from math import cos, sin, sqrt, tau
from . import markings as paint, materials as m
from .machining import (FRONT, SIDES, Surface, bolts, circle, die, disc, frame, group,
                        lathe, line, lines, link, p, plane, ring, screw, shell, side,
                        tube)

EYE_X = 75.
SEAT = 183.
RADII = {-1: 29.9, 1: 44.7}


def glass(name, origin, axis, radius, mat, steps=24, segments=88):
    # Two spherical surfaces meet on a ground cylindrical edge. Keep a
    # thickness even at the equator, not a coincident outer/inner surface.
    u,v,n = frame(axis)
    def row(t, curvature, offset):
        sag = sqrt(curvature**2-t*t)-sqrt(curvature**2-1)
        centre = origin+n*(sag+offset)*radius
        return [centre+radius*t*(u*cos(i*tau/segments)+v*sin(i*tau/segments))
                for i in range(segments)]
    rows = [row(j/steps,1.88,-.048) for j in range(1,steps+1)]
    rows.extend(row(j/steps,1.48,0.) for j in range(steps,0,-1))
    lens = shell(name,rows,mat,sharp=(steps-1,steps),centre=origin)
    lens.visible_shadow = False
    return lens


def arc(name, origin, n, start, end, r0, r1, lo, hi, mat):
    u, v, n = frame(n)
    count = max(3, int((end-start)*18))
    strip = []
    for i in range(count+1):
        a = start + (end-start)*i/count
        ray = u*cos(a) + v*sin(a)
        # Tangent cross radial points back down the barrel.
        strip.append([origin + h*n + r*ray for r,h in
                      [(r0,lo),(r0,hi),(r1,hi),(r1,lo)]])
    return shell(name,strip,mat,bevel=.09)


def survey():
    s = 1
    suffix = 'R'
    group('04 | Survey optic R')
    origin = p(s*EYE_X,SEAT,0)
    n = FRONT
    u,v,_ = frame(n)
    unit = RADII[s]/80.
    # Both lens centres are exactly on the optical datum, Z = 0. The
    # diameter changes the internal machining, never the depth of the seat.
    def turn(label, profile, mat, bevel=.48):
        return lathe(label,origin,n,[(h*unit,r*unit) for h,r in profile],
                     mat,bevel*unit,96)
    def hoop(label,lo,hi,ro,ri,mat,bevel=.55):
        return ring(label,origin,n,unit*lo,unit*hi,ro*unit,ri*unit,mat,unit*bevel,80)
    def base(label,lo,hi,r,mat):
        return disc(label,origin,n,lo*unit,hi*unit,r*unit,mat,.41*unit,72)

    ring('Orbital socket '+suffix, origin, n, -70.5, -29., 87*unit, 69*unit,
         m.black, .89, 88)
    turn('Lens • elastomer boot', [(-77,78),(-60,85),(-57,85),(-55,81),(-24,81),
         (-20,86),(-12,86),(-11,76),(-17,72),(-77,72)], m.rubber,1.45)
    turn('Lens • focus sleeve', [(-66,72),(-32,78),(-10,78),(-6,80),(1,80),
         (6,75),(6,68),(-12,64),(-15,61),(-66,61)], m.smoke,1.22)
    hoop('Lens • friction ring', -11,-7,81,78,m.bronze)
    hoop('Lens • polished bound', -7.8,-6.2,81.1,79,m.silver,.28)
    turn('Lens • bayonet rim', [(-12,72),(5,75),(7,74),(11,71),(11,67),
         (8,66),(6,64.6),(-12,64.6)],m.ash,.52)
    hoop('Lens • retaining wire',10.9,11.5,70.1,68.1,m.silver,.19)
    hoop('Lens • lacquered edge',5.2,7.7,65.8,64.4,m.black)
    hoop('Lens • inner lip',4.8,6.2,64.8,62.8,m.gold,.29)
    hoop('Lens • weather seal',-14,4.7,63.,60.1,m.rubber)
    hoop('Lens • meniscus seat',-6,2.85,60.3,58.6,m.copper,.22)

    for i in range(6):
        a = tau*i/6+.243
        arc('Bayonet • nib', origin,n,a-.077,a+.077,66.4*unit,72.6*unit,
            10.4*unit,12.5*unit,m.titan)
        at = origin+(n*12.45+69.4*(u*cos(a)+v*sin(a)))*unit
        screw(at,n,1.62*unit,m.graphite,'Bayonet • fastener')
    ticks = []
    for i in range(96):
        a = i*tau/96+.021
        ray = u*cos(a)+v*sin(a)
        if i % 12:
            ticks.append([origin+unit*(n*h+ray*r) for h,r in [(1.1,80.14),(5.4,75.79)]])
        else:
            arc('Lens • collar index', origin,n,a-.047,a+.047,74.8*unit,78.2*unit,
                3.7*unit,5.58*unit,m.titan)
    lines('Lens • knurling',ticks,.199,m.ash,0)

    base('Lens • rear body',-89,-70,71,m.graphite)
    hoop('Lens • stop well',-72,-2,62,58,m.ruby)
    for i in range(5):
        h = -4.-6.2*i
        r = 57.-5.4*i
        turn('Lens • baffle', [(h-7,61),(h,61),(h,r+1.3),(h-1,r),(h-4,r+2),
             (h-7,r+2)], (m.ruby,m.bronze,m.black,m.ruby,m.carbon)[i],.35)
        hoop('Lens • turned line',h-.3,h+.44,r+2.7,r+1.6,m.copper if i%2==0 else m.ash,.14)
    hoop('Iris • mount',-70,-32,38,26,m.black)
    hoop('Iris • silvering',-37,-31,26,23,m.gold)
    hoop('Iris • index',-42,-30,23,19.2,m.carbon)
    hoop('Iris • light trap',-41,-30,19.2,18,m.ash)
    hoop('Iris • collector',-52,-34.6,20,13,m.ruby)
    hoop('Iris • scattering ring',-43,-35,13,8.4,m.copper)
    hoop('Iris • corona',-40,-34,8.5,6.9,m.light,.2)
    base('Iris • cathode R',-40,-34.35,6.99,m.hot)
    glass('Lens • glass R', origin+n*(1.69*unit), n, 59.4*unit, m.lens)
    # The rectangular lock sits on the lower quadrant of the large barrel.
    tab = plane(p(109.,174.7,-34.5),p(.12,1.,-.12),p(.743,0.,.67))
    die('Survey • exposure lock',tab,[(-9.,7.),(9.,7.),(9.,-8.5),(-9.,-8.5)],
        m.bronze,19.,1.6,.61,3.2,rim=m.ash)
    for x in (-3.1,.4):
        paint.bar(tab,x,-4.7,2.7,9.,m.chalk)
    for j in range(3):
        a = -.3-j*.47
        r = (57.-5.4*j)*unit
        h = (-4.-6.2*j)*unit
        arc('Survey • baffle inlay',origin,n,a-.38,a,r+.12,r+1.05,
            h-.63,h+.24,m.gold if j==0 else m.copper)


def pickup(label, pt, n, r, window=True, hue=None):
    n = n.normalized()
    disc(label+' • mounting',pt,n,-1.89*r,-.42*r,1.135*r,m.black,.85,48)
    lathe(label+' • body',pt,n,[(-.72*r,1.04*r),(-.26*r,1.07*r),(-.14*r,r),
          (0.,r),(.076*r,.885*r),(.076*r,.653*r),(-.72*r,.653*r)],m.graphite,.48,64)
    ring(label+' • rim',pt,n,.036*r,.108*r,.909*r,.797*r,m.ash,.29)
    ring(label+' • polished thread',pt,n,.091*r,.117*r,.875*r,.841*r,m.silver,.09)
    ring(label+' • coupling',pt,n,-.27*r,.077*r,.812*r,.71*r,m.gold,.24)
    ring(label+' • absorber',pt,n,-.47*r,.007*r,.71*r,.498*r,m.black,.28)
    ring(label+' • seat',pt,n,-.24*r,-.041*r,.523*r,.45*r,m.bronze,.19)
    disc(label+' • film',pt,n,-.56*r,-.35*r,.701*r,hue or m.jade)
    if not window:
        disc(label+' • contact',pt,n,-.52*r,.13*r,.462*r,m.gold)
        disc(label+' • drive',pt,n,.126*r,.17*r,.218*r,m.saddle,0.,6)
        return
    ring(label+' • stop',pt,n,-.36*r,-.296*r,.35*r,.3*r,m.ash,.14)
    ring(label+' • diode',pt,n,-.36*r,-.29*r,.177*r,.142*r,m.copper,.13)
    disc(label+' • return',pt,n,-.36*r,-.27*r,.069*r,m.silver,.11)
    glass(label+' • window',pt,n,.543*r,m.crystal,14,56)


def rail(s):
    group('04 | Orbital frame')
    r = RADII[s]
    # A continuous stepped carrier wraps around the corner of the face.
    # Each bore has its cartridge diameter, not a squashed circular decal.
    d = Surface(lambda x,z:p(x,160.-.0024*(x-50)**2-.00069*z*z,z)).other(s)
    plate = [(15.,12),(35,49),(61,57),(93,66),(123,60),(140,43),(141,-10),
             (113,-43),(92,-51),(65,-51),(43,-42),(20,-23)]
    port = circle(EYE_X,0,r*.976,64)
    die('Orbit • isolator '+side(s),d.offset(-9),plate,m.rubber,34.,8.,1.9,5.,[port])
    die('Orbit • escutcheon '+side(s),d,plate,m.smoke,11.,7.,1.59,5.,[port],rim=m.ash)
    line('Orbit • relief seam',d,[(28,30),(38,47),(64,54),(92,62),(119,57)],
         m.graphite,1.17,.18)
    bolts(d,[(89,55,4.25),(132,21,3.92),(110,-31,3.74),(41,35,3.16)],m.titan)
    # Side cells keep the same vertical registration on both sides but
    # the on-axis survey objective leaves less space for service lines.
    pickup('Range cell '+side(s),p(120*s,172,39),p(.214*s,1.,.047),13.18)
    pickup('Bus contact '+side(s),p(s*129,160,-6),p(.325*s,1.,-.03),8.72,False)
    bolts(d,[(123,16,3.7)],m.ash,'Orbit • lock')


def feeder():
    a,b = p(-105,168,36),p(-31,168,36)
    n = (b-a).normalized()
    link('Optical bus • stem', a,b,4.2,m.gold)
    for i,(t,w,r) in enumerate([(0,6,6.7),(9,7,5.8),(18,9,6.17),(28,2,5.4),
                               (32,2,5.4),(37,5,5.69),(59,6,6.63),(66,9,6.31)]):
        ring('Optical bus • terminal',a,n,t,t+w,r,3.8,m.ash if i%3 else m.graphite,.41,32)
    tube('Optical bus • fly lead', [p(-58,161,-20), p(-45,164,-27),
         p(-35,166,-26), p(-30,170,-16), p(-18,174,-7)], 2.18, m.copper)


def rangefinder():
    """Short-range cartridge. Different machine, not a scaled survey lens."""
    group('04 | Range optic L')
    seat = p(-EYE_X,SEAT,0.)
    n = FRONT
    u,v,_ = frame(n)
    # Both seats are machined into the same rail. This insert is shorter
    # than the survey one and has an eccentric, lugged retaining flange.
    ring('Orbital socket L',seat,n,-66.,-28.,33.2,26.4,m.black,1.,72)
    d = plane(seat-19.2*n)
    outline = [(-36,9),(-23,29),(-9,33),(16,32),(34,17),(35,-14),
               (20,-32),(4,-40),(-17,-36),(-36,-16)]
    die('Range • clocking plate',d,outline,m.graphite,18.,5.,1.17,4.,
        [circle(0,0,27.88,68)],m.ash)
    bolts(d,[(-27,18,2.35),(30,-12,2.69),(-7,-34,2.31)],m.silver)
    ring('Range • bay seal',seat,n,-23.,-15.,32.82,24.9,m.rubber,.86,80)
    ring('Range • castellated lock',seat,n,-16.,-11.6,31.7,25.7,m.saddle,.7,80)
    ring('Range • gold band',seat,n,-12.2,-11.3,31.06,28.9,m.gold,.11,80)
    lathe('Range • focus body',seat,n,[
        (-40.,26.6),(-16.,27.8),(-14.,29.2),(-8.3,29.2),
        (-6.5,27.42),(-3.6,27.42),(-2.,25.94),(-2.,21.13),
        (-6.1,19.66),(-28.,19.66),(-40.,21.)],m.smoke,.66,80)
    ring('Range • adjusting ring',seat,n,-9.7,-7.9,29.5,26.,m.titan,.22,80)
    ring('Range • fine ring',seat,n,-7.82,-6.4,28.09,24.66,m.gold,.18,80)
    # Three scalloped jaws stand proud of a continuous brushed sleeve.
    lathe('Range • milled bezel',seat,n,[
        (-7.1,25.95),(-4.3,27.),(-3.1,27.),(.6,24.44),(.6,21.8),
        (-1.3,20.6),(-8.2,19.97),(-8.1,23.31)],m.ash,.32,88)
    ring('Range • edge wire',seat,n,.34,.93,24.71,24.23,m.silver,.11,88)
    for i in range(3):
        a = i*tau/3+.21
        arc('Range • grip',seat,n,a-.47,a+.46,25.7,28.65,-6.2,-1.4,m.titan)
        arc('Range • centre groove',seat,n,a-.067,a+.067,25.7,28.65,-1.6,-1.19,m.black)
        screw(seat+n*.61+22.97*(u*cos(a)+v*sin(a)),n,1.1,m.smoke,'Range • dog screw')
    teeth = []
    for i in range(54):
        a = i*tau/54
        direction = u*cos(a)+v*sin(a)
        teeth.append([seat+direction*r+n*h for r,h in ((29.24,-12.),(29.24,-9.72))])
    lines('Range • milling',teeth,.238,m.ash,0)
    ring('Range • flange',seat,n,-13.8,-1.3,21.4,18.64,m.black,.43,80)
    ring('Range • seating wire',seat,n,-3.,-1.8,19.63,18.31,m.gold,.28,72)
    # A smaller pupil sits behind a deep stepped black aperture. Its
    # cathode is a warm pilot, not a second full-strength orange emitter.
    disc('Range • backing',seat,n,-39.,-26.,23.2,m.smoke,.6,64)
    at = seat-n*3.8
    ring('Range • pilot well',at,n,-23.,2.1,19.33,17.19,m.blackout,.37,72)
    for i in range(4):
        h = -3.-2.21*i
        r = 16.74-i*1.92
        lathe('Range • internal step',at,n,[(h-4.,18.),(h,18.),(h,r+1.1),
              (h-.66,r),(h-4.,r)],m.saddle if i==1 else m.black,.19,72)
        ring('Range • turned edge',at,n,h-.38,h+.16,r+.96,r+.53,
             m.copper if i%2==1 else m.ash,.08,72)
    ring('Range • collector',at,n,-23.,-10.,13.,6.2,m.ruby,.42,64)
    ring('Range • stop',at,n,-23.,-12.,7.,3.83,m.black,.22,64)
    ring('Range • rim',at,n,-16.,-11.72,4.67,3.72,m.bronze,.26,64)
    ring('Range • signal rim',at,n,-22.7,-14.54,3.94,2.64,m.gold,.22,48)
    disc('Range • pilot L',at,n,-23.,-14.97,2.7,m.range_light,.21,48)
    glass('Lens • glass L',at,n,18.41,m.lens,22,80)


def build():
    for s in SIDES:
        rail(s)
    survey()
    rangefinder()
    group('04 | Orbital frame')
    feeder()
