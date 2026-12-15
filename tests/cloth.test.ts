import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClothPrototype} from '../lib/cloth-prototype.ts';
test('cloth cage keeps anchors and respects simplified head collision under wind',()=>{
 const cage=JSON.parse(fs.readFileSync('assets/sentinel-study/hood-cage.json','utf8'));
 const sim=createClothPrototype(cage);
 for(let i=0;i<120;i++)sim.step(1/120,1.5);
 const m=sim.metrics();assert.ok(m.finite);assert.equal(m.maxPinError,0);assert.ok(m.maxDisplacement>.001);assert.ok(m.minColliderDistance>.999);
 assert.ok(m.maxStructuralStrain<.3,'Research bound, not production fabric validation');
});
