import { AdditiveBlending, BufferGeometry, Points, ShaderMaterial, type Texture, Vector4 } from 'three';
import type { IntroState } from './sentinel-intro';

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

// The same local weight that dims the solid surface lights its grains.
// The optics stay clear; the cowl and cloth come together last.
const assembly = `
float unbound(float surface, float scatter) {
  return smoothstep(.045, .79, surface * scatter);
}
`;

export const bloomVertex = `
#ifdef LOCAL_GLOW
uniform vec4 frame;
#endif
varying vec2 uvBloom;
void main() {
  uvBloom = uv;
  #ifdef LOCAL_GLOW
    gl_Position = vec4((frame.xy + uv * frame.zw) * 2. - 1., .9999, 1.);
  #else
    gl_Position = vec4(position.xy, .9999, 1.);
  #endif
}`;

export const bloomComposite = `
${assembly}
uniform sampler2D bloomBase;
uniform sampler2D bloomGlow;
uniform float bloomStrength, bloomClamp, scatter;
varying vec2 uvBloom;
void main() {
  vec4 surface = texture2D(bloomBase, uvBloom);
  float loose = unbound(surface.a, scatter);
  vec3 color = surface.rgb * mix(vec3(1.), vec3(.105, .055, .025), loose);
  #ifndef LOCAL_GLOW
    vec3 glow = texture2D(bloomGlow, uvBloom).rgb;
    color += min(glow * bloomStrength, vec3(bloomClamp));
  #endif
  gl_FragColor = vec4(color, 1.);
}`;

const vertexShader = `
${assembly}
uniform sampler2D portrait;
uniform vec4 frame;
uniform float scatter, slip, time, size, wind, span;
uniform int columns;
varying vec3 light;
varying vec2 kind;
varying vec3 streak;

// Stable samples: no random values change from one frame to the next.
vec3 hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}

// One gust. A grain peels off slowly and is then carried. Neighbours share
// the undulation, so the current bunches them into wisps instead of dust.
vec2 flight(float age, float reach, float lift, float phase) {
  float d = age * age * (2. - age) * reach;
  return vec2(-d, d * lift + .07 * smoothstep(0., .3, d) * (sin(phase + d * 7.) - .4 * sin(phase)));
}

void main() {
  vec2 cell = vec2(gl_VertexID % columns, gl_VertexID / columns);
  vec3 seed = hash(cell);
  vec3 grain = hash(cell + 19.72);
  vec2 uv = (cell + seed.xy) / (float(columns) * vec2(1., 1.25));
  vec4 surface = textureLod(portrait, uv, 0.);
  float loose = unbound(surface.a, scatter);

  // The two registration moves belong to the grains, not to the face.
  // The bulk of the cloud closes onto the corresponding material.
  float row = fract(floor(uv.y * 21.) * .618 + .3) - .5;
  float phase = uv.y * 17. + 2.1 * sin(uv.x * 6. + uv.y * 4.);
  float stream = .5 + .5 * sin(phase);
  // The wind lifts ribbons of grains and leaves gaps between them.
  float ribbon = smoothstep(.3, .92, .5 + .5 * sin(uv.y * 9. - uv.x * 5. + 1.3 * sin(uv.x * 4.)));
  // Only the side facing the name sheds: nothing streaks across the face.
  bool ember = grain.y > mix(.985, .86, ribbon) + .15 * smoothstep(.2, .56, uv.x);
  if (surface.a < .05 || (!ember && loose < .005)) {
    gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = 1.;
    return;
  }

  vec2 swirl = vec2(cos(phase + time * 2.), sin(phase * 1.6 - time * 1.5));
  vec2 drift = (seed.xy - .5) * .048 + swirl * .013;
  drift.x += slip * row * .17 - (.04 + .18 * stream) * pow(grain.x, 5.);
  vec2 p = uv + drift * loose;

  float energy = loose;
  float travel = 0.;
  float base = size * (.62 + .78 * seed.x);
  float soft = smoothstep(.8, .995, seed.x);
  streak = vec3(1., 0., 2.);
  if (ember) {
    // The edge nearest the name goes first and the gust works inwards.
    // Every grain has its own inertia, reach and lifetime.
    float start = .03 + .2 * uv.x + .16 * (1. - ribbon) + .1 * seed.z;
    float end = start + .42 + .38 * grain.z;
    float age = clamp((wind - start) / (end - start), 0., 1.);
    float reach = .13 + .5 * grain.x * grain.x + .1 * ribbon;
    float lift = .1 + .16 * (grain.z - .5);
    vec2 head = flight(age, reach, lift, phase);
    vec2 tail = flight(max(0., age - .085), reach, lift, phase);
    p += .5 * (head + tail);
    travel = age;
    // Stretch the sprite along what it covered in the last instant.
    vec2 smear = (head - tail) * vec2(span, span * 1.25);
    float trail = min(length(smear), 9. * size);
    base *= 1.05 - .5 * age;
    streak = vec3(trail > .001 ? normalize(smear) : vec2(-1., 0.), base / (base + trail));
    float glint = smoothstep(0., .12, age) * (1. - smoothstep(.12, .45, age));
    float flying = surface.a * (1.25 + 1.1 * glint) * (1. - smoothstep(.3 + .3 * seed.y, .96, age));
    energy = mix(loose, flying * mix(1., .62, 1. - streak.z), smoothstep(0., .07, age));
    gl_PointSize = max(1., base + trail);
    soft = 0.;
  } else {
    gl_PointSize = max(1., base + size * 3.3 * soft);
  }
  gl_Position = vec4((frame.xy + p * frame.zw) * 2. - 1., 0., 1.);
  kind = vec2(seed.z, soft);

  float luma = dot(surface.rgb, vec3(.29, .58, .13));
  // Grains cool towards amber as they are carried off.
  vec3 tint = mix(vec3(1., .36, .06), vec3(1., .87, .63), grain.x * (1. - .7 * travel));
  float sparkle = .46 + 2.45 * pow(seed.y, 6.);
  light = tint * (.064 + 1.78 * luma) * energy * sparkle / (1. + 3.2 * soft);
}
`;

const fragmentShader = `
varying vec3 light;
varying vec2 kind;
varying vec3 streak;
void main() {
  vec2 p = vec2(gl_PointCoord.x, 1. - gl_PointCoord.y) * 2. - 1.;
  if (streak.z <= 1.) {
    // A grain in flight: bright at its leading end, thinning out behind.
    vec2 q = vec2(dot(p, streak.xy), dot(p, vec2(-streak.y, streak.x)));
    if (abs(q.y) > streak.z || abs(q.x) > 1.) discard;
    gl_FragColor = vec4(light * mix(smoothstep(-1., .7, q.x), 1., streak.z * streak.z), .42);
    return;
  }
  float shape = kind.y > .5 || kind.x > .62 ? step(abs(p.y), .22)
    : kind.x > .3 ? step(p.x - p.y, .15)
    : 1.;
  if (shape < .5) discard;
  gl_FragColor = vec4(light, .42);
}`;

export function createCloud(frame = new Vector4(0, 0, 1, 1)) {
  // gl_VertexID addresses the live render, not another copy of the model.
  const geometry = new BufferGeometry();
  const uniforms = {
    portrait: { value: null as Texture | null }, scatter: { value: 0 }, time: { value: 0 },
    frame: { value: frame }, slip: { value: 0 },
    columns: { value: 0 }, size: { value: 1 }, wind: { value: 0 }, span: { value: 1 },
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
      uniforms.span.value = width;
    },
    update(portrait: Texture, time: number, { scatter, slip, wind }: IntroState) {
      points.visible = scatter > 0 || (wind > 0 && wind < 1);
      if (!points.visible) return;
      uniforms.portrait.value = portrait;
      uniforms.time.value = time;
      uniforms.scatter.value = scatter;
      uniforms.slip.value = slip;
      uniforms.wind.value = wind;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
