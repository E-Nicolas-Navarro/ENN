import { init, surface, geometry, draw, frame, type Gpu } from 'vgpu';
import { composeMatrix } from 'vgpu/scene';
import { mat4 } from 'wgpu-matrix';
import { ennShader } from './enn-shader';
import { prepareShader } from '@vgpu/wgsl/prepare';
const preparedShader = prepareShader(ennShader);
import { renderSize } from './gpu-budget';
export interface ENNController { finish(graphite: boolean): void; dispose(): void; }
const host=globalThis as typeof globalThis & {__ennGpuQueue?:{tail:Promise<void>;failed?:boolean}};
const queue=host.__ennGpuQueue??={tail:Promise.resolve()};
export async function createENNScene(canvas:HTMLCanvasElement,signal:AbortSignal,onFailure:()=>void):Promise<ENNController>{
  let release!:()=>void;const previous=queue.tail;queue.tail=new Promise<void>(r=>{release=r;});await previous;
  if(signal.aborted||queue.failed){release();throw new Error('GPU session unavailable');}
  let gpu:Gpu|undefined,disposed=false,raf=0,ready=false,visible=true;
  let resizeObserver:ResizeObserver|undefined;
  let x=0,y=0,tx=0,ty=0,graphite=0,targetFinish=0,last=0,start=0;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let reduced=media.matches;
  const pointer=(event:PointerEvent)=>{if(reduced||event.pointerType==='touch')return;const b=canvas.getBoundingClientRect();tx=Math.max(-1,Math.min(1,2*(event.clientX-b.left)/b.width-1));ty=Math.max(-1,Math.min(1,2*(event.clientY-b.top)/b.height-1));schedule();};
  const leave=()=>{tx=ty=0;schedule();};
  const preference=()=>{reduced=media.matches;if(reduced)x=y=tx=ty=0;schedule();};
  const visibility=()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else schedule();};
  const dispose=()=>{if(disposed)return;disposed=true;cancelAnimationFrame(raf);resizeObserver?.disconnect();canvas.removeEventListener('pointermove',pointer);canvas.removeEventListener('pointerleave',leave);media.removeEventListener('change',preference);document.removeEventListener('visibilitychange',visibility);signal.removeEventListener('abort',dispose);try{gpu?.dispose();}finally{release();}};
  const fail=()=>{if(disposed)return;queue.failed=true;onFailure();dispose();};
  let render:(now:number)=>void=()=>{};
  function schedule(){if(ready&&!disposed&&!raf&&visible)raf=requestAnimationFrame(render);}
  try{
    const response=await fetch('/brand/enn-mesh.bin',{signal});if(!response.ok)throw new Error('Logo mesh unavailable');
    const vertices=new Float32Array(await response.arrayBuffer());if(signal.aborted)throw new DOMException('Aborted','AbortError');
    gpu=await init({label:'ENN / single mesh',powerPreference:'low-power'});
    if(signal.aborted){dispose();throw new DOMException('Aborted','AbortError');}
    const context=gpu;
    context.onError(error=>{console.warn('ENN vgpu stopped:',error);fail();});
    void context.lost.then(info=>{if(info.reason!=='destroyed')fail();});
    const canvasSurface=surface(context,canvas,{depth:'depth24plus',msaa:false,autoResize:false,dpr:1,size:[1,1],clearColor:[0,0,0,0],alphaMode:'premultiplied'});
    const mesh=geometry(context,{buffers:[{data:vertices,attributes:{position:'float32x3',normal:'float32x3'},stride:24}],vertexCount:vertices.length/6,label:'ENN joined logo'});
    const identity=new Float32Array(mat4.identity());
    const logo=draw(context,{shader:preparedShader,geometry:mesh,cull:'back',set:{params:{mvp:identity,model:identity,eye:[0,0,7,1],light:[-2,3,4,1],finish:[0,0,0,0]}}});
    let aspect=1;
    const resize=()=>{const b=canvas.getBoundingClientRect();const size=renderSize(b.width,b.height,devicePixelRatio);aspect=Math.max(1,b.width)/Math.max(1,b.height);if(canvasSurface.size[0]!==size.width||canvasSurface.size[1]!==size.height)canvasSurface.resize([size.width,size.height]);schedule();};
    resize();await logo.compile(canvasSurface);
    if(signal.aborted||disposed){dispose();throw new DOMException('Aborted','AbortError');}
    const model=new Float32Array(16);
    render=now=>{
      raf=0;if(disposed||!visible)return;
      const dt=Math.min((now-(last||now))/1000,.05);last=now;const ease=1-Math.exp(-dt*8);
      x+=(tx-x)*ease;y+=(ty-y)*ease;graphite+=(targetFinish-graphite)*(reduced?1:ease);
      const p=reduced?1:Math.min(1,(now-start)/1600);const intro=1-(1-p)**3;
      composeMatrix({rotation:[-.1+y*.15,.12+x*.2,-.06],position:[0,0,0]},model);
      const distance=Math.max(7.2,10.8/aspect);
      const projection=mat4.perspective(.56,aspect,.1,30);
      const view=mat4.lookAt([0,0,distance],[0,0,0],[0,1,0]);
      const mvp=mat4.multiply(projection,mat4.multiply(view,model));
      logo.set({params:{mvp,model,eye:[0,0,distance,1],light:[-2.6+x*4+(1-intro)*6,2.4-y*2,4,.35+intro*.65],finish:[graphite,0,0,0]}});
      try{frame(context,f=>f.pass(canvasSurface,logo));}catch(error){console.warn('ENN draw failed:',error);fail();return;}
      if(p<1||Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(targetFinish-graphite)>.001)schedule();
    };
    resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);
    canvas.addEventListener('pointermove',pointer);canvas.addEventListener('pointerleave',leave);media.addEventListener('change',preference);document.addEventListener('visibilitychange',visibility);signal.addEventListener('abort',dispose,{once:true});
    ready=true;start=performance.now();schedule();
    return{dispose,finish(value){targetFinish=value?1:0;schedule();}};
  }catch(error){dispose();throw error;}
}
