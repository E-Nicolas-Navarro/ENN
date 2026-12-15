"""Anatomy workflow adaptation: fixed-aperture cartridge, preserve V2."""
from pathlib import Path
import bpy, math, json
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
# Reuse modelling helpers only, never run V2 construction/render section.
source=(ROOT/'scripts/build-sentinel-v2.py').read_text()
exec(compile(source.split('# Recessed internal volume')[0],str(ROOT/'scripts/build-sentinel-v2.py'),'exec'))
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/sentinel-study/v2/sentinel-v2-grey.blend'))
s=bpy.context.scene
OUT=ROOT/'assets/sentinel-study/v3';OUT.mkdir(parents=True,exist_ok=True)
COL={c.name:c for c in bpy.data.collections}
current='07 Anatomy primary cartridge'
c=bpy.data.collections.new(current);s.collection.children.link(c);COL[current]=c
frame=bpy.data.materials['Clay / recessed mechanisms'];edge=bpy.data.materials['Clay / machined rim'];lens=bpy.data.materials['Clay / optical surface']
for o in list(bpy.data.objects):
 if o.name.startswith('Primary '):bpy.data.objects.remove(o,do_unlink=True)
p,n=frame_at(.077,1.603);q=n.to_track_quat('Z','Y')
def local(x=0,y=0,z=0):return p+q@Vector((x,y,z))
def mark(o,host,purpose):o['host']=host;o['purpose']=purpose;return o
def ring(name,r,inner,z,depth,mat,host,purpose):
 return mark(annulus(name,local(z=z),n,r,inner,depth,mat),host,purpose)
ring('Cartridge barrel',.0598,.047, .001,.043,frame,'Facial armour','Register cartridge in aperture')
ring('Front mounting flange',.0608,.047,.003,.002,edge,'Cartridge barrel','Seat assembly against port')
mark(torus('Flange seal',local(z=.0005),.0595,.0008,frame,n),'Front mounting flange','Seal shoulder')
ring('Service retaining ring',.047,.0415,.002,.004,edge,'Cartridge barrel','Capture front glass edge')
glass=material('Optical glass / neutral coated',.72,.045,0)
bs=next(x for x in glass.node_tree.nodes if x.type=='BSDF_PRINCIPLED');bs.inputs['Transmission Weight'].default_value=.97;bs.inputs['IOR'].default_value=1.46
mark(cylinder('Front optical glass',local(z=-.003),.043,.002,glass,n),'Service retaining ring','Protect internal optical train')
ring('Fixed aperture diaphragm',.044,.014,-.026,.001,frame,'Cartridge barrel','Fixed light opening; no iris actuator implied')
ring('Rear lens seat',.045,.025,-.030,.006,frame,'Cartridge barrel','Support rear lens perimeter')
o=ellipsoid('Rear optical element',local(z=-.032),(.027,.027,.003),glass);o.rotation_euler=q.to_euler();mark(o,'Rear lens seat','Rear convex optical element')
mark(cylinder('Rear sensor housing cap',local(z=-.040),.047,.003,lens,n),'Cartridge barrel','Close optical cavity')
for j in range(6):
 ring(f'Internal light trap {j+1}',.047,.039-j*.0025,-.006-j*.003,.001,frame,'Cartridge barrel','Suppress oblique stray light')
for j in range(4):
 a=math.tau*(j+.5)/4;x=.054*math.cos(a);y=.054*math.sin(a)
 head=mark(cylinder(f'Flange socket screw {j+1}',local(x,y,.004),.0026,.002,edge,n),'Front mounting flange','Removable cartridge fastener')
 cut=cylinder('Temporary hex socket',local(x,y,.005),.0013,.0013,frame,n,vertices=6)
 cut.modifiers.clear()
 mod=head.modifiers.new('Recessed hex drive','BOOLEAN');mod.operation='DIFFERENCE';mod.object=cut
 bpy.context.view_layer.objects.active=head;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cut,do_unlink=True)
 mark(cylinder(f'Fastener shank {j+1}',local(x,y,-.001),.0015,.008,edge,n),'Flange socket screw '+str(j+1),'Engage barrel wall')
for j in range(24):
 a=math.tau*j/24
 mark(cylinder(f'Retainer tool land {j+1:02}',local(.045*math.cos(a),.045*math.sin(a),.0022),.00065,.0006,edge,n,vertices=16),'Service retaining ring','Service tool traction')
# Compliant port boot: planar front lip, rear follows actual skull surface.
verts=[];N=96
for rad,frontside in [(.0615,True),(.0598,True),(.0598,False),(.064,False)]:
 for i in range(N):
  a=math.tau*i/N;x=rad*math.cos(a);y=rad*math.sin(a)
  if frontside:pt=local(x,y,.001)
  else:
   lo,hi=-.06,.03
   for _ in range(32):
    mid=(lo+hi)/2;pt=local(x,y,mid);w,d,cy=section(pt.z)
    f=(pt.x/w)**2+((pt.y-cy)/d)**2-1
    if f>0:hi=mid
    else:lo=mid
   pt=local(x,y,(lo+hi)/2-.0002)
  verts.append(pt)
faces=[(j*N+i,j*N+(i+1)%N,((j+1)%4)*N+(i+1)%N,((j+1)%4)*N+i) for j in range(4) for i in range(N)]
me=bpy.data.meshes.new('Conforming boot');me.from_pydata(verts,[],faces);o=bpy.data.objects.new('Conforming port boot',me);c.objects.link(o);finish(o,frame);mark(o,'Facial armour','Bridge curved armour to planar cartridge flange')
objects=list(c.objects)
assert len(objects)==48,len(objects)
assert all(math.isfinite(v) for o in objects if o.type=='MESH' for vert in o.data.vertices for v in vert.co)
(OUT/'assembly-check.json').write_text(json.dumps({'objects':len(objects),'finite_vertices':True,'hosts_recorded':all('host' in o for o in objects),'limits':'Not a collision, optical or SVG Anatomy audit'},indent=2))
camera=s.camera;s.cycles.samples=64
focus=Vector((0,.02,1.38));camera.location=(1.1,-2.2,1.64);camera.rotation_euler=(focus-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=1.22
s.render.filepath=str(OUT/'sentinel-v3-three-quarter.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'sentinel-v3-optics.blend'))
bpy.ops.render.render(write_still=True)
camera.location=p+n*.7+q@Vector((.12,.07,0));camera.rotation_euler=(p-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=.18
s.render.resolution_x=1200;s.render.resolution_y=1200
s.render.filepath=str(OUT/'primary-optics-closeup.png');bpy.ops.render.render(write_still=True)
print('ANATOMY_BLENDER_STUDY_COMPLETE',len(objects),flush=True)
