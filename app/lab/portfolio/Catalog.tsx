'use client';
import { ArrowUpRight } from 'lucide-react';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import AnimatedLogo from '@/components/AnimatedLogo';
import { Frutal, number, Photo, TruckMatte, views } from '@/components/portfolio/Frutal';
import { profile } from '@/components/portfolio/profile';
import styles from '@/components/portfolio/Catalog.module.css';

type Page = 'indice' | 'obra' | 'perfil';
function route(): Page {
  return location.hash === '#obra' ? 'obra' : location.hash === '#perfil' ? 'perfil' : 'indice';
}

function Profile() {
  const bio = profile.es;
  return <section className={styles.profile}>
    <img src="/studies/sentinel/e/e-open.webp" width="1280" height="1600" alt="Despiece de la cabeza de Sentinel durante el estudio de las placas." />
    <h1 className={styles.statement} tabIndex={-1}>{bio.headline} Si falta una herramienta, la creo.</h1>
    <div className={styles.bio}>
      <div><h2>Perfil</h2><p>Soy Enzo Nicolas Navarro. {bio.background}</p></div>
      <div><h2>Cómo lo resuelvo</h2><p>{bio.example}</p></div>
      <div><h2>Herramientas</h2><p>{bio.tools}</p></div>
    </div>
    <footer className={styles.credit}>
      <a href="mailto:enicolasnavarro@gmail.com">enicolasnavarro@gmail.com</a>
      <a className={styles.action} href="#indice">Volver al índice <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
    </footer>
  </section>;
}

export default function Catalog() {
  const [page, setPage] = useState<Page>('indice');
  const [index, select] = useState(0);
  const main = useRef<HTMLElement>(null);
  const open = useRef<HTMLAnchorElement>(null);
  const scroll = useRef({ indice: 0, obra: 0, perfil: 0 });
  const transition = useRef<ViewTransition | null>(null);

  useEffect(() => {
    setPage(route());
    const back = () => {
      transition.current?.skipTransition();
      flushSync(() => setPage(route()));
      window.scrollTo({ top: scroll.current[route()], behavior: 'instant' });
      (open.current ?? main.current?.querySelector('h1'))?.focus({ preventScroll: true });
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  function navigate(e: MouseEvent) {
    const link = (e.target as Element).closest('a');
    const hash = link?.getAttribute('href');
    if (!hash?.startsWith('#') || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const next = hash.slice(1) as Page;
    if (next === page) return window.scrollTo({ top: 0, behavior: 'instant' });
    transition.current?.skipTransition();
    scroll.current[page] = window.scrollY;
    history.pushState(null, '', hash);
    const commit = () => {
      if (route() !== next) return;
      flushSync(() => setPage(next));
      window.scrollTo({ top: next === 'indice' ? scroll.current.indice : 0, behavior: 'instant' });
      (open.current ?? main.current?.querySelector('h1'))?.focus({ preventScroll: true });
    };
    if (!document.startViewTransition || !e.detail || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit();
    } else {
      transition.current = document.startViewTransition(commit);
    }
  }

  return <main className={`${styles.theme} ${styles.catalog}`} ref={main} lang="es-AR" onClick={navigate} onKeyDown={e => {
    if (e.key === 'Escape' && !e.defaultPrevented && page !== 'indice') main.current?.querySelector<HTMLAnchorElement>('a[href="#indice"]')?.click();
  }}>
    <TruckMatte />
    <header className={`header ${styles.mast}`}>
      <a href="/" className="brand" aria-label="Enzo Nicolas Navarro — Volver a la portada"><AnimatedLogo /></a>
      <nav aria-label="Catálogo">
        <a href="#indice" aria-current={page === 'indice' ? 'page' : undefined}>Índice</a>
        <a href="#perfil" aria-current={page === 'perfil' ? 'page' : undefined}>Perfil</a>
      </nav>
      <a className="contact-link" href="mailto:enicolasnavarro@gmail.com">Contacto <span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a>
    </header>
    <div className={styles.wrap}>
      {page === 'perfil' ? <Profile /> : page === 'obra' ? <Frutal index={index} select={select} /> :
        <section className={styles.home}>
          <div className={styles.folio}>
            <a className={styles.frame} href="#obra" aria-label="Abrir Destino Frutal">
              <Photo index={index} size="preview" />
            </a>
            <div className={styles.ruler} role="group" aria-label="Previsualizar una toma">
              {views.map((shot, i) => <button key={shot.file} aria-label={shot.es.name} aria-pressed={i === index}
                onPointerEnter={e => { if (e.pointerType === 'mouse') select(i); }}
                onClick={() => select(i)} onFocus={() => select(i)}>{number(i)}</button>)}
            </div>
          </div>
          <div className={styles.entry}>
            <h1>Destino Frutal</h1><span>{views[index].es.name}</span><time>2024</time>
            <a ref={open} className={styles.action} href="#obra">Ver proyecto <span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a>
          </div>
        </section>}
    </div>
  </main>;
}
