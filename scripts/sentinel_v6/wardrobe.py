"""Transport for the original V5 pattern fitted to the rigid V6 portrait.

The thread coordinates follow each piece of cloth. The membrane coordinates
follow the shared 33×17 simulation, including the rolled edge and eyelets.
Neither is derived from the view or sampled from a photograph.
"""
from math import atan, degrees

from mathutils import Vector
from mathutils.kdtree import KDTree
import numpy as np


def include(obj):
    # Individual strands below the presentation pixel pitch are represented
    # by the textile shader. Keep the laces, binding and entire saddle stitch.
    return obj.get('outfit') and 'short nap' not in obj.name and ' · braid' not in obj.name


def pattern(scene,convert,folder):
    shell = scene.objects['Hood · ripstop outer']
    grid = shell.data.vertices
    assert len(grid)==257*149
    tree = KDTree(len(grid))
    points = []
    for v in grid:
        p = shell.matrix_world @ v.co
        points.append(tuple(p))
        tree.insert(convert @ p,v.index)
    tree.balance()
    # The V6 is taken in at both temples. Sharing the topology is fine,
    # sharing the old vertex positions would stretch it back on NeDO start.
    controls = [points[round(j*148/16)*257+i*8] for j in range(17) for i in range(33)]
    np.asarray(controls,dtype='<f4').tofile(folder/'pattern.bin')
    return tree


def coordinates(o,geo,vertices,order,tree):
    weave = np.zeros((len(order),2),np.float32)
    if 'Cut' in geo.uv_layers:
        geo.uv_layers['Cut'].data.foreach_get('uv',weave.ravel())
        assert weave.min()>=0. and weave.max()<=4.
    if o['outfit']=='Mantle':
        seam = np.zeros_like(weave)
    elif o.name=='Hood · ripstop outer':
        seam = weave/[2.34,1.]
    else:
        # All details on the hem move with the panel underneath, including
        # the returns of the seam on the dark side of the opening.
        index = np.fromiter((tree.find(Vector(p))[1] for p in vertices),np.int32)
        seam = np.column_stack(((index%257)/256,(index//257)/148))[order]
    return np.column_stack((weave*.25,seam)).astype(np.float32)


def sunlight(bvh,vertices):
    """Low sun through the opening; never bake the court or the eye colour."""
    rays = [Vector((x,y,1.)).normalized() for x,y in
            ((-1.54,.83),(-1.38,.92),(-1.63,.71),(-1.43,.69),(-1.61,1.))]
    result = np.zeros(len(vertices),dtype=np.float32)
    probe = bvh.ray_cast
    for i,v in enumerate(vertices):
        n = Vector(v[3:6])
        p = Vector(v[:3])+n*.00086
        result[i] = sum(probe(p,d,1.22)[0] is None for d in rays)/len(rays)
    return result


def metadata(scene,convert):
    pose = scene.objects['Portrait • stance'].matrix_world
    q = pose.to_quaternion()
    camera = scene.camera
    a = scene.render.resolution_x/scene.render.resolution_y
    return dict(assembly=scene['assembly_hash'],tailor=scene['garment_hash'],
                position=list(convert @ pose.translation),rotation=[q.x,q.z,-q.y,q.w],
                eye=list(convert @ camera.location),
                fov=degrees(2*atan(camera.data.sensor_width/(2*a*camera.data.lens))),
                follow=scene.objects['Hood • frame'].constraints[0].influence)
