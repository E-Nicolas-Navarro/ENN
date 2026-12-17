import {
  ACESFilmicToneMapping, AmbientLight, Box3, Color, Group, HalfFloatType, LinearFilter, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Scene, SRGBColorSpace, type Texture, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { renderSize } from './gpu-budget';

export type LightmapMode = 'baked' | 'flat' | 'light';
export interface LightmapController { setMode(mode: LightmapMode): void; dispose(): void; }

// Which baked map lights which object in the test scene.
const BAKES: Record<string, string> = {
  Charater_Low: '/models/lightmap-character.exr',
  Stone_Low: '/models/lightmap-stone.exr',
};

// The scene has no lights at all. Everything visible in "baked" comes from
// two HDR lightmaps rendered in Blender, sampled through the model's own UVs.
export async function createLightmapScene(
  canvas: HTMLCanvasElement, signal: AbortSignal, onFailure: () => void,
): Promise<LightmapController> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x090909, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, .05, 200);
  const pivot = new Group();
  scene.add(pivot);
  // Only used to show the albedo when the bake is switched off.
  const flat = new AmbientLight(0xffffff, 0);
  scene.add(flat);
  const textures = new Set<Texture>();
  const lit: { mesh: Mesh; surface: MeshStandardMaterial; light: MeshBasicMaterial; emissive: number }[] = [];
  let frame = 0, disposed = false, mode: LightmapMode = 'baked';
  let observer: ResizeObserver | undefined;
  const pointer = { x: 0, y: 0 }, view = { x: 0, y: 0 };
  let distance = 6;
  const centre = new Vector3();

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('webglcontextlost', lost);
    for (const { mesh, surface, light } of lit) { mesh.geometry.dispose(); surface.dispose(); light.dispose(); }
    for (const texture of textures) texture.dispose();
    renderer.dispose();
  }
  function lost() { onFailure(); dispose(); }
  function move(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    pointer.x = 2 * (event.clientX - box.left) / box.width - 1;
    pointer.y = 2 * (event.clientY - box.top) / box.height - 1;
  }
  function leave() { pointer.x = pointer.y = 0; }
  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    const size = renderSize(width, height, window.devicePixelRatio);
    renderer.setSize(size.width, size.height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function apply() {
    flat.intensity = mode === 'flat' ? 2.4 : 0;
    for (const item of lit) {
      item.mesh.material = mode === 'light' ? item.light : item.surface;
      // three.js treats a lightmap as irradiance and divides by pi in the
      // diffuse term; the bake already holds outgoing light.
      item.surface.lightMapIntensity = mode === 'baked' ? Math.PI * 1.5 : 0;
      item.surface.emissiveIntensity = mode === 'baked' ? item.emissive : 0;
    }
  }
  function draw(now: number) {
    if (disposed) return;
    frame = requestAnimationFrame(draw);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The pointer orbits the piece a little; left alone it sways slowly.
    const idle = reduced ? 0 : .16 * Math.sin(now * .00035);
    view.x += .06 * (pointer.x * .62 + idle - view.x);
    view.y += .06 * (pointer.y * .2 - view.y);
    camera.position.set(
      centre.x + distance * Math.sin(view.x) * Math.cos(view.y),
      centre.y + distance * (.06 + Math.sin(view.y)),
      centre.z + distance * Math.cos(view.x) * Math.cos(view.y));
    camera.lookAt(centre);
    renderer.render(scene, camera);
  }

  try {
    const ktx2 = new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer);
    const exr = new EXRLoader().setDataType(HalfFloatType);
    const [buffer, ...bakes] = await Promise.all([
      fetch('/models/lightmap-study.glb', { signal }).then(r => {
        if (!r.ok) throw new Error('Lightmap study unavailable');
        return r.arrayBuffer();
      }),
      ...Object.values(BAKES).map(url => exr.loadAsync(url)),
    ]);
    let model: Group;
    try {
      ({ scene: model } = await new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(buffer, '/models/'));
    } finally { ktx2.dispose(); }
    if (signal.aborted) { dispose(); throw new DOMException('Closed', 'AbortError'); }

    const names = Object.keys(BAKES);
    bakes.forEach(map => {
      // Same unwrap as the colour maps. glTF counts V from the top, the
      // decoded EXR from the bottom.
      map.channel = 0;
      map.repeat.set(1, -1);
      map.offset.set(0, 1);
      map.minFilter = map.magFilter = LinearFilter;
      map.generateMipmaps = false;
      textures.add(map);
    });
    model.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const surface = object.material as MeshStandardMaterial;
      const bake = bakes[names.findIndex(name => object.name === name || object.parent?.name === name)];
      for (const value of Object.values(surface)) if (value && (value as Texture).isTexture) textures.add(value as Texture);
      surface.lightMap = bake ?? null;
      // The mask marks the lamps; their glow is already in the bake.
      const emissive = Math.min(surface.emissiveIntensity, 3);
      const light = new MeshBasicMaterial({ color: new Color(1, 1, 1), lightMap: bake ?? null, side: surface.side });
      lit.push({ mesh: object, surface, light, emissive });
    });
    pivot.add(model);
    const box = new Box3().setFromObject(model);
    const extent = box.getSize(new Vector3());
    box.getCenter(centre);
    // Fill the height of the frame: the piece is taller than it is deep.
    distance = .4 * extent.y / Math.tan(camera.fov * Math.PI / 360);
    apply();
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('webglcontextlost', lost);
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    frame = requestAnimationFrame(draw);
  } catch (error) {
    dispose();
    throw error;
  }
  return { setMode(next) { mode = next; apply(); }, dispose };
}
