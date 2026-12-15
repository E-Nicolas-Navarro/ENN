"""Marking geometry is laid down in panel coordinates, not a floating placard."""
from random import Random
from math import sin, cos, pi
from mathutils import Vector as V

from . import finish as m
from .parts import panel, mesh, group, FRONT, strands, grid


# Polygons of the project's public/brand/enn-cut.svg, in its original 502×200 box.
MARK = [
    [(0,0),(148,0),(148,38),(0,38)],
    [(0,81),(126,81),(88,119),(0,119)],
    [(0,162),(148,162),(148,200),(0,200)],
    [(180,200),(180,0),(218,0),(352,134),(325.13,160.87),(218,53.74),(218,200)],
    [(356.87,39.13),(464,146.26),(464,0),(502,0),(502,200),(464,200),(330,66)]
]


def marking(fn, shape, mat, name='Stencil'):
    return panel(name,lambda x,z:fn(x,z)+.24*FRONT,shape,mat,0,0,bevel=0,pitch=3.2)


def serial(fn,x,z,length,h,mat):
    rand = Random(404)
    pos = x
    verts,faces = [],[]
    while pos+1.6<x+length:
        width = rand.choice([.32,.49,.52,1.12,1.57])
        idx = len(verts)
        for dx,dz in [(0,0),(width,0),(width,h),(0,h)]:
            verts.append(fn(pos+dx,z+dz)+FRONT*.3)
        faces.append((idx,idx+1,idx+2,idx+3))
        pos += width + rand.uniform(.31,1.21)
    mesh("Batch · optical code",verts,faces,mat)


def serial_number(fn,x,z,k=1):
    # Open stencil "04": separated bridges hold the inner counter.
    for loop in [
        [(0,0),(6,0),(6,4),(4,4),(4,16),(6,16),(6,20),(0,20)],
        [(7,0),(13,0),(13,20),(7,20),(7,16),(9,16),(9,4),(7,4)],
        [(16,5),(25,5),(25,9),(21,9),(27,20),(23,20),(16,8)],
        [(26,0),(30,0),(30,5),(32,5),(32,9),(30,9),(30,19),(26,12)]]:
        marking(fn,[(x+k*i,z+k*j) for i,j in loop],m.ink,'Unit 04')


def mask(face,brow,chin):
    group('07   |   ENN / surface transfers')
    for shape in MARK:
        marking(brow,[((x-251)*.147,146+(100-y)*.147) for x,y in shape],m.ink,"ENN")
    # Identification band, interrupted by the actual brow joint.
    marking(brow,[(-97,123),(-76,125),(-45,186),(-67,185)],m.amber)
    marking(face,[(-105,74),(-84,72),(-69,104),(-90,103)],m.amber)
    for j in range(3):
        x = 50+7*j
        marking(brow,[(x,133),(x+4,133),(x+9,142),(x+5,142)],m.ink)
    serial(brow,50,147,41,7.8,m.ink)
    serial_number(face,72,-157,1.01)
    serial(face,74,-164,26,4,m.ink)
    # Orientation key on the rangefinder.
    marking(face,[(-14,-108),(-8,-115),(-2,-108)],m.ink)
    for z in (39,50):
        marking(face,[(158,z),(188,z+5),(188,z+11),(158,z+6)],m.amber)
    marking(chin,[(11,-246),(27,-246),(27,-240),(11,-240)],m.amber)
    # Scattered edge scuffs, restricted to contact points rather than whole faces.
    rng=Random(14)
    for fn,x,z,d in [(face,-48,63,-.8),(face,151,78,-.41),(face,173,-15,.84),
                     (brow,97,131,1.33),(brow,-89,139,-1.23),
                     (chin,-24,-246,.4),(face,-91,-94,.3),(face,-22,-76,-.9),
                     (face,1,52,1.46),(face,136,-63,-.86)]:
        lines = []
        for _ in range(7):
            a,b = x+rng.gauss(0,4),z+rng.gauss(0,4)
            theta = d+rng.uniform(-.18,.18)
            length = rng.uniform(1,12)
            lines.append([fn(a+cos(theta)*i*length/4,b+sin(theta)*i*length/4)
                           +FRONT*.224 for i in range(5)])
        strands("Contact wear",lines,rng.uniform(.06,.204),m.gun,1)
