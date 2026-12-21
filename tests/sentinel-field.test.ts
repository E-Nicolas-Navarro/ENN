import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  BufferGeometry, Camera, Color, Float32BufferAttribute, Int16BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute,
  LineSegments, Matrix4, Mesh, Object3D, PerspectiveCamera,
  PlaneGeometry, Points, Scene, ShaderMaterial, Vector3, Vector4,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createContact } from '../lib/sentinel-lens/contact.ts';
import { createLinework } from '../lib/sentinel-lens/linework.ts';
import { amberFrame, createShot, DURATION, exposure, lensSpace, portraitCamera, registerOptic } from '../lib/sentinel-lens/shot.ts';
import { sampleSkin } from '../lib/sentinel-lens/samples.ts';
import { chapters } from '../components/portfolio/assembly/chapters.ts';
import { carriers, displacement, type PartMap, unbatch } from '../components/portfolio/assembly/mechanism.ts';
import { createFieldRig, type FieldPose } from '../lib/sentinel-field-rig.ts';
import { createAura } from '../lib/sentinel-cloud.ts';
import { SentinelMotion, SENTINEL_FIELD } from '../lib/sentinel-motion.ts';

async function model(name: string) {
  const data = readFileSync('public' + SENTINEL_FIELD + name + '.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer, '');
}

test('the far shoulder and its markings stay on the rigid side of the garment', async () => {
  const { scene } = await model('wardrobe');
  const mantle = scene.getObjectByName('Mantle');
  assert.ok(mantle);
  for (const finish of ['Basalt ceramic', 'Oxide bar']) {
    const piece = mantle.children.find(m => m instanceof Mesh && m.material.name.includes(finish));
    assert.ok(piece instanceof Mesh, finish);
    const p = piece.geometry.getAttribute('position');
    // Outside the moving cuff in sentinel-wardrobe.ts, even at the upper rim.
    for (let i = 0; i < p.count; i++) {
      assert.ok(p.getX(i) <= -.36 || p.getZ(i) <= .12 || p.getY(i) <= -.562, finish);
    }
  }
});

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

test('the lens opens on a trace, fills behind it, and leaves no residue', () => {
  let previous = exposure(0);
  assert.ok(previous.trace > 0 && previous.paint < 0);
  for (let t = 0; t <= DURATION; t += 1/120) {
    const next = exposure(t);
    assert.ok(next.paint < next.trace && next.paint >= previous.paint);
    assert.ok(next.trace >= previous.trace && next.fade <= previous.fade);
    previous = next;
  }
  assert.ok(exposure(1.65).trace > .3 && exposure(1.65).paint < 0);
  assert.ok(exposure(DURATION).paint > 1.08);
  assert.equal(exposure(DURATION).fade,0);
  assert.equal(exposure(DURATION).guides,0);
});

test('the dolly stays on the moving glass and ends exactly at the live desktop and mobile crops', async () => {
  const [body,suit] = await Promise.all([model('sentinel'),model('wardrobe')]);
  const rig = createFieldRig(body.scene,suit.scene.userData as FieldPose);
  const pose = new SentinelMotion();
  const shot = createShot();
  const head = body.scene.getObjectByName('Head')!;
  const worldToPart = new Matrix4(), fallback = new Vector3(), local = new Vector3();
  assert.ok(pose.greet());
  let initial: Vector3 | undefined;
  for (let i = 0; i <= 240; i++) {
    const t = i / 60;
    if (i) pose.advance(1/60);
    rig.update(pose);
    body.scene.updateMatrixWorld();
    for (const [w,h,view] of [
      [1440,850,new Vector4(576,-161,864,1080)],
      [390,571,new Vector4(-34,0,457,571)],
      [2560,1030,new Vector4(1468,-235,1092,1365)],
    ] as const) {
      const camera = shot(rig.camera,rig.lens,view,w,h,t);
      const eye = rig.lens.clone().project(camera);
      assert.ok(Math.abs(eye.x) < .94 && Math.abs(eye.y) < .94 && Math.abs(eye.z) < 1);
      if (!i) assert.ok(camera.position.distanceTo(rig.lens) < .4);
      if (t >= DURATION) {
        assert.ok(camera.position.distanceTo(rig.camera.position) < 1e-9);
        // Compare to the live renderer's actual integral pixel gate. A
        // portrait rounded to 457 × 571 isn't mathematically exactly 4:5.
        const live = rig.camera.clone();
        live.setViewOffset(view.z,view.w,-view.x,0,view.x+view.z,view.w);
        const end = rig.lens.clone().project(live);
        assert.ok(Math.abs((eye.x+1)*w - (end.x+1)*(view.x+view.z)) < 1e-6);
        assert.ok(Math.abs((eye.y+1)*h - ((end.y+1)*view.w+2*view.y)) < 1e-6);
      }
      // A picked point remains at the same physical place on the head,
      // even as the camera tracks out, the neck turns, and the viewport changes.
      lensSpace(worldToPart,head.matrixWorld,camera,rig.lens,fallback);
      local.copy(eye).applyMatrix4(worldToPart);
      initial ??= local.clone();
      assert.ok(local.distanceTo(initial) < 1e-6);
      assert.ok(local.distanceTo(fallback) < 1e-6);
      const other = rig.auxiliary.clone().project(camera).applyMatrix4(worldToPart);
      assert.ok(Math.abs(local.distanceTo(other)-Math.hypot(.15,.01049)) < 1e-6);
    }
  }
  const yaw = pose.yaw.value;
  assert.ok(pose.greet(true));
  assert.equal(pose.greetingAge,0);
  assert.equal(pose.yaw.value,yaw);
  assert.equal(pose.greet(),false);
  assert.equal(pose.greet(true),true);
});

test('the cover answers a tap with the optics, then the panel, without moving the camera or the iris', () => {
  for (const hz of [30,60,120]) {
    const lit = new SentinelMotion(), idle = new SentinelMotion();
    for (const m of [lit,idle]) {
      m.greet();
      m.depth = .35;
      m.aim(.42,-.36);
      for (let i = 0; i < 5*hz; ++i) m.advance(1/hz);
    }
    lit.pulse();
    for (let i = 1; i <= 2*hz; ++i) {
      lit.advance(1/hz);
      idle.advance(1/hz);
      assert.equal(lit.push.value,0);
      assert.equal(lit.depth,idle.depth);
      assert.equal(lit.iris.value,idle.iris.value);
      assert.equal(lit.orbitYaw.value,idle.orbitYaw.value);
      assert.equal(lit.orbitPitch.value,idle.orbitPitch.value);
      if (i === hz/10) {
        assert.ok(lit.opticLight.value > .8 && lit.panelLight.value < .5);
      }
      if (i === .3*hz) {
        assert.ok(lit.panelLight.value > lit.opticLight.value);
        const level = lit.opticLight.value;
        lit.pulse();
        assert.equal(lit.opticLight.value,level);
      }
      if (i === .4*hz) assert.ok(lit.opticLight.value > .85);
    }
    assert.ok(Math.abs(lit.opticLight.value) < .001 && Math.abs(lit.panelLight.value) < .001);
  }
});

test('Amber in its 4:5 buffer follows the Lens shot through both optics and the neck', async () => {
  const [body,suit] = await Promise.all([model('sentinel'),model('wardrobe')]);
  const rig = createFieldRig(body.scene,suit.scene.userData as FieldPose);
  const pose = new SentinelMotion(), shot = createShot(), film = new PerspectiveCamera();
  pose.greet();
  for (let i = 0; i <= 180; i++) {
    if (i) pose.advance(1/60);
    rig.update(pose);
    for (const [w,h,gate] of [
      [1440,850,new Vector4(576,-161,864,1080)],
      [390,571,new Vector4(-34,0,457,571)],
      [2560,1030,new Vector4(1468,-235,1092,1365)],
      [2545,826,new Vector4(1669,-81,876,1095)],
    ] as const) {
      const full = shot(rig.camera,rig.lens,gate,w,h,i/60);
      const frame = new Vector4(gate.x/w,gate.y/h,gate.z/w,gate.w/h);
      const sample = amberFrame(new Vector4(),frame);
      assert.ok(Math.abs(sample.z / sample.w - frame.z / frame.w) < 1e-8);
      portraitCamera(film,full,sample);
      rig.frameOptics(film);
      for (const [point,guide] of [
        [rig.lens,rig.primary], [rig.auxiliary,rig.secondary], [rig.worldPivot,null],
      ] as const) {
        const live = point.clone().project(full);
        const onFilm = point.clone().project(film);
        const x = (1+onFilm.x)/2, y = (1+onFilm.y)/2;
        if (point === rig.lens) assert.ok(x > .15 && x < .93 && y > 0 && y < 1);
        assert.ok(Math.abs((x*sample.z + sample.x)*w - (1+live.x)*w/2) < 1e-6);
        assert.ok(Math.abs((y*sample.w + sample.y)*h - (1+live.y)*h/2) < 1e-6);
        assert.ok(onFilm.clone().unproject(film).distanceTo(point) < 1e-6);
        if (guide) {
          registerOptic(guide,sample,frame,true);
          assert.ok(Math.abs(guide.x/800*gate.z + gate.x - (1+live.x)*w/2) < 1e-6);
          assert.ok(Math.abs((1-guide.y/1000)*gate.w + gate.y - (1+live.y)*h/2) < 1e-6);
          assert.ok(Math.abs(guide.z-x) < 1e-6 && Math.abs(guide.w-y) < 1e-6);
          registerOptic(guide,sample,frame,false);
          assert.ok(Math.abs(guide.z-guide.x/800) < 1e-6 && Math.abs(guide.w+guide.y/1000-1) < 1e-6);
        }
      }
    }
  }
});

test('a second tap fades the previous anchor while the new glint follows the moving surface', () => {
  const slots: number[] = [];
  const plane = new PlaneGeometry(2,2);
  const camera = new Camera(), head = new Object3D();
  const touch = createContact({
    compile: () => new Set(), render() {},
    setRenderTarget(target) {
      if (!target) return;
      assert.ok(target.scissorTest && target.scissor.z === 1);
      slots.push(target.scissor.x);
    },
  }, head, new Vector3(), plane, '', { value: null });
  const { fresh, prior, toClip } = touch.uniforms;
  try {
    assert.equal(touch.active(4),false);
    touch.press(.67,.41);
    assert.ok(touch.active(4));
    touch.bind(4,camera);
    assert.equal(fresh.value.strength,0);
    assert.equal(prior.value.strength,0);
    const first = fresh.value.local.clone();
    head.rotateY(.25);
    head.updateMatrixWorld();
    touch.bind(4.22,camera);
    const peak = fresh.value.strength;
    assert.ok(peak > 0 && peak <= .25);
    touch.press(.77,.25);
    touch.bind(4.25,camera);
    assert.deepEqual(prior.value.uv.toArray(),[.67,.41]);
    assert.deepEqual(fresh.value.uv.toArray(),[.77,.25]);
    assert.ok(prior.value.local.equals(first) && !fresh.value.local.equals(first));
    // New contact projects back onto the finger. The previous one follows
    // the skull instead of leaving a stationary patch on the screen.
    const hit = new Vector3(.54,-.5,.75);
    const project = (local: Matrix4) => hit.clone().applyMatrix4(local).applyMatrix4(toClip.value);
    assert.ok(project(fresh.value.local).distanceTo(hit) < 1e-6);
    assert.ok(project(prior.value.local).distanceTo(hit) > .01);
    assert.equal(prior.value.strength,peak);
    assert.equal(fresh.value.strength,0);
    touch.bind(4.32,camera);
    assert.ok(prior.value.strength > 0 && prior.value.strength < peak);
    assert.ok(fresh.value.strength > 0 && fresh.value.strength < peak);
    touch.bind(4.42,camera);
    assert.equal(prior.value.strength,0);
    assert.equal(fresh.value.strength,peak);
    touch.press(-1,0); // keyboard, anchored to the lens
    touch.bind(4.6,camera);
    assert.deepEqual(slots,[0,1,0]);
    assert.equal(fresh.value.uv.x,-1);
    touch.bind(4.9,camera);
    const radius = fresh.value.radius;
    touch.bind(5.4,camera);
    assert.ok(fresh.value.radius > radius);
    assert.ok(fresh.value.strength > 0 && fresh.value.strength < peak);
    assert.equal(touch.active(5.7),false);
    touch.bind(5.7,camera);
    assert.equal(fresh.value.strength,0);
    touch.press(.5,.5);
    touch.reset();
    assert.equal(touch.active(0),false);
    assert.equal(prior.value.strength,0);
  } finally { touch.dispose(); plane.dispose(); }
});

test('the contact pass traces edges without replaying the opening guides or particles', async () => {
  const world = new Scene(), camera = new PerspectiveCamera();
  const head = new Mesh(new PlaneGeometry(.1,.1),new ShaderMaterial());
  head.name = 'Head';
  world.add(head);
  const passes: string[] = [];
  const take = createLinework({
    world, rig: { camera, lens: new Vector3() }, viewport: new Vector4(0,0,320,400),
    renderer: {
      domElement: { width: 320, height: 400, clientWidth: 320, clientHeight: 400 },
      autoClear: true, compile: () => new Set(), clear() {}, setRenderTarget() {}, setViewport() {},
      render(scene) {
        scene.traverseVisible(node => {
          if (node instanceof Mesh && node.material.transparent) passes.push('contours');
          if (node instanceof LineSegments) passes.push('guides');
          if (node instanceof Points) passes.push('dust');
        });
      },
    },
  });
  try {
    let prepared = 0;
    await take.prepare({ compileAsync: async scene => {
      scene.traverse(node => {
        if (node instanceof Points) assert.ok(node.geometry.attributes.position.count > 0);
      });
      prepared++;
      return scene;
    } }, new AbortController().signal);
    assert.equal(prepared, 3);
    take.draw(1,camera,'opening');
    assert.deepEqual(passes.splice(0),['contours','guides','dust']);
    take.press(.6,.4);
    take.draw(4,camera,'contact');
    take.draw(4.25,camera,'contact');
    assert.deepEqual(passes.splice(0),['contours','contours']);
    take.reset();
    assert.equal(take.scanning(0),false);
    take.draw(1,camera,'opening');
    assert.deepEqual(passes,['contours','guides','dust']);
  } finally {
    take.dispose();
    head.geometry.dispose();
    head.material.dispose();
  }
});

test('interleaved V6 positions produce the same grains as Three’s normalized attribute reader', () => {
  const vertices = [-32768, 0, 122, -31000, 400, 122, -32000, 4500, -700];
  const packed = new InterleavedBuffer(new Int16Array([
    7, ...vertices.slice(0,3), 8, ...vertices.slice(3,6), 9, ...vertices.slice(6),
  ]), 4);
  const mesh = new Mesh(new BufferGeometry().setIndex([0,1,2]), new ShaderMaterial());
  const lens = new Vector3(-1, 0, 0);
  mesh.geometry.setAttribute('position', new Int16BufferAttribute(vertices, 3, true));
  const reference = sampleSkin(mesh, lens);
  mesh.geometry.setAttribute('position', new InterleavedBufferAttribute(packed, 3, 1, true));
  const result = sampleSkin(mesh, lens);
  assert.ok(result.attributes.position.count > 0);
  assert.deepEqual(result.attributes.position.array, reference.attributes.position.array);
  result.dispose();
  reference.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test('the dust is area-sampled, repeatable, and attached to the correct fabric coordinates', () => {
  for (const subdivisions of [1,17]) {
    const g = new PlaneGeometry(.25,.1,subdivisions,subdivisions);
    const position = g.attributes.position;
    g.setAttribute('_seam', new Float32BufferAttribute(position.array,3));
    const mesh = new Mesh(g);
    const skin = sampleSkin(mesh,new Vector3());
    const points = skin.attributes.position;
    assert.ok(Math.abs(points.count - .25*.1*8400) <= 1);
    assert.deepEqual(points.array, sampleSkin(mesh,new Vector3()).attributes.position.array);
    assert.deepEqual(points.array, skin.attributes._seam.array);
    for (let i = 0; i < points.count; i++) {
      assert.ok(Math.abs(points.getX(i)) <= .125 && Math.abs(points.getY(i)) <= .05001);
      assert.equal(points.getZ(i),0);
      const n = new Vector3().fromBufferAttribute(skin.attributes.normal,i);
      assert.ok(n.distanceTo(new Vector3(0,0,1)) < 1e-6);
    }
  }
});

test('the Lens take retains the two optics but never draws the original foreground dust', () => {
  const signal = new Color('#5dff8f');
  const aura = createAura(new Vector4(0,0,1,1),new Vector4(),new Vector4(),signal);
  try {
    for (const w of [390,880,1280]) {
      aura.resize(w,Math.round(1.25*w));
      aura.update(5,1);
      const original = aura.points.geometry.drawRange.count;
      assert.ok(original > 2);
      aura.update(5,1,true,.65);
      assert.equal(aura.points.geometry.drawRange.count,2);
      assert.equal(aura.points.material.uniforms.pulse.value,.65);
      assert.ok(aura.points.material.uniforms.halo.value.equals(signal.clone().convertLinearToSRGB()));
      aura.update(5,1,false);
      assert.equal(aura.points.geometry.drawRange.count,original);
    }
  } finally { aura.dispose(); }
});
