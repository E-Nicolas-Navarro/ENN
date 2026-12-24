import {
  BufferGeometry, Camera, Color, LinearSRGBColorSpace, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { yieldToBrowser } from './yield-to-browser';
import { renderSize } from './gpu-budget';
import { portraitCrop } from './hero-portrait';
import { SentinelMotion } from './sentinel-motion';
import { type IntroMode, introState, SETTLED } from './sentinel-intro';
import { createFabric } from './sentinel-cloth';
import { bloomVertex, bloomComposite, createAura, createCloud } from './sentinel-cloud';
import { createProjectedGuides } from './sentinel-guides';
import { sentinelEye } from './sentinel-eye';
import { heroDepth } from './hero-depth';
import { createFieldRig, type FieldPose } from './sentinel-field-rig';
import { finish } from './sentinel-finish';
import { createHoodShadow, tailor } from './sentinel-wardrobe';
import { CORD_NODES, createCords } from './sentinel-cords';
import { createPlay } from './sentinel-play';
import { Temper } from './sentinel-temper';
import { createTouch } from './sentinel-touch';
import { createLinework } from './sentinel-lens/linework';
import { amberFrame, createShot, type HeroTake, portraitCamera, registerOptic } from './sentinel-lens/shot';

export async function createSentinel(canvas: HTMLCanvasElement, signal: AbortSignal,
  { context, body, suit }: { context: WebGL2RenderingContext; body: GLTF; suit: GLTF },
  overlay?: HTMLCanvasElement | null) {
  // Let the browser handle input between decoding the meshes and building
  // the renderer. The animation clock doesn't start until the first draw.
  await yieldToBrowser();
  signal.throwIfAborted();
  const motion = new SentinelMotion();
  const rig = createFieldRig(body.scene, suit.scene.userData as FieldPose);
  const { camera, primary, secondary } = rig;
  const fabric = createFabric(motion);
  const guides = overlay && createProjectedGuides(overlay);
  // The drawing buffer keeps an alpha channel so the aura can read the
  // surfaces' grazing angle back from the finished frame. Every frame ends
  // opaque (see seal), so the page never sees through the canvas.
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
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
  // Keep the enamel warm. Only the actual light sources borrow the page's signal.
  const accent = new Color(getComputedStyle(canvas).getPropertyValue('--signal').trim());
  const field = {
    lampColor: { value: accent }, pulse: { value: new Vector2() },
    hoodTurn: { value: rig.hood }, shoulders: { value: rig.shoulders }, pivot: { value: rig.worldPivot },
    cloth: { value: fabric.cloth }, hemLag: { value: 0 }, introTime: { value: -1 },
    primaryOptic: { value: primary }, secondaryOptic: { value: secondary },
    gaze: { value: new Vector2() }, resolution: { value: new Vector2() },
    showWire: { value: false }, focus: { value: 0 }, sunlight: { value: 0 }, ignite: { value: 1 },
    clock: { value: 0 }, feather: { value: 0 },
  };
  const ties = [0, 1].map(() => ({ swing: { value: 0 }, velocity: 0 }));
  // The cover reacts to where it is touched and hangs its drawstrings from a
  // solved rope. The turntable viewer has no overlay and keeps a simple swing.
  const temper = overlay ? motion.temper = new Temper() : null;
  const touch = overlay ? createTouch(rig, body.scene, suit.scene) : null;
  const cords = overlay && createCords(suit.scene, field, rig.worldPivot, rig.hood, rig.shoulders);
  let elapsed = 0;
  // The home and the comparison start on the same lens shot. Only the
  // lab's replay controls can switch back to the original amber assembly.
  let linework: ReturnType<typeof createLinework> | undefined;
  const shot = createShot(), film = new PerspectiveCamera();
  let variant: HeroTake = overlay ? 'lens' : 'original';
  let reveal = 0;
  // Client pixels to the portrait's own crop, from its bottom left corner.
  function locate({ clientX, clientY }: { clientX: number; clientY: number }) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width * canvas.width - viewport.x) / viewport.z,
      y: ((1 - (clientY - rect.top) / rect.height) * canvas.height - viewport.y) / viewport.w,
      height: viewport.w * rect.height / canvas.height, aspect: viewport.z / viewport.w,
    };
  }
  function react(event: MouseEvent) {
    if (!temper || !touch || assembling || field.showWire.value) return;
    // The keyboard has no position. Treat it as a tap on the main lens.
    let x = primary.z, y = primary.w;
    if (event.detail) ({ x, y } = locate(event));
    const contact = touch.probe(2 * x - 1, 2 * y - 1);
    if (!contact) return;
    motion.notice();
    temper.touch(contact);
    if (contact.seam) motion.hood.press(contact.seam.u, contact.seam.v, contact.seam.push);
    return contact.zone;
  }
  function pulse(event: MouseEvent) {
    const ink = temper ? .45 : 1;
    // A blink reads as a blink only if the lamps are not also flaring.
    if (react(event) !== 'lens' && !temper?.sulking) motion.pulse();
    if (variant === 'original' || !linework || field.showWire.value) return;
    // Enter/Space have no surface hit. Start at the primary optic instead.
    if (!event.detail) return linework.press(-1,0,ink);
    const rect = canvas.getBoundingClientRect();
    linework.press((event.clientX - rect.left) / rect.width, 1 - (event.clientY - rect.top) / rect.height, ink);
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
          ? finish(source, { value: false }, lighting)
          : tailor(source, hood, tie ? { ...field, ...cords ? cords.uniforms[tie-1] : { swing: ties[tie-1].swing } } : field,
            tie, cords ? CORD_NODES : 0);
        cache.set(key, material);
        materials.add(material);
      }
      mesh.material = cache.get(key)!;
      const rest = mesh.geometry;
      triangleCount += (rest.index?.count ?? rest.attributes.position.count) / 3;
      surfaces.push({ mesh, rest });
    });
  }

  // The optical overlays keep the authored 4:5 crop. The sampler can
  // extend further left while following a moving macro lens.
  const viewport = new Vector4(), frame = new Vector4(), sampleFrame = new Vector4();
  // On black there is no room to hide the crop: the finished shell is drawn
  // through a window that reaches further left, with the same projection.
  const open = new Vector4();
  const cloud = createCloud(sampleFrame);
  // The aura belongs to the cover. The study viewer keeps a clean plate.
  const aura = overlay ? createAura(frame, primary, secondary, accent) : null;
  // The window light's plane, as coating.ts defines it in world space.
  const sunAxis = new Vector3(.476, .874, -.101), near = new Vector3(), far = new Vector3();
  const corner = new Vector2();
  let glow = 0;
  const screen = new Scene(), flat = new Camera();
  const scan = new ShaderMaterial({
    vertexShader: bloomVertex, fragmentShader: bloomComposite,
    defines: { LOCAL_GLOW: 1 }, depthTest: false, depthWrite: false,
    uniforms: { bloomBase: { value: null }, scatter: { value: 0 }, frame: { value: sampleFrame } },
  });
  const portrait = new Mesh(quad, scan);
  screen.add(portrait, cloud.points);
  if (aura) screen.add(aura.points);
  let target: WebGLRenderTarget | undefined;
  let assembling: IntroMode | null = null;
  function startIntro(mode: IntroMode, restart = false) {
    if ((!restart && assembling) || field.showWire.value || !motion.greet(restart)) return;
    linework?.reset();
    temper?.reset();
    assembling = mode;
    glow = reveal = 0;
  }
  function replay(next: HeroTake) {
    variant = next;
    frameGrains();
    startIntro('boot', true);
    draw(0);
  }
  function finishIntro() {
    if (!assembling && !linework) return;
    linework?.reset();
    reveal = 0;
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
  function frameGrains() {
    if (variant === 'amber') amberFrame(sampleFrame,frame);
    else sampleFrame.copy(frame);
    cloud.resize(Math.round(sampleFrame.z*canvas.width));
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    const slot = overlay ?? canvas;
    const crop = portraitCrop(width, height, slot.clientWidth, getComputedStyle(slot).objectPosition);
    const dpr = Math.max(1.42, window.devicePixelRatio);
    const size = renderSize(width, height, dpr);
    const art = renderSize(crop.w, crop.h, dpr);
    if (canvas.width !== size.width || canvas.height !== size.height) {
      renderer.setSize(size.width, size.height, false);
    }
    field.resolution.value.set(art.width, art.height);
    const scale = size.width / width;
    viewport.set(Math.round(crop.x * scale), Math.round((height - crop.y - crop.h) * scale),
      Math.round(crop.w * scale), Math.round(crop.h * scale));
    frame.set(viewport.x / size.width, viewport.y / size.height,
      viewport.z / size.width, viewport.w / size.height);
    open.set(0, viewport.y, viewport.x + viewport.z, viewport.w);
    frameGrains();
    corner.set(viewport.x, viewport.y);
    if (aura && (aura.still?.image.width !== viewport.z || aura.still?.image.height !== viewport.w)) {
      aura.resize(viewport.z, viewport.w);
    }
  }
  if (overlay && temper && cords) createPlay({
    canvas, overlay, signal, temper, cords, camera, primary, secondary, locate,
    ready: () => !assembling && !field.showWire.value,
  });
  function draw(seconds: number, neural: Float32Array | null = null) {
    if (overlay) motion.depth = heroDepth.value;
    if (temper && cords) {
      const pull = cords.pull;
      temper.tug(pull?.side ?? 1, pull?.amount ?? 0);
      if (pull?.amount) motion.hood.press(pull.seam[0], pull.seam[1], .15 * pull.side * pull.amount);
      if (temper.busy) motion.notice();
    }
    motion.advance(seconds);
    // Two damped pendulums: the heavier tips lag the turn, then settle
    // under gravity. Short substeps keep the spring stable on touch devices.
    const dt = Math.min(seconds, .1);
    const steps = cords ? 0 : Math.ceil(dt * 120);
    if (cords) elapsed += dt;
    for (let n = 0; n < steps; n++) {
      const h = dt / steps;
      elapsed += h;
      ties.forEach((tie, i) => {
        const breeze = motion.wind ? .24*Math.sin(elapsed*1.7+i*.8) + .12*Math.sin(elapsed*3.1+i) : 0;
        tie.velocity += h * (breeze - .95*motion.yaw.velocity - (i ? 39 : 52)*tie.swing.value - 4.4*tie.velocity);
        tie.swing.value += h*tie.velocity;
      });
    }
    if (!assembling && seconds && !field.showWire.value) touch?.warm(1.5);
    rig.update(motion);
    fabric.update(seconds, neural);
    cords?.update(seconds, motion.wind, camera);
    const age = motion.greetingAge;
    const lens = variant === 'lens';
    const take = assembling && lens ? linework : undefined;
    const intro = assembling && !take ? introState(age, assembling) : SETTLED;
    if (take ? age >= take.duration : intro === SETTLED) assembling = null;
    // Same moving camera for both effects. Reframe only the inputs that
    // use portrait coordinates: the amber sampler, highlights and guides.
    const scanning = variant !== 'original' && !field.showWire.value && linework?.scanning(age);
    const view = linework && variant !== 'original' && (assembling || scanning)
      ? shot(camera,rig.lens,viewport,canvas.width,canvas.height,assembling ? age : linework.duration)
      : camera;
    const moving = variant === 'amber' && assembling;
    const plate = moving ? portraitCamera(film,view,sampleFrame) : camera;
    field.hemLag.value = motion.hemLag.value;
    field.sunlight.value = motion.sunlight;
    field.gaze.value.set(motion.gazeX, motion.gazeY);
    field.focus.value = motion.focus.value;
    field.pulse.value.set(motion.opticLight.value, motion.panelLight.value).clampScalar(0,1);
    const sampling = !!assembling && !take && (intro.scatter > 0 || !target);
    if (moving) {
      rig.frameOptics(plate);
      registerOptic(primary,sampleFrame,frame,sampling);
      registerOptic(secondary,sampleFrame,frame,sampling);
    }
    field.introTime.value = sampling ? motion.greetingAge : -1;
    field.feather.value = sampling && moving && viewport.x > 0 ? Math.min(1,5*intro.scatter) : 0;
    field.ignite.value = intro.ignite * Math.max(0, temper?.light.value ?? 1);
    field.clock.value = elapsed;
    // Resting on the model never brings the registration drawing back.
    reveal = assembling ? 0 : Math.min(sentinelEye.guides, reveal + dt / .36);
    const lockOn = reveal > 0 ? { ...SETTLED, guides: .72 * reveal } : SETTLED;
    const { x: width, y: height } = field.resolution.value;
    guides?.(width, height, primary, secondary, motion.push.value, assembling ? intro : lockOn);
    if (overlay) { sentinelEye.x = secondary.x; sentinelEye.y = secondary.y; }
    shadow.update(renderer);
    if (take && assembling) {
      take.draw(age,view,'opening');
      return seal();
    }
    if (sampling) {
      target ??= new WebGLRenderTarget(width, height);
      target.setSize(width, height);
      try {
        renderer.setRenderTarget(target);
        renderer.render(world, plate);
      } finally {
        renderer.setRenderTarget(null);
      }
      scan.uniforms.bloomBase.value = target.texture;
      scan.uniforms.scatter.value = intro.scatter;
    } else {
      // Once the shell is solid, draw it directly. Keep the last sample
      // still: a head turn must not repaint grains already in flight.
      if (moving) {
        renderer.setViewport(0,0,canvas.width,canvas.height);
        renderer.render(world,view);
      } else {
        renderer.setViewport(open);
        camera.setViewOffset(viewport.z, viewport.w, -viewport.x, 0, open.z, open.w);
        renderer.render(world, camera);
        camera.clearViewOffset();
      }
    }
    // The aura takes over as the wind dies down, and stays.
    const lit = sampling || field.showWire.value ? 0 : assembling ? Math.max(0, (motion.greetingAge - 2) / 1.6) : 1;
    glow = lit ? Math.min(1, lens ? glow + dt * 1.6 : Math.max(glow, lit)) : 0;
    if (aura) {
      if (glow && !lens && aura.still) renderer.copyFramebufferToTexture(aura.still, corner);
      aura.update(elapsed, glow, lens, field.pulse.value.x);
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
      near.copy(sunAxis).multiplyScalar(level).project(plate);
      far.copy(sunAxis).multiplyScalar(level + .2).project(plate);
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
    if (scanning) linework?.draw(age,view,'contact');
    seal();
  }
  function dispose() {
    for (const { rest, expanded } of surfaces) {
      rest.dispose();
      expanded?.dispose();
    }
    for (const material of materials) material.dispose();
    target?.dispose();
    linework?.dispose();
    shadow.dispose();
    fabric.cloth.dispose();
    quad.dispose();
    scan.dispose();
    cloud.dispose();
    aura?.dispose();
    renderer.dispose();
  }
  if (overlay) {
    try {
      // Size the buffer before linking any programs. Submit the final
      // portrait first so the GPU can work while we sample the grains.
      resize();
      rig.update(motion);
      const shell = renderer.compileAsync(world, camera);
      const light = renderer.compileAsync(screen, flat);
      const canopy = shadow.prepare(renderer);
      await yieldToBrowser();
      signal.throwIfAborted();
      linework = createLinework({ renderer, world, rig, viewport });
      await Promise.all([shell, light, canopy, linework.prepare(renderer, signal)]);
      signal.throwIfAborted();
    } catch (error) {
      dispose();
      throw error;
    }
  }
  return { motion, draw, resize, dispose, setWireframe, startIntro, finishIntro, replay, pulse, triangleCount };
}
