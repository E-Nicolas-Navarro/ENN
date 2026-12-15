"""Read-only audit: run with the V2 blend loaded in background Blender."""
import bpy,bmesh,json,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for o in bpy.data.collections['02 Curved cranial panels'].objects:
 if o.type!='MESH':continue
 bm=bmesh.new();bm.from_mesh(o.data)
 row={'name':o.name,'vertices':len(bm.verts),'faces':len(bm.faces),'nonManifoldEdges':sum(not e.is_manifold for e in bm.edges),'finite':all(math.isfinite(v) for vertex in bm.verts for v in vertex.co)}
 rows.append(row);bm.free()
report={'objects':len(bpy.data.objects),'armour':rows,'scope':'Base armour topology only. Does not certify intersections between separate parts or production topology.'}
(ROOT/'assets/sentinel-study/v2/geometry-audit.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
assert all(r['finite'] and r['nonManifoldEdges']==0 for r in rows),'Inspect armour topology'
