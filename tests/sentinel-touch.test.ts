import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix3, Matrix4, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Cord, measureCord } from '../lib/sentinel-cords.ts';
import { createFieldRig, type FieldPose } from '../lib/sentinel-field-rig.ts';
import { SENTINEL_FIELD, SentinelMotion } from '../lib/sentinel-motion.ts';
import { Temper, type Touch } from '../lib/sentinel-temper.ts';
import { createTouch } from '../lib/sentinel-touch.ts';

async function model(name: string) {
  const data = readFileSync('public' + SENTINEL_FIELD + name + '.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer, '');
}
const lens: Touch = { zone: 'lens', x: .075, y: .17, side: 1 };
const brow: Touch = { zone: 'head', x: 0, y: .28, side: 1 };

test('without a touch the temper leaves the portrait on its original path', () => {
  const plain = new SentinelMotion(), study = new SentinelMotion();
  study.temper = new Temper();
  for (let i = 0; i < 900; i++) {
    if (i === 200) { plain.aim(.6, .3, 2); study.aim(.6, .3, 2); }
    plain.advance(1 / 60);
    study.advance(1 / 60);
  }
  assert.equal(study.yaw.value, plain.yaw.value);
  assert.equal(study.gazeX, plain.gazeX);
  assert.equal(study.temper.pitch.value, 0);
  assert.ok(Math.abs(study.temper.light.value - 1) < 1e-9);
});

test('each part answers differently and settles', () => {
  const run = (touch: Touch) => {
    const m = new SentinelMotion(), t = m.temper = new Temper();
    m.advance(.1);
    t.touch(touch);
    let lid = 0, dark = 1, pitch = 0, yaw = 0;
    for (let i = 0; i < 180; i++) {
      m.advance(1 / 60);
      lid = Math.max(lid, t.lid.value); dark = Math.min(dark, t.light.value);
      pitch = Math.max(pitch, t.pitch.value); yaw = Math.max(yaw, t.yaw.value);
    }
    assert.ok(Math.abs(t.pitch.value) < .001 && Math.abs(t.yaw.value) < .001 && Math.abs(t.lid.value) < .001);
    return { lid, dark, pitch, yaw };
  };
  const eye = run(lens), head = run(brow), hood = run({ zone: 'hood', x: .2, y: .2, side: 1 });
  assert.ok(eye.lid > 1.2 && eye.dark < .3 && eye.yaw > .03, JSON.stringify(eye));
  assert.ok(head.pitch > .08 && head.lid < 1 && head.dark > .9, JSON.stringify(head));
  assert.equal(hood.pitch, 0);
});

test('patience runs out, it peeks, and no amount of tapping traps it', () => {
  const t = new Temper();
  const wait = (s: number) => { for (let i = 0; i < s * 120; i++) t.step(1 / 120); };
  for (let i = 0; i < 8; i++) { t.touch(brow); wait(4); }
  assert.equal(t.sulking, false, 'occasional taps are fine');
  for (let i = 0; i < 5; i++) { t.touch(brow); wait(.25); }
  assert.ok(t.sulking);
  wait(1);
  assert.ok(t.look.x < -1 && t.look.gazeX < -.9);
  wait(2);
  assert.ok(t.look.gazeX > .8 && t.look.x < -.9, 'the eyes return before the head');
  const start = new Temper();
  let calm = 0;
  for (let i = 0; i < 30 * 120; i++) {
    if (i % 30 === 0) start.touch(brow);
    start.step(1 / 120);
    if (!start.sulking) calm++;
  }
  assert.ok(calm > 120);
});

test('recoil and sulk stay inside the stroke of the neck pistons', async () => {
  const { scene } = await model('sentinel');
  const pose = (await model('wardrobe')).scene.userData as FieldPose;
  const rig = createFieldRig(scene, pose);
  for (const side of [-1, 1] as const) for (const aim of [-1, 0, 1]) {
    const m = new SentinelMotion();
    m.temper = new Temper();
    for (let i = 0; i < 600; i++) {
      m.aim(aim, -aim);
      if (i % 12 === 0 && i < 300) m.temper.touch({ zone: 'lens', x: side * .15, y: .3, side });
      m.advance(1 / 60);
      rig.update(m);
      const { x, y } = rig.actuators.stroke;
      // 215 mm at rest: 137 mm rod in a 140 mm barrel, above a 21 mm boot.
      assert.ok(Math.min(x, y) > -.05 && Math.max(x, y) < .05, `${side} ${aim} ${x} ${y}`);
    }
  }
});

test('a press finds the lens, the brow and the hood on the live pose', async () => {
  const body = (await model('sentinel')).scene, suit = (await model('wardrobe')).scene;
  const rig = createFieldRig(body, suit.userData as FieldPose);
  const m = new SentinelMotion();
  m.aim(.5, .2);
  m.advance(.1); for (let i = 0; i < 60; i++) m.advance(1 / 60);
  rig.update(m);
  body.updateMatrixWorld(true); suit.updateMatrixWorld(true);
  const { probe, warm } = createTouch(rig, body, suit);
  const at = (p: Vector3) => { const q = p.clone().project(rig.camera); return probe(q.x, q.y); };
  assert.equal(at(rig.lens)?.zone, 'lens');
  assert.equal(at(rig.auxiliary)?.zone, 'lens');
  const zones = new Set<string>();
  for (let y = -.4; y < .9; y += .1) for (let x = -.9; x < .9; x += .1) {
    const hit = probe(x, y);
    if (!hit) continue;
    zones.add(hit.zone);
    if (hit.zone === 'hood') {
      assert.ok(hit.seam && hit.seam.u >= 0 && hit.seam.u <= 1);
    }
  }
  assert.deepEqual([...zones].sort(), ['head', 'hood', 'lens']);
  // Grouping the triangles is only a shortcut: every answer stays the same.
  const points: [number, number][] = [];
  for (let y = -.9; y < 1; y += .19) for (let x = -.9; x < 1; x += .19) points.push([x, y]);
  const slow = points.map(([x, y]) => probe(x, y));
  while (!warm(1));
  const fast = points.map(([x, y]) => probe(x, y));
  assert.deepEqual(fast, slow);
  assert.equal(probe(.999, .999), null);
});

test('a dent in the hood is local first, then travels and disappears', () => {
  const still = new SentinelMotion(), poked = new SentinelMotion();
  still.wind = poked.wind = false;
  poked.hood.press(.25, .3, 1);
  const diff = (i: number) => Math.abs(poked.hood.displacement[i] - still.hood.displacement[i]);
  const near = 5 * 33 + 8, far = 5 * 33 + 17;
  let peak = 0, later = 0, early = 0;
  for (let i = 0; i < 480; i++) {
    still.advance(1 / 120); poked.advance(1 / 120);
    if (i < 16) early = Math.max(early, diff(far));
    peak = Math.max(peak, diff(near)); later = Math.max(later, diff(far));
  }
  assert.ok(peak > .008, `peak ${peak}`);
  assert.ok(later > early, `${later} ${early}`);
  assert.ok(diff(near) < .0005);
});

test('the drawstrings keep their length, lag the hood and come back to rest', async () => {
  const { scene } = await model('wardrobe');
  const pivot = new Vector3(0, -.136, .068);
  for (const kind of ['tieL', 'tieR']) {
    const meshes: Mesh[] = [];
    scene.traverse(m => { if (m instanceof Mesh && m.geometry.userData.kind === kind) meshes.push(m); });
    const shape = measureCord(meshes);
    for (let i = 1; i < shape.rest.length; i++) assert.ok(shape.rest[i].y < shape.rest[i-1].y);
    const cord = new Cord(shape), chest = new Matrix3(), hood = new Matrix3(), eyelet = new Vector3();
    const last = shape.rest.length - 1;
    const pose = (yaw: number) => {
      hood.setFromMatrix4(new Matrix4().makeRotationY(yaw));
      eyelet.subVectors(shape.rest[0], pivot).applyMatrix3(hood).add(pivot);
    };
    pose(0);
    for (let i = 0; i < 240; i++) cord.update(1 / 60, eyelet, hood, chest, pivot, false);
    assert.ok(cord.nodes[last].distanceTo(shape.rest[last]) < .002, 'rests where it was modelled');
    let lagged = false, swings = 0, sign = 0;
    for (let i = 0; i < 420; i++) {
      pose(.22 * Math.min(1, i / 12));
      const before = cord.nodes[last].x;
      cord.update(1 / 60, eyelet, hood, chest, pivot, false);
      const root = eyelet.x - shape.rest[0].x, tip = cord.nodes[last].x - shape.rest[last].x;
      if (i === 5 && Math.abs(tip) < Math.abs(root)) lagged = true;
      const v = cord.nodes[last].x - before;
      if (Math.abs(v) > 2e-5 && Math.sign(v) !== sign) { sign = Math.sign(v); swings++; }
      for (let k = 1; k <= last; k++) {
        const rest = shape.rest[k].distanceTo(shape.rest[k-1]);
        const ratio = cord.nodes[k].distanceTo(cord.nodes[k-1]) / rest;
        assert.ok(ratio > .95 && ratio < 1.05, `${kind} ${i} ${k} ${ratio}`);
      }
    }
    assert.ok(lagged, 'the tip trails the eyelet');
    assert.ok(swings >= 2 && swings < 24, `${kind} swings ${swings}`);
    const held = cord.nodes[last].clone();
    for (let i = 0; i < 60; i++) cord.update(1 / 60, eyelet, hood, chest, pivot, false);
    assert.ok(cord.nodes[last].distanceTo(held) < .0006, 'no jitter at rest');
  }
});

const seconds = (t: Temper, s: number, each?: (i: number) => void) => {
  for (let i = 0; i < s * 120; i++) { each?.(i); t.step(1 / 120); }
};

test('a rush at the face startles it, an ordinary move does not, and it gets used to it', () => {
  // One portrait height covered in the given time, next to the face.
  const cross = (t: Temper, time: number, near = true) => {
    let peak = 0;
    t.sense(0, .5, near, 1);
    seconds(t, 1, i => {
      if (i <= time * 120) t.sense(i / (time * 120), .5, near, 1);
      peak = Math.max(peak, t.pitch.value);
    });
    t.leave();
    return peak;
  };
  assert.equal(cross(new Temper(), .7), 0);
  assert.equal(cross(new Temper(), .12, false), 0, 'far from the face');
  const t = new Temper();
  const first = cross(t, .12);
  assert.ok(first > .06, `${first}`);
  seconds(t, 1);
  assert.ok(cross(t, .12) < first * .8);
});

test('it leans towards a still pointer, then loses interest', () => {
  const t = new Temper();
  t.sense(.5, .5, true, 1);
  seconds(t, .9);
  assert.ok(t.lean.value === 0 && !t.busy);
  seconds(t, 1.6);
  assert.ok(t.lean.value > .9 && t.lid.value > .2 && t.busy);
  t.sense(.505, .5, true, 1); // a trembling hand is still a still hand
  seconds(t, .3);
  assert.ok(t.busy);
  seconds(t, 7);
  assert.ok(t.lean.value < .02 && !t.busy);
  t.sense(.6, .5, true, 1);
  seconds(t, 2);
  assert.ok(t.busy);
  t.leave();
  seconds(t, 2);
  assert.ok(t.lean.value < .02);
});

test('a link takes the eyes first, gets a second opinion, and lets go', () => {
  const t = new Temper();
  t.watch({ x: -.7, y: -.5 });
  seconds(t, .1);
  assert.ok(t.look.eyes > .5 && t.look.head < .3);
  seconds(t, .7);
  assert.ok(t.look.head > .95 && t.look.gazeX === -.7);
  seconds(t, .7);
  assert.ok(t.look.gazeX > 1 && t.look.x === -.7, 'only the eyes check on the visitor');
  seconds(t, .7);
  assert.equal(t.look.gazeX, -.7);
  t.watch(null);
  seconds(t, 1);
  assert.ok(t.look.head === 0 && t.look.eyes === 0 && !t.busy);
});

test('a pulled drawstring stretches to a limit, whips back and rests where it was', async () => {
  const { scene } = await model('wardrobe');
  const pivot = new Vector3(0, -.136, .068), still = new Matrix3();
  for (const kind of ['tieL', 'tieR']) {
    const meshes: Mesh[] = [];
    scene.traverse(m => { if (m instanceof Mesh && m.geometry.userData.kind === kind) meshes.push(m); });
    const shape = measureCord(meshes), { rest } = shape, last = rest.length - 1;
    const cord = new Cord(shape), eyelet = rest[0].clone();
    const run = (s: number, each?: () => void) => {
      for (let i = 0; i < s * 60; i++) { cord.update(1 / 60, eyelet, still, still, pivot, false); each?.(); }
    };
    run(3);
    const settled = cord.nodes[last].clone();
    for (const goal of [new Vector3(.3, -.1, .3), new Vector3(-.4, .2, .2), new Vector3(0, -.6, .1)]) {
      cord.hold(last, goal.add(eyelet));
      run(1.5);
      let length = 0;
      for (let i = 1; i < last; i++) length += rest[i].distanceTo(rest[i-1]);
      const ratio = cord.nodes[last-1].distanceTo(eyelet) / length;
      assert.ok(ratio > 1.15 && ratio < 1.34, `${kind} ${ratio}`);
      assert.ok(cord.tension > .5);
      const metal = cord.nodes[last].distanceTo(cord.nodes[last-1]) / rest[last].distanceTo(rest[last-1]);
      assert.ok(Math.abs(metal - 1) < .05, 'the ferrule never stretches');
      cord.drop();
      assert.equal(cord.tension, 0);
      let far = 0;
      run(6, () => { far = Math.max(far, ...cord.nodes.map(p => p.distanceTo(eyelet))); });
      assert.ok(far < 1.4 * (length + .05), `${far}`);
      assert.ok(cord.nodes[last].distanceTo(settled) < .003, `${kind} ${cord.nodes[last].distanceTo(settled)}`);
    }
  }
});
