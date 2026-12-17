import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { chapters } from '../components/portfolio/assembly/chapters.ts';
import { carriers, displacement, type PartMap, unbatch } from '../components/portfolio/assembly/mechanism.ts';
import { SENTINEL_FIELD } from '../lib/sentinel-motion.ts';

async function model(name: string) {
  const data = readFileSync('public' + SENTINEL_FIELD + name + '.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer, '');
}

test('the exploded drawing keeps the entire published V6 and shares its vertex buffers', async () => {
  const { scene, asset } = await model('sentinel');
  const map: PartMap = JSON.parse(readFileSync('components/portfolio/assembly/assembly.json', 'utf8'));
  assert.throws(() => unbatch(scene,'stale',map), /does not match/);
  assert.throws(() => unbatch(scene,asset.extras.source,{ ...map, spans: [1,-1] }), /Invalid assembly run/);
  const { groups } = unbatch(scene,asset.extras.source,map);
  assert.deepEqual(new Set(map.parts), new Set(carriers));
  assert.deepEqual(chapters.flatMap(chapter => chapter.parts).sort(), [...carriers].sort());
  let before = 0, after = 0;
  const buffers = new Set();
  scene.traverse(m => {
    if (!(m instanceof Mesh)) return;
    before += m.geometry.index!.count;
    buffers.add(m.geometry.attributes.position);
  });
  for (const group of groups.values()) {
    assert.ok(group.children.length > 0, group.name);
    for (const part of group.children) {
      assert.ok(part instanceof Mesh);
      assert.ok(buffers.has(part.geometry.attributes.position));
      after += part.geometry.index!.count;
    }
  }
  assert.equal(after,before);
});

test('the plate is fully reversible and callouts stay attached to their carriers', () => {
  for (const chapter of chapters) {
    assert.ok(chapter.parts.includes(chapter.pin[0]));
    if (chapter.opposite) assert.ok(chapter.parts.includes(chapter.opposite[0]));
  }
  for (const part of carriers) {
    const stop = displacement(part,1,new Vector3());
    const p = new Vector3();
    let last = 0;
    for (let n = 0; n <= 100; n++) {
      displacement(part,n/100,p);
      assert.ok(p.length() >= last-1e-9);
      assert.ok(p.clone().cross(stop).length() < 1e-9);
      last = p.length();
    }
    assert.equal(last === 0,part === 'frame');
    assert.equal(displacement(part,0,p).length(),0);
  }
});
