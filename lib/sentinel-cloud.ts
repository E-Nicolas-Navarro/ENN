import { AdditiveBlending, BufferGeometry, Points, ShaderMaterial, type Texture } from 'three';
import type { IntroState } from './sentinel-intro';

// The display and the points read the same slices. Contiguous rows move as
// a unit; a few at the edge hold the last column like a line-scan exposure.
export const registration = `
uniform float mono, slip;
vec2 registeredUV(vec2 uv) {
  if (slip == 0.) return uv;
  vec2 tile = floor(uv * vec2(12., 21.));
  float row = fract(tile.y * .618 + .3);
  float key = fract(dot(tile, vec2(.357, .791)));
  // Keep the lens band in register. Cutting across the pupils makes two
  // copies of the same iris when adjacent blocks sample overlapping areas.
  float lenses = step(.5, uv.y) - step(.675, uv.y);
  float shift = (row - .5) * .29 * step(.23, abs(row - .5));
  uv.x += slip * (1. - .92 * lenses) * (shift + (key - .74) * .68 * step(.76, key));
  uv.y += slip * (1. - lenses) * .08 * step(.91, key);
  float edge = .78 + .1 * sin(21. * tile.y);
  if (row < .46 && uv.x > edge) uv.x = mix(uv.x, edge, min(1., 3. * slip));
  return clamp(uv, 0., 1.);
}
`;

// The portrait target is opaque. During the intro its spare alpha channel
// stores how far a surface can disperse: zero for the room, a small positive
// floor for glass, high values for the outside of the cowl and loose fabric.
export const breakup = `
#if !defined(WINDOW) && !defined(BLOOM)
float fragmentation(vec2 p, float t) {
  float fold = sin(p.y * 31. + t * 3. + 2. * sin(13. * p.x - t));
  float ripple = sin(p.x * 47. - t * 2.3 + 1.6 * sin(p.y * 24. + t));
  float band = sin(floor(p.y * 12.) * 42. + t * 3.7);
  float field = .18 * fold + .13 * ripple + .15 * band;
  #ifdef HEAD
    vec2 aspect = vec2(.8, 1.);
    float distance = min(length((p - primaryOptic.zw) * aspect),
                         length((p - secondaryOptic.zw) * aspect) * 1.36);
    return .035 + .965 * smoothstep(.04, .162, distance) * clamp(.79 + field, .24, 1.);
  #else
    return clamp(.83 + field, .36, 1.);
  #endif
}
#endif
`;

export const bloomVertex = `
varying vec2 uvBloom;
void main() {
  uvBloom = uv;
  gl_Position = vec4(position.xy, .9999, 1.);
}`;
export const bloomComposite = `
${registration}
uniform sampler2D bloomBase;
uniform sampler2D bloomGlow;
uniform float bloomStrength;
uniform float bloomClamp;
uniform float scatter, dark, rows;
varying vec2 uvBloom;
void main() {
  vec2 uv = registeredUV(uvBloom);
  vec4 sampleColor = texture2D(bloomBase, uv);
  vec3 base = sampleColor.rgb;
  if (dark > 0.) {
    if (sampleColor.a < .01) {
      base *= 1. - dark;
    } else {
      float loose = sampleColor.a * scatter;
      float luma = dot(base, vec3(.29, .58, .13));
      base = mix(base, luma * vec3(1., .8, .58), scatter * .56);
      base *= 1. - smoothstep(.03, .91, loose);
      // Fine horizontal readings stay above the aliasing limit on mobile.
      float raster = .84 + .28 * cos(uvBloom.y * rows * 6.2831853);
      float silver = luma * raster * (1.32 - 1.15 * sampleColor.a);
      base = mix(base, vec3(silver), mono);
    }
  }
  #ifdef LOCAL_GLOW
    // The field shaders already light the optical glass and its surround.
    gl_FragColor = vec4(base, 1.);
  #else
  vec3 glow = texture2D(bloomGlow, uv).rgb;
  glow = mix(glow, vec3(glow.r), mono);
  vec3 color = base + min(glow * bloomStrength, vec3(bloomClamp));
  gl_FragColor = vec4(color, 1.);
  #endif
}`;

const vertexShader = `
${registration}
uniform sampler2D portrait;
uniform float scatter, time, size;
uniform int columns;
varying vec3 light;

// Stable samples: no random values change from one frame to the next.
vec3 hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}

void main() {
  vec2 cell = vec2(gl_VertexID % columns, gl_VertexID / columns);
  vec3 seed = hash(cell);
  vec3 grain = hash(cell + 19.72);
  vec2 uv = (cell + seed.xy) / (float(columns) * vec2(1., 1.25));
  vec4 surface = textureLod(portrait, registeredUV(uv), 0.);
  float loose = surface.a * scatter;
  if (loose < .05) {
    gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = 1.;
    return;
  }

  // Most of the cloud clings to the shape. A smaller population peels
  // away in sheets, drawn towards horizontal and vertical sampling planes.
  bool horizontal = seed.z < .76;
  vec2 p = horizontal ? uv : uv.yx;
  float lane = floor(p.y * 8. + .5);
  float side = sign(p.x - (horizontal ? .52 : .57));
  float phase = lane * 4.13 + time * 3.5 + side * 1.3;
  float jet = smoothstep(-.42, .84, sin(phase));
  float flight = grain.z * loose * (1. - .53 * mono);
  float pull = 1. - pow(1. - flight, 3.);
  float crest = lane / 8. + .018 * cos(phase);
  float drift = sin(p.y * 49. + time * 2. + 1.7 * sin(p.x * 25. - time));
  p.x += side * flight * flight * (.052 + jet * (horizontal ? .34 : .21));
  p.x += flight * (.025 * drift + .04 * (grain.x - .5));
  float curl = sin(p.x * 21. - time * 3.) * .009 + sin(p.x * 63. + time) * .004;
  p.y = mix(p.y, crest + curl, pull * (.12 + .88 * jet));
  p.y += flight * (.012 * drift + (grain.y - .5) * (.069 - .056 * jet));
  if (!horizontal) p = p.yx;
  gl_Position = vec4(p * 2. - 1., .0, 1.);
  // A few defocused grains fill in the bright filaments, without a blur
  // over the whole frame or an additional render pass.
  float soft = smoothstep(.8, .995, seed.x);
  gl_PointSize = max(1., size * (.62 + .78 * seed.x + 3.3 * soft));

  float luma = dot(surface.rgb, vec3(.29, .58, .13));
  vec3 tint = mix(vec3(1., .44, .09), vec3(1., .95, .83), grain.x);
  float glint = (.32 + 1.95 * pow(seed.y, 6.)) * (.86 + .54 * jet);
  light = mix(tint * (.054 + 1.72 * luma), surface.rgb, .24) * loose * glint / (1. + 3.2 * soft);
  light = mix(light, vec3(dot(light, vec3(.21, .39, .12))), mono);
}
`;

const fragmentShader = `
varying vec3 light;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float falloff = max(0., 1. - dot(p, p));
  gl_FragColor = vec4(light, falloff * falloff);
}`;

export function createCloud() {
  // gl_VertexID addresses the live render, not another copy of the model.
  const geometry = new BufferGeometry();
  const uniforms = {
    portrait: { value: null as Texture | null }, scatter: { value: 0 }, time: { value: 0 },
    mono: { value: 0 }, slip: { value: 0 },
    columns: { value: 0 }, size: { value: 1 },
  };
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  return {
    points,
    resize(width: number) {
      const columns = 4 * Math.min(140, Math.ceil(width / 6));
      geometry.setDrawRange(0, columns * columns * 1.25);
      uniforms.columns.value = columns;
      uniforms.size.value = 1.28 * width / columns;
    },
    update(portrait: Texture, time: number, { scatter, mono, slip }: IntroState) {
      points.visible = scatter > 0;
      if (!points.visible) return;
      uniforms.portrait.value = portrait;
      uniforms.time.value = time;
      uniforms.scatter.value = scatter;
      uniforms.mono.value = mono;
      uniforms.slip.value = slip;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
