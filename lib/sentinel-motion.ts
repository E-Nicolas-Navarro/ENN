import type { Temper } from './sentinel-temper';

// Both rigs share the same membrane topology but each has its own rest cut.
export const SENTINEL_BASE = '/studies/sentinel/live/v5/';
export const SENTINEL_FIELD = '/studies/sentinel/v6/';

// Angles in radians, fabric displacement in metres. Run the same small steps
// on touch screens and high refresh rate displays, never catch up a hidden tab.
const STEP = 1 / 120;
const FOCUS_HOLD = .86;
// Seconds into each ten-second idle cycle at which the lenses refocus.
const REFOCUS = [.8, 5.6];
const IRIS_CATCH = .30;
export const RECOGNITION = 1.12;
const LIGHT_START = .25, LIGHT_END = 2.45;
export const COLS = 33, ROWS = 17, MAX_FOLD = .033;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

function ease(t: number, start: number, end: number) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

class Servo {
  value = 0;
  velocity = 0;

  step(target: number, speed: number) {
    this.velocity += STEP * (speed ** 2 * (target - this.value) - 1.8 * speed * this.velocity);
    this.value += STEP * this.velocity;
  }
}

// A damped membrane in the seam coordinates of the hood, not a screen-space
// displacement. The crown rests on the skull. The hem and nape stay stitched.
export class Hood {
  readonly displacement = new Float32Array(COLS * ROWS);
  private readonly velocity = new Float32Array(COLS * ROWS);
  private readonly freedom = new Float32Array(COLS * ROWS);

  private dent = { x: 0, y: 0, push: 0, left: 0 };

  // A fingertip: brief, local and inwards. The membrane carries it outwards.
  press(u: number, v: number, push: number) {
    this.dent = { x: u * (COLS - 1), y: v * (ROWS - 1), push, left: .13 };
  }

  constructor() {
    for (let y = 0; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        const u = x / (COLS - 1);
        this.freedom[y * COLS + x] = Math.sin(2 * Math.PI * u) ** 2 * (1 - y / (ROWS - 1));
      }
    }
  }

  step(t: number, wind: boolean, turnSpeed: number) {
    const p = this.displacement, v = this.velocity;
    // Ease the cloth in and out of a turn rather than making velocity an
    // instantaneous force. The head drives one slow gust through the cowl.
    const turn = Math.tanh(Math.abs(turnSpeed) * 8);
    const gust = wind ? (.55 + .45 * Math.sin(.75 * t - .32)) : 0;
    const strength = wind ? .012 + .009 * gust : 0;
    const dent = this.dent, pressed = dent.left > 0;
    dent.left -= STEP;
    for (let y = 0; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        const i = y * COLS + x;
        const tension = p[i-1] + p[i+1] + p[i+COLS] + p[y ? i-COLS : i] - 4 * p[i];
        // One broad swell plus a soft, slower secondary: no short ripples.
        const wave = .42 + .55 * Math.sin(1.05 * t - .18 * x - .13 * y)
          + .07 * Math.sin(1.7 * t - .3 * x + .16 * y);
        const traveling = turn * Math.sin(.46 * t - .14 * x - .32 * y);
        const target = this.freedom[i] * (strength * wave - .0035 * traveling);
        v[i] += STEP * (280 * tension + 130 * (target - p[i]) - 14 * v[i]);
        if (pressed) v[i] += STEP * 20 * dent.push * Math.exp(-((x - dent.x) ** 2 + (y - dent.y) ** 2) / 11);
      }
    }
    for (let i = 0; i < p.length; i++) p[i] = clamp((p[i] + STEP * v[i]) / MAX_FOLD) * MAX_FOLD;
  }
}

export class SentinelMotion {
  /** Scroll depth of the hero (lib/hero-depth.ts): a slow camera push. */
  depth = 0;
  readonly hood = new Hood();
  readonly yaw = new Servo();
  readonly pitch = new Servo();
  readonly roll = new Servo();
  readonly orbitYaw = new Servo();
  readonly orbitPitch = new Servo();
  readonly shoulderYaw = new Servo();
  readonly shoulderPitch = new Servo();
  readonly shoulderRoll = new Servo();
  readonly hemLag = new Servo();
  readonly focus = new Servo();
  readonly push = new Servo();
  readonly opticLight = new Servo();
  readonly panelLight = new Servo();
  readonly iris = new Servo();
  readonly fins = [new Servo(), new Servo(), new Servo()];
  gazeX = 0;
  gazeY = 0;
  wind = true;
  /** Reactions to touch. Only the cover installs one. */
  temper: Temper | null = null;
  private time = 0;
  private carry = 0;
  private target: { x: number; y: number } | null = null;
  private releaseAt = 0;
  private focusUntil = 0;
  private lightUntil = -Infinity;
  private greetingAt = -Infinity;
  private lastInput = -Infinity;

  // The scan and the mechanics share the fixed-step clock, including pauses.
  get greetingAge() { return this.time - this.greetingAt; }

  // Position of the slat across the portrait; zero outside the single pass.
  get sunlight() {
    const age = this.greetingAge;
    return age > LIGHT_START && age < LIGHT_END ? (age - LIGHT_START) / (LIGHT_END - LIGHT_START) : 0;
  }

  // Only the cover calls this. Replaying changes the targets, never the
  // pose or the clock: the motors and cloth continue from the current frame.
  greet(restart = false) {
    // Only an explicit new take may interrupt the pass already in flight.
    if (!restart && this.greetingAge < LIGHT_END) return false;
    this.release();
    this.greetingAt = this.time;
    return true;
  }

  aim(x: number, y: number, hold = Infinity) {
    this.lastInput = this.time;
    this.target = { x: clamp(x), y: clamp(y) };
    this.releaseAt = this.time + hold;
  }

  // A touch counts as company: it postpones the idle looks around.
  notice() { this.lastInput = this.time; }
  release() { this.target = null; }
  inspect() {
    this.lastInput = this.time;
    this.focusUntil = this.time + FOCUS_HOLD;
  }

  // The cover acknowledges a press without taking control of the camera,
  // the iris or the gaze. A second tap extends the pulse from its present level.
  pulse() {
    this.lightUntil = this.time + .12;
  }

  advance(seconds: number) {
    this.carry += Math.min(.1, seconds);
    while (this.carry + 1e-10 >= STEP) {
      this.carry -= STEP;
      const t = this.time += STEP;
      const age = t - this.greetingAt;
      this.temper?.step(STEP);
      this.stepLook(t, age);
      this.stepOptics(t, age);
      this.hood.step(t, this.wind, this.yaw.velocity);
    }
  }

  private stepLook(t: number, age: number) {
    if (t >= this.releaseAt) this.release();
    const glance = Math.sin(.65 * t) ** 9;
    let x = this.target?.x ?? .075 * Math.sin(1.08 * t) + .21 * glance;
    let y = this.target?.y ?? .07 * Math.sin(1.7 * t) + .075 * glance;
    let roll = 0;
    if (Number.isFinite(age)) {
      // Glance down at the type, turn to the visitor, then cock the head.
      // A pointer or key owns the gaze immediately, even during the turn.
      if (age < 3.3) {
        const dip = ease(age, .06, .52) - ease(age, .68, 1.22);
        const lift = ease(age, .75, 1.32) - ease(age, 1.97, 3.06);
        const lean = ease(age, 1.1, 1.8) - ease(age, 2.12, 3.28);
        if (!this.target && this.lastInput <= this.greetingAt) {
          x += (-.52 - x) * dip;
          y += (-.76 - y) * dip;
          x += (.88 - x) * lift;
          y += (.59 - y) * lift;
        }
        roll = .036 * dip - .087 * lean;
      }

      // One slow turn in full colour after the scan. The outgoing angle
      // shows the side of the respirator; the return exposes the other rod.
      // Any manual input during the greeting owns the pose immediately.
      if (!this.target && this.lastInput <= this.greetingAt && age < 6.7) {
        const profile = ease(age, 2.72, 3.82) - ease(age, 4.06, 5.38);
        const settle = ease(age, 4.32, 5.58) - ease(age, 5.7, 6.7);
        x += (-.83 - x) * profile + (.47 - x) * settle;
        y += (.28 - y) * profile + (-.23 - y) * settle;
      }

      // A small look around after a quiet interval, not a looping intro.
      const quiet = t - Math.max(this.greetingAt, this.lastInput) - 7;
      if (quiet > 0) {
        const phase = quiet % 10;
        const side = Math.floor(quiet / 10) % 2 ? 1 : -1;
        const look = ease(phase, 0, .75) - ease(phase, 1.38, 2.56);
        x += (.55 * side - x) * look;
        y += (.22 * side - y) * look;
        roll = -.052 * side * look;
        // Halfway to the next look, the lenses hunt a little and re-acquire.
        const hunt = ease(phase, REFOCUS[1] - .12, REFOCUS[1]) - ease(phase, REFOCUS[1] + .5, REFOCUS[1] + 1.3);
        x += .11 * side * hunt;
        y -= .07 * hunt;
      }
    }

    // The lens finds the point first; the weight of the head follows.
    let eyeX = x, eyeY = y;
    if (this.temper) {
      const { look } = this.temper;
      x += (look.x - x) * look.head;
      y += (look.y - y) * look.head;
      roll += (look.roll - roll) * look.head;
      eyeX += (look.gazeX - eyeX) * look.eyes;
      eyeY += (look.gazeY - eyeY) * look.eyes;
    }
    this.gazeX += .24 * (eyeX - this.gazeX);
    this.gazeY += .24 * (eyeY - this.gazeY);
    this.yaw.step(x * (x > 0 ? .22 : .18), 12);
    this.pitch.step(y * .14, 11);
    this.roll.step(roll, 10);
    // Camera trails the tracking motor. It adds visible travel to the view
    // without asking the dampers for stroke beyond the mechanical stops.
    this.orbitYaw.step(.62 * this.yaw.value, 8);
    this.orbitPitch.step(.39 * this.pitch.value, 8);
    // The neck leads the heavier shoulder assembly. Match the yaw share in
    // the Blender sky bake; let only the loose hem trail it by up to 8 mm.
    this.shoulderYaw.step(this.yaw.value * .18, 8);
    this.shoulderPitch.step(this.pitch.value * .14, 7);
    this.shoulderRoll.step(-this.roll.value * .38, 7);
    this.hemLag.step(-.008 * clamp(4 * this.shoulderYaw.velocity), 10);
  }

  private stepOptics(t: number, age: number) {
    const lit = t < this.lightUntil;
    this.opticLight.step(lit ? 1 : 0, lit ? 36 : 9);
    this.panelLight.step(this.opticLight.value, 17);
    // The optical catch and the vents are visible without a click. Reserve
    // the camera push for deliberate inspection, and never double-trigger.
    const manual = t < this.focusUntil;
    let remaining = age >= RECOGNITION && this.focusUntil <= this.greetingAt
      ? RECOGNITION + FOCUS_HOLD - age : this.focusUntil - t;
    // Left alone, the optics refocus by themselves: once as the head lands
    // on each look, and once more in the stillness between two looks.
    const quiet = Number.isFinite(age) ? t - Math.max(this.greetingAt, this.lastInput) - 7 : 0;
    if (quiet > 0) {
      const phase = quiet % 10;
      for (const start of REFOCUS) remaining = Math.max(remaining, phase >= start ? start + FOCUS_HOLD - phase : 0);
    }
    const focusing = remaining > 0;
    this.focus.step(focusing ? 1 : 0, focusing ? 19 : 8);
    this.push.step(manual ? 1 : 0, manual ? 19 : 8);
    // Stop down quickly, then back off a notch as focus locks. Another tap
    // re-acquires from the current position without resetting any motors.
    const catching = remaining > FOCUS_HOLD - IRIS_CATCH;
    this.iris.step(catching ? 1 : focusing ? .66 : 0, catching ? 23 : 13);
    // Each shutter follows the previous one's halfway point, top to bottom.
    let ready = this.focus.value > .9;
    for (const fin of this.fins) {
      // Re-engage a returning leaf without sending a second closing wave.
      const open = ready || (focusing && fin.value > .15) || !!this.temper?.huff;
      fin.step(open ? 1 : 0, open ? 16 : 12);
      ready = fin.value > .5;
    }
  }
}
