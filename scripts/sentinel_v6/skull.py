"""Cranial envelope, optical shelf and interlocking ceramic crown tiles.

Every cross section is measured from the bilateral frame. The same continuous
dome goes over the forehead, around both ears and all the way to the nape.
"""
from math import cos, sin, pi

from . import markings as paint, materials as m
from .machining import (SIDES, X, Surface, body, bolts, die, disc, group, line, p, ring,
                        rounded, shell, side)

RAD = 180.
REAR = pi*RAD
TOP = 208.


def contour(u, v):
    a, b = u/RAD, v/218.
    length = cos(b)*(1+.135*sin(b)**2)
    x = 176.5*sin(a)*(1+.085*cos(a)**2)*length
    reach = -8.+200.*cos(a)*(1+.058*sin(a)**2)*length
    return p(x, reach, 25.+223.*sin(b))


dome = Surface(contour)


def frame():
    group('01 | Structural cranial shell')
    # The optical bulkhead is cut back anteriorly. There is enough depth
    # for the two different light traps to sit *inside* the face.
    sections = [
        (81,77,65,-179,-22,.05), (93,85,78,-173,-22,.05),
        (110,101,101,-152,-21,.09), (124,115,120,-124,-18,.115),
        (136,122,136,-101,-17,.118), (143,128,157,-67,-15,.092),
        (152,129,167,-31,-12,.07), (158,126,174,8,-8,.08),
        (160,130,175,37,-8,.094), (159,143,175,52,-8,.094),
        (157,168,175,72,-8,.094), (152,171,166,97,-8,.094),
        (135,155,155,133,-8,.091), (113,124,124,166,-8,.085),
        (86,96,96,193,-8,.08), (54,63,63,208,-8,.065), (14,20,20,217,-8,.03),
    ]
    body('Cranium • orbital block', sections, m.graphite, sharp=(2,7,9))
    # An uninterrupted dark spring liner backs up the gaps between the
    # upper panels. It is an actual thin helmet with its underside closed.
    rings = []
    for lift, lo, hi, n in [(-10.2, 63, 49, 3), (-21., 49, 221, 27),
                             (-10.2, 221, 63, 26)]:
        for j in range(n):
            v = lo+(hi-lo)*j/n
            rings.append([dome(i*2*REAR/144, v, lift) for i in range(144)])
    # Inner wall runs up and outer wall down; reverse the strip order.
    shell('Cranium • inner liner', rings[::-1], m.rubber, ends=False)
    for s in SIDES:
        # Lateral circular bearing seats are normal to X, not to the brow.
        at = p(s*143, -23, -9)
        disc('Cranium • trunnion '+side(s), at, s*X, -39, 16, 63., m.black, 1.54, 72)
        ring('Cranium • bearing seal', at, s*X, 13, 21, 62., 56., m.rubber, 1.)


def brow():
    group('02 | Frontal carapace')
    half = [(44,TOP), (104,TOP), (104,132), (97,118), (106,98),
            (106,46), (94,46), (57,35), (37,32), (21,55)]
    shape = [*half, *((-u,v) for u,v in reversed(half)), (-40,141), (40,141)]
    # The notch across the dorsal edge accepts a real recessed hatch.
    die('Brow • frontal ceramic', dome, shape, m.shell, 10., 6.4, 1.56, 6., rim=m.grey)
    bolts(dome, [(s*u,v,r) for s in SIDES for u,v,r in
                 ((47,45,4.1),(91,88,4.95),(88,119,3.1),(88,181,3.55))], m.graphite)
    paint.en_mark(dome, -54, 82)
    paint.rub(dome, [(-25,75,9,-8),(55,111,8,4),(-63,51,2,14),
                      (84,132,-6,-12),(18,136,-11,-10),(66,44,8,5)])
    line('Brow • bright cut', dome, [(-20,56),(-12,56),(12,56),(20,56)], m.silver, .295)
    die('Brow • keeper', dome.offset(.81), [(-20,55),(-17,66),(17,66),(20,55)],
        m.grey, 3., 2.4, .61, 3.)
    bolts(dome.offset(.81), [(-13,60,1.61),(13,60,1.61)], m.bronze)
    paint.bar(dome.offset(.81), -4.4,60,8.8,1.2,m.ink)

    # A service skid continues under the crown, inside a stepped rebate.
    lid = [(-42,TOP),(-38,143),(38,143),(42,TOP)]
    die('Brow • lid gasket', dome.offset(-6), lid, m.rubber, 9., 6., 1.4)
    die('Brow • recessed latch', dome.offset(-2.4), [(-38,206),(-35,146),(35,146),(38,206)],
        m.smoke, 7., 6., 1.3, rim=m.ash)
    lid_tab = dome.offset(1.4)
    die('Brow • pull handle', lid_tab, [(-29,145),(-27,159),(27,159),(29,145)],
        m.ash, 6., 3., 1.2)
    die('Brow • latch insert', lid_tab.offset(1.5), [(-14,155),(-12,161),(12,161),(14,155)],
        m.titan, 4., 1.5, .54)
    line('Brow • handle rail', lid_tab, [(-29,146),(-26,153),(-23,154),(23,154),
         (26,153),(29,146)], m.silver, 1.21, .83)
    bolts(lid_tab, [(-22,149,1.83),(22,149,1.83)], m.saddle)
    line('Brow • service impression', dome.offset(-2.4),
         [(-24,203),(-23,176),(-20,173),(20,173),(23,176),(24,203)], m.titan, .48)

    # One set of seam coordinates, two different maintenance markings.
    wing = [(106,TOP),(225,TOP),(220,154),(204,136),(213,120),(232,98),(231,39),
            (208,39),(161,29),(141,28),(108,45),(108,98),(99,118),(106,132)]
    for s in SIDES:
        d = dome.other(s)
        die('Brow • temporal wing '+side(s), d, wing, m.grey if s==1 else m.shell,
            10., 5., 1.63, 6., rim=m.ash)
        bolts(d, [(116,106,3.1),(198,51,4.8),(211,65,2.94),(186,136,4.),
                  (128,185,3.2)], m.smoke)
        line('Brow • wing sill', d, [(114,45),(140,31),(157,31)], m.ash, .31)
        paint.rub(d, [(165,45,-6,9),(177,82,8,-7),(179,84,11,-8),
                      (114,71,11,-3),(128,158,1,10)], 32+s)
    paint.number(dome, 126, 73)
    paint.tally(dome, 132, 47, 3, 16., 5.6)
    stripe = dome.other(-1)
    paint.bar(stripe, 129,61,10,115,m.orange,6.3)
    for z in (50,55):
        paint.bar(stripe,129,z,10,3,m.orange)
    paint.serial(stripe,165,82,27,6,m.stencil)

    for s in SIDES:
        d = dome.other(s)
        plane = d.offset(-2.)
        path = [(160,26),(212,36),(227,36),(229,14),(222,5),(231,-26),
                (228,-35),(172,-42),(160,-38)]
        slot = rounded([(168,12),(209,21),(206,9),(202,6),(172,0)], 3., 4)
        die('Temple • ceramic beacon '+side(s), plane, path, m.grey, 11., 5.8, 1.43, 5.,
            [slot], rim=m.ash)
        die('Temple • lamp bed', plane.offset(-4.), [(164,15),(215,25),(210,4),(166,-4)],
            m.saddle, 10., 4., 1.)
        die('Temple • amber slit', plane.offset(-1.6), [(172,10),(206,18),(202,8),(174,2)],
            m.light, 4., 2.4, .66, 3.)
        bolts(plane, [(210,-21,4.6),(174,-33,2.)], m.graphite)
        for z in (-16,-25):
            paint.inlay(plane, [(171,z),(194,z+5),(194,z+10),(171,z+5)], m.orange)
        die('Temple • support', d.offset(-14.), [(152,48),(223,63),(239,25),(236,-41),
             (171,-49),(153,-25)], m.black, 24., 10., 2., 6.)


def vault():
    group('03 | Parietal and occipital vault')
    # Both parietals have a clear void for a sprung bus over the bearing.
    for s in SIDES:
        d = dome.other(s)
        tile = [(227,TOP),(351,TOP),(351,170),(370,153),(370,96),
                (356,84),(353,47),(333,38),(234,39),(234,100),(216,120),
                (207,136),(222,153)]
        opening = rounded([(243,118),(271,139),(314,139),(330,113),(327,75),
                            (312,67),(255,67),(242,78)], 9.)
        die('Vault • cable hood '+side(s), d, tile, m.slate,
            10., 6.4, 1.54, 7., [opening], rim=m.titan)
        bolts(d, [(240,56,3.25),(246,151,3.25),(343,153,4.25),(324,50,3.6)], m.black)
        seat = d.offset(-10.3)
        for i in range(4):
            path = [(225,80+7*i),(246,89+7*i),(273,95+8*i),(303,96+7.2*i),(339,88+5.*i)]
            line('Vault • supply loom', seat, path, m.black if i!=2 else m.ash, 3.14, 1.77)
        for u in (260,305):
            a = seat.offset(6.)
            die('Vault • loom comb', a, [(u-4,79),(u+4,79),(u+4,136),(u-4,136)],
                m.graphite if u==260 else m.gold, 2.5, 2., .6)
            bolts(a, [(u,83,1.98),(u,129,1.98)], m.black)
        for i in range(6):
            paint.bar(d,263+i*8,157,3.9,17,m.black,3.)
        # Continue down around the rear, behind the auditory drums.
        occ = [(353,TOP),(495,TOP),(495,127),(478,115),(478,56),(499,45),
               (499,-18),(413,-36),(383,-22),(381,14),(355,37),(358,83),
               (372,95),(372,153),(353,171)]
        die('Vault • rear quarter '+side(s), d, occ, m.grey, 11., 7., 1.64, 7.,
            rim=m.ash)
        bolts(d, [(386,11,4.),(453,112,4.),(392,155,3.65),(478,180,3.1)], m.smoke)
        paint.tally(d, 407, 15, 4, 11., 4.3, m.stencil)

    rings = []
    for v in [207.,209.,210.,211., *range(216,337,5), 339.,341.8]:
        inset = {-1:0,207.:-5.,209.:-1.7,210.:-.51,211.:0}.get(v,0.)
        rings.append([dome(2*REAR*i/144, v, inset) for i in range(144)])
    shell('Vault • crown cap', rings, m.shell, sharp=(0,1))
    for a in (0, 1.57, 3.14, -1.57):
        line('Vault • cap index', dome, [(a*RAD,213),(a*RAD,237),(a*RAD,247)],
             m.ash, .64, .12)
        bolts(dome, [(a*RAD,235,4.6)], m.graphite)


def build():
    frame()
    brow()
    vault()
