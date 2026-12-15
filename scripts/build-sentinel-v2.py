"""Sentinel V2: volume-first grey head and neck study. No cloth or final textures.
Preserves V1. Run in a separate Blender process.
"""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/sentinel-study/v2';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.unit_settings.system='METRIC'
COL={}
for name in ['01 Inner chassis','02 Curved cranial panels','03 Recessed optics','04 Jaw articulation','05 Neck assembly','06 Studio']:
 c=bpy.data.collections.new(name);s.collection.children.link(c);COL[name]=c
current='01 Inner chassis'
def link(o):
 for c in list(o.users_collection):c.objects.unlink(o)
 COL[current].objects.link(o);return o

def material(name,value,roughness=.45,metallic=.15):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');p.inputs['Base Color'].default_value=(value,value,value,1);p.inputs['Roughness'].default_value=roughness;p.inputs['Metallic'].default_value=metallic;return m
shell=material('Clay / outer armour',.36,.42,.12)
sideclay=material('Clay / secondary panels',.25,.48,.15)
frame=material('Clay / recessed mechanisms',.065,.48,.3)
edge=material('Clay / machined rim',.19,.28,.65)
lens=material('Clay / optical surface',.014,.16,.3)
backmat=material('Studio neutral',.12,.85,0)

def finish(o,m,bevel=0):
 o.data.materials.append(m)
 if o.type=='MESH':
  for p in o.data.polygons:p.use_smooth=True
 if bevel:
  mod=o.modifiers.new('Edge fillet','BEVEL');mod.width=bevel;mod.segments=3
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o

def ellipsoid(name,loc,scale,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,location=loc);o=link(bpy.context.object);o.name=name;o.scale=scale;return finish(o,m)

def cylinder(name,loc,r,depth,m,axis=(0,0,1),vertices=64):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc);o=link(bpy.context.object);o.name=name;o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler();return finish(o,m,.001)

def torus(name,loc,r,tube,m,axis=(0,0,1)):
 bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=12,major_radius=r,minor_radius=tube,location=loc);o=link(bpy.context.object);o.name=name;o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler();return finish(o,m)

def path(name,points,r,m):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3
 sp=c.splines.new('POLY');sp.points.add(len(points)-1)
 for a,b in zip(sp.points,points):a.co=(*b,1)
 o=bpy.data.objects.new(name,c);COL[current].objects.link(o);c.materials.append(m);return o

def rod(name,a,b,r,m):
 a=Vector(a);b=Vector(b);return cylinder(name,(a+b)/2,r,(b-a).length,m,b-a)

# Cross-sections define a skull, temples, tapering cheek and swept-back jaw.
# Values: Z, half-width X, depth Y, longitudinal centre Y (metres).
PROFILE=[(1.135,.038,.048,-.022),(1.19,.078,.085,-.034),(1.29,.133,.117,-.018),(1.40,.185,.148,.005),(1.52,.218,.177,.018),(1.65,.229,.195,.035),(1.75,.207,.182,.050),(1.83,.155,.144,.061),(1.875,.074,.071,.064),(1.888,.008,.009,.064)]
def section(z):
 k=next((i for i in range(len(PROFILE)-1) if z<=PROFILE[i+1][0]),len(PROFILE)-2)
 k=max(0,k);a=PROFILE[k];b=PROFILE[k+1];span=b[0]-a[0];t=max(0,min(1,(z-a[0])/span));result=[]
 for d in [1,2,3]:
  lo=PROFILE[max(0,k-1)];hi=PROFILE[min(len(PROFILE)-1,k+2)]
  m0=(b[d]-lo[d])/(b[0]-lo[0]);m1=(hi[d]-a[d])/(hi[0]-a[0])
  value=(2*t**3-3*t*t+1)*a[d]+(t**3-2*t*t+t)*span*m0+(-2*t**3+3*t*t)*b[d]+(t**3-t*t)*span*m1
  result.append(value)
 return result

def surface(theta,z,offset=0):
 w,d,cy=section(z)
 # Mild flattening at temples, not on the face; continuous rounded forehead.
 return Vector(((w+offset)*math.sin(theta),cy-(d+offset)*math.cos(theta),z))

def frame_at(x,z):
 w,d,cy=section(z);theta=math.asin(x/w);p=surface(theta,z)
 du=surface(theta+.0001,z)-surface(theta-.0001,z);dv=surface(theta,z+.0001)-surface(theta,z-.0001)
 return p,du.cross(dv).normalized()

def patch(name,t0,t1,z0,z1,m,nu=40,nv=32):
 vertices=[]
 for j in range(nv):
  t=j/(nv-1)
  for i in range(nu):
   theta=t0+(t1-t0)*i/(nu-1);bottom=z0(theta) if callable(z0) else z0;top=z1(theta) if callable(z1) else z1
   vertices.append(surface(theta,bottom+(top-bottom)*t))
 faces=[]
 for j in range(nv-1):
  for i in range(nu-1):a=j*nu+i;faces.append((a,a+1,a+nu+1,a+nu))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);COL[current].objects.link(o)
 finish(o,m);solid=o.modifiers.new('Armour wall thickness','SOLIDIFY');solid.thickness=.009;solid.offset=-1
 bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=solid.name)
 return o

def fillet(o):
 mod=o.modifiers.new('Panel edge fillet','BEVEL');mod.width=.0013;mod.segments=3;mod.limit_method='ANGLE';mod.angle_limit=.5

def hole(o,point,normal,r):
 cutter=cylinder('Temporary aperture cutter',point,r,.17,frame,normal)
 mod=o.modifiers.new('Recessed optical port','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter
 bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)

def cut_seam(o,chart):
 # Closed ribbon cutter follows the curved face; cut extends through armour thickness.
 samples=[]
 for a,b in zip(chart,chart[1:]):
  for j in range(10):
   t=j/10;samples.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
 samples.append(chart[-1]);vertices=[]
 for i,(theta,z) in enumerate(samples):
  p=surface(theta,z);dt=surface(theta+.001,z)-surface(theta-.001,z);dz=surface(theta,z+.001)-surface(theta,z-.001);normal=dt.cross(dz).normalized()
  before=surface(*samples[max(0,i-1)]);after=surface(*samples[min(len(samples)-1,i+1)]);tangent=(after-before).normalized();side=tangent.cross(normal).normalized()*.0012
  vertices.extend([p-side+normal*.012,p+side+normal*.012,p+side-normal*.023,p-side-normal*.023])
 faces=[(3,2,1,0)]
 for i in range(len(samples)-1):
  for j in range(4):faces.append((i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j))
 a=(len(samples)-1)*4;faces.append((a,a+1,a+2,a+3))
 me=bpy.data.meshes.new('Panel seam cutter');me.from_pydata(vertices,[],faces);cut=bpy.data.objects.new('Temporary seam',me);COL[current].objects.link(cut)
 mod=o.modifiers.new('Functional panel split','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cut
 bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cut,do_unlink=True)

def annulus(name,point,normal,r,inner,depth,m):
 p=Vector(point);q=Vector(normal).to_track_quat('Z','Y');v=[]
 for rr,z in [(r,0),(inner,0),(inner,-depth),(r,-depth)]:
  for i in range(64):
   a=i/64*math.tau;v.append(p+q@Vector((rr*math.cos(a),rr*math.sin(a),z)))
 f=[]
 for j in range(4):
  for i in range(64):f.append((j*64+i,j*64+(i+1)%64,((j+1)%4)*64+(i+1)%64,((j+1)%4)*64+i))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);o=bpy.data.objects.new(name,mesh);COL[current].objects.link(o);finish(o,m,.0006);return o

# Recessed internal volume deliberately clears the optical cavities.
ellipsoid('Cranial internal core',(0,.065,1.515),(.178,.123,.29),frame)
ellipsoid('Mandible internal core',(0,.015,1.285),(.117,.095,.124),frame)
current='02 Curved cranial panels'
front=patch('Facial armour / continuous double curvature',-.97,.97,lambda t:1.333+.012*abs(math.sin(t)),1.69,shell,64,52)
OPTICS=[('Primary',.077,1.603,.059),('Secondary',-.101,1.577,.041),('Lower',.027,1.407,.038)]
for name,x,z,r in OPTICS:
 p,n=frame_at(x,z);hole(front,p,n,r+.0025)
cut_seam(front,[(-.25,1.695),(-.20,1.65),(-.10,1.53),(.23,1.49),(.58,1.48),(.985,1.52)])
cut_seam(front,[(-.985,1.49),(-.50,1.49),(-.10,1.53)])
fillet(front)
# Crown is segmented along meridians; all panels wrap a shared cranial surface.
for name,t0,t1 in [('Frontal crown',-.98,.98),('Right parietal',1.005,3.12),('Left parietal',-3.12,-1.005)]:
 o=patch(name,t0,t1,1.694,1.886,shell if name=='Frontal crown' else sideclay);fillet(o)
ellipsoid('Crown closing cap',(0,.064,1.886),(.012,.012,.003),sideclay)
for side in [-1,1]:
 t0,t1=(1.00,2.15) if side==1 else (-2.15,-1.00)
 o=patch('Temporal recessed plate '+str(side),t0,t1,1.397,1.689,sideclay);fillet(o)
 t0,t1=(2.18,3.12) if side==1 else (-3.12,-2.18)
 o=patch('Occipital shell '+str(side),t0,t1,1.303,1.689,shell);fillet(o)
 t0,t1=(.035,1.38) if side==1 else (-1.38,-.035)
 o=patch('Swept jaw armour '+str(side),t0,t1,1.163,lambda t:1.327+.012*abs(math.sin(t)),shell,36,30);fillet(o)
 # Actual undercut mechanical cheek between face armour and temporal volume.
 points=[surface(side*(.99+.35*t),1.37-.11*t,-.009) for t in [i/24 for i in range(25)]]
 path('Cheek structural rail '+str(side),points,.008,edge)
# Side cooling slots are integrated into the skull volume, not a decoration on the front.
for side in [-1,1]:
 for j in range(8):
  theta=side*(1.44+j*.048)
  points=[surface(theta,z,.001) for z in [1.465,1.54]]
  path('Temple cooling channel '+str(side)+' '+str(j),points,.0018,frame)
# Small panel retainers oriented to the same surface normals.
for x,z in [(-.147,1.66),(.151,1.665),(-.126,1.375),(.121,1.377),(-.055,1.23),(.055,1.23)]:
 p,n=frame_at(x,z);cylinder('Panel retention seat',p+n*.001,.0035,.002,edge,n,vertices=32);cylinder('Retention hex recess',p+n*.0023,.0018,.0006,frame,n,vertices=6)

current='03 Recessed optics'
for name,x,z,r in OPTICS:
 p,n=frame_at(x,z);q=n.to_track_quat('Z','Y')
 annulus(name+' recessed sleeve',p+n*.001,n,r+.001,r*.78,.040,frame)
 torus(name+' outer locating lip',p+n*.002,r+.0003,.0017,edge,n)
 torus(name+' elastomer sealing ring',p+n*.001,r*.84,.0018,frame,n)
 for j in range(4):torus(name+' stepped internal baffle '+str(j),p-n*(.006+j*.006),r*(.77-j*.075),.0012,edge if j==0 else frame,n)
 cylinder(name+' deep optical well',p-n*.033,r*.49,.002,lens,n)
 # Iris blades sit behind the front surface; their tips leave a real central opening.
 for j in range(7):
  a=j/7*math.tau
  coords=[]
  for rad,angle in [(r*.67,a),(r*.67,a+math.tau/7),(r*.25,a+math.tau/7),(r*.25,a)]:coords.append(p-n*.023+q@Vector((rad*math.cos(angle),rad*math.sin(angle),0)))
  me=bpy.data.meshes.new(name+' iris');me.from_pydata(coords,[],[(0,1,2,3)]);o=bpy.data.objects.new(name+' iris blade '+str(j),me);COL[current].objects.link(o);me.materials.append(frame)
 # Convex glass is almost flush; no protruding telescope-like cylinders.
 o=ellipsoid(name+' optical cover',p-n*.002,(r*.73,r*.73,.0025),lens);o.rotation_euler=q.to_euler();o.hide_render=True;o.hide_set(True)
 # Three mounting lugs register to the perimeter, not arbitrary surface greebles.
 for j in range(3):
  a=j/3*math.tau;pt=p+n*.001+q@Vector((r*.92*math.cos(a),r*.92*math.sin(a),0))
  cylinder(name+' mount lug '+str(j),pt,.0017,.0015,edge,n,vertices=6)
# Additional depth module occupies the free region on the lower left cheek.
p,n=frame_at(-.104,1.468)
annulus('Auxiliary depth module',p,n,.018,.012,.022,frame);cylinder('Depth module window',p+n*.001,.011,.002,lens,n)

current='04 Jaw articulation'
for side in [-1,1]:
 p=surface(side*1.48,1.345,-.005);axis=Vector((side,0,.1)).normalized()
 cylinder('Jaw hinge carrier '+str(side),p,.042,.028,frame,axis)
 torus('Jaw articulation bearing '+str(side),p+axis*.016,.029,.004,edge,axis)
 cylinder('Jaw hinge centre '+str(side),p+axis*.018,.019,.005,sideclay,axis)
 a=surface(side*1.44,1.37,-.015);b=surface(side*1.15,1.23,-.01)
 rod('Jaw support link '+str(side),a,b,.009,edge)

current='05 Neck assembly'
# Compact neck: bearing + universal joints + raked actuators, not long exposed springs.
cylinder('Atlas upper collar',(0,.04,1.175),.075,.035,frame)
torus('Atlas bearing',(0,.04,1.162),.073,.004,edge)
cylinder('Lower neck collar',(0,.055,.976),.104,.036,sideclay)
torus('Lower collar gasket',(0,.055,.996),.092,.004,frame)
for j in range(5):
 z=1.015+j*.031
 o=cylinder('Cervical vertebra '+str(j),(0,.078,z),.057,.022,frame,vertices=8);o.rotation_euler.z=(j%2)*.16
for side in [-1,1]:
 low=Vector((side*.074,.015,.996));high=Vector((side*.044,.012,1.153));delta=high-low
 rod('Neck actuator jacket '+str(side),low,low+delta*.62,.016,frame)
 rod('Neck actuator shaft '+str(side),low+delta*.5,high,.009,edge)
 for name,pt in [('lower',low),('upper',high)]:
  ellipsoid('Actuator '+name+' pivot '+str(side),pt,(.019,.017,.017),sideclay)
  cylinder('Pivot axle '+name+' '+str(side),pt,.009,.038,edge,(1,0,0))
 # Protected service conduits follow the back of the neck, leaving face readable.
 points=[(side*(.065+.015*math.sin(math.pi*t)),.105+.025*math.sin(math.pi*t),1.17-.18*t) for t in [i/30 for i in range(31)]]
 path('Neck service conduit '+str(side),points,.01,frame)
ellipsoid('Shoulder volume / cropped study',(0,.07,.877),(.315,.16,.10),sideclay)
for side in [-1,1]:
 ellipsoid('Shoulder joint cover '+str(side),(side*.245,.075,.865),(.104,.134,.085),shell)
# No decorative textures, markings or hood in this stage.
current='06 Studio'
s.world=bpy.data.worlds.new('Neutral clay studio');s.world.use_nodes=True
background=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND');background.inputs['Color'].default_value=(.22,.22,.22,1);background.inputs['Strength'].default_value=.35
focus=Vector((0,.02,1.38))
for name,loc,power,size in [('Broad key',(-1,-1.4,2.5),130,1.3),('Low frontal fill',(.8,-1.5,1.2),35,1.1),('Rim',(.8,.8,2.3),120,1.1)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=link(bpy.context.object);o.name=name;o.data.energy=power;o.data.shape='RECTANGLE';o.data.size=size;o.data.size_y=size*.65;o.rotation_euler=(focus-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.1,-2.2,1.64));camera=link(bpy.context.object);camera.name='Grey study camera';camera.rotation_euler=(focus-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';camera.data.ortho_scale=1.22;s.camera=camera
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=40;s.cycles.use_denoising=True;s.render.threads_mode='FIXED';s.render.threads=8
s.render.resolution_x=900;s.render.resolution_y=1100;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX'
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.object.select_all(action='DESELECT');front.select_set(True);bpy.context.view_layer.objects.active=front
s.render.filepath=str(OUT/'sentinel-v2-three-quarter.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'sentinel-v2-grey.blend'))
print('V2_SAVED',len(bpy.data.objects),'objects',flush=True)
for name,position in [('three-quarter',(1.1,-2.2,1.64)),('front',(0,-2.5,1.43)),('profile',(2.5,-.12,1.43))]:
 camera.location=position;camera.rotation_euler=(focus-camera.location).to_track_quat('-Z','Y').to_euler();s.render.filepath=str(OUT/f'sentinel-v2-{name}.png');bpy.ops.render.render(write_still=True);print('V2_RENDERED',name,flush=True)
print('V2_COMPLETE',flush=True)
