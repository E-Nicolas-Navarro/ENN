import { vec3, reflectVector } from 'three/tsl';
/** Broad analytic studio reflections. No cubemap, PMREM, compute or offscreen passes. */
export function studioLight() {
  const key = reflectVector.dot(vec3(-.4,.65,.7).normalize()).max(0).pow(8);
  const edge = reflectVector.dot(vec3(.7,-.25,.65).normalize()).max(0).pow(12);
  return vec3(.16,.17,.18).add(vec3(1.8,1.75,1.65).mul(key)).add(vec3(.65,.75,.95).mul(edge));
}
