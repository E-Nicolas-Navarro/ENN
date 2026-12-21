'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef } from 'react';
import { bindSceneDrag } from '@/lib/scene-drag';
import type { useSentinel } from './useSentinel';
import fieldPoster from '@/public/studies/sentinel/v6/cover.webp';
import poster from '@/public/studies/sentinel/live/v5/poster.webp';
import styles from './Sentinel.module.css';

export const sentinelPortrait = {
  image: poster,
  alt: 'Sentinel 04 in three-quarter view with a grey canvas hood, amber lenses and ivory ceramic plates around two metal grilles.',
};

const fieldPortrait = {
  image: fieldPoster,
  alt: 'Sentinel 04 V6 with two green lenses of different sizes, a grey canvas hood and pistons between its jaw and harness.',
};

type Props = { rig: ReturnType<typeof useSentinel> };
const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
};

export function SentinelStage({ rig, hero = false }: Props & { hero?: boolean }) {
  const portrait = hero ? fieldPortrait : sentinelPortrait;
  const { motion, paused, canvas, guides, failed } = rig;
  const posterOnly = !hero || failed || rig.intro === 'static';
  const stage = useRef<HTMLButtonElement>(null);
  const point = useCallback((clientX: number, clientY: number, hold?: number) => {
    const bounds = stage.current!.getBoundingClientRect();
    // The portrait sits on the right of a wider interactive spread. Aim
    // straight ahead over the lens, but keep tracking all the way to the title.
    const middle = bounds.right - (guides.current?.clientWidth ?? canvas.current?.clientWidth ?? bounds.width) / 2;
    const dx = clientX - middle;
    const x = dx / (dx < 0 ? middle - bounds.left : bounds.right - middle);
    const y = 1 - 2 * (clientY - bounds.top) / bounds.height;
    motion?.aim(x, y, hold);
  }, [canvas, guides, motion]);

  useEffect(() => {
    if (!stage.current || !motion || paused || failed) return;
    const controller = new AbortController();
    bindSceneDrag(stage.current, controller.signal, {
      touchOnly: true,
      move: ({ clientX, clientY }) => point(clientX, clientY, 2.4),
    });
    return () => controller.abort();
  }, [failed, motion, paused, point]);

  return <div className={hero ? `${styles.portrait} ${styles.cover}` : styles.portrait} data-still={rig.intro === 'static'}>
    <Image src={portrait.image} alt={portrait.alt}
      placeholder="blur" sizes={hero ? '(max-width: 760px) 125vw, (max-aspect-ratio: 9/10) 125vw, 75vw' : '(max-width: 700px) 95vw, 70vh'}
      loading={posterOnly ? 'eager' : 'lazy'} fetchPriority={posterOnly ? 'high' : 'auto'} />
    {!failed && <button ref={stage} type="button" className={styles.stage} data-ready={!!motion} disabled={!motion || paused}
      aria-label={hero ? 'Sentinel. Use arrow keys to look around and Enter to pulse the lights and trace the contours.'
        : 'Focus. Use arrow keys to look around and Enter to focus.'}
      onPointerMove={e => { if (e.pointerType !== 'touch') point(e.clientX, e.clientY); }}
      onPointerLeave={e => { if (e.pointerType !== 'touch') motion?.release(); }}
      onClick={e => {
        if (hero) return rig.pulse?.(e.nativeEvent);
        if (e.detail) point(e.clientX, e.clientY, 2.4);
        motion?.inspect();
      }}
      onKeyDown={e => {
        const dir = directions[e.key];
        if (dir) { e.preventDefault(); motion?.aim(dir[0], dir[1], 2.4); }
        if (e.key === 'Escape') motion?.release();
      }}>
      <canvas ref={canvas} aria-hidden="true" />
      {hero && <canvas ref={guides} width={1} height={1} aria-hidden="true" />}
    </button>}
  </div>;
}

export function sentinelHint({ rig }: Props) {
  if (rig.failed) return 'Still preview from Blender.';
  if (rig.paused && !rig.wireframe) return 'Play to interact with Sentinel.';
  if (!rig.motion) return 'Loading the model…';
  if (rig.neuralState === 'pending') return 'Preparing NeDO cloth…';
  if (rig.wireframe && rig.triangleCount) {
    const count = rig.triangleCount.toLocaleString('en-US');
    return `Web mesh · ${count} triangles`;
  }
  if (rig.neuralState === 'unavailable') return 'NeDO unavailable. Lightweight cloth is active.';
  if (rig.neuralState === 'on') return 'NeDO on. Move the cursor or tap the robot.';
  return 'Move your cursor. Click or tap to focus.';
}

export function SentinelControls({ rig }: Props) {
  const { paused, wind, motion, neuralState, togglePause, toggleWind, toggleNeural } = rig;
  const playLabel = paused ? 'Play' : 'Pause';
  const windLabel = 'Wind';
  if (rig.failed) return null;
  return <div className={styles.controls}>
    <button onClick={togglePause} aria-label={playLabel}><svg viewBox="0 0 12 12" aria-hidden="true"><path d={paused ? 'M2 1L11 6L2 11Z' : 'M2 1H5V11H2ZM7 1H10V11H7Z'} /></svg>
      <span>{playLabel}</span></button>
    <button onClick={toggleWind} aria-label={windLabel} aria-pressed={wind} disabled={paused}>
      <span>{windLabel}</span>
    </button>
    <button onClick={toggleNeural} disabled={!motion || paused} aria-pressed={neuralState === 'on'}
      aria-busy={neuralState === 'pending'} title="Simulate the hood with WebGPU">NeDO</button>
    <button type="button" onClick={rig.toggleWireframe} aria-pressed={rig.wireframe} aria-label="Wireframe"
      title="Show the robot’s 3D mesh">
      <span>Wireframe</span>
    </button>
  </div>;
}
