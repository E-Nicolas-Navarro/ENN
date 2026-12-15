"""ENN Sentinel: original mechanical bust + pinned, low-resolution hood cage.
Runs in a separate Blender process; leaves the portfolio and live Blender untouched.
blender -b --factory-startup --python scripts/build-sentinel-study.py
"""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/sentinel-study';OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);random.seed(63)
s=bpy.context.scene;s.unit_settings.system='METRIC'
collections={}
for name in ['01 Chassis','02 Ceramic armour','03 Optical assemblies','04 Hardware','05 Garment','06 Physics cages','07 Studio']:
 c=bpy.data.collections.new(name);s.collection.children.link(c);collections[name]=c
CURRENT='01 Chassis'
def move(o):
 for c in list(o.users_collection):c.objects.unlink(o)
 collections[CURRENT].objects.link(o);return o

def mat(name,color,rough=.4,metal=0,grain=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links
 p=next(n for n in n if n.type=='BSDF_PRINCIPLED');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if grain:
  tc=n.new('ShaderNodeTexCoord');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=grain;noise.inputs['Detail'].default_value=2;l.new(tc.outputs['Object'],noise.inputs['Vector'])
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.25;bump.inputs['Distance'].default_value=.0002;l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
  ramp=n.new('ShaderNodeMapRange');ramp.inputs['To Min'].default_value=rough*.8;ramp.inputs['To Max'].default_value=min(1,rough*1.25);l.new(noise.outputs['Fac'],ramp.inputs['Value']);l.new(ramp.outputs['Result'],p.inputs['Roughness'])
 return m
ceramic=mat('Warm grey | ceramic coating',(.32,.35,.33),.39,.18,600)
metal=mat('Exposed titanium',(.19,.22,.23),.3,.85,1200)
black=mat('Black anodised chassis',(.014,.022,.026),.32,.7,650)
rubber=mat('Rubber | corrugated conduits',(.012,.016,.017),.53,0,1000)
ink=mat('Graphite marking',(.015,.021,.021),.65)
lime=mat('ENN acid-lime identification',(.48,.78,.025),.36,.15)
thread=mat('Charcoal stitching',(.095,.115,.11),.86)
fabric=mat('Woven technical cotton | charcoal',(.038,.055,.052),.87)
n=fabric.node_tree.nodes;l=fabric.node_tree.links;p=next(n for n in n if n.type=='BSDF_PRINCIPLED');p.inputs['Sheen Weight'].default_value=.18
uv=n.new('ShaderNodeTexCoord');waves=[]
for direction in ['X','Y']:
 w=n.new('ShaderNodeTexWave');w.wave_type='BANDS';w.bands_direction=direction;w.inputs['Scale'].default_value=360;w.inputs['Distortion'].default_value=2;w.inputs['Detail Scale'].default_value=3;l.new(uv.outputs['UV'],w.inputs['Vector']);waves.append(w)
mult=n.new('ShaderNodeMath');mult.operation='MULTIPLY';l.new(waves[0].outputs['Color'],mult.inputs[0]);l.new(waves[1].outputs['Color'],mult.inputs[1]);bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.55;bump.inputs['Distance'].default_value=.00035;l.new(mult.outputs[0],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
color=n.new('ShaderNodeValToRGB');color.color_ramp.elements[0].color=(.012,.022,.02,1);color.color_ramp.elements[1].color=(.068,.085,.078,1);l.new(mult.outputs[0],color.inputs[0]);l.new(color.outputs[0],p.inputs['Base Color'])
glass=mat('Coated optical glass',(.025,.04,.045),.055,.04);p=next(n for n in glass.node_tree.nodes if n.type=='BSDF_PRINCIPLED');p.inputs['Transmission Weight'].default_value=.94;p.inputs['IOR'].default_value=1.48
sensor=mat('Optical sensor | deep blue',(.001,.003,.004),.24,.35)

def smooth(o):
 if o.type=='MESH':
  for p in o.data.polygons:p.use_smooth=True
 return o

def bevel(o,width=.002,segments=3):
 b=o.modifiers.new('Manufactured edge radius','BEVEL');b.width=width;b.segments=segments
 o.modifiers.new('Weighted hard-surface normals','WEIGHTED_NORMAL');return o

def cube(name,loc,dim,m,b=.003):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=move(bpy.context.object);o.name=name;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if b:bevel(o,b)
 return o

def ellipsoid(name,loc,scale,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=loc);o=move(bpy.context.object);o.name=name;o.scale=scale;o.data.materials.append(m);return smooth(o)

def cylinder(name,loc,radius,depth,m,axis=(0,-1,0),vertices=48):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=loc);o=move(bpy.context.object);o.name=name;o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler();o.data.materials.append(m);bevel(o,min(.0015,radius*.1),2);return smooth(o)

def barrel(name,x,z,r):
 vertices=[]
 for y,rr in [(-.172,r),(-.242,r),(-.242,r*.76),(-.172,r*.76)]:
  for j in range(64):
   a=j/64*math.tau;vertices.append((x+rr*math.cos(a),y,z+rr*math.sin(a)))
 faces=[]
 for k in range(4):
  for j in range(64):faces.append((k*64+j,k*64+(j+1)%64,((k+1)%4)*64+(j+1)%64,((k+1)%4)*64+j))
 me=bpy.data.meshes.new(name);me.from_pydata(vertices,[],faces);me.materials.append(black)
 o=bpy.data.objects.new(name,me);collections[CURRENT].objects.link(o);bevel(o,.001,2);smooth(o);return o

def torus(name,loc,radius,tube,m,axis=(0,-1,0)):
 bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=10,location=loc,major_radius=radius,minor_radius=tube);o=move(bpy.context.object);o.name=name;o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler();o.data.materials.append(m);return smooth(o)

def curve(name,points,radius,m):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=2;c.bevel_depth=radius;c.bevel_resolution=2
 sp=c.splines.new('POLY');sp.points.add(len(points)-1)
 for a,b in zip(sp.points,points):a.co=(*b,1)
 o=bpy.data.objects.new(name,c);collections[CURRENT].objects.link(o);c.materials.append(m);return o

def panel(name,outline,y,thickness,m,holes=()):
 v=[(x,y,z) for x,z in outline]+[(x,y+thickness,z) for x,z in outline];N=len(outline)
 f=[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update();o=bpy.data.objects.new(name,mesh);collections[CURRENT].objects.link(o);mesh.materials.append(m)
 for x,z,r in holes:
  cutter=cylinder('Boolean tool',(x,y,z),r,thickness*.0+.2,black)
  mod=o.modifiers.new('Optical housing seat','BOOLEAN');mod.operation='DIFFERENCE';mod.object=cutter
  bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)
 bevel(o,.003,4);return o

font=bpy.data.fonts.load('/usr/share/fonts/liberation/LiberationSans-Regular.ttf')
def label(name,text,loc,size,m):
 c=bpy.data.curves.new(name,'FONT');c.body=text;c.font=font;c.size=size;c.extrude=.000035;c.space_character=1.12
 o=bpy.data.objects.new(name,c);collections[CURRENT].objects.link(o);o.location=loc;o.rotation_euler=(math.pi/2,0,0);c.materials.append(m);return o

def screw(name,x,y,z,r=.004):
 cylinder(name+' titanium seat',(x,y,z),r*1.4,.002,black)
 cylinder(name+' hex socket',(x,y-.0015,z),r,.003,metal,vertices=6)
 cylinder(name+' recess',(x,y-.0031,z),r*.43,.0008,ink,vertices=6)

# Anatomically grounded supporting structure.
head=ellipsoid('Cranial chassis',(0,.02,1.51),(.224,.185,.327),black)
cube('Upper thorax',(0,.025,.77),(.62,.25,.25),black,.065)
for side in [-1,1]:
 ellipsoid('Shoulder actuator '+str(side),(side*.29,.01,.84),(.125,.135,.13),metal)
 cylinder('Shoulder hinge '+str(side),(side*.335,-.055,.85),.066,.04,black)
 torus('Shoulder gasket '+str(side),(side*.335,-.08,.85),.053,.005,rubber)
 cylinder('Neck hydraulic piston '+str(side),(side*.07,.02,1.09),.025,.33,metal,(0,0,1))
 for j in range(7):torus('Neck bellows '+str(side)+' '+str(j),(side*.07,.02,.98+j*.025),.028,.004,rubber,(0,0,1))
cylinder('Neck swivel',(0,.02,1.205),.105,.055,black,(0,0,1));torus('Swivel bearing',(0,.02,1.23),.094,.005,metal,(0,0,1))
CURRENT='02 Ceramic armour'
optics=[(.075,1.60,.067),(-.105,1.585,.043),(.015,1.405,.047)]
outline=[(-.19,1.66),(-.135,1.79),(-.045,1.825),(.10,1.79),(.192,1.67),(.183,1.48),(.117,1.34),(-.082,1.34),(-.18,1.45)]
front=panel('Main optical armour',outline,-.205,.027,ceramic,[(x,z,r+.007) for x,z,r in optics])
panel('Chin removable service plate',[(-.084,1.332),(.112,1.332),(.085,1.205),(.028,1.163),(-.059,1.20),(-.111,1.27)],-.193,.025,ceramic)
panel('Left temple access plate',[(-.197,1.66),(-.235,1.62),(-.237,1.45),(-.188,1.383),(-.182,1.445)],-.123,.035,metal)
panel('Right cheek floating armour',[(.188,1.474),(.228,1.464),(.193,1.285),(.117,1.227),(.126,1.337)],-.13,.03,ceramic)
for name,points in [
 ('Forehead division',[(-.025,-.2058,1.803),(-.025,-.2058,1.69),(-.037,-.2058,1.52)]),
 ('Cheek division',[(-.178,-.2058,1.451),(-.037,-.2058,1.52),(.06,-.2058,1.50),(.173,-.2058,1.48)])]:
 curve(name,points,.0015,ink)
# A small contrasting forehead inset with visible panel fasteners.
panel('Forehead identity inset',[(-.105,1.776),(.067,1.763),(.092,1.721),(-.128,1.721)],-.209,.01,black)
CURRENT='03 Optical assemblies'
for index,(x,z,r) in enumerate(optics):
 barrel(f'Optic {index} hollow barrel',x,z,r)
 torus(f'Optic {index} mounting flange',(x,-.241,z),r*.96,.004,metal)
 torus(f'Optic {index} sealing gasket',(x,-.247,z),r*.82,.003,rubber)
 cylinder(f'Optic {index} internal sensor',(x,-.180,z),r*.72,.004,sensor)
 for j in range(3):torus(f'Optic {index} internal rings {j}',(x,-.235+j*.01,z),r*(.72-j*.1),.0009,metal)
 ellipsoid(f'Optic {index} convex lens',(x,-.249,z),(r*.69,.0035,r*.69),glass)
 torus(f'Optic {index} retaining rim',(x,-.255,z),r*.72,.0016,black)
 for j in range(32):
  a=j/32*math.tau
  cylinder(f'Optic {index} grip flute {j}',(x+math.cos(a)*(r+.001),-.219,z+math.sin(a)*(r+.001)),.0012,.031,metal,vertices=8)
 # Engraved calibration ticks lie on the outer annulus.
 for j in range(12):
  a=j/12*math.tau
  curve(f'Optic {index} calibration tick {j}',[(x+math.cos(a)*r*.9,-.246,z+math.sin(a)*r*.9),(x+math.cos(a)*r*.95,-.246,z+math.sin(a)*r*.95)],.00025,lime if j==0 else ink)
cube('Auxiliary depth sensor',(-.106,-.225,1.462),(.048,.035,.034),black,.005)
cube('Depth sensor window',(-.106,-.246,1.462),(.028,.003,.018),glass,.003)
CURRENT='04 Hardware'
for x,z in [(-.155,1.675),(.15,1.687),(.147,1.475),(-.137,1.387),(.075,1.26),(-.062,1.258)]:screw('Armour fixing',x,-.209 if z>1.34 else -.196,z)
for i in range(7):
 x=-.047+i*.015
 cube('Chin intake aperture '+str(i),(x,-.211,1.292),(.007,.006,.029),ink,.002)
 cube('Chin intake inner rib '+str(i),(x,-.215,1.292),(.001,.002,.025),metal,.0004)
label('Brand','ENN / S-01',(-.09,-.222,1.738),.012,lime)
label('Service designation','OPTICAL SYSTEM',(-.083,-.209,1.355),.006,ink)
label('Serial','SN 063 / FIELD UNIT',(-.05,-.199,1.234),.005,ink)
label('Lens designation','08 / SENSOR ARRAY',(-.116,-.21,1.69),.006,ink)
for j in range(26):
 width=random.choice([.00055,.0008,.0013]);x=-.07+j*.0028
 cube('Service barcode '+str(j),(x,-.199,1.22),(width,.0002,.012 if j%5 else .017),ink,0)
for x,z in [(.141,1.716),(-.151,1.517),(.086,1.238)]:
 o=cube('Lime registration stripe',(x,-.211 if z>1.34 else -.199,z),(.008,.0006,.023),lime,.0005);o.rotation_euler.y=-.35
# Sparse, directional abrasions near panel edges, not all-over noise.
for i in range(43):
 side=random.choice([-1,1]);x=side*random.uniform(.132,.168);z=random.uniform(1.48,1.68)
 if any((x-a)**2+(z-b)**2<(r+.015)**2 for a,b,r in optics):continue
 length=random.uniform(.005,.023)
 curve('Ceramic edge abrasion '+str(i),[(x,-.2055,z),(x+random.uniform(-.003,.003),-.2057,z+length)],random.uniform(.00008,.00024),metal)
# Two conduits, with corrugations built around the tangent to the actual path.
for side in [-1,1]:
 points=[]
 for j in range(65):
  t=j/64;points.append(Vector((side*(.19+.08*math.sin(math.pi*t)),-.015-.13*math.sin(math.pi*t),1.38-.58*t)))
 curve('Flexible power trunk '+str(side),points,.019,rubber)
 for j in range(1,64):
  tangent=(points[min(j+1,64)]-points[max(j-1,0)]).normalized()
  torus('Conduit rib '+str(side)+' '+str(j),points[j],.0205,.003,black,tangent)
 for idx in [0,-1]:cylinder('Conduit coupling '+str(side)+' '+str(idx),points[idx],.026,.046,metal,points[1]-points[0] if idx==0 else points[-1]-points[-2])

nodes=ceramic.node_tree.nodes;links=ceramic.node_tree.links
bsdf=next(n for n in nodes if n.type=='BSDF_PRINCIPLED');coord=nodes.new('ShaderNodeTexCoord')
noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=38;noise.inputs['Detail'].default_value=3;links.new(coord.outputs['Object'],noise.inputs['Vector'])
ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.15;ramp.color_ramp.elements[0].color=(.22,.25,.24,1);ramp.color_ramp.elements[1].position=.85;ramp.color_ramp.elements[1].color=(.42,.45,.43,1);links.new(noise.outputs['Fac'],ramp.inputs[0]);links.new(ramp.outputs[0],bsdf.inputs['Base Color'])
# Open-faced hood: one regular UV cage, pinned at crown and shoulder attachments.
CURRENT='05 Garment';NU=41;NV=29

def hood_point(u,v):
 a=math.pi*u;rear=math.sqrt(max(.018,1-v*v));side=math.cos(a);arch=math.sin(a)**.72
 fold=.008*math.sin(15*a+9*v)+.003*math.sin(31*a-8*v)
 x=-side*(.33*rear+.025)*(1+.035*math.sin(v*17+a*5))
 z=.86+.07*v+1.02*arch*rear+fold*arch
 y=-.215+.53*v + .014*math.sin(11*a+5*v)*(1-v)
 return (x,y,z)
verts=[hood_point(i/(NU-1),j/(NV-1)) for j in range(NV) for i in range(NU)]
faces=[]
for j in range(NV-1):
 for i in range(NU-1):a=j*NU+i;faces.append((a,a+1,a+1+NU,a+NU))
mesh=bpy.data.meshes.new('Hood regular cloth cage');mesh.from_pydata(verts,[],faces);mesh.materials.append(fabric)
hood=bpy.data.objects.new('Hood | simulation-ready cage',mesh);collections[CURRENT].objects.link(hood);smooth(hood)
uvlayer=mesh.uv_layers.new(name='Sewn pattern UV')
for loop in mesh.loops:idx=loop.vertex_index;uvlayer.data[loop.index].uv=(idx%NU/(NU-1),idx//NU/(NV-1))
pins=[];pin=hood.vertex_groups.new(name='Crown and shoulder anchors')
for j in range(NV):
 for i in range(NU):
  if (j<=2 and abs(i-(NU-1)/2)<4) or (i in [0,NU-1] and j<3):pins.append(j*NU+i)
pin.add(pins,1,'REPLACE')
cloth=hood.modifiers.new('Cloth | unbaked physics prototype','CLOTH');cloth.settings.quality=8;cloth.settings.mass=.22;cloth.settings.vertex_group_mass=pin.name
cloth.settings.tension_stiffness=22;cloth.settings.compression_stiffness=22;cloth.settings.shear_stiffness=12;cloth.settings.bending_stiffness=.6
cloth.collision_settings.use_collision=True;cloth.collision_settings.distance_min=.008;cloth.collision_settings.use_self_collision=True;cloth.collision_settings.self_distance_min=.006
cloth.point_cache.frame_start=1;cloth.point_cache.frame_end=90
sub=hood.modifiers.new('Visual subdivision after physics','SUBSURF');sub.levels=2;sub.render_levels=2
solid=hood.modifiers.new('Fabric thickness','SOLIDIFY');solid.thickness=.003;solid.offset=0
# Finishing follows initial pose; separate trim is not yet bound to the dynamic cage.
frontedge=[hood_point(i/100,0) for i in range(101)]
curve('Folded hood opening hem',frontedge,.009,fabric)
for v in [.045,.42]:curve('Reinforced hood seam '+str(v),[hood_point(i/120,v) for i in range(121)],.0018,thread)
for i in range(100):
 u=(i+.1)/100;v=.047
 a=Vector(hood_point(u,v));b=Vector(hood_point(min(1,u+.004),v));a.y-=.003;b.y-=.003
 curve('Opening stitch '+str(i),[a,b],.00055,thread)
for i in range(80):
 u=random.random();p=Vector(hood_point(u,0));q=p+Vector((random.uniform(-.006,.006),-.004,random.uniform(-.009,.004)))
 curve('Hem loose fibre '+str(i),[p,(p+q)*.5+Vector((0,-.002,.002)),q],.00011,thread)
# Mantle across shoulders, open in front to reveal engineering below.
vm=[];fm=[];U=65;V=12
for j in range(V):
 t=j/(V-1)
 for i in range(U):
  a=math.radians(-130)+i/(U-1)*math.radians(260);r=.19+.25*t
  vm.append((r*math.sin(a),.04+r*.63*math.cos(a),.99-.28*t+.025*math.sin(8*a+7*t)*t))
for j in range(V-1):
 for i in range(U-1):a=j*U+i;fm.append((a,a+1,a+1+U,a+U))
me=bpy.data.meshes.new('Shoulder mantle');me.from_pydata(vm,[],fm);me.materials.append(fabric)
o=bpy.data.objects.new('Draped shoulder mantle | static study',me);collections[CURRENT].objects.link(o);smooth(o)
uv=me.uv_layers.new()
for loop in me.loops:idx=loop.vertex_index;uv.data[loop.index].uv=(idx%U/(U-1),idx//U/(V-1))
o.modifiers.new('Mantle smoothing','SUBSURF').levels=2;o.modifiers.new('Mantle thickness','SOLIDIFY').thickness=.004
CURRENT='06 Physics cages'
proxy=ellipsoid('Collision | cranial ellipsoid',(0,.02,1.51),(.237,.20,.34),black);proxy.hide_render=True;proxy.display_type='WIRE';proxy.modifiers.new('Head collision','COLLISION');proxy.collision.thickness_outer=.008
shoulder=cube('Collision | shoulders',(0,.025,.77),(.67,.29,.28),black,.06);shoulder.hide_render=True;shoulder.display_type='WIRE';shoulder.modifiers.new('Shoulder collision','COLLISION')
# Portable low-poly rest cage for a future real-time solver, not a baked animation.
(OUT/'hood-cage.json').write_text(json.dumps({'units':'meters','grid':[NU,NV],'positions':verts,'quads':faces,'pinned':pins,'colliders':[{'type':'ellipsoid','center':[0,.02,1.51],'radii':[.237,.20,.34]}],'note':'Rest pose only. Render trim and mantle are not bound to this cage yet.'}))
CURRENT='07 Studio'
world=bpy.data.worlds.new('Neutral studio');s.world=world;world.use_nodes=True
p=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND');p.inputs['Color'].default_value=(.30,.34,.36,1);p.inputs['Strength'].default_value=.3
backdrop=mat('Studio grey',(.22,.25,.25),.9)
cube('Backdrop floor',(0,0,.48),(200,200,.02),backdrop,0).hide_render=True
focus=Vector((0,-.04,1.36))
bpy.ops.object.camera_add(location=(1.20,-2.35,1.60));camera=move(bpy.context.object);camera.name='Portrait camera';camera.rotation_euler=(focus-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.lens=70;camera.data.clip_start=.01;s.camera=camera
camera.data.dof.use_dof=True;camera.data.dof.focus_distance=(camera.location-focus).length;camera.data.dof.aperture_fstop=8
for name,loc,power,size,color in [('Large softbox',(-1.1,-1.25,2.8),170,1.4,(.88,.95,1)),('Warm frontal fill',(.7,-1.5,1.4),35,.9,(1,.92,.82)),('Edge strip',(.7,.7,2.4),130,1.0,(.76,.86,1))]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=move(bpy.context.object);o.name=name;o.data.energy=power;o.data.shape='RECTANGLE';o.data.size=size;o.data.size_y=size*.55;o.data.color=color;o.rotation_euler=(focus-o.location).to_track_quat('-Z','Y').to_euler()
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=48;s.cycles.use_denoising=True;s.render.threads_mode='FIXED';s.render.threads=8
s.render.resolution_x=1000;s.render.resolution_y=1200;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.filepath=str(OUT/'sentinel-lookdev.png');s.view_settings.view_transform='AgX'
s.frame_start=1;s.frame_end=90;s.frame_set(1)
# Useful scene presentation when opened interactively.
bpy.ops.object.select_all(action='DESELECT');hood.select_set(True);bpy.context.view_layer.objects.active=hood
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'sentinel-lookdev.blend'))
print('SENTINEL_SAVED',len(bpy.data.objects),'objects',len(verts),'cloth vertices',len(pins),'pins',flush=True)
bpy.ops.render.render(write_still=True)
print('SENTINEL_RENDER_COMPLETE',flush=True)
