import { BufferGeometry, Float32BufferAttribute, type Mesh, Vector3 } from 'three';

// Stratify over triangle area, not vertex count. Subdivided screws shouldn't
// turn into solid blobs while a broad ceramic panel is left empty. Store the
// cloth coordinates too, so its grains use exactly the same deformation.
export function sampleSkin(mesh: Mesh, lens: Vector3) {
  const { attributes, index } = mesh.geometry;
  const { position, normal, _seam } = attributes;
  const points: number[] = [], seams: number[] = [], normals: number[] = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), p = new Vector3();
  const ab = new Vector3(), ac = new Vector3();
  const scale = mesh.matrixWorld.getMaxScaleOnAxis();
  let seed = 137;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let sum = random();
  for (let i = 0; i < index!.count; i += 3) {
    const x = index!.getX(i), y = index!.getX(i+1), z = index!.getX(i+2);
    a.fromBufferAttribute(position, x);
    b.fromBufferAttribute(position, y);
    c.fromBufferAttribute(position, z);
    const area = ab.subVectors(b,a).cross(ac.subVectors(c,a)).length() * .5 * scale * scale;
    p.copy(a).add(b).add(c).multiplyScalar(1/3).applyMatrix4(mesh.matrixWorld);
    // The opening macro sees only a few square centimetres of the model.
    const density = _seam ? 8400 : p.distanceToSquared(lens) < .0049 ? 88000 : p.z > .1 ? 18500 : 4500;
    sum += area * density;
    for (; sum >= 1; sum--) {
      const r = Math.sqrt(random()), s = random();
      const u = 1-r, v = r*s, w = r-v;
      points.push(u*a.x+v*b.x+w*c.x, u*a.y+v*b.y+w*c.y, u*a.z+v*b.z+w*c.z);
      if (_seam) {
        normals.push(u*normal.getX(x) + v*normal.getX(y) + w*normal.getX(z),
          u*normal.getY(x) + v*normal.getY(y) + w*normal.getY(z),
          u*normal.getZ(x) + v*normal.getZ(y) + w*normal.getZ(z));
        seams.push(u*_seam.getX(x) + v*_seam.getX(y) + w*_seam.getX(z),
          u*_seam.getY(x) + v*_seam.getY(y) + w*_seam.getY(z), 0);
      }
    }
  }
  const skin = new BufferGeometry();
  skin.setAttribute('position', new Float32BufferAttribute(points,3));
  if (_seam) {
    skin.setAttribute('_seam', new Float32BufferAttribute(seams,3));
    skin.setAttribute('normal', new Float32BufferAttribute(normals,3));
  }
  return skin;
}
