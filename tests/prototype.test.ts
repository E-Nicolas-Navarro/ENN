import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { knifePose, smootherstep, REVEAL_SECONDS, CUT_START, CUT_END, CUT_TRIANGLE, logoPoint, anchoredPosition } from '../lib/motion.ts';
import { composeMatrix } from 'vgpu/scene';
import { renderSize, GPU_BUDGET } from '../lib/gpu-budget.ts';
import { works, tagFor } from '../components/portfolio/works.ts';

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
test('low-memory GLB embeds three KTX2 UASTC textures no larger than 1K', () => {
  const b=fs.readFileSync('public/models/knife-low.glb');
  const length=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+length).toString());
  const binary=b.subarray(28+length);
  assert.deepEqual(d.extensionsRequired,['KHR_texture_basisu']);
  assert.equal(d.images.length,3);
  for(const image of d.images) {
    const v=d.bufferViews[image.bufferView];
    const ktx=binary.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
    assert.equal(ktx.subarray(1,7).toString(),'KTX 20');
    // vkFormat 0 with a supercompression scheme is Basis Universal; 2 is Zstandard, used by UASTC.
    assert.equal(ktx.readUInt32LE(12),0);assert.equal(ktx.readUInt32LE(44),2);
    assert.ok(ktx.readUInt32LE(20)<=1024 && ktx.readUInt32LE(24)<=1024);
    assert.ok(ktx.readUInt32LE(40)>1,'mip chain');
  }
  assert.ok(b.length<3_000_000);
  for(const file of ['basis_transcoder.js','basis_transcoder.wasm']) assert.ok(fs.existsSync('public/basis/'+file));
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

test('Sentinel fills the hero and selected work leads to About without experiments', () => {
  const portfolio=fs.readFileSync('components/Portfolio.tsx','utf8');
  const hero=portfolio.split('<section className="identity-hero"')[1].split('</section>')[0];
  assert.ok(hero.includes('aria-label="Enzo Nicolas Navarro"'));
  assert.ok(hero.includes('<Glyphs text="Enzo Nicolas" /><br /><Glyphs text="Navarro" from={12} />'));
  assert.ok(portfolio.includes("useSentinel(true, 'hero')"));
  assert.ok(hero.includes('<SentinelStage hero rig={rig} />'));
  assert.doesNotMatch(hero, /SentinelControls|sentinelHint|identity-hero-footer|hero-choices|<button|ENNHero|\/lab\//);
  const viewer = fs.readFileSync('app/lab/sentinel/v6/Viewer.tsx', 'utf8');
  assert.ok(viewer.includes('href="/lab/sentinel/v4"'));
  const study = fs.readFileSync('app/lab/sentinel/v4/ContactSheet.tsx', 'utf8');
  assert.ok(study.includes('<SentinelControls '));
  assert.ok(hero.includes('href="#work"'));
  assert.ok(!hero.includes('KnifeStage'));
  assert.ok(!hero.includes('<canvas'));
  assert.doesNotMatch(portfolio, /KnifeExperiment|LightmapExperiment/);
  assert.match(portfolio, /<WorkGrid[^>]*\/>\s*<\/section>\s*<section id="about"/);
  // All nine entries use the same grid; the two films must still be available in it.
  assert.ok(portfolio.includes('<WorkGrid works={works}'));
  const chase = works.find(w => w.id === 'kinetic')?.studies[0];
  assert.ok(chase?.kind === 'video' && chase.sequence.src === '/work/kinetic-rush.mp4');
  const film = works.find(w => w.id === 'frutal')?.studies.find(s => s.kind === 'film');
  assert.ok(film?.kind === 'film' && film.youtube === 'qyoi00mIv48');
  assert.ok(fs.readFileSync('components/portfolio/WorkGrid.tsx','utf8').includes('<YouTubeLite'));
  for (const name of ['Kinetic Rush','Destino Frutal','basement.studio','Vercel Ship 2025','Until','Daylight','Next.js Conf','B-View','USAvionix']) {
    assert.ok(works.some(work => work.name === name), name);
  }
});

test('project rows have unique anchors, local previews and a working case-study destination', () => {
  assert.deepEqual(works.map(work => work.id), [
    'usavionix', 'kinetic', 'frutal', 'basement', 'ship', 'until', 'daylight', 'nextjs-conf', 'bview',
  ]);
  for (const work of works) {
    assert.equal(new URL(work.article.url).protocol, 'https:');
    if (work.website) assert.equal(new URL(work.website).protocol, 'https:');
    assert.ok(work.summary.trim() && work.summary !== work.description, work.name);
    assert.ok(work.image.alt && work.note, work.name);
    assert.ok(fs.statSync('public' + work.image.src).size > 0, work.name);
    assert.equal(work.studies[0].name, 'Result');
    assert.equal(new Set(work.studies.map(view => view.name)).size, work.studies.length);
    for (const view of work.studies) {
      assert.ok(view.caption && view.credit, work.name);
      if ('sequence' in view) {
        const { src, poster, frameCount, marks } = view.sequence;
        assert.ok(fs.statSync('public' + src).size > 0, src);
        if (poster) assert.ok(fs.statSync('public' + poster).size > 0, poster);
        assert.ok(marks.every(mark => mark.frame >= 0 && mark.frame < frameCount), src);
      }
    }
    if (work.id === 'usavionix') {
      assert.equal(work.article.url, 'https://www.usavionix.com/');
      assert.ok(work.image.credit);
      assert.equal(tagFor(work), 'Terrain & VFX / 2026');
      assert.equal(work.recognition?.url, 'https://www.awwwards.com/sites/usavionix');
    }
  }
});

test('Kinetic Rush keeps the shot position between the result and the four passes', () => {
  const [result, passes] = works.find(work => work.id === 'kinetic')!.studies;
  assert.ok(result.kind === 'video' && passes.kind === 'passes' && passes.matchesResult);
  assert.equal(result.sequence.frameCount, passes.sequence.frameCount);
  assert.equal(result.sequence.fps, passes.sequence.fps);
  assert.deepEqual(result.sequence.marks, passes.sequence.marks);
  assert.deepEqual(passes.layers.map(pass => pass.name), ['Final', 'Light', 'Clay', 'Wireframe']);
});

test('the standalone knife experiment stays opt-in', () => {
  const experiment=fs.readFileSync('components/KnifeExperiment.tsx','utf8');
  assert.ok(experiment.includes('useState(false)'));
  assert.ok(experiment.includes('{active ? <KnifeStage'));
  assert.ok(experiment.includes("dynamic(() => import('./KnifeStage')"));
  assert.ok(experiment.includes('if (!entry.isIntersecting) setActive(false)'));
});
