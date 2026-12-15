"""Check the finished V5 in Blender, independently of the WebGL proxy.

blender -b assets/sentinel-study/v5/sentinel-v5.blend --python-exit-code 1 \
    -P scripts/audit-sentinel-v5.py [-- --report /tmp/v5.json]
"""
import json
import sys
from collections import Counter
from math import hypot
from pathlib import Path

import bpy
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

scene=bpy.context.scene
assert bpy.app.background and scene.get('sentinel_v5')
scene.frame_set(1)
assert not bpy.data.libraries
assert not any(n.type=='TEX_IMAGE' for m in bpy.data.materials if m.node_tree
               for n in m.node_tree.nodes)
camera=scene.camera
objects=scene.objects
head=objects['Head · rest pose']
camera_width,camera_height=1472,1840


def projected(p):
    q=world_to_camera_view(scene,camera,p)
    return 1000+(q.x-.5)*camera_width,850+(.5-q.y)*camera_height


# Mark centres in the 2,000 × 1,500 construction view. Measure in 3D and
# project back into it; do not compare a screen overlay with itself.
features={
    'Optical meniscus': (888,643,9),
    'Aux · dome': (637,690,8),
    'Iris · warm return': (909,643,8),
    'Return · center': (646,692,8),
    'Stereo · far · window': (576,640,7),
    'Stereo · near · window': (978,574,8),
    'Under cheek · window': (1017,876,7),
    'Bridge · stepped grille': (721,594,11),
    'Bridge · hinge': (737,702,8),
    'Cheek · zygomatic': (1090,716,15),
    'Chin · armour': (836,1114,19),
}
checks={}
errors=[]
for name,(x,y,limit) in features.items():
    obj=objects[name]
    p=obj.matrix_world @ (sum(map(Vector,obj.bound_box),Vector())/8)
    u,v=projected(p)
    error=hypot(u-x,v-y)
    checks[name]={'projected':[round(u,2),round(v,2)],'delta_px':round(error,2)}
    if error>limit:
        errors.append(f'{name} off registration by {error:.1f} px (max {limit})')

# Verify order and optical clearance on the actual evaluated model. Clipped
# wires and the substrate are both legitimate at either grille sample.
rays=[
    (882,646,'Optical meniscus'), (636,689,'Aux · dome'),
    (727,591,'Bridge · woven|Bridge · shadow'),
    (733,671,'Bridge · riser'), (735,703,'Bridge · hinge|Cap|Countersink|Socket'),
    (732,750,'Bridge · nose'), (801,754,'Bridge · near facet|Transfer'),
    (907,789,'Bridge · lateral wing'), (665,831,'Bridge · sun cheek'),
    (749,823,'Muzzle · latch|Muzzle · slot'), (767,864,'Muzzle · top break'),
    (792,921,'Transfer|Muzzle · throat'), (797,985,'Vent · woven|Vent · shadow'),
    (870,910,'Muzzle · right casting|Muzzle · bearing|Muzzle · key|Muzzle · recess'),
    (877,924,'Muzzle · hex|Muzzle · lock|Muzzle · socket'),
    (718,944,'Muzzle · key bezel'), (721,943,'Muzzle · hex|Muzzle · lock|Muzzle · socket'),
    (823,857,'Socket|Cap|Counter'),
    (590,801,'Cheek · far|Transfer'), (621,803,'Cheek · hinge|Cheek · band'),
    (668,942,'Cheek · far · housing'), (975,1104,'Jaw · ramus|Counter|Socket|Cap'),
    (825,1083,'Chin · armour'), (827,1137,'Chin · bumper'),
    (1017,875,'Under cheek · window'), (1100,706,'Cheek · zygomatic'),
    (983,1048,'Jaw · ramus|Transfer'),
]
deps=bpy.context.evaluated_depsgraph_get()
def trace(u,v):
    x=(u-1000)/camera_width
    z=(850-v)/camera_width
    ray=camera.matrix_world.to_3x3() @ Vector((x,z,-camera.data.lens/camera.data.sensor_width))
    hit,location,_,_,obj,_=scene.ray_cast(deps,camera.location,ray.normalized())
    if not hit:
        return 'empty',None
    return obj.name,-location.y*1000


visible={}
for u,v,expected in rays:
    name,_=trace(u,v)
    visible[f'{u},{v}']=name
    if not name.startswith(tuple(expected.split('|'))):
        errors.append(f'{u},{v}: expected {expected}; found {name}')

# Depth is the user's most important discriminator. Measure the raised
# centre against both cheeks, the two slopes of the upper fold, and the
# mesh against the *local* rim, at the same height in the photograph.
def depth(u,v):
    return trace(u,v)[1]


relief={
    'ridgeOverLatch':depth(763,877)-depth(754,822),
    'ridgeOverSerial':depth(763,877)-depth(777,920),
    'ridgeOverFarCheek':depth(774,917)-depth(713,917),
    'ridgeOverNearCheek':depth(774,917)-depth(870,917),
    'grilleBehindRim':(depth(749,972)+depth(845,972))*.5-depth(797,972),
}
limits={'ridgeOverLatch':20,'ridgeOverSerial':4,'ridgeOverFarCheek':29,
        'ridgeOverNearCheek':29,'grilleBehindRim':10}
for feature,value in relief.items():
    if value<limits[feature]:
        errors.append(f'{feature} too shallow ({value:.1f} mm)')
    relief[feature]=round(value,2)

# Reject open/tool-cut faces or cracks around the ports.
die_count=0
for part in head.children_recursive:
    if 'stock_mm' not in part and 'relief_mm' not in part:
        continue
    die_count+=1
    bm=bmesh.new()
    bm.from_mesh(part.data)
    if not all(e.is_manifold and e.is_contiguous for e in bm.edges):
        errors.append(part.name+': non-manifold plate')
    if bm.calc_volume(signed=True)<=0:
        errors.append(part.name+': reversed stock')
    bm.faces.ensure_lookup_table()
    tree=BVHTree.FromBMesh(bm)
    crossed=[(i,j) for i,j in tree.overlap(tree)
             if i<j and set(bm.faces[i].verts).isdisjoint(bm.faces[j].verts)]
    if crossed:
        errors.append(f'{part.name}: {len(crossed)} crossing side walls')
    bm.free()
assert die_count>=35
assert len(objects['Hood · ripstop outer'].data.vertices)==257*149
assert len(objects['Mantle · bias wrap'].data.vertices)%300==0
assert sum(p.name.startswith('Filter · fin') for p in head.children_recursive)==3
# Exercise the actual constraints, including the opposing shoulder lean.
# An extended shaft must overlap the gland; a compressed one must stop
# before hitting the boot. Damped Track must never stretch the metal.
shoulder=objects['Shoulders · rest pose']
rest=[o.matrix_world.copy() for o in (head,shoulder)]
stroke={side:[] for side in 'LR'}
def rotate(obj,yaw,pitch,roll):
    rot=Matrix.Rotation(-roll,3,'Y') @ Matrix.Rotation(-pitch,3,'X') @ Matrix.Rotation(yaw,3,'Z')
    obj.rotation_euler=rot.to_euler()


def measure(side):
    name='Damper '+side+' · '
    def world(label):
        return objects[name+label].evaluated_get(deps).matrix_world
    lo,hi=world('foot').translation,world('socket').translation
    for label,anchor in [('rod',lo),('casing',hi)]:
        m=world(label)
        assert (m.translation-anchor).length<1e-6
        assert (m.col[2].xyz-(hi-lo).normalized()).length<1e-5
        assert (m.to_scale()-Vector((1,1,1))).length<1e-5
    return (hi-lo).length


lengths={side:measure(side) for side in 'LR'}
for yaw in (-.18,0,.22):
    for pitch in (-.14,0,.14):
        for roll in (-.087,0,.058):
            rotate(head,yaw,pitch,roll)
            rotate(shoulder,.18*yaw,.14*pitch,-.38*roll)
            bpy.context.view_layer.update()
            for side in 'LR':
                delta=measure(side)-lengths[side]
                boot,gland,tip=objects['Damper '+side+' · foot']['travel']
                assert boot+.003<gland+delta<tip-.01, (side,delta)
                stroke[side].append(1000*delta)
for o,m in zip((head,shoulder),rest):
    o.matrix_world=m
bpy.context.view_layer.update()
travel={k:[round(min(v),2),round(max(v),2)] for k,v in stroke.items()}
# Inspect playback, not just the limits imposed above. Validate every
# frame, including the duplicate terminal key just outside the loop.
assert (scene.frame_start,scene.frame_end,scene.render.fps)==(1,192,24)
tracks=[head,shoulder,objects['Hood · follow'],camera]
scene.frame_set(1)
initial=[o.matrix_world.copy() for o in tracks]
motion={o.name:0. for o in tracks}
playback={k:[] for k in lengths}
for frame in range(1,scene.frame_end+2):
    scene.frame_set(frame)
    for side,length in lengths.items():
        delta=measure(side)-length
        boot,gland,tip=objects['Damper '+side+' · foot']['travel']
        assert boot+.003<gland+delta<tip-.01, (frame,side,delta)
        playback[side].append(delta*1000)
    for obj,first in zip(tracks,initial):
        pose=first.inverted() @ obj.matrix_world
        angle=pose.to_quaternion().angle
        motion[obj.name]=max(motion[obj.name],angle)
        if frame==scene.frame_end+1:
            assert angle<1e-4 and pose.translation.length<1e-5, obj.name
assert all(a>.02 for a in motion.values())
assert all(min(v)<-5 and max(v)>5 for v in playback.values())
scene.frame_set(1)
loop={'frames':scene.frame_end,'fps':scene.render.fps,
      'travel_mm':{k:[round(min(v),2),round(max(v),2)] for k,v in playback.items()}}
counts=Counter(o.type for o in scene.objects)
report={'camera':'2000 x 1500','model':dict(counts),'closedStampings':die_count,
        'landmarks':checks,'relief_mm':relief,'pistonTravel_mm':travel,'loop':loop,
        'visible':visible,'errors':errors}
print(json.dumps(report,ensure_ascii=False),flush=True)
if '--report' in sys.argv:
    path=Path(sys.argv[sys.argv.index('--report')+1])
    path.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
if errors:
    raise ValueError('; '.join(errors))
print('V5 geometry and registration passed')
