"""Far shoulder for the V6 field portrait. Dimensions in assembled world mm."""
from math import cos, sin

from mathutils import Vector
from sentinel_v4 import parts
from sentinel_v4.finish import surface
from . import materials
from .machining import Surface, circle, die


def dome(u, v):
    # u runs inward under the webbing; v rolls from the chest over the
    # bearing to the back. Taper the outside and lean into the yoke.
    t = v / 124
    r = 142 + .16*u - .008*(u+4)**2
    z = -481 + r*sin(t)
    return Vector((-405 + u + .28*(z+481), -13 - .94*r*cos(t) - .08*u, z))


def build(scene):
    group = parts.group('06a  |   V6 shoulder armour')
    iron = scene.objects['Shoulder · cap'].active_material
    dark = scene.objects['Shoulder · collar.001'].active_material
    edge = scene.objects['Shoulder · collar'].active_material
    oxide = surface('V6 | Oxide bar', (.29, .058, .006), .5, .18)
    arc = Surface(dome)

    # The dark backing stays visible through the vents, between the two
    # covers and where a turn of the torso exposes the return of the strap.
    die('Shoulder · boot', arc.offset(-6),
        [(-45,-133),(63,-133),(63,345),(-6,345),(-36,249),(-45,101)], dark, 17, 14, 2, 10)
    die('Shoulder · race', arc, [(29,-114),(55,-114),(55,350),(29,350)], iron, 9, 6, 1.8, 8)
    die('Shoulder · race lip', arc.offset(1.7),
        [(36,-101),(40,-101),(40,327),(36,327)], edge, 4, 1.6, .65, 6)

    studs = [(8,79),(7,-40)]
    vents = [[(-31,v-3),(-12,v),(-12,v+2.4),(-31,v-.6)] for v in (-24,-16,-8)]
    die('Shoulder · vented shell', arc,
        [(-41,-63),(22,-63),(31,-50),(31,-24),(18,-11),(18,34),
         (24,46),(24,93),(10,114),(-19,114),(-40,89)],
        materials.slate, 10, 8, 1.43, 6,
        ports=vents + [circle(u,v,5.2,16) for u,v in studs], rim=edge)
    die('Shoulder · crown', arc,
        [(-38,96),(-20,119),(13,119),(23,103),(23,266),(-8,273),(-24,207),(-34,139)],
        iron, 10, 6, 2, 7, rim=edge)
    die('Shoulder · return', arc, [(-41,-68),(20,-68),(20,-148),(-40,-151)],
        materials.slate, 10, 6, 2.2, 8, rim=edge)

    for u, v in studs:
        p, n = arc(u,v), arc.normal(u,v)
        parts.disc('Shoulder · sleeve', p, n, -7, -.4, 5.05, dark, .3, 24)
        parts.ring('Shoulder · seat', p, n, -1, .05, 4.05, 2.15, edge, .23, 24)
        parts.disc('Shoulder · drive', p, n, -.62, .15, 2.32, iron, .15, 6)
    for v in (42,51):
        die('Shoulder · registration', arc.offset(.38),
            [(-27,v),(-5,v+4),(-5,v+9),(-27,v+5)], oxide, .62, .5, .1, 4)['inlay'] = True

    for obj in group.objects:
        obj['outfit'] = 'Mantle'
    return group.objects
