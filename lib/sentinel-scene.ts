import {
  type BufferGeometry, Camera, DoubleSide, FloatType, LinearFilter, Matrix4, Mesh, PlaneGeometry,
  NoBlending, RGBAFormat, Scene, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import crops from '../assets/sentinel-study/v5/plate-crops.json';
import { renderSize } from './gpu-budget';
import { MAX_FOLD, SENTINEL_BASE as base, SentinelMotion } from './sentinel-motion';
import { breakup, createCloud, bloomVertex, bloomComposite } from './sentinel-cloud';
import { createFabric, fabricSampling } from './sentinel-cloth';
import { bakeVisibility } from './sentinel-visibility';
import { createPistons, createView } from './sentinel-kinematics';
import { relight } from './sentinel-lighting';
import { createGuides } from './sentinel-guides';
import { type IntroMode, SETTLED, introState } from './sentinel-intro';

const plateLayers = ['window', 'body', 'pistons', 'collar', 'head', 'hood'] as const;
const layers = [...plateLayers, 'fins'] as const;

// A small half-res emissive-only pass. Never blurs or tone-maps the Cycles
// render: it adds back only the low, soft halo to the amber optics.
const bloomFragment = `
uniform sampler2D bloomSource;
uniform vec2 bloomTexel;
uniform float bloomThreshold;
varying vec2 uvBloom;
void main() {
  vec3 glow = vec3(0.);
  float total = 0.;
  for (int y = -3; y <= 3; y++) {
    for (int x = -3; x <= 3; x++) {
      float radius = float(x*x + y*y);
      float weight = exp(-radius * .16);
      vec2 uv = uvBloom + vec2(float(x), float(y)) * bloomTexel * 2.;
      glow += max(texture2D(bloomSource, uv).rgb - bloomThreshold, vec3(0.)) * weight;
      total += weight;
    }
  }
  gl_FragColor = vec4(glow / total, 1.);
}`;

// Blender border coordinates: left, right, bottom, top in the overscanned view.
function plateCrop([left, right, bottom, top]: number[]) {
  return new Vector4(left, bottom, 1 / (right - left), 1 / (top - bottom));
}

// Position, pivot and the camera in the GLB all use Blender's world axes.
// Project the *rest* surface for its Cycles lighting, then move the geometry.
// Interpolate the homogeneous coordinates, not the divided screen UVs.
const vertexShader = `
uniform mat4 vp, liveVP;
uniform mat3 turn;
uniform mat3 shoulderTurn;
uniform vec3 pivot;
uniform vec2 angles;
uniform float push;
uniform vec2 focusPoint;
uniform sampler2D cloth;
#ifndef WINDOW
  varying vec3 corner;
  varying float slatHeight;
#endif
varying vec4 rest;
varying float fold;
#if defined(HEAD) || defined(HOOD)
  uniform mat4 detailProjection;
  varying vec3 detailUV;
#endif
#ifdef HEAD
  varying vec3 restPoint, restNormal;
  uniform mat4 flankProjection;
  varying vec3 flankUV;
#elif defined(PISTONS)
  attribute float _drive;
  uniform mat4 drive[4];
  uniform vec3 foot[2], axis[2], travel;
  uniform vec2 stroke;
  varying vec2 clearance;
  varying vec3 rodNormal, shaftPoint;
#elif defined(HOOD)
  attribute float _shelter, _outside;
  varying float lining, outerCanvas;
#elif defined(COLLAR)
  attribute vec3 _cowl;
  uniform float hemLag;
  varying float skyDelta;
#elif defined(FINS)
  attribute vec3 _blade;
  uniform vec3 finUp, finFront, opening;
  varying vec3 blade;
#endif

#if defined(HOOD) || defined(COLLAR)
${fabricSampling}
#endif

void main() {
  fold = 0.0;
  #ifdef WINDOW
    gl_Position = vec4(position.xy, .9999, 1.);
    rest = gl_Position;
    rest.xy += angles * vec2(.34, .31);
  #else
    // In inspection mode each triangle owns three consecutive vertices.
    corner = vec3(0.);
    corner[gl_VertexID % 3] = 1.;
    rest = vp * vec4(position, 1.);
    vec3 carried = pivot + shoulderTurn * (position - pivot);
    vec3 moved = carried;
    vec3 rotated = pivot + turn * (position - pivot);
    #if defined(HEAD) || defined(HOOD)
      detailUV = (detailProjection * vec4(position, 1.)).xyw;
    #endif
    #ifdef HEAD
      restPoint = position;
      restNormal = normal;
      flankUV = (flankProjection * vec4(position, 1.)).xyw;
      moved = rotated;
    #elif defined(PISTONS)
      int part = int(_drive) % 4;
      int side = part / 2;
      moved = (drive[part] * vec4(position, 1.)).xyz;
      shaftPoint = moved;
      rodNormal = vec3(0.);
      clearance = vec2(0.);
      if (_drive > 3.5) {
        // Only the polished shaft enters the bore. Sample its reflection
        // clear of the rest-pose gland, even when new steel is exposed.
        float along = dot(position - foot[side], axis[side]);
        vec3 radial = position - foot[side] - axis[side] * along;
        rodNormal = mat3(drive[part]) * radial;
        clearance = vec2(along - travel.x, travel.y + stroke[side] - along);
        rest = vp * vec4(foot[side] + radial + axis[side] * mix(travel.x, travel.y, .47), 1.);
      }
    #elif defined(FINS)
      // _blade = row, span, distance below the pin (metres). Rotate the
      // sheet in the cassette's frame before following the head.
      float amount = clamp(opening[int(_blade.x)], 0., 1.);
      float angle = 1.15 * amount;
      vec3 lift = finUp * (1. - cos(angle)) + finFront * sin(angle);
      moved = rotated + turn * lift * _blade.z;
      blade = vec3(_blade.y, _blade.z / .003, amount);
    #elif defined(BODY)
      moved = mix(carried, rotated, smoothstep(-.395, -.226, position.z));
    #elif defined(COLLAR)
      // The loose binding picks up a little of the same gust as the hood.
      // Keep the press stud, piping and facing together through the bend.
      vec3 gust = clothOffset(vec2(.5 + .75 * position.x, .06)) * ${MAX_FOLD};
      moved += _cowl.x * (hemLag * vec3(1., -.24, position.x * 1.7) + .25 * gust);
      skyDelta = dot(_cowl.yz, clamp(vec2(-angles.x / .18, angles.x / .22), 0., 1.));
    #elif defined(HOOD)
      outerCanvas = _outside;
      lining = smoothstep(.008, .034, _shelter);
      // The fabric rides the skull but lags the hard mask. Keep this
      // fraction in step with the cowl's visibility bake.
      moved = mix(carried, rotated, .62 * smoothstep(-.375, -.095, position.z));
      vec3 drape = clothOffset(uv);
      fold = drape.x;
      moved += drape * ${MAX_FOLD};
    #endif
    // World-space slat axis from the rolled Winter sun in light-sentinel-v4.py.
    slatHeight = dot(moved, vec3(.476, .101, .874));
    gl_Position = liveVP * vec4(moved, 1.);
  #endif
  // A brief push toward the optical assembly on click or tap.
  gl_Position.xy += (gl_Position.xy - focusPoint * gl_Position.w) * push * .155;
}`;

// The plates already have the Blender display transform. Sample them as
// display values, without a second tone map / linear-to-sRGB conversion.
const fragmentShader = `
${relight}
uniform sampler2D plate;
uniform sampler2D sourceDepth;
uniform float datum;
float occlusion(float front, float distanceToCamera) {
  // Leave a shallow bias for depth quantization, then fade into the rebate.
  return smoothstep(.004, .013, front - (datum - distanceToCamera));
}
uniform bool showWire;
#if !defined(WINDOW) && !defined(FINS)
  uniform vec4 plateCrop;
#endif
#ifndef WINDOW
  varying vec3 corner;
  varying float slatHeight;
  uniform float sunlight;
#endif
uniform float margin;
uniform float ignite;
#ifndef BLOOM
  uniform float introTime;
#endif
uniform vec2 gaze;
uniform vec2 angles;
uniform float focus;
#ifdef HEAD
  uniform sampler2D flankPlate;
  varying vec3 flankUV;
  uniform vec4 primaryOptic;
  uniform vec4 secondaryOptic;
  uniform float closure;
#elif defined(FINS)
  varying vec3 blade;
#endif
#if defined(HEAD) || defined(HOOD)
  uniform sampler2D detailPlate;
  varying vec3 detailUV;
  float coverage(vec2 uv) {
    vec2 border = min(uv, 1. - uv);
    return smoothstep(.001, .025, min(border.x, border.y));
  }
#endif
varying vec4 rest;
varying float fold;
#ifdef HOOD
  varying float lining, outerCanvas;
#elif defined(COLLAR)
  varying float skyDelta;
#endif

#ifdef HEAD
// Eight overlapping leaves behind the meniscus. Work in iris radii so the
// aperture, its cut edges and the amber return track the same moving pupil.
vec3 diaphragm(vec2 p, float pixel) {
  const float sector = .78539816;
  float r = max(length(p), .0001);
  float angle = atan(p.y, p.x + .00001) + closure * .94;
  float edge = r * cos(mod(angle + .5 * sector, sector) - .5 * sector);
  float stop = .65 - .39 * closure;
  float rim = .94 - .46 * closure;
  // A seam runs tangent to each flat of the aperture, not along a radius.
  float leaf = fract((angle - acos(min(1., rim / r))) / sector);
  float seam = min(leaf, 1. - leaf) * sector * r;
  float light = clamp(.46 + dot(p, vec2(-.21, .28)) + .38 * leaf, 0., 1.);
  vec3 steel = mix(vec3(.06, .056, .05), vec3(.39, .38, .34), light);
  steel *= .45 + .55 * smoothstep(0., .045 + pixel, seam);
  steel += vec3(.57, .17, .028) * exp(-4. * abs(edge - rim));
  vec3 amber = vec3(1.35, .91, .68) - vec3(0., .14, .28) * smoothstep(stop, rim, edge);
  vec3 pupil = vec3(.035, .016, .009) + vec3(.55, .18, .028)
    * exp(-11. * abs(edge - stop)) * clamp(.45 - p.x, .0, 1.);
  // Keep the V5 return lit through the aperture while the leaves close.
  pupil += vec3(1.24, .81, .31) * (1. - smoothstep(.24 * stop, stop, r));
  vec3 ring = mix(amber, steel, smoothstep(rim - pixel, rim + pixel, edge));
  return mix(pupil, ring, smoothstep(stop - pixel, stop + pixel, edge));
}
#endif

${breakup}
void main() {
  #ifdef FINS
  // The coated face catches the cool window as it pitches up. Darken the
  // recessed ends and keep a narrow highlight on the moving free edge.
  float shade = 1. - .72 * smoothstep(.58, 1., abs(blade.x));
  vec3 color = mix(vec3(.29, .264, .217), vec3(.42, .49, .52), blade.z);
  color += vec3(.36, .3, .21) * smoothstep(.62, 1., blade.y) * blade.z;
  color *= shade * (.74 + .26 * smoothstep(0., .37, blade.y));
  #else
  vec2 st = .5 + .5 * rest.xy / rest.w / margin;
  #ifdef HEAD
    // Each optic stores the projected iris (xy) and glass (zw). In this view
    // the smaller iris is partly hidden by its rim, so give it less travel.
    vec2 restUV = (st - plateCrop.xy) * plateCrop.zw;
    bool primary = st.x > .5 * (primaryOptic.z + secondaryOptic.z);
    vec4 optic = primary ? primaryOptic : secondaryOptic;
    float travel = primary ? .82 : .37;
    vec2 aspect = vec2(.8, 1.);
    vec2 offset = (st - optic.xy) * aspect;
    vec2 iris = offset - gaze * vec2(.0065, .005) * travel;
    float nearIris = 1. - smoothstep(.013, .031, length(iris) / (primary ? 1. : .78));
    // The V5 barrels are separate and oblique. Fit each meniscus in
    // portrait space so focus never stretches the outer retaining rings.
    vec2 glass = (st - optic.zw) * aspect / (primary ? vec2(.026, .0305) : vec2(.016, .0205));
    float lens = 1. - smoothstep(.80, 1., length(glass));
    float contraction = primary ? closure : focus * travel;
    st += ((1. + .48 * contraction) * iris - offset) / aspect * nearIris * lens;
  #endif

  // Keep optics, cheek and crown in the full Blender camera frame. Only
  // the main texture fetch uses the tighter crop. Retain mipmaps on folds.
  #ifdef WINDOW
    vec4 sampleColor = texture2D(plate, st);
  #else
    vec2 plateUV = (st - plateCrop.xy) * plateCrop.zw;
    vec4 sampleColor = texture2D(plate, plateUV, -.4);
  #endif
  #ifdef HEAD
    // Recover the other side of the nose, the throat and the hinge from
    // the camera that saw each surface. Matching visibility before blending
    // avoids double edges at the grille and behind the cheek panels.
    vec2 cheek = detailUV.xy / detailUV.z;
    vec2 flank = flankUV.xy / flankUV.z;
    float hidden = occlusion(texture2D(sourceDepth, restUV).r, rest.w);
    float right = coverage(cheek) * (1. - occlusion(texture2D(sourceDepth, cheek).g, detailUV.z));
    float left = coverage(flank) * (1. - occlusion(texture2D(sourceDepth, flank).b, flankUV.z));
    float turnLeft = smoothstep(-.21, .21, -angles.x);
    float useLeft = left * (1. - right * (1. - turnLeft));
    float useRight = right * (1. - left * turnLeft);
    vec2 fromLens = (st - secondaryOptic.zw) * aspect;
    float side = smoothstep(.0, .28, angles.x) * (1. - smoothstep(.0, .064, fromLens.x))
      * smoothstep(.029, .044, length(fromLens)) * right;
    float available = useRight + useLeft;
    float reveal = max(side, hidden * smoothstep(.0, .045, length(angles)) * available) * (1. - lens);
    vec4 detail = (useRight * texture2D(detailPlate, cheek, -.4)
                 + useLeft * texture2D(flankPlate, flank, -.4)) / max(.00001, available);
    sampleColor = mix(sampleColor, detail, reveal * smoothstep(.08, .87, detail.a));
    float recess = hidden * (1. - reveal) * (1. - lens);
  #elif defined(HOOD)
    // Only use the high camera on the actual outside of the garment. A
    // screen-space normal cannot distinguish a rolling edge from its lining.
    vec2 high = detailUV.xy / detailUV.z;
    vec4 lifted = texture2D(detailPlate, high, -.4);
    float down = smoothstep(.0, .13, -angles.y);
    float yaw = smoothstep(.0, .25, angles.x);
    float brim = max(down, lining) * smoothstep(.66, .746, st.y);
    float seam = yaw * (1. - smoothstep(.198, .35, st.x));
    float reveal = max(brim, seam) * smoothstep(.18, .79, outerCanvas)
      * coverage(high) * smoothstep(.05, .76, lifted.a);
    sampleColor = mix(sampleColor, lifted, reveal);
  #elif defined(BODY)
    float recess = occlusion(texture2D(sourceDepth, plateUV * vec2(1., .5)).a, rest.w);
    // The light shoulder shells wrap around the outside of the frame.
    recess *= smoothstep(.06, .26, min(st.x, 1. - st.x));
  #elif defined(COLLAR)
    float recess = occlusion(texture2D(sourceDepth, vec2(plateUV.x, .5 + .5 * plateUV.y)).a, rest.w);
  #endif
  vec3 color = mix(vec3(.014, .023, .028), sampleColor.rgb, smoothstep(0., .68, sampleColor.a));
  #if defined(HEAD) || defined(BODY) || defined(COLLAR)
    float cover = smoothstep(0., .038, length(angles)) * recess;
    color = mix(color, vec3(.048, .045, .041) + .095 * color, cover);
  #endif
  #ifdef HEAD
    vec2 highlight = glass + vec2(.46, -.40) + angles * vec2(1.4, .92);
    float glint = exp(-dot(highlight, highlight) * 11.);
    float glow = exp(-dot(iris, iris) * (primary ? 2000. : 4800.));
    #ifndef BLOOM
      color = relightMask(color, lens);
    #endif
    color += lens * travel * vec3(1., .44, .11) * glow * (.13 + .38 * focus);
    vec2 local = iris / vec2(.0102, .0119);
    float pixel = max(.012, .45 * length(fwidth(local)));
    float irisMask = lens * smoothstep(.0, .38, closure) * (1. - smoothstep(1.22, 1.73, length(local)));
    if (primary && irisMask > .0) {
      vec3 blades = diaphragm(local, pixel);
      // Preserve the green window reflected on the glass in front.
      blades += vec3(.48, 1., .86) * max(0., sampleColor.g - sampleColor.r);
      color = mix(color, blades, irisMask);
    }
    color += lens * travel * vec3(.76, .92, 1.) * glint * (.17 + focus * .25);
    #ifdef BLOOM
      float power = pow(clamp(max(color.r, max(color.g, color.b)), 0., 1.), 2.);
      color = vec3(power) * (glow * .84 + glint * .20) * lens * travel;
      color += vec3(1., .27, .035) * pow(clamp(closure, 0., 1.), 2.) * irisMask * 1.35;
      // Other emissive parts of the head: the saturated amber marker lights.
      // White ceramic has no chroma, so it never feeds the halo.
      float marker = smoothstep(.28, .5, sampleColor.r - sampleColor.b) * smoothstep(.5, .85, sampleColor.r);
      color += sampleColor.rgb * marker * 2.6;
      color *= ignite * (1. - cover);
    #endif
  #elif defined(PISTONS)
    if (dot(rodNormal, rodNormal) > .000001) color = chrome(color);
  #elif defined(HOOD)
    color = mix(color, vec3(.008, .017, .024), lining * (1. - reveal));
    color *= 1. + fold * .18 + angles.x * .18;
  #elif defined(COLLAR)
    // Only the difference in visibility of the cool sky fill, not a second AO.
    color *= 1. + skyDelta * vec3(.32, .48, .68);
  #endif
  #endif
  #ifndef WINDOW
    if (sunlight > 0. && !showWire) {
      // One soft pass through the window. Lift the midtones of the Cycles
      // plates without bleaching the glass or filling the seams with light.
      float distanceToSlat = abs(slatHeight - mix(.42, -.50, sunlight));
      float beam = 1. - smoothstep(.035, .115, distanceToSlat);
      beam *= smoothstep(0., .24, sunlight) * (1. - smoothstep(.75, 1., sunlight));
      color += beam * color * max(1. - color, 0.) * vec3(.48, .29, .12);
    }
  #endif
  if (showWire) {
    #ifdef WINDOW
      color = vec3(.012, .019, .025) + color * .055;
    #else
      // Barycentric distance in pixels gives an antialiased line on the
      // visible surface only. Fade subpixel triangles instead of filling them.
      vec3 span = max(fwidth(corner), vec3(.00001));
      vec3 dist = corner / span;
      float edge = 1. - smoothstep(.0, .83, min(dist.x, min(dist.y, dist.z)));
      float density = max(span.x, max(span.y, span.z));
      float opacity = mix(.68, .12, smoothstep(.14, .95, density));
      vec3 surface = vec3(.022, .04, .05) + color * .30;
      #ifdef HEAD
        // Keep the moving amber rings legible through the fine lens mesh.
        float amber = lens * smoothstep(.035, .22, color.r - color.b);
        surface += amber * color.r * vec3(.76, .31, .035);
        opacity *= 1. - amber * .42;
      #endif
      color = mix(surface, vec3(.79, .9, .95), edge * opacity);
    #endif
  }
  gl_FragColor = vec4(color, 1.);
  #ifndef BLOOM
    if (introTime >= 0.) {
      #ifdef WINDOW
        gl_FragColor.a = 0.;
      #else
        gl_FragColor.a = fragmentation(.5 + .5 * rest.xy / rest.w / margin, introTime);
      #endif
    }
  #endif
}`;

export async function createSentinel(canvas: HTMLCanvasElement, signal: AbortSignal, overlay?: HTMLCanvasElement | null) {
  const loader = new TextureLoader();
  const [model, plates, cheek, flank, crown] = await Promise.all([
    fetch(base + 'sentinel.glb', { signal }).then(async res => {
      if (!res.ok) throw new Error('Missing Sentinel geometry');
      return new GLTFLoader().parseAsync(await res.arrayBuffer(), base);
    }),
    Promise.all(plateLayers.map(name => loader.loadAsync(base + name + '.webp'))),
    loader.loadAsync(base + 'cheek.webp'),
    loader.loadAsync(base + 'flank.webp'),
    loader.loadAsync(base + 'crown.webp'),
  ]);
  signal.throwIfAborted();

  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context) throw new Error('No WebGL2');
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw new Error(gl.getProgramInfoLog(program) || gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || 'Sentinel shader');
  };
  const world = new Scene();
  const camera = new Camera();
  const bloomTarget = (width: number, height: number) => {
    const target = new WebGLRenderTarget(width, height, {
      format: RGBAFormat, type: FloatType, depthBuffer: false, stencilBuffer: false,
      minFilter: LinearFilter, magFilter: LinearFilter,
    });
    target.texture.generateMipmaps = false;
    target.texture.colorSpace = renderer.outputColorSpace;
    return target;
  };
  const bloomScene = new Scene();
  const compositeScene = new Scene();
  const bloomMaterial = new ShaderMaterial({
    vertexShader: bloomVertex, fragmentShader: bloomFragment, depthTest: false, depthWrite: false,
    uniforms: {
      bloomSource: { value: null }, bloomTexel: { value: new Vector2() }, bloomThreshold: { value: .3 },
    },
  });
  const compositeMaterial = new ShaderMaterial({
    vertexShader: bloomVertex, fragmentShader: bloomComposite, depthTest: false, depthWrite: false,
    uniforms: {
      bloomBase: { value: null }, bloomGlow: { value: null },
      bloomStrength: { value: .35 }, bloomClamp: { value: .2 },
      dark: { value: 0 }, scatter: { value: 0 }, mono: { value: 0 }, slip: { value: 0 }, rows: { value: 0 },
    },
  });
  const bloomQuad = new Mesh(new PlaneGeometry(2, 2), bloomMaterial);
  const compositeQuad = new Mesh(new PlaneGeometry(2, 2), compositeMaterial);
  const cloud = createCloud();
  compositeScene.add(compositeQuad, cloud.points);
  bloomScene.add(bloomQuad);
  const rig = model.scene.getObjectByName('head')!.userData;
  const primary = new Vector4().fromArray(rig.primaryOptic);
  const secondary = new Vector4().fromArray(rig.secondaryOptic);
  const focusPoint = new Vector2(primary.x - .5, primary.y - .5).multiplyScalar(2 * rig.overscan);
  const pose = createView(new Matrix4().fromArray(rig.projection), new Matrix4().fromArray(rig.view));
  const vp = pose.rest;
  const pivot = new Vector3().fromArray(rig.pivot);
  const pistons = createPistons(pivot, model.scene.getObjectByName('pistons')!.userData);
  // Recover smooth normals for the moving reflections, not the baked albedo.
  (model.scene.getObjectByName('head') as Mesh).geometry.computeVertexNormals();
  const cheekProjection = new Matrix4().fromArray(rig.cheekProjection);
  const flankProjection = new Matrix4().fromArray(rig.flankProjection);
  const { depths, datum } = bakeVisibility(renderer, camera, model.scene, vp, rig.overscan, {
    head: plateCrop(crops.head), body: plateCrop(crops.body), collar: plateCrop(crops.collar),
  }, cheekProjection, flankProjection);
  const motion = new SentinelMotion();
  const { cloth, update: updateFabric } = createFabric(motion);
  const uniforms = {
    sourceDepth: { value: depths.texture }, datum: { value: datum },
    flankPlate: { value: flank }, flankProjection: { value: flankProjection },
    showWire: { value: false },
    vp: { value: vp }, liveVP: { value: pose.live }, turn: { value: pose.head },
    shoulderTurn: { value: pose.shoulders }, hemLag: { value: 0 },
    pivot: { value: pivot }, eye: { value: pose.eye }, home: { value: pose.home },
    drive: { value: pistons.drive }, axis: { value: pistons.axis }, foot: { value: pistons.foot },
    travel: { value: pistons.travel }, stroke: { value: pistons.stroke },
    margin: { value: rig.overscan }, cloth: { value: cloth },
    primaryOptic: { value: primary }, secondaryOptic: { value: secondary }, focusPoint: { value: focusPoint },
    finUp: { value: new Vector3().fromArray(rig.finUp) }, finFront: { value: new Vector3().fromArray(rig.finFront) },
    opening: { value: new Vector3() }, closure: { value: 0 }, sunlight: { value: 0 },
    gaze: { value: new Vector2() }, angles: { value: pose.angles }, focus: { value: 0 }, push: { value: 0 },
    introTime: { value: -1 }, ignite: { value: 1 },
  };
  const emissiveMaterial = new ShaderMaterial({
    vertexShader, fragmentShader, depthTest: false, depthWrite: false, transparent: true, blending: NoBlending,
    uniforms: {
      ...uniforms, showWire: { value: false }, sunlight: { value: 0 },
      plate: { value: plates[plateLayers.indexOf('head')] }, plateCrop: { value: plateCrop(crops.head) },
      detailPlate: { value: cheek }, detailProjection: { value: cheekProjection },
    },
    defines: { HEAD: 1, BLOOM: 1 },
  });
  const emissiveScene = new Scene();
  // Use the same mesh, projection and live pose as the visible lens.
  const emissiveHead = new Mesh((model.scene.getObjectByName('head') as Mesh).geometry, emissiveMaterial);
  emissiveHead.frustumCulled = false;
  emissiveScene.add(emissiveHead);
  const guides = overlay && createGuides(overlay, emissiveHead, vp, primary, secondary, rig.overscan,
    pivot, focusPoint, pose.live);
  let triangleCount = 0;
  let baseTarget: WebGLRenderTarget | undefined;
  let glowTarget: WebGLRenderTarget | undefined;
  let blurTarget: WebGLRenderTarget | undefined;
  const objects = layers.map((name, i) => {
    const mesh = model.scene.getObjectByName(name) as Mesh | undefined;
    const background = name === 'window';
    const crop = name === 'window' || name === 'fins' ? null : crops[name];
    const detail = name === 'head' ? { plate: cheek, projection: cheekProjection }
      : name === 'hood' ? { plate: crown, projection: new Matrix4().fromArray(rig.crownProjection) } : null;
    const geometry = background ? new PlaneGeometry(2, 2) : mesh!.geometry;
    if (!background) triangleCount += (geometry.index?.count ?? geometry.attributes.position.count) / 3;
    const object = new Mesh(geometry, new ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: {
        ...uniforms, ...(name !== 'fins' && { plate: { value: plates[i] } }),
        ...(crop && { plateCrop: { value: plateCrop(crop) } }),
        ...(detail && {
          detailPlate: { value: detail.plate },
          detailProjection: { value: detail.projection },
        }),
      },
      defines: { [name.toUpperCase()]: 1 },
      side: DoubleSide, depthWrite: !background,
    }));
    object.frustumCulled = false;
    object.renderOrder = background ? 1 : 0;
    world.add(object);
    // Keep the cheaper indexed meshes until the first inspection. Copy all
    // vertex attributes (including hood UVs and lining depth), not just XYZ.
    let expanded: BufferGeometry | undefined;
    return {
      showWire(enabled: boolean) {
        if (background || !geometry.index) return;
        object.geometry = enabled ? (expanded ??= geometry.toNonIndexed()) : geometry;
      },
      dispose() {
        expanded?.dispose();
        geometry.dispose();
        object.material.dispose();
      },
    };
  });

  let assembling: IntroMode | null = null;
  function startIntro(mode: IntroMode) {
    // Inspection keeps the head gesture but never overlays the mesh.
    if (assembling || !motion.greet()) return;
    if (!uniforms.showWire.value) assembling = mode;
  }
  function finishIntro() {
    if (!assembling) return;
    assembling = null;
    draw(0);
  }
  function setWireframe(enabled: boolean) {
    if (uniforms.showWire.value === enabled) return;
    uniforms.showWire.value = enabled;
    assembling = null;
    for (const obj of objects) obj.showWire(enabled);
    // Redraw even while paused, without advancing the pose or cloth.
    draw(0);
  }
  function resize() {
    // CSS crops the 4:5 composition to the hero; never stretch the mask.
    const width = Math.max(canvas.clientWidth, .8 * canvas.clientHeight);
    const size = renderSize(width, width * 1.25, window.devicePixelRatio);
    renderer.setSize(size.width, size.height, false);
    cloud.resize(size.width);
    compositeMaterial.uniforms.rows.value = Math.min(296, .32 * size.height);
    const w = Math.max(1, Math.ceil(size.width / 2)), h = Math.max(1, Math.ceil(size.height / 2));
    if (!baseTarget || baseTarget.width !== size.width || baseTarget.height !== size.height) {
      baseTarget?.dispose(); glowTarget?.dispose(); blurTarget?.dispose();
      baseTarget = new WebGLRenderTarget(size.width, size.height, {
        format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true,
        stencilBuffer: false, generateMipmaps: false,
      });
      baseTarget.texture.colorSpace = renderer.outputColorSpace;
      glowTarget = bloomTarget(w, h);
      blurTarget = bloomTarget(w, h);
    }
    bloomMaterial.uniforms.bloomTexel.value.set(1 / w, 1 / h);
  }
  function draw(seconds: number, neural: Float32Array | null = null) {
    motion.advance(seconds);
    const intro = assembling ? introState(motion.greetingAge, assembling) : SETTLED;
    if (intro === SETTLED) assembling = null;
    uniforms.introTime.value = assembling ? motion.greetingAge : -1;
    uniforms.ignite.value = intro.ignite;
    pose.update(motion);
    pistons.update(pose.head, pose.shoulders);
    uniforms.hemLag.value = motion.hemLag.value;
    uniforms.gaze.value.set(motion.gazeX, motion.gazeY);
    uniforms.focus.value = motion.focus.value;
    uniforms.push.value = motion.push.value;
    guides?.(canvas.width, canvas.height, uniforms.turn.value, motion.push.value, intro);
    uniforms.sunlight.value = motion.sunlight;
    uniforms.closure.value = Math.max(0, Math.min(1, motion.iris.value));
    uniforms.opening.value.set(motion.fins[0].value, motion.fins[1].value, motion.fins[2].value);
    updateFabric(seconds, neural);
    if (uniforms.showWire.value || !baseTarget || !glowTarget || !blurTarget) {
      renderer.render(world, camera);
      return;
    }
    const previousTarget = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(baseTarget);
      renderer.clear(true, false, false);
      renderer.render(world, camera);
      renderer.setRenderTarget(glowTarget);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, true);
      renderer.render(emissiveScene, camera);
      bloomMaterial.uniforms.bloomSource.value = glowTarget.texture;
      renderer.setRenderTarget(blurTarget);
      renderer.render(bloomScene, camera);
      renderer.setRenderTarget(glowTarget);
      bloomMaterial.uniforms.bloomSource.value = blurTarget.texture;
      renderer.render(bloomScene, camera);
      renderer.setRenderTarget(null);
      renderer.clear(true, true, false);
      cloud.update(baseTarget.texture, motion.greetingAge, intro);
      compositeMaterial.uniforms.mono.value = intro.mono;
      compositeMaterial.uniforms.slip.value = intro.slip;
      compositeMaterial.uniforms.dark.value = intro.dark;
      compositeMaterial.uniforms.scatter.value = intro.scatter;
      compositeMaterial.uniforms.bloomBase.value = baseTarget.texture;
      compositeMaterial.uniforms.bloomGlow.value = glowTarget.texture;
      compositeMaterial.uniforms.bloomClamp.value = .2 + .14 * Math.max(0, intro.ignite - 1);
      renderer.render(compositeScene, camera);
    } finally {
      renderer.setRenderTarget(previousTarget);
    }
  }
  function dispose() {
    for (const obj of objects) obj.dispose();
    plates.forEach(texture => texture.dispose());
    cheek.dispose();
    flank.dispose();
    crown.dispose();
    cloth.dispose();
    depths.dispose();
    cloud.dispose();
    emissiveMaterial.dispose();
    bloomMaterial.dispose(); compositeMaterial.dispose();
    bloomQuad.geometry.dispose(); compositeQuad.geometry.dispose();
    baseTarget?.dispose(); glowTarget?.dispose(); blurTarget?.dispose();
    renderer.dispose();
  }
  return { motion, draw, resize, dispose, setWireframe, startIntro, finishIntro, triangleCount };
}

export type SentinelScene = Awaited<ReturnType<typeof createSentinel>>;
