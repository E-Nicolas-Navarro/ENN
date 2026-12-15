"""Sentinel 04. Optical bench, bent armour, mandible and temple assemblies."""
from math import cos, sin, tau, pi, sqrt, radians

import bpy
from mathutils import Vector as V, Matrix, Euler

from .parts import (ROOT, MM, Z, FRONT, group, put, mesh, grid, panel, lathe,
                    frame, ring, disc, sphere, fillet, strands)
from . import finish as m

# Pivot below the ear, not at the centre of the camera array.
ATLAS = V((0,25,-222))
TILT = Euler((radians(5),radians(-5),radians(-7))).to_matrix()
OFFSET = ATLAS - TILT @ ATLAS


def posed(p):
    return TILT @ V(p) + OFFSET


def face(x,z):
    return V((x,-220 + .00168*x*x + .00049*z*z + .00195*max(0,z-92)**2,z))


def normal(fn,x,z):
    return (fn(x+.1,z)-fn(x-.1,z)).cross(fn(x,z+.1)-fn(x,z-.1)).normalized()


def bolt(p,n,r=4.8):
    p,n = V(p),V(n)
    disc("Seat / black oxide",p,n,-.65,.55,r*1.18,m.rubber,.28,32)
    ring("Captive screw",p,n,.55,1.6,r,r*.48,m.titan,.38,36)
    ring("Hex drive",p,n,.59,1.55,r*.56,r*.49,m.titan,.03,6)
    disc("Socket shadow",p,n,.55,.68,r*.49,m.dark,.02,6)


class Port:
    """A planar cylinder ends in a variable-depth saddle on the mask."""
    def __init__(self,x,z,r):
        self.p = face(x,z)
        self.u,self.v,self.n = frame(normal(face,x,z))
        self.r = r

    def point(self,r,a,h):
        return self.p+r*(self.u*cos(a)+self.v*sin(a))+h*self.n

    def seat(self,r,a):
        # Solve the intersection along the bore axis, not along world Y.
        h = 0
        for _ in range(7):
            p = self.point(r,a,h)
            h += (p.y-face(p.x,p.z).y)*(-self.n.y)
        return self.point(r,a,h)

    def opening(self):
        return [self.seat(self.r,tau*i/96).xz for i in range(96)]

    def boot(self,inner,outer):
        verts = []
        for i in range(96):
            a = tau*i/96
            verts.extend([self.seat(self.r-.5,a)-self.n*3, self.seat(outer,a)-self.n*.5,
                          self.point(outer-1,a,1.1),self.point(inner,a,1.1)])
        faces = [(4*i+j,4*((i+1)%96)+j,4*((i+1)%96)+(j+1)%4,4*i+(j+1)%4)
                 for i in range(96) for j in range(4)]
        o = mesh('Shaped elastomer seat',verts,faces,m.rubber,.52)
        o['host'] = 'Curved mask'
        o['purpose'] = 'Transition to flat flange'

    def arc(self,name,r1,r2,a,b,h,depth,mat):
        steps = max(2,int((b-a)*r2/2.3))
        v = []
        for j in range(steps+1):
            theta = a+(b-a)*j/steps
            v.extend(self.point(r,theta,z) for r,z in
                     [(r2,h),(r2,h+depth),(r1,h+depth),(r1,h)])
        f = [(4*j+i,4*j+4+i,4*j+4+(i+1)%4,4*j+(i+1)%4)
             for j in range(steps) for i in range(4)]
        f.extend([(0,1,2,3),tuple(range(steps*4+3,steps*4-1,-1))])
        return mesh(name,v,f,mat,min(.2,depth*.26))


PRIMARY = Port(72,3,75.6)
SECOND = Port(-106,2,53)
LOWER = Port(24,-141,37.5)


def cartridge(port):
    # Append unlinked assets, never open or write the V3 file as the active scene.
    collection = '07 Anatomy primary cartridge'
    source = ROOT/'assets/sentinel-study/v3/sentinel-v3-optics.blend'
    with bpy.data.libraries.load(str(source), link=False) as (_, dst):
        dst.collections = [collection]
    c = dst.collections[0]
    bpy.context.scene.collection.children.link(c)
    c.name = '03   |   Main lens · V3 cartridge'
    bpy.context.view_layer.update()
    old = c.objects['Front optical glass'].matrix_world.copy()
    p,n = port.p,port.n
    k = 1.25
    # V3 front glass centre is 3 mm behind its reference plane.
    xform = (Matrix.Translation(p*MM) @ n.to_track_quat('Z','Y').to_matrix().to_4x4()
             @ Matrix.Scale(k,4) @ Matrix.Translation((0,0,-.003)) @ old.inverted())
    bpy.data.objects.remove(c.objects['Conforming port boot'],do_unlink=True)
    for o in c.objects:
        o.matrix_world = xform @ o.matrix_world
        mat = m.black
        for prefix,finish in [('Front mounting',m.gun),('Front optical',m.glass),
                ('Rear optical',m.glass),('Rear sensor',m.dark),('Service',m.titan),
                ('Retainer',m.black),('Internal',m.black),('Flange socket',m.nickel),
                ('Flange seal',m.rubber),('Fixed',m.gun)]:
            if o.name.startswith(prefix):
                mat = finish
                break
        o.data.materials[0] = mat
    assert len(c.objects)==47
    port.boot(74.75,87)
    ring('Index rim',p,n,1.1,4,85.9,76.1,m.black,1.1,120)
    ring('Bright cut',p,n,4,5.1,79.2,77.7,m.nickel,.28,128)
    for j in range(3):
        a = tau*j/3+.21
        port.arc('Bayonet shoulder',79.6,85,a,a+1.96,4,3.4,m.gun)
        bolt(port.point(82.2,a+.96,7.4),n,1.94)
    for i in range(38):
        a = i*.045+.31
        if abs(a-1.16)>.042:
            port.arc('Focus scale',60 if i%5==0 else 62.4,64,a,a+.009,3.75,.19,m.ivory)
    port.arc('Registration',60,75,1.136,1.184,3.75,.4,m.amber)
    # A curved, constant-wall dust shield above the flat cartridge glass.
    outer = [(10.9*(1-(r/51)**2),r) for r in (51-i*1.25 for i in range(41))]
    window = [(z-1.75,r) for z,r in reversed(outer)]+outer
    lathe('Optical meniscus',p,n,window,m.coated,0,128,False)
    ring('Shield · seal',p,n,-2.5,.4,51.86,50.95,m.black,.24,96)
    ring('Pilot carrier',p,n,-11.25,-10.5,53,45.8,m.black,.18,128)
    for j in range(3):
        a = j*tau/3+1.37
        port.arc('Pilot filament',46,47.2,a,a+1.73,-10.5,.65,m.pilot)
    ring('Aperture edge',p,n,-32.5,-31.7,20,17.65,m.brass,.25,96)
    ring('Metering ring',p,n,-31.7,-31.1,19.3,17.85,m.black,.17,96)
    ring('Sensor emitter',p,n,-48.125,-47,11,7.4,m.core,.25,96)
    disc('Sensor return',p,n,-48.125,-47,7.4,m.lens,.22)
    return c


def auxiliary(port):
    p,n,r = port.p,port.n,port.r
    port.boot(r-1,r+7)
    ring('Aux · sleeve',p,n,-r*.72,1.1,r-.5,.84*r,m.black)
    lathe('Aux · cap',p,n,[(1.1,r+5),(5,r+5),(7,r+3),(7,r*.81),
                          (4,.79*r),(1.1,.79*r)],m.gun,.5,96)
    ring('Aux · witness edge',p,n,7,8,r*.89,r*.83,m.nickel)
    ring('Aux · O-ring',p,n,1.1,5.5,r*.79,r*.72,m.rubber)
    for j in range(4):
        a = tau*j/4+.6
        bolt(port.point(r*.965,a,7),n,r*.059)
    for j in range(3):
        w = -.09*r-j*.122*r
        ring('Aux · flare stop',p,n,w-2,w,.84*r,(.72-.105*j)*r,
             m.black if j!=2 else m.brass)
    disc('Aux · backing',p,n,-r*.72,-r*.63,r*.84,m.dark)
    sphere('Aux · objective',p-n*(.45*r),(.52*r,.52*r,.16*r),m.lens,n)
    sphere('Aux · dome',p+n*.7,(r*.744,r*.744,r*.206),m.coated,n)


def capsule(x,y,w,h):
    r = w/2
    return [(x+r*cos(a), y+j*(h-w)/2+r*sin(a))
            for j in (1,-1) for a in [pi*i/10+(pi if j<0 else 0) for i in range(11)]]


def mask():
    # Deliberately disconnected skins, with reveal and thickness at every junction.
    group('01   |   Floating ceramic')
    panels = [
        ('Starboard · survey', [(-31,97),(66,97),(100,114),(163,107),(201,72),
         (203,7),(182,-43),(124,-89),(41,-94),(-16,-43),(-24,20)],m.ivory,PRIMARY),
        ('Port · stereo', [(-36,97),(-29,20),(-21,-44),(-70,-70),(-144,-65),
         (-192,-28),(-203,40),(-173,94),(-78,112)],m.ivory,SECOND),
        ('Under eye · range', [(-19,-49),(40,-99),(124,-94),(166,-63),(157,-110),
         (86,-188),(48,-201),(-52,-192),(-134,-131),(-174,-48),(-146,-70),
         (-71,-75)],m.sand,LOWER)]
    for name,outline,mat,port in panels:
        holes = [port.opening()]
        if port is LOWER:
            holes += [capsule(-88+i*9,-116,4.8,34-i*2) for i in range(6)]
        panel(name,face,outline,mat,13,12,holes)
    # The dark underlay is set back from the shell and bored for all three lenses.
    panel('Magnesium spider',lambda x,z:face(x,z)-FRONT*19,
          [(-196,67),(-152,112),(164,108),(200,53),(182,-71),(61,-207),
           (-58,-205),(-174,-87)],m.black,13,16,
          [[(p.p.x+r*cos(i*tau/80),p.p.z+r*sin(i*tau/80)) for i in range(80)]
           for p,r in [(PRIMARY,81),(SECOND,58),(LOWER,40)]],1)
    for x,z in [(-154,79),(-47,56),(-153,-41),(168,82),(177,-20),(-3,-29),
                (-116,-111),(113,-121),(-28,-176),(72,-175)]:
        bolt(face(x,z),normal(face,x,z),4.5)
    # Forehead wraps back towards the dome.
    brow = lambda x,z:face(x,z)+FRONT*6
    panel('Raised brow',brow,[(-173,102),(-162,128),(-124,167),(-68,191),(67,192),
          (130,162),(170,117),(152,114),(101,120),(68,103),(-31,103),(-78,118)],
          m.ivory,19,9)
    for x in (-124,124):
        bolt(brow(x,136),normal(brow,x,136))
    # Slotted, receding chin. Different bend radius than the lens carrier.
    chin = lambda x,z:face(x,z)+V((0,8+.004*(z+203)**2,0))
    outline = [(-104,-164),(-54,-199),(49,-208),(87,-195),(61,-246),
               (30,-264),(-30,-262),(-72,-231)]
    panel('Jaw · intake',chin,outline,m.ivory,15,13,
          [capsule(-41+10*j,-224-j*.69,5,22) for j in range(8)],1.25,6)
    panel('Jaw · filter',lambda x,z:chin(x,z)-FRONT*20,outline,m.black,11,13)
    for x,z in [(-59,-214),(47,-228)]:
        bolt(chin(x,z),normal(chin,x,z),4.2)
    from . import decals
    decals.mask(face,brow,chin)
    group('02   |   Rangefinders')
    auxiliary(SECOND)
    auxiliary(LOWER)
    return cartridge(PRIMARY)


def chassis():
    group('04   |   Vault & hinge')
    sphere('Cranial pan',(0,29,-5),(215,201,232),m.black)
    sphere('Lower carriage',(0,0,-135),(157,171,108),m.gun)

    def vault(u,v):
        a = (u-.5)*tau
        b = .26+.13*cos(a)+v*(pi/2-.27-.13*cos(a))
        return (229*sin(a)*cos(b),26-224*cos(a)*cos(b),238*sin(b))
    fillet(grid('Crown',vault,128,42,m.sand,12,True),1.4,False)
    for side in [-1,1]:
        def temple(u,v):
            a = .99+2.14*u
            z = -48+210*v+28*u-34*u*v
            r = sqrt(1-(z/263)**2)
            return (side*231*r*sin(a),19-232*r*cos(a),z)
        fillet(grid('Temporal fairing',temple,56,26,m.gun,13,reverse=side<0),2,False)
        # Local coordinates on the cheek: forward at negative u on the right.
        def cheek(u,z):
            return V((side*(211-.00145*(u+5)**2+.19*(z+70)),side*u,z))
        def plate(name,fn,outline,mat):
            return panel(name,fn,[(u*side,z) for u,z in outline],mat,17,12,bevel=2)
        plate('Mandibular yoke',cheek,[(-170,-60),(-109,-7),(-31,-22),(45,-100),
              (5,-180),(-104,-246),(-145,-230),(-142,-156)],m.black)
        plate('Ceramic ramus',lambda u,z:cheek(u,z)+V((side*18,0,0)),
              [(-164,-90),(-110,-66),(-79,-79),(-80,-144),(-116,-221),
               (-138,-220),(-143,-154)],m.ivory)
        for y,z in [(-113,-89),(-128,-186)]:
            b = cheek(side*y,z)+V((side*18,0,0))
            bolt(b, normal(cheek,side*y,z),4.7)
        p = V((side*222,-6,-86))
        n = V((side,0,0))
        disc('Hinge · trunnion',p,n,-53,3,57,m.black,2.4)
        ring('Hinge · bearing',p,n,3,15,53,38,m.gun,1.9)
        ring('Hinge · bronze race',p,n,7,12,37,32,m.brass)
        disc('Hinge · axle',p,n,3,12,31,m.black)
        disc('Hinge · hub',p,n,12,16,24,m.sand,1,10)
        bolt(p+n*16,n,9)
        for i in range(6):
            a = tau*i/6
            bolt(p+n*15+V((0,45*cos(a),45*sin(a))),n,3)
        # Heat exchanger blades are mounted to the side pod, not painted lines.
        p = V((side*221,7,49))
        disc('Audio · back',p,n,-25,9,66,m.black,2)
        ring('Audio · trim',p,n,9,14,63,56,m.titan)
        disc('Audio · membrane',p,n,9,10,56,m.rubber)
        for i in range(-5,6):
            z = 8.6*i
            w = sqrt(54**2-z*z)
            strands('Audio · slat',[[p+V((side*12,-w,z)),p+V((side*12,w,z))]],2.65,m.gun)
        for a in (.55,pi+.55):
            bolt(p+n*14+V((0,59*cos(a),59*sin(a))),n,2.85)


def build():
    group('00   |   Pose')
    root = put('Head · rest pose',None)
    root.empty_display_size = .065
    mask()
    chassis()
    for o in bpy.context.scene.objects:
        if o != root:
            o.parent = root
    root.rotation_euler = TILT.to_euler()
    root.location = OFFSET*MM
