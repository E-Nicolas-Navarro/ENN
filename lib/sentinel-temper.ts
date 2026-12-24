// What a touch feels like to the robot. Pure state on the motion's fixed
// clock: no meshes, no DOM. Every output is an offset or a blend, so with no
// touches the head follows exactly the same path as on the cover.
export type Touch = {
  zone: 'lens' | 'head' | 'hood';
  /** Metres from the neck pivot to the contact, seen from the front. */
  x: number; y: number;
  /** Horizontal side of the portrait that was touched. */
  side: 1 | -1;
  /** A released drawstring slaps back, from 0 to 1. */
  snap?: number;
};

const PATIENCE = 3.6, CALM = .4;
const COST = { lens: 1.35, head: 1, hood: .7 };
// Seconds into a sulk: turned away, a sideways peek, away again, and back.
const AWAY = .5, PEEK = 2.9, CAUGHT = 4.1, BACK = 5, OVER = 6.4;
// Pointer travel, in portrait heights over the last tenth of a second.
const STARTLE = .27, STILL = .02;
// Seconds of stillness before it leans in, and before it loses interest.
const CURIOUS = 1.1, BORED = 7;
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

function ease(t: number, start: number, end: number) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

class Spring {
  value = 0;
  velocity = 0;
  step(h: number, target: number, speed: number, damping: number) {
    this.velocity += h * (speed ** 2 * (target - this.value) - 2 * damping * speed * this.velocity);
    this.value += h * this.velocity;
  }
}

export class Temper {
  // The skull is heavy: it gives, passes the rest position once, and stops.
  readonly yaw = new Spring();
  readonly pitch = new Spring();
  readonly roll = new Spring();
  readonly lid = new Spring();
  readonly light = new Spring();
  /** Leaning towards a pointer that stays still by the face. */
  readonly lean = new Spring();
  /** Blend towards a commanded look. The eyes and the head are separate. */
  readonly look = { x: 0, y: 0, roll: 0, head: 0, gazeX: 0, gazeY: 0, eyes: 0, linkX: 0, linkY: 0 };
  huff = false;
  irritation = 0;
  private time = 0;
  private last: Touch | null = null;
  private touchedAt = -Infinity;
  private sulkAt = -Infinity;
  private repeats = 0;

  private readonly mouse = { x: 0, y: 0, near: false, side: 1, known: false, ax: 0, ay: 0, restAt: 0 };
  private travel = 0;
  private rush = 0;
  private startledAt = -Infinity;
  private habit = 0;
  private link: { x: number; y: number } | null = null;
  private linkAt = -Infinity;
  private linkBlend = 0;
  private pull = { side: 1, amount: 0 };

  constructor() { this.light.value = 1; }

  get sulking() { return this.time - this.sulkAt < OVER; }

  /** Something has its attention: the idle looks around must wait. */
  get busy() { return this.curious || !!this.link || this.pull.amount > 0; }

  private get curious() {
    const rest = this.time - this.mouse.restAt;
    return this.mouse.near && !this.link && !this.sulking && !this.pull.amount
      && rest > CURIOUS && rest < BORED && this.time - this.touchedAt > 1.6;
  }

  /** Pointer in portrait heights, in a frame that does not follow the head. */
  sense(x: number, y: number, near: boolean, side: 1 | -1) {
    const m = this.mouse;
    if (m.known) this.travel += Math.hypot(x - m.x, y - m.y);
    if (!m.known || !m.near || Math.hypot(x - m.ax, y - m.ay) > STILL) {
      m.ax = x; m.ay = y; m.restAt = this.time;
    }
    Object.assign(m, { x, y, near, side, known: true });
  }

  leave() { this.mouse.near = this.mouse.known = false; }

  /** A link under the pointer or the keyboard focus, in look units. */
  watch(target: { x: number; y: number } | null) {
    if (target) {
      this.link = { x: clamp(target.x, 1), y: clamp(target.y, 1) };
      this.linkAt = this.time;
      Object.assign(this.look, { linkX: this.link.x, linkY: this.link.y });
    } else this.link = null;
  }

  /** The hood is being pulled by a drawstring, from 0 to 1. */
  tug(side: 1 | -1, amount: number) { this.pull.side = side; this.pull.amount = amount; }

  reset() {
    this.leave();
    this.travel = this.rush = this.habit = this.pull.amount = 0;
    this.startledAt = -Infinity;
    this.irritation = 0;
    this.last = null;
    this.touchedAt = this.sulkAt = -Infinity;
  }

  touch(contact: Touch) {
    const { zone, x, y, side } = contact;
    this.last = contact;
    this.touchedAt = this.time;
    if (zone !== 'hood') {
      // A push along the view: torque grows with the distance to the neck.
      const force = zone === 'lens' ? 1.25 : 1;
      this.yaw.velocity = clamp(this.yaw.velocity + force * clamp(x, .15) * 17, 3);
      this.pitch.velocity = clamp(this.pitch.velocity + force * clamp(y, .3) * 13, 3.6);
      this.roll.velocity = clamp(this.roll.velocity - side * force * .75, 1.6);
    }
    if (this.sulking) {
      // Caught peeking, or poked again: look away once more. Twice at most,
      // so that a visitor can never hold the portrait in this state.
      if (this.repeats < 2 && this.time - this.sulkAt > AWAY) {
        this.repeats++;
        this.sulkAt = this.time - AWAY;
      }
      return;
    }
    this.irritation += COST[zone];
    if (this.irritation < PATIENCE) return;
    this.irritation = 0;
    this.repeats = 0;
    this.sulkAt = this.time;
  }

  step(h: number) {
    this.time += h;
    this.irritation = Math.max(0, this.irritation - CALM * h);
    this.stepMouse(h);
    // A drawstring drags the head down to its side. Leaning in is the same
    // neck, slower. Letting go leaves both to the springs.
    const { side: tie, amount } = this.pull, lean = this.lean.value;
    this.yaw.step(h, .055 * tie * amount, 11, .42);
    this.pitch.step(h, -.065 * amount - .045 * lean, 10, .42);
    this.roll.step(h, -.075 * tie * amount - .06 * this.mouse.side * lean, 11, .46);

    const since = this.time - this.touchedAt, age = this.time - this.sulkAt;
    const zone = this.last?.zone;
    const look = this.look;
    let lid = 0, light = 1;
    look.head = look.eyes = 0;
    this.huff = false;

    if (age < OVER) {
      const turn = ease(age, 0, AWAY) * (1 - ease(age, BACK, OVER));
      const peek = ease(age, PEEK, PEEK + .22) * (1 - ease(age, CAUGHT, CAUGHT + .16));
      look.head = turn;
      // The portrait already rests three-quarters to the left. Turning right
      // would face the visitor, so the cold shoulder is always to the left.
      look.x = -1.6 + .25 * peek;
      look.y = .5 - .25 * peek;
      look.roll = -.05 * turn;
      // Only the lenses come back to check whether the visitor is still there.
      look.eyes = turn;
      look.gazeX = 2.1 * peek - 1;
      look.gazeY = .35 - .45 * peek;
      lid = turn * (.95 - .55 * peek);
      light = 1 - turn * (.62 - .4 * peek);
      this.huff = age < .75;
    } else if (this.last && since < 1.6) {
      const { side } = this.last;
      if (this.last.snap) lid = 1.2 * this.last.snap * ease(since, .03, .08) * (1 - ease(since, .18, .5));
      if (zone === 'lens') {
        const shut = ease(since, 0, .05) * (1 - ease(since, .2, .55));
        lid = 1.55 * shut;
        light = 1 - .92 * ease(since, 0, .04) * (1 - ease(since, .13, .34));
        look.eyes = ease(since, 0, .06) * (1 - ease(since, .5, .95));
        look.gazeX = -side;
        look.gazeY = .5;
      } else if (zone === 'head') {
        lid = .7 * ease(since, 0, .06) * (1 - ease(since, .12, .4));
      } else {
        // Someone tugged the hood: look that way to see who it was.
        const turn = ease(since, .14, .42) * (1 - ease(since, 1.05, 1.6));
        look.head = turn;
        look.eyes = ease(since, .06, .2) * (1 - ease(since, 1.05, 1.5));
        look.x = look.gazeX = .95 * side;
        look.y = look.gazeY = .16;
        look.roll = -.03 * side * turn;
      }
      // One warning before the patience runs out.
      this.huff = this.irritation > PATIENCE - 1.5 && since < .65;
    } else if (this.time - this.startledAt < .9) {
      const shock = this.time - this.startledAt;
      lid = 1.3 * ease(shock, 0, .05) * (1 - ease(shock, .14, .4));
      light = 1 - .6 * ease(shock, 0, .04) * (1 - ease(shock, .1, .3));
      this.huff = shock < .5;
    } else if (this.linkBlend > .001) {
      // Eyes, then head. If you are still there, it checks that you are
      // looking at the same thing and goes back to it.
      const seen = this.time - this.linkAt;
      const check = this.link ? ease(seen, 1.15, 1.28) - ease(seen, 1.8, 1.95) : 0;
      look.head = this.linkBlend * ease(seen, .06, .3);
      look.eyes = this.linkBlend * ease(seen, 0, .08);
      look.x = look.linkX;
      look.y = look.linkY;
      look.roll = .035 * Math.sign(look.linkX);
      look.gazeX = look.linkX + (1.1 - look.linkX) * check;
      look.gazeY = look.linkY + (-.1 - look.linkY) * check;
      lid = this.link ? .5 * ease(seen, .15, .25) * (1 - ease(seen, .5, .8)) : 0;
    } else if (this.curious) {
      // Stop down past the point, then settle on it.
      const near = this.time - this.mouse.restAt - CURIOUS;
      lid = .8 * ease(near, .1, .3) - .4 * ease(near, .5, .8);
    }
    if (amount > .8) this.huff = true;
    this.lean.step(h, this.curious ? 1 : 0, 5.5, 1);
    this.lid.step(h, lid, 52, .9);
    this.light.step(h, light, 48, .95);
  }

  private stepMouse(h: number) {
    this.rush = (this.rush + this.travel) * Math.exp(-h / .09);
    this.travel = 0;
    // The same scare works less each time, and recovers in a while.
    this.habit = Math.max(0, this.habit - h / 9);
    this.linkBlend += (1 - Math.exp(-h / .09)) * ((this.link ? 1 : 0) - this.linkBlend);
    if (!this.mouse.near || this.sulking || this.pull.amount || this.time - this.startledAt < 1.4
      || this.time - this.touchedAt < .8 || this.rush < STARTLE * (1 + .7 * this.habit)) return;
    const fright = 1 / (1 + .5 * this.habit);
    this.startledAt = this.time;
    this.habit = Math.min(3, this.habit + 1);
    this.pitch.velocity = clamp(this.pitch.velocity + 1.9 * fright, 3.6);
    this.yaw.velocity = clamp(this.yaw.velocity - 1.1 * this.mouse.side * fright, 3);
  }
}
