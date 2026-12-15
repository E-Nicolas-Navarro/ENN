"""Cinematic wet-keycap Blender study, preserving the original macro assets. Does not modify live Blender or the website.
blender -b --factory-startup --python scripts/render-keyboard-cinematic.py
"""
from pathlib import Path
import math, random
import bpy
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/keyboard-study'; OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(22)
def material(name,color,rough=.4,metal=0,texture=False):
 m=bpy.data.materials.new(name); m.use_nodes=True
 n=m.node_tree.nodes; l=m.node_tree.links
 p=next(n for n in n if n.type=='BSDF_PRINCIPLED')
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if texture:
  coord=n.new('ShaderNodeTexCoord');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=6500;noise.inputs['Detail'].default_value=2
  l.new(coord.outputs['Object'],noise.inputs['Vector'])
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.38;bump.inputs['Distance'].default_value=.000032
  l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
 return m
plastic=material('Graphite | fine moulded PBT',(.012,.016,.021),.36,texture=True)
ink=material('Warm ivory legends',(.72,.70,.62),.48)
metal=material('Bead-blasted anodised aluminium',(.017,.02,.024),.32,.8,True)
black=material('Switch housing',(.008,.009,.011),.34)
dust=material('Fine dust',(.19,.16,.12),.85)
def cube(name,loc,scale,mat,bevel):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(mat)
 if bevel:
  b=o.modifiers.new('Machined edge radius','BEVEL');b.width=bevel;b.segments=4
  o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
 return o
cube('Enclosure',(0,.003,-.004),(.111,.075,.009),metal,.003)
cube('Recessed switch plate',(0,.003,.001),(.104,.068,.002),black,.001)
# Rounded square rings, tapered skirt, rolled upper lip and shallow concave dish.
def ring(half,r,z):
 pts=[]
 for cx,cy,start in [(half-r,half-r,0),(-half+r,half-r,90),(-half+r,-half+r,180),(half-r,-half+r,270)]:
  for i in range(9):
   a=math.radians(start+i*90/8);pts.append((cx+r*math.cos(a),cy+r*math.sin(a),z))
 return pts
profile=[(.0089,.00115,.003),(.0089,.00115,.0034),(.00775,.00155,.0113),(.0075,.00165,.0117),(.00715,.0017,.0118),(.0056,.0016,.01135),(.0038,.0014,.01105),(.0016,.0007,.0109)]
verts=[]
for h,r,z in profile:verts+=ring(h,r,z)
N=36;faces=[]
for j in range(len(profile)-1):
 for k in range(N):faces.append((j*N+k,j*N+(k+1)%N,(j+1)*N+(k+1)%N,(j+1)*N+k))
faces.append(tuple(range((len(profile)-1)*N,len(profile)*N)))
mesh=bpy.data.meshes.new('Sculpted keycap with concave top');mesh.from_pydata(verts,[],faces);mesh.materials.append(plastic)
for p in mesh.polygons:p.use_smooth=True
font=bpy.data.fonts.load('/usr/share/fonts/liberation/LiberationSans-Regular.ttf')
rows=['QWERT','AENNF','ZXCVB']
for row,letters in enumerate(rows):
 for col,char in enumerate(letters):
  x=(col-2)*.019;y=(1-row)*.019
  cube('Switch housing %s %s'%(row,col),(x,y,.003),(.014,.014,.005),black,.0007)
  o=bpy.data.objects.new('Key %s_%s | %s'%(row,col,char),mesh);bpy.context.collection.objects.link(o);o.location=(x,y,0)
  sub=o.modifiers.new('Continuous moulded profile','SUBSURF');sub.levels=2
  curve=bpy.data.curves.new('Legend '+char,'FONT');curve.body=char;curve.font=font;curve.size=.0042;curve.align_x='CENTER';curve.align_y='CENTER';curve.extrude=.000009;curve.resolution_u=12
  t=bpy.data.objects.new('Inlaid legend '+char,curve);bpy.context.collection.objects.link(t);t.location=(x,y,.010925);curve.materials.append(ink)
# Sparse real dust on plate gaps, not glitter or evenly scattered dots on keys.
vs=[];fs=[]
for i in range(220):
 x=random.uniform(-.048,.048);y=random.uniform(-.029,.029)
 if min(abs(x-(c-2)*.019) for c in range(5))<.0087 and min(abs(y-r*.019) for r in [-1,0,1])<.0087:continue
 z=.00203;r=random.uniform(.000025,.00009);b=len(vs)
 vs.extend([(x-r,y-r,z),(x+r,y-r,z),(x,y+r,z),(x,y,z+r)])
 fs.extend([(b,b+1,b+2),(b,b+3,b+1),(b+1,b+3,b+2),(b+2,b+3,b)])
me=bpy.data.meshes.new('Dust grains');me.from_pydata(vs,[],fs);me.materials.append(dust)
o=bpy.data.objects.new('Dust in plate recesses',me);bpy.context.collection.objects.link(o)
# Slightly varying roughness, rather than a uniform plastic sheen.
pnode=next(n for n in plastic.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
noise=plastic.node_tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=2400
tex=next(n for n in plastic.node_tree.nodes if n.type=='TEX_COORD')
plastic.node_tree.links.new(tex.outputs['Object'],noise.inputs['Vector'])
ramp=plastic.node_tree.nodes.new('ShaderNodeMapRange');ramp.inputs['To Min'].default_value=.27;ramp.inputs['To Max'].default_value=.48
plastic.node_tree.links.new(noise.outputs['Fac'],ramp.inputs['Value']);plastic.node_tree.links.new(ramp.outputs['Result'],pnode.inputs['Roughness'])
# Shared spherical-cap droplet mesh. Surface contacts are raycast on evaluated keycaps.
water=material('Water | clear surface tension',(.98,.99,1),.055)
pnode=next(n for n in water.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
pnode.inputs['Transmission Weight'].default_value=1;pnode.inputs['IOR'].default_value=1.333
v=[(0,0,1)];f=[];segments=24;rings=10
for ringindex in range(1,rings+1):
 theta=ringindex/rings*math.pi*.5
 for seg in range(segments):
  a=seg/segments*math.tau;v.append((math.sin(theta)*math.cos(a),math.sin(theta)*math.sin(a),math.cos(theta)))
for seg in range(segments):f.append((0,1+seg,1+(seg+1)%segments))
for ri in range(rings-1):
 for seg in range(segments):
  a=1+ri*segments+seg;b=1+ri*segments+(seg+1)%segments
  f.append((a,a+segments,b+segments,b))
f.append(tuple(reversed(range(1+(rings-1)*segments,1+rings*segments))))
dropmesh=bpy.data.meshes.new('Spherical water cap shared');dropmesh.from_pydata(v,[],f);dropmesh.materials.append(water)
for poly in dropmesh.polygons:poly.use_smooth=True
bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
keys=[o for o in bpy.context.scene.objects if o.name.startswith('Key ')]
for key in keys:
 hero=key.name.startswith('Key 1_1')
 evaluated=key.evaluated_get(deps)
 positions=[]
 if hero:positions=[(-.0048,.0033,.00064),(.0048,-.0036,.00083),(.0035,.0045,.00037)]
 for j in range(105 if hero else 22):
  x=random.uniform(-.0065,.0065);y=random.uniform(-.0065,.0065)
  if abs(x)<.0018 and abs(y)<.0024:continue
  r=random.uniform(.000045,.00018)
  if any((x-a)**2+(y-b)**2<(r+c+.00008)**2 for a,b,c in positions):continue
  positions.append((x,y,r))
 for j,(x,y,r) in enumerate(positions):
  hit,point,normal,face=evaluated.ray_cast(Vector((x,y,.025)),Vector((0,0,-1)))
  if not hit:continue
  o=bpy.data.objects.new(('Hero' if hero else 'Background')+' water bead '+str(j),dropmesh);bpy.context.collection.objects.link(o)
  o.location=key.matrix_world@point-normal*.000008;o.rotation_euler=normal.to_track_quat('Z','Y').to_euler()
  o.scale=(r,r*random.uniform(.8,1.15),r*random.uniform(.45,.72))
cube('Studio ground',(0,0,-.01),(200,200,.002),material('Charcoal backdrop',(.009,.011,.015),.65),0)
focus=Vector((-.019,0,.011))
bpy.ops.object.empty_add(location=focus);target=bpy.context.object;target.name='Focus | ENN legends'
bpy.ops.object.camera_add(location=(.024,-.066,.070));cam=bpy.context.object;cam.name='Macro | 75 mm';cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=75;cam.data.clip_start=.001;cam.data.dof.use_dof=True;cam.data.dof.focus_object=target;cam.data.dof.aperture_fstop=8;cam.data.dof.aperture_blades=9
s=bpy.context.scene;s.camera=cam
for name,loc,power,size,color in [('Cold grazing strip',(-.065,.035,.052),.035,.035,(.68,.84,1)),('Silver rim',(.04,.065,.048),.045,.04,(.86,.93,1)),('Quiet warm fill',(-.03,-.09,.065),.018,.08,(1,.87,.72))]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='RECTANGLE';o.data.size=size;o.data.size_y=size*.4;o.data.color=color;o.rotation_euler=(focus-o.location).to_track_quat('-Z','Y').to_euler()
s.world=bpy.data.worlds.new('Low ambient studio');s.world.use_nodes=True
p=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND');p.inputs['Strength'].default_value=.008
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=96;s.cycles.use_denoising=True
s.render.resolution_x=1400;s.render.resolution_y=1000;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.filepath=str(OUT/'keyboard-cinematic.png');s.view_settings.view_transform='AgX'
s.render.threads_mode='FIXED';s.render.threads=8
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'keyboard-cinematic.blend'))
bpy.ops.render.render(write_still=True)
print('KEYBOARD_STUDY_COMPLETE',s.render.filepath)
