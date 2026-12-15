import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createClothPrototype,type ClothCage} from './cloth-prototype';
export interface ClothPreview { wind(value:number):void; paused(value:boolean):void; reset():void; dispose():void; }
export async function createClothPreview(canvas:HTMLCanvasElement,signal:AbortSignal,onStats:(steps:number,strain:number)=>void,onFailure:()=>void):Promise<ClothPreview>{
 const response=await fetch('/studies/sentinel/hood-cage.json',{signal});if(!response.ok)throw new Error('Cloth cage unavailable');
 const cage=await response.json() as ClothCage;if(signal.aborted)throw new DOMException('Aborted','AbortError');
 let sim=createClothPrototype(cage),steps=0,wind=1.5,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'});renderer.setClearColor(0x10171c);renderer.setPixelRatio(1);
 const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(38,1,.01,10);camera.up.set(0,0,1);camera.position.set(.9,-1.5,1.65);
 const controls=new OrbitControls(camera,canvas);controls.target.set(0,0,1.4);controls.minDistance=.6;controls.maxDistance=3;controls.enablePan=false;controls.update();
 const geometry=new THREE.BufferGeometry();const positions=new Float32Array(sim.positions);geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 const [w,h]=cage.grid;const indices:number[]=[];
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){const a=y*w+x;indices.push(a,a+1,a+w+1,a,a+w+1,a+w);}
 geometry.setIndex(indices);geometry.computeVertexNormals();
 const material=new THREE.MeshBasicMaterial({color:0x80b9ca,wireframe:true,side:THREE.DoubleSide});scene.add(new THREE.Mesh(geometry,material));
 const sphere=new THREE.SphereGeometry(1,24,16);const colliderMaterial=new THREE.MeshBasicMaterial({color:0x4a6573,transparent:true,opacity:.2,wireframe:true});
 for(const c of cage.colliders){const o=new THREE.Mesh(sphere,colliderMaterial);o.position.fromArray(c.center);o.scale.fromArray(c.radii);scene.add(o);}
 const pinGeometry=new THREE.BufferGeometry();pinGeometry.setAttribute('position',new THREE.Float32BufferAttribute(cage.pinned.flatMap(i=>cage.positions[i]),3));
 const pinMaterial=new THREE.PointsMaterial({color:0xc0f34c,size:.009,sizeAttenuation:true});scene.add(new THREE.Points(pinGeometry,pinMaterial));
 let disposed=false,raf=0,last=0,accumulator=0,statsAt=0,visible=true;
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 function schedule(){if(!disposed&&!raf&&visible&&!document.hidden)raf=requestAnimationFrame(render);}
 function render(now:number){
  raf=0;if(disposed||!visible||document.hidden)return;
  accumulator+=paused?0:Math.min((now-(last||now))/1000,1/30);last=now;
  while(accumulator>=1/120){sim.step(1/120,wind);steps++;accumulator-=1/120;}
  positions.set(sim.positions);geometry.attributes.position.needsUpdate=true;
  try{renderer.render(scene,camera);}catch{onFailure();dispose();return;}
  if(now-statsAt>700){onStats(steps,sim.metrics().maxStructuralStrain);statsAt=now;}
  if(!paused)schedule();
 }
 const resize=()=>{const r=canvas.getBoundingClientRect();const scale=Math.min(1,Math.sqrt(600_000/Math.max(1,r.width*r.height)));renderer.setSize(Math.max(1,Math.floor(r.width*scale)),Math.max(1,Math.floor(r.height*scale)),false);camera.aspect=Math.max(1,r.width)/Math.max(1,r.height);camera.updateProjectionMatrix();schedule();};
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;last=0;if(!visible){cancelAnimationFrame(raf);raf=0;}else schedule();});intersection.observe(canvas);
 const visibility=()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0;}else schedule();};
 const contextlost=(event:Event)=>{event.preventDefault();onFailure();dispose();};
 const preference=()=>{if(media.matches)paused=true;last=0;schedule();};
 const abort=()=>dispose();
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();intersection.disconnect();controls.dispose();geometry.dispose();material.dispose();sphere.dispose();colliderMaterial.dispose();pinGeometry.dispose();pinMaterial.dispose();renderer.dispose();renderer.forceContextLoss();document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('webglcontextlost',contextlost);signal.removeEventListener('abort',abort);media.removeEventListener('change',preference);}
 controls.addEventListener('change',schedule);document.addEventListener('visibilitychange',visibility);canvas.addEventListener('webglcontextlost',contextlost);signal.addEventListener('abort',abort,{once:true});media.addEventListener('change',preference);resize();schedule();
 return{dispose,wind(value){wind=Math.max(-3,Math.min(3,value));schedule();},paused(value){paused=value;last=0;accumulator=0;schedule();},reset(){sim=createClothPrototype(cage);steps=0;last=0;accumulator=0;onStats(0,0);schedule();}};
}
