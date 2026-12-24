import { type Camera, type IUniform, Matrix3, Mesh, type Object3D, Vector3 } from 'three';
import { COLS, MAX_FOLD, ROWS } from './sentinel-motion.ts';

export const CORD_NODES = 10;
const STEP = 1 / 180;
const GRAVITY = 9.81;
const GIVE = .32; // most a pulled lace can stretch, as a share of its length
const COLLAR = .008; // how far a tail may sink into the padded chest

const smooth = (v: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

export type CordShape = {
  rest: Vector3[];
  /** Seam coordinates of the eyelet, to ride the moving cloth. */
  seam: [number, number];
};

// The lace runs downhill from its eyelet, so height alone orders it. The last
// segment is the metal ferrule: two nodes hold its ends and it never bends.
export function measureCord(meshes: Mesh[]): CordShape {
  const lace = meshes.find(m => (m.material as { name: string }).name.includes('Lace'));
  const metal = meshes.filter(m => m !== lace);
  if (!lace || !metal.length) throw new Error('Missing Sentinel drawstring');
  const read = (mesh: Mesh) => {
    const p = mesh.geometry.getAttribute('position');
    return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i));
  };
  const points = read(lace), tip = metal.flatMap(read);
  const top = Math.max(...points.map(p => p.y));
  const ferrule = Math.max(...tip.map(p => p.y)), end = Math.min(...tip.map(p => p.y));
  const levels = Array.from({ length: CORD_NODES - 1 }, (_, i) =>
    top - .004 + (ferrule - top + .004) * i / (CORD_NODES - 2));
  const centre = (cloud: Vector3[], y: number, reach: number) => {
    let near = cloud.filter(p => Math.abs(p.y - y) < reach);
    if (near.length < 4) near = [...cloud].sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y)).slice(0, 4);
    const mean = near.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(near.length);
    mean.y = y;
    return mean;
  };
  const rest = levels.map(y => centre(points, y, .009));
  rest.push(centre(tip, end, .006));
  const seams = lace.geometry.getAttribute('_seam');
  const p = lace.geometry.getAttribute('position');
  let root = 0;
  for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(root)) root = i;
  return { rest, seam: [seams.getX(root), seams.getY(root)] };
}

function tangents(path: Vector3[], out: Vector3[]) {
  const last = path.length - 1;
  for (let i = 0; i <= last; i++) {
    const rigid = i >= last - 1;
    out[i].subVectors(path[rigid ? last : i + 1], path[rigid ? last - 1 : Math.max(0, i - 1)]).normalize();
  }
}

// A short hanging rope in world space. It leaves the eyelet stiffly, inherits
// the movement of the hood through its root and carries a metal tip. Resting
// and moving are the same solve: there is no separate idle animation.
export class Cord {
  readonly shape: CordShape;
  readonly nodes: Vector3[];
  readonly directions: Vector3[];
  readonly restDirections: Vector3[];
  private readonly previous: Vector3[];
  private readonly lengths: number[];
  private readonly fall: number[] = [];
  private readonly target = new Vector3();
  private readonly speed = new Vector3();
  private readonly root = new Vector3();
  private readonly from = new Vector3();
  private readonly link = new Vector3();
  private readonly inverse = new Matrix3();
  private held = 0;
  private stretched = 0;
  private stretch = 1;
  private readonly goal = new Vector3();
  private carry = 0;
  private time: number;
  private started = false;

  constructor(shape: CordShape, phase = 0) {
    this.shape = shape;
    const { rest } = shape;
    this.time = phase;
    this.nodes = rest.map(p => p.clone());
    this.previous = rest.map(p => p.clone());
    this.directions = rest.map(() => new Vector3());
    this.restDirections = rest.map(() => new Vector3());
    this.lengths = rest.slice(1).map((p, i) => p.distanceTo(rest[i]));
    let sum = 0;
    for (const length of [0, ...this.lengths]) this.fall.push(sum += length);
    tangents(rest, this.restDirections);
    tangents(this.nodes, this.directions);
  }

  /** How hard it is being pulled, from 0 to 1. */
  get tension() { return this.held ? Math.min(1, (this.stretch - 1) / GIVE) : 0; }

  // The ferrule is held by its upper end, so it keeps hanging from the hand.
  hold(node: number, goal: Vector3) {
    this.held = this.stretched = Math.max(2, Math.min(this.nodes.length - 2, node));
    this.goal.copy(goal);
  }
  drop() { this.held = 0; }

  update(seconds: number, eyelet: Vector3, hood: Matrix3, chest: Matrix3, pivot: Vector3, wind: boolean) {
    const { nodes, previous, root } = this;
    if (!this.started) {
      this.started = true;
      root.copy(eyelet);
      nodes.forEach((p, i) => {
        p.subVectors(this.shape.rest[i], this.shape.rest[0]).applyMatrix3(chest).add(eyelet);
        previous[i].copy(p);
      });
    }
    this.from.copy(root);
    this.carry += Math.min(.1, seconds);
    const count = Math.floor((this.carry + 1e-9) / STEP);
    this.carry -= count * STEP;
    for (let n = 1; n <= count; n++) {
      // Interpolate the frame's motion: a jump would whip the whole cord.
      root.lerpVectors(this.from, eyelet, n / count);
      this.solve(hood, chest, pivot, wind);
    }
    tangents(nodes, this.directions);
  }

  private solve(hood: Matrix3, chest: Matrix3, pivot: Vector3, wind: boolean) {
    const { nodes, previous, lengths, fall, target, speed, root } = this;
    const { rest } = this.shape;
    const t = this.time += STEP, last = nodes.length - 1;
    const total = fall[last];
    const inverse = this.inverse.copy(chest).transpose();
    previous[0].copy(nodes[0]);
    nodes[0].copy(root);
    const held = this.held;
    let stretch = 1;
    if (held) {
      // Free up to its own length, then ever harder to pull, never endless.
      const reach = fall[held], away = target.subVectors(this.goal, root).length();
      const slack = GIVE * reach;
      const length = away > reach ? reach + slack * (1 - Math.exp((reach - away) / slack)) : away;
      stretch = Math.max(1, length / reach);
      previous[held].copy(nodes[held]);
      nodes[held].lerp(target.multiplyScalar(length / Math.max(1e-6, away)).add(root), .2);
    }
    // Taut lace shortens in a few hundredths: that is what cracks the whip.
    this.stretch += (held ? .2 : .14) * (stretch - this.stretch);
    for (let i = 1; i <= last; i++) {
      if (i === held) continue;
      const p = nodes[i], s = fall[i] / total;
      speed.subVectors(p, previous[i]).divideScalar(STEP);
      previous[i].copy(p);
      // Near the knot the lace keeps the angle of the hood. Below it, only
      // gravity and the slope of the chest decide where it settles.
      target.subVectors(rest[i], rest[0]);
      const upright = smooth(s, .03, .3);
      const local = this.link.copy(target).applyMatrix3(hood);
      target.applyMatrix3(chest).lerp(local, 1 - upright).add(root);
      // Restoring rate of a pendulum of this length, plus bending stiffness.
      const rate = 1.15 * GRAVITY / Math.max(.02, fall[i]) + 900 * (1 - smooth(s, 0, .45));
      const drag = 2 * .17 * Math.sqrt(rate);
      if (wind) {
        const gust = .5 + .5 * Math.sin(.41 * t + 1.3);
        const lag = 1.4 * s;
        speed.x += STEP * s * gust * (.34 * Math.sin(1.9 * t - lag) + .17 * Math.sin(4.3 * t - 2 * lag));
        speed.z += STEP * s * gust * .24 * Math.sin(2.6 * t - lag + .8);
      }
      speed.addScaledVector(target.sub(p), rate * STEP);
      speed.multiplyScalar(1 / (1 + drag * STEP)).clampLength(0, 4);
      p.addScaledVector(speed, STEP);
    }
    for (let k = 0; k < 16; k++) {
      for (let i = 1; i <= last; i++) {
        const a = nodes[i - 1], b = nodes[i];
        const delta = this.link.subVectors(b, a);
        const stretch = 1 - lengths[i - 1] * (i <= this.stretched ? this.stretch : 1) / Math.max(1e-6, delta.length());
        // The ferrule is heavier than a length of lace.
        const wa = i === 1 || i - 1 === held ? 0 : 1, wb = i === held ? 0 : i >= last - 1 ? .45 : 1;
        a.addScaledVector(delta, stretch * wa / (wa + wb));
        b.addScaledVector(delta, -stretch * wb / (wa + wb));
      }
      for (let i = 3; i <= last; i++) {
        // The modelled lace lies on the collar, so its own profile is the
        // slope of the cloth. Find it at the node's current height: a cord
        // pulled up by the hood slides over the slope, not off a fixed peg.
        if (i === held) continue;
        const p = nodes[i];
        const q = this.link.subVectors(p, pivot).applyMatrix3(inverse).add(pivot);
        let j = 1;
        while (j < last && q.y < rest[j].y) j++;
        const slope = (rest[j].z - rest[j-1].z) / (rest[j].y - rest[j-1].y);
        const depth = rest[j].z + (q.y - rest[j].y) * slope - COLLAR - q.z;
        if (depth <= 0) continue;
        q.set(0, -slope, 1).multiplyScalar(depth / (1 + slope * slope)).applyMatrix3(chest);
        p.add(q);
        // Cloth on cloth: lose part of the slide, never gain speed from it.
        previous[i].add(q).lerp(p, .02);
      }
    }
    if (held === last - 1) {
      // Hanging straight from the hand: metal keeps its length over the slope.
      const tip = this.link.subVectors(nodes[last], nodes[held]).setLength(lengths[held]);
      nodes[last].addVectors(nodes[held], tip);
    }
  }
}

// Both ropes, attached to the same eyelets and cloth the shader draws.
export function createCords(suit: Object3D, field: Record<string, IUniform>, pivot: Vector3,
  hood: Matrix3, chest: Matrix3) {
  const cords = (['tieL', 'tieR'] as const).map((kind, i) => {
    const meshes: Mesh[] = [];
    suit.traverse(m => { if (m instanceof Mesh && m.geometry.userData.kind === kind) meshes.push(m); });
    const cord = new Cord(measureCord(meshes), i * 2.7);
    return {
      cord, eyelet: new Vector3(),
      uniforms: {
        cordAt: { value: cord.nodes }, cordAxis: { value: cord.directions },
        stockAt: { value: cord.shape.rest }, stockAxis: { value: cord.restDirections },
      },
    };
  });
  const bent = new Vector3(), a = new Vector3(), b = new Vector3(), goal = new Vector3();
  // The hand: which cord, where along it, and the pointer in the portrait's
  // clip space. The world point is found again each frame, since the camera
  // follows the head while the finger stays put.
  let hand: { index: number; node: number; x: number; y: number; dx: number; dy: number; z: number; from: Vector3 } | null = null;
  function pull(camera: Camera) {
    if (!hand) return;
    const { cord } = cords[hand.index];
    goal.set(hand.x + hand.dx, hand.y + hand.dy, hand.z).unproject(camera);
    // Lift it off the chest as it leaves its place.
    const lift = Math.min(.035, .4 * goal.distanceTo(hand.from));
    goal.add(a.subVectors(camera.position, goal).setLength(lift));
    cord.hold(hand.node, goal);
  }
  function cloth(u: number, v: number, axis: number) {
    const folds = field.cloth.value.image.data as Uint8Array;
    const x = u * (COLS - 1), y = v * (ROWS - 1);
    const i = Math.min(COLS - 2, Math.floor(x)), j = Math.min(ROWS - 2, Math.floor(y));
    const at = (a: number, b: number) => (folds[4 * (b * COLS + a) + axis] - 128) / 127 * MAX_FOLD;
    const f = x - i, g = y - j;
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  }
  return {
    uniforms: cords.map(c => c.uniforms),
    /** The nearest cord within reach, all in clip space. `aspect` squares it. */
    pick(camera: Camera, x: number, y: number, reach: number, aspect: number) {
      let best = reach, found: { index: number; node: number } | null = null;
      cords.forEach(({ cord }, index) => {
        a.copy(cord.nodes[0]).project(camera);
        for (let i = 1; i < cord.nodes.length; i++) {
          b.copy(cord.nodes[i]).project(camera);
          const ex = (b.x - a.x) * aspect, ey = b.y - a.y, px = (x - a.x) * aspect, py = y - a.y;
          const t = Math.min(1, Math.max(0, (ex * px + ey * py) / Math.max(1e-9, ex * ex + ey * ey)));
          const d = Math.hypot(px - t * ex, py - t * ey);
          if (d < best) { best = d; found = { index, node: t < .5 ? i - 1 : i }; }
          a.copy(b);
        }
      });
      return found as { index: number; node: number } | null;
    },
    grab(camera: Camera, { index, node }: { index: number; node: number }, x: number, y: number) {
      const { nodes } = cords[index].cord;
      node = Math.max(2, Math.min(nodes.length - 2, node));
      a.copy(nodes[node]).project(camera);
      hand = { index, node, x, y, dx: a.x - x, dy: a.y - y, z: a.z, from: nodes[node].clone() };
    },
    drag(x: number, y: number) { if (hand) { hand.x = x; hand.y = y; } },
    drop() {
      if (hand) cords[hand.index].cord.drop();
      hand = null;
    },
    /** What the hood feels from the hand, if there is one. */
    get pull() {
      if (!hand) return null;
      const { cord, eyelet } = cords[hand.index];
      return { amount: cord.tension, side: (eyelet.x < pivot.x ? -1 : 1) as 1 | -1, seam: cord.shape.seam };
    },
    update(seconds: number, wind: boolean, camera: Camera) {
      pull(camera);
      for (const { cord, eyelet } of cords) {
        // Same transform as HOOD in sentinel-wardrobe.ts, for one point.
        const origin = cord.shape.rest[0], [u, v] = cord.shape.seam;
        const high = smooth(origin.y, -.335, -.085);
        eyelet.subVectors(origin, pivot).applyMatrix3(chest);
        bent.subVectors(origin, pivot).applyMatrix3(hood);
        eyelet.lerp(bent, high).add(pivot);
        const reach = .25 + .75 * high;
        eyelet.x += reach * cloth(u, v, 0);
        eyelet.y += reach * cloth(u, v, 2);
        eyelet.z -= reach * cloth(u, v, 1);
        cord.update(seconds, eyelet, hood, chest, pivot, wind);
      }
    },
  };
}
