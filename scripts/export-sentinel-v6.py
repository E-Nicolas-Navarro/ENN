"""Extract neutral geometry, local occlusion and rigid motion from the saved V6.

This is a background-only transport step. No studio renders or image
samples; only the optional costume carries tailoring coordinates. Vertex and joint transforms go from Blender Z-up to glTF
Y-up. pack-sentinel-v6.mjs compacts the resulting streams into the web GLB.
"""
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from math import cos, sin, sqrt
from pathlib import Path
import sys
from time import monotonic

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sentinel_v6 import wardrobe

parser = argparse.ArgumentParser()
parser.add_argument('--out', required=True,type=Path)
parser.add_argument('--samples',type=int)
parser.add_argument('--wardrobe',action='store_true',help='Read the field file; export only clothing')
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
dressed = args.wardrobe
if args.samples is None:
    args.samples = 8 if dressed else 14
scene = bpy.context.scene
assert bool(scene.get('field'))==dressed
assert bpy.app.background and scene.get('sentinel_v6') and scene.get('articulated')
scene.frame_set(1)
start = monotonic()
args.out.mkdir(parents=True,exist_ok=True)
nodes = {
    'Head':'01 • Recorrido', 'Bearing':'01 • Recorrido', 'Stand':None,
    **{side+part.title():f'Piston {side} • {part}' for side in 'LR' for part in ('rod','barrel')}}
if dressed:
    nodes = {'Hood':None,'Mantle':None}
materials = {}
convert = Matrix(((1,0,0),(0,0,1),(0,-1,0)))


def group(o):
    if dressed:
        return o['outfit']
    if o.get('actuator') is not None:
        return ('LRod','LBarrel','RRod','RBarrel')[o['actuator']]
    if o.parent:
        assert o.parent.name==nodes['Head']
        return 'Bearing' if o.get('joint') else 'Head'
    return 'Stand'


def mechanism(o):
    # Keep the internal pupil carriers and the six collector louvres as
    # separate primitives. A gaze never stretches the glass or the skull.
    if dressed and o.name.startswith(('Hood · lace','Hood · aglet')):
        right = o.name in ('Hood · lace.001','Hood · aglet.001','Hood · aglet lip.002','Hood · aglet lip.003')
        return 'tieR' if right else 'tieL'
    if o.name.startswith('Cheek • collector fin'):
        return o.name
    if o.name.startswith('Iris • ') and not o.name.endswith('mount'):
        return 'survey'
    if o.name.startswith(('Range • rim','Range • signal rim','Range • pilot L','Range • stop')):
        return 'range'
    return ''


def linkage(name,vertices):
    if name in ('survey','range'):
        return dict(kind=name)
    # The die is cut on a curved cheek; the top corner is a pin. Its long
    # edge runs outwards, up and aft. Derive each axis on the actual plate.
    xyz = vertices[:,:3]
    row = int(name.split('.')[-1])%3 if '.' in name else 0
    sign = np.sign(xyz[0,0])
    axis = np.array([.697*sign,.475,-.538])
    axis /= np.linalg.norm(axis)
    pin = xyz[np.argmax(xyz[:,1])]
    return dict(kind='vent',row=row,pin=pin.tolist(),axis=(sign*axis).tolist())


def material(m):
    if m.name in materials:
        return m.name
    bs = m.node_tree.nodes['Principled BSDF']
    assert not any(n.type=='TEX_IMAGE' for n in m.node_tree.nodes)
    materials[m.name] = {
        'color':list(bs.inputs['Base Color'].default_value)[:3],
        'roughness':bs.inputs['Roughness'].default_value,
        'metalness':bs.inputs['Metallic'].default_value,
        'light':bs.inputs['Emission Strength'].default_value,
        'glass':bool(m.get('optical'))}
    return m.name


def array(collection, prop, dimension=1, dtype=np.int32):
    data = np.empty(len(collection)*dimension,dtype=dtype)
    collection.foreach_get(prop,data)
    return data.reshape((-1,dimension)) if dimension>1 else data


def extract():
    geometry = [o for o in scene.objects if o.type in ('MESH','CURVE')]
    if dressed:
        from sentinel_v6 import pauldron
        # Fit the new hard shell in the export copy, not the V5 source garment.
        far = scene.objects['Shoulder · far shell']
        geometry = [o for o in geometry if o != far and wardrobe.include(o)]
        geometry.extend(pauldron.build(scene))
        tree = wardrobe.pattern(scene,convert,args.out)
    # Keep the rolled panel edges; change only lathe fillets and small cable
    # sections on this copy. No silhouette or back surface is discarded.
    for o in geometry:
        if o.type=='CURVE':
            o.data.bevel_resolution = 0 if o.data.bevel_depth<.0013 else 1
            if dressed:
                o.data.resolution_u = 2
        for mod in o.modifiers:
            if mod.type=='BEVEL':
                mod.show_viewport = mod.width>.00038
                mod.segments = 1
    dg = bpy.context.evaluated_depsgraph_get()
    groups = defaultdict(list)
    static = []
    for o in geometry:
        ev = o.evaluated_get(dg)
        geo = ev.to_mesh()
        # Curve tessellation generates temporary sweep coordinates in
        # Blender. Ignore them entirely: no UV accessor is exported.
        assert dressed or o.type=='CURVE' or not geo.uv_layers, o.name
        geo.calc_loop_triangles()
        # Each split normal belongs to a corner, not necessarily to a vertex.
        # Preserve discontinuities at cut edges while welding smooth spans.
        world = ev.matrix_world
        transform = np.array(convert @ world.to_3x3(),dtype=np.float32).T
        verts = array(geo.vertices,'co',3,np.float32) @ transform
        verts += np.array(convert @ world.translation,dtype=np.float32)
        order = array(geo.loops,'vertex_index')
        position = verts[order]
        normals = array(geo.corner_normals,'vector',3,np.float32) @ transform
        vertices = np.column_stack((position,normals))
        if dressed:
            coords = wardrobe.coordinates(o,geo,verts,order,tree)
            vertices = np.column_stack((vertices,coords))
        corners = array(geo.loop_triangles,'loops',3)
        slots = array(geo.polygons,'material_index')[array(geo.loop_triangles,'polygon_index')]
        for i in np.unique(slots):
            key = (group(o),material(geo.materials[int(i)]),mechanism(o))
            groups[key].append(vertices[corners[slots==i].reshape(-1)])
        # Screws and wafer-thin lettering are below the tessellation pitch
        # of the panels. Including them as occluders would cast triangle-wide
        # black smears from the few vertices directly beneath a fastener.
        if ((not dressed or o.type=='MESH' or o.data.bevel_depth>.002)
                and not o.get('inlay') and not o.get('driver_mm') and
                not o.name.startswith(('Wear •','Inlay •')) and
                not o.active_material.get('optical')):
            static.append((verts,corners,order))
        ev.to_mesh_clear()
    result = {}
    for key,blocks in groups.items():
        corners = np.vstack(blocks)
        blocks.clear()
        quant = [1.e6]*3+[1.e4]*3+([65535.]*4 if dressed else [])
        snap = np.rint(corners*np.array(quant,dtype=np.float32)).astype(np.int32)
        packed = snap.view(f'V{4*len(quant)}').ravel()
        _,unique,indices = np.unique(packed,return_index=True,return_inverse=True)
        result[key] = corners[unique],indices.astype(np.uint32).reshape((-1,3))
    return result,static


def environment(objects):
    # Ambient visibility is computed on the physical assembly, not in screen
    # space. The glass must let light reach the iris and the rangefinder.
    points,polys = [],[]
    for vertices,loops,indices in objects:
        polys.extend((indices[loops]+len(points)).tolist())
        points.extend(vertices.tolist())
    return BVHTree.FromPolygons(points,polys,all_triangles=True)


def visibility(bvh,vertices,samples,bias):
    ao = np.ones(len(vertices),dtype=np.float32)
    if not samples:
        return ao
    dirs = []
    for i in range(samples):
        s = (i+.5)/samples
        angle = i*2.39996323
        dirs.append((cos(angle)*sqrt(s),sin(angle)*sqrt(s),sqrt(1.-s)))
    probe = bvh.ray_cast
    for i,v in enumerate(vertices):
        n = Vector(v[3:6])
        origin = Vector(v[:3])+n*bias
        x = n.orthogonal().normalized()
        y = n.cross(x)
        occlusion = 0.
        for a,b,c in dirs:
            d = probe(origin,x*a+y*b+n*c,.067)[3]
            if d is not None:
                occlusion += 1.-(d/.067)**.72
        ao[i] = max(.12,1.-.89*occlusion/samples)
    return ao


def timeline():
    base = {name:scene.objects[name].matrix_world.to_quaternion().inverted()
            for name in nodes.values() if name}
    frames = defaultdict(list)
    for idx in range(scene.frame_end+1):
        scene.frame_set(1+idx)
        for key,name in nodes.items():
            if not name:
                continue
            m = scene.objects[name].matrix_world
            q = m.to_quaternion() @ base[name]
            frames[key].append([*(convert @ m.translation),q.x,q.z,-q.y,q.w])
    return frames


parts,occluders = extract()
print('Extracted',len(parts),'primitives,',sum(len(v) for v,i in parts.values()),
      'vertices,',sum(len(i) for v,i in parts.values()),'triangles in',
      round(monotonic()-start,2),'s',flush=True)
channels = {} if dressed else timeline()
bvh = environment(occluders) if args.samples else None
del occluders
entries = []
with (args.out/'parts.bin').open('wb') as stream:
    for (key,mat,part),(vertices,indices) in sorted(parts.items()):
        samples = 0 if materials[mat]['glass'] or materials[mat]['light'] else args.samples
        ceramic = mat.endswith(('ceramic','glaze','enamel'))
        ao = visibility(bvh,vertices,samples,.00093 if ceramic or dressed else .00037)
        if ceramic:
            ao = .46+.54*ao
        entries.append(dict(node=key,material=mat,offset=stream.tell(),
                            vertices=len(vertices),indices=indices.size))
        if key in channels:
            vertices[:,:3] -= channels[key][0][:3]
        if part:
            entries[-1]['linkage'] = dict(kind=part) if dressed else linkage(part,vertices)
        if dressed:
            sun = wardrobe.sunlight(bvh,vertices) if args.samples else np.ones(len(vertices))
            stream_data = (vertices[:,:6],ao,vertices[:,6:],sun)
        else:
            stream_data = (vertices,ao)
        np.column_stack(stream_data).astype('<f4').tofile(stream)
        indices.astype('<u4').tofile(stream)
        if len(entries)%12==0:
            print('Wrote',len(entries),'in',round(monotonic()-start,1),'s',flush=True)

metadata = dict(source=sha256(Path(bpy.data.filepath).read_bytes()).hexdigest(),
                fps=scene.render.fps,frames=scene.frame_end,
                nodes=list(nodes),materials=materials,motion=channels,primitives=entries)
if dressed:
    metadata['field'] = wardrobe.metadata(scene,convert)
(args.out/'parts.json').write_text(json.dumps(metadata,separators=(',',':')))
print('Exported',len(parts),'in',round(monotonic()-start,2),'s')
