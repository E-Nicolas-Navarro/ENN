import {
  Box3, type BufferGeometry, FrontSide, type Intersection, type Material, Matrix3, Matrix4, Mesh, type Object3D,
  Ray, Raycaster, Vector2, Vector3,
} from 'three';
import type { createFieldRig } from './sentinel-field-rig';
import type { Touch } from './sentinel-temper';

export type Contact = Touch & { seam?: { u: number; v: number; push: 1 | -1 } };

type Hit = { mesh: Mesh; distance: number; point: Vector3; a: number; normal: Vector3 };
type Grid = { geometry: BufferGeometry; order: Uint32Array; cells: { start: number; end: number; box: Box3 }[] };
const SLICE = 256;

const corner = (geometry: BufferGeometry, i: number) => geometry.index ? geometry.index.getX(i) : i;

// Testing 300k triangles per press takes longer than a phone's frame. Sort
// them once into a grid, a little per frame, and open only the cells the ray
// crosses. A cell's box holds its whole triangles, so none is ever missed.
function* group(meshes: Mesh[], grids: Map<Mesh, Grid>) {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), at = new Vector3(), size = new Vector3();
  for (const { geometry, mesh } of meshes.map(mesh => ({ mesh, geometry: mesh.geometry }))) {
    const { position } = geometry.attributes;
    const total = (geometry.index?.count ?? position.count) / 3;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const n = Math.max(1, Math.min(28, Math.round(Math.sqrt(total / 24))));
    size.subVectors(max, min).max(at.setScalar(1e-9));
    const cellOf = new Uint16Array(total), ends = new Uint32Array(n ** 3 + 1), boxes: Box3[] = [];
    const slot = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v * n)));
    for (let t = 0; t < total; t++) {
      a.fromBufferAttribute(position, corner(geometry, 3 * t));
      b.fromBufferAttribute(position, corner(geometry, 3 * t + 1));
      c.fromBufferAttribute(position, corner(geometry, 3 * t + 2));
      at.copy(a).add(b).add(c).divideScalar(3).sub(min).divide(size);
      const cell = cellOf[t] = slot(at.x) + n * (slot(at.y) + n * slot(at.z));
      ends[cell + 1]++;
      (boxes[cell] ??= new Box3()).expandByPoint(a).expandByPoint(b).expandByPoint(c);
      if (t % SLICE === 0) yield;
    }
    for (let i = 1; i < ends.length; i++) ends[i] += ends[i - 1];
    const order = new Uint32Array(total), next = ends.slice();
    for (let t = 0; t < total; t++) {
      order[next[cellOf[t]]++] = t;
      if (t % (16 * SLICE) === 0) yield;
    }
    const cells: Grid['cells'] = [];
    boxes.forEach((box, i) => cells.push({ start: ends[i], end: ends[i + 1], box }));
    grids.set(mesh, { geometry, order, cells });
    yield;
  }
}

// One ray per press, never per frame. The head is rigid, so its live matrices
// are exact. The hood bends in the vertex shader: cast against its rest cut in
// the hood's own frame, which is within a fold of what is on screen.
export function createTouch(rig: Pick<ReturnType<typeof createFieldRig>,
  'camera' | 'lens' | 'auxiliary' | 'hood' | 'worldPivot'>, body: Object3D, suit: Object3D) {
  const head: Mesh[] = [], cloth: Mesh[] = [];
  body.getObjectByName('Head')!.traverse(m => { if (m instanceof Mesh) head.push(m); });
  suit.getObjectByName('Hood')!.traverse(m => {
    if (m instanceof Mesh && /sailcloth|Webbing|Cotton facing/.test(m.material.name)) cloth.push(m);
  });
  const ray = new Raycaster(), ndc = new Vector2();
  const inverse = new Matrix3(), normal = new Vector3();
  const grids = new Map<Mesh, Grid>(), work = group([...head, ...cloth], grids);
  const local = new Ray(), toLocal = new Matrix4(), spot = new Vector3();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  let grouped = false;
  function nearest(meshes: Mesh[]) {
    let best: Hit | null = null;
    const keep = (hit: Hit) => { if (!best || hit.distance < best.distance) best = hit; };
    for (const mesh of meshes) {
      const grid = grids.get(mesh);
      // Not sorted yet: test all of it.
      if (grid?.geometry !== mesh.geometry) {
        const hits: Intersection[] = [];
        mesh.raycast(ray, hits);
        for (const { distance, point, face } of hits) keep({ mesh, distance, point, a: face!.a, normal: face!.normal });
        continue;
      }
      const { position } = mesh.geometry.attributes, { origin } = local;
      const cull = (mesh.material as Material).side === FrontSide;
      local.copy(ray.ray).applyMatrix4(toLocal.copy(mesh.matrixWorld).invert());
      let reach = Infinity, found = -1;
      const point = new Vector3();
      for (const { start, end, box } of grid.cells) {
        if (!local.intersectsBox(box)) continue;
        for (let k = start; k < end; k++) {
          const i = 3 * grid.order[k];
          a.fromBufferAttribute(position, corner(mesh.geometry, i));
          b.fromBufferAttribute(position, corner(mesh.geometry, i + 1));
          c.fromBufferAttribute(position, corner(mesh.geometry, i + 2));
          if (!local.intersectTriangle(a, b, c, cull, spot)) continue;
          const d = spot.distanceToSquared(origin);
          if (d < reach) { reach = d; found = i; point.copy(spot); }
        }
      }
      if (found < 0) continue;
      const [p, q, r] = [0, 1, 2].map(k => new Vector3().fromBufferAttribute(position, corner(mesh.geometry, found + k)));
      point.applyMatrix4(mesh.matrixWorld);
      keep({
        mesh, point, distance: point.distanceTo(ray.ray.origin), a: corner(mesh.geometry, found),
        normal: r.sub(q).cross(p.sub(q)).normalize(),
      });
    }
    return best as Hit | null;
  }
  /** Spend up to this many milliseconds preparing for the first press. */
  function warm(budget: number) {
    if (grouped) return true;
    const end = performance.now() + budget;
    do grouped = !!work.next().done; while (!grouped && performance.now() < end);
    return grouped;
  }
  function probe(x: number, y: number): Contact | null {
    ray.setFromCamera(ndc.set(x, y), rig.camera);
    const face = nearest(head);
    const { origin, direction } = ray.ray;
    inverse.copy(rig.hood).transpose();
    origin.sub(rig.worldPivot).applyMatrix3(inverse).add(rig.worldPivot);
    direction.applyMatrix3(inverse);
    const fold = nearest(cloth);
    const hood = fold && (!face || fold.distance < face.distance);
    const hit = hood ? fold : face;
    if (!hit) return null;
    const point = hit.point;
    const contact: Contact = {
      zone: hood ? 'hood' : 'head',
      x: point.x - rig.worldPivot.x, y: point.y - rig.worldPivot.y,
      side: point.x < rig.worldPivot.x ? -1 : 1,
    };
    if (hood) {
      const seam = hit.mesh.geometry.getAttribute('_seam');
      normal.copy(hit.normal);
      if (normal.dot(direction) > 0) normal.negate();
      // The solver moves each cell along one fixed line. Choose the way in.
      const outward = normal.x + .24 * normal.y + .28 * normal.z;
      contact.seam = { u: seam.getX(hit.a), v: seam.getY(hit.a), push: outward > 0 ? -1 : 1 };
    } else if (point.distanceTo(rig.lens) < .053 || point.distanceTo(rig.auxiliary) < .038) {
      contact.zone = 'lens';
    }
    return contact;
  }
  return { probe, warm };
}
