'use client';
import {useEffect,useRef,useState} from 'react';
import type {ENNController} from '@/lib/enn-scene';
export default function ENNHero({lang}:{lang:'en'|'es'}){
  const container=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),controller=useRef<ENNController|null>(null);
  const [visible,setVisible]=useState(false),[ready,setReady]=useState(false),[graphite,setGraphite]=useState(false),[unavailable,setUnavailable]=useState(false);
  useEffect(()=>{if(!container.current)return;const io=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));io.observe(container.current);return()=>io.disconnect();},[]);
  useEffect(()=>{
    if(!visible)return;
    const abort=new AbortController();let closed=false;setReady(false);setUnavailable(false);
    const fail=()=>{if(!closed){setReady(false);setUnavailable(true);}};
    async function start(){try{
      if(!('gpu' in navigator)){fail();return;}
      const {createENNScene}=await import('@/lib/enn-scene');if(closed||!canvas.current)return;
      const scene=await createENNScene(canvas.current,abort.signal,fail);
      if(closed){scene.dispose();return;}controller.current=scene;setReady(true);
    }catch(error){if(!closed){console.warn('ENN using still preview:',error);fail();}}}
    void start();return()=>{closed=true;abort.abort();controller.current?.dispose();controller.current=null;setReady(false);};
  },[visible]);
  useEffect(()=>{controller.current?.finish(graphite);},[graphite,ready]);
  const alt=lang==='en'?'ENN in sculpted metal':'ENN en metal esculpido';
  return <div ref={container} className={`enn-live ${ready?'enn-live-ready':''}`}>
    <div className="enn-live-stage"><img src="/brand/enn-hero.webp" srcSet="/brand/enn-hero-800.webp 800w, /brand/enn-hero.webp 1600w" sizes="(max-width: 760px) 100vw, 60vw" width="1600" height="1100" alt={alt} fetchPriority="high"/><canvas ref={canvas} role="img" aria-label={alt}/></div>
    <div className="enn-live-toolbar"><span role="status">{ready?'vgpu / WebGPU':unavailable?(lang==='en'?'WebGPU unavailable · Still preview':'WebGPU no disponible · Vista estática'):(lang==='en'?'Starting vgpu…':'Iniciando vgpu…')}</span><div aria-label={lang==='en'?'Material':'Material'}><button disabled={!ready} aria-pressed={!graphite} onClick={()=>setGraphite(false)}>{lang==='en'?'Chrome':'Cromo'}</button><button disabled={!ready} aria-pressed={graphite} onClick={()=>setGraphite(true)}>{lang==='en'?'Graphite':'Grafito'}</button></div></div>
  </div>;
}
