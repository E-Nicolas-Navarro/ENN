'use client';

import Image from 'next/image';
import type { MouseEvent } from 'react';
import type { useSentinel } from './useSentinel';
import fieldPoster from '@/public/studies/sentinel/v6/portrait.webp';
import poster from '@/public/studies/sentinel/live/v5/poster.webp';
import styles from './Sentinel.module.css';

export const sentinelPortrait = {
  image: poster,
  es: 'Sentinel 04 de tres cuartos, con capucha de lona gris, lentes ámbar y placas de cerámica marfil alrededor de dos rejillas metálicas.',
  en: 'Sentinel 04 in three-quarter view with a grey canvas hood, amber lenses and ivory ceramic plates around two metal grilles.',
};

const fieldPortrait = {
  image: fieldPoster,
  es: 'Sentinel 04 V6 con dos ópticas de distinto calibre, capucha de lona gris y pistones entre la mandíbula y el arnés.',
  en: 'Sentinel 04 V6 with two different-sized lenses, a grey canvas hood and pistons between its jaw and harness.',
};

type Props = { rig: ReturnType<typeof useSentinel>; lang: 'es' | 'en' };
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
};

export function SentinelStage({ rig, lang, hero = false }: Props & { hero?: boolean }) {
  const es = lang === 'es';
  const portrait = hero ? fieldPortrait : sentinelPortrait;
  const { motion, paused, canvas, failed } = rig;
  function point(event: MouseEvent<HTMLButtonElement>, hold?: number) {
    const bounds = event.currentTarget.getBoundingClientRect();
    // The portrait sits on the right of a wider interactive spread. Aim
    // straight ahead over the lens, but keep tracking all the way to the title.
    const middle = bounds.right - (rig.guides.current?.clientWidth ?? canvas.current?.clientWidth ?? bounds.width) / 2;
    const dx = event.clientX - middle;
    const x = dx / (dx < 0 ? middle - bounds.left : bounds.right - middle);
    const y = 1 - 2 * (event.clientY - bounds.top) / bounds.height;
    motion?.aim(x, y, hold);
  }

  return <div className={hero ? `${styles.portrait} ${styles.cover}` : styles.portrait}>
    <Image src={portrait.image} alt={portrait[lang]}
      placeholder="blur" sizes={hero ? '(max-width: 760px) 100vw, (max-aspect-ratio: 9/10) 100vw, 60vw' : '(max-width: 700px) 95vw, 70vh'}
      loading="eager" fetchPriority="high" />
    {!failed && <button type="button" className={styles.stage} data-ready={!!motion} disabled={!motion || paused}
      aria-label={es ? 'Enfocar. Usá las flechas para mover la cabeza y Enter para enfocar.' : 'Focus. Use arrow keys to look around and Enter to focus.'}
      onPointerMove={e => point(e, e.pointerType === 'touch' ? 2.4 : undefined)}
      onPointerLeave={e => { if (e.pointerType !== 'touch') motion?.release(); }}
      onClick={e => { if (e.detail) point(e, 2.4); motion?.inspect(); }}
      onKeyDown={e => {
        const dir = directions[e.key];
        if (dir) { e.preventDefault(); motion?.aim(dir[0], dir[1], 2.4); }
        if (e.key === 'Escape') motion?.release();
      }}>
      <canvas ref={canvas} aria-hidden="true" />
      {hero && <canvas ref={rig.guides} width={1} height={1} aria-hidden="true" />}
    </button>}
  </div>;
}

export function sentinelHint({ rig, lang }: Props) {
  const es = lang === 'es';
  if (rig.failed) return es ? 'Vista estática de Blender.' : 'Still preview from Blender.';
  if (rig.paused && !rig.wireframe) return es ? 'Activá el movimiento para interactuar.' : 'Play to interact with Sentinel.';
  if (!rig.motion) return es ? 'Cargando el modelo…' : 'Loading the model…';
  if (rig.neuralState === 'pending') return es ? 'Preparando la tela con NeDO…' : 'Preparing NeDO cloth…';
  if (rig.wireframe && rig.triangleCount) {
    const count = rig.triangleCount.toLocaleString(es ? 'es-AR' : 'en-US');
    return es ? `Malla web · ${count} triángulos` : `Web mesh · ${count} triangles`;
  }
  if (rig.neuralState === 'unavailable') return es ? 'NeDO no disponible. Sigue activa la tela liviana.' : 'NeDO unavailable. Lightweight cloth is active.';
  if (rig.neuralState === 'on') return es ? 'NeDO activo. Mové el cursor o tocá el robot.' : 'NeDO on. Move the cursor or tap the robot.';
  return es ? 'Mové el cursor. Hacé clic o tocá para enfocar.' : 'Move your cursor. Click or tap to focus.';
}

export function SentinelControls({ rig, lang }: Props) {
  const es = lang === 'es';
  const { paused, wind, motion, neuralState, togglePause, toggleWind, toggleNeural } = rig;
  const playLabel = paused ? (es ? 'Activar' : 'Play') : (es ? 'Pausar' : 'Pause');
  const windLabel = es ? 'Viento' : 'Wind';
  if (rig.failed) return null;
  return <div className={styles.controls}>
    <button onClick={togglePause} aria-label={playLabel}><svg viewBox="0 0 12 12" aria-hidden="true"><path d={paused ? 'M2 1L11 6L2 11Z' : 'M2 1H5V11H2ZM7 1H10V11H7Z'} /></svg>
      <span>{playLabel}</span></button>
    <button onClick={toggleWind} aria-label={windLabel} aria-pressed={wind} disabled={paused}>
      <span>{windLabel}</span>
    </button>
    <button onClick={toggleNeural} disabled={!motion || paused} aria-pressed={neuralState === 'on'}
      aria-busy={neuralState === 'pending'} title={es ? 'Simular la capucha con WebGPU' : 'Simulate the hood with WebGPU'}>NeDO</button>
    <button type="button" onClick={rig.toggleWireframe} aria-pressed={rig.wireframe} aria-label="Wireframe"
      title={es ? 'Mostrar la malla 3D del robot' : 'Show the robot’s 3D mesh'}>
      <span>Wireframe</span>
    </button>
  </div>;
}
