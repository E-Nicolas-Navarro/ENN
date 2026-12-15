"""Independent geometry and kinematics acceptance test for a saved V6.

Requires Blender; does not import the generator, create cameras, change the
.blend on disk or use screen coordinates. See the V6 README for invocation.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils.kdtree import KDTree
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

args = argparse.ArgumentParser()
args.add_argument('--report',type=Path)
options = args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
scene = bpy.context.scene
assert bpy.app.background and scene.get('sentinel_v6') and scene.get('articulated')
assert scene.frame_current == 1 and scene.frame_end == 192
dg = bpy.context.evaluated_depsgraph_get()
parts = [o for o in scene.objects if o.type in ('MESH','CURVE')]
scale = Matrix.Scale(1000.,4)


def position(name):
    return scene.objects[name].matrix_world.translation*1000


def coordinates(obj):
    matrix = scale @ obj.matrix_world
    return [matrix @ v.co for v in obj.data.vertices]


def independence():
    assert not bpy.data.libraries
    assert not [i for i in bpy.data.images if i.source in ('FILE','SEQUENCE','TILED','MOVIE')]
    assert not any(o.type=='EMPTY' and o.data for o in scene.objects)
    assert all(o.parent_type == 'OBJECT' for o in parts)
    assert not any(o.constraints or o.animation_data for o in parts)
    assert not any(o.modifiers and any(m.type not in ('BEVEL','WEIGHTED_NORMAL')
                                       for m in o.modifiers) for o in parts)
    assert not any(o.type=='MESH' and o.data.uv_layers for o in parts)
    for mat in bpy.data.materials:
        if mat.node_tree:
            for n in mat.node_tree.nodes:
                assert n.type not in ('TEX_IMAGE','TEX_ENVIRONMENT','CAMERA','GROUP'), mat.name
                if n.type=='TEX_COORD':
                    assert n.object is None and not any(n.outputs[k].is_linked
                                                       for k in ('Window','Camera','Reflection'))
    ctl = scene.objects['00 • Girar cabeza']
    assert bpy.context.view_layer.objects.active == ctl
    assert scene.camera.data.type=='ORTHO'
    assert (scene.camera.matrix_world.to_quaternion() @ Vector((0,0,-1))
            -Vector((0,1,0))).length<.00001
    # Also verify the *saved* free viewport (not just the render camera).
    view = next(a for a in bpy.data.screens['Layout'].areas if a.type=='VIEW_3D')
    region = view.spaces.active.region_3d
    assert region.view_perspective=='ORTHO'
    assert (region.view_rotation @ Vector((0,0,-1))-Vector((0,1,0))).length<.00001
    # A camera-dependent parent, constraint or driver would move geometry.
    camera = scene.camera
    old = camera.matrix_world.copy()
    before = [o.matrix_world.copy() for o in parts]
    camera.location = (3.,2.,4.)
    camera.rotation_euler = (0.,0.,1.)
    bpy.context.view_layer.update()
    assert all(o.matrix_world==matrix for o,matrix in zip(parts,before))
    camera.matrix_world = old
    bpy.context.view_layer.update()
    return dict(images=0, uvLayers=0, cameraDependentObjects=0, initialView='front / ortho')


def morphology():
    centres = ['Cranium • orbital block','Brow • frontal ceramic','Intake • rolled frame',
               'Keystone • central ridge','Breather • hollow casting','Chin • ceramic shoe',
               'Nape • terminal']
    offsets = []
    for label in centres:
        xs = [p.x for p in coordinates(scene.objects[label])]
        offsets.append(abs((max(xs)+min(xs))*.5))
    assert max(offsets)<.05, dict(zip(centres,offsets))
    # No mirroring of the objectives themselves. Test the shared carrier
    # datums and handed structure before checking asymmetric lens radii.
    a,b = [position('Orbital socket '+side) for side in 'LR']
    assert (a-Vector((-75.,-183.,0.))).length<.01
    assert (b-Vector((75.,-183.,0.))).length<.01
    radii = [max((q.x-x)**2+q.z**2 for q in coordinates(scene.objects['Lens • glass '+side]))**.5
             for side,x in [('L',a.x),('R',b.x)]]
    assert radii[1]>radii[0]*1.55
    glass = [scene.objects['Lens • glass '+s] for s in 'LR']
    reaches = [max(-p.y for p in coordinates(o)) for o in glass]
    assert reaches[1]-reaches[0]>8.
    assert 'Range • clocking plate' in scene.objects and 'Survey • exposure lock' in scene.objects
    pilot = scene.objects['Range • pilot L'].active_material
    primary = scene.objects['Iris • cathode R'].active_material
    def power(mat):
        return mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value
    assert power(primary)>power(pilot)*3.
    errors = []
    pairs = ['Cranium • trunnion','Vault • cable hood','Temple • ceramic beacon',
             'Keystone • bevel','Ala • cheek wing','Breather • cheek latch',
             'Zygoma • malar panel','Jaw • rail','Jaw • enamel sweep',
             'Condyle • bush','Chin • pin','Occiput • cover','Cervical • fork']
    for part in pairs:
        left,right = (coordinates(scene.objects[part+' '+side]) for side in 'LR')
        assert len(left)==len(right), part
        # A spatial comparison is independent of loop direction on a mirrored mesh.
        tree = KDTree(len(left))
        for i,pt in enumerate(left):
            tree.insert((-pt.x,pt.y,pt.z),i)
        tree.balance()
        err = max(tree.find(q)[2] for q in right)
        assert err<.08, (part,err)
        errors.append(err)

    def depth(x,z,expect):
        ok,h,_,_,o,_ = scene.ray_cast(dg,Vector((x*.001,-1,z*.001)),Vector((0,1,0)))
        assert ok and o.name.startswith(expect), (x,z,expect,o.name if o else None)
        return -1000*h.y

    nose = depth(0,-62,'Keystone • central ridge')
    latch = depth(0,-77,'Breather • sprung release')
    prow = depth(0,-106,'Breather • hollow casting')
    cheek = depth(55,-106,'Breather • cheek latch')
    mesh = depth(12,-164,'Breather • gauze')
    lip = depth(25,-164,'Breather • hollow casting')
    chin = depth(0,-208,'Chin • ceramic shoe')
    assert nose-latch>21 and prow-latch>18 and prow-cheek>45
    assert 15.<lip-mesh<18. and prow-chin>30
    # The mouth must be open all the way to the wires or the bed behind them.
    hits = Counter()
    for z in (-149,-154,-159,-164,-169):
        for x in range(-12,13,2):
            ok,h,_,_,o,_ = scene.ray_cast(dg,Vector((x*.001,-1,z*.001)),Vector((0,1,0)))
            assert ok and o.name.startswith(('Breather • gauze','Breather • blackout')), (x,z,o.name)
            hits['wire' if 'gauze' in o.name else 'bed'] += 1
    assert hits['wire']>0 and hits['bed']>0
    return dict(centredParts=len(centres),medianErrorMM=round(max(offsets),5),
                reflectedPairs=len(pairs),maxPairErrorMM=round(max(errors),5),
                opticalSeatsMM=[[round(u,2) for u in q] for q in (a,b)],
                lensRadiiMM=[round(r,2) for r in radii],lensReachesMM=[round(r,2) for r in reaches],
                noseAboveLatchMM=round(nose-latch,2),mouthAboveCheekMM=round(prow-cheek,2),
                filterRecessMM=round(lip-mesh,2),filterRays=dict(sorted(hits.items())))


def topology():
    seen = set()
    solids = 0
    tested = 0
    for o in parts:
        if o.type!='MESH':
            continue
        solids += 1
        if o.data in seen:
            continue
        seen.add(o.data)
        base = o.data
        meshes = [base,o.evaluated_get(dg).data] if o.modifiers else [base]
        for data in meshes:
            bm = bmesh.new()
            bm.from_mesh(data)
            assert bm.faces and all(e.is_manifold and e.is_contiguous for e in bm.edges), o.name
            assert bm.calc_volume(signed=True)>0., o.name
            if data==base and ('stock_mm' in o or 'stations' in o or len(bm.faces)>300):
                tree = BVHTree.FromBMesh(bm)
                bm.faces.ensure_lookup_table()
                for j,k in tree.overlap(tree):
                    if j<k:
                        assert not set(bm.faces[j].verts).isdisjoint(bm.faces[k].verts), o.name
                tested += 1
            bm.free()
    return dict(solidObjects=solids,linkedMeshes=len(seen),sweptDetails=len(parts)-solids,
                openMeshes=0,negativeVolumes=0,shellsCheckedForCrossings=tested)


def attachment(gap=.325):
    # Connected components of the assembly under a sub-mm fitting allowance.
    # Require actual triangle contact or a vertex within gap, not just AABBs.
    items = []
    for o in parts:
        obj = o.evaluated_get(dg)
        data = obj.to_mesh()
        matrix = scale @ obj.matrix_world
        points = [matrix @ v.co for v in data.vertices]
        spans = list(zip(*[matrix @ Vector(q) for q in obj.bound_box]))
        lo,hi = [min(t) for t in spans],[max(t) for t in spans]
        tree = BVHTree.FromPolygons(points,[f.vertices[:] for f in data.polygons])
        items.append((lo,hi,points[::max(1,len(points)//16)],tree,o.name))
        obj.to_mesh_clear()
    items.sort(key=lambda item:item[0][0])
    parent = list(range(len(items)))

    def key(i):
        while parent[i]!=i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    def near(points,tree):
        return any(tree.find_nearest(q,gap)[0] is not None for q in points)

    for i,(a,b,pa,ta,_) in enumerate(items):
        for j in range(i+1,len(items)):
            c,d,pb,tb,_ = items[j]
            if c[0]>b[0]+gap:
                break
            if c[1]>b[1]+gap or d[1]<a[1]-gap or c[2]>b[2]+gap or d[2]<a[2]-gap:
                continue
            if key(i)!=key(j) and (ta.overlap(tb) or near(pa,tb) or near(pb,ta)):
                parent[key(j)] = key(i)
    counts = Counter(key(i) for i in range(len(items)))
    assert len(counts)==1, [(n,items[i][-1]) for i,n in counts.items()]
    return dict(contactGroups=len(counts),fitToleranceMM=gap,attachedObjects=len(items))


def travel():
    controls = scene.objects
    demo = controls['01 • Recorrido']
    base = controls['Base • plinth']
    fixed = base.matrix_world.copy()
    extrema = []
    overlaps = []
    compression = []
    angles = []
    error = []
    initial = [o.matrix_world.copy() for o in parts]
    for frame in range(1,194):
        scene.frame_set(frame)
        angles.append(demo.rotation_euler.z*180/3.14159265359)
        assert base.matrix_world == fixed
        for label in 'LR':
            prefix = 'Piston '+label+' • '
            foot = position(prefix+'foot')
            joint = position(prefix+'socket')
            boot,rod,barrel = controls[prefix+'foot']['limits_mm']
            axis = joint-foot
            extrema.append(axis.length)
            overlaps.append(rod+barrel-axis.length)
            compression.append(axis.length-barrel-boot)
            assert (position(prefix+'rod')-foot).length<.01
            assert (position(prefix+'barrel')-joint).length<.01
            for part in ('polished ram','barrel shell'):
                obj = controls[prefix+part]
                loc,q,stretch = obj.matrix_world.decompose()
                assert (stretch-Vector((1,1,1))).length<.00001
                # Test alignment using the actual rigid part, not just its guide.
                direction = q @ (obj.data.vertices[48 if part=='polished ram' else 56].co
                                 -obj.data.vertices[0].co)
                if part=='barrel shell':
                    # The barrel has a taper. Differences in the centreline
                    # of the first two rings give the longitudinal axis.
                    vertices = obj.data.vertices
                    direction = q @ ((vertices[56].co+vertices[84].co)
                                     -(vertices[0].co+vertices[28].co))
                error.append((axis.normalized()-direction.normalized()).length*axis.length)
    assert min(angles)<-22 and max(angles)>22
    assert min(overlaps)>15 and min(compression)>14 and max(error)<.03
    assert all(o.matrix_world==m for o,m in zip(parts,initial))
    scene.frame_set(1)
    return dict(frames=scene.frame_end,fps=scene.render.fps,seamless=True,
                yawDeg=[round(min(angles),2),round(max(angles),2)],
                pinDistanceMM=[round(min(extrema),2),round(max(extrema),2)],
                minRodEngagementMM=round(min(overlaps),2),minExposedRodMM=round(min(compression),2),
                axisErrorMM=round(max(error),5))


def outfit():
    """Test the dressed copy independently, in the frame of the head."""
    import numpy as np

    head = scene.objects['01 • Recorrido']
    hood = scene.objects['Hood • frame']
    assert scene.objects['00 • Girar cabeza'].parent==scene.objects['Portrait • stance']
    assert not bpy.data.libraries
    assert not any(i.source in ('FILE','SEQUENCE','TILED','MOVIE') for i in bpy.data.images)
    assert not any(o.data.uv_layers for o in parts if o.parent==head and o.type=='MESH')
    counts = Counter(o.get('outfit') for o in parts)
    assert counts['Hood']==66 and counts['Mantle']==119
    cage = scene.objects['Hood • shoulder falloff']
    assert all((o.modifiers[-1].type=='LATTICE' and o.modifiers[-1].object==cage)
               for o in parts if o.get('outfit')=='Hood')
    assert abs(hood.constraints[0].influence-.79)<.001
    assert all(scene.objects.get(n) for n in ('Harness · shoulder tape','Shoulder · shell',
                                               'Shoulder · far shell','Mantle · folded lining'))
    scene.frame_set(1)
    inv = head.matrix_world.inverted()
    points,faces,panels = [],[],[]
    names = ('Hood · ripstop outer','Hood · facing','Hood · nape lining',
             'Hood · rolled canvas','Mantle · folded lining')

    def transform(matrix,p):
        return p @ np.asarray(matrix.to_3x3()).T + np.asarray(matrix.translation)

    for obj in parts:
        if obj.parent!=head and obj.name not in names:
            continue
        ev = obj.evaluated_get(dg)
        data = ev.to_mesh()
        data.calc_loop_triangles()
        vertices = np.empty((len(data.vertices),3),dtype=np.float32)
        triangles = np.empty((len(data.loop_triangles),3),dtype=np.int32)
        data.vertices.foreach_get('co',vertices.ravel())
        data.loop_triangles.foreach_get('vertices',triangles.ravel())
        if obj.parent==head:
            faces.extend((triangles+len(points)).tolist())
            points.extend(transform(inv @ ev.matrix_world,vertices).tolist())
        else:
            panels.append((obj,vertices,triangles.tolist()))
        ev.to_mesh_clear()
    assert len(panels)==len(names)
    rigid = BVHTree.FromPolygons(points,faces,all_triangles=True)
    del points,faces
    samples = (1,24,39,55,68,78,89,103,121,138,150,166,184)
    minimum = .05
    motion = []
    for frame in samples:
        scene.frame_set(frame)
        inv = head.matrix_world.inverted()
        assert (head.matrix_world.translation-hood.matrix_world.translation).length < 1.e-6
        for obj,vertices,triangles in panels:
            ev = obj.evaluated_get(dg)
            mesh = ev.to_mesh()
            moving = np.empty_like(vertices)
            mesh.vertices.foreach_get('co',moving.ravel())
            ev.to_mesh_clear()
            if obj.name=='Hood · ripstop outer':
                distance = np.linalg.norm(moving-vertices,axis=1)*1000
                height = transform(obj.matrix_world,vertices)[:,2]
                assert distance[height<-.39].max()<.001
                motion.append(float(distance[height>.193].max()))
            coords = transform(inv @ obj.matrix_world,moving)
            lining = BVHTree.FromPolygons(coords.tolist(),triangles,all_triangles=True)
            # Full triangle intersection test. The distance is a separate
            # diagnostic sampled at regular intervals, not an exact bound.
            assert not rigid.overlap(lining), (frame,obj.name)
            for v in coords[::9]:
                hit = rigid.find_nearest(Vector(v),minimum)
                if hit[0] is not None:
                    minimum = min(minimum,hit[3])
    scene.frame_set(1)
    assert minimum > .007 and max(motion)>38., (minimum,max(motion))
    return dict(assembly=scene['assembly_hash'],garment=scene['garment_hash'],
                hoodObjects=counts['Hood'],collarAndShoulders=counts['Mantle'],
                sampledFrames=list(samples),testedPanels=list(names),intersections=0,
                sampledClearanceMM=round(minimum*1000,2),maxCrownTravelMM=round(max(motion),2))


summary = {'sourceSHA256':sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()}
checks = (outfit,travel) if scene.get('field') else (independence,morphology,topology,attachment,travel)
for test in checks:
    summary[test.__name__] = test()
    print(test.__name__,summary[test.__name__],flush=True)
if options.report:
    options.report.write_text(json.dumps(summary,indent=2,ensure_ascii=False)+'\n')
