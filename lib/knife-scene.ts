import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { studioLight } from './studio-light';
import { composeMatrix } from 'vgpu/scene';
import { knifePose, anchoredPosition, LOGO_SCALE, LOGO_Y, CUT_TRIANGLE } from './motion';
import { renderSize } from './gpu-budget';
export interface KnifeController { setWireframe(value: boolean): void; replay(): void; dispose(): Promise<void>; }

// Survives Fast Refresh. A replacement cannot allocate a device before teardown finishes.
const host = globalThis as typeof globalThis & { __ennGpuQueue?: { tail: Promise<void>; failed?: boolean } };
const gpuQueue = host.__ennGpuQueue ??= { tail: Promise.resolve() };

export async function createKnifeScene(canvas: HTMLCanvasElement, signal: AbortSignal, onFailure: () => void): Promise<KnifeController> {
  let release!: () => void;
  const previous = gpuQueue.tail;
  gpuQueue.tail = new Promise<void>(resolve => { release = resolve; });
  await previous;
  if (signal.aborted || gpuQueue.failed) { release(); throw new DOMException('GPU preview disabled; reload the tab to retry.', 'AbortError'); }

  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x090909, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  camera.position.set(0, 0, 8.4);
  const pivot = new THREE.Group(); pivot.matrixAutoUpdate = false; scene.add(pivot);
  const materialSet = new Set<THREE.Material>();
  const textureSet = new Set<THREE.Texture>();
  const geometries = new Set<THREE.BufferGeometry>();
  const matrix = new Float32Array(16);
  const tip = new THREE.Vector3();
  const rotatedTip = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  let logo: THREE.Group | undefined, chip: THREE.Mesh | undefined;
  let logoMaterial: THREE.MeshBasicMaterial | undefined, chipMaterial: THREE.MeshBasicMaterial | undefined;
  let observer: ResizeObserver | undefined, visibilityObserver: IntersectionObserver | undefined;
  let disposed = false, failed = false, booting = true, visible = true;
  let cleanup: Promise<void> | undefined;
  let animation = 0, started = 0, lastFrame = 0;
  let targetX = 0, targetY = 0, pointerX = 0, pointerY = 0;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = media.matches;
  function assertAlive() { if (signal.aborted || failed || disposed) throw new DOMException('Scene cancelled', 'AbortError'); }
  function fail() {
    if (disposed || failed) return;
    failed = true; gpuQueue.failed = true; onFailure();
    if (!booting) void dispose();
  }
  renderer.onDeviceLost = fail;
  renderer.onError = error => { if (disposed || failed) return; console.warn('ENN GPU preview stopped:', error); fail(); };
  function schedule() { if (!booting && !disposed && !failed && !animation && visible && !document.hidden) animation = requestAnimationFrame(render); }
  function applyPose(now: number) {
    const delta = Math.min((now-(lastFrame||now))/1000, .05); lastFrame = now;
    const damping = 1-Math.exp(-delta*7);
    pointerX += (targetX-pointerX)*damping; pointerY += (targetY-pointerY)*damping;
    const pose = knifePose((now-started)/1000, pointerX, pointerY, reduced);
    composeMatrix({ quaternion: pose.quaternion, scale: pose.scale }, matrix);
    rotationMatrix.fromArray(matrix);
    rotatedTip.copy(tip).applyMatrix4(rotationMatrix);
    const position = anchoredPosition(rotatedTip.toArray(), pose);
    composeMatrix({ quaternion: pose.quaternion, scale: pose.scale, position }, matrix);
    pivot.matrix.fromArray(matrix); pivot.matrixWorldNeedsUpdate = true;
    if (logo && logoMaterial && chip && chipMaterial) {
      logo.visible = !reduced && (pose.logoOpacity > 0 || pose.chipOpacity > 0);
      logoMaterial.opacity = pose.logoOpacity;
      chipMaterial.opacity = pose.chipOpacity;
      chip.position.set(113.333333 + 45*pose.chipDrop, 106.333333 + 140*pose.chipDrop, .001);
      chip.rotation.z = 1.4*pose.chipDrop;
      logo.position.x = -251*LOGO_SCALE + .035*pose.impact;
      logo.position.y = 100*LOGO_SCALE + LOGO_Y - .02*pose.impact;
    }
    return pose;
  }
  function render(now: number) {
    animation = 0;
    if (disposed || failed || !visible || document.hidden) return;
    const pose = applyPose(now);
    try { renderer.render(scene,camera); } catch { fail(); return; }
    if (pose.progress < 1 || Math.abs(targetX-pointerX)+Math.abs(targetY-pointerY)>.0001) schedule();
  }
  const pointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || reduced) return;
    const r=canvas.getBoundingClientRect();
    targetX=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));
    targetY=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1)); schedule();
  };
  const leave=()=>{targetX=targetY=0;schedule();};
  const preference=()=>{reduced=media.matches;if(reduced) targetX=targetY=pointerX=pointerY=0;schedule();};
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(animation);animation=0;}else schedule();};
  const abort=()=>{void dispose();};
  function dispose(): Promise<void> {
    if (cleanup) return cleanup;
    disposed=true;cancelAnimationFrame(animation);
    observer?.disconnect();visibilityObserver?.disconnect();
    canvas.removeEventListener('pointermove',pointer);canvas.removeEventListener('pointerleave',leave);
    document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',preference);
    signal.removeEventListener('abort',abort);
    cleanup=(async()=>{
      try {
        geometries.forEach(g=>g.dispose());materialSet.forEach(m=>m.dispose());
        textureSet.forEach(t=>{ const image=t.source?.data; t.dispose(); if(typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close(); });
        // Also release a partially initialized device if startup failed.
        const device = (renderer.backend as unknown as { device?: { destroy(): void } }).device;
        try { await renderer.dispose(); } finally { device?.destroy(); }
      } finally { release(); }
    })();
    return cleanup;
  }
  try {
    // WebGPURenderer falls back to its WebGL2 backend when WebGPU is unavailable;
    // the scene only uses TSL node materials, so both backends render it.
    await renderer.init(); assertAlive();
    const [response, svgResponse] = await Promise.all([
      fetch('/models/knife-low.glb',{signal}),fetch('/brand/enn-cut.svg',{signal}),
    ]);
    if(!response.ok||!svgResponse.ok) throw new Error('Could not load knife or logo');
    const [buffer,svg]=await Promise.all([response.arrayBuffer(),svgResponse.text()]);assertAlive();
    // The knife's maps are KTX2 UASTC: they stay compressed in GPU memory.
    // The transcoder picks the format after the renderer knows its backend.
    const ktx2 = new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer);
    let model: THREE.Group;
    try {
      ({scene:model}=await new GLTFLoader().setKTX2Loader(ktx2).parseAsync(buffer,'/models/'));
    } finally { ktx2.dispose(); }
    assertAlive();
    const convertedMaterials = new Map<THREE.Material, THREE.MeshStandardNodeMaterial>();
    const analyticEnvironment = studioLight();
    model.traverse(o=>{if(o instanceof THREE.Mesh){
      geometries.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]) {
        materialSet.add(m);
        for(const v of Object.values(m)) if(v instanceof THREE.Texture) {v.anisotropy=1;textureSet.add(v);}
      }
      const convert = (original: THREE.Material) => {
        let material = convertedMaterials.get(original);
        if (!material) {
          material = new THREE.MeshStandardNodeMaterial();
          THREE.MeshStandardMaterial.prototype.copy.call(material, original);
          material.envMap = null;
          material.envNode = analyticEnvironment;
          material.envMapIntensity = 1;
          convertedMaterials.set(original, material);
          materialSet.add(material);
        }
        return material;
      };
      o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
    }});assertAlive();
    const box=new THREE.Box3().setFromObject(model), center=box.getCenter(new THREE.Vector3());
    const dimensions=box.getSize(new THREE.Vector3());
    const scale=4.7/Math.max(dimensions.x,dimensions.y,dimensions.z);
    // Locate the blade's actual leftmost vertex in the original glTF world space.
    let minX=Infinity;const vertex=new THREE.Vector3();
    model.traverse(o=>{if(o instanceof THREE.Mesh && o.name.trim()==='SM_Blade'){
      const positions=o.geometry.getAttribute('position');
      for(let i=0;i<positions.count;i++){
        vertex.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld);
        if(vertex.x<minX){minX=vertex.x;tip.copy(vertex);}
      }
    }});
    if(!Number.isFinite(minX))throw new Error('Knife tip could not be located');
    tip.sub(center).multiplyScalar(scale);
    model.position.sub(center);
    const scaled=new THREE.Group();scaled.add(model);scaled.scale.setScalar(scale);pivot.add(scaled);

    logo=new THREE.Group();logo.scale.set(LOGO_SCALE,-LOGO_SCALE,1);
    logo.position.set(-251*LOGO_SCALE,100*LOGO_SCALE+LOGO_Y,0);scene.add(logo);
    logoMaterial=new THREE.MeshBasicMaterial({color:0xf2f2ee,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    materialSet.add(logoMaterial);
    for(const path of new SVGLoader().parse(svg).paths) for(const shape of path.toShapes()){
      const geometry=new THREE.ShapeGeometry(shape);geometries.add(geometry);logo.add(new THREE.Mesh(geometry,logoMaterial));
    }
    const chipShape=new THREE.Shape();
    CUT_TRIANGLE.forEach(([x,y],i)=>i===0?chipShape.moveTo(x,y):chipShape.lineTo(x,y));chipShape.closePath();
    const chipGeometry=new THREE.ShapeGeometry(chipShape);chipGeometry.translate(-113.333333,-106.333333,0);geometries.add(chipGeometry);
    chipMaterial=logoMaterial.clone();materialSet.add(chipMaterial);
    chip=new THREE.Mesh(chipGeometry,chipMaterial);logo.add(chip);

    const key=new THREE.DirectionalLight(0xf4f3ed,4.5);key.position.set(-3,5,5);scene.add(key);
    const rim=new THREE.DirectionalLight(0xbac8df,2.5);rim.position.set(3,-2,3);scene.add(rim);
    const fill=new THREE.DirectionalLight(0xffffff,1);fill.position.set(1,0,-3);scene.add(fill);
    const resize=()=>{
      const bounds=canvas.getBoundingClientRect();const w=Math.max(1,bounds.width),h=Math.max(1,bounds.height);
      const size=renderSize(w,h,devicePixelRatio);
      if(canvas.width!==size.width||canvas.height!==size.height)renderer.setSize(size.width,size.height,false);
      camera.aspect=w/h;// Keep the horizontal framing of a 1.15 aspect stage when the stage is narrower.
      camera.position.z=Math.max(8.4,9.66/camera.aspect);camera.updateProjectionMatrix();schedule();
    };
    resize();started=performance.now();applyPose(started);
    // Compile both objects before beginning; do not create new GPU resources on replay.
    logo.visible=true;
    await renderer.compileAsync(scene,camera);assertAlive();
    booting=false;started=performance.now();
    observer=new ResizeObserver(resize);observer.observe(canvas);
    visibilityObserver=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(!visible){cancelAnimationFrame(animation);animation=0;}else schedule();});visibilityObserver.observe(canvas);
    canvas.addEventListener('pointermove',pointer);canvas.addEventListener('pointerleave',leave);
    document.addEventListener('visibilitychange',visibility);media.addEventListener('change',preference);
    signal.addEventListener('abort',abort,{once:true});schedule();
    return {dispose,replay(){started=performance.now();targetX=targetY=pointerX=pointerY=0;schedule();},setWireframe(value){
      model.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.wireframe=value;});schedule();
    }};
  } catch(error) {await dispose();throw error;}
}
