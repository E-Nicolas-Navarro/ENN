import { ClothPresets, createClothGrid, createWorld, type World } from 'nedo-web-sim';
import { createWebGLReadbackBridge } from 'nedo-web-sim/webgl';
import { COLS, ROWS, SENTINEL_BASE, SENTINEL_FIELD } from './sentinel-motion.ts';

// The pattern already has its drape. Work in the moving head frame, with
// reduced gravity, and retain the rest angles instead of ironing the folds.
export const physics = {
  fixedDt: 1 / 180, maxSubsteps: 4, solverIterations: 5,
  gravity: [0, 0, -1.2] as [number, number, number],
  contact: { selfContact: false, bodyContactRadius: .005 },
};

export function addHood(world: World, positions: Float32Array, fitted = false) {
  if (positions.length !== COLS * ROWS * 3) throw new Error('Invalid hood pattern');
  const { triangles } = createClothGrid({ segmentsX: COLS - 1, segmentsY: ROWS - 1 });
  const pinnedVertices: number[] = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = i % COLS, y = Math.floor(i / COLS);
    if (!x || x === COLS - 1 || y === ROWS - 1 || positions[3 * i + 2] > .232) {
      pinnedVertices.push(i);
    }
  }
  const body = world.addCloth({
    positions, triangles, pinnedVertices, preserveRestCurvature: true,
    material: { ...ClothPresets.denim, strainDamping: .002, dampingRate: 3 },
  });
  // Loose stitches to the lining resist long-term creep under a sustained
  // gust. Leave the front hem free, and support progressively more at the back.
  for (let y = 1; y < ROWS - 1; y += 2) {
    for (let x = 1; x < COLS - 1; x += 2) {
      const i = y * COLS + x;
      if (pinnedVertices.includes(i)) continue;
      world.addSpring({
        body, vertexIndex: i, stiffness: .55 + .045 * y, damping: .016,
        target: [positions[3*i], positions[3*i+1], positions[3*i+2]],
      });
    }
  }
  // Approximate only the cranium. The shoulder seam is constrained above.
  world.addCollider(fitted
    ? { type: 'sphere', center: [-.03, -.041, .035], radius: .201 }
    : { type: 'sphere', center: [-.018, 0, 0], radius: .212 });
  return body;
}

export async function createNeuralHood(signal: AbortSignal, fitted = false) {
  const data = await fetch((fitted ? SENTINEL_FIELD : SENTINEL_BASE) + 'pattern.bin', { signal });
  if (!data.ok) throw new Error('Missing hood pattern');
  const rest = new Float32Array(await data.arrayBuffer());
  signal.throwIfAborted();
  const world = await createWorld({
    ...physics, precision: 'auto', preloadPipelines: ['cloth'],
    weights: new URL('nedo-web-sim/assets/weights/nedo-2026-12-05.fp32.nedw', import.meta.url),
  });
  try {
    signal.throwIfAborted();
    const body = addHood(world, rest, fitted);
    const bridge = createWebGLReadbackBridge({ world, body, includeNormals: false });
    const next = new Float32Array(rest.length);
    const offsets = new Float32Array(rest.length);
    let ready = false, lost = false, pending = 0;
    world.on('deviceLost', () => { lost = true; });
    world.on('nanDetected', () => { lost = true; });

    function step(dt: number, wind: boolean, speed: number) {
      if (lost) throw new Error('WebGPU solver interrupted');
      // Never accumulate work behind a slow GPU. The WebGL view keeps moving
      // with the last good snapshot until a new one is available.
      if (bridge.consumeLatest(next)) {
        for (let i = 0; i < next.length; i++) {
          const delta = next[i] - rest[i];
          if (!Number.isFinite(delta) || Math.abs(delta) > .25) throw new Error('Unstable hood');
          offsets[i] = .04 * Math.tanh(delta / .04);
        }
        ready = true;
        pending = 0;
      }
      if (!bridge.getStats().inFlight) {
        const t = world.simTime;
        const gust = wind ? 2.1 + 3.7 * Math.sin(3.8 * t) + 1.4 * Math.sin(7 * t) : 0;
        world.setGravity([gust - 3.2 * speed, -.23 * gust, -1.2 + .19 * gust]);
        const before = world.stepCount;
        world.advance(dt);
        if (world.stepCount > before) bridge.scheduleReadback();
      }
      pending += dt;
      if (pending > 3) throw new Error('NeDO timeout');
      return ready ? offsets : null;
    }
    return { step, dispose() { bridge.dispose(); world.dispose(); } };
  } catch (err) {
    world.dispose();
    throw err;
  }
}

export type NeuralHood = Awaited<ReturnType<typeof createNeuralHood>>;
