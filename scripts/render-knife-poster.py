import bpy, math
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / "public/models/knife-web.glb"))
bpy.context.scene.world=bpy.data.worlds.new("Studio")
bpy.ops.object.select_all(action='DESELECT')
objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.strip() in {'SM_Blade','SM_Handle','SM_Screw'}]
for o in list(bpy.context.scene.objects):
 if o not in objects: bpy.data.objects.remove(o,do_unlink=True)
points=[o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
center=Vector([(min(p[i] for p in points)+max(p[i] for p in points))/2 for i in range(3)])
# Top-facing view, with a modest tilt to bring out thickness and surface detail.
bpy.ops.object.camera_add(location=center+Vector((0,-0.11,0.72)))
cam=bpy.context.object
cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
cam.rotation_euler.rotate_axis('Z',.32)
cam.data.type='ORTHO';cam.data.ortho_scale=.64
bpy.context.scene.camera=cam
for loc,power,size in [((-.25,-.2,.4),8,.35),((.25,.2,.25),5,.22),((0,.3,.4),4,.4)]:
 bpy.ops.object.light_add(type='AREA',location=center+Vector(loc))
 light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size
 light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
scene=bpy.context.scene;scene.render.use_freestyle=False;scene.render.use_compositing=False;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=48;scene.render.preview_pixel_size='1';scene.cycles.use_adaptive_sampling=True;scene.cycles.use_denoising=True
scene.world.use_nodes=True
bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs['Color'].default_value=(.3,.3,.3,1);bg.inputs['Strength'].default_value=.4
scene.render.use_border=False;scene.render.use_crop_to_border=False;scene.render.filter_size=1.5;scene.view_settings.view_transform='AgX';scene.view_settings.exposure=0;scene.view_settings.gamma=1
scene.render.resolution_x=1200;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.quality=90
scene.render.filepath=str(ROOT / 'public/models/knife-poster.png')
bpy.ops.render.render(write_still=True)
