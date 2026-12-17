"""Run: blender -b /path/to/Knife_Low.blend --python scripts/export-knife.py"""
from pathlib import Path
import bpy

output = Path(__file__).resolve().parents[1] / 'assets/models/knife.glb'
if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT')
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.strip() in {'SM_Blade', 'SM_Handle', 'SM_Screw'}]
assert len(meshes) == 3, 'Expected blade, handle and screws'
for obj in meshes:
    obj.hide_set(False)
    obj.select_set(True)
    for mat in obj.data.materials:
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image:
                path = Path(bpy.path.abspath(node.image.filepath))
                assert node.image.packed_file or path.is_file(), f'Missing texture: {path}'
bpy.context.view_layer.objects.active = meshes[0]
output.parent.mkdir(parents=True, exist_ok=True)
result = bpy.ops.export_scene.gltf(
    filepath=str(output), export_format='GLB', use_selection=True,
    export_texcoords=True, export_normals=True, export_tangents=True,
    export_materials='EXPORT', export_image_format='AUTO',
    export_animations=False, export_cameras=False, export_lights=False,
    export_apply=True,
)
assert result == {'FINISHED'}, result
print('EXPORTED', output, output.stat().st_size)
