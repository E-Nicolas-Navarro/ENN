'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
const KnifeStage = dynamic(() => import('./KnifeStage'), { ssr: false });
const copy = {
  en: { title: 'Cut study', description: 'An experiment in motion and materials. A knife traces the diagonal of the E, cuts away a fragment and settles into a material study.', start: 'Explore in 3D', stop: 'Close 3D', replay: 'Replay', wire: 'Wireframe', loading: 'Preparing the experiment…', ready: 'Move your pointer to explore', fallback: '3D unavailable. The still preview remains visible.', caption: 'Personal experiment / Modeling & materials', hint: 'The interactive scene loads only when you open it.' },
  es: { title: 'Estudio de corte', description: 'Un experimento de movimiento y materiales. El cuchillo recorre la diagonal de la E, desprende un fragmento y se acomoda para explorar sus materiales.', start: 'Explorar en 3D', stop: 'Cerrar 3D', replay: 'Repetir', wire: 'Malla', loading: 'Preparando el experimento…', ready: 'Mové el cursor para explorar', fallback: '3D no disponible. Se mantiene la vista estática.', caption: 'Experimento personal / Modelado y materiales', hint: 'La escena interactiva carga solo cuando la abrís.' },
};
export default function KnifeExperiment({ lang }: { lang: 'en' | 'es' }) {
  const t = copy[lang];
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [replay, setReplay] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) setActive(false); });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  function toggle() {
    if (!active) { setStatus('loading'); setWireframe(false); setReplay(0); }
    setActive(value => !value);
  }
  return <section ref={section} id="experiments" className="experiment-section" aria-labelledby="experiment-title">
    <div className="experiment-heading"><div><span className="experiment-label">{lang === 'en' ? 'Experiments' : 'Experimentos'}</span><h2 id="experiment-title">{t.title}</h2></div><p>{t.description}</p></div>
    <div className="experiment-view">
      {active ? <KnifeStage wireframe={wireframe} replay={replay} onStatus={setStatus} label={t.title} /> : <img src="/models/knife-poster.png" width="1200" height="900" alt={t.title} loading="lazy" />}
      <span className="experiment-caption">{t.caption}</span>
    </div>
    <div className="experiment-toolbar"><button className="experiment-toggle" onClick={toggle} aria-expanded={active}>{active ? t.stop : t.start}</button>
      {active && <div className="scene-controls"><button disabled={status !== 'ready'} aria-pressed={wireframe} onClick={() => setWireframe(value => !value)}>{t.wire}</button><button disabled={status !== 'ready'} onClick={() => setReplay(value => value + 1)}>{t.replay}</button></div>}
      <p role="status">{active ? t[status] : t.hint}</p>
    </div>
  </section>;
}
