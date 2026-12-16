'use client';
import { ArrowUpRight, ArrowUp } from 'lucide-react';

import Image from 'next/image';
import { useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Frutal, TruckMatte, number } from './Frutal';
import sheet from './Catalog.module.css';
import styles from './WorkGrid.module.css';
import { glideBy, jumpBy } from '@/lib/scroll';
import { KineticBreakdown } from './Kinetic';

type Language = 'en' | 'es';
type Clip = { src: string; poster: string; label: string };
type Still = { src: string; alt: string; credit?: string };
type Work = { name: string; description: string; tag: string } & (
  | { id: 'kinetic'; image: Still; video: Clip }
  | { id: 'frutal'; image: Still; film: ReactNode }
  | {
      id: 'basement' | 'ship' | 'daylight' | 'until' | 'nextjs-conf' | 'bview';
      image: Still;
      note: string;
      process?: string;
      article: { title: string; url: string; label?: string };
    }
);

// Same language as Sentinel's 3D intro (lib/sentinel-cloud.ts, registeredUV):
// the name is cut into horizontal bands that start out of register and in
// gray, snap back with one small correction, then the colour returns.
// Band offsets in em; the quiet rows stay put, as in the shader.
const SLIP = [-.16, .07, 0, .21, -.09, .13];
function SlipName({ text }: { text: string }) {
  return <span className={styles.slip}>
    <span className={styles.slipBase}>{text}</span>
    {SLIP.map((x, i) => <span key={i} aria-hidden="true" className={styles.band}
      style={{ '--i': i, '--x': `${x}em` } as CSSProperties}>{text}</span>)}
  </span>;
}

function ProjectImage({ image, thumbnail = false }: { image: Still; thumbnail?: boolean }) {
  return <span className={styles.still}>
    <Image src={image.src} alt={thumbnail ? '' : image.alt} fill
      sizes={thumbnail
        ? '(max-width: 660px) 100vw, (max-width: 1080px) 25vw, (max-width: 1600px) 16vw, 256px'
        : '(max-width: 959px) 94vw, (max-width: 1600px) 52vw, 830px'} />
  </span>;
}

// The row separators are the horizontal guides. Only the thumbnail column
// needs a vertical pair, with space for the coordinates above/below the art.
function Measure() {
  return <span className={styles.measure} data-measure aria-hidden="true">
    <i className={styles.readTL} /><i className={styles.readTR} /><i className={styles.readBR} />
  </span>;
}

// The studio's name stands out wherever a description mentions it.
function studio(text: string) {
  return text.split(/(basement\.studio)/).map((part, i) => i % 2 ? <strong key={i}>{part}</strong> : part);
}

function measureRow(row: HTMLElement) {
  const el = row.querySelector<HTMLElement>('[data-measure]');
  if (!el || !el.offsetWidth) return;
  const box = el.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.scrollHeight;
  // Left edge as x, top and bottom edges as y — the same reads as the hero.
  const [left, top, bottom] = el.querySelectorAll('i');
  left.dataset.v = (box.left / width).toFixed(4);
  top.dataset.v = ((box.top + window.scrollY) / height).toFixed(4);
  bottom.dataset.v = ((box.bottom + window.scrollY) / height).toFixed(4);
}

function KineticFilm({ video, lang }: { video: Clip; lang: Language }) {
  const player = useRef<HTMLVideoElement>(null);
  const [scene, setScene] = useState(0);
  const names = lang === 'es' ? ['Laboratorio', 'Pasillo', 'Calle'] : ['Lab', 'Corridor', 'Street'];
  // Inspection points in the five-second, 24 fps local cut.
  const frames = [18, 67, 110];

  return <div className={styles.film}>
    <video ref={player} src={video.src} poster={video.poster} aria-label={video.label}
      controls playsInline muted loop width="1600" height="676" preload="auto"
      onTimeUpdate={e => {
        const time = e.currentTarget.currentTime;
        setScene(time < 1.8 ? 0 : time < 3.5 ? 1 : 2);
      }} />
    <div className={sheet.ruler} role="group" aria-label={lang === 'es' ? 'Ver fotograma' : 'Inspect frame'}>
      {names.map((name, i) => <button key={name} aria-pressed={scene === i} onClick={() => {
        if (!player.current) return;
        player.current.pause();
        player.current.currentTime = frames[i] / 24;
      }}>{name}</button>)}
    </div>
  </div>;
}

function WorkDetail({ work, index, initialView, lang, close }: {
  work: Work; index: number; initialView: number; lang: Language; close: () => void;
}) {
  const [view, select] = useState(initialView);
  const es = lang === 'es';
  // The truck study under its title, then the short it was built for.
  if (work.id === 'frutal') return <>
    <Frutal index={view} select={select} lang={lang} onClose={close} />
    <div className={styles.reel}>{work.film}</div>
  </>;
  const article = 'article' in work ? work.article : null;

  return <section className={sheet.project} aria-labelledby="project-name">
    <span className={sheet.count} aria-hidden="true">{number(index)}</span>
    <h3 className={sheet.title} id="project-name">{work.name}</h3>
    {work.id === 'kinetic' ? <>
      <div className={styles.role}>
        <h4>{es ? 'Entorno y luz' : 'Environment and lighting'}</h4>
        <p>{work.description}</p>
      </div>
      <KineticFilm video={work.video} lang={lang} />
      <KineticBreakdown lang={lang} />
    </> : <>
      <figure className={styles.artwork}>
        <ProjectImage image={work.image} />
        <figcaption>
          <span>{work.article.title}</span>
          <span>{es ? 'Imagen' : 'Image'}: {work.image.credit ?? 'basement.studio'}</span>
        </figcaption>
      </figure>
      <div className={styles.story}>
        <p className={styles.context}>{work.description}</p>
        <p className={styles.note}>{work.note}</p>
        {work.process && <p className={styles.process}>{work.process}</p>}
      </div>
    </>}
    <footer className={`${sheet.credit} ${styles.end}`}>
      {work.id === 'kinetic' && <a href="https://kineticrush.createwithclint.com/" target="_blank" rel="noreferrer">
        {es ? 'Ver el desafío' : 'View challenge'} <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} />
      </a>}
      {work.id === 'basement' && <a href="https://basement.studio/" target="_blank" rel="noreferrer">
        {es ? 'Visitar el sitio' : 'Visit website'} <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} />
      </a>}
      {article && <a href={article.url} target="_blank" rel="noreferrer">
        {article.label ?? (es ? 'Leer la nota del equipo' : 'Read the team’s article')} <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} />
      </a>}
      <button className={sheet.action} onClick={close}>{es ? 'Volver a proyectos' : 'Back to work'} <ArrowUp aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></button>
    </footer>
  </section>;
}

export default function WorkGrid({ works, lang }: { works: Work[]; lang: Language }) {
  const [active, setActive] = useState<{ id: Work['id']; shot: number } | null>(null);
  const origin = useRef({ id: '', top: 0 });
  const es = lang === 'es';

  function open(e: MouseEvent<HTMLButtonElement>, id: Work['id'], shot = 0) {
    const source = e.currentTarget;
    origin.current = { id: source.id, top: source.getBoundingClientRect().top };
    // Opening a second project can remove a tall sheet above this one.
    // Measure the new row only after that change, not the old document offset.
    flushSync(() => setActive({ id, shot }));
    const bar = document.getElementById(`open-${id}`)!;
    bar.focus({ preventScroll: true });
    // Keep the row under the pointer through the layout change, then glide
    // it to the top while the sheet fades in below it: one gesture.
    const here = Math.max(0, Math.min(origin.current.top, window.innerHeight - 60));
    jumpBy(bar.getBoundingClientRect().top - here);
    glideBy(here);
  }

  function close() {
    const bar = active && document.getElementById(`open-${active.id}`);
    const from = Math.max(0, bar ? bar.getBoundingClientRect().top : 0);
    flushSync(() => setActive(null));
    const source = document.getElementById(origin.current.id);
    if (!source) return;
    source.focus({ preventScroll: true });
    // The sheet leaves at once; the row stays where it is, then glides back
    // to where it was when it was opened.
    const top = Math.max(0, Math.min(origin.current.top, window.innerHeight - 60));
    jumpBy(source.getBoundingClientRect().top - from);
    glideBy(from - top);
  }

  return <div className={styles.grid}>
    <TruckMatte />
    {works.map((work, index) => {
      const expanded = active?.id === work.id;
      const panel = `work-${work.id}`;
      const title = `${es ? 'Ver proyecto' : 'View project'}: ${work.name}`;
      return <article key={work.id} className={styles.listed}
        aria-label={work.name} onKeyDown={e => {
          if (expanded && !e.defaultPrevented && e.key === 'Escape') close();
        }}>
        <button className={styles.row} id={`open-${work.id}`} aria-expanded={expanded} aria-controls={panel}
          aria-label={expanded ? `${es ? 'Cerrar' : 'Close'}: ${work.name}` : title}
          onPointerEnter={e => measureRow(e.currentTarget)} onFocus={e => measureRow(e.currentTarget)}
          onClick={e => expanded ? close() : open(e, work.id)}>
          {expanded ? <>
            <span>{work.name} — {work.tag}</span>
            <span className={styles.close}>{es ? 'Cerrar' : 'Close'} <b aria-hidden="true">×</b></span>
          </> : <>
            <ProjectImage image={work.image} thumbnail />
            <Measure />
            <span className={styles.name}><SlipName text={work.name} /> <b aria-hidden="true">+</b></span>
            <span className={styles.description}>
              <span className={styles.index}>{index + 1}</span>
              <span>{studio(work.description)}</span>
            </span>
            <span className={styles.tag}>{work.tag}</span>
          </>}
        </button>
        <div id={panel} hidden={!expanded} className={`${sheet.theme} ${sheet.wrap} ${styles.inline}`}>
          {expanded && <WorkDetail work={work} index={index} initialView={active.shot} lang={lang} close={close} />}
        </div>
      </article>;
    })}
  </div>;
}
