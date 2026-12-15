"""Generate the frontal mechanical study in a separate, background Blender.
See assets/sentinel-study/v6/README.md for views, controls and validation.
"""
import argparse
import importlib
from pathlib import Path
import sys

import bpy

if not bpy.app.background:
    raise RuntimeError('Run in background Blender. Never replace an open project.')
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
parser = argparse.ArgumentParser()
parser.add_argument('--out', type=Path, default=Path('/tmp/enn-v6/preview'))
parser.add_argument('--save', type=Path)
parser.add_argument('--components', default='skull,optics,bridge,respirator,jaw,temporal,occiput,neck')
parser.add_argument('--frames', nargs='+', type=int, default=[1])
parser.add_argument('--head-only', action='store_true')
parser.add_argument('--engine', choices=('optix','cpu','clay','solid'), default='solid')
parser.add_argument('--views', nargs='+', default=[])
parser.add_argument('--size', type=int, default=720)
parser.add_argument('--span', type=float)
parser.add_argument('--target', nargs=3, type=float)
parser.add_argument('--tilt', type=float, default=0.)
parser.add_argument('--square', action='store_true')
parser.add_argument('--perspective', action='store_true')
parser.add_argument('--samples', type=int, default=8)
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])

from sentinel_v6 import studio

# A .blend on the command line means "inspect this exact file". Do not
# rebuild its parts and never save preview resolution or camera poses.
if bpy.data.filepath:
    scene = bpy.context.scene
    if not scene.get('sentinel_v6') or args.save:
        parser.error('Use a V6 file without --save for inspection.')
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'Sentinel 04 • V6'
    scene['sentinel_v6'] = True
    for component in args.components.split(','):
        module = importlib.import_module('sentinel_v6.'+component)
        module.build()
        print('Assembly', component, len(scene.objects), flush=True)

    # Photographic equipment does not exist during construction.
    assert not any(o.type == 'CAMERA' for o in scene.objects)
    studio.setup(scene)
    studio.viewport()
    bpy.context.view_layer.update()
    if args.save:
        args.save = args.save.resolve()
        args.save.parent.mkdir(parents=True, exist_ok=True)
        if args.save.exists():
            parser.error(f'Not overwriting {args.save}; supply a new filename.')
        bpy.ops.wm.save_as_mainfile(filepath=str(args.save), compress=True)

if args.views:
    neck = scene.get('articulated') and not args.head_only
    if args.head_only and scene.get('articulated'):
        bpy.data.collections['02 | Cuello'].hide_render = True
    args.span = args.span or (752. if neck else 568.)
    args.target = args.target or (0.,0.,-86. if neck else -11.)
    for frame in args.frames:
        scene.frame_set(frame)
        folder = args.out/str(frame) if len(args.frames) > 1 else args.out
        studio.render(scene, folder, args)
