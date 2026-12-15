import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { composeMatrix } from 'vgpu/scene';
import { vec3, reflectVector } from 'three/tsl';
import layout from './keyboard-layout.json';

export interface KeyboardController { backend:'WebGPU'|'WebGL2'; view(macro:boolean):void; press(code:string):void; dispose():Promise<void>; }
const host=globalThis as typeof globalThis & {__ennGpuQueue?:{tail:Promise<void>;failed?:boolean}};
const queue=host.__ennGpuQueue??={tail:Promise.resolve()};
export async function createKeyboardScene(canvas:HTMLCanvasElement,signal:AbortSignal,onFailure:()=>void,onKey:(code:string)=>void,forceWebGL=false):Promise<KeyboardController>{
  let release!:()=>void;const previous=queue.tail;queue.tail=new Promise<void>(r=>{release=r;});await previous;
  if(signal.aborted||(queue.failed&&!forceWebGL)){release();throw new DOMException('GPU unavailable','AbortError');}
  const renderer=new THREE.WebGPURenderer({canvas,antialias:false,alpha:false,forceWebGL});
  renderer.setPixelRatio(1);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;renderer.setClearColor(0x080c10);
  const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(28,1,.1,150);
  const keys=new Map<string,{group:THREE.Object3D;base:THREE.Vector3;amount:number;until:number}>();
  const raycaster=new THREE.Raycaster();const pointer=new THREE.Vector2();
  const materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>(),textures=new Set<THREE.Texture>();
  let model:THREE.Group|undefined,observer:ResizeObserver|undefined,inview:IntersectionObserver|undefined;
  let disposed=false,booting=true,failed=false,visible=true,raf=0,last=0,macro=1,targetMacro=1,x=0,y=0,tx=0,ty=0;
  let cleanup:Promise<void>|undefined;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const matrix=new Float32Array(16);const held=new Set<string>();
  const center=new THREE.Vector3(-6.65,1.1,-1.9),look=new THREE.Vector3(),eye=new THREE.Vector3();
  function schedule(){if(!booting&&!disposed&&!failed&&!raf&&visible&&!document.hidden)raf=requestAnimationFrame(render);}
  function fail(){if(disposed||failed)return;failed=true;queue.failed=true;onFailure();if(!booting)void dispose();}
  renderer.onDeviceLost=fail;renderer.onError=()=>fail();
  function fire(code:string,pulse=true){const key=keys.get(code);if(!key)return;key.until=performance.now()+(pulse?180:60);onKey(code);schedule();}
  const press=(code:string)=>fire(code);
  const move=(event:PointerEvent)=>{if(event.pointerType!=='mouse'||reduced.matches)return;const r=canvas.getBoundingClientRect();tx=(event.clientX-r.left)/r.width*2-1;ty=(event.clientY-r.top)/r.height*2-1;schedule();};
  const leave=()=>{tx=ty=0;schedule();};
  const down=(event:PointerEvent)=>{
    canvas.focus({preventScroll:true});const r=canvas.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);
    raycaster.setFromCamera(pointer,camera);
    for(const hit of raycaster.intersectObjects(model?[model]:[],true)){
      let o:THREE.Object3D|null=hit.object;
      while(o&&!o.name.startsWith('key_'))o=o.parent;
      if(o){fire(o.name.slice(4));break;}
    }
  };
  const keydown=(event:KeyboardEvent)=>{if(event.ctrlKey||event.metaKey||event.altKey||event.code==='Tab')return;if(keys.has(event.code)){event.preventDefault();if(!event.repeat){held.add(event.code);fire(event.code,false);}}};
  const keyup=(event:KeyboardEvent)=>{held.delete(event.code);schedule();};
  const blur=()=>{held.clear();leave();};
  const visibility=()=>{if(document.hidden){held.clear();cancelAnimationFrame(raf);raf=0;}else schedule();};
  const preference=()=>{tx=ty=0;schedule();};
  const abort=()=>{if(!booting)void dispose();};
  async function dispose(){
    if(cleanup)return cleanup;disposed=true;cancelAnimationFrame(raf);observer?.disconnect();inview?.disconnect();
    canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerleave',leave);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('keydown',keydown);canvas.removeEventListener('blur',blur);
    window.removeEventListener('keyup',keyup);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',preference);signal.removeEventListener('abort',abort);
    cleanup=(async()=>{try{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());const device=(renderer.backend as unknown as {device?:{destroy():void}}).device;try{await renderer.dispose();}finally{device?.destroy();}}finally{release();}})();return cleanup;
  }
  function render(now:number){
    raf=0;if(disposed||failed||!visible||document.hidden)return;
    const dt=Math.min((now-(last||now))/1000,.04);last=now;const ease=reduced.matches?1:1-Math.exp(-dt*9);
    x+=(tx-x)*ease;y+=(ty-y)*ease;macro+=(targetMacro-macro)*ease;
    let active=Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(targetMacro-macro)>.001;
    for(const [code,k] of keys){
      const target=held.has(code)||now<k.until?1:0;k.amount+=(target-k.amount)*(reduced.matches?1:1-Math.exp(-dt*23));
      composeMatrix({position:[k.base.x,k.base.y-k.amount*.0022,k.base.z]},matrix);k.group.matrix.fromArray(matrix);k.group.matrixWorldNeedsUpdate=true;
      if(Math.abs(target-k.amount)>.001||now<k.until)active=true;
    }
    // Blender Z-up -> glTF Y-up, scaled 100x. Real row/column positions are retained.
    look.set(0,.7,0).lerp(center,macro);
    const fullDistance=Math.max(36,19/(Math.tan(THREE.MathUtils.degToRad(14))*Math.max(.25,camera.aspect)));
    eye.set(6,fullDistance*.72,fullDistance*.74).lerp(new THREE.Vector3(center.x+4.3,7,center.z+6.6),macro);
    if(!reduced.matches){eye.x+=x*.5;eye.y-=y*.28;}
    camera.position.copy(eye);camera.lookAt(look);
    try{renderer.render(scene,camera);}catch{fail();return;}
    if(active)schedule();
  }
  try{
    await renderer.init();if(signal.aborted)throw new DOMException('Aborted','AbortError');
    const response=await fetch('/models/keyboard-qwerty.glb',{signal});if(!response.ok)throw new Error('Keyboard asset unavailable');
    const parsed=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'/models/');model=parsed.scene;
    const reflection=reflectVector.dot(vec3(-.7,1,-.3).normalize()).max(0).pow(24);
    const edge=reflectVector.dot(vec3(.7,.6,-.5).normalize()).max(0).pow(40);
    const environment=vec3(.035,.045,.06).add(vec3(.95,1.15,1.4).mul(reflection)).add(vec3(.45,.55,.7).mul(edge));
    // A tiny deterministic normal tile instead of baking large per-key textures.
    const pixels=new Uint8Array(128*128*4);let seed=22;
    for(let i=0;i<pixels.length;i+=4){seed=(1664525*seed+1013904223)>>>0;pixels[i]=110+(seed%36);pixels[i+1]=110+((seed>>>8)%36);pixels[i+2]=250;pixels[i+3]=255;}
    const normal=new THREE.DataTexture(pixels,128,128);normal.wrapS=normal.wrapT=THREE.RepeatWrapping;normal.repeat.set(5,5);normal.needsUpdate=true;textures.add(normal);
    const converted=new Map<string,THREE.MeshStandardNodeMaterial>();
    model.traverse(o=>{
      if(o.name.startsWith('key_')){keys.set(o.name.slice(4),{group:o,base:o.position.clone(),amount:0,until:0});o.matrixAutoUpdate=false;o.updateMatrix();}
      if(!(o instanceof THREE.Mesh))return;geometries.add(o.geometry);
      const originals=Array.isArray(o.material)?o.material:[o.material];
      o.material=originals.map(original=>{
        materials.add(original);let m=converted.get(original.name);if(m)return m;
        m=new THREE.MeshStandardNodeMaterial();m.envNode=environment;
        if(original.name.includes('ivory')){m.color.set(0xc7cbca);m.roughness=.6;}
        else if(original.name.includes('Water')){m.color.set(0x95b7cd);m.metalness=.65;m.roughness=.095;}
        else if(original.name.includes('aluminium')){m.color.set(0x192027);m.metalness=.8;m.roughness=.38;}
        else{m.color.set(original.name.includes('PBT')?0x1e252c:0x080b0e);m.roughness=.4;if(o.geometry.hasAttribute('uv')){m.normalMap=normal;m.normalScale.set(.09,.09);}}
        materials.add(m);converted.set(original.name,m);return m;
      });
      if(o.material.length===1)o.material=o.material[0];
    });
    if(keys.size!==layout.length)throw new Error('Keyboard layout/asset mismatch');
    model.scale.setScalar(100);scene.add(model);
    scene.add(new THREE.HemisphereLight(0xb9cddd,0x030508,1.1));
    const keyLight=new THREE.DirectionalLight(0xc7e3ff,2.1);keyLight.position.set(-8,10,-4);scene.add(keyLight);
    const fill=new THREE.DirectionalLight(0xffe0c0,.3);fill.position.set(3,4,8);scene.add(fill);
    const resize=()=>{const r=canvas.getBoundingClientRect();const scale=Math.min(1,Math.sqrt(1_000_000/Math.max(1,r.width*r.height)));renderer.setSize(Math.max(1,Math.floor(r.width*scale)),Math.max(1,Math.floor(r.height*scale)),false);camera.aspect=Math.max(1,r.width)/Math.max(1,r.height);camera.updateProjectionMatrix();schedule();};
    resize();await renderer.compileAsync(scene,camera);if(signal.aborted||failed)throw new DOMException('Aborted','AbortError');
    observer=new ResizeObserver(resize);observer.observe(canvas);inview=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;if(!visible){cancelAnimationFrame(raf);raf=0;}else schedule();});inview.observe(canvas);
    canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerleave',leave);canvas.addEventListener('pointerdown',down);canvas.addEventListener('keydown',keydown);canvas.addEventListener('blur',blur);window.addEventListener('keyup',keyup);document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',preference);signal.addEventListener('abort',abort,{once:true});
    booting=false;schedule();return{backend:renderer.backend.constructor.name.includes('WebGL')?'WebGL2':'WebGPU',dispose,press,view(value){targetMacro=value?1:0;schedule();}};
  }catch(error){await dispose();throw error;}
}
