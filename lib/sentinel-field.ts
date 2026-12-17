import {
  BufferGeometry, Camera, LinearSRGBColorSpace, Mesh, MeshStandardMaterial, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { renderSize } from './gpu-budget';
import { portraitCrop } from './hero-portrait';
import { SentinelMotion, SENTINEL_FIELD } from './sentinel-motion';
import { type IntroMode, introState, SETTLED } from './sentinel-intro';
import { createFabric } from './sentinel-cloth';
import { bloomVertex, bloomComposite, createAura, createCloud } from './sentinel-cloud';
import { createProjectedGuides } from './sentinel-guides';
import { sentinelEye } from './sentinel-eye';
import { heroDepth } from './hero-depth';
import { createFieldRig, type FieldPose } from './sentinel-field-rig';
import { finish } from './sentinel-finish';
import { createHoodShadow, tailor } from './sentinel-wardrobe';

async function assembly(name: string, signal: AbortSignal) {
  const res = await fetch(SENTINEL_FIELD + name + '.glb', { signal });
  if (!res.ok) throw new Error('Missing Sentinel ' + name);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await res.arrayBuffer(), '');
}

export async function createSentinel(canvas: HTMLCanvasElement, signal: AbortSignal, overlay?: HTMLCanvasElement | null) {
  const [body, suit] = await Promise.all([
    assembly('sentinel', signal),
    assembly('wardrobe', signal),
  ]);
  signal.throwIfAborted();
  const motion = new SentinelMotion();
  const rig = createFieldRig(body.scene, suit.scene.userData as FieldPose);
  const { camera, primary, secondary } = rig;
  const fabric = createFabric(motion);
  const guides = overlay && createProjectedGuides(overlay);
  // The drawing buffer keeps an alpha channel so the aura can read the
  // surfaces' grazing angle back from the finished frame. Every frame ends
  // opaque (see seal), so the page never sees through the canvas.
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const gl = renderer.getContext();
  function seal() {
    // Alpha only. Leave the state as three.js believes it to be.
    gl.colorMask(false, false, false, true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 0);
    gl.colorMask(true, true, true, true);
  }
  // The field shaders encode their result directly, including when drawing
  // into the temporary target that supplies the introduction's point cloud.
  // The empty stage is site black. Zero in the target's alpha channel
  // also means no surface to emit a grain from.
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw new Error(gl.getProgramInfoLog(program) || gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || 'Field shader');
  };
  const world = new Scene();
  const field = {
    hoodTurn: { value: rig.hood }, shoulders: { value: rig.shoulders }, pivot: { value: rig.worldPivot },
    cloth: { value: fabric.cloth }, hemLag: { value: 0 }, introTime: { value: -1 },
    primaryOptic: { value: primary }, secondaryOptic: { value: secondary },
    gaze: { value: new Vector2() }, resolution: { value: new Vector2() },
    showWire: { value: false }, focus: { value: 0 }, sunlight: { value: 0 }, ignite: { value: 1 },
    clock: { value: 0 },
  };
  const ties = [0, 1].map(() => ({ swing: { value: 0 }, velocity: 0 }));
  let elapsed = 0;
  // Mouse dwell over the portrait (hero only), for the lock-on guides.
  let hovering = false, dwell = 0, reveal = 0;
  if (overlay) {
    // The guides canvas sits on top, so listen on the stage that holds both.
    const stage = canvas.parentElement ?? canvas;
    stage.addEventListener('pointerenter', e => { hovering = e.pointerType === 'mouse'; }, { signal });
    stage.addEventListener('pointerleave', () => { hovering = false; }, { signal });
  }
  const shadow = createHoodShadow(suit.scene.getObjectByName('Hood')!, field);
  const lighting = { ...field, ...shadow.uniforms };
  const quad = new PlaneGeometry(2, 2);
  world.add(body.scene, suit.scene);
  let triangleCount = 0;
  const surfaces: { mesh: Mesh; rest: BufferGeometry; expanded?: BufferGeometry }[] = [];
  const materials = new Set<ShaderMaterial>();
  for (const model of [body.scene, suit.scene]) {
    const cache = new Map<string, ShaderMaterial>();
    model.traverse(mesh => {
      if (!(mesh instanceof Mesh)) return;
      const source = mesh.material as MeshStandardMaterial;
      const hood = mesh.parent?.name === 'Hood';
      const kind = mesh.geometry.userData.kind;
      const tie = kind === 'tieL' ? 1 : kind === 'tieR' ? 2 : 0;
      const key = source.uuid + (hood ? ':hood' : '') + tie;
      if (!cache.has(key)) {
        const material = model === body.scene
          ? finish(source, { value: false }, lighting) : tailor(source, hood, tie ? { ...field, swing: ties[tie-1].swing } : field, tie);
        cache.set(key, material);
        materials.add(material);
      }
      mesh.material = cache.get(key)!;
      const rest = mesh.geometry;
      triangleCount += (rest.index?.count ?? rest.attributes.position.count) / 3;
      surfaces.push({ mesh, rest });
    });
  }

  // The portrait keeps its authored crop. Only the points can cross the
  // entire hero; the camera, overlay and optics stay in 4:5 coordinates.
  const viewport = new Vector4(), frame = new Vector4();
  // On black there is no room to hide the crop: the finished shell is drawn
  // through a window that reaches further left, with the same projection.
  const open = new Vector4();
  const cloud = createCloud(frame);
  // The aura belongs to the cover. The study viewer keeps a clean plate.
  const aura = overlay ? createAura(frame, primary, secondary) : null;
  // The window light's plane, as coating.ts defines it in world space.
  const sunAxis = new Vector3(.476, .874, -.101), near = new Vector3(), far = new Vector3();
  const corner = new Vector2();
  let glow = 0;
  const screen = new Scene(), flat = new Camera();
  const scan = new ShaderMaterial({
    vertexShader: bloomVertex, fragmentShader: bloomComposite,
    defines: { LOCAL_GLOW: 1 }, depthTest: false, depthWrite: false,
    uniforms: { bloomBase: { value: null }, scatter: { value: 0 }, frame: { value: frame } },
  });
  const portrait = new Mesh(quad, scan);
  screen.add(portrait, cloud.points);
  if (aura) screen.add(aura.points);
  let target: WebGLRenderTarget | undefined;
  let assembling: IntroMode | null = null;
  function startIntro(mode: IntroMode) {
    if (!assembling && motion.greet() && !field.showWire.value) assembling = mode;
  }
  function finishIntro() {
    if (!assembling) return;
    assembling = null;
    draw(0);
  }
  function setWireframe(enabled: boolean) {
    if (enabled === field.showWire.value) return;
    assembling = null;
    field.showWire.value = enabled;
    for (const item of surfaces) {
      // Barycentric edges need a private corner per face, but only while
      // inspecting the mesh. Never discard the indexed geometry.
      item.mesh.geometry = enabled ? (item.expanded ??= item.rest.toNonIndexed()) : item.rest;
    }
    draw(0);
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    const slot = overlay ?? canvas;
    const crop = portraitCrop(width, height, slot.clientWidth, getComputedStyle(slot).objectPosition);
    const dpr = Math.max(1.42, window.devicePixelRatio);
    const size = renderSize(width, height, dpr);
    const art = renderSize(crop.w, crop.h, dpr);
    renderer.setSize(size.width, size.height, false);
    field.resolution.value.set(art.width, art.height);
    const scale = size.width / width;
    viewport.set(Math.round(crop.x * scale), Math.round((height - crop.y - crop.h) * scale),
      Math.round(crop.w * scale), Math.round(crop.h * scale));
    frame.set(viewport.x / size.width, viewport.y / size.height,
      viewport.z / size.width, viewport.w / size.height);
    open.set(0, viewport.y, viewport.x + viewport.z, viewport.w);
    cloud.resize(viewport.z);
    corner.set(viewport.x, viewport.y);
    aura?.resize(viewport.z, viewport.w);
  }
  function draw(seconds: number, neural: Float32Array | null = null) {
    if (overlay) motion.depth = heroDepth.value;
    motion.advance(seconds);
    // Two damped pendulums: the heavier tips lag the turn, then settle
    // under gravity. Short substeps keep the spring stable on touch devices.
    const dt = Math.min(seconds, .1);
    const steps = Math.ceil(dt * 120);
    for (let n = 0; n < steps; n++) {
      const h = dt / steps;
      elapsed += h;
      ties.forEach((tie, i) => {
        const breeze = motion.wind ? .24*Math.sin(elapsed*1.7+i*.8) + .12*Math.sin(elapsed*3.1+i) : 0;
        tie.velocity += h * (breeze - .95*motion.yaw.velocity - (i ? 39 : 52)*tie.swing.value - 4.4*tie.velocity);
        tie.swing.value += h*tie.velocity;
      });
    }
    rig.update(motion);
    fabric.update(seconds, neural);
    const intro = assembling ? introState(motion.greetingAge, assembling) : SETTLED;
    if (intro === SETTLED) assembling = null;
    field.hemLag.value = motion.hemLag.value;
    field.sunlight.value = motion.sunlight;
    field.gaze.value.set(motion.gazeX, motion.gazeY);
    field.focus.value = motion.focus.value;
    const sampling = assembling && (intro.scatter > 0 || !target);
    field.introTime.value = sampling ? motion.greetingAge : -1;
    field.ignite.value = intro.ignite;
    field.clock.value = elapsed;
    // "Lock-on": after the pointer has rested on the portrait for a moment,
    // the intro's registration guides return and lock onto the optics.
    dwell = hovering ? dwell + dt : 0;
    const want = !assembling && dwell > 1.2 ? 1 : 0;
    reveal = want ? Math.min(1, reveal + dt / .55) : Math.max(0, reveal - dt / .35);
    const lockOn = reveal > 0
      ? { ...SETTLED, guides: reveal, lock: reveal * reveal * (3 - 2 * reveal) }
      : SETTLED;
    const { x: width, y: height } = field.resolution.value;
    guides?.(width, height, primary, secondary, motion.push.value, assembling ? intro : lockOn);
    if (overlay) { sentinelEye.x = secondary.x; sentinelEye.y = secondary.y; }
    shadow.update(renderer);
    if (sampling) {
      target ??= new WebGLRenderTarget(width, height);
      target.setSize(width, height);
      try {
        renderer.setRenderTarget(target);
        renderer.render(world, camera);
      } finally {
        renderer.setRenderTarget(null);
      }
      scan.uniforms.bloomBase.value = target.texture;
      scan.uniforms.scatter.value = intro.scatter;
    } else {
      // Once the shell is solid, draw it directly. Keep the last sample
      // still: a head turn must not repaint grains already in flight.
      renderer.setViewport(open);
      camera.setViewOffset(viewport.z, viewport.w, -viewport.x, 0, open.z, open.w);
      renderer.render(world, camera);
      camera.clearViewOffset();
    }
    // The aura takes over as the wind dies down, and stays.
    const lit = sampling || field.showWire.value ? 0 : assembling ? Math.max(0, (motion.greetingAge - 2) / 1.6) : 1;
    glow = lit ? Math.min(1, Math.max(glow, lit)) : 0;
    if (aura) {
      if (glow && aura.still) renderer.copyFramebufferToTexture(aura.still, corner);
      aura.update(elapsed, glow);
    }
    if (!assembling) {
      if (target) {
        target.dispose();
        target = undefined;
        scan.uniforms.bloomBase.value = null;
      }
      cloud.points.visible = false;
      if (!aura?.points.visible) return seal();
    } else {
      // Where that plane falls on the portrait right now, for the grains.
      const sun = motion.sunlight;
      const smooth = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (sun - a) / (b - a))); return x * x * (3 - 2 * x); };
      const level = .42 - .92 * sun;
      near.copy(sunAxis).multiplyScalar(level).project(camera);
      far.copy(sunAxis).multiplyScalar(level + .2).project(camera);
      const dx = (far.x - near.x) * .5, dy = (far.y - near.y) * .5 * 1.25, span = Math.hypot(dx, dy) || 1;
      cloud.beam.set(.5 + .5 * near.x, .5 + .5 * near.y, dx / span, dy / span);
      cloud.shaft.set(span / .2, sun > 0 ? smooth(0, .24) * (1 - smooth(.75, 1)) : 0);
      cloud.update(target!.texture, motion.greetingAge, intro);
    }
    portrait.visible = !!sampling;
    renderer.setViewport(0, 0, canvas.width, canvas.height);
    renderer.autoClear = portrait.visible;
    renderer.render(screen, flat);
    renderer.autoClear = true;
    seal();
  }
  function dispose() {
    for (const { rest, expanded } of surfaces) {
      rest.dispose();
      expanded?.dispose();
    }
    for (const material of materials) material.dispose();
    target?.dispose();
    shadow.dispose();
    fabric.cloth.dispose();
    quad.dispose();
    scan.dispose();
    cloud.dispose();
    aura?.dispose();
    renderer.dispose();
  }
  return { motion, draw, resize, dispose, setWireframe, startIntro, finishIntro, triangleCount };
}
