"""Export the window portrait for its limited-angle, interactive WebGL rig.

blender -b assets/sentinel-study/face-study/sentinel-e.blend --python-exit-code 1 \
  -P scripts/light-sentinel-v4.py -P scripts/export-sentinel-live.py -- --setup-only --optix
blender -b assets/sentinel-study/v4/sentinel-v4-window.blend --python-exit-code 1 \
  -P scripts/export-sentinel-live.py -- --optix
blender -b assets/sentinel-study/v5/sentinel-v5.blend --python-exit-code 1 \
  -P scripts/export-sentinel-live.py -- --optix
Use --geometry-only or --plates-only for independent iteration.
Add --out DIR to stage the files, or --plates-only --only poster --out DIR
to render the E still with the same materials but without overscan.
"""
import json
import sys
import struct
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

assert bpy.app.background
scene = bpy.context.scene
camera = scene.camera
assert camera.name == 'Camera · West window'
out = Path(__file__).resolve().parents[1] / 'public/studies/sentinel/live'
face_e = 'Forehead · rolled edge' in scene.objects
field = scene.get('sentinel_field', False)
v5 = scene.get('sentinel_v5', False)
if v5:
    # Manual inspection can leave the editable file on an animated pose.
    # Derive every plate, socket and rest transform from the same neutral key.
    scene.frame_set(1)
articulated = face_e or v5
if articulated:
    out /= 'v5' if v5 else 'field' if field else 'e'
if '--out' in sys.argv:
    out = Path(sys.argv[sys.argv.index('--out')+1])
out.mkdir(parents=True, exist_ok=True)
overscan = 1.16
pivot = Vector((0., .025, -.222))
# Expose surfaces hidden in the rest pose. Match the two extreme rotations
# in the browser, keeping the lights fixed and only rendering a small crop.
right = camera.matrix_world.col[0].xyz
right.z = 0.
details = {
    'cheek': ('head', Matrix.Rotation(.22, 4, 'Z'), (.2, .6, .2, .8)),
    'crown': ('hood', Matrix.Rotation(.14, 4, right.normalized()), (.1, .9, .7, .9)),
} if articulated else {}
if v5:
    details['cheek'] = ('head', Matrix.Rotation(.325, 4, 'Z'), (.19, .59, .24, .84))
    # A reverse view is needed for the steep wall of the new respirator.
    # The lifted hood rolls its far seam outward at the end of the orbit.
    details['flank'] = ('head', Matrix.Rotation(-.296, 4, 'Z'), (.22, .65, .27, .73))
    crown = Matrix.Rotation(.154, 4, right.normalized()) @ Matrix.Rotation(.293, 4, 'Z')
    details['crown'] = ('hood', crown, (.10, .86, .23, .92))
objects = [obj for obj in scene.objects if obj.type in ('MESH', 'CURVE')]
head_parts = set(scene.objects['Head · rest pose'].children_recursive)
fins = sorted((o for o in head_parts if o.name.startswith('Filter · fin')),
              key=lambda o: o.matrix_world.translation.z, reverse=True)


def turn(rotation):
    return Matrix.Translation(pivot) @ rotation @ Matrix.Translation(-pivot)


def layer(obj):
    # Leave the dark recess and its shadows on both plates, not fixed blades.
    if obj in fins:
        return 'fins'
    if v5 and 'actuator' in obj:
        return 'pistons'
    # The E mandible and temples share collection numbers with the torso.
    if obj in head_parts:
        return 'head'
    if v5 and obj.users_collection[0].name.startswith('08h'):
        return 'hood'
    group = obj.users_collection[0].name[:2]
    if group == '08':
        if obj.name.startswith(('Hood', 'Bound face', 'Parallel welt', 'Dart', 'Hem', 'Nap')):
            return 'hood'
        return 'collar'
    if group in ('05','06'):
        return 'body'
    if group == '11':
        return 'window'
    return 'head'


def bake():
    # Keep all secondary rays, shadows and indirect lighting from the actual set.
    # The portrait is never just cut up: the hidden areas need their own shading.
    if '--optix' in sys.argv:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type='OPTIX'
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use = d.type == 'OPTIX'
        scene.cycles.device='GPU'
    else:
        scene.cycles.device='CPU'
    visible = {o:o.visible_camera for o in objects}
    home = camera.matrix_world.copy()
    r = scene.render
    r.image_settings.file_format = 'WEBP'
    only = sys.argv[sys.argv.index('--only')+1] if '--only' in sys.argv else None
    # Name, percentage of 1600 × 2000, Cycles samples and WebP quality.
    crops = {}
    if face_e:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from sentinel_v4.finish import portrait_detail
        if not scene.get('sentinel_portrait_detail'):
            portrait_detail()
            scene['sentinel_portrait_detail'] = True
        if field and '--save-field' in sys.argv:
            target = Path(__file__).resolve().parents[1] / 'assets/sentinel-study/face-study/sentinel-field.blend'
            bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True, copy=True)
    if articulated:
        if only == 'poster' or ((field or v5) and not only):
            r.filter_size = 1.1
            r.image_settings.quality = 91
            r.filepath = str(out / ('poster.webp' if field or v5 else 'e-window.webp'))
            bpy.ops.render.render(write_still=True)
            if only:
                return
        # Trim transparent margins instead of uploading larger full frames.
        edition = 'v5' if v5 else 'v4'
        config = Path(__file__).resolve().parents[1] / 'assets/sentinel-study' / edition / 'plate-crops.json'
        crops = json.loads(config.read_text())
    if v5:
        # The V5 portrait has a wider cowl and a smaller pair of lenses. Spend
        # texels on the hardware, not on the out-of-focus concrete behind it.
        shots = [('head',150,72,96), ('hood',105,46,94), ('collar',80,38,91),
                 ('cheek',100,44,93), ('flank',84,44,93), ('crown',66,42,94),
                 ('body',55,34,95), ('pistons',100,48,96), ('window',38,24,93)]
    else:
        # The raised field hood needs a taller crop, not more decoded texels.
        shots = [('head',140,52,94), ('hood',100,36,92), ('collar',80,28,88),
                 ('cheek',100,38,89), ('crown',100,32,88)] if face_e else [
                 ('head',90,28,94), ('hood',75,18,94), ('collar',65,15,94)]
        shots += [('body',50,14,94), ('window',45,10,94)]
    camera.data.lens /= overscan
    original_filter = r.filter_size
    for name,percent,samples,quality in shots:
        if only and name != only:
            continue
        subject = name
        camera.matrix_world = home
        r.image_settings.quality = quality
        bounds = crops.get(name)
        if name in details:
            subject, rotation, bounds = details[name]
            camera.matrix_world = turn(rotation).inverted() @ home
        r.use_border = r.use_crop_to_border = bounds is not None
        r.filter_size = 1.1 if bounds else original_filter
        if bounds:
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = bounds
        for o in objects:
            o.visible_camera = visible[o] and layer(o)==subject and o.name!='Dust in light'
        # The optical assembly was designed for a shallow depth of field.
        # Keep its DOF in the environment but not on moving mesh boundaries.
        camera.data.dof.use_dof = name=='window'
        scene.render.film_transparent = name!='window'
        scene.render.image_settings.color_mode = 'RGBA' if name!='window' else 'RGB'
        scene.render.resolution_percentage = percent
        scene.cycles.samples = samples
        scene.render.filepath = str(out/f'{name}.webp')
        bpy.ops.render.render(write_still=True)
        print('Baked',name,flush=True)
    camera.matrix_world = home
    camera.data.lens *= overscan
    r.filter_size = original_filter
    r.use_border = r.use_crop_to_border = False
    bpy.context.view_layer.update()


if '--geometry-only' not in sys.argv and '--pattern-only' not in sys.argv:
    bake()


def receiver(obj):
    """Keep the silhouettes and the glass, not interior baffles and screw threads."""
    if v5:
        return obj.get('carrier', False)
    if obj.type!='MESH' and not obj.name.startswith(('Bound face','Rolled cowl')):
        return False
    if layer(obj)=='head':
        if face_e:
            # Keep every shaped plate plus the larger housings under the seams.
            return 'stock_mm' in obj or max(obj.dimensions) > .04
        return obj.name.startswith(('Starboard','Port ·','Under eye','Jaw ·','Raised brow',
            'Magnesium','Crown','Cranial pan','Temporal','Lower carriage','Mandibular',
            'Ceramic ramus','Hinge ·','Audio ·','Shaped','Optical meniscus',
            'Cartridge barrel','Front mounting','Service retaining','Aux · dome',
            'Aux · cap','Aux · sleeve','Bayonet shoulder','Index rim'))
    if layer(obj)=='body':
        return max(obj.dimensions)>.039 or obj.name.startswith(('Harness','Extensor'))
    return layer(obj) in ('hood','collar')


def export_pattern(fabric):
    # Match the displacement texture, v = 0 along the visible front welting.
    # Use a single layer: no solidify, piping, loose fibres or shared seams.
    with (out/'pattern.bin').open('wb') as pattern:
        for j in range(17):
            for i in range(33):
                v = fabric.data.vertices[round(j*148/16)*257 + i*8]
                pattern.write(struct.pack('<3f', *(fabric.matrix_world @ v.co)))


def optic(iris, glass):
    """Project the two centres into the overscanned plate (UV origin at bottom left)."""
    from bpy_extras.object_utils import world_to_camera_view

    def centre(name):
        obj = scene.objects[name]
        # Ring origins are on the cartridge axis, not at the depth of the iris.
        point = obj.matrix_world @ (sum(map(Vector, obj.bound_box), Vector()) / 8)
        ndc = world_to_camera_view(scene, camera, point)
        return Vector([.5 + (u - .5) / overscan for u in ndc.xy])

    lens = centre(glass)
    # E's meniscus shortens the apparent offset by 10%. The deeper V5
    # element enlarges it by 5.5%, measured against both Cycles returns.
    pupil = centre(iris).lerp(lens, -.055 if v5 else .10)
    return [*pupil, *lens]


def export_fins(head):
    """Three rigid leaves on a single draw. Keep the authored rounded outlines."""
    assert len(fins) == 3
    vertices, faces, values = [], [], []
    for index, fin in enumerate(fins):
        # Use the front sheet, not the 4.5 mm solid backing of the static model.
        # Seat it on a straight top pin so it can swing clear of the recess.
        mesh = fin.data
        start = len(vertices)
        width = max(v.co.x for v in mesh.vertices)
        top = max(v.co.z for v in mesh.vertices)
        for v in mesh.vertices:
            p = v.co.copy()
            span = p.x / width
            p.y = 0.
            # The simplified cassette no longer occludes the 3 mm hidden
            # behind the far jamb. Trim that end, keeping the near pin fixed.
            p.x += .0015 * (1 - span)
            vertices.append(fin.matrix_world @ p)
            values.extend((index, span, top - p.z))
        faces.extend(tuple(start + i for i in t.vertices) for t in mesh.loop_triangles)
    frame = fins[0].matrix_world.to_3x3().normalized()
    head['finUp'] = list(frame.col[2])
    head['finFront'] = list(-frame.col[1])
    data = bpy.data.meshes.new('web_fins')
    data.from_pydata(vertices, [], faces)
    data.update()
    blade = data.attributes.new('_blade', 'FLOAT_VECTOR', 'POINT')
    blade.data.foreach_set('vector', values)
    assembly = bpy.data.objects.new('fins', data)
    scene.collection.objects.link(assembly)
    return assembly


def bake_cowl(rig):
    """Bake hem freedom and the change in skylight visible past the hood/head."""
    from mathutils.bvhtree import BVHTree
    from mathutils.kdtree import KDTree

    # The last ring of the wrapped sewing pattern is the rolled upper edge.
    # A spatial falloff also binds the facing, pull tab and piping to that edge.
    wrap = scene.objects['Mantle · bias wrap']
    rim = KDTree(300)
    for i, v in enumerate(wrap.data.vertices[-300:]):
        rim.insert(wrap.matrix_world @ v.co, i)
    rim.balance()

    def ramp(a, b, value):
        t = min(1., max(0., (value - a)/(b - a)))
        return t*t*(3 - 2*t)

    collar = rig['collar'].data
    flex = [1 - ramp(.016, .165, rim.find(v.co)[2]) for v in collar.vertices]
    # Sample the actual rectangular sky fill. Only the moving occluders
    # matter: the Cycles plate already includes the rest pose and its shadows.
    sky = scene.objects['Sky portal']
    samples = [sky.matrix_world @ Vector((((i+.5)/4-.5)*sky.data.size,
                                         ((j+.5)/8-.5)*sky.data.size_y, 0))
               for i in range(4) for j in range(8)]

    def visibility(yaw):
        head = turn(Matrix.Rotation(yaw, 4, 'Z'))
        shoulder = turn(Matrix.Rotation(yaw*.18, 4, 'Z'))
        points, faces = [], []
        for part in ('head', 'hood'):
            mesh = rig[part].data
            start = len(points)
            for v in mesh.vertices:
                p = head @ v.co
                if part == 'hood':
                    follow = .62 if v5 else 1.
                    p = (shoulder @ v.co).lerp(p, follow*ramp(-.375, -.095, v.co.z))
                points.append(p)
            faces.extend(tuple(start + i for i in f.vertices) for f in mesh.polygons)
        shell = BVHTree.FromPolygons(points, faces, all_triangles=True)
        for v in collar.vertices:
            p = shoulder @ v.co
            hits = sum(shell.ray_cast(p, (q-p).normalized(), (q-p).length)[0] is not None
                       for q in samples)
            yield 1 - hits / len(samples)

    # A signed difference, not a second AO pass. At yaw zero the response
    # is exactly zero, preserving the original render pixel for pixel.
    data = []
    for w, rest, left, right_light in zip(flex, visibility(0), visibility(-.18), visibility(.22)):
        data.extend((w, left - rest, right_light - rest))
    field = collar.attributes.new('_cowl', 'FLOAT_VECTOR', 'POINT')
    field.data.foreach_set('vector', data)


def geometry():
    from mathutils.bvhtree import BVHTree
    from mathutils.kdtree import KDTree
    # The pattern coordinates are shared by both sides of the hem and the
    # piped trim. Transfer them from the rest grid after simplifying the shell.
    fabric = scene.objects['Hood · ripstop outer']
    assert len(fabric.data.vertices)==257*149
    export_pattern(fabric)
    if '--pattern-only' in sys.argv:
        return
    tree = KDTree(len(fabric.data.vertices))
    for v in fabric.data.vertices:
        tree.insert(fabric.matrix_world @ v.co,v.index)
    tree.balance()

    bpy.ops.object.select_all(action='DESELECT')
    rig = {}
    deps = bpy.context.evaluated_depsgraph_get()
    hood_budget = 40000 if articulated else 20000
    budgets = [('head',36000 if v5 else 30000),('body',14000),
               ('hood',hood_budget),('collar',16000 if v5 else 13000)]
    if v5:
        budgets.append(('pistons',5400))
    for name,budget in budgets:
        vertices,triangles = [],[]
        drives,exterior=[],[]
        for obj in objects:
            if layer(obj)!=name or not receiver(obj):
                continue
            ev = obj.evaluated_get(deps)
            me = ev.to_mesh()
            start = len(vertices)
            if name=='hood' and v5:
                # The material, not the orientation in screen space, tells
                # outside canvas from the felt visible below the brim.
                lining={i for i,mat in enumerate(me.materials)
                        if mat and mat.name=='V5 · Felt lining'}
                fabric=[1.]*len(me.vertices)
                if lining:
                    for face in me.polygons:
                        if face.material_index in lining:
                            for index in face.vertices:
                                fabric[index]=0.
                exterior.extend(fabric)
            if name=='pistons':
                # Each connected metal part is rigid. IDs 0/1 and 2/3 are
                # the L/R shoe and barrel; +4 tags the polished sliding rod.
                index=obj['actuator']+(4 if obj.get('chrome') else 0)
                drives.extend([index]*len(me.vertices))
            vertices.extend(ev.matrix_world @ v.co for v in me.vertices)
            triangles.extend(tuple(start+i for i in t.vertices) for t in me.loop_triangles)
            ev.to_mesh_clear()
        data = bpy.data.meshes.new('web_'+name)
        data.from_pydata(vertices,[],triangles)
        data.update()
        if exterior:
            field=data.attributes.new('_outside','FLOAT','POINT')
            field.data.foreach_set('value',exterior)
        if drives:
            field=data.attributes.new('_drive','FLOAT','POINT')
            field.data.foreach_set('value',drives)
        o = bpy.data.objects.new(name,data)
        scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active=o
        dec = o.modifiers.new('Web budget','DECIMATE')
        dec.ratio = min(1,budget/len(triangles))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)
        # Collapsing detailed hardware can leave coincident faces.
        o.data.validate()
        print(name,len(triangles),'->',len(o.data.polygons),flush=True)
        if drives:
            ids=o.data.attributes['_drive']
            # Collapse interpolates floats even within a constant island.
            # Snap back to the discrete ID before indexing the matrix array.
            for item in ids.data:
                joint=round(item.value)
                assert abs(item.value-joint)<.001, item.value
                item.value=joint
            assert set(v.value for v in ids.data)=={0,1,2,3,4,6}, set(v.value for v in ids.data)
            assert all(len({ids.data[i].value for i in poly.vertices})==1 for poly in o.data.polygons)
            for side in 'LR':
                foot=scene.objects['Damper '+side+' · foot']
                socket=scene.objects['Damper '+side+' · socket']
                o['foot'+side]=list(foot.matrix_world.translation)
                o['socket'+side]=list(socket.matrix_world.translation)
                o['travel']=list(foot['travel'])
        if name=='hood':
            coords = []
            for v in o.data.vertices:
                _,idx,_ = tree.find(v.co)
                coords.append(((idx%257)/256, 1-(idx//257)/148))
            uv = o.data.uv_layers.new(name="Wind")
            uv.data.foreach_set('uv',[x for loop in o.data.loops for x in coords[loop.vertex_index]])
            # A camera projection must not cast the sunlit crown onto the
            # hidden inner lining when a nod exposes it. Store the excess
            # ray length behind the first fabric hit, in metres.
            origin = camera.matrix_world.translation
            hull = BVHTree.FromPolygons([v.co for v in o.data.vertices],
                                        [p.vertices[:] for p in o.data.polygons])
            depths = []
            for v in o.data.vertices:
                ray = v.co - origin
                hit = hull.ray_cast(origin, ray.normalized())[3]
                depths.append(max(0., ray.length-hit) if hit is not None else 0.)
            occlusion = o.data.attributes.new('_shelter', 'FLOAT', 'POINT')
            occlusion.data.foreach_set('value', depths)
        rig[name]=o
    if articulated:
        bake_cowl(rig)
        rig['fins'] = export_fins(rig['head'])
    for o in rig.values():
        o.select_set(True)
    # Keep authored Z-up axes: all vertices, pivots and the camera matrix share
    # one coordinate system and are in metres. No textures or material graph.
    def column_major(mat):
        return [float(v) for col in mat.transposed() for v in col]
    head=rig['head']
    view = camera.matrix_world.inverted()
    projection = camera.calc_matrix_camera(deps,x=1600,y=2000)
    head['view'] = column_major(view)
    head['projection'] = column_major(projection)
    head['overscan'] = overscan
    head['pivot'] = list(pivot)
    if articulated:
        head['primaryOptic'] = optic('Iris · warm return', 'Optical meniscus')
        head['secondaryOptic'] = optic('Return · center', 'Aux · dome')
    # Map a rest-space point directly to homogeneous UVs in each cropped view.
    for name, (_, rotation, bounds) in details.items():
        x0, x1, y0, y1 = bounds
        crop = Matrix.Identity(4)
        for i, lo, hi in [(0, x0, x1), (1, y0, y1)]:
            crop[i][i] = .5 / (overscan * (hi - lo))
            crop[i][3] = (.5 - lo) / (hi - lo)
        head[name + 'Projection'] = column_major(crop @ projection @ view @ turn(rotation))
    bpy.ops.export_scene.gltf(filepath=str(out/'sentinel.glb'),export_format='GLB',
        use_selection=True, export_yup=False, export_texcoords=True, export_extras=True, export_attributes=True,
        export_materials='NONE',export_normals=False,export_animations=False)


if '--plates-only' not in sys.argv:
    geometry()
