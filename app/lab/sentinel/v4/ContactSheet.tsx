'use client';
import { ArrowUpRight } from 'lucide-react';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useSentinel } from '@/components/useSentinel';
import { SentinelStage, SentinelControls, sentinelHint, sentinelPortrait } from '@/components/Sentinel';
import panel from '@/public/studies/sentinel/v5/panel.webp';
import neck from '@/public/studies/sentinel/v5/neck.webp';
import field from '@/public/studies/sentinel/live/field/poster.webp';
import portrait from '@/public/studies/sentinel/e/e-portrait.webp';
import structure from '@/public/studies/sentinel/e/e-structure.webp';
import front from '@/public/studies/sentinel/e/e-front.webp';
import exploded from '@/public/studies/sentinel/e/e-open.webp';
import previous from '@/assets/sentinel-study/v3/sentinel-v3-three-quarter.png';
import styles from './contact.module.css';

const frames = [
  { image: sentinelPortrait.image, name: 'V5 · Interactivo', alt: sentinelPortrait.es },
  { image: panel, name: 'V5 · Respirador', alt: 'El puente de cerámica sobresale del respirador de bronce con la rejilla hundida entre los pómulos.' },
  { image: neck, name: 'V5 · Pistones', alt: 'Dos vástagos cromados unen los hombros con la cabeza inclinada.' },
  { image: field, name: 'E · Exterior', alt: 'Versión anterior del robot con capucha a la luz del día.' },
  { image: portrait, name: 'E · Estudio', alt: 'Retrato con capucha oscura y placas de cerámica marfil.' },
  { image: structure, name: 'E · Sin capucha', alt: 'Cuello mecánico y conexiones a la vista.' },
  { image: front, name: 'E · Frente', alt: 'Vista frontal de las dos lentes, los pómulos y la mandíbula.' },
  { image: exploded, name: 'E · Despiece', alt: 'Las placas de los pómulos y el mentón se separan y dejan ver sus anclajes.' },
  { image: previous, name: 'Anterior · V3', alt: 'Estudio gris de la versión anterior, con cabeza alargada y cuello estrecho.' },
];

export default function ContactSheet() {
  const [active, setActive] = useState(0);
  const { image, name, alt } = frames[active];
  const rig = useSentinel(active === 0);
  const interactive = active === 0 && !rig.failed;
  return (
    <main className={styles.room} lang="es">
      <section className={styles.sheet} aria-labelledby="sentinel-title">
        <header className={styles.heading}>
          <Link href="/" prefetch={false} aria-label="Volver al portfolio">
            <Image src="/brand/enn-cut.svg" alt="ENN" width={58} height={23} />
          </Link>
          <h1 id="sentinel-title">Sentinel 04</h1>
          <span>{interactive ? '3D interactivo' : 'Blender'}</span>
        </header>
        <div className={styles.frame}>
          {interactive ? <SentinelStage rig={rig} lang="es" /> :
            <a href={image.src} aria-label={name + ': abrir a tamaño completo'}>
              <Image key={image.src} src={image} alt={alt} placeholder="blur" unoptimized loading="eager" />
            </a>}
        </div>
        <div className={styles.actions}>
          <p role="status">{active === 0 ? sentinelHint({ rig, lang: 'es' }) : 'Elegí la primera toma para volver al modo interactivo.'}</p>
          {interactive && <SentinelControls rig={rig} lang="es" />}
        </div>
        <fieldset className={styles.roll}>
          <legend>Elegí una toma</legend>
          {frames.map((shot, i) => (
            <label key={shot.name} title={shot.name}>
              <input type="radio" name="toma" checked={i === active} onChange={() => setActive(i)} aria-label={shot.name} />
              <Image src={shot.image} alt="" sizes={i < 3 ? '128px' : '96px'} loading={i === 0 ? 'eager' : 'lazy'} />
            </label>
          ))}
        </fieldset>
        <footer className={styles.caption}>
          <span aria-live="polite">{name}</span>
          <Link href="/lab/sentinel/v6" prefetch={false}>V6 en 360°</Link>
          <a href={active === 0 ? '/studies/sentinel/v5/portrait.webp' : image.src}>
            {active === 0 ? 'Retrato 4:3' : 'Ver original'} <span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span>
          </a>
        </footer>
      </section>
    </main>
  );
}
