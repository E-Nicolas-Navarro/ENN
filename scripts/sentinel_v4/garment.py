"""Art-directed static ripstop pattern. No simulated parts or baked frames."""
from math import sin, cos, exp, pi, tau, sqrt
from random import Random

from mathutils import Vector as V

from . import finish as m
from .parts import group, grid, strands, ring, disc, Z
from .head import posed

NAME = '08   |   Hood + mantle · removable'


def cloth(name,rgb):
    mat = m.surface(name,rgb,.85)
    add,link,bs = m.network(mat)
    bs.inputs['Sheen Weight'].default_value = .095
    bs.inputs['Sheen Roughness'].default_value = .57
    bs.inputs['Specular IOR Level'].default_value = .17
    coord = add('TexCoord',-1390,120)
    grain = add('TexNoise',-1130,120,Vector=coord.outputs['Object'],Scale=1240,Detail=3)
    speck = add('TexNoise',-1130,480,Vector=coord.outputs['Object'],Scale=51,Detail=7)
    dirt = add('MixRGB',-855,330,Color1=grain.outputs[0],Color2=speck.outputs[0],Fac=.62)
    col = m.ramp(add,dirt.outputs[0],-555,380,
                 [(.29,tuple(.72*c for c in rgb)),(.48,rgb),(.68,tuple(1.26*c for c in rgb))])
    link(col,bs.inputs['Base Color'])
    waves = []
    for i,d in enumerate(['X','Y']):
        w = add('TexWave',-1080,-230-i*360,Vector=coord.outputs['UV'],
                Scale=192,Distortion=1.25,**{'Detail Scale':3.2})
        w.bands_direction=d
        waves.append(w.outputs['Fac'])
    weave = add('MixRGB',-760,-355,Color1=waves[0],Color2=waves[1],Fac=.5)
    weave.blend_type='MULTIPLY'
    height = add('MixRGB',-528,-286,Color1=weave.outputs[0],Color2=grain.outputs[0],Fac=.5)
    nap = add('Bump',-297,-207,Strength=.46,Distance=.001,Height=height.outputs[0])
    link(nap.outputs['Normal'],bs.inputs['Normal'])
    return mat


def spline(points,t):
    """Catmull-Rom with one-sided end conditions."""
    x = t*(len(points)-1)
    i = min(len(points)-2,int(x))
    w = x-i
    b,c = points[i:i+2]
    a = points[i-1] if i else 2*b-c
    d = points[i+2] if i+2<len(points) else 2*c-b
    return b+.5*w*(c-a+w*(2*a-5*b+4*c-d+w*(3*(b-c)+d-a)))


# Cut from the lip to the nape. Each station travels from centre seam to hem.
STATIONS = [
 [(0,-285,239),(86,-273,226),(178,-242,173),(233,-192,91),(251,-153,4),
  (264,-166,-79),(285,-190,-159),(277,-207,-245),(281,-214,-324),(301,-189,-389),(354,-175,-455)],
 [(0,-208,262),(100,-202,239),(183,-179,193),(249,-131,122),(274,-95,23),
  (283,-102,-86),(309,-113,-157),(331,-141,-244),(352,-147,-320),(365,-141,-373),(388,-137,-443)],
 [(0,-85,270),(105,-84,253),(190,-73,197),(245,-50,128),(276,-17,39),
  (288,-10,-68),(313,-19,-165),(338,-35,-236),(381,-52,-312),(409,-64,-364),(423,-62,-432)],
 [(0,48,268),(100,49,254),(185,57,206),(253,65,122),(281,84,35),
  (289,79,-58),(302,71,-143),(323,62,-219),(374,49,-292),(413,40,-349),(440,24,-431)],
 [(0,159,253),(97,159,230),(176,163,189),(228,168,108),(250,167,35),
  (270,161,-41),(295,147,-127),(322,133,-198),(374,123,-265),(414,108,-344),(456,92,-437)],
 [(0,255,187),(83,248,158),(147,242,127),(201,232,70),(228,226,3),
  (241,222,-76),(264,213,-147),(301,193,-202),(360,183,-268),(402,167,-347),(452,148,-450)],
 [(0,311,25),(70,307,9),(131,293,-19),(178,280,-68),(213,267,-114),
  (242,250,-165),(273,238,-212),(308,225,-258),(356,211,-313),(399,202,-376),(441,187,-459)],
 [(0,322,-167),(61,318,-170),(115,304,-183),(165,298,-213),(209,280,-237),
  (243,271,-268),(279,260,-290),(310,246,-324),(350,235,-357),(399,222,-401),(435,212,-461)],
 [(0,320,-419),(57,317,-422),(113,309,-423),(160,303,-425),(208,290,-429),
  (258,280,-432),(294,273,-436),(334,257,-443),(364,251,-448),(397,241,-459),(420,233,-486)]
]
STATIONS = [list(map(V,row)) for row in STATIONS]


def g(x):
    return exp(-x*x)


def hood(u,v):
    a = 2*u-1
    sign = 1 if a>=0 else -1
    t = abs(a)
    x,y,z = spline([spline(row,t) for row in STATIONS],v)
    x *= sign
    # The grain pulls from the crown toward the shoulders. Curved, tapered
    # troughs form the deep diagonal folds, interleaved with thrown ridges.
    q = v + .043*sin(6*t+sign*.7)+.021*sin(13*a+6*v)
    d = 0
    for offset,drift,width,amp in [(.115,.05,.026,15),(.306,-.16,.054,29),
                                  (.337,.18,.048,28),(.57,-.09,.055,18)]:
        k = (q-offset-drift*(t-.5)-sign*.028)/width
        d += amp*(.55*g(k-1.35)-g(k))*g((t-.66)/.41)
    d += (6.1*sin(26*a+9*v)+3.2*sin(40*a-12*v+cos(20*v)))*g(v/.26)
    d += 3.6*sin(39*q+7*t)+1.4*sin(71*q+18*t+1.5*cos(24*a))
    d += .82*sin(98*t+46*q)*sin(40*v+24*a)
    k = t+.046*sin(8*v+.8*sign)+.112*v
    d += (21*g((k-.86)/.042)-26*g((k-.808)/.029)+17*g((k-.74)/.044)
          -15*g((k-.909)/.025))*g((v-.22)/.32)
    bend = min(1,t*2.72)*pi/2
    d *= 1-.76*v**2
    x += sign*d*sin(bend)+9*sin(7*a+4*v)+6*sin(15*a+16*v)
    z += d*cos(bend)-21*a*g(v/.36)+5*sin(13*a+7*v)
    y += d*v + (15*sin(11*a+.5)+10*sin(17*a-3*v)+6*sin(41*a))*g(v/.19)
    # Release the neck from the cranial tilt over the lower scarf.
    # Ease over the speaker ribs, then gather the skirt inside the cowl.
    clear = 270-.0026*(y-5)**2-.0035*(z-50)**2
    support = min(1,max(0,(t-.145)/.144))
    x += sign*support**2*(3-2*support)*.5*(clear-abs(x)+sqrt((abs(x)-clear)**2+130))
    z += 66*t**5
    h = V((x,y,z))
    x,y,z = h.lerp(posed(h),min(1,max(0,(z+440)/280)))
    r = sqrt((x/351)**2+((y-22)/278)**2)
    tuck = min(1,max(0,(-z+40)/230))
    excess = .5*(r-.84+sqrt((r-.84)**2+.008))
    factor = 1-.77*tuck*tuck*(3-2*tuck)*excess/max(.1,r)
    return V((x*factor,22+(y-22)*factor,z))


def mantle(u,v):
    a = (u-.5)*tau
    c,s = cos(a),sin(a)
    top = -235-113*c+30*sin(2*a+.24)-32*cos(a*3+.8)
    bottom = -349-(450 if c>0 else 266)*c**4+11*s
    z = bottom+(top-bottom)*v
    f = v+.134*sin(2*a+.7*v)*sin(pi*v)+.057*sin(4*a+v+.3)*sin(pi*v)
    # A deep return under the rolled edge, with compression creases below it.
    d = 32*sin(v*pi)+25*g((f-.835)/.108)-19*g((f-.715)/.064)
    d += 21*g((f-.56)/.106)-18*g((f-.46)/.062)+16*g((f-.265)/.095)
    d -= 15*g((f-.17)/.058)
    d += 9*sin(12*a+9*f)+4*sin(23*a-13*f)+3*cos(46*f+12*a)
    d += 2*sin(37*a+11*cos(f*3))+1.5*sin(67*a-9*f)*sin(38*f)
    d *= .11+.89*c*c
    # Pull the upper collar in behind the jaw so it lands on the shoulders.
    ease = 26*max(0,-s)**3*v**2
    return V(((532-139*v+d-ease)*s,19-(321+2*v+d)*c,z+5*sin(11*a+5*v)+2*cos(25*a-3*v)))


def facing(u,v):
    """Rolled facing from the binding into the inside of the scarf."""
    p = mantle(u,1)
    a = (u-.5)*tau
    q = V((350*sin(a),18-275*cos(a),p.z-89))
    p -= V((4*sin(a),-4*cos(a),0))
    return p.lerp(q,v) + V((0,0,13*sin(v*pi)+3*sin(23*a)*sin(v*pi)))


def keeper(binding,flax):
    # The pull tab is cut directly against the cowl coordinates. The fastener
    # axis follows the weave, rather than the world or portrait camera.
    def tab(u,v):
        a = .619+(u-.5)*.018+.003*(1-v)
        b = .707+v*.288
        p = mantle(a,b)
        n = (mantle(a+.0001,b)-p).cross(mantle(a,b+.0001)-p).normalized()
        return p+n*(4.8+2.2*sin(pi*v))
    grid("Pull · webbing",tab,14,36,binding,4,uv_scale=(.05,.089))
    for u in (.105,.895):
        strands("Pull · seam",[[tab(u,(i+.12)/14),tab(u,(i+.72)/14)]
                                for i in range(14)],.72,flax)
    for t in (.139,.184,.229):
        strands("Pull · bartack",[[tab(.16+.68*j/12,t) for j in range(13)]],
                1.01,m.amber)
    p = tab(.5,.74)
    n = (tab(.51,.74)-p).cross(tab(.5,.75)-p).normalized()
    disc("Press stud",p,n,-3,3.1,11.5,m.black,1.1)
    ring("Stud · rim",p,n,3.1,5,10.3,7.8,m.titan,.65)
    disc("Stud · face",p,n,3.1,4.8,7.8,m.gun,.6)


def build():
    group(NAME)
    canvas = cloth("18 · Dyed sailcloth",(.021,.036,.035))
    wrap = cloth("19 · Faded field wrap",(.038,.056,.053))
    binding = cloth("20 · Selvedge",(.019,.026,.026))
    flax = m.surface("21 · Unbleached linen",(.24,.204,.144),.85)
    # Uniform parameter grid in the pattern; seam placement shares the same knots.
    grid('Hood · ripstop outer',hood,256,148,canvas,2.2,uv_scale=(1.92,1.12))
    grid('Mantle · bias wrap',mantle,300,100,wrap,.85,True,uv_scale=(2.55,.34))
    grid('Cowl · facing',facing,300,26,binding,.86,True,uv_scale=(2.1,.23))
    keeper(binding,flax)
    def hem(fn,v,rad,mat,name,count=464):
        strands(name,[[fn(i/count,v) for i in range(count+1)]],rad,mat,3)
    hem(hood,0,6.5,binding,'Bound face edge')
    hem(hood,.036,2.3,binding,'Parallel welt')
    hem(mantle,1,6.8,binding,'Rolled cowl')
    hem(mantle,.947,2.2,binding,'Cowl / piping')
    hem(mantle,.923,.94,canvas,'Cowl / twin needle')
    for u in (.406,.608):
        strands("Dart",[[hood(u,i/187) for i in range(188)]],2.5,binding)
    # Short backstitches follow both sides of the seam. Finishing remains static.
    stitches,fibers = [],[]
    rng = Random(343)
    for i in range(263):
        u = (i+.1)/263
        p = hood(u,0)
        n = (hood(u+.0001,0)-p).cross(hood(u,.001)-p).normalized()
        stitches.append([hood(u+.0023*t,.021)+n*(1.35+.55*sin(pi*t)) for t in (0,.5,1)])
        for _ in range(2):
            d = V((rng.random()-.5,-.45,rng.random()-.5))
            mid = p+d*rng.uniform(10,21)
            fibers.append([p,mid,mid+d*3-Z*rng.uniform(1,7)])
    strands("Hem · lockstitch",stitches,.64,flax,1)
    strands("Nap",fibers,.102,flax,1)
    strands("Cowl · lockstitch",[[mantle((i+.14)/350,.97),mantle((i+.76)/350,.97)]
                                 for i in range(350)],.84,flax,1)
