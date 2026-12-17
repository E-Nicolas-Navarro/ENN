'use client';
import { ArrowUpRight, ArrowRight, ArrowLeft, ArrowUp, MoveHorizontal } from 'lucide-react';

import { useRef, useState, type ReactNode } from 'react';
import { useGallery } from './useGallery';
import styles from './Catalog.module.css';

export const views = [
  { file: 'render-front',
    name: 'Final render', alt: 'Truck with a green cab and a wooden bed.',
      note: 'Along the edges of the cab, chips in the paint expose the metal underneath.' },
  { file: 'render-3q',
    name: 'Front view', alt: 'Low angle on the truck’s headlights and grille.',
      note: 'The round headlights and narrow grille give the truck a face of its own.' },
  { file: 'clay',
    name: 'Clay model', alt: 'The same truck without materials or color.',
      note: 'Without paint, it’s easier to see how the fender curves into the running board.' },
  { file: 'wireframe',
    name: 'Wireframe', alt: 'Fine lines show the topology of the truck on a red surface.',
      note: 'The mesh gets denser around the headlights, wheels and edges of the bodywork.' },
];
export const number = (n: number) => String(n + 1).padStart(2, '0');

// The four source JPGs have a white sweep, not an alpha channel. Key only
// the background, protecting the two bright reflections on these 16:9 plates.
export function TruckMatte() {
  return <svg width="0" height="0" aria-hidden="true" className={styles.filters}>
    <defs>
      <filter id="truck-matte" colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4 8 4 0 -14" result="white" />
        <feFlood x="41.5%" y="18%" width="19%" height="26%" result="glass" />
        <feComposite in="white" in2="glass" operator="out" result="background" />
        <feFlood x="67%" y="46%" width="5%" height="10%" result="hood" />
        <feComposite in="background" in2="hood" operator="out" />
        <feGaussianBlur stdDeviation=".9" />
        <feComponentTransfer result="mask"><feFuncA type="linear" slope="4" intercept="-.08" /></feComponentTransfer>
        <feComposite in="SourceGraphic" in2="mask" operator="out" />
      </filter>
    </defs>
  </svg>;
}

export function Photo({ index, size = 'full' }: {
  index: number; size?: 'full' | 'preview' | 'thumbnail';
}) {
  const { file, alt } = views[index];
  const base = '/work/frutal-truck-' + file;
  return <span className={styles.photo}>
    <img src={base + '.jpg'} srcSet={`${base}-sm.jpg 800w, ${base}.jpg 1600w`}
      loading={size === 'thumbnail' ? 'lazy' : 'eager'}
      sizes={size === 'thumbnail' ? '(max-width: 900px) 50vw, 25vw' :
        size === 'preview' ? '(max-width: 831px) 125vw, min(60vw, 900px)' : '(max-width: 831px) 125vw, 75vw'}
      width="1600" height="900" draggable={false} alt={alt} />
  </span>;
}

export function Frutal({ index, select, onClose, children }: {
  index: number; select: (index: number) => void; onClose?: () => void;
  /** Shown after the study and before the closing statement. */
  children?: ReactNode;
}) {
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const toggle = useRef<HTMLButtonElement>(null);
  const { track, go, events } = useGallery(index, views.length - 1, select);
  const view = views[index];
  const Title = onClose ? 'h3' : 'h1';
  const Caption = onClose ? 'h4' : 'h2';

  return <section className={styles.project} aria-labelledby="project-name" onKeyDown={e => {
    if (e.key === 'Escape' && compare) {
      e.preventDefault();
      setCompare(false);
      toggle.current?.focus();
    }
  }}>
    <span className={styles.count} aria-hidden="true">{compare ? 'AB' : number(index)}</span>
    <Title className={styles.title} id="project-name" tabIndex={-1}>Destino Frutal</Title>
    <div className={styles.notes}>
      <div role="status" aria-atomic="true">
        <Caption>{compare ? 'Layers' : view.name}</Caption>
        <p>{compare ? 'Drag the line to compare the clay model with the final render.' : view.note}</p>
      </div>
      <button className={styles.action} ref={toggle} aria-expanded={compare} aria-controls="layers"
        onClick={() => { setCompare(!compare); setSplit(50); }}>
        {compare ? 'Back to views' : 'Compare layers'}
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M7 4H2v12h5m6 0h5V4h-5M10 1v18" />
        </svg>
      </button>
    </div>
    <div className={styles.frame}>
      <div className={styles.stage} hidden={compare} role="group" aria-roledescription="carousel"
        tabIndex={0} aria-label="Truck. Use the left and right arrows to change views." {...events}>
        <div className={styles.track} ref={track} style={{ transform: `translate3d(${-100 * index}%,0,0)` }}>
          {views.map((shot, i) => <div key={shot.file} aria-hidden={i !== index}><Photo index={i} /></div>)}
        </div>
      </div>
      <div className={styles.comparison} id="layers" hidden={!compare}>
        <Photo index={0} />
        <div style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}><Photo index={2} /></div>
        <span className={styles.handle} aria-hidden="true" style={{ left: split + '%' }}><MoveHorizontal aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span>
        <input type="range" aria-label="Clay model percentage"
          aria-valuetext={`${split}% clay, ${100 - split}% render`}
          min={0} max={100} value={split} onChange={e => setSplit(e.currentTarget.valueAsNumber)} />
      </div>
    </div>
    {compare ? <div className={styles.navigation}>
      <button onClick={() => setSplit(100)}>Clay</button>
      <output aria-live="off">{split}%</output>
      <button onClick={() => setSplit(0)}>Final</button>
    </div> : <div className={styles.navigation}>
      <button aria-label="Previous view" aria-disabled={!index} onClick={e => go(index - 1, e.detail > 0)}><ArrowLeft aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></button>
      <span>{index + 1} / {views.length}</span>
      <button aria-label="Next view" aria-disabled={index === views.length - 1} onClick={e => go(index + 1, e.detail > 0)}><ArrowRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></button>
    </div>}
    {children}
    <p className={styles.statement}>Before I added rust and chipped paint, the truck had to have character in plain gray.</p>
    <footer className={styles.credit}>
      <p>Modeling, materials and co-direction · Enzo Nicolas Navarro<br />
        Short film made with Franco Camargo · 2024</p>
      <a href="https://www.youtube.com/watch?v=qyoi00mIv48" target="_blank" rel="noreferrer">Film and credits <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
      {onClose ? <button className={styles.action} onClick={onClose}>Back to work <ArrowUp aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></button>
        : <a className={styles.action} href="#indice">Volver al índice <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>}
    </footer>
  </section>;
}
