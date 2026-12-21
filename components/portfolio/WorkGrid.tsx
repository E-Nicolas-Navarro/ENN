'use client';
import {
  ArrowDownRight, ArrowUp, ArrowUpRight, Clapperboard, Film, ImageIcon, Images,
  Layers, MonitorPlay, Plus, ScanLine, ScanSearch, SquareSplitHorizontal, Trophy, X,
} from 'lucide-react';

import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import YouTubeLite from '../YouTubeLite';
import { TruckGallery, TruckComparison, TruckMatte, number, views } from './Frutal';
import sheet from './Catalog.module.css';
import styles from './WorkGrid.module.css';
import { glideBy, jumpBy } from '@/lib/scroll';
import { KineticDetails, details } from './Kinetic';
import { RenderPasses } from './RenderPasses';
import { FramePlayer, ProjectImage } from './ProjectMedia';
import { tagFor, workPath, type CaseStudy } from './works';
import { artist } from './profile';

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

const viewIcons = {
  video: Film, still: ImageIcon, passes: Layers, details: ScanSearch, truck: Images,
  compare: SquareSplitHorizontal, film: Clapperboard,
};

function Artwork({ work }: { work: CaseStudy }) {
  const [index, select] = useState(0);
  const [shot, setShot] = useState(0);
  const result = useRef<HTMLButtonElement>(null);
  const position = useRef(0);
  const study = work.studies[index];
  const detail = study.kind === 'details' ? details[shot] : null;
  const plate = study.kind === 'truck' ? views[shot] : detail;

  function showResult(frame?: number) {
    if (frame !== undefined) position.current = frame;
    select(0);
    result.current?.focus({ preventScroll: true });
  }

  function media() {
    switch (study.kind) {
      case 'video':
        return <FramePlayer sequence={study.sequence} image={work.image} loop={study.loop}
          position={index === 0 ? position : undefined} />;
      case 'passes':
        return <RenderPasses study={study} image={work.image} position={position} />;
      case 'film':
        return <YouTubeLite id={study.youtube} poster={work.image.src} title={work.name} playLabel="Play" />;
      case 'truck':
        return <TruckGallery index={shot} select={setShot} />;
      case 'compare':
        return <TruckComparison />;
      case 'details':
        return <KineticDetails index={shot} select={setShot} />;
      case 'still':
        return <ProjectImage image={work.image} />;
    }
  }

  return <figure className={styles.artwork} onKeyDown={e => {
    if (e.key === 'Escape' && !document.fullscreenElement && study.kind === 'compare') {
      e.preventDefault();
      showResult();
    }
  }}>
    {work.studies.length === 1 ? <div className={styles.views}><span>{study.name}</span></div> :
      <div className={styles.views} role="group" aria-label={`${work.name} views`}>
        {work.studies.map(({ kind, name }, i) => {
          const Icon = i === 0 && kind === 'video' ? MonitorPlay : viewIcons[kind];
          return <button key={name} type="button" ref={i === 0 ? result : undefined}
            aria-pressed={index === i} onClick={() => select(i)}>
            <Icon size={16} strokeWidth={1.55} aria-hidden />{name}
          </button>;
        })}
      </div>}
    {/* Only the selected medium mounts. Even two cuts of the same scene get independent controls. */}
    <div key={study.name} data-medium={study.kind} className={plate || study.kind === 'compare' ? styles.gallery : styles.medium}>
      {media()}
      {plate && <div className={styles.annotation} role="status" aria-atomic="true">
        <strong>{plate.name}</strong>
        {detail && <button onClick={() => showResult(detail.frame)} aria-label={`View ${plate.name} in the final shot`}>
          <ScanLine aria-hidden size={16} /> View frame {String(detail.frame + 1).padStart(3, '0')}
        </button>}
        <p>{plate.note}</p>
      </div>}
    </div>
    <figcaption>
      <span>{study.caption}</span>
      <span>{study.credit}</span>
    </figcaption>
  </figure>;
}

export function WorkDetail({ work, close }: { work: CaseStudy; close?: () => void }) {
  const Heading = close ? 'h3' : 'h2';
  return <section className={styles.project} aria-labelledby={`title-${work.id}`}>
    {work.id === 'frutal' && <TruckMatte />}
    <Artwork work={work} />
    <div className={styles.story}>
      <Heading className={styles.label}>My contribution</Heading>
      <p className={styles.note}>{work.note}</p>
      <p>{studio(work.description)}</p>
      {work.process && <p>{work.process}</p>}
      {work.recognition && <a className={styles.recognition} href={work.recognition.url} target="_blank" rel="noreferrer">
        <span><Trophy size={15} aria-hidden /> {work.recognition.organization} · {work.recognition.date}</span>
        <span>{work.recognition.title} <ArrowUpRight aria-hidden size="1em" /></span>
      </a>}
    </div>
    <footer className={styles.end}>
      {work.website && <a href={work.website} target="_blank" rel="noreferrer">
        Visit website <ArrowUpRight aria-hidden size="1em" />
      </a>}
      <a href={work.article.url} target="_blank" rel="noreferrer">
        {work.article.label ?? 'Read the team’s article'} <ArrowUpRight aria-hidden size="1em" />
      </a>
      {close && <button onClick={close}>Back to work <ArrowUp aria-hidden size="1em" /></button>}
    </footer>
  </section>;
}

export default function WorkGrid({ works }: { works: CaseStudy[] }) {
  const [active, setActive] = useState<CaseStudy['id'] | null>(null);
  const origin = useRef({ id: '', top: 0 });

  function open(source: HTMLElement, id: CaseStudy['id']) {
    origin.current = { id: source.id, top: source.getBoundingClientRect().top };
    // Opening a second project can remove a tall sheet above this one.
    // Measure the new row only after that change, not the old document offset.
    flushSync(() => setActive(id));
    const bar = document.getElementById(`open-${id}`)!;
    bar.focus({ preventScroll: true });
    // Keep the row under the pointer through the layout change, then glide
    // it to the top while the sheet fades in below it: one gesture.
    const here = Math.max(0, Math.min(origin.current.top, window.innerHeight - 60));
    jumpBy(bar.getBoundingClientRect().top - here);
    glideBy(here);
  }

  function collapse() {
    const bar = active && document.getElementById(`open-${active}`);
    const from = Math.max(0, bar ? bar.getBoundingClientRect().top : 0);
    flushSync(() => setActive(null));
    const source = document.getElementById(origin.current.id);
    if (!source) return;
    source.focus({ preventScroll: true });
    // The row can still have focus, but its measurement marks just remounted.
    measureRow(source);
    // The sheet leaves at once; the row stays where it is, then glides back
    // to where it was when it was opened.
    const top = Math.max(0, Math.min(origin.current.top, window.innerHeight - 60));
    jumpBy(source.getBoundingClientRect().top - from);
    glideBy(from - top);
  }

  // A normal click keeps the inline sheet and the live hero. A new tab,
  // a crawler or a reload gets the same project at its static, shareable URL.
  function visit(event: MouseEvent<HTMLAnchorElement>, work: CaseStudy) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (active === work.id) return close();
    const state = { ennWork: work.id };
    if (history.state?.ennWork) history.replaceState(state, '', workPath(work));
    else if (location.pathname === '/') history.pushState(state, '', workPath(work));
    // An inline row can be thousands of pixels down. That scroll offset
    // has no meaning when the same URL reloads as a standalone project.
    if (history.state?.ennWork) history.scrollRestoration = 'manual';
    open(event.currentTarget, work.id);
  }

  function close() {
    if (history.state?.ennWork === active) history.back();
    else collapse(); // a local lab must never replace its own URL
  }

  useEffect(() => {
    if (!active || history.state?.ennWork !== active) return;
    const project = works.find(work => work.id === active);
    const title = document.title;
    if (project) document.title = project.name + ' | ' + artist.name;

    // The inline sheet lives in the home document, but the URL belongs to
    // the project. Restore the home path before Lenis or the browser resolves
    // a section link, otherwise a copied /work/...#about opens the wrong page.
    function navigate(event: globalThis.MouseEvent) {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      history.pushState(null, '', '/' + link.hash);
      history.scrollRestoration = 'auto';
      flushSync(() => setActive(null));
    }
    document.addEventListener('click', navigate);
    return () => {
      document.removeEventListener('click', navigate);
      document.title = title;
    };
  }, [active, works]);

  const restore = useEffectEvent((event: PopStateEvent) => {
    const work = works.find(item => item.id === event.state?.ennWork);
    if (work && work.id !== active) {
      const row = document.getElementById(`open-${work.id}`);
      if (row) open(row, work.id);
    } else if (!work && active) collapse();
  });

  useEffect(() => {
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  return <div className={styles.grid}>
    {works.map((work, index) => {
      const expanded = active === work.id;
      const panel = `work-${work.id}`;
      return <article key={work.id} className={styles.listed}
        onPointerEnter={e => measureRow(e.currentTarget)}
        aria-label={work.name} onKeyDown={e => {
          if (expanded && !document.fullscreenElement && !e.defaultPrevented && e.key === 'Escape') close();
        }}>
        <a className={styles.row} href={workPath(work)} id={`open-${work.id}`}
          aria-expanded={expanded} aria-controls={panel}
          onKeyDown={e => {
            if (e.key === ' ' && !e.repeat) { e.preventDefault(); e.currentTarget.click(); }
          }}
          onFocus={e => measureRow(e.currentTarget)}
          onClick={e => visit(e, work)}>
          <span className={styles.index} aria-hidden>{number(index)}</span>
          {!expanded && <>
            <ProjectImage image={work.image} thumbnail />
            <Measure />
          </>}
          <span className={styles.name} id={`title-${work.id}`}>{work.name}</span>
          <span className={styles.tag}>
            {tagFor(work)}
            {!expanded && work.recognition && <span className={styles.award}>
              <Trophy aria-hidden size={13} /> {work.recognition.organization} SOTD
            </span>}
          </span>
          {expanded ? <span className={styles.close}>Close <X aria-hidden size={22} /></span> : <>
            <span className={styles.description}>{work.summary}</span>
            <span className={styles.mark} aria-hidden><Plus /><ArrowDownRight /></span>
          </>}
        </a>
        <div id={panel} hidden={!expanded} className={`${sheet.theme} ${sheet.wrap} ${styles.inline}`}>
          {expanded && <WorkDetail work={work} close={close} />}
        </div>
      </article>;
    })}
  </div>;
}
