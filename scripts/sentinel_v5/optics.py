"""Turned optics. Glass, baffles and pupil have a common, oblique axis."""
from math import cos, sin, tau, sqrt
from mathutils import Vector as V

from sentinel_v4 import parts as geo, finish as m
from . import finish as f
from .forms import K, place, carry, lines, ring, disc, turn, group, mesh, pipe

# Centre of each retaining ring, recess and signed direction toward the subject.
MAIN = (888, 643, 435, 80, (-.449,-.894,-.029))
FAR = (637, 690, 324, 55, (-.536,-.843,-.043))


def sector(name, p,n, r0,r1, a0,a1,lo,hi,mat):
    u,v,n=geo.frame(n)
    step=max(4,int(56*(a1-a0)/tau))
    vertices,faces=[],[]
    for i in range(step+1):
        theta=a0+(a1-a0)*i/step
        ray=u*cos(theta)+v*sin(theta)
        for r,h in [(r0,lo),(r1,lo),(r1,hi),(r0,hi)]:
            vertices.append(p+(ray*r+n*h)*K)
        if i:
            for j in range(4):
                a,b=4*i+j,4*i+(j+1)%4
                faces.append((a-4,b-4,b,a))
    faces.extend([(3,2,1,0),tuple(range(4*step,4*step+4))])
    return mesh(name,vertices,faces,mat,.19)


def meniscus(p,n,r,name,glass):
    # Two slightly different spherical curvatures; a closed lens rather than
    # a reflective disc. The vertex of the convex face stands proud of its seat.
    def sag(radius,t):
        return sqrt(radius**2-t*t)-sqrt(radius**2-1.)
    outer=[(r*sag(1.46,i/20),r*i/20) for i in range(20,0,-1)]
    inner=[(r*(sag(1.87,i/20)-.048),r*i/20) for i in range(1,21)]
    lens=turn(name,p,n,inner+outer,glass,0,96)
    # Close the little polar opening without a ring of degenerate triangles.
    # A cap on each side retains the real thickness on the optical axis.
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(lens.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=list(bm.faces)[-96:],context='FACES_ONLY')
    bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=96)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(lens.data)
    bm.free()
    lens.visible_shadow=False
    return lens


def objective(spec, primary):
    x,y,d,r,axis = spec
    p,n=place(x,y,d),V(axis).normalized()
    u,v,n=geo.frame(n)
    group('02   |   Optical rail / '+('survey' if primary else 'range'))
    unit=r/80.
    def revolved(name,profile,mat,edge=.46):
        return turn(name,p,n,[(h*unit,a*unit) for h,a in profile],mat,edge*unit,112)
    def hoop(name,lo,hi,a,b,mat,edge=.55):
        return ring(name,p,n,lo*unit,hi*unit,a*unit,b*unit,mat,edge*unit,96)
    def base(name,lo,hi,a,mat):
        return disc(name,p,n,lo*unit,hi*unit,a*unit,mat,.5*unit,96)

    carry(revolved('Objective · cast mounting', [(-85,74),(-69,82),(-57,84),(-48,86),
        (-20,87),(-16,83),(-16,69),(-85,69)],m.black,1.5))
    carry(hoop('Baffle · seal',-25,-11,82,70,m.rubber))
    carry(revolved('Lens · barrel', [(-57,73),(-27,79),(-10,79),(-6,81),(1,81),
        (7,75),(7,67),(-8,67),(-14,62),(-57,62)],f.iron,1.3))
    hoop('Lens · deep groove',-13,-9,81,79,m.dark)
    hoop('Lens · exterior lip',-6.8,-4,81.5,78.7,f.peat)
    carry(revolved('Lens · threaded bezel', [(-8,72),(6,74),(8,73),(11,72),(11,68),
        (9,67),(8,65.6),(4,65),(-8,65)],f.peat,.63))
    hoop('Lens · silver retainer',10.8,11.75,70.9,68.75,f.tin,.18)
    hoop('Lens · inner lacquer',5,8.5,66.4,64.5,f.iron)
    hoop('Lens · chamfer',4.5,5.8,64.5,62.8,f.bronze)
    hoop('Lens · weather seal',-8,4.9,63.3,60.5,f.oxide)
    hoop('Lens · copper seat',-8,2.7,60.7,58.9,f.ruby,.26)
    # Cut interrupted retaining blocks, bright fasteners and fine focus marks.
    for i in range(6):
        a=tau*i/6+.17
        sector('Bayonet · sector',p,n,67*unit,72*unit,a-.066,a+.066,10.9*unit,12.35*unit,f.tin)
        c=p+K*unit*(n*12.26+69.7*(u*cos(a)+v*sin(a)))
        disc('Bayonet · driver',c,n,-.3,.29,1.43*unit,m.black,.14,12)
        disc('Bayonet · socket',c,n,.28,.39,.67*unit,m.dark,0,6)
    ticks=[]
    for i in range(88):
        a=i*tau/88+.02
        direction=u*cos(a)+v*sin(a)
        if i%11:
            ticks.append([p+K*unit*(n*h+direction*rr) for h,rr in [(1.3,80.9),(5.5,76.67)]])
        else:
            sector('Sleeve · index',p,n,74.9*unit,78.95*unit,a-.055,a+.055,3*unit,5.1*unit,m.gun)
    lines('Lens · radial grip',ticks,.31*unit,f.steel,0)
    # Stray-light traps and stepped, amber-coated inner elements. The
    # central cathode is behind a real opening, off-centre in the portrait.
    base('Objective · blind',-68,-61,72,m.dark)
    hoop('Objective · stop well',-62,0,62,58,f.iris)
    for i in range(5):
        t=-3-6.25*i
        a=57.2-i*5.35
        revolved('Baffle · knife edge',[(t-7,61),(t,61),(t,a+1.3),(t-1,a),(t-4,a+2),(t-7,a+2)],
                 (f.iris,f.peat,m.black,f.iris,m.black)[i],.35)
        hoop('Baffle · turned line',t-.22,t+.56,a+2.4,a+1.18,f.peat if i%2 else f.ruby,.14)
    hoop('Iris · collar',-53,-30,35,24,f.iris)
    hoop('Iris · front silvering',-34,-30,24,22.9,f.bronze)
    hoop('Iris · focus lock',-36,-30,21.9,18.1,m.black)
    hoop('Iris · index',-31,-30,18,17.3,f.tin,.25)
    hoop('Iris · backcut',-51,-34,26,16,f.oxide)
    hoop('Iris · hot wall',-43,-35,17,13,f.ruby)
    hoop('Iris · ferrule',-39,-34.7,12,8.2,f.ruby)
    hoop('Iris · corona',-38,-34.2,8.32,6.81,f.orange)
    base('Iris · warm return' if primary else 'Return · center',-38.,-34.9,6.86,f.hot if primary else f.distant)
    # A nearly closed central aperture still lets the real emitter read as a
    # small point at portrait scale. It opens further in the interactive rig.
    base('Iris · centre stop',-34.45,-34.,.67,m.dark)
    carry(meniscus(p+n*(2*K*unit),n,59.25*unit,
                   'Optical meniscus' if primary else 'Aux · dome',f.glass))


def pickup(name, x,y,d,axis,r,kind='sensor'):
    p,n=place(x,y,d),V(axis).normalized()
    shaded=kind=='violet'
    carry(disc(name+' · mounting',p,n,-2.28*r,-.32*r,1.19*r,m.black,2))
    carry(turn(name+' · housing',p,n,[(-.58*r,1.11*r),(-.34*r,1.14*r),(-.18*r,r),
        (0,r),(.06*r,.81*r),(.06*r,.63*r),(-.58*r,.63*r)],f.iron,.67,64))
    ring(name+' · ferrule',p,n,.04*r,.098*r,.914*r,.78*r,f.iron if shaded else f.peat,.58)
    ring(name+' · edge',p,n,.075*r,.105*r,.88*r,.855*r,f.peat if shaded else f.steel,.31)
    ring(name+' · bushing',p,n,-.19*r,.04*r,.785*r,.681*r,m.black if shaded else f.bronze,.42)
    ring(name+' · absorber',p,n,-.3*r,0,.695*r,.511*r,m.black,.31)
    ring(name+' · coating',p,n,-.21*r,-.03*r,.522*r,.45*r,f.iron,.23)
    disc(name+' · film',p,n,-.38*r,-.27*r,.69*r,f.violet if shaded else f.olive)
    if shaded:
        ring(name+' · outer race',p,n,-.16*r,-.035*r,1.048*r,.977*r,f.peat,.56)
        ring(name+' · turned lip',p,n,.036*r,.049*r,.961*r,.933*r,f.steel,.31)
        ring(name+' · iris',p,n,-.16*r,-.11*r,.453*r,.398*r,f.iris,.38)
    if kind=='plug':
        disc(name+' · contact',p,n,-.32*r,.12*r,.41*r,f.bronze)
        disc(name+' · driver',p,n,.121*r,.15*r,.21*r,m.black,0,6)
    else:
        ring(name+' · relay',p,n,-.26*r,-.19*r,.37*r,.31*r,f.iron if shaded else f.peat,.34)
        disc(name+' · return',p,n,-.26*r,-.20*r,(.043 if shaded else .105)*r,f.bronze)
        carry(meniscus(p,n,.56*r,name+' · window',f.nitride if shaded else m.glass))


def assemble():
    objective(MAIN,True)
    objective(FAR,False)
    group('03   |   Relay mounts')
    pickup('Stereo · far',576,640,246,(-.625,-.78,-.062),28)
    pickup('Stereo · near',978,574,428,(-.405,-.913,-.056),30)
    pickup('Coupler',1009,660,413,(-.256,-.957,.032),19,'plug')
    pickup('Under cheek',1017,876,365,(-.28,-.96,-.08),40,'violet')
    pickup('Cheek · far',679,927,265,(-.569,-.818,-.041),28,'violet')
    # Ceramic-to-ceramic feed. The short bellows ends inside both shoes.
    a,b=place(598,597,269),place(691,625,344)
    n=(b-a).normalized()
    length=(b-a).length/K
    carry(disc('Transfer · conduit',a,n,-8,length,9.4,f.bronze))
    for t,w,r in ((0,6,12),(8,21,13.8),(30,6,12),(38,6,11.6),
                  (48,5,11),(55,4,11),(62,4,11),(length-11,9,15)):
        ring('Transfer · coupling',a,n,t,t+w,r,9.14,f.steel if t<60 else f.bronze)
    # Visible braid between the zygomatic plate and the jaw.
    pipe('Sensor · lead',[(1042,855,346),(1081,824,331),(1096,800,319),(1104,752,305)],
         10.83,m.black,3.74,f.steel)
    pipe('Conduit · corrugated',[(1233,665,205),(1237,700,229),(1225,742,258),
         (1202,794,278),(1192,835,271)],13,m.rubber,6.4,f.iron)
