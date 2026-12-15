"""Read back the saved Sentinel V4. Static, evaluated mesh checks only."""
import json
import math
from pathlib import Path

import bpy
from mathutils.bvhtree import BVHTree

scene = bpy.context.scene
deps = bpy.context.evaluated_depsgraph_get()
parts = [o for o in scene.objects if o.type=='MESH']
cloth = [scene.objects[name] for name in ('Hood · ripstop outer','Mantle · bias wrap','Cowl · facing')]
results = {
    'scope': 'Static evaluated meshes. Tests the three cloth shells, not seams, '
             'curve objects, rigid-to-rigid clearances, containment or motion.',
    'meshes':len(parts), 'curves':sum(o.type=='CURVE' for o in scene.objects),
    'cameras':[o.name for o in scene.objects if o.type=='CAMERA'],
    'evaluated_vertices':0, 'nonfinite':[], 'cloth':{}
}
trees = {}


def triangles(obj):
    data = obj.evaluated_get(deps)
    me = data.to_mesh()
    try:
        verts = [(data.matrix_world @ v.co)*1000 for v in me.vertices]
        if not all(math.isfinite(t) for p in verts for t in p):
            results['nonfinite'].append(obj.name)
        results['evaluated_vertices'] += len(verts)
        faces = [tuple(p.vertices) for p in me.polygons]
        assert faces, obj.name
        return BVHTree.FromPolygons(verts,faces), faces
    finally:
        data.to_mesh_clear()


for obj in cloth:
    tree,faces = triangles(obj)
    trees[obj.name] = tree
    crossings = sum(i<j and not set(faces[i]).intersection(faces[j])
                    for i,j in tree.overlap(tree))
    results['cloth'][obj.name] = {'self_nonadjacent':crossings, 'intersections':{}}

for obj in parts:
    tree = trees[obj.name] if obj in cloth else triangles(obj)[0]
    for name,other in trees.items():
        if obj.name != name:
            hits = len(tree.overlap(other))
            if hits:
                results['cloth'][name]['intersections'][obj.name] = hits

# Check the front of the old cartridge against the service index in the new pose.
glass = scene.objects['Front optical glass']
axis = glass.matrix_world.to_3x3().col[2].normalized()
flange = scene.objects['Front mounting flange']
offset = max(((flange.matrix_world @ v.co)-glass.matrix_world.translation).dot(axis)
             for v in flange.data.vertices)*1000
results['flange_from_glass_mm'] = round(offset,4)
report = json.dumps(results,indent=2,ensure_ascii=False)
print(report)
Path(bpy.data.filepath).with_name('assembly-check.json').write_text(report+'\n')
assert abs(offset-7.5)<.01, 'Optical stack alignment changed'
assert not results['nonfinite']
assert all(not t['self_nonadjacent'] and not t['intersections']
           for t in results['cloth'].values()), 'Review the drape'
