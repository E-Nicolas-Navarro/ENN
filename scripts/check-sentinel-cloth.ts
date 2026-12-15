import fs from 'node:fs';
import {createClothPrototype} from '../lib/cloth-prototype.ts';
const cage=JSON.parse(fs.readFileSync('assets/sentinel-study/hood-cage.json','utf8'));
const sim=createClothPrototype(cage),snapshots=[];
const start=performance.now();let maxStepMs=0;
for(let step=0;step<360;step++){
 const tick=performance.now();sim.step(1/120,Math.sin(step/50)*1.5);maxStepMs=Math.max(maxStepMs,performance.now()-tick);
 if([0,119,359].includes(step))snapshots.push({step:step+1,positions:Array.from(sim.positions)});
}
const elapsedMs=performance.now()-start;
const report={runtime:'Node CPU, not browser or WebGPU',vertices:cage.positions.length,constraints:sim.constraintCount,steps:360,simulatedSeconds:3,elapsedMs,meanStepMs:elapsedMs/360,maxStepMs,...sim.metrics(),limitations:['No self collision','No friction model','No dynamic render-mesh or trim binding','Only ellipsoid head collision','Only isolated cage preview; not full bust integration']};
fs.writeFileSync('assets/sentinel-study/cloth-probe-report.json',JSON.stringify(report,null,2)+'\n');
fs.writeFileSync('assets/sentinel-study/cloth-probe-snapshots.json',JSON.stringify(snapshots));
console.log(report);
if(!report.finite||report.maxPinError>1e-9||report.minColliderDistance<.999)process.exitCode=1;
