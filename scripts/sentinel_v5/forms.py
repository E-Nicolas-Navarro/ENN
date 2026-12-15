"""Workbench shared by the five Sentinel V5 assemblies.

Design dimensions are in registration units (0.55 mm on the datum). Points
returned by place() and every curve are in mm, like sentinel_v4.parts. Axis
profiles and drawing outlines use the design units throughout.
"""
from math import cos, sin, tau, ceil
from random import Random

from mathutils import Vector as V

from sentinel_v4 import parts as geo, finish as metal
from sentinel_v4.parts import Z, MM, group, grid, mesh, put
from . import finish as f

K = .55
FOCAL = 4650.
WIDTH = 1472.
CX, CY = 1000., 850.
HEIGHT = 718.
PIVOT = V((0, 25, -222))  # mm


def place(u, v, depth):
    """Back-project a construction mark onto its section, not a bitmap."""
    scale = (1 - depth / FOCAL) * K
    return V(((u - CX)*scale, -depth*K, (HEIGHT - CY)*K + (CY - v)*scale))


def point(d, u, v, lift=0):
    return place(u, v, d(u, v)+lift)


def normal(d, u, v):
    a = point(d, u+1, v) - point(d, u-1, v)
    b = point(d, u, v-1) - point(d, u, v+1)
    return a.cross(b).normalized()


def plane(x, y, depth, dx=0, dy=0):
    return lambda u,v: depth + (u-x)*dx + (v-y)*dy


def inset(d, offset):
    return lambda u,v: d(u,v) + offset


def blend(x):
    t = min(1., max(0., x))
    return t*t*(3-2*t)


def curve(pts, t):
    t = min(1., max(0., t))*(len(pts)-1)
    i = min(int(t), len(pts)-2)
    t -= i
    b, c = pts[i:i+2]
    a = pts[i-1] if i else 2*b-c
    d = pts[i+2] if i+2 < len(pts) else 2*c-b
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))


def carry(obj):
    """A receiver for the live rig. Internal hardware only enters the bake."""
    obj['carrier'] = True
    return obj


def disc(name, p, n, lo, hi, radius, mat, edge=.6, sides=48):
    return geo.disc(name,p,n,lo*K,hi*K,radius*K,mat,edge*K,sides)


def ring(name, p, n, lo, hi, radius, bore, mat, edge=.55, sides=64):
    return geo.ring(name,p,n,lo*K,hi*K,radius*K,bore*K,mat,edge*K,sides)


def turn(name, p, n, profile, mat, edge=.35, sides=96, closed=True):
    return geo.lathe(name,p,n,[(h*K,r*K) for h,r in profile],mat,edge*K,sides,closed)


def lines(name, paths, radius, mat, detail=1):
    return geo.strands(name,paths,radius*K,mat,detail)


def pipe(name, path, radius, mat, spacing=None, sheath=None):
    pts = [place(*c) for c in path]
    count = 14*(len(pts)-1)
    run = [curve(pts,i/count) for i in range(count+1)]
    obj = lines(name,[run],radius,mat,3)
    if spacing:
        # Sleeves are oriented in the local tangent plane and equally spaced
        # in arc length. No crossing the elbow with a straight rib texture.
        ribs = []
        s = 0.
        next_rib = spacing*K
        for a,b in zip(run,run[1:]):
            segment = (b-a).length
            while next_rib < s+segment:
                c = a.lerp(b,(next_rib-s)/segment)
                u,v,_ = geo.frame(b-a)
                ribs.append([c+K*radius*(u*cos(tau*i/18)+v*sin(tau*i/18)) for i in range(19)])
                next_rib += spacing*K
            s += segment
        if ribs:
            lines(name+' · ribs',ribs,min(.22*spacing,.14*radius),sheath or mat)
    return obj


def plate(name, shape, d, mat, depth=14., rad=8., bevel=1.7, pitch=11., holes=(), live=True):
    """A rolled or pressed plate with physical walls and cut-outs.

    The drafting Y axis runs down the sheet. Reverse it here, *before*
    triangulation, so that the positive normal always points out of the face.
    """
    o = geo.panel(name,lambda x,z:point(d,x,-z),[(x,-y) for x,y in shape],
                  mat,depth*K,rad,holes=[[(x,-y) for x,y in h] for h in holes],
                  bevel=bevel*K,pitch=pitch)
    if bevel:
        mod = o.modifiers['Edge break']
        mod.use_clamp_overlap = True
        mod.segments = 3
    if live:
        carry(o)
    return o


def press(name, shape, d, mat, depth=14., rad=8., bevel=2.75, pitch=11., holes=(),
          live=True, rim=None, axial=False):
    from .press import casting
    def stamp(x,z,t):
        # The dies for the deep, cored diagonal plates slide along the
        # registration ray rather than normal to the oblique surface.
        if axial:
            return point(d,x,-z,-t)
        p=point(d,x,-z)
        return p-normal(d,x,-z)*(K*t) if t else p
    o=casting(name,stamp,shape,mat,depth,rad,bevel,pitch,holes,rim)
    o['stock_mm']=depth*K
    o['edge_break_mm']=bevel*K
    return carry(o) if live else o


def edge(shape, r=5):
    return geo.rounded(shape,r)


def circle(x,y,rx,ry,count=48):
    return [(x+rx*cos(tau*i/count),y+ry*sin(tau*i/count)) for i in range(count)]


def seal(name, d, shape, mat, radius=.8, closed=True, lift=.4):
    corners = list(map(V,shape))
    if closed:
        corners.append(corners[0])
    path = []
    for a,b in zip(corners,corners[1:]):
        steps = max(1,ceil((b-a).length/6))
        path.extend(point(d,*a.lerp(b,i/steps),lift) for i in range(steps))
    path.append(point(d,*corners[-1],lift))
    return lines(name,[path],radius,mat)


def grille(name, d, aperture, pitch, mat):
    """Weave two families of wires through a convex port, clipped to its real edges."""
    outline=edge(aperture,6)
    plate(name+' · shadow',aperture,inset(d,-11),f.blacking,6,5,.65,6)
    for tilt in (-.72,.72):
        runs=[]
        limits=[x+tilt*y for x,y in outline]
        value=min(limits)+.32*pitch
        while value < max(limits):
            hits=[]
            for i,b in enumerate(outline):
                a=outline[i-1]
                if (limits[i-1] > value) != (limits[i] > value):
                    hits.append(a.lerp(b,(value-limits[i-1])/(limits[i]-limits[i-1])))
            if len(hits)==2:
                a,b=hits
                runs.append([point(d,*a.lerp(b,i/10),-5.2+.69*tilt) for i in range(11)])
            value+=pitch
        lines(name+' · woven gauze',runs,pitch*.128,mat,1)
    seal(name+' · crimp',inset(d,-2),outline,f.tin,1.22)


def socket(p,n,r=8,mat=None):
    """Counterbore, burnished ferrule and dark hex drive."""
    disc('Counterbore',p,n,-1,1,r,metal.dark,.2,24)
    ring('Countersink',p,n,.84,1.93,.78*r,.57*r,mat or metal.gun,.52,28)
    disc('Cap',p,n,.88,1.58,r*.55,metal.gun,.24,24)
    disc('Socket · hex',p,n,1.56,1.65,r*.38,metal.dark,0,6)


def fasten(d, holes, mat=None):
    for x,y,r in holes:
        socket(point(d,x,y),normal(d,x,y),r,mat)


def mark(name, d, shape, mat, lift=.86):
    o = plate(name,shape,inset(d,lift),mat,0,0,0,6,live=False)
    o.visible_shadow = False
    return o


def barcode(d, x,y, width,height, slope=-.2, lean=0, mat=None, seed=41):
    rng = Random(seed)
    pos = 0.
    verts,faces = [],[]
    while pos < width-1:
        w = min(width-pos,rng.choice([.64,.87,1.15,1.4,1.7,2.1,3.7,4.1]))
        faces.append(tuple(range(len(verts),len(verts)+4)))
        h = height*rng.uniform(.96,1.)
        for u,v in ((pos,h),(pos+w,h),(pos+w,0),(pos,0)):
            verts.append(point(d,x+u+lean*v,y+slope*u+v,1.25))
        pos += w + rng.uniform(.4,2.)
    o = mesh('Transfer · serial',verts,faces,mat or metal.ink)
    o.visible_shadow=False
    return o


def scuff(d, marks):
    for x,y,angle,length in marks:
        rng = Random(int(x*41 + y*47))
        for i in range(3):
            paths = []
            for j in range(2+i):
                a = angle + rng.uniform(-.2,.2)
                l = rng.uniform(.16,1.)*length
                start = (x+rng.gauss(0,5), y+rng.gauss(0,6))
                paths.append([point(d,start[0]+cos(a)*l*t+.32*rng.random(),
                                    start[1]+sin(a)*l*t+.32*rng.random(),.79)
                              for t in (0,.25,.5,.75,1)])
            o=lines('Transfer · abrasion',paths,rng.uniform(.13,.39),metal.gun if i else metal.titan,0)
            o.visible_shadow = False
