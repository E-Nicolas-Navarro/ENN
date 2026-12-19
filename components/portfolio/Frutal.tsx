'use client';
import { ArrowUpRight, SquareSplitHorizontal } from 'lucide-react';

import { useRef, useState } from 'react';
import { ClaySplit } from './ClaySplit';
import { ProjectGallery, type GalleryPosition } from './ProjectGallery';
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

export function TruckGallery(position: GalleryPosition) {
  return <ProjectGallery label="Truck" {...position}>
    {views.map((shot, i) => <Photo key={shot.file} index={i} />)}
  </ProjectGallery>;
}

export function TruckComparison() {
  const [split, setSplit] = useState(50);
  return <>
    <div className={styles.frame}>
      <ClaySplit split={split} setSplit={setSplit} clay={<Photo index={2} />}>
        <Photo index={0} />
      </ClaySplit>
    </div>
    <div className={styles.navigation}>
      <button onClick={() => setSplit(100)}>Clay</button>
      <output aria-live="off">{split}%</output>
      <button onClick={() => setSplit(0)}>Final</button>
    </div>
  </>;
}

// The standalone catalog keeps its own title and credits around the same viewer.
export function Frutal({ index, select }: GalleryPosition) {
  const [compare, setCompare] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const view = views[index];
  return <section className={styles.project} aria-labelledby="project-name" onKeyDown={e => {
    if (e.key === 'Escape' && compare) {
      e.preventDefault();
      setCompare(false);
      toggle.current?.focus();
    }
  }}>
    <span className={styles.count} aria-hidden="true">{compare ? 'AB' : number(index)}</span>
    <h1 className={styles.title} id="project-name" tabIndex={-1}>Destino Frutal</h1>
    <div className={styles.notes}>
      <div role="status" aria-atomic="true">
        <h2>{compare ? 'Layers' : view.name}</h2>
        <p>{compare ? 'Drag the line to compare the clay model with the final render.' : view.note}</p>
      </div>
      <button className={styles.action} ref={toggle} aria-pressed={compare} onClick={() => setCompare(!compare)}>
        {compare ? 'Back to views' : 'Compare layers'} <SquareSplitHorizontal size={20} aria-hidden />
      </button>
    </div>
    {compare ? <TruckComparison /> : <TruckGallery index={index} select={select} />}
    <p className={styles.statement}>Before I added rust and chipped paint, the truck had to have character in plain gray.</p>
    <footer className={styles.credit}>
      <p>Modeling, materials and co-direction · Enzo Nicolas Navarro<br />
        Short film made with Franco Camargo · 2024</p>
      <a href="https://www.youtube.com/watch?v=qyoi00mIv48" target="_blank" rel="noreferrer">Film and credits <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
      <a className={styles.action} href="#indice">Volver al índice <ArrowUpRight aria-hidden size="1em" strokeWidth={1.75} /></a>
    </footer>
  </section>;
}
