"""Cinematic wet-keycap Blender study, preserving the original macro assets. Does not modify live Blender or the website.
blender -b --factory-startup --python scripts/render-keyboard-cinematic.py
"""
from pathlib import Path
import math, random, json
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
cube('Enclosure',(0,.003,-.004),(.294,.103,.009),metal,.003)
cube('Recessed switch plate',(0,.003,.001),(.288,.098,.002),black,.001)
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
uv=mesh.uv_layers.new(name='Keycap surface')
for loop in mesh.loops:
 co=mesh.vertices[loop.vertex_index].co;uv.data[loop.index].uv=(co.x/.0178+.5,co.y/.0178+.5)
font=bpy.data.fonts.load('/usr/share/fonts/liberation/LiberationSans-Regular.ttf')
layout=json.loads((ROOT/'lib/keyboard-layout.json').read_text())
for key in layout:
 x=key['x']*.019;y=key['y']*.019;w=(key['width']*.019-.0012)/.0178
 group=bpy.data.objects.new('key_'+key['code'],None);bpy.context.collection.objects.link(group);group.location=(x,y,0)
 o=bpy.data.objects.new('Cap_'+key['code'],mesh);bpy.context.collection.objects.link(o);o.parent=group;o.scale.x=w
 sub=o.modifiers.new('Moulded key profile','SUBSURF');sub.levels=1;sub.render_levels=1
 if key['label']:
  curve=bpy.data.curves.new('Legend '+key['code'],'FONT');curve.body=key['label'];curve.font=font;curve.size=.0042 if len(key['label'])==1 else .0022;curve.align_x='CENTER';curve.align_y='CENTER';curve.extrude=0;curve.resolution_u=3
  t=bpy.data.objects.new('Legend_'+key['code'],curve);bpy.context.collection.objects.link(t);t.parent=group;t.location=(0,0,.014);curve.materials.append(ink)
 cube('Switch '+key['code'],(x,y,.0025),(.014,.014,.004),black,.0005)
 if key['width']>=2:
  for side in [-1,1]:cube('Stabilizer '+key['code'],(x+side*(key['width']*.019/2-.006),y,.0025),(.003,.006,.004),black,.0004)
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
keys=[o for o in bpy.context.scene.objects if o.name.startswith('Cap_')]
for key in keys:
 hero=key.name=='Cap_KeyE'
 evaluated=key.evaluated_get(deps)
 positions=[]
 if hero:positions=[(-.0048,.0033,.00064),(.0048,-.0036,.00083),(.0035,.0045,.00037)]
 for j in range(70 if hero else 0):
  x=random.uniform(-.0065,.0065);y=random.uniform(-.0065,.0065)
  if abs(x)<.0018 and abs(y)<.0024:continue
  r=random.uniform(.000045,.00018)
  if any((x-a)**2+(y-b)**2<(r+c+.00008)**2 for a,b,c in positions):continue
  positions.append((x,y,r))
 for j,(x,y,r) in enumerate(positions):
  hit,point,normal,face=evaluated.ray_cast(Vector((x,y,.025)),Vector((0,0,-1)))
  if not hit:continue
  o=bpy.data.objects.new(('Hero' if hero else 'Background')+' water bead '+str(j),dropmesh);bpy.context.collection.objects.link(o)
  o.parent=key.parent;o.location=point-normal*.000008;o.rotation_euler=normal.to_track_quat('Z','Y').to_euler()
  o.scale=(r,r*random.uniform(.8,1.15),r*random.uniform(.45,.72))

# Join droplets for the focal key into one mesh/draw, preserving parent motion.
beads=[o for o in bpy.context.scene.objects if 'water bead' in o.name]
if beads:
 bpy.ops.object.select_all(action='DESELECT')
 for o in beads:o.select_set(True)
 bpy.context.view_layer.objects.active=beads[0];bpy.ops.object.join();bpy.context.object.name='Water_KeyE'
# Convert text and evaluate modifiers for predictable glTF export.
for o in list(bpy.context.scene.objects):
 if o.type=='FONT':
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
  target=bpy.data.objects.get(o.name.replace('Legend_', 'Cap_',1))
  if target:
   wrap=o.modifiers.new('Legend follows concave cap','SHRINKWRAP');wrap.target=target;wrap.wrap_method='PROJECT';wrap.use_project_z=True;wrap.use_negative_direction=True;wrap.use_positive_direction=False;wrap.offset=.000012
   bpy.ops.object.modifier_apply(modifier=wrap.name)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'keyboard-qwerty.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/keyboard-qwerty.glb'),export_format='GLB',export_apply=True,export_cameras=False,export_lights=False,export_yup=True)
print('KEYBOARD_QWERTY_EXPORTED',len(layout))
