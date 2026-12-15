"""A central lattice intake, pivoting key and the folded ivory nose."""
from math import cos, pi
from . import markings as paint, materials as m
from .machining import (SIDES, V, X, Surface, bilateral, bolts, die, disc, group, line,
                        lines, p, plane, ring, rounded, side)


def mesh_filter(label, host, boundary, spacing, wire, metal=m.gauze):
    """Two sets of staggered wires woven inside a convex crimped aperture."""
    for sign in (-1,1):
        limits = [x+sign*.74*z for x,z in boundary]
        runs = []
        for i in range(int(min(limits)//spacing), int(max(limits)//spacing)+1):
            cut = i*spacing
            ends = []
            for j, b in enumerate(boundary):
                lo, hi = limits[j-1],limits[j]
                if (lo>cut) != (hi>cut):
                    t = (cut-lo)/(hi-lo)
                    ends.append(V(boundary[j-1]).lerp(V(b),t))
            if len(ends)!=2 or (ends[1]-ends[0]).length < wire*.6:
                continue
            a,b = ends
            k = max(2,int((a-b).length*4./spacing))
            path = []
            for j in range(k+1):
                u,v = a.lerp(b,j/k)
                height = sign*wire*1.11*cos(pi*(i+(u-sign*.74*v)/spacing))
                path.append(host(u,v,height))
            runs.append(path)
        lines(label+' • gauze',runs,wire,metal,1)
    line(label+' • crimp',host,boundary,m.ash,1.13,.45,True)


def intake():
    group('05 | Intake cartridge')
    # This whole cassette is inclined together on the median plane.
    d = plane(p(0,198,34), p(0,1,.235))
    rim = bilateral([(25,29),(35,12),(18,-24)])
    port = bilateral([(17.9,17),(22,10),(11,-15.4)])
    die('Intake • insulator', d.offset(-12), rim,m.dark,25.,4.,1.53,5.)
    die('Intake • carrier',d.offset(-3.1),rim,m.graphite,11.,4.8,1.05,5.,
        [rounded(port,3.)])
    die('Intake • rolled frame',d,bilateral([(23.3,27.4),(32.6,12),(16.8,-22.8)]),
        m.ash,9.,3.2,1.1,3.4,[rounded(port,3.)],rim=m.silver)
    die('Intake • rebate',d.offset(-1.6),bilateral([(22,24),(29,10),(15,-20)]),
        m.smoke,9.,3.5,.84,3.4,[rounded([(x*.924,z*.905) for x,z in port],2.8)])
    mesh_filter('Intake',d.offset(-4.),rounded(port,3.),2.52,.34,m.ash)
    bolts(d,[(-25,13,2.53),(25,13,2.53)],m.graphite)
    slot = plane(p(0,187,68),p(0,1,.169))
    die('Bridge • cap socket',slot,bilateral([(17,10),(22,-8)]),m.smoke,22.,2.6,.8,4.)
    die('Bridge • brass key',slot.offset(2.),bilateral([(15,6),(17,-3)]),m.gold,4.,2.4,.65)
    die('Bridge • notch',slot.offset(2.6),bilateral([(13,5),(14,0)]),m.black,2.,1.,.28)
    paint.bar(slot.offset(2.62),-9.8,1.4,19.6,.82,m.silver)
    for s in SIDES:
        # Tiny amber side contacts laid on the actual oblique edge.
        rim_normal = p(.897*s,.13,-.433)
        seat = plane(p(27.8*s,192,26),rim_normal)
        for i in range(3):
            die('Intake • side contact',seat, [(-2.2,i*4-6),(2.2,i*4-6),
                (2.2,i*4-3.4),(-2.2,i*4-3.4)],m.orange,3.,.45,.23,3.)


def hinge():
    # A black carrier fills the web between filter, hinge and two objectives.
    mount = plane(p(0,181,-5))
    die('Bridge • suspension',mount, bilateral([(15,72),(32,57),(37,29),
         (21,14),(21,-29),(42,-55),(39,-85)]),m.graphite,74.,4.,1.65)
    face = plane(p(0,198,-4),p(0,1,.08))
    die('Bridge • strut',face,bilateral([(18,21),(13,-19)]),
        m.ash,22.,2.6,1.1,5.,rim=m.silver)
    die('Bridge • fork',face.offset(1.6),bilateral([(13,9),(10,1),(11,-9)]),m.smoke,10.,1.5,.51)
    bar = p(0,206,-14)
    disc('Bridge • through spindle',bar,X,-16.2,16.2,3.47,m.ash)
    ring('Bridge • pivot',bar,X,-8.4,8.4,6.15,3.61,m.gold,.6)
    for s in SIDES:
        ring('Bridge • fork lug',bar,s*X,8.6,14.3,5.57,3.6,m.ash,.47)
        disc('Bridge • pivot head',bar,s*X,14.4,15.66,4.9,m.graphite)
        disc('Bridge • pivot hex',bar,s*X,15.61,15.83,2.42,m.dark,0,6)


# Fold lines are shared XYZ rails, not independent approximations for the
# left and right halves. The two planes meet even seen from below.
def root(z):
    return 14.-.09*(z+15), 208.53-.428*(z+15)


def fold(z):
    return 56.+.147*(z+49), 167.-.372*(z+49)


def slope(x,z):
    inner, high = root(z)
    outer, low = fold(z)
    return high+(low-high)*(x-inner)/(outer-inner)


def wing(x,z):
    inner, high = fold(z)
    return high-(.655-.003*(z+49))*(x-inner)


crown = Surface(lambda x,z:p(x,209.7-.428*(z+15)-.0057*x*x,z))
facet = Surface(lambda x,z:p(x,slope(x,z),z))
ala = Surface(lambda x,z:p(x,wing(x,z),z))


def shield():
    group('06 | Keystone and malar wings')
    core = bilateral([(7.2,-19.3),(9.7,-14.9),(13.92,-14.9),(18.46,-65.6)])
    die('Keystone • central ridge',crown,core,m.ivory,15.,2.1,1.03,3.1,rim=m.shell)
    paint.bar(crown,-7.2,-26,14.4,2.5,m.orange)
    paint.caution(crown,0.,-31.7,.924,m.stencil)
    line('Keystone • lower edge',crown,[(-11.5,-63.9),(11.5,-63.9)],m.ash,.27,.08)
    paint.rub(crown, [(-14,-57,2,4),(12,-58,-2,-4)])
    for s in SIDES:
        d = facet.other(s)
        name = side(s)
        half = [(14.2,-14.65),(20,-15.9),(29,-33),(36,-40),(55.62,-48.8),
                (49.64,-90.4),(18.69,-65.58)]
        die('Keystone • bevel '+name, d, half, m.shell if s<0 else m.grey,
            12.,2.05,.91,3.2,rim=m.grey)
        bolts(d,[(23,-32,2.93),(46,-55,3.57)],m.graphite)
        line('Keystone • break', d,[(22,-66),(34,-75),(46,-85)],m.ash,.3,.083)
        if s==1:
            paint.rub(d,[(35,-53,5,4),(41,-78,0,5)])
        else:
            paint.rub(d,[(21,-45,2,-8),(30,-49,0,7)],71)

        w = ala.other(s)
        shape = [(56.5,-49.2),(71,-53.5),(96,-51.8),(108,-77),
                 (82,-108),(76,-109),(50.43,-90.9)]
        die('Ala • seal '+name,w.offset(-7.4),shape,m.rubber,11.,3.8,1.36,5.)
        die('Ala • cheek wing '+name,w,shape,m.shell,9.5,3.3,1.45,4.,rim=m.grey)
        paint.caution(w,65.,-60.4,.83)
        paint.caution(w,94.,-64.2,.93)
        paint.caution(w,75.,-94.,.8)
        paint.serial(w,86,-81,14.,2.35,m.stencil,84)
        paint.bar(w,84.,-81.,1.1,2.4,m.orange)
        # A second rail under the facets takes the latch loads.
        # Hold the two struts outboard of the median latch slot. Pressing
        # a very thick backing along the sloping wing normal closes the slot.
        rib = Surface(lambda x,z:p(x,slope(x,z)-14.4,z)).other(s)
        die('Keystone • underframe '+name,rib,
            [(22.8,-29),(32,-43),(56,-51),(48,-89),(26,-69)],m.black,9.,3.,1.19)
        link_plane = plane(p(106,133,-65),p(.9,1.,.054)).other(s)
        a,b = link_plane(-7,15),link_plane(10,-11)
        n = (b-a).normalized()
        length = (b-a).length
        disc('Ala • hinge pin',a,n,-5.,length+6.,6.1,m.ash,.31)
        for i in range(3):
            ring('Ala • knuckle',a,n,i*length/3+.31,(i+1)*length/3-.31,
                 8.1, 6.1, m.gold if i!=1 else m.saddle,.68)
        for at,axis in ((a,-n),(b,n)):
            disc('Ala • hinge head',at,axis,0,2.35,7.2,m.smoke,.36)


def build():
    intake()
    hinge()
    shield()
