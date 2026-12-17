'use client';
import { useEffect, useRef, useState } from 'react';
import type { LightmapController, LightmapMode } from '@/lib/lightmap-scene';

export default function LightmapStage({ mode, onStatus, label }: {
  mode: LightmapMode; onStatus: (s: 'loading' | 'ready' | 'fallback') => void; label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<LightmapController | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let disposed = false;
    const abort = new AbortController();
    const fail = () => { if (!disposed) { setReady(false); onStatus('fallback'); } };
    async function start() {
      try {
        const { createLightmapScene } = await import('@/lib/lightmap-scene');
        if (disposed || !canvas.current) return;
        const instance = await createLightmapScene(canvas.current, abort.signal, fail);
        if (disposed) { instance.dispose(); return; }
        controller.current = instance;
        setReady(true); onStatus('ready');
      } catch (error) { if (!disposed) { console.warn('Lightmap study unavailable:', error); fail(); } }
    }
    void start();
    return () => { disposed = true; abort.abort(); controller.current?.dispose(); controller.current = null; };
  }, [onStatus]);
  useEffect(() => { controller.current?.setMode(mode); }, [mode, ready]);
  return <div className={`knife-stage ${ready ? 'is-ready' : ''}`}>
    <canvas ref={canvas} aria-label={label} role="img" />
  </div>;
}
