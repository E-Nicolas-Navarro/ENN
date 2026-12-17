'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { LightmapMode } from '@/lib/lightmap-scene';
const LightmapStage = dynamic(() => import('./LightmapStage'), { ssr: false });

const t = {
  title: 'Baked light',
  description: 'A lighting test with no lights in the scene. Everything you see is two lightmaps baked in Blender and sampled in the browser. Switch the bake off to see what it adds.',
  caption: 'Personal experiment / Lightmaps',
  start: 'Explore in 3D', stop: 'Close 3D',
  loading: 'Loading the model and its lightmaps…', ready: 'Move your pointer to look around', fallback: 'The 3D view could not start on this device.',
  hint: 'The interactive scene loads only when you open it.',
};
const modes: { id: LightmapMode; name: string }[] = [
  { id: 'baked', name: 'Baked' }, { id: 'flat', name: 'No bake' }, { id: 'light', name: 'Lightmap only' },
];

export default function LightmapExperiment() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  const [mode, setMode] = useState<LightmapMode>('baked');
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) setActive(false); });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  function toggle() {
    if (!active) { setStatus('loading'); setMode('baked'); }
    setActive(value => !value);
  }
  return <section ref={section} id="baked-light" className="experiment-section" aria-labelledby="lightmap-title">
    <div className="experiment-heading"><div><span className="experiment-label">Experiments</span><h2 id="lightmap-title">{t.title}</h2></div><p>{t.description}</p></div>
    <div className="experiment-view">
      {active ? <LightmapStage mode={mode} onStatus={setStatus} label={t.title} />
        : <img src="/models/lightmap-poster.jpg" width="1200" height="560" alt="A sculpted figure on a stone base, lit only by its baked lightmaps." loading="lazy" style={{ objectFit: 'cover' }} />}
      <span className="experiment-caption">{t.caption}</span>
    </div>
    <div className="experiment-toolbar"><button className="experiment-toggle" onClick={toggle} aria-expanded={active}>{active ? t.stop : t.start}</button>
      {active && <div className="scene-controls" role="group" aria-label="Lighting">{modes.map(item =>
        <button key={item.id} disabled={status !== 'ready'} aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>{item.name}</button>)}</div>}
      <p role="status">{active ? t[status] : t.hint}</p>
    </div>
  </section>;
}
