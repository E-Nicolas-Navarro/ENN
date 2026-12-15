"""The central breathing casting, flared throat and twin spring catches."""
from mathutils import Vector as V

from . import materials as m, markings as paint
from .bridge import mesh_filter
from .machining import (FRONT, SIDES, Surface, bilateral, body, bolts, circle, die,
                        disc, group, lathe, line, p, plane, ring, rounded, shell, side)

# Along the sagittal section, the nose drops back to the latch before the
# casing crests a second time. The lower facet then turns under the chin.
def reach(z):
    return 228.+.376*(z+105.)


slope = Surface(lambda x,z:p(x, reach(z), z))
ramp = Surface(lambda x,z:p(x, 228.-.65*(z+105.), z))
FACE = bilateral([(17.6,-105),(32.,-146),(30.,-176),(25.,-186)])
FOOT = bilateral([(26.,-101),(41.,-140),(39.,-172),(31.,-188)])
PORT = bilateral([(15.,-134),(24.,-151),(22.,-171),(18.,-178.5)])
NECK = bilateral([(12.,-137.5),(20.,-152.),(18.5,-169.),(15.,-175.)])


def morph(a, b, t):
    return [V(x).lerp(V(y),t) for x,y in zip(a,b)]


def duct():
    # Successive cross-sections progress from the back of the flange to
    # the lip of the hole, down through the rebate and back underneath.
    stations = [
        (FOOT, 53., 7., m.smoke, True),
        (morph(FOOT,FACE,.27), 37., 6., m.saddle, False),
        (morph(FOOT,FACE,.86), 5., 5., m.bronze, False),
        (morph(FOOT,FACE,.94), 1.5, 4., m.ash, False),
        (FACE, .28, 3.5, m.ash, False),
        (morph(FACE,PORT,.044), .0, 3.6, m.bronze, True),
        (PORT, .0, 5., m.ash, True),
        (morph(PORT,NECK,.17), .51, 4.8, m.saddle, False),
        (morph(PORT,NECK,.42), 1.82, 4.4, m.saddle, False),
        (morph(PORT,NECK,.75), 5.71, 4.3, m.silver, True),
        (morph(PORT,NECK,.83), 6., 4.2, m.smoke, True),
        (NECK, 7.1, 4., m.carbon, False),
        (morph(PORT,NECK,1.28), 10., 3.7, m.black, True),
        (morph(PORT,NECK,1.34), 17., 3.6, m.dark, False),
        (morph(PORT,NECK,1.34), 53., 3.6, m.smoke, True),
    ]
    loops = []
    materials = []
    sharp = []
    for j,(outline,setback,r,mat,crease) in enumerate(stations):
        if crease:
            sharp.append(j)
        rail = rounded(outline,r,6)[::-1]
        points = []
        # Equal subdivisions across corresponding straight spans, including
        # the short ones around the port. No polar fans across a rolled lip.
        for i,a in enumerate(rail):
            b = rail[(i+1)%len(rail)]
            points.extend(slope(*a.lerp(b,k/(5 if i%7==6 else 1)))-FRONT*setback
                          for k in range(5 if i%7==6 else 1))
        loops.append(points)
        materials.append(mat)
    obj = shell('Breather • hollow casting',loops,None,False,sharp)
    obj['stations'] = len(loops)
    obj['depth_mm'] = 53.
    indices = list(dict.fromkeys(materials))
    for mat in indices:
        obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.material_index = indices.index(materials[face.index//len(points)])

    # The gauze spans the opening, not a sheet covering the outer shell.
    grille = Surface(lambda x,z:p(x, reach(z)-16.5,z))
    mesh_filter('Breather',grille,rounded(morph(PORT,NECK,1.17),3.9),2.37,.308,m.gauze)
    die('Breather • blackout',slope.offset(-28.),bilateral([(17,-132),(23,-147),
        (22,-173),(17,-188)]),m.dark,18.,4.,.94)
    for i in range(2):
        paint.serial(slope,-11.2,-121-i*3.,21.8,1.83,m.chalk,117+i)
    paint.rub(slope,[(-13,-112,4,-6),(23,-169,1,5)])
    line('Breather • cut edge',slope,[(-16,-182),(16,-182)],m.ash,.34,.1)


def catch():
    slot = rounded(bilateral([(12.1,-69.6),(9.7,-85.4)]),2.72)
    die('Breather • upper change of plane', ramp,bilateral([(25,-65.7),(23,-87.),
        (17.6,-104.74)]),m.ash,21.,3.12,1.53,3.6,[slot],rim=m.silver)
    die('Breather • latch pocket',ramp.offset(-9.),bilateral([(18,-65.),(16,-93.)]),
        m.dark,20.,3.,1.)
    die('Breather • sprung release',ramp.offset(-3.9),bilateral([(10.2,-70.5),(8.3,-82.3)]),
        m.graphite,8.,2.4,.72,3.5,rim=m.titan)
    line('Breather • catch wire',ramp.offset(-3.9),[(-7.,-81.),(7.,-81.)],m.gold,.87,.2)
    paint.rub(ramp,[(10,-90,3,-4),(-12,-97,5,3)])


def lock(at,n):
    disc('Catch • socket',at,n,-23,-9.6,13.16,m.carbon)
    lathe('Catch • lining',at,n,[(-15,12),(-2,12),(-.6,10.5),(-2,9.2),(-15,9.2)],
          m.graphite,.51,56)
    ring('Catch • sleeve',at,n,-11.,-2.6,9.24,8.11,m.black,.53,48)
    ring('Catch • bearing',at,n,-11.4,-2.8,8.4,5.4,m.gold,.68,48)
    ring('Catch • bright edge',at,n,-3.2,-2.65,7.61,7.23,m.silver,.1,48)
    disc('Catch • pin',at,n,-11,-4.77,5.21,m.smoke,.67)
    disc('Catch • recess',at,n,-4.89,-4.42,2.84,m.dark,.1,6)


def sides():
    for s in SIDES:
        suffix = side(s)
        # The gussets follow the depth of the casting, not the incline of
        # a tangent plane. Their inner wall must stay outside the filter.
        def flank(depth,z):
            width = 34.6+.123*(depth-22.)-.215*max(0.,z+141)
            return p(width,reach(z)-depth,z)
        web = Surface(flank).other(s)
        die('Breather • side gusset '+suffix,web,
            [(29.,-107),(43.,-100),(56.,-116),(52.,-168),
             (34.,-182),(19.,-171),(16.,-139)],
            m.smoke,7.,4.6,1.26,4.)
        line('Breather • side bead',web,
             [(25.,-126),(20.,-140),(22.,-160),(27.,-171)],m.ash,.42,.07)
        bolts(web,[(28,-147,2.8)],m.titan)
        d = plane(p(53,175,-137),p(.64,1.,-.064)).other(s)
        path = [(-34,35),(-24,37),(-16,19),(-1,41),(25,24),(30,0),(19,-18),
                (21,-32),(7,-43),(-23,-48),(-26,-34)]
        die('Breather • cheek mount '+suffix,d.offset(-11.5),path,m.black,25.,5.,1.73,4.)
        die('Breather • cheek latch '+suffix,d,path,m.saddle,15.,4.41,1.34,4.,
            [circle(0,0,11.6,44)],rim=m.ash)
        lock(d(0,0),d.normal(0,0))
        lower = [(-17,14),(-5,33),(18,20),(23,17)]
        line('Catch • milled relief',d,lower,m.ash,.414,.17)
        line('Catch • cam groove',d,[(9,-13),(14,-18),(15,-29),(6,-36)],m.smoke,.52,.17)
        bolts(d, [(-3,-31,3.35),(18,-19,2.36)],m.titan)
        die('Catch • dog',d.offset(1.94),[(2,26),(12,21),(8,14),(-3,16)],m.gold,5.,2.,.59)
        line('Catch • witness', d.offset(2.), [(2,21),(5,19)],m.graphite,.42)
        # Diagonal links under the two contracting facets of the white mask.
        cleat = plane(p(33,198,-93),p(.819,1.,-.19)).other(s)
        die('Catch • upper link '+suffix,cleat,[(-11.,16),(18,11),(16,-9),(4,-24),(-9,-14)],
            m.graphite,23.,3.,1.,4.,rim=m.ash)
        bolts(cleat,[(3,0,3.5)],m.ash)
        clevis = plane(p(48.,157.,-183.),p(.843,1.,-.21)).other(s)
        die('Catch • rocker '+suffix,clevis,[(-23,4),(-3,15),(16,17),(23,-7),(-13,-19)],
            m.graphite,19.,4.,1.1)
        bolts(clevis,[(-6,-3,4.23),(6,5,2.42)],m.ash)


def build():
    group('07 | Breather')
    # Each section is a dimension of the volume beneath the respirator.
    body('Breather • inner carriage', [
        (40,41,34,-257,102,.13),(50,53,28,-241,96,.14),
        (64,66,40,-204,85,.195),(69,82,67,-172,70,.2),
        (84,98,92,-135,59,.186),(93,119,98,-96,47,.119),
        (99,101,86,-59,59,.105),(74,83,50,-39,81,.12)],m.black,(1,4))
    duct()
    catch()
    sides()
