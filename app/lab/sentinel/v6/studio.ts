import {
  AnimationMixer,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { finish } from '@/lib/sentinel-finish';

export type Angle = { yaw: number; tilt: number; zoom: number };
export type Mode = { clay: boolean; neck: boolean; playing: boolean };

const { clamp, degToRad, radToDeg, lerp } = MathUtils;
const wrap = (degrees: number) => (degrees + 540) % 360 - 180;

export async function mount(
  canvas: HTMLCanvasElement,
  data: ArrayBuffer,
  signal: AbortSignal,
  report: (view: Angle) => void,
) {
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data, '');
  signal.throwIfAborted();

  const head = scene.getObjectByName('Head');
  if (!head || !animations[0]) throw new Error('Incomplete Sentinel assembly');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setClearColor(0x141c23);
  const camera = new OrthographicCamera(-1, 1, 1, -1, .05, 6);
  camera.position.set(0, -.011, 2);
  const orbit = new OrbitControls(camera, canvas);
  orbit.target.set(0, -.011, 0);
  orbit.minZoom = .8;
  orbit.maxZoom = 3.5;
  orbit.minPolarAngle = .01;
  orbit.maxPolarAngle = Math.PI - .01;
  orbit.rotateSpeed = .72;
  orbit.zoomToCursor = true;
  orbit.update();

  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations[0]).play();
  const clay = { value: false };
  const surfaces = new Map<MeshStandardMaterial, ShaderMaterial>();
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const source = object.material as MeshStandardMaterial;
    if (!surfaces.has(source)) surfaces.set(source, finish(source, clay));
    object.material = surfaces.get(source)!;
  });

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let neck = false;
  let playing = false;
  let request = 0;
  let lastTime = 0;
  let transition: ((time: number) => boolean) | null = null;
  let dirty = true;
  let reported = { yaw: NaN, tilt: NaN, zoom: NaN };

  function pose() {
    return {
      yaw: radToDeg(orbit.getAzimuthalAngle()),
      tilt: 90 - radToDeg(orbit.getPolarAngle()),
      zoom: camera.zoom,
    };
  }

  function draw(time: number) {
    request = 0;
    if (signal.aborted || document.hidden) return;
    if (transition && transition(time)) transition = null;
    if (playing) {
      mixer.update(lastTime ? Math.min(.1, (time - lastTime) / 1000) : 0);
      lastTime = time;
    }
    if (dirty || playing) {
      dirty = false;
      renderer.render(scene, camera);
      const { yaw, tilt, zoom } = pose();
      const next = { yaw: Math.round(yaw), tilt: Math.round(tilt), zoom: Math.round(zoom * 100) };
      if (next.yaw !== reported.yaw || next.tilt !== reported.tilt || next.zoom !== reported.zoom) {
        report(next);
        reported = next;
      }
    }
    if (playing || transition) schedule();
  }

  // An idle model costs no animation frames, including on battery.
  function schedule() {
    if (!request && !signal.aborted && !document.hidden) request = requestAnimationFrame(draw);
  }
  function invalidate() {
    dirty = true;
    schedule();
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!(w && h)) return;
    const aspect = w / h;
    const half = Math.max(neck ? .759 : .568, .49 / aspect) / 2;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.65), 2.25, Math.sqrt(3_200_000 / (w*h))));
    renderer.setSize(w, h, false);
    invalidate();
  }

  function configure(mode: Mode) {
    clay.value = mode.clay;
    for (const material of surfaces.values()) {
      if (material.transparent) material.visible = !mode.clay;
    }
    const showNeck = mode.playing || mode.neck;
    for (const obj of scene.children) obj.visible = obj === head || showNeck;
    if (neck !== showNeck) {
      neck = showNeck;
      transition = null;
      const nextY = neck ? -.086 : -.011;
      camera.position.y += nextY - orbit.target.y;
      orbit.target.y = nextY;
      orbit.update();
      resize();
    }
    if (playing !== mode.playing) {
      playing = mode.playing;
      mixer.setTime(0);
      lastTime = 0;
    }
    invalidate();
  }

  function apply(yaw: number, tilt: number, zoom: number) {
    const pitch = degToRad(clamp(tilt, -89, 89));
    const a = degToRad(yaw);
    camera.zoom = clamp(zoom, orbit.minZoom, orbit.maxZoom);
    camera.position.setFromSphericalCoords(2, Math.PI / 2 - pitch, a).add(orbit.target);
    camera.updateProjectionMatrix();
    orbit.update();
    invalidate();
  }

  function view(yaw: number) {
    const from = pose();
    const target = orbit.target.clone();
    const start = performance.now();
    const travel = wrap(yaw - from.yaw);
    const duration = motion.matches ? 0 : 225 + Math.abs(travel) * 1.7;
    transition = now => {
      const t = duration ? clamp((now - start) / duration, 0, 1) : 1;
      const f = t * t * (3 - 2*t);
      orbit.target.set(0, neck ? -.086 : -.011, 0).lerp(target, 1 - f);
      apply(from.yaw + travel*f, from.tilt*(1-f), lerp(from.zoom, 1, f));
      return t === 1;
    };
    schedule();
  }

  function zoomTo(zoom: number) {
    transition = null;
    const current = pose();
    apply(current.yaw, current.tilt, zoom / 100);
  }

  function keydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const { yaw, tilt, zoom } = pose();
    transition = null;
    switch (event.key) {
      case 'ArrowRight': apply(yaw + 5, tilt, zoom); break;
      case 'ArrowLeft': apply(yaw - 5, tilt, zoom); break;
      case 'ArrowUp': apply(yaw, tilt + 5, zoom); break;
      case 'ArrowDown': apply(yaw, tilt - 5, zoom); break;
      case '+': case '=': zoomTo(zoom * 120); break;
      case '-': zoomTo(zoom * 80); break;
      case 'Home': case '0': view(0); break;
      default: return;
    }
    event.preventDefault();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  orbit.addEventListener('change', invalidate);
  orbit.addEventListener('start', () => { transition = null; });
  canvas.addEventListener('keydown', keydown, { signal });
  canvas.addEventListener('dblclick', () => view(0), { signal });
  document.addEventListener('visibilitychange', () => {
    lastTime = 0;
    invalidate();
  }, { signal });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(request);
    resizeObserver.disconnect();
    orbit.dispose();
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    scene.traverse(object => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    surfaces.forEach((material, source) => {
      material.dispose();
      source.dispose();
    });
    renderer.dispose();
  }, { once: true });

  configure({ neck: false, playing: false, clay: false });
  resize();
  // Complete the first draw before replacing the neutral fallback print.
  let shaderError = false;
  renderer.debug.onShaderError = () => { shaderError = true; };
  renderer.render(scene, camera);
  if (shaderError) throw new Error('Studio material did not compile');
  return { configure, view, zoomTo };
}

export type Studio = Awaited<ReturnType<typeof mount>>;
