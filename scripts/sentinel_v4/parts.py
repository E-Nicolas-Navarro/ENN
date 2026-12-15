"""Blender construction helpers. Design in mm; scene and mesh data in metres."""
from math import cos, sin, tau, ceil, pi
from pathlib import Path

import bpy
from mathutils import Vector as V, Matrix, Euler, geometry

ROOT = Path(__file__).resolve().parents[2]
Z = V((0, 0, 1))
X = V((1, 0, 0))
FRONT = V((0, -1, 0))
MM = .001
collections = {}


def group(name):
    global current
    if name not in collections:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        collections[name] = c
    current = collections[name]
    return current


def put(name, data, mat=None):
    obj = bpy.data.objects.new(name, data)
    current.objects.link(obj)
    if mat:
        data.materials.append(mat)
    return obj


def fillet(o, width, weighted=True):
    b = o.modifiers.new("Edge break", 'BEVEL')
    b.width = width * MM
    b.segments = 3
    b.angle_limit = .54
    b.harden_normals = True
    if weighted:
        n = o.modifiers.new("Face weights", 'WEIGHTED_NORMAL')
        n.keep_sharp = True
    return o


def mesh(name, vertices, faces, mat, bevel=0, smooth=True, center=None):
    if center is None:
        center = V([(min(a)+max(a))/2 for a in zip(*vertices)])
    else:
        center = V(center)
    me = bpy.data.meshes.new(name)
    me.from_pydata([(V(p)-center)*MM for p in vertices], [], faces)
    me.update()
    o = put(name, me, mat)
    o.location = center * MM
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if bevel:
        fillet(o, bevel)
    return o


def frame(n):
    n = V(n).normalized()
    u = (Z if abs(n.z) < .97 else -FRONT).cross(n).normalized()
    return u, n.cross(u), n


def lathe(name, p, axis, profile, mat, bevel=0, count=72, closed=True):
    """Profile order: along outside from rear to front, then back down bore."""
    p = V(p)
    u, v, n = frame(axis)
    rays = [u*cos(tau*i/count) + v*sin(tau*i/count) for i in range(count)]
    vertices = [p+n*h+r*d for h, r in profile for d in rays]
    m = len(profile)
    f = []
    for j in range(m if closed else m-1):
        a, b = count*j, count*((j+1) % m)
        for k in range(count):
            l = (k+1) % count
            f.append((a+k, a+l, b+l, b+k))
    if not closed:
        f.extend([tuple(reversed(range(count))), tuple(range((m-1)*count, m*count))])
    o = mesh(name, vertices, f, mat, bevel, center=p)
    if not closed:
        for i in (-1, -2):
            o.data.polygons[i].use_smooth = False
    return o


def ring(name, p, n, start, end, r, bore, mat, bevel=.4, count=72):
    return lathe(name, p, n, [(start,r),(end,r),(end,bore),(start,bore)], mat,
                 min(bevel,(end-start)*.32,(r-bore)*.32), count)


def disc(name, p, n, start, end, r, mat, bevel=.5, count=48):
    return lathe(name, p, n, [(start,r),(end,r)], mat, min(bevel,(end-start)*.32), count, False)


def sphere(name, p, radii, mat, n=Z):
    r, t, h = radii
    u, v, w = frame(n)
    s, m = 64, 24
    verts = [V(p)-h*w]
    for j in range(1,m):
        a = pi*j/m
        for i in range(s):
            b = tau*i/s
            verts.append(V(p)-h*w*cos(a)+(u*r*cos(b)+v*t*sin(b))*sin(a))
    top = len(verts)
    verts.append(V(p)+h*w)
    faces = [(0, 1+(i+1)%s, i+1) for i in range(s)]
    faces += [(top,top-s+i,top-s+(i+1)%s) for i in range(s)]
    for j in range(m-2):
        a = 1+j*s
        for i in range(s):
            k = (i+1)%s
            faces.append((a+i,a+k,a+s+k,a+s+i))
    return mesh(name,verts,faces,mat,center=p)


def box(name, p, dim, mat, bevel=1, rot=None):
    x, y, z = (a/2 for a in dim)
    verts = [(i*x,j*y,k*z) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    f = [(3,2,1,0),(4,5,6,7)] + [(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    o = mesh(name, verts, f, mat, bevel)
    o.location = V(p)*MM
    if rot is not None:
        o.rotation_euler = rot
    return o


def strands(name, lines, radius, mat, res=2):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = radius*MM
    c.bevel_resolution = res
    c.use_fill_caps = True
    center = V(lines[0][0])
    for line in lines:
        sp = c.splines.new('POLY')
        sp.points.add(len(line)-1)
        for b,a in zip(sp.points,line):
            b.co = (*(MM*(V(a)-center)),1)
    o = put(name,c,mat)
    o.location = center*MM
    return o


def grid(name, fn, nu, nv, mat, thickness=0, wrap=False, reverse=False, uv_scale=(1,1)):
    """Parametric surface, continuous UV even across a wrapped seam."""
    stride = nu if wrap else nu+1
    verts = [fn(i/nu,j/nv) for j in range(nv+1) for i in range(stride)]
    faces, uv = [], []
    for j in range(nv):
        for i in range(nu):
            a = j*stride+i
            b = j*stride+(i+1)%stride
            face = (a,b,b+stride,a+stride)
            faces.append(face[::-1] if reverse else face)
            for du,dv in ((0,0),(1,0),(1,1),(0,1))[::-1 if reverse else 1]:
                uv.extend(((i+du)/nu*uv_scale[0],(j+dv)/nv*uv_scale[1]))
    o = mesh(name, verts, faces, mat)
    o.data.uv_layers.new(name="Cut").data.foreach_set("uv",uv)
    if thickness:
        mod = o.modifiers.new("Shell thickness", 'SOLIDIFY')
        mod.thickness = thickness*MM
        mod.offset = -1
    return o


def rounded(outline, r, steps=5):
    pts = [V(p) for p in outline]
    result = []
    for i,p in enumerate(pts):
        a,b = pts[i-1]-p, pts[(i+1)%len(pts)]-p
        d = min(r,a.length*.44,b.length*.44)
        for j in range(steps+1):
            t = j/steps
            result.append(p+d*(a.normalized()*(1-t)**2+b.normalized()*t*t))
    return result


def panel(name, chart, outline, mat, depth=10, radius=8, holes=(), bevel=1.4, pitch=8):
    """Constrained triangulation of a curved plate. The ports are real open loops."""
    outer = rounded(outline,radius) if radius else list(map(V,outline))
    loops = [outer]+[list(map(V,h)) for h in holes]
    points, edges = [], []
    for loop in loops:
        start = len(points)
        for a,b in zip(loop,loop[1:]+loop[:1]):
            count = max(1,ceil((b-a).length/pitch))
            points.extend(a.lerp(b,i/count) for i in range(count))
        edges.extend((i,i+1 if i+1<len(points) else start) for i in range(start,len(points)))
    # Only the boundary is constrained; sample the interior to follow double curvature.
    xs,ys = zip(*outer)
    for j in range(1,ceil((max(ys)-min(ys))/pitch)):
        for i in range(1,ceil((max(xs)-min(xs))/pitch)):
            q = V((min(xs)+(i-.5*(j%2))*pitch,min(ys)+j*pitch))
            if all((q-points[a]).length_squared > (.73*pitch)**2 for a,_ in edges):
                points.append(q)

    def inside(p,loop):
        x,y = p
        return sum((a.y>y)!=(b.y>y) and x < (b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x
                   for a,b in zip(loop,loop[1:]+loop[:1]))%2

    pts,_,triangles,*_ = geometry.delaunay_2d_cdt(points,edges,[],0,1e-5)
    f = []
    for a,b,c in triangles:
        middle = (pts[a]+pts[b]+pts[c])/3
        if inside(middle,outer) and not any(inside(middle,h) for h in loops[1:]):
            f.append((a,b,c))
    indices = sorted(set(k for t in f for k in t))
    ids = {k:i for i,k in enumerate(indices)}
    verts = [chart(*pts[i]) for i in indices]
    o = mesh(name,verts,[tuple(ids[k] for k in t) for t in f],mat)
    if depth:
        m = o.modifiers.new("Wall", 'SOLIDIFY')
        m.offset = -1
        m.thickness = depth*MM
    if bevel:
        fillet(o,bevel,False)
    return o
