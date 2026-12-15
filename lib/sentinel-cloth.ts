import { DataTexture, LinearFilter } from 'three';
import { COLS, MAX_FOLD, ROWS, type SentinelMotion } from './sentinel-motion';

// Both cuts keep the V5 seam layout. NeDO vectors and the lightweight
// membrane live in Blender XYZ; each vertex shader handles its own up axis.
export const fabricSampling = /* glsl */ `
// Catmull-Rom across the 33x17 solver grid. Bilinear sampling left a crease
// at every cell on the dense hood; this stays C1 and still interpolates the
// pinned hem and nape exactly (zero samples remain zero).
vec3 clothTexel(ivec2 cell, ivec2 last) {
  vec3 wind = texelFetch(cloth, clamp(cell, ivec2(0), last), 0).rgb;
  return (wind * 255. - 128.) / 127.;
}
vec4 catmullRom(float f) {
  float f2 = f * f, f3 = f2 * f;
  return .5 * vec4(-f3 + 2. * f2 - f, 3. * f3 - 5. * f2 + 2., -3. * f3 + 4. * f2 + f, f3 - f2);
}
vec3 clothOffset(vec2 coord) {
  ivec2 size = textureSize(cloth, 0), last = size - 1;
  vec2 p = clamp(coord, 0., 1.) * vec2(last);
  ivec2 cell = ivec2(floor(p));
  vec2 f = p - vec2(cell);
  vec4 wx = catmullRom(f.x), wy = catmullRom(f.y);
  vec3 sum = vec3(0.);
  for (int y = 0; y < 4; y++) {
    vec3 row = vec3(0.);
    for (int x = 0; x < 4; x++) row += wx[x] * clothTexel(cell + ivec2(x - 1, y - 1), last);
    sum += wy[y] * row;
  }
  return sum;
}
`;

export function createFabric(motion: SentinelMotion) {
  const folds = new Uint8Array(COLS * ROWS * 4);
  const cloth = new DataTexture(folds, COLS, ROWS);
  cloth.magFilter = cloth.minFilter = LinearFilter;
  const direction = [1, -.28, .24];
  let blend = 0;
  const surface = new Float32Array(COLS * ROWS * 3);
  function update(seconds: number, neural: Float32Array | null) {
    if (neural) surface.set(neural);
    blend = Math.max(0, Math.min(1, blend + (neural ? 3 : -3) * seconds));
    for (let i = 0; i < COLS * ROWS; i++) {
      for (let j = 0; j < 3; j++) {
        const wave = direction[j] * motion.hood.displacement[i];
        const value = wave + blend * (surface[i * 3 + j] - wave);
        folds[4 * i + j] = 128 + Math.round(127 * Math.max(-1, Math.min(1, value / MAX_FOLD)));
      }
    }
    cloth.needsUpdate = true;
  }
  return { cloth, update };
}
