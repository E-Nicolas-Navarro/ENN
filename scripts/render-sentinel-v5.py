"""Render the V5 contact prints from the animated master, without saving it.

blender -b assets/sentinel-study/v5/sentinel-v5.blend --python-exit-code 1 \
  -P scripts/render-sentinel-v5.py -- --optix
Use --out DIR to stage a set, or --only panel to review a single print.
"""
from pathlib import Path
import sys
import bpy

scene=bpy.context.scene
assert bpy.app.background and scene.get('sentinel_v5')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out=Path(__file__).resolve().parents[1]/'public/studies/sentinel/v5'
if '--out' in args:
    out=Path(args[args.index('--out')+1])
out.mkdir(parents=True,exist_ok=True)
if '--optix' in args:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use=device.type=='OPTIX'
    assert any(device.use for device in prefs.devices), 'No OptiX device'
    scene.cycles.device='GPU'

# Keep the perspective of the construction drawing. The two detail shots
# render a smaller sensor window at higher resolution, not a poster crop.
camera=scene.camera.data
camera.lens=camera.sensor_width*4650/2000
camera.shift_y=(850-750)/2000
render=scene.render
render.resolution_x,render.resolution_y=2000,1500
render.image_settings.file_format='WEBP'
render.image_settings.quality=95
scene.cycles.samples=64
prints={
    'portrait':(1,100,None),
    'panel':(110,200,(380,425,680,850)),
    'neck':(58,200,(704,760,576,720)),
}
names=[args[args.index('--only')+1]] if '--only' in args else prints
for name in names:
    frame,scale,window=prints[name]
    scene.frame_set(frame)
    camera.dof.use_dof=window is None
    render.resolution_percentage=scale
    render.use_border=render.use_crop_to_border=window is not None
    if window:
        x,y,w,h=window
        render.border_min_x,render.border_max_x=x/2000,(x+w)/2000
        render.border_min_y,render.border_max_y=1-(y+h)/1500,1-y/1500
    render.filepath=str(out/f'{name}.webp')
    bpy.ops.render.render(write_still=True)
