import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { knifePose, smootherstep, REVEAL_SECONDS, CUT_START, CUT_END, CUT_TRIANGLE, logoPoint, anchoredPosition } from '../lib/motion.ts';
import { composeMatrix } from 'vgpu/scene';
import { renderSize, GPU_BUDGET } from '../lib/gpu-budget.ts';
import sharp from 'sharp';

test('reveal settles and remains stationary without input', () => {
  assert.equal(smootherstep(-1), 0); assert.equal(smootherstep(2), 1);
  assert.deepEqual(knifePose(REVEAL_SECONDS), knifePose(100));
  for(let t = 0; t < 5; t += .01) {
    const pose = knifePose(t, .5, -.5);
    const matrix = composeMatrix(pose, new Float32Array(16));
    assert.ok([...matrix].every(Number.isFinite));
    assert.ok(pose.progress >= 0 && pose.progress <= 1);
  }
});
test('reduced motion skips reveal and pointer response', () => {
  assert.deepEqual(knifePose(0, 1, -1, true), knifePose(100, 0, 0, true));
});
test('web GLB contains only the knife with embedded PBR textures', () => {
  const b = fs.readFileSync('public/models/knife-web.glb');
  assert.equal(b.toString('ascii', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(4), 2); assert.equal(b.readUInt32LE(8), b.length);
  const len=b.readUInt32LE(12), d=JSON.parse(b.subarray(20,20+len).toString());
  assert.deepEqual(d.meshes.map((m: {name:string})=>m.name.trim()), ['SM_Blade','SM_Handle','SM_Screw']);
  assert.equal(d.images.length, 3); assert.equal(d.cameras, undefined);
  for(const i of d.images) { assert.equal(i.uri, undefined); assert.ok(d.bufferViews[i.bufferView]); }
  for(const v of d.bufferViews) assert.ok((v.byteOffset||0)+v.byteLength <= d.buffers[0].byteLength);
  assert.ok(d.materials[0].normalTexture);
  assert.ok(d.materials[0].pbrMetallicRoughness.baseColorTexture);
  assert.ok(d.materials[0].pbrMetallicRoughness.metallicRoughnessTexture);
  assert.ok(b.length < 6_000_000, 'web asset budget: 6 MB');
});
test('animated logo preserves all original Cut paths and provides reduced motion', () => {
  const original = fs.readFileSync('public/brand/enn-cut.svg', 'utf8');
  const animated = fs.readFileSync('components/AnimatedLogo.tsx', 'utf8');
  const paths = (s: string) => [...s.matchAll(/\bd="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(paths(animated), paths(original));
  assert.ok(!animated.includes('enn-logo-piece'));
  assert.ok(!fs.readFileSync('app/globals.css', 'utf8').includes('enn-settle'));
  const css = fs.readFileSync('app/globals.css', 'utf8');
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce){.enn-logo{animation:none;opacity:1}}'));
});
test('blade tip follows the exact E diagonal and chip only falls after contact', () => {
  const start = knifePose(CUT_START), end = knifePose(CUT_END);
  assert.deepEqual(start.tipTarget.slice(0,2), logoPoint(126,81).slice(0,2));
  assert.deepEqual(end.tipTarget.slice(0,2), logoPoint(88,119).slice(0,2));
  assert.equal(start.chipDrop, 0); assert.equal(end.chipDrop, 0);
  assert.ok(knifePose(CUT_END+.2).chipDrop > 0);
  assert.deepEqual(CUT_TRIANGLE, [[126,81],[126,119],[88,119]]);
  const rotatedTip = [-.8,.2,.04];
  const position = anchoredPosition(rotatedTip,start);
  position.forEach((p,i)=>assert.ok(Math.abs(p+rotatedTip[i]-start.tipTarget[i])<1e-10));
});
test('cut, clearance and settle transitions remain continuous', () => {
  for(const boundary of [.25,CUT_START,CUT_END,2.05,REVEAL_SECONDS]) {
    const a=knifePose(boundary-1e-6), b=knifePose(boundary+1e-6);
    for(const key of ['rotation','tipTarget'] as const) a[key].forEach((n,i)=>assert.ok(Math.abs(n-b[key][i])<.0001));
    assert.ok(Math.abs(a.scale-b.scale)<.0001);
    assert.ok(Math.abs(a.logoOpacity-b.logoOpacity)<.0001);
  }
  assert.equal(knifePose(REVEAL_SECONDS).logoOpacity,0);
  assert.equal(knifePose(0,0,0,true).logoOpacity,0);
});

test('render buffers are bounded even on high-DPI or huge windows', () => {
  for(const [w,h,dpr] of [[390,350,3],[1920,1080,2],[7680,4320,4],[0,0,1]]) {
    const size=renderSize(w,h,dpr);
    assert.ok(size.width*size.height<=GPU_BUDGET.maxPixels);
    assert.ok(size.width>=1 && size.height>=1);
    assert.ok(size.width<=Math.max(1,w*GPU_BUDGET.maxDpr));
  }
});
test('low-memory GLB embeds three textures no larger than 1K', async () => {
  const b=fs.readFileSync('public/models/knife-low.glb');
  const length=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+length).toString());
  const binary=b.subarray(28+length);
  assert.equal(d.images.length,3);
  for(const image of d.images) {
    const v=d.bufferViews[image.bufferView];
    const meta=await sharp(binary.subarray(v.byteOffset,v.byteOffset+v.byteLength)).metadata();
    assert.ok(meta.width!<=1024 && meta.height!<=1024);
  }
  assert.ok(b.length<1_500_000);
});

test('actual GLB geometry stays in view and its tip contacts the E', async () => {
  const {knifeGeometry}=await import('./knife-geometry.ts');
  const {Matrix4}=await import('three');
  const {points,tip}=knifeGeometry();
  for(const aspect of [1.15,1.5,2.1]) {
    const z=Math.max(8.4,5.8/aspect),tan=Math.tan(16*Math.PI/180);
    for(let t=0;t<=REVEAL_SECONDS;t+=.04) {
      const pose=knifePose(t);
      const rotation=new Matrix4().fromArray(composeMatrix({quaternion:pose.quaternion,scale:pose.scale},new Float32Array(16)));
      const rotated=tip.clone().applyMatrix4(rotation);
      const position=anchoredPosition(rotated.toArray(),pose);
      const world=new Matrix4().fromArray(composeMatrix({quaternion:pose.quaternion,scale:pose.scale,position},new Float32Array(16)));
      if(t>=CUT_START && t<=CUT_END) {
        const contact=tip.clone().applyMatrix4(world);
        pose.tipTarget.forEach((n,i)=>assert.ok(Math.abs(contact.getComponent(i)-n)<1e-6));
      }
      for(const p of points) {
        const v=p.clone().applyMatrix4(world);
        const x=v.x/((z-v.z)*tan*aspect),y=v.y/((z-v.z)*tan);
        assert.ok(Math.abs(x)<.99 && Math.abs(y)<.99, `clipped at t=${t.toFixed(2)}, aspect=${aspect}, x=${x}, y=${y}`);
      }
    }
  }
});

test('studio lighting is analytic and cannot allocate environment textures', async () => {
  const {studioLight}=await import('../lib/studio-light.ts');
  assert.ok(studioLight().isNode);
  const sceneSource=fs.readFileSync('lib/knife-scene.ts','utf8');
  assert.ok(!sceneSource.includes('PMREMGenerator'));
  assert.ok(!sceneSource.includes('RoomEnvironment'));
  assert.ok(!sceneSource.includes('scene.environment='));
  assert.ok(!sceneSource.includes('SVGLoader.createShapes'));
  assert.ok(sceneSource.includes('path.toShapes()'));
  assert.ok(sceneSource.includes('convertedMaterials.get(original)'));
  assert.ok(sceneSource.includes('gpuQueue.failed = true'));
});

test('Sentinel fills the hero without the study toolbar and the experiment stays opt-in', () => {
  const portfolio=fs.readFileSync('components/Portfolio.tsx','utf8');
  const hero=portfolio.split('<section className="identity-hero"')[1].split('</section>')[0];
  assert.ok(hero.includes('aria-label="Enzo Nicolas Navarro"'));
  assert.ok(hero.includes('<Glyphs text="Enzo Nicolas" /><br /><Glyphs text="Navarro" from={12} />'));
  assert.ok(portfolio.includes("useSentinel(true, 'hero')"));
  assert.ok(hero.includes('<SentinelStage hero rig={rig} lang={lang} />'));
  assert.doesNotMatch(hero, /SentinelControls|sentinelHint|identity-hero-footer|hero-choices|<button|ENNHero|\/lab\//);
  const viewer = fs.readFileSync('app/lab/sentinel/v6/Viewer.tsx', 'utf8');
  assert.ok(viewer.includes('href="/lab/sentinel/v4"'));
  const study = fs.readFileSync('app/lab/sentinel/v4/ContactSheet.tsx', 'utf8');
  assert.ok(study.includes('<SentinelControls '));
  assert.ok(hero.includes('href="#work"'));
  assert.ok(!hero.includes('KnifeStage'));
  assert.ok(!hero.includes('<canvas'));
  assert.ok(portfolio.indexOf('<KnifeExperiment') > portfolio.indexOf('id="work"'));
  const experiment=fs.readFileSync('components/KnifeExperiment.tsx','utf8');
  assert.ok(experiment.includes('useState(false)'));
  assert.ok(experiment.includes('{active ? <KnifeStage'));
  assert.ok(experiment.includes("dynamic(() => import('./KnifeStage')"));
  assert.ok(experiment.includes('if (!entry.isIntersecting) setActive(false)'));
  // Existing project/media content must survive this targeted hero change.
  for(const name of ['YouTubeLite','gridWorks']) assert.ok(portfolio.includes(name));
  // Kinetic's film now lives inside its open project, like every other work.
  assert.ok(fs.readFileSync('components/portfolio/WorkGrid.tsx','utf8').includes('<KineticFilm'));
  const works=fs.readFileSync('components/portfolio/works.ts','utf8');
  for(const name of ['Kinetic Rush','Destino Frutal','basement.studio','Vercel Ship 2025','Until','Daylight','Next.js Conf']) assert.ok(works.includes(`name: '${name}'`));
});
test('identity render has responsive, lightweight assets', async () => {
  for(const width of [800,1600]) {
    const path=`public/brand/enn-hero${width===800?'-800':''}.webp`;
    const meta=await sharp(path).metadata();
    assert.equal(meta.width,width);
    assert.equal(meta.hasAlpha,true);
    assert.ok(fs.statSync(path).size<250_000);
  }
  assert.ok(fs.existsSync('assets/enn-hero.blend'));
});

test('native vgpu logo is one small geometry with unit normals', () => {
  const meta=JSON.parse(fs.readFileSync('public/brand/enn-mesh.json','utf8'));
  const b=fs.readFileSync('public/brand/enn-mesh.bin');
  assert.equal(meta.bytes,b.length);assert.equal(meta.vertexCount*24,b.length);
  assert.ok(b.length<100_000);assert.ok(meta.triangles<1500);
  for(let i=0;i<b.length;i+=24){
    const normal=[b.readFloatLE(i+12),b.readFloatLE(i+16),b.readFloatLE(i+20)];
    assert.ok(Math.abs(Math.hypot(...normal)-1)<.001);
  }
  const source=fs.readFileSync('lib/enn-scene.ts','utf8');
  assert.ok(source.includes("from 'vgpu'"));assert.ok(!source.includes('three'));
  assert.ok(!source.includes('PMREM'));assert.ok(source.includes('msaa:false'));
});
test('vgpu logo shader binds and draws on the mock backend', async () => {
  const vgpu=await import('vgpu/mock');const {prepareShader}=await import('@vgpu/wgsl/prepare');
  const {ennShader}=await import('../lib/enn-shader.ts');const {mat4}=await import('wgpu-matrix');
  const gpu=await vgpu.init();const errors:unknown[]=[];gpu.onError(e=>errors.push(e));
  try {
    const b=fs.readFileSync('public/brand/enn-mesh.bin');
    const data=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
    const mesh=vgpu.geometry(gpu,{buffers:[{data,attributes:{position:'float32x3',normal:'float32x3'},stride:24}],vertexCount:data.length/6});
    const output=vgpu.target(gpu,{size:[64,64],depth:true});
    const material=vgpu.draw(gpu,{shader:prepareShader(ennShader),geometry:mesh,set:{params:{mvp:mat4.identity(),model:mat4.identity(),eye:[0,0,7,1],light:[-2,3,4,1],finish:[0,0,0,0]}}});
    await material.compile(output);
    for(const finish of [0,1]) {material.set({params:{finish:[finish,0,0,0]}});vgpu.frame(gpu,f=>f.pass(output,material));}
    await gpu.settled();assert.equal(errors.length,0);
  } finally {gpu.dispose();}
});
