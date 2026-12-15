"""Export evaluated logo as one interleaved position/normal stream for vgpu."""
from pathlib import Path
import bpy,struct,json
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/enn-hero.blend'))
deps=bpy.context.evaluated_depsgraph_get();values=[]
for obj in bpy.context.scene.objects:
    if obj.type!='CURVE':continue
    evaluated=obj.evaluated_get(deps);mesh=evaluated.to_mesh();mesh.calc_loop_triangles()
    # Keep SVG geometry level; camera/model presentation is controlled at runtime.
    for triangle in mesh.loop_triangles:
        for loop_id in triangle.loops:
            v=mesh.vertices[mesh.loops[loop_id].vertex_index].co
            n=mesh.corner_normals[loop_id].vector
            values.extend((*v,*n))
    evaluated.to_mesh_clear()
assert values and len(values)%18==0
out=ROOT/'public/brand/enn-mesh.bin';out.write_bytes(struct.pack('<'+'f'*len(values),*values))
(ROOT/'public/brand/enn-mesh.json').write_text(json.dumps({'vertexCount':len(values)//6,'triangles':len(values)//18,'stride':24,'bytes':out.stat().st_size}))
print('EXPORTED',out,len(values)//18,'triangles',out.stat().st_size,'bytes')
