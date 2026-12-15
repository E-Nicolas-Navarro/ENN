"""Build the editable Sentinel V5. Run in a background, factory Blender.

blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/build-sentinel-v5.py -- --save
Use --render /tmp/still.webp --optix [--quick] [--face] [--undressed] for lookdev.
"""
import sys
from pathlib import Path
import bpy

assert bpy.app.background
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
from sentinel_v5 import forms as g, set as stage, head, optics, mask, respirator

scene=bpy.context.scene
scene['sentinel_v5']=True
stage.setup(scene)

g.group('00   |   Pivot')
pivot=g.put('Head · rest pose',None)
pivot.location=g.PIVOT*g.MM
pivot.empty_display_size=.04
pivot.empty_display_type='PLAIN_AXES'
bpy.context.view_layer.update()
before=set(scene.objects)
head.chassis()
head.brow()
head.saddles()
head.temporal()
optics.assemble()
mask.nose()
mask.malar()
respirator.build()
mask.side()
mask.chin()
for obj in set(scene.objects)-before:
    obj.parent=pivot
    obj.matrix_parent_inverse=pivot.matrix_world.inverted()
if '--head-only' not in args:
    from sentinel_v5 import shoulders, tailor
    g.group('00   |   Pivot')
    shoulder=g.put('Shoulders · rest pose',None)
    shoulder.location=g.PIVOT*g.MM
    shoulder.empty_display_size=.065
    shoulder.empty_display_type='CUBE'
    bpy.context.view_layer.update()
    before=set(scene.objects)
    shoulders.build(shoulder,pivot)
    if '--undressed' not in args:
        tailor.build()
    for obj in set(scene.objects)-before:
        if obj.parent is None and obj.type in {'MESH','CURVE'}:
            obj.parent=shoulder
            obj.matrix_parent_inverse=shoulder.matrix_world.inverted()
bpy.context.view_layer.update()
print('V5 · built',len(scene.objects),'objects',flush=True)

if '--save' in args:
    assert '--undressed' not in args and '--head-only' not in args
    out=Path(__file__).resolve().parents[1]/'assets/sentinel-study/v5/sentinel-v5.blend'
    from sentinel_v5 import preview
    preview.animate(scene,pivot,shoulder)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)

if '--render' in args:
    if '--optix' in args:
        cycles=bpy.context.preferences.addons['cycles'].preferences
        cycles.compute_device_type='OPTIX'
        cycles.refresh_devices()
        for device in cycles.devices:
            device.use=device.type=='OPTIX'
        assert any(d.use for d in cycles.devices), 'No OptiX device'
        scene.cycles.device='GPU'
    r=scene.render
    if any(flag in args for flag in ('--face','--mouth','--match')):
        r.resolution_x,r.resolution_y=2000,1500
        scene.camera.data.lens=scene.camera.data.sensor_width*g.FOCAL/2000
        scene.camera.data.shift_y=(g.CY-750)/2000
        if '--face' in args or '--mouth' in args:
            r.use_border=r.use_crop_to_border=True
            x,y,w,h=(537,624,576,610) if '--mouth' in args else (492,190,832,1040)
            r.border_min_x=x/2000
            r.border_max_x=(x+w)/2000
            r.border_min_y=1-(y+h)/1500
            r.border_max_y=1-y/1500
            scene.camera.data.dof.use_dof=False
    if '--quick' in args:
        r.resolution_percentage=100 if r.use_border else 50
        scene.cycles.samples=10
    if '--samples' in args:
        scene.cycles.samples=int(args[args.index('--samples')+1])
    if '--scale' in args:
        r.resolution_percentage=int(args[args.index('--scale')+1])
    if '--yaw' in args:
        from math import radians
        pivot.rotation_euler.z=radians(float(args[args.index('--yaw')+1]))
    r.image_settings.file_format='WEBP'
    r.image_settings.quality=96
    r.filepath=args[args.index('--render')+1]
    bpy.ops.render.render(write_still=True)
