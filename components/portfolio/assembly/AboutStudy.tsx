'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { profile } from '../profile';
import { isDataSaving } from '@/lib/data-saving';
import { ArrowLeft, ArrowRight, Plus, RotateCcw, Rotate3D } from 'lucide-react';
import type { Controller } from './controller';
import { chapters, number } from './chapters';
import s from './plate.module.css';

const styles = ['Drawing', 'Render'];

export default function AboutStudy({ standalone = false }: { standalone?: boolean }) {
  const Title = standalone ? 'h1' : 'h2';
  const Caption = standalone ? 'h2' : 'h3';
  const canvas = useRef<HTMLCanvasElement>(null);
  const leaders = useRef<SVGSVGElement>(null);
  const axes = useRef<SVGPathElement>(null);
  const scale = useRef<HTMLSpanElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const grip = useRef<HTMLSpanElement>(null);
  const stage = useRef<Controller | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'still' | 'saving'>('loading');
  const selected = useRef(0);
  const [active, setActive] = useState(0);
  const [ink, setInk] = useState(true);
  const current = chapters[active];
  const ready = status === 'ready';
  const select = useCallback((n: number) => {
    const which = (n + chapters.length) % chapters.length;
    selected.current = which;
    setActive(which);
    stage.current?.focus(which);
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    function failure() {
      setStatus('still');
      stage.current = null;
      abort.abort();
    }
    async function start() {
      if (isDataSaving()) return setStatus('saving');
      try {
        const { connect } = await import('./controller');
        if (abort.signal.aborted) return;
        const controls = await connect({
          canvas: canvas.current!, leaders: leaders.current!, axes: axes.current!,
          scale: scale.current!, slider: slider.current!, grip: grip.current!, select, failure,
        }, abort);
        if (abort.signal.aborted) return;
        stage.current = controls;
        if (selected.current) controls.focus(selected.current);
        setStatus('ready');
      } catch (error) {
        if (abort.signal.aborted) return;
        console.warn('Showing the still assembly drawing.', error);
        failure();
      }
    }
    // Keep Three.js and the assembly index off the home page's critical path.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void start();
      }
    }, { rootMargin: '240px 0px' });
    observer.observe(canvas.current!);
    return () => { observer.disconnect(); abort.abort(); stage.current = null; };
  }, [select]);

  return <div className={s.layout}>
    <section className={s.bio}>
      <span className={s.tag}>[02] About</span>
      <Title className={s.title} id="about-title">Under <br />the hood.</Title>
      <p>I spent seven years as a mechanical designer at CNEA. Now I build 3D experiences for the web at <a href="https://basement.studio/" target="_blank" rel="noreferrer">basement.studio</a>.</p>
      {!standalone && <details className={s.process}>
        <summary>{profile.question} <Plus size={16} aria-hidden /></summary>
        <p>{profile.example}</p>
        <p>{profile.tools}</p>
        <p>{profile.background}</p>
      </details>}
    </section>

    <figure className={s.plate} data-status={status}>
      <figcaption className={s.head}>
        <span>Sentinel 04</span>
        <div className={s.tools} role="group" aria-label="View">
          {styles.map((style,i) => <button key={style} disabled={!ready} aria-pressed={ink === (i === 0)}
            onClick={() => { setInk(i === 0); stage.current?.style(i === 0); }}>{style}</button>)}
          <button disabled={!ready} onClick={() => stage.current?.reset()} aria-label="Reset angle" title="Reset angle">
            <RotateCcw size={16} aria-hidden />
          </button>
        </div>
      </figcaption>
      <div className={s.drawing}>
        <svg className={s.axes} aria-hidden="true"><path ref={axes} /></svg>
        <canvas ref={canvas} tabIndex={ready ? 0 : -1} role="group"
          aria-label="Sentinel 04. Drag or use arrow keys to rotate. Home resets the angle. Select a part to read its note." />
        <svg ref={leaders} className={s.guides} aria-hidden="true">
          {chapters.map((item,i) => <g key={item.name} data-selected={i === active}>
            <path /><circle r="2.5" />
          </g>)}
        </svg>
        {chapters.map((item,i) => <button className={s.pin} key={item.name}
          data-left={item.left} style={{ top: item.height*100+'%' }}
          onClick={() => select(i)} aria-pressed={active === i} disabled={!ready}
          title={item.name} aria-label={'Inspect ' + item.name.toLowerCase()}>
          <span>{number(i+1)}</span>
        </button>)}
        <div className={s.legend} aria-hidden="true">
          <span ref={scale}>100 mm</span>
          <span><Rotate3D size={16} /> Drag to rotate</span>
        </div>
        {!ready && <div className={s.placeholder}>
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet="/studies/sentinel/v6/exploded.webp" />
            <img loading="lazy" src={'/studies/sentinel/v6/' + (status === 'loading' ? 'assembled' : 'exploded') + '.webp'}
              alt="Technical drawing of Sentinel’s head, optical assembly and neck pistons." />
          </picture>
          <span role="status">{status === 'loading' ? 'Preparing drawing…' :
            status === 'saving' ? 'Static view · Data saver' : 'Static view · 3D unavailable'}</span>
        </div>}
      </div>
      <div className={s.rail}>
        <button onClick={() => stage.current?.setStroke(0, true)} disabled={!ready}>Assembled</button>
        <input ref={slider} aria-label="Separate the parts" type="range" defaultValue={0} min={0} max={100} disabled={!ready} />
        <span className={s.grip} ref={grip} aria-hidden="true" />
        <button onClick={() => stage.current?.setStroke(1, true)} disabled={!ready}>Exploded</button>
      </div>
    </figure>

    <section className={s.note} aria-label="Assembly notes">
      <div className={s.index}>
        <span>{number(active+1)} <span>/ {number(chapters.length)}</span></span>
        <button aria-label="Previous part" onClick={() => select(active-1)}><ArrowLeft size={21} aria-hidden /></button>
        <button aria-label="Next part" onClick={() => select(active+1)}><ArrowRight size={21} aria-hidden /></button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <Caption>{current.name}</Caption>
        <p>{current.detail}</p>
      </div>
    </section>
  </div>;
}
