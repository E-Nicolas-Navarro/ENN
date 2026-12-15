import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const layout=JSON.parse(fs.readFileSync('lib/keyboard-layout.json','utf8')) as {code:string;label:string;width:number;x:number;y:number;row:number}[];
test('keyboard has one coherent ANSI 60% layout, not arbitrary ENN lettering',()=>{
 assert.equal(layout.length,61);assert.equal(new Set(layout.map(k=>k.code)).size,61);
 assert.equal(layout.filter(k=>k.code==='KeyN').length,1);
 for(let row=0;row<5;row++){
  const keys=layout.filter(k=>k.row===row);assert.equal(keys.reduce((s,k)=>s+k.width,0),15);
  let edge=-7.5;for(const key of keys){assert.equal(key.x-key.width/2,edge);edge=key.x+key.width/2;}assert.equal(edge,7.5);
 }
 assert.equal(layout.filter(k=>k.row===1&&k.code.startsWith('Key')).map(k=>k.label).join(''),'QWERTYUIOP');
 assert.equal(layout.find(k=>k.code==='Space')?.width,6.25);
});
test('keyboard GLB contains individually movable keys matching layout',()=>{
 const b=fs.readFileSync('public/models/keyboard-qwerty.glb');assert.equal(b.toString('ascii',0,4),'glTF');
 const gltf=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 const keyNames=gltf.nodes.filter((n:{name?:string})=>n.name?.startsWith('key_')).map((n:{name:string})=>n.name.slice(4));
 assert.deepEqual(keyNames.sort(),layout.map(k=>k.code).sort());
 assert.ok(b.length<6_000_000);
 for(const key of gltf.nodes.filter((n:{name?:string})=>n.name?.startsWith('key_')))assert.ok(key.children?.length);
 assert.ok(gltf.meshes.some((m:{primitives:{attributes:Record<string,number>}[]})=>m.primitives.some(p=>'TEXCOORD_0' in p.attributes)));
});
test('keyboard stays isolated and does not trap Tab navigation',()=>{
 const source=fs.readFileSync('lib/keyboard-scene.ts','utf8');
 assert.match(source,/event.code==='Tab'/);assert.match(source,/1_000_000/);assert.doesNotMatch(source,/PMREMGenerator/);
 assert.match(fs.readFileSync('components/KeyboardStudy.tsx','utf8'),/\['KeyE','KeyN','KeyN'\]/);
 assert.doesNotMatch(fs.readFileSync('components/Portfolio.tsx','utf8'),/KeyboardStudy/);
});
test('keyboard fallback is explicit and offers a fresh WebGL2 initialization',()=>{
 const ui=fs.readFileSync('components/KeyboardStudy.tsx','utf8');
 const scene=fs.readFileSync('lib/keyboard-scene.ts','utf8');
 assert.match(ui,/esto es una imagen de respaldo/);
 assert.match(ui,/renderer=webgl/);assert.match(ui,/25000/);
 assert.match(scene,/alpha:false,forceWebGL/);assert.match(scene,/queue.failed&&!forceWebGL/);
});
