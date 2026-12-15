"""Object-space hard-surface tools. All arguments, including radii, are in mm.

No camera, lens, projected landmark or scene dependency here. Each shell has
its own material surface (usually cylindrical) and a local normal. The die
rolling routine is shared with the previous project, not its coordinate map.
"""
from math import ceil, cos, pi, sin, tau

import bpy
from mathutils import Vector as V

from sentinel_v4 import parts as geo
from sentinel_v4.parts import (X, Z, FRONT, MM, put, group, lathe, ring, disc, mesh,
                               sphere, frame, rounded)
from sentinel_v5.press import casting
from . import materials as m

Y = -FRONT
SIDES = (-1, 1)


def p(x, reach, z):
    """A workshop dimension: positive reach is anterior in Blender."""
    return V((x, -reach, z))


def side(s):
    return 'R' if s > 0 else 'L'


def mirror(pt, s):
    return V((s*pt[0], pt[1], pt[2]))


def bilateral(half):
    """Ordered RH edge from top centre to bottom centre; build the LH return."""
    return [*half, *((-u, v) for u, v in reversed(half) if u != 0)]


def circle(u, v, r, count=40):
    return [(u+r*cos(tau*i/count), v+r*sin(tau*i/count)) for i in range(count)]


class Surface:
    def __init__(self, point, normal=None, orientation=1):
        self.base = point
        self.direction = normal
        self.sign = orientation

    def normal(self, u, v):
        if self.direction:
            return self.direction(u, v)
        a = self.base(u+.125, v) - self.base(u-.125, v)
        b = self.base(u, v+.125) - self.base(u, v-.125)
        return a.cross(b).normalized() * self.sign

    def __call__(self, u, v, lift=0.):
        pt = self.base(u, v)
        return pt + self.normal(u, v)*lift if lift else pt

    def other(self, s):
        if s == 1:
            return self
        return Surface(lambda u, v: mirror(self.base(u, v), s),
                       lambda u, v: mirror(self.normal(u, v), s), self.sign*s)

    def offset(self, thickness):
        return Surface(lambda u, v: self(u, v, thickness), self.normal, self.sign)


def plane(origin, n=FRONT, up=Z):
    axis = n.normalized()
    u = up.cross(axis).normalized()
    v = axis.cross(u)
    return Surface(lambda a, b: origin + u*a + v*b, lambda a, b: axis)


def die(name, surface, path, mat, depth=8., radius=4., bevel=1.35, step=6.,
        ports=(), rim=None):
    """Closed solid with machined ports and a five-station rolled rim."""
    def sample(u, v, inset):
        return surface(u, v, -inset)

    def outline(loop):
        return [(u, -v) for u, v in loop]
    try:
        obj = casting(name, sample, outline(path), mat, depth, radius, bevel, step,
                      [outline(port) for port in ports], rim)
    except (ValueError, KeyError, AssertionError) as exc:
        raise ValueError(f'Cannot machine {name}: {exc}') from exc
    if surface.sign < 0:
        obj.data.flip_normals()
    obj['stock_mm'] = depth
    obj['edge_mm'] = bevel
    return obj


def link(name, a, b, radius, mat, bevel=.55, segments=36):
    ab = b-a
    return disc(name, a, ab.normalized(), 0., ab.length, radius, mat, bevel, segments)


def spline(points, segments=12):
    """Catmull-Rom through the specified ferrule and bend centres."""
    pts = list(map(V, points))
    path = [pts[0]]
    for i, (b, c) in enumerate(zip(pts, pts[1:])):
        a = pts[i-1] if i else 2*b-c
        d = pts[i+2] if i+2 < len(pts) else 2*c-b
        for j in range(1, segments+1):
            t = j/segments
            path.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    return path


def lines(name, runs, r, mat, resolution=1):
    return geo.strands(name, runs, r, mat, resolution)


def line(name, surface, coords, mat, r=.42, lift=.25, close=False):
    path = [V(q) for q in coords]
    if close:
        path.append(path[0])
    run = []
    for a, b in zip(path, path[1:]):
        steps = max(1, ceil((b-a).length/3.5))
        run.extend(surface(*a.lerp(b, i/steps), lift) for i in range(steps))
    run.append(surface(*path[-1], lift))
    return lines(name, [run], r, mat)


def shell(name, loops, mat, ends=True, sharp=(), bevel=0., centre=None):
    """Loft with equal subdivisions: rings are CCW along the extrusion axis."""
    rows, cols = len(loops), len(loops[0])
    assert all(len(path) == cols for path in loops)
    faces = []
    for j in range(rows-1 if ends else rows):
        a, b = j*cols, ((j+1) % rows)*cols
        for i in range(cols):
            h = (i+1) % cols
            faces.append((a+i, a+h, b+h, b+i))
    if ends:
        faces.extend([tuple(reversed(range(cols))),
                      tuple(range((rows-1)*cols, rows*cols))])
    obj = mesh(name, [pt for path in loops for pt in path], faces, mat, bevel, center=centre)
    if ends:
        for j in (-1, -2):
            obj.data.polygons[j].use_smooth = False
    if sharp:
        for e in obj.data.edges:
            a, b = (j//cols for j in e.vertices)
            if a == b and a in sharp:
                e.use_edge_sharp = True
    return obj


def oval(xr, fore, aft, z, centre=0., flatten=0., count=96):
    """Transverse slice. fore and aft are radii, not a shared depth scale."""
    ring = []
    for i in range(count):
        a = tau*i/count
        x, y = sin(a), cos(a)
        reach = centre + (fore if y >= 0 else aft)*y*(1+flatten*x*x)
        ring.append(p(xr*x*(1+flatten*y*y), reach, z))
    return ring


def body(name, stations, mat, sharp=(), bevel=0., count=96):
    return shell(name, [oval(*q, count=count) for q in stations], mat, sharp=sharp, bevel=bevel)


def tube(name, controls, r, mat, pitch=None, wrap=None, ends=True):
    """Circular flexible feed with a swept, tangent-continuous ribbed sheath."""
    run = spline(controls, 16)
    core = lines(name, [run], r, mat, 3)
    if pitch:
        # Transport the radial basis across the bends, including verticals.
        ribs = []
        distance, next_ring = 0., .5*pitch
        u = frame(run[1]-run[0])[0]
        for a, b in zip(run, run[1:]):
            if (b-a).length < 1e-5:
                continue
            tangent = (b-a).normalized()
            u = (u - tangent*u.dot(tangent)).normalized()
            v = tangent.cross(u)
            length = (b-a).length
            while next_ring < distance+length:
                centre = a + tangent*(next_ring-distance)
                ribs.append([centre + r*(u*cos(tau*i/20) + v*sin(tau*i/20))
                             for i in range(21)])
                next_ring += pitch
            distance += length
        if ribs:
            lines(name+' • corrugation', ribs, min(.29*pitch, .19*r), wrap or mat, 1)
    if ends:
        for a, b in ((run[0], run[1]), (run[-1], run[-2])):
            n = (b-a).normalized()
            disc(name+' • ferrule', a, n, -.38*r, .95*r, 1.31*r, m.graphite, .39, 32)
            ring(name+' • crimp', a, n, .65*r, 1.13*r, 1.338*r, .97*r, m.ash, .23, 32)
    return core


def _screw_blank(radius, mat):
    # Axial section in radii. A machined hexagonal socket is recessed in
    # the face of the captive screw; one linked mesh per diameter/finish.
    profile = [(-.76, .965), (.026, .97), (.087, .86), (.087, .78),
               (.036, .69), (.15, .678), (.226, .585), (.226, .337),
               (.176, .29), (.033, .29)]
    n = 24
    vertices = []
    for j, (h, r) in enumerate(profile):
        for i in range(n):
            a = tau*i/n
            rho = r
            if j >= 7:
                rho /= cos(pi/6 - a % (pi/3))
            vertices.append((radius*rho*cos(a)*MM, radius*rho*sin(a)*MM, h*radius*MM))
    faces = []
    for j in range(len(profile)-1):
        for k in range(n):
            a, b = j*n+k, j*n+(k+1)%n
            faces.append((a, b, b+n, a+n))
    faces.extend([tuple(reversed(range(n))), tuple(range(len(vertices)-n, len(vertices)))])
    data = bpy.data.meshes.new(f'Hex • {radius*2:.1f} mm / {mat.name}')
    data.from_pydata(vertices, [], faces)
    for finish in (m.dark, mat, m.silver):
        data.materials.append(finish)
    bands = (0, 0, 1, 0, 1, 1, 1, 2, 0)
    for f in data.polygons[:-2]:
        f.material_index = bands[f.index//n]
    data.update()
    return data


_screws = {}


def screw(location, normal, radius=4., mat=m.ash, name='Hex'):
    key = (radius, mat)
    if key not in _screws:
        _screws[key] = _screw_blank(radius, mat)
    obj = put(name, _screws[key])
    obj.location = location * MM
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Z.rotation_difference(normal.normalized())
    obj['driver_mm'] = radius*.58
    return obj


def bolts(surface, coords, mat=m.ash, name='Hex'):
    return [screw(surface(u, v), surface.normal(u, v), r, mat, name)
            for u, v, r in coords]


def bolt_circle(pt, normal, radius, count, size, mat, phase=0.):
    u, v, n = frame(normal)
    for j in range(count):
        a = phase + tau*j/count
        screw(pt + radius*(u*cos(a)+v*sin(a)), n, size, mat)
