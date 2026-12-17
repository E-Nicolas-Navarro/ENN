import {
  Box3, BufferGeometry, Group, Mesh, type MeshStandardMaterial, type Object3D, Sphere, Vector3,
} from 'three';

// Offsets are in millimetres in the mechanical model's axes: X across the
// two lenses, Y up, Z out through the front glass. The first and last stops
// are fractions of the same reversible, hand-driven stroke.
type Travel = [number, number, number, number, number];
const travel = {
  frame:   [   0,    0,    0, 0, 1],
  brow:    [   0,  185,  271, .02, .84],
  vault:   [   0,  220,  -98, .00, .80],
  survey:  [   0,    0,  450, .16, .94],
  bezel:   [   0,    0,  611, .14,   1],
  range:   [   0,    0,  713, .16,   1],
  intake:  [   0,   40,  193, .10, .85],
  bridge:  [   0,  -54,  516, .02, .90],
  filter:  [   0,  -88,  382, .08, .94],
  cheekL:  [-197,  -29,    3, .12, .92],
  cheekR:  [ 222,  -29,    3, .12, .92],
  jawL:    [-250, -124,    2, .04, .93],
  jawR:    [ 343, -114,   -5, .04, .93],
  chin:    [   0, -189,  217, .02, .92],
  templeL: [-605,    3,    0, .00, .91],
  templeR: [ 588,   84,    0, .00, .91],
  back:    [   0,   32, -402, .07, .95],
  joint:   [   0, -152,    0, .15, .90],
  base:    [   0, -330,  -53, .02,   1],
  stem:    [   0, -275,  -47, .12, .96],
  pistonL: [-432, -255,    0, .06, .94],
  pistonR: [ 432, -226,    0, .06, .94],
} satisfies Record<string, Travel>;

export type Carrier = keyof typeof travel;
export const carriers = Object.keys(travel) as Carrier[];

export function displacement(name: Carrier, stroke: number, out: Vector3) {
  const [x,y,z,a,b] = travel[name];
  const f = Math.max(0, Math.min(1, (stroke - a) / (b - a)));
  return out.set(x, y, z).multiplyScalar(f * f * (3 - 2 * f) / 1000);
}

export type PartMap = { source: string; parts: string[]; spans: number[] };
export type Solid = Mesh<BufferGeometry, MeshStandardMaterial>;

// The production GLB is batched by material. Re-use all vertex buffers and
// partition only the indices, keeping split normals and inscriptions intact.
// Each carrier is its own rigid transform, including for the picking rays.
export function unbatch(model: Object3D, hash: string, map: PartMap) {
  if (hash !== map.source || map.parts.some(name => !Object.hasOwn(travel, name))) {
    throw Error('Assembly index does not match the V6 model');
  }
  const groups = new Map<Carrier, Group>();
  const root = new Group();
  for (const name of carriers) {
    const group = new Group();
    group.name = name;
    root.add(group);
    groups.set(name, group);
  }
  const names = map.parts as Carrier[];
  const point = new Vector3();
  let span = 0, remaining = 0, tag = 0;
  model.updateMatrixWorld(true);
  model.traverse(obj => {
    if (!(obj instanceof Mesh)) return;
    const { geometry, material } = obj as Solid;
    const index = geometry.index!;
    const pos = geometry.attributes.position;
    const membership = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count;) {
      if (!remaining) {
        if (span >= map.spans.length) throw Error('Incomplete assembly index');
        tag = map.spans[span++];
        remaining = map.spans[span++];
        if (tag >= names.length || !Number.isInteger(remaining) || remaining < 1) {
          throw Error('Invalid assembly run');
        }
      }
      const n = Math.min(remaining, pos.count - i);
      membership.fill(tag, i, i+n);
      i += n;
      remaining -= n;
    }
    const bins = names.map(() => [] as number[]);
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
      const id = membership[a];
      if (id !== membership[b] || id !== membership[c]) throw Error('Split triangle in assembly');
      bins[id].push(a,b,c);
    }
    bins.forEach((indices, id) => {
      if (!indices.length) return;
      const geo = new BufferGeometry();
      for (const [attribute, data] of Object.entries(geometry.attributes)) geo.setAttribute(attribute, data);
      geo.setIndex(indices);
      // computeBoundingBox would include the vertices of *other* carriers.
      const box = new Box3();
      for (const j of indices) box.expandByPoint(point.fromBufferAttribute(pos,j));
      geo.boundingBox = box;
      geo.boundingSphere = box.getBoundingSphere(new Sphere());
      const part = new Mesh(geo, material);
      part.applyMatrix4(obj.matrixWorld);
      groups.get(names[id])!.add(part);
    });
  });
  if (remaining || span !== map.spans.length) throw Error('Surplus assembly data');
  return { root, groups };
}
