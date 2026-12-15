"""Load path: thorax > bearing > extensors > atlas; dressed wiring on both sides."""
from math import sin, cos, pi, tau, radians
from mathutils import Vector as V

from . import finish as m
from .head import ATLAS, posed, bolt, capsule
from .parts import (group, grid, lathe, ring, disc, mesh, box, sphere, fillet,
                    frame, strands, panel, Z, X, FRONT)


def conduit(name,a,b,c,d,r,ribs):
    """Corrugations use arc length and a transported frame, including both ends."""
    a,b,c,d = map(V,(a,b,c,d))
    def cubic(t):
        return a*(1-t)**3 + 3*b*(1-t)**2*t + 3*c*(1-t)*t*t + d*t**3
    path = [cubic(i/320) for i in range(321)]
    lengths = [0.]
    for p,q in zip(path,path[1:]):
        lengths.append(lengths[-1]+(q-p).length)
    count,sides = ribs*6,24
    j = 0
    u = frame(b-a)[0]
    verts,faces = [], []
    for k in range(count+1):
        dist = lengths[-1]*k/count
        while j<319 and lengths[j+1]<dist:
            j+=1
        t = (j+(dist-lengths[j])/(lengths[j+1]-lengths[j]))/320
        n = (cubic(t+.001)-cubic(t-.001)).normalized()
        v = n.cross(u).normalized()
        u = v.cross(n)
        radius = r*(.91+.09*cos(tau*k/6))
        for i in range(sides):
            angle = tau*i/sides
            verts.append(cubic(t)+radius*(u*cos(angle)+v*sin(angle)))
            if k:
                z = k*sides+i
                w = k*sides+(i+1)%sides
                faces.append((z-sides,w-sides,w,z))
    faces += [tuple(reversed(range(sides))),tuple(range(count*sides,(count+1)*sides))]
    hose = mesh(name,verts,faces,m.rubber)
    hose['host'] = 'Strain reliefs at both ends'
    hose['purpose'] = 'Route loom outside actuator travel in rest pose'
    for p,n in [(a,(b-a).normalized()),(d,(c-d).normalized())]:
        disc('Harness · union',p,n,-26,-7,r*1.48,m.gun,1,10)
        ring('Harness · lock',p,n,-7,-3,r*1.35,r*.94,m.brass)
        disc('Harness · gland',p,n,-7,0,r*1.09,m.black)
        ring('Harness · band',p,n,-2,0,r*1.23,r*1.09,m.titan)


def neck():
    group('05   |   Cervical unit')
    p = V((0,30,-474))
    for a,b,r,mat in [(0,26,166,m.gun),(26,34,157,m.rubber),(34,48,151,m.sand),
                      (48,53,141,m.black),(53,59,131,m.titan),(59,66,126,m.gun)]:
        disc('Swivel · base',p,Z,a,b,r,mat,1.4,96)
    for j in range(14):
        a = tau*j/14
        bolt(p+V((145*sin(a),145*cos(a),48)),Z,3.7)
    disc('Atlas · top flange',ATLAS,Z,-22,9,110,m.gun,2)
    disc('Atlas · thrust bearing',ATLAS,Z,-30,-22,98,m.titan)
    disc('Atlas · gasket',ATLAS,Z,-37,-30,91,m.black)
    # A single continuous bellows with rolled lips, not a stack of floating discs.
    a = V((0,59,-408))
    profile = [(0,56)]
    for j in range(12):
        profile.extend([(12*j+3,62),(12*j+7,62),(12*j+10,56),(12*j+12,56)])
    profile.extend([(149,56),(149,47),(0,47)])
    lathe('Vertebral bellows',a,Z,profile,m.rubber,.8)
    for side in [-1,1]:
        low = V((side*84,-32,-404))
        high = V((side*48,-42,-258))
        delta = high-low
        n,length = delta.normalized(),delta.length
        for point in (low,high):
            sphere('Extensor · swivel',point,(22,20,20),m.gun)
            disc('Extensor · dowel',point,X,-22,22,12,m.titan)
            bolt(point+X*(side*22),X*side,6)
        lathe('Extensor · cylinder',low,n,[(14,15),(21,20),(31,20),(34,18),
              (82,18),(82,14),(88,14),(88,10),(14,10)],m.gun,1)
        ring('Extensor · wiper',low,n,82,87,19,14,m.rubber)
        ring('Extensor · seal',low,n,87,91,16,10,m.brass)
        disc('Extensor · slide',low,n,91,length-15,10,m.nickel)
        for h in (34,40,72):
            ring('Extensor · clamp',low,n,h,h+3,18.8,17.99,m.titan)
        # Rear strain relief on the underside of each trunnion.
        start = posed((side*196,3,-153))
        end = V((side*232,-89,-431))
        conduit("Branch loom",start,start+V((side*32,-26,-128)),
                end+V((side*65,-14,130)),end,17,48)
        disc('Lower socket',end,Z,-55,-23,27,m.black)
        start = posed((side*124,-89,-219))
        end = V((side*134,-102,-422))
        conduit("Jaw loom",start,start+V((side*8,-29,-79)),
                end+V((side*51,-21,91)),end,11.8,42)
        disc('Lower socket',end,Z,-54,-18,19,m.gun)
        for j in range(3):
            path=[]
            for i in range(48):
                t = i/47
                path.append((side*(71+12*j+t*22+13*sin(t*pi)),26+9*j+25*sin(t*pi),
                             -250-t*163))
            strands('Data line',[path],4.8,m.brass if j==0 else m.black)


def build():
    neck()
    group('06   |   Clavicles & shoulder armour')
    box('Load frame',(0,31,-585),(731,317,232),m.black,64)
    box('Upper deck',(0,29,-496),(550,320,68),m.gun,25)
    chest = lambda x,z:V((x,-185+.00086*x*x+.00069*(z+616)**2,z))
    panel('Breastbone',chest,[(-161,-473),(161,-473),(266,-575),(198,-730),
          (-198,-730),(-266,-575)],m.sand,29,34,
          [capsule(-45+i*15,-535,8,57) for i in range(7)],2,12)
    for side in [-1,1]:
        bolt(chest(side*106,-513),FRONT,8)
        p = V((side*312,19,-563))
        n = side*X
        disc('Clavicle · axle',p,n,-64,175,126,m.gun,5)
        for j in range(7):
            ring('Clavicle · boot',p,n,-35+j*12,-28+j*12,137,125,m.rubber,2.5)
        ring('Clavicle · band',p,n,48,77,147,126,m.titan,4)
        # Sweep the pauldron from front lip over shoulder to the rear.
        def span(u,v):
            r = 178-75*u*u+8*sin(u*pi)
            a = -1.97+v*3.93
            return (side*(379+204*u),14+r*sin(a),-562-58*u**1.7+r*cos(a))
        fillet(grid('Outer clavicle',span,36,66,m.ivory,13,reverse=side<0),3,False)
        for w,mat in [(0.07,m.gun),(.18,m.amber),(.9,m.gun)]:
            def band(u,v):
                x,y,z = span(w+u*(.048 if w!=.18 else .097),v)
                a = -1.97+v*3.93
                return x,y+sin(a)*1.2,z+cos(a)*1.2
            grid('Shoulder · trim',band,4,66,mat,1.6,reverse=side<0)
        disc('Deltoid motor',p,n,141,248,95,m.black,4)
        disc('Deltoid cap',p,n,248,270,89,m.gun,5)
        disc('Deltoid seal',p,n,270,277,61,m.sand,2)
        bolt(p+n*277,n,12)
