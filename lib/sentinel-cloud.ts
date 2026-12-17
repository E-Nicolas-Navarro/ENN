import {
  AdditiveBlending, BufferGeometry, type Color, FramebufferTexture, Points, ShaderMaterial, type Texture, Vector2, Vector4,
} from 'three';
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
uniform vec4 beam;
uniform vec2 shaft;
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
  // No shaft is drawn. Grains inside the window light catch it as it
  // crosses, so the beam exists only where there is dust to show it.
  float across = dot((p - beam.xy) * vec2(1., 1.25), beam.zw) / shaft.x;
  float caught = shaft.y * (1. - smoothstep(.02, .2, abs(across)));
  light = mix(light, (light + .012 * energy) * vec3(1., .9, .74), .6 * caught) * (1. + 3.2 * caught);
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
    beam: { value: new Vector4(0, 0, 1, 0) }, shaft: { value: new Vector2(1, 0) },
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
    beam: uniforms.beam.value, shaft: uniforms.shaft.value,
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

// After the introduction the same wind keeps blowing: the gust thins out
// into a steady stream with the same ribbons, path and streaks, so nothing
// cuts. Grains are born wherever the frame just drawn is lit, which makes
// the finished frame itself the source: no second render of the model.
const flightPath = vertexShader.slice(vertexShader.indexOf('vec2 flight('), vertexShader.indexOf('void main()'));
const auraVertex = `
uniform sampler2D still;
uniform vec4 frame;
uniform float time, size, span, glow;
uniform vec3 halo;
uniform float pulse;
uniform vec4 primaryOptic, secondaryOptic;
uniform int columns;
varying vec3 light;
varying vec3 streak;
varying float near;

vec3 hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
${flightPath}
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  gl_PointSize = 1.;
  if (gl_VertexID < 2) {
    // The first two points are the lenses' halos. They swell with the
    // same breath that releases the grains.
    bool main = gl_VertexID == 0;
    vec2 optic = main ? primaryOptic.zw : secondaryOptic.zw;
    float swell = pow(.5 + .5 * sin(time * 1.3 - optic.y * 2.4), 3.);
    near = 2.;
    streak = vec3(1., 0., 1.);
    light = halo * glow * (.085 + .07 * swell + .21 * pulse) * (main ? 1. : .7);
    gl_PointSize = span * (main ? .3 : .21) * (1. + .12 * swell);
    gl_Position = vec4((frame.xy + optic * frame.zw) * 2. - 1., 0., 1.);
    return;
  }
  vec2 cell = vec2(gl_VertexID % columns, gl_VertexID / columns);
  vec3 seed = hash(cell);
  // Each grain lives, fades and is born again somewhere else in its cell.
  float rate = .2 + .16 * seed.z;
  float clock = time * rate + seed.x * 11.;
  float age = fract(clock);
  vec3 grain = hash(cell + 19.72 + floor(clock) * 3.17);
  vec2 uv = (cell + grain.yz) / (float(columns) * vec2(1., 1.25));
  float phase = uv.y * 17. + 2.1 * sin(uv.x * 6. + uv.y * 4.);
  // The ribbons drift slowly, so the stream never repeats in place.
  float ribbon = smoothstep(.3, .92, .5 + .5 * sin(uv.y * 9. - uv.x * 5. + 1.3 * sin(uv.x * 4.) + time * .35));
  // A steady stream is thinner than the gust, and leaves the face alone.
  // It breathes: every few seconds a swell climbs the figure and a denser
  // wave of grains lets go. Between swells only a few strays leave.
  float born = time - age / rate;
  float breath = pow(.5 + .5 * sin(born * 1.3 - uv.y * 2.4), 3.);
  float share = (.1 + .9 * breath) * mix(.3, 1., ribbon) * (1. - smoothstep(.16, .6, uv.x));
  if (seed.y > share) return;
  // Two depths. Most grains are far: small, slow and faint. A few pass
  // close to the lens: larger, quicker and out of focus.
  near = step(.9, grain.y);
  // Grains leave from the rims: lit surfaces that turn away from the camera.
  vec4 sampled = textureLod(still, uv, 0.);
  vec3 surface = sampled.rgb;
  float luma = dot(surface, vec3(.29, .58, .13));
  float here = smoothstep(.02, .09, luma) * smoothstep(.05, .4, sampled.a);
  if (here < .02) return;

  float reach = (.13 + .5 * grain.x * grain.x + .1 * ribbon) * mix(.72, 1.7, near);
  float lift = .1 + .16 * (grain.z - .5);
  vec2 head = flight(age, reach, lift, phase);
  vec2 tail = flight(max(0., age - .085), reach, lift, phase);
  vec2 p = uv + .5 * (head + tail);
  vec2 smear = (head - tail) * vec2(span, span * 1.25);
  float base = size * (.62 + .78 * seed.z) * (1.05 - .5 * age) * mix(.8, 3.4, near);
  float trail = min(length(smear), mix(7., 16., near) * size);
  streak = vec3(trail > .001 ? normalize(smear) : vec2(-1., 0.), base / (base + trail));
  gl_PointSize = max(1., base + trail);
  gl_Position = vec4((frame.xy + p * frame.zw) * 2. - 1., 0., 1.);
  float glint = smoothstep(0., .12, age) * (1. - smoothstep(.12, .45, age));
  float energy = glow * here * (1.25 + 1.1 * glint) * smoothstep(0., .07, age)
    * (1. - smoothstep(.3 + .3 * grain.y, .96, age)) * mix(1., .62, 1. - streak.z);
  // Each grain starts as the material it left and settles into the grey
  // green of the canvas hood as it drifts: lint, not embers.
  vec3 matter = clamp(surface / max(luma, .04), 0., 1.6);
  vec3 tint = mix(matter, vec3(.58, .7, .55), .5 + .4 * age);
  light = tint * (.064 + 1.78 * min(luma, .4)) * energy * (.46 + 2.45 * pow(grain.z, 6.)) * mix(1.1, .34, near);
}
`;

const auraFragment = `
varying vec3 light;
varying vec3 streak;
varying float near;
void main() {
  vec2 p = vec2(gl_PointCoord.x, 1. - gl_PointCoord.y) * 2. - 1.;
  if (near > 1.5) {
    float r = length(p);
    if (r >= 1.) discard;
    float fall = (1. - r) * (1. - r);
    gl_FragColor = vec4(light * fall * fall, 1.);
    return;
  }
  vec2 q = vec2(dot(p, streak.xy), dot(p, vec2(-streak.y, streak.x)));
  if (abs(q.y) > streak.z || abs(q.x) > 1.) discard;
  float taper = mix(smoothstep(-1., .7, q.x), 1., streak.z * streak.z);
  // Close grains are out of focus: no hard edge on any side.
  float across = q.y / streak.z;
  float blur = (1. - across * across) * (1. - smoothstep(.55, 1., abs(q.x)));
  gl_FragColor = vec4(light * taper * mix(1., blur, near), .5);
}`;

export function createAura(frame: Vector4, primaryOptic: Vector4, secondaryOptic: Vector4, accent: Color) {
  const geometry = new BufferGeometry();
  let still: FramebufferTexture | undefined;
  const uniforms = {
    still: { value: null as Texture | null }, frame: { value: frame }, time: { value: 0 },
    glow: { value: 0 }, columns: { value: 0 }, size: { value: 1 }, span: { value: 1 },
    halo: { value: accent.clone().convertLinearToSRGB() }, pulse: { value: 0 },
    primaryOptic: { value: primaryOptic }, secondaryOptic: { value: secondaryOptic },
  };
  const material = new ShaderMaterial({
    vertexShader: auraVertex, fragmentShader: auraFragment, uniforms,
    transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  return {
    points,
    resize(width: number, height: number) {
      const columns = 4 * Math.min(140, Math.ceil(width / 6));
      geometry.setDrawRange(0, columns * columns * 1.25);
      uniforms.columns.value = columns;
      uniforms.size.value = 1.28 * width / columns;
      uniforms.span.value = width;
      still?.dispose();
      still = new FramebufferTexture(width, height);
      uniforms.still.value = still;
    },
    get still() { return still; },
    update(time: number, glow: number, opticsOnly = false, pulse = 0) {
      // Only the amber take has drifting dust. Lens keeps the two halos.
      geometry.setDrawRange(0, opticsOnly ? 2 : uniforms.columns.value ** 2 * 1.25);
      points.visible = glow > 0 && !!still;
      uniforms.time.value = time;
      uniforms.glow.value = glow;
      uniforms.pulse.value = pulse;
    },
    dispose() { geometry.dispose(); material.dispose(); still?.dispose(); },
  };
}
