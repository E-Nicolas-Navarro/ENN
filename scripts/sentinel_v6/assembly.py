"""Recover rigid membership for the published GLB. Run via map-sentinel-assembly.mjs."""
from pathlib import Path
import sys

import bpy
from mathutils import Matrix
from mathutils.kdtree import KDTree
import numpy as np

scene = bpy.context.scene
assert bpy.app.background and scene.get('sentinel_v6') and not scene.get('field')
folder = Path(sys.argv[sys.argv.index('--') + 1])
scene.frame_set(1)

# Keep fixings, transfers and wires on the same carrier as their parent part.
# Names refer to the numbered collections in the unposed mechanical drawing.
def carrier(obj, center):
    name = obj.name
    collection = obj.users_collection[0].name
    number = int(collection.split(' | ')[0])
    side = 'R' if center[0] > 0 else 'L'
    if number == 4:
        if 'Survey optic' in collection:
            if name.startswith(('Lens • bayonet', 'Lens • retaining', 'Lens • lacquered',
                                'Lens • inner lip', 'Lens • weather seal', 'Lens • meniscus',
                                'Bayonet •', 'Lens • collar', 'Lens • knurling', 'Lens • glass')):
                return 'bezel'
            return 'survey'
        return 'range' if 'Range optic' in collection else 'frame'
    if number == 7 and name.startswith('Breather • inner carriage'):
        return 'frame'
    if number == 9 and 'Chin' in collection:
        return 'chin'
    if number in (8, 9, 10, 16):
        return {8:'cheek', 9:'jaw', 10:'temple', 16:'piston'}[number] + side
    return {1:'frame', 2:'brow', 3:'vault', 5:'intake', 6:'bridge', 7:'filter',
            11:'back', 12:'frame', 13:'joint', 14:'base', 15:'stem'}[number]


# Match the bevel resolution used to build the GLB (export-sentinel-v6.py).
objects = [o for o in scene.objects if o.type in ('CURVE', 'MESH')]
for obj in objects:
    if obj.type == 'CURVE':
        obj.data.bevel_resolution = 0 if obj.data.bevel_depth < .0013 else 1
    for mod in obj.modifiers:
        if mod.type == 'BEVEL':
            mod.show_viewport = mod.width > .00038
            mod.segments = 1

graph = bpy.context.evaluated_depsgraph_get()
convert = Matrix(((1,0,0), (0,0,1), (0,-1,0)))
sets = {}
for obj in objects:
    ev = obj.evaluated_get(graph)
    mesh = ev.to_mesh()
    points = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', points.ravel())
    world = ev.matrix_world
    points = points @ np.asarray(convert @ world.to_3x3()).T + np.asarray(convert @ world.translation)
    sets.setdefault(carrier(obj, points.mean(0)), []).append(points)
    ev.to_mesh_clear()

tree = KDTree(sum(len(chunk) for chunks in sets.values() for chunk in chunks))
for i, chunks in enumerate(sets.values()):
    for p in np.concatenate(chunks):
        tree.insert(p, i)
tree.balance()

# Meshopt kept a subset of the actual vertices, quantised to ~15 microns.
# A different or recentered model must fail rather than scramble the groups.
queries = np.fromfile(folder/'positions.bin', dtype='<f4').reshape(-1,3)
ids = np.empty(len(queries), dtype=np.uint8)
for i, p in enumerate(queries):
    _, ids[i], distance = tree.find(p)
    if distance > .000015:
        raise ValueError(f'Unmatched GLB vertex {i}: {distance * 1000:.4f} mm')
ids.tofile(folder/'membership.bin')
(folder/'names.txt').write_text('\n'.join(sets))
print(f'{len(objects)} objects → {len(sets)} carriers, {len(queries)} mapped vertices.')
