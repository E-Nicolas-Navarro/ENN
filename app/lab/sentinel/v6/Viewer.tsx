'use client';
import { ArrowUpRight } from 'lucide-react';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Angle, Mode, Studio } from './studio';
import styles from './viewer.module.css';

const shots = [
  { yaw: -90, name: 'Perfil izquierdo', label: '−90°' },
  { yaw: -45, name: 'Tres cuartos izquierdo', label: '−45°' },
  { yaw: 0, name: 'Frente', label: 'Frente' },
  { yaw: 45, name: 'Tres cuartos derecho', label: '+45°' },
  { yaw: 90, name: 'Perfil derecho', label: '+90°' },
  { yaw: 180, name: 'Nuca', label: 'Nuca' },
];
const folder = '/studies/sentinel/v6/';
const neutral = { yaw: 0, tilt: 0, zoom: 100 };
const initial = { clay: false, neck: false, playing: false };

function nearest(yaw: number) {
  return shots.reduce((a, b) => Math.abs(b.yaw - yaw) < Math.abs(a.yaw - yaw) ? b : a);
}

export default function Viewer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const studio = useRef<Studio | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'print'>('loading');
  const [angle, setAngle] = useState<Angle>(neutral);
  const [mode, setMode] = useState<Mode>(initial);
  const ready = phase === 'ready';
  const yaw = angle.yaw < -135 ? angle.yaw + 360 : angle.yaw;
  const shot = nearest(yaw);
  const print = folder + shot.yaw + '.webp';

  useEffect(() => {
    const target = canvas.current!;
    const controller = new AbortController();
    const { signal } = controller;
    function fallback() {
      if (signal.aborted) return;
      controller.abort();
      studio.current = null;
      setMode(initial);
      setAngle(neutral);
      setPhase('print');
    }
    target.addEventListener('webglcontextlost', fallback, { signal });
    async function load() {
      if (!window.WebGL2RenderingContext) return fallback();
      const [module, data] = await Promise.all([
        import('./studio'),
        fetch(folder + 'sentinel.glb', { signal }).then(r => {
          if (!r.ok) throw new Error('Asset unavailable');
          return r.arrayBuffer();
        }),
      ]);
      if (signal.aborted) return;
      const instance = await module.mount(target, data, signal, setAngle);
      if (signal.aborted) return;
      studio.current = instance;
      setPhase('ready');
    }
    load().catch(fallback);
    return () => {
      controller.abort();
      studio.current = null;
    };
  }, []);

  function update(next: Mode) {
    setMode(next);
    studio.current?.configure(next);
  }

  function select(degrees: number) {
    if (ready) studio.current?.view(degrees);
    else setAngle({ ...neutral, yaw: degrees });
  }

  const status = phase === 'loading' ? 'Cargando el modelo…' :
    phase === 'print' ? 'Sin 3D. Elegí una vista de Blender.' :
    'Arrastrá para girar. Doble clic para volver al frente.';

  return (
    <main lang="es" className={styles.room} data-phase={phase}>
      <header className={styles.header}>
        <Link href="/" aria-label="Volver al portfolio" prefetch={false}>
          <Image src="/brand/enn-cut.svg" width={55} height={22} alt="ENN" />
        </Link>
        <h1>Sentinel 04 <span>V6</span></h1>
        <Link href="/lab/sentinel/v4" prefetch={false}>Estudio V5 <span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></Link>
      </header>

      <div className={styles.stage}>
        {!ready && <Image src={print} alt={shot.name + ': cabeza de Sentinel, de cerámica, con dos ópticas de distinto tamaño.'}
          fill unoptimized loading="eager" draggable={false} />}
        <canvas ref={canvas} tabIndex={ready ? 0 : -1} aria-hidden={!ready}
          aria-label="Cabeza de Sentinel en 3D. Usá las flechas para girar, más o menos para el zoom e Inicio para centrar."
          aria-describedby="inspect-hint" />
      </div>

      <section className={styles.tools} aria-label="Inspección">
        <button disabled={!ready} aria-pressed={mode.clay}
          onClick={() => update({ ...mode, clay: !mode.clay })}>
          <span className={styles.swatch} aria-hidden="true" />Arcilla
        </button>
        <button disabled={!ready} aria-pressed={mode.neck}
          onClick={() => update({ ...mode, neck: !mode.neck, playing: false })}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
            <path d="M3 3l3 12m11-12-3 12M2 17h16M10 6v8" />
            <path d="M3 3l1.8 7.2M17 3l-1.8 7.2" strokeWidth="4" />
          </svg>Cuello
        </button>
        <button disabled={!ready} aria-pressed={mode.playing}
          onClick={() => update({ ...mode, neck: true, playing: !mode.playing })}>
          <span className={styles.play} aria-hidden="true" />{mode.playing ? 'Parar giro' : 'Probar giro'}
        </button>
      </section>

      <div className={styles.zoom} role="group" aria-label="Zoom">
        <button aria-label="Alejar" disabled={!ready || angle.zoom <= 80} onClick={() => studio.current?.zoomTo(angle.zoom / 1.25)}>−</button>
        <button aria-label="Restablecer zoom" disabled={!ready} onClick={() => studio.current?.zoomTo(100)}>{angle.zoom}%</button>
        <button aria-label="Acercar" disabled={!ready || angle.zoom >= 350} onClick={() => studio.current?.zoomTo(angle.zoom * 1.25)}>+</button>
      </div>

      <footer className={styles.footer}>
        <p id="inspect-hint" role="status">{status}</p>
        <div className={styles.views} role="group" aria-label="Vistas">
          {shots.map(({ yaw: degrees, label, name }) => (
            <button key={degrees} disabled={phase === 'loading'}
              aria-pressed={yaw === degrees && angle.tilt === 0}
              title={name} aria-label={name} onClick={() => select(degrees)}>
              {label}
            </button>
          ))}
        </div>
        <a className={styles.print} href={print} aria-label={'Abrir render: ' + shot.name}>
          Ver render <span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span>
        </a>
      </footer>
    </main>
  );
}
