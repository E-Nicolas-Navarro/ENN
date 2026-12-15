"""Physical, wafer-thin inlays on the same surfaces as their host panels."""
from random import Random

from .machining import die, line, mesh
from . import materials as m


def inlay(surface, points, mat=m.ink, name='Transfer', height=.29):
    obj = die(name, surface.offset(height), points, mat, depth=height+.23,
              radius=0., bevel=.044, step=3.8)
    obj.visible_shadow = False
    obj['inlay'] = True
    return obj


def bar(surface, x, z, width, height, mat, shear=0.):
    return inlay(surface, [(x,z), (x+width,z), (x+width+shear,z+height),
                           (x+shear,z+height)], mat)


def tally(surface, x, z, num=3, height=16., width=4.2, mat=m.orange):
    for j in range(num):
        bar(surface, x+j*1.79*width, z, width, height, mat, .295*height)


def serial(surface, u, v, w, h, mat=m.ink, seed=315):
    rng = Random(seed)
    x = 0.
    vertices, faces = [], []
    # Every engraved block has closed walls even under grazing inspection.
    while x < w-.51:
        length = min(w-x, rng.choice((.4,.57,.72,.8,1.12,1.5,2.04)))
        steps = max(1, round(h/3))
        for j in range(steps+1):
            z = v+h*j/steps
            a = len(vertices)
            vertices.extend(surface(u+x+i*length, z, t)
                            for i,t in ((0,-.1),(0,.238),(1,.238),(1,-.1)))
            if j == 0:
                faces.append((a+3,a+2,a+1,a))
            else:
                for k in range(4):
                    b,c = a+k,a+(k+1)%4
                    faces.append((b-4,c-4,c,b))
            if j == steps:
                faces.append((a,a+1,a+2,a+3))
        x += length + rng.uniform(.31,1.)
    obj = mesh('Inlay • serial', vertices, faces, mat, smooth=False)
    if surface.sign < 0:
        obj.data.flip_normals()
    obj.visible_shadow = False
    obj['inlay'] = True
    return obj


def en_mark(d, u, v):
    # Broken E and the two diagonal strokes of the ENN ligature.
    for z, w in ((0,15),(13,10),(26,15)):
        bar(d,u,v+z,w,5.6,m.ink)
    for part in [
        [(20,0),(20,31.6),(24,31.6),(41,11.4),(37,7.1),(25.8,20.3),(25.8,0)],
        [(34.5,20.4),(38.6,24.9),(50.6,11.1),(50.6,31.6),(56.6,31.6),(56.6,0),(52,0)],
    ]:
        inlay(d, [(u+x,v+y) for x,y in part], name='Inlay • ENN')
    serial(d, u+67, v+18, 42, 10)
    tally(d, u+67, v+1, 3, 11, 3.9, m.ink)


def number(d, u, v):
    for path in [
        [(5.7,22),(1.6,22),(0,20.5),(0,1.8),(1.8,0),(5.7,0),(5.7,4),(4.2,4),(4.2,18),(5.7,18)],
        [(7.2,22),(11.7,22),(13.1,20.6),(13.1,1.3),(11.7,0),(7.2,0),(7.2,4),(9,4),(9,18),(7.2,18)],
        [(15.7,6),(15.7,10),(22.3,22),(27.3,22),(20.5,10),(24.6,10),(24.6,14),(28.6,20.5),
         (28.6,10),(31,10),(31,6),(28.6,6),(28.6,0),(24.6,0),(24.6,6)],
    ]:
        inlay(d, [(u+x,v+y) for x,y in path], name='Inlay • 04')


def caution(d, u, v, s=1., mat=m.stencil):
    line('Inlay • caution', d, [(u+4.1*s,v-2.3*s), (u,v+4.4*s), (u-4.1*s,v-2.3*s),
         (u+4.1*s,v-2.3*s)], mat, .425*s, .14)
    line('Inlay • centre', d, [(u,v-1.24*s),(u,v+1.1*s)], mat, .364*s, .12)


def rub(d, sites, seed=98):
    rng = Random(seed)
    for x,z,dx,dz in sites:
        for j in range(3):
            h = rng.uniform(.25,1.)
            u = x + rng.uniform(-2,2)
            v = z + rng.uniform(-3,3)
            line('Wear • scribe', d, [(u+dx*t*h, v+dz*t*h+rng.uniform(-.19,.19))
                 for t in (0,.21,.47,.72,1.)], m.ash if j else m.saddle,
                 rng.uniform(.056,.142), .08)
