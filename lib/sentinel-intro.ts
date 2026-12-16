import { RECOGNITION } from './sentinel-motion.ts';

export type IntroMode = 'boot' | 'replay';
export const INTRO_END = 3.1;
export const SETTLED = { scatter: 0, acquire: 0, slip: 0, guides: 0, lock: 1, ignite: 1, wind: 1 };
export type IntroState = typeof SETTLED;

function ease(t: number, start: number, end: number) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

// The optics lead. Most grains settle into the material as the head lifts;
// the ones caught by the wind have another beat to drift past the portrait.
export function introState(t: number, mode: IntroMode): IntroState {
  if (t >= INTRO_END) return SETTLED;
  const enter = mode === 'boot' ? 1 : ease(t, 0, .34);
  const acquire = enter * (1 - ease(t, RECOGNITION - .12, RECOGNITION + .42));
  const align = 1 - ease(t, .05, .57);
  const correct = ease(t, .68, .86) * (1 - ease(t, .86, RECOGNITION));
  const scatter = enter * (1 - ease(t, RECOGNITION - .42, RECOGNITION + .56));
  const flare = ease(t, RECOGNITION - .06, RECOGNITION + .13)
    * (1 - ease(t, RECOGNITION + .13, RECOGNITION + .56));
  return {
    scatter,
    acquire,
    slip: acquire * (.95 * align + .64 * correct),
    guides: enter * ease(t, .0, .18) * (1 - ease(t, 1.85, 2.5)),
    lock: .66 * ease(t, .12, .48) + .34 * ease(t, .82, RECOGNITION + .14),
    ignite: 1 - .38 * scatter + 1.05 * flare,
    // Phase, not opacity: the shader gives each wisp its own takeoff and landing.
    wind: Math.max(0, (t - RECOGNITION) / (INTRO_END - RECOGNITION)),
  };
}
