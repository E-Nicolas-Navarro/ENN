"""Take the *same* V6 to the V5 set. Run on a new background copy only.

The three collections below are the original 3D garment, collar and shoulder
pieces. No part of the V5 face, armature or projected web mesh is included.
"""
import argparse
from hashlib import sha256
from math import radians
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

scene = bpy.context.scene
assert bpy.app.background and scene.get('sentinel_v6') and not scene.get('field')
sys.dont_write_bytecode = True
scripts = Path(__file__).resolve().parent
sys.path.insert(0,str(scripts))
from sentinel_v4.parts import group, put
from sentinel_v5 import set as courtyard
from sentinel_v6 import fitting, studio

parser = argparse.ArgumentParser()
parser.add_argument('--out',type=Path,default=Path('/tmp/enn-v6/field'))
parser.add_argument('--save',type=Path)
parser.add_argument('--engine',choices=('solid','optix','cpu'),default='solid')
parser.add_argument('--samples',type=int,default=12)
parser.add_argument('--size',type=int,default=900)
parser.add_argument('--frames',type=int,nargs='+',default=[1])
parser.add_argument('--angles',type=float,nargs=3,default=(2.65,-7.2,-29.))
parser.add_argument('--offset',type=float,nargs=3,default=(-30.,-41.,35.))
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
args.out.mkdir(parents=True,exist_ok=True)
scene.frame_set(1)
scene['field'] = True
scene.collection.children.unlink(bpy.data.collections['95 | Studio'])
ctl = scene.objects['00 • Girar cabeza']
demo = scene.objects['01 • Recorrido']
pivot = ctl.location.copy()
neutral = [o for o in scene.objects if not o.parent]
group('00 | Retrato')
pose = put('Portrait • stance',None)
pose.empty_display_size = .06
for obj in neutral:
    obj.parent = pose
# Put the garment in the original studio's world axes. This is ONE rigid
# transformation of the whole V6 assembly, including all piston followers.
x,y,z = (radians(angle) for angle in args.angles)
pose.matrix_world = (Matrix.Translation(Vector(args.offset)*.001) @ Matrix.Rotation(x,4,'X')
                     @ Matrix.Rotation(y,4,'Y') @ Matrix.Rotation(z,4,'Z'))
bpy.context.view_layer.update()
hood = put('Hood • frame',None)
hood.parent = pose
hood.location = pivot
hood.empty_display_size = .05
follow = hood.constraints.new('COPY_ROTATION')
follow.target = demo
follow.influence = .79
bpy.context.view_layer.update()

# Preserve the original tailoring: loose yarn, piping, bartacks, webbing,
# buckles and the real lining. Keep the V5 artist's files entirely read-only.
wardrobe = scripts.parent/'assets/sentinel-study/v5/sentinel-v5.blend'
scene['assembly_hash'] = sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()
scene['garment_hash'] = sha256(wardrobe.read_bytes()).hexdigest()
with bpy.data.libraries.load(str(wardrobe),link=False) as (source,dest):
    dest.collections = [c for c in source.collections if c.startswith(('06   |','08h  |','08c  |'))]
assert len(dest.collections)==3
outfit = group('03 | Indumentaria')
for collection in dest.collections:
    outfit.children.link(collection)
    mode = 'Hood' if collection.name.startswith('08h') else 'Mantle'
    for obj in collection.objects:
        assert obj.type in {'MESH','CURVE'}
        obj.parent = None
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj['outfit'] = mode
    print('Wardrobe',collection.name,len(collection.objects),flush=True)
bpy.context.view_layer.update()
for obj in outfit.all_objects:
    fitting.fit(obj)
fitting.tether(hood,outfit.all_objects)
bpy.context.view_layer.update()
courtyard.setup(scene)
bpy.data.collections['11   |   Service court'].hide_viewport = True
# Focus into the main lens, not onto the object origin of its machined
# retaining ring. The near and far objective are ~80 mm apart in depth.
focus = pose.matrix_world @ Vector((.056, -.179, .0))
scene.camera.data.dof.focus_distance = focus.y-scene.camera.location.y
scene.camera.data.dof.aperture_fstop = 6.3
note = bpy.data.texts['00 • Sentinel V6']
note.clear()
note.write('SENTINEL   04  /  V6     —    Retrato de campo.\n'
           'La cabeza es la V6, sin deformar. 03 | Indumentaria: prendas de la V5.\n'
           'Numpad 0: entrar o salir de cámara. F12: render del patio en Cycles.\n'
           '00 • Girar cabeza: R Z para girar, Alt R para volver a la pose inicial.\n'
           'Barra espaciadora: giro de prueba con pistones y capucha. Shift + ←: volver.\n')
scene.sync_mode = 'FRAME_DROP'
studio.viewport()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active.region_3d
        view.view_perspective = 'CAMERA'
        view.view_camera_zoom = 3.
scene.frame_set(1)
# Discard the unused parent controls and the now-empty library handle
# left by Append. Nothing should require the original V5 to reopen.
bpy.data.orphans_purge(do_recursive=True)
assert not any(o.library or (o.data and o.data.library) for o in scene.objects)
for library in list(bpy.data.libraries):
    assert not library.users_id, [d.name for d in library.users_id]
    bpy.data.batch_remove(ids=[library])
if args.save:
    if args.save.exists():
        parser.error('Choose a new path; will not overwrite a file.')
    args.save.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(args.save.resolve()),compress=True)
if args.engine=='solid':
    bpy.data.collections['11   |   Service court'].hide_render = True
    scene.render.engine = 'BLENDER_WORKBENCH'
    studio.display(scene.display.shading)
elif args.engine=='optix':
    studio.optix(scene)
scene.render.resolution_x = int(args.size*.8)
scene.render.resolution_y = args.size
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.cycles.samples = args.samples
for frame in args.frames:
    scene.frame_set(frame)
    scene.render.filepath = str(args.out/f'{frame}.png')
    bpy.ops.render.render(write_still=True)
