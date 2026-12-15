'use client';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardController } from '@/lib/keyboard-scene';
import layout from '@/lib/keyboard-layout.json';
import styles from '@/app/lab/keyboard/preview.module.css';
export default function KeyboardStudy(){
 const canvas=useRef<HTMLCanvasElement>(null),controller=useRef<KeyboardController|null>(null);
 const [status,setStatus]=useState('loading'),[macro,setMacro]=useState(true),[text,setText]=useState(''),[last,setLast]=useState('');
 const [error,setError]=useState(''),[backend,setBackend]=useState('');
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
 useEffect(()=>{
  let gone=false;const abort=new AbortController();
  const fail=(reason?:unknown)=>{if(!gone){setStatus('fallback');setError(reason instanceof Error?reason.message:'El renderizador 3D no pudo iniciarse o perdió la conexión con la GPU.');}};
  const timeout=setTimeout(()=>{abort.abort();fail(new Error('La escena no terminó de cargar. Probá el modo compatible.'));},25000);
  const compatible=new URL(window.location.href).searchParams.get('renderer')==='webgl';
  void import('@/lib/keyboard-scene').then(async({createKeyboardScene})=>{
   if(gone||!canvas.current)return;
   const instance=await createKeyboardScene(canvas.current,abort.signal,fail,code=>{
    if(gone)return;setLast(code);
    const key=layout.find(k=>k.code===code);
    setText(previous=>code==='Backspace'?previous.slice(0,-1):code==='Space'?(previous+' ').slice(-40):key&&key.label.length===1?(previous+key.label).slice(-40):previous);
   },compatible);
   clearTimeout(timeout);
   if(gone||abort.signal.aborted){void instance.dispose();return;}controller.current=instance;setBackend(instance.backend);setStatus('ready');
  }).catch(reason=>{clearTimeout(timeout);console.warn('Keyboard 3D unavailable:',reason);fail(reason);});
  return()=>{gone=true;clearTimeout(timeout);abort.abort();timers.current.forEach(clearTimeout);void controller.current?.dispose();controller.current=null;};
 },[]);
 function view(value:boolean){setMacro(value);controller.current?.view(value);}
 function demo(){timers.current.forEach(clearTimeout);setText('');timers.current=['KeyE','KeyN','KeyN'].map((code,index)=>setTimeout(()=>controller.current?.press(code),index*420));}
 return <>
  <section className={styles.stage} aria-label="Teclado QWERTY interactivo">
   {/* The still remains available only until the interactive renderer is ready. */}
   {status!=='ready'&&<img src="/studies/keyboard-cinematic.png" alt="Referencia estática de materiales del teclado" width={1400} height={1000} className={styles.image}/>}
   <canvas ref={canvas} tabIndex={status==='ready'?0:-1} className={`${styles.canvas} ${status==='ready'?styles.ready:''}`} aria-label="Teclado 3D. Clic para enfocar; escribí con el teclado físico o tocá las teclas. Tab para salir." />
   <span className={styles.status}>{status==='ready'?`3D interactivo · ${backend}`:status==='loading'?'Cargando 3D…':'3D detenido · Se está mostrando una imagen'}</span>
  </section>
  {status==='fallback'&&<div className={styles.failure} role="alert"><strong>La escena 3D no está funcionando: esto es una imagen de respaldo.</strong><p>{error}</p><a href="/lab/keyboard?renderer=webgl">Iniciar 3D en modo compatible (WebGL2) <ArrowRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a></div>}
  <div className={styles.controls}>
   <div className={styles.buttons}>
    <button disabled={status!=='ready'} aria-pressed={macro} onClick={()=>view(true)}>Macro E</button>
    <button disabled={status!=='ready'} aria-pressed={!macro} onClick={()=>view(false)}>Teclado completo</button>
    <button disabled={status!=='ready'} onClick={demo}>Escribir ENN</button>
    <a className={styles.compatible} href="/lab/keyboard?renderer=webgl">Modo compatible</a>
   </div>
   <output aria-label="Texto de prueba">{text||'Probá las teclas…'}<span aria-hidden="true"> ▏</span></output>
  </div>
  <p className={styles.hint}>QWERTY ANSI 60% · 61 teclas · Mové el mouse, tocá una tecla o hacé clic en la escena y escribí. {last&&`Última: ${last}`}</p>
 </>;
}
