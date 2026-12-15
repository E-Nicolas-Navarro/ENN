"""Isolated Blender build. Run with --factory-startup, see v4/README.md."""
import argparse
import sys
from pathlib import Path

import bpy
from mathutils import Vector as V

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from sentinel_v4.parts import MM, ROOT, group, put

parser = argparse.ArgumentParser()
parser.add_argument('--preview', action='store_true')
parser.add_argument('--cpu', action='store_true')
parser.add_argument('--out', type=Path)
parser.add_argument('--samples', type=int)
parser.add_argument('--views', nargs='+', default=['portrait','structure','detail','front'])
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
out = args.out or (Path('/tmp/enn-v4-preview') if args.preview else ROOT/'assets/sentinel-study/v4')
out.mkdir(exist_ok=True,parents=True)
if not bpy.app.background:
    raise RuntimeError("Run as a separate background Blender process")
bpy.ops.wm.read_factory_settings(use_empty=True)
from sentinel_v4 import head, body, garment, finish

s = bpy.context.scene
s.unit_settings.system='METRIC'
s.unit_settings.length_unit='MILLIMETERS'
s.render.engine='CYCLES'
s.cycles.samples=args.samples or (6 if args.preview else 64)
s.cycles.use_denoising=True
s.cycles.max_bounces=9
s.cycles.transmission_bounces=7
s.cycles.sample_clamp_indirect=6
s.render.threads_mode='FIXED'
s.render.threads=8
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.resolution_percentage=40 if args.preview else 100
s.render.resolution_x=1600
s.render.resolution_y=2000
if not args.cpu:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    devices = [d[0] for d in prefs.get_device_types(bpy.context)]
    for backend in ['OPTIX','CUDA','HIP','METAL','ONEAPI']:
        if backend not in devices:
            continue
        prefs.compute_device_type=backend
        prefs.refresh_devices()
        if any(d.type==backend for d in prefs.devices):
            for device in prefs.devices:
                device.use=device.type==backend
            s.cycles.device='GPU'
            print("Cycles:",backend,flush=True)
            break

head.build()
body.build()
garment.build()
print("Bust",len(s.objects),flush=True)

group('10   |   Stage')
s.world = bpy.data.worlds.new('Overcast')
if bpy.app.version < (5, 0, 0):
    s.world.use_nodes=True
env = s.world.node_tree.nodes.get('Background')
env.inputs['Color'].default_value=(.14,.174,.195,1)
env.inputs['Strength'].default_value=.27
# Camera-only paper sweep. Keep the environment seen by glass and metal neutral.
add,link,_ = finish.network(s.world)
uv = add('TexCoord',-1350,500).outputs['Window']
dist = add('VectorMath',-1110,500)
dist.operation = 'DISTANCE'
link(uv,dist.inputs[0])
dist.inputs[1].default_value = (.29,.64,0)
tone = finish.ramp(add,dist.outputs['Value'],-890,500,[
    (.08,(.39,.446,.424)),(.56,(.125,.17,.18)),(.86,(.027,.042,.052))])
paper = add('Background',-500,460,Color=tone,Strength=.74)
switch = add('MixShader',-190,420,Fac=add('LightPath',-770,890).outputs['Is Camera Ray'])
link(env.outputs[0],switch.inputs[1])
link(paper.outputs[0],switch.inputs[2])
link(switch.outputs[0],s.world.node_tree.nodes.get('World Output').inputs['Surface'])


def light(name,location,target,power,w,h,color):
    data = bpy.data.lights.new(name,'AREA')
    data.energy = power
    data.shape = 'RECTANGLE'
    data.size,data.size_y = w,h
    data.color = color
    o = put(name,data)
    o.location = location
    o.rotation_euler = (V(target)-o.location).to_track_quat('-Z','Y').to_euler()


light('Silk · warm',(-.88,-.92,.91),(0,-.18,0),42,.72,1.08,(1,.876,.735))
light('Skylight',(.86,.59,.59),(0,0,0),81,.32,1.1,(.61,.825,1))
light('Reflector',(1.1,-1.2,.05),(0,-.16,-.09),9,.145,.93,(.78,.88,1))
light('Kicker',(-.79,.43,-.04),(0,0,-.21),65,.32,.89,(1,.70,.42))
light('Eyelight',(-.175,-.95,.25),(0,-.1,0),4,.34,.041,(1,.98,.93))
light('Low bounce',(-.44,-.46,-.31),(0,.01,-.275),1.45,.18,.075,(1,.64,.40))
eye = head.posed(head.PRIMARY.p)*MM
views = {
    'portrait': ((.73,-2.51,-.027),(-.022,0,-.136),91),
    'structure': ((1.68,-2.52,.16),(0,0,-.17),88),
    'front': ((-.33,-2.58,-.07),(0,0,-.165),81),
    'head': ((.66,-1.91,.05),(0,-.04,-.029),98),
    'detail': (eye+V((.24,-.81,.04)),eye,128)
}
cameras = {}
for name,(position,target,lens) in views.items():
    data = bpy.data.cameras.new(name)
    o = cameras[name] = put('Camera · '+name,data)
    o.location = position
    o.rotation_euler = (V(target)-o.location).to_track_quat('-Z','Y').to_euler()
    data.lens = lens
    data.clip_start = .015
    data.display_size = .1
    data.dof.use_dof = name in ('portrait','detail')
    data.dof.focus_distance = (o.location-eye).length
    data.dof.aperture_fstop = 7 if name=='portrait' else 29
s.camera = cameras['portrait']
s.render.filepath = '//sentinel-v4-portrait.png'
if not args.preview:
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space = area.spaces.active
                space.region_3d.view_perspective='CAMERA'
                space.overlay.show_overlays=False
                space.shading.color_type='MATERIAL'
                space.shading.show_cavity=True
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'sentinel-v4.blend'),compress=True)
for name in args.views:
    s.camera=cameras[name]
    bpy.data.collections[garment.NAME].hide_render = name in ("structure","front")
    s.render.filepath=str(out/f'sentinel-v4-{name}.png')
    bpy.ops.render.render(write_still=True)
    print("Rendered",name,flush=True)
