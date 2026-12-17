import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { DoubleSide, Matrix4, Mesh, Raycaster, Texture, Vector3, Vector4 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createWorld } from 'nedo-web-sim';
import { COLS, MAX_FOLD, RECOGNITION, ROWS, SENTINEL_BASE, SentinelMotion } from '../lib/sentinel-motion.ts';
import { INTRO_END, SETTLED, introState } from '../lib/sentinel-intro.ts';
import { createCloud } from '../lib/sentinel-cloud.ts';
import { portraitCrop } from '../lib/hero-portrait.ts';
import { glassPoint } from '../lib/sentinel-guides.ts';
import { createPistons, createView } from '../lib/sentinel-kinematics.ts';
import { addHood, physics } from '../lib/sentinel-nedo.ts';

const base = 'public' + SENTINEL_BASE;
const crops = JSON.parse(fs.readFileSync('assets/sentinel-study/v5/plate-crops.json', 'utf8')) as Record<string, number[]>;
const loadRig = async () => {
  const b = fs.readFileSync(base + 'sentinel.glb');
  return (await new GLTFLoader().parseAsync(Uint8Array.from(b).buffer, '')).scene;
};
const ticks = (rig: SentinelMotion, n: number, rate = 60) => {
  for (let i = 0; i < n; i++) rig.advance(1 / rate);
};

test('the two registration moves end before the amber fragments settle', () => {
  assert.equal(introState(0, 'boot').acquire, 1);
  assert.equal(introState(0, 'replay').acquire, 0);
  for (const mode of ['boot', 'replay'] as const) {
    assert.ok(introState(.25, mode).slip > 0);
    assert.equal(introState(.62, mode).slip, 0);
    assert.ok(introState(.84, mode).slip > 0);
    assert.equal(introState(RECOGNITION, mode).slip, 0);
    assert.equal(introState(RECOGNITION, mode).wind, 0);
    const amber = introState(RECOGNITION + .48, mode);
    assert.ok(amber.acquire === 0 && amber.scatter < .1 && amber.wind > 0 && amber.guides > 0);
  }
});

test('the portrait resolves from the optics outward, then restores the unmodified render', () => {
  assert.equal(introState(0, 'boot').scatter, 1);
  assert.equal(introState(0, 'replay').scatter, 0);
  for (const mode of ['boot', 'replay'] as const) {
    const focused = RECOGNITION + .18;
    let prev = introState(focused, mode);
    assert.ok(prev.ignite > 1 && prev.lock === 1 && prev.guides === 1);
    for (let t = focused; t < INTRO_END; t += 1 / 120) {
      const state = introState(t, mode);
      assert.ok(Object.values(state).every(Number.isFinite));
      assert.ok(state.scatter <= prev.scatter && state.guides <= prev.guides);
      assert.ok(state.wind >= prev.wind && state.wind <= 1);
      prev = state;
    }
    assert.ok(prev.wind > .995 && prev.guides === 0 && prev.scatter === 0);
    assert.deepEqual(introState(INTRO_END, mode), SETTLED);
    assert.deepEqual(introState(60, mode), SETTLED);
  }
});

test('only the loose wake remains after assembly, and the last frame emits no points', () => {
  const cloud = createCloud();
  const sample = new Texture();
  cloud.resize(1200);
  for (const mode of ['boot', 'replay'] as const) {
    for (const t of [0, RECOGNITION, 1.8, 2.6, INTRO_END, 60]) {
      const state = introState(t, mode);
      cloud.update(sample, t, state);
      if (t >= 1.8) assert.equal(state.scatter, 0);
      assert.equal(cloud.points.visible, t < INTRO_END && (mode === 'boot' || t > 0));
    }
  }
  cloud.dispose();
  sample.dispose();
});

test('portrait and guides keep their right-aligned 4:5 crop inside the wider particle stage', () => {
  const wide = portraitCrop(1440, 800, 848, '52% 30%');
  assert.deepEqual(wide, { x: 592, y: -78, w: 848, h: 1060 });
  const tall = portraitCrop(390, 550, 390, '50% 24%');
  assert.deepEqual(tall, { x: -25, y: 0, w: 440, h: 550 });
  const narrow = portraitCrop(900, 900, 540, '52% 30%');
  assert.equal(narrow.x + narrow.w * .52, 360 + 540 * .52);
});

test('the particle clock pauses, replays and stays in sync with the head at different frame rates', () => {
  const states = [30, 144].map(rate => {
    const rig = new SentinelMotion();
    assert.equal(introState(rig.greetingAge, 'boot'), SETTLED);
    assert.ok(rig.greet());
    ticks(rig, rate / 2, rate);
    const before = rig.greetingAge;
    rig.advance(0);
    assert.equal(rig.greet(), false);
    assert.equal(rig.greetingAge, before);
    ticks(rig, 3 * rate, rate);
    assert.equal(introState(rig.greetingAge, 'boot'), SETTLED);
    assert.ok(rig.greet());
    assert.equal(rig.greetingAge, 0);
    ticks(rig, 2 * rate, rate);
    return [introState(rig.greetingAge, 'replay'), rig.yaw.value];
  });
  assert.deepEqual(states[0], states[1]);
});

test('both tracking boxes anchor to visible glass in the authored camera', async () => {
  const head = (await loadRig()).getObjectByName('head') as Mesh;
  const { projection, view, overscan, primaryOptic, secondaryOptic } = head.userData;
  const vp = new Matrix4().fromArray(projection).multiply(new Matrix4().fromArray(view));
  for (const optic of [primaryOptic, secondaryOptic]) {
    const anchor = glassPoint(head, vp, new Vector4().fromArray(optic), overscan);
    assert.ok(anchor);
    const p = anchor.clone().applyMatrix4(vp);
    assert.ok(Math.abs(.5 + p.x / (2 * overscan) - optic[2]) < 1e-6);
    assert.ok(Math.abs(.5 + p.y / (2 * overscan) - optic[3]) < 1e-6);
  }
});

test('the cover looks up through the window light, then settles without a camera push', () => {
  const rig = new SentinelMotion();
  rig.greet();
  rig.advance(0);
  assert.deepEqual([rig.pitch.value, rig.roll.value, rig.sunlight], [0, 0, 0]);
  ticks(rig, 42);
  assert.ok(rig.pitch.value < -.09 && rig.yaw.value < -.08);
  ticks(rig, 27);
  assert.ok(rig.yaw.value > 0 && rig.shoulderYaw.value < 0);
  ticks(rig, 12);
  assert.ok(rig.sunlight > .4 && rig.sunlight < .6 && rig.iris.value > .9);
  ticks(rig, 33);
  assert.ok(rig.pitch.value > .07 && rig.roll.value < -.07 && rig.shoulderRoll.value > .01);
  assert.ok(rig.fins.every(fin => fin.value > .95));
  assert.equal(rig.push.value, 0);
  ticks(rig, 126);
  assert.equal(rig.sunlight, 0);
  assert.ok([rig.roll, rig.shoulderRoll, rig.focus, ...rig.fins].every(s => Math.abs(s.value) < .002));
});

test('manual aim and inspection take priority without a second automatic focus', () => {
  const rig = new SentinelMotion();
  rig.greet();
  ticks(rig, 12);
  rig.aim(-1, 1);
  rig.inspect();
  ticks(rig, 30);
  assert.ok(rig.push.value > .99 && rig.focus.value > .99);
  ticks(rig, 66);
  assert.ok(rig.yaw.value < -.17 && rig.pitch.value > .13);
  assert.ok(rig.push.value < .02 && rig.focus.value < .02 && rig.iris.value < .01);
});

test('the colour reveal shows both sides without a zoom and yields to a brief touch', () => {
  const cover = new SentinelMotion(), touched = new SentinelMotion();
  cover.greet();
  touched.greet();
  const angle = (m: SentinelMotion) => m.yaw.value + m.orbitYaw.value;
  for (const m of [cover, touched]) ticks(m, 194);
  touched.aim(1, 0, .4);
  for (const m of [cover, touched]) ticks(m, 61);
  assert.ok(angle(cover) < -.22 && cover.push.value === 0);
  assert.ok(Math.abs(angle(touched)) < .03);
  for (const m of [cover, touched]) ticks(m, 94);
  assert.ok(angle(cover) > .15 && cover.push.value === 0);
  assert.ok(Math.abs(angle(touched)) < .03);
});

test('only the cover glances around at rest and can replay without resetting the pose', () => {
  const study = new SentinelMotion();
  ticks(study, 480);
  assert.deepEqual([study.roll.value, study.focus.value, study.sunlight], [0, 0, 0]);

  const pose = (m: SentinelMotion) => [m.yaw.value, m.roll.value, m.shoulderRoll.value, m.sunlight, m.iris.value];
  const samples = [30, 144].map(rate => {
    const rig = new SentinelMotion();
    rig.greet();
    ticks(rig, rate * 8, rate);
    // A second into the first idle look the lenses are refocusing on their own.
    assert.ok(rig.roll.value > .04 && rig.focus.value > .5 && rig.push.value === 0 && rig.sunlight === 0);
    const before = pose(rig);
    rig.greet();
    rig.advance(0);
    assert.deepEqual(pose(rig), before);
    ticks(rig, rate * 1.5, rate);
    assert.ok(rig.sunlight > .5 && rig.focus.value > .99);
    return pose(rig);
  });
  assert.deepEqual(samples[0], samples[1]);
});

test('the lens leads the head and the focus gesture settles', () => {
  const rig = new SentinelMotion();
  rig.aim(2, -1, 1);
  rig.inspect();
  ticks(rig, 4);
  assert.ok(rig.gazeX > .8 && rig.gazeY < -.8);
  assert.ok(rig.yaw.value > 0 && rig.yaw.value < .1);
  ticks(rig, 30);
  assert.ok(rig.focus.value > .99);
  assert.ok(Math.abs(rig.yaw.value - .22) < .002);
  assert.ok(Math.abs(rig.pitch.value + .14) < .002);
  ticks(rig, 120);
  assert.ok(rig.focus.value < .001 && Math.abs(rig.yaw.value) < .08);
});

test('the iris catches before the three vents open, then the vents coast shut in order', () => {
  const rig = new SentinelMotion();
  const [top, middle, bottom] = rig.fins;
  rig.inspect();
  ticks(rig, 9);
  assert.ok(rig.iris.value > .85 && rig.fins.every(f => f.value === 0));
  ticks(rig, 10);
  assert.ok(rig.iris.value > .95);
  assert.ok(top.value > middle.value && middle.value > 0 && bottom.value === 0);
  ticks(rig, 23);
  assert.ok(rig.iris.value > .6 && rig.iris.value < .75);
  assert.ok(rig.fins.every(f => f.value > .95));
  ticks(rig, 24);
  assert.ok(rig.iris.value < .1);
  assert.ok(top.value < middle.value && middle.value < bottom.value);
  ticks(rig, 54);
  assert.ok([rig.iris, ...rig.fins].every(f => Math.abs(f.value) < .001));
});

test('re-focusing and pause keep the current mechanism pose across refresh rates', () => {
  const a = new SentinelMotion(), b = new SentinelMotion();
  const pose = (m: SentinelMotion) => [m.iris, ...m.fins].map(f => f.value);
  for (const [rig, rate] of [[a, 30], [b, 144]] as const) {
    rig.inspect();
    ticks(rig, rate, rate);
    const releasing = pose(rig);
    rig.inspect();
    rig.advance(0);
    assert.deepEqual(pose(rig), releasing);
    ticks(rig, rate / 6, rate);
    assert.ok(rig.iris.value > releasing[0] && rig.fins[0].value > releasing[1]);
  }
  assert.deepEqual(pose(a), pose(b));
});

test('the shoulders follow the neck, then the hem catches up without restarting the wind', () => {
  const rig = new SentinelMotion();
  rig.wind = false;
  rig.aim(1, -1);
  ticks(rig, 20);
  assert.ok(rig.shoulderYaw.value > 0 && rig.shoulderYaw.value < rig.yaw.value * .18);
  assert.ok(rig.shoulderPitch.value < 0 && rig.shoulderPitch.value > rig.pitch.value * .14);
  assert.ok(rig.hemLag.value < 0);
  ticks(rig, 100);
  assert.ok(Math.abs(rig.shoulderYaw.value - .22 * .18) < 1e-5);
  assert.ok(Math.abs(rig.shoulderPitch.value + .14 * .14) < 1e-5);
  assert.ok(Math.abs(rig.hemLag.value) < 1e-5);
  rig.aim(-1, 1);
  ticks(rig, 25);
  assert.ok(rig.hemLag.value > 0 && rig.hemLag.value <= .008);
  const pose = [rig.shoulderYaw.value, rig.shoulderPitch.value, rig.hemLag.value];
  rig.advance(0);
  assert.deepEqual([rig.shoulderYaw.value, rig.shoulderPitch.value, rig.hemLag.value], pose);
});

test('fixed steps keep wind and turn consistent, pinned seams stay fixed', () => {
  const a = new SentinelMotion(), b = new SentinelMotion();
  for (const motion of [a, b]) motion.aim(-1, 1);
  ticks(a, 60, 30);
  ticks(b, 288, 144);
  assert.equal(a.yaw.value, b.yaw.value);
  assert.equal(a.shoulderYaw.value, b.shoulderYaw.value);
  assert.equal(a.hemLag.value, b.hemLag.value);
  assert.deepEqual(a.hood.displacement, b.hood.displacement);
  assert.ok(Math.max(...a.hood.displacement) > .005);
  for (const [i, d] of a.hood.displacement.entries()) {
    assert.ok(Math.abs(d) <= MAX_FOLD + 1e-8);
    if (i % COLS === 0 || i % COLS === COLS - 1 || i >= COLS * (ROWS - 1)) assert.equal(d, 0);
  }
  a.wind = false;
  ticks(a, 144);
  assert.ok(a.hood.displacement.every(d => Math.abs(d) < 1e-5));
});

test('the runtime rig has an authored camera, registered hem and a shaded lining', async () => {
  const scene = await loadRig();
  assert.deepEqual(scene.children.map(o => o.name).sort(), ['body', 'collar', 'fins', 'head', 'hood', 'pistons']);
  for (const obj of scene.children) {
    assert.ok(obj instanceof Mesh);
    const { index, attributes } = obj.geometry;
    assert.ok(attributes.position.array.every(Number.isFinite));
    assert.ok(index && Math.max(...index.array) < attributes.position.count);
  }
  const { projection, view, cheekProjection, flankProjection, crownProjection, pivot, overscan } = scene.getObjectByName('head')!.userData;
  for (const m of [projection, view, cheekProjection, flankProjection, crownProjection]) {
    assert.equal(m.length, 16);
    assert.ok(m.every(Number.isFinite));
  }
  const cheek = await sharp(base + 'cheek.webp').metadata();
  assert.ok(cheek.hasAlpha && cheek.width < cheek.height);
  const flank = await sharp(base + 'flank.webp').metadata();
  assert.ok(flank.hasAlpha && flank.width < flank.height);
  assert.notDeepEqual(cheekProjection, flankProjection);
  const crown = await sharp(base + 'crown.webp').metadata();
  // V5's raised view includes the vertical outer seam as well as the brim.
  assert.ok(crown.hasAlpha && crown.width >= 800 && crown.height >= 900);
  assert.ok(overscan > 1 && pivot[2] < 0);
  const { uv, _shelter, _outside } = (scene.getObjectByName('hood') as Mesh).geometry.attributes;
  assert.ok(uv.array.every((u: number) => u >= 0 && u <= 1));
  assert.equal(_outside.count, uv.count);
  assert.equal(Math.min(..._outside.array), 0, 'missing felt lining');
  assert.equal(Math.max(..._outside.array), 1, 'missing exterior canvas');
  assert.ok(_shelter.count === uv.count && Math.max(..._shelter.array) > .1);
});

test('each vent sheet hangs from its own straight pin in the head frame, including wireframe', async () => {
  const scene = await loadRig();
  const { finUp, finFront } = scene.getObjectByName('head')!.userData;
  const up = new Vector3().fromArray(finUp), front = new Vector3().fromArray(finFront);
  assert.ok(Math.abs(up.length() - 1) < 1e-6 && Math.abs(front.length() - 1) < 1e-6);
  assert.ok(Math.abs(up.dot(front)) < 1e-6);
  const fins = (scene.getObjectByName('fins') as Mesh).geometry;
  for (const mesh of [fins, fins.toNonIndexed()]) {
    const { position, _blade } = mesh.attributes;
    assert.equal(_blade.count, position.count);
    const pins: number[] = [];
    const travel = [0, 0, 0];
    for (let i = 0; i < position.count; i++) {
      const row = _blade.getX(i), drop = _blade.getZ(i);
      assert.ok([0, 1, 2].includes(row) && Math.abs(_blade.getY(i)) <= 1);
      assert.ok(drop >= 0 && drop < .0031);
      travel[row] = Math.max(travel[row], drop);
      const height = new Vector3().fromBufferAttribute(position, i).dot(up) + drop;
      pins[row] ??= height;
      assert.ok(Math.abs(height - pins[row]) < 1e-6);
    }
    assert.ok(travel.every(d => d > .0029));
    assert.ok(pins[0] > pins[1] && pins[1] > pins[2]);
  }
});

test('the collar carries the hem mask and two signed sky visibility deltas, including in wireframe', async () => {
  const scene = await loadRig();
  const collar = (scene.getObjectByName('collar') as Mesh).geometry;
  const field = collar.getAttribute('_cowl');
  assert.equal(field.itemSize, 3);
  assert.equal(field.count, collar.getAttribute('position').count);
  const mask = [], left = [], right = [];
  for (let i = 0; i < field.count; i++) {
    mask.push(field.getX(i));
    left.push(field.getY(i));
    right.push(field.getZ(i));
  }
  assert.equal(Math.min(...mask), 0);
  assert.equal(Math.max(...mask), 1);
  for (const delta of [left, right]) {
    assert.ok(delta.every(n => Math.abs(n) <= 1));
    assert.ok(delta.some(n => n < 0) && delta.some(n => n > 0));
  }
  const wire = collar.toNonIndexed().getAttribute('_cowl');
  assert.equal(wire.count, collar.index!.count);
  assert.ok(wire.array.every(Number.isFinite));
});

test('cropped plates preserve camera aspect and increase detail within the original texture budget', async () => {
  let pixels = 0;
  for (const name of ['head', 'hood', 'collar', 'cheek', 'flank', 'crown', 'body', 'pistons', 'window']) {
    const { width, height } = await sharp(base + name + '.webp').metadata();
    pixels += width * height;
    if (!crops[name]) continue;
    const [left, right, bottom, top] = crops[name];
    const fullWidth = width / (right - left), fullHeight = height / (top - bottom);
    assert.ok(Math.abs(fullWidth - .8 * fullHeight) < 1, name + ' crop stretches the projection');
    if (name === 'head') assert.ok(fullWidth >= 1920);
    if (name === 'hood') assert.ok(fullWidth >= 1600);
  }
  assert.ok(pixels <= 8_228_800, 'the nine plates exceed the previous decoded texel count');
});

test('the raised hood and face fit inside their plates with room for texture filtering', async () => {
  for (const name of ['hood', 'head', 'pistons']) {
    const { data, info } = await sharp(base + name + '.webp')
      .extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
    const { width, height } = info;
    // A cropped silhouette would smear the edge texel over the moving mesh.
    for (let y = 0; y < height; y++) {
      const row = data.subarray(y * width, (y + 1) * width);
      const clear = y < 2 || y >= height - 2
        ? row.every(a => !a)
        : !row[0] && !row[1] && !row[width - 2] && !row[width - 1];
      assert.ok(clear, name + ' clipped at row ' + y);
    }
  }
});

test('the V5 glass centres retain the reference separation and sloped optical axis', async () => {
  const scene = await loadRig();
  const { primaryOptic, secondaryOptic, overscan } = scene.getObjectByName('head')!.userData;
  // Back into the 2000 × 1500 design frame. The rig uses a 1472 × 1840 crop.
  const main = [(primaryOptic[2] - .5) * overscan * 1472 + 1000, 850 - (primaryOptic[3] - .5) * overscan * 1840];
  const far = [(secondaryOptic[2] - .5) * overscan * 1472 + 1000, 850 - (secondaryOptic[3] - .5) * overscan * 1840];
  assert.ok(Math.hypot(main[0] - 888, main[1] - 643) < 4);
  assert.ok(Math.hypot(far[0] - 637, far[1] - 690) < 4);
});

test('both projected V5 pupils coincide with compact amber emitters inside dark barrels', async () => {
  const scene = await loadRig();
  const { primaryOptic, secondaryOptic } = scene.getObjectByName('head')!.userData;
  const { data, info } = await sharp(base + 'head.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [left, right, bottom, top] = crops.head;
  assert.ok(secondaryOptic[0] < primaryOptic[0] - .08);
  for (const optic of [primaryOptic, secondaryOptic]) {
    assert.equal(optic.length, 4);
    assert.ok(optic.every((v: number) => v > 0 && v < 1));
    const [u, v, glassU, glassV] = optic;
    assert.ok(Math.hypot(u - glassU, v - glassV) < .03);
    const x = Math.floor((u - left) / (right - left) * info.width);
    const y = Math.floor((top - v) / (top - bottom) * info.height);
    // Unlike E's dark stop, V5 has illuminated returns. Measure the centroid
    // of each patch, not a single pixel that could be a glint on the glass.
    let amber = 0, sx = 0, sy = 0, dark = 0;
    const radius = Math.round(info.height / (top - bottom) * .0075);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const i = ((y + dy) * info.width + x + dx) * info.channels;
        if (data[i] > 232 && data[i+1] > 125 && data[i] - data[i+2] > 24) {
          amber++;
          sx += dx;
          sy += dy;
        }
        if (Math.hypot(dx, dy) > radius * .55 && data[i] < 107) dark++;
      }
    }
    assert.ok(amber > radius ** 2 * .22 && dark > radius ** 2 * .35);
    assert.ok(Math.hypot(sx, sy) / amber < radius * .14, 'emitter does not match head.webp');
  }
});

test('the NeDO checkpoint advances the actual Blender cloth grid with anchored corners', async () => {
  const b = fs.readFileSync(base + 'pattern.bin');
  const rest = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const weights = fs.readFileSync('node_modules/nedo-web-sim/assets/weights/nedo-2026-12-05.fp32.nedw');
  const world = await createWorld({ ...physics, backend: 'cpu-ref', weights });
  try {
    const hood = addHood(world, rest);
    world.setGravity([3, 0, -1]);
    world.step(1);
    const pos = await hood.readPositions();
    assert.ok(pos.every(Number.isFinite));
    assert.deepEqual(pos.slice(0, 3), rest.slice(0, 3));
    assert.deepEqual(pos.slice(-COLS * 3), rest.slice(-COLS * 3));
    assert.ok(pos.some((n, i) => Math.abs(n - rest[i]) > 1e-6));
  } finally {
    world.dispose();
  }
});

test('V5 retains the raised respirator and the recessed grille after web decimation', async () => {
  const head = (await loadRig()).getObjectByName('head') as Mesh;
  assert.ok(!Array.isArray(head.material));
  head.material.side = DoubleSide;
  const { projection, view } = head.userData;
  const inverse = new Matrix4().fromArray(projection).multiply(new Matrix4().fromArray(view)).invert();
  function depth(x: number, y: number) {
    const p = new Vector3(2 * (x - 1000) / 1472, 2 * (850 - y) / 1840, -1);
    const origin = p.clone().applyMatrix4(inverse);
    const hits = new Raycaster(origin, p.setZ(1).applyMatrix4(inverse).sub(origin).normalize()).intersectObject(head, false);
    assert.ok(hits.length, 'missing panel at ' + x + ', ' + y);
    return -hits[0].point.y;
  }
  const ridge = depth(774, 917);
  assert.ok(ridge > .032 + Math.max(depth(713, 917), depth(870, 917)));
  assert.ok(depth(763, 877) > .018 + depth(754, 822));
  assert.ok(.5 * (depth(749, 972) + depth(845, 972)) > .01 + depth(797, 972));
});

test('the four rigid piston parts meet both sockets, including on pause and in wireframe', async () => {
  const glb = await loadRig();
  const { projection, view, pivot } = glb.getObjectByName('head')!.userData;
  const mesh = glb.getObjectByName('pistons') as Mesh;
  const centre = new Vector3().fromArray(pivot);
  const pair = createPistons(centre, mesh.userData);
  const pose = createView(new Matrix4().fromArray(projection), new Matrix4().fromArray(view));
  const motion = new SentinelMotion();
  const ids = mesh.geometry.toNonIndexed().getAttribute('_drive');
  assert.deepEqual([...new Set(ids.array)].sort(), [0, 1, 2, 3, 4, 6]);
  for (let i = 0; i < ids.count; i += 3) {
    assert.equal(ids.getX(i), ids.getX(i + 1));
    assert.equal(ids.getX(i), ids.getX(i + 2));
  }
  function check() {
    pose.update(motion);
    pair.update(pose.head, pose.shoulders);
    for (let i = 0; i < 2; i++) {
      const rod = pair.drive[2*i], barrel = pair.drive[2*i+1];
      const base = pair.foot[i].clone().sub(centre).applyMatrix3(pose.shoulders).add(centre);
      const top = pair.socket[i].clone().sub(centre).applyMatrix3(pose.head).add(centre);
      assert.ok(pair.foot[i].clone().applyMatrix4(rod).distanceTo(base) < 1e-6);
      assert.ok(pair.socket[i].clone().applyMatrix4(barrel).distanceTo(top) < 1e-6);
      const axis = top.clone().sub(base).normalize();
      for (const part of [rod, barrel]) {
        assert.ok(pair.axis[i].clone().transformDirection(part).distanceTo(axis) < 1e-6);
        assert.ok(Math.abs(part.determinant() - 1) < 1e-6);
      }
      const gland = pair.travel.y + pair.stroke.getComponent(i);
      assert.ok(gland > pair.travel.x + .003 && gland < pair.travel.z - .01);
    }
  }
  motion.greet();
  for (let frame = 0; frame < 432; frame++) {
    motion.advance(1 / 60);
    check();
  }
  for (const [x, y] of [[1, 0], [-1, 0], [-1, -1], [1, 1], [1, -1], [-1, 1]]) {
    motion.aim(x, y);
    for (let j = 0; j < 90; j++) {
      motion.advance(1 / 60);
      check();
    }
    if (!y) {
      assert.ok(pair.stroke.x * x < -.005 && pair.stroke.y * x > .005);
    }
  }
  const saved = pair.drive.map(m => m.toArray());
  motion.advance(0);
  check();
  assert.deepEqual(pair.drive.map(m => m.toArray()), saved);
});

test('the camera orbits after the head, without changing the registration projection', async () => {
  const { projection, view } = (await loadRig()).getObjectByName('head')!.userData;
  const pose = createView(new Matrix4().fromArray(projection), new Matrix4().fromArray(view));
  const m = new SentinelMotion();
  const original = pose.rest.clone();
  pose.update(m);
  assert.ok(pose.live.equals(original));
  m.aim(1, .5);
  ticks(m, 8);
  assert.ok(m.orbitYaw.value > 0 && m.orbitYaw.value < .5 * m.yaw.value);
  ticks(m, 100);
  pose.update(m);
  assert.ok(pose.angles.x > .34 && pose.angles.y > .09);
  assert.ok(pose.eye.distanceTo(pose.home) > .26);
  assert.ok(pose.rest.equals(original) && !pose.live.equals(original));
  m.aim(0, 0);
  ticks(m, 140);
  pose.update(m);
  assert.ok(pose.eye.distanceTo(pose.home) < 1e-5);
});
