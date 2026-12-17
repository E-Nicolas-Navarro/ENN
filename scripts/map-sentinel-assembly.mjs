/**
 * Re-index the existing, material-batched Sentinel without shipping another mesh.
 * git show 8a7d1a8:assets/sentinel-study/v6/sentinel-v6.blend > /tmp/head.blend
 * node scripts/map-sentinel-assembly.mjs /tmp/head.blend
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const source = process.argv[2];
if (!source) throw Error('Expected the path of the V6 source .blend');
const data = readFileSync('public/studies/sentinel/v6/sentinel.glb');
const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(Uint8Array.from(data).buffer, '');
const hash = createHash('sha256').update(readFileSync(source)).digest('hex');
if (hash !== model.asset.extras.source) throw Error('Expected the same master as sentinel.glb');
model.scene.updateMatrixWorld(true);
const meshes = [];
model.scene.traverse(obj => { if (obj instanceof Mesh) meshes.push(obj); });

const folder = mkdtempSync(join(tmpdir(), 'sentinel-assembly-'));
try {
  const size = meshes.reduce((n, obj) => n + obj.geometry.attributes.position.count, 0);
  const vertices = new Float32Array(size * 3);
  let cursor = 0;
  const p = new Vector3();
  for (const obj of meshes) {
    const position = obj.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(obj.matrixWorld).toArray(vertices, cursor);
      cursor += 3;
    }
  }
  writeFileSync(join(folder, 'positions.bin'), vertices);
  execFileSync('blender', ['-b', source, '-t', '3', '--python-exit-code', '1', '-P',
    'scripts/sentinel_v6/assembly.py', '--', folder], { stdio: 'inherit' });

  const parts = readFileSync(join(folder, 'names.txt'), 'utf8').split('\n');
  const map = readFileSync(join(folder, 'membership.bin'));
  const spans = [];
  cursor = 0;
  for (const mesh of meshes) {
    const { index, attributes } = mesh.geometry;
    const ids = map.subarray(cursor, cursor += attributes.position.count);
    for (let j = 0; j < index.count; j += 3) {
      const a = ids[index.getX(j)], b = ids[index.getX(j+1)], c = ids[index.getX(j+2)];
      if (a !== b || b !== c) throw Error('Triangle crosses carriers: ' + [a,b,c].map(id => parts[id]));
    }
  }
  // Vertex order in the GLB is cache-optimised, so long runs share a carrier.
  for (let i = 0; i < map.length;) {
    let j = i + 1;
    while (j < map.length && map[j] === map[i]) j++;
    spans.push(map[i], j - i);
    i = j;
  }
  const output = { source: hash, parts, spans };
  writeFileSync('components/portfolio/assembly/assembly.json', JSON.stringify(output) + '\n');
  console.log(parts, spans.length / 2, 'runs');
} finally {
  rmSync(folder, { recursive: true, force: true });
}
