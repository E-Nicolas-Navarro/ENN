'use client';
import {useEffect,useRef,useState} from 'react';
import type {ClothPreview} from '@/lib/cloth-preview-scene';
import styles from '@/app/lab/sentinel/study.module.css';
export default function ClothPrototype(){
 const canvas=useRef<HTMLCanvasElement>(null),controller=useRef<ClothPreview|null>(null);
 const [status,setStatus]=useState('loading'),[paused,setPaused]=useState(false),[wind,setWind]=useState(1.5),[stats,setStats]=useState({steps:0,strain:0});
 useEffect(()=>{
  let closed=false;const abort=new AbortController();const media=matchMedia('(prefers-reduced-motion: reduce)');setPaused(media.matches);
  const preference=()=>{if(media.matches){setPaused(true);controller.current?.paused(true);}};media.addEventListener('change',preference);
  void import('@/lib/cloth-preview-scene').then(async({createClothPreview})=>{
   if(closed||!canvas.current)return;
   const c=await createClothPreview(canvas.current,abort.signal,(steps,strain)=>{if(!closed)setStats({steps,strain});},()=>{if(!closed)setStatus('failed');});
   if(closed){c.dispose();return;}controller.current=c;setStatus('ready');
  }).catch(()=>{if(!closed)setStatus('failed');});
  return()=>{closed=true;media.removeEventListener('change',preference);abort.abort();controller.current?.dispose();controller.current=null;};
 },[]);
 return <section className={styles.physics}>
  <h2>02 / Prueba de tela — física real, malla simplificada</h2>
  <p>Los puntos verdes están anclados. La malla responde a gravedad y viento; el volumen interior representa la colisión con la cabeza.</p>
  <div className={styles.viewport}><canvas ref={canvas} aria-label="Jaula de capucha simulada; arrastrá para orbitar"/>{status!=='ready'&&<span>{status==='failed'?'No se pudo iniciar WebGL. No hay simulación activa.':'Iniciando prueba…'}</span>}</div>
  <div className={styles.controls}>
   <button disabled={status!=='ready'} onClick={()=>{controller.current?.paused(!paused);setPaused(!paused);}}>{paused?'Reanudar':'Pausar'}</button>
   <button disabled={status!=='ready'} onClick={()=>controller.current?.reset()}>Reiniciar tela</button>
   <label>Viento <input aria-label="Fuerza del viento" type="range" min="-3" max="3" step=".1" value={wind} onChange={e=>{const value=Number(e.target.value);setWind(value);controller.current?.wind(value);}}/></label>
  </div>
  <output>Pasos: {stats.steps} · Deformación máxima de arista: {(stats.strain*100).toFixed(1)}%</output>
  <p className={styles.warning}>Prototipo CPU: sin autocolisión ni fricción. El busto completo, las costuras y los ribetes todavía no están vinculados a esta simulación. No es el acabado final ni una prueba de rendimiento WebGPU.</p>
 </section>;
}
