'use client';
import { useEffect, useRef, useState } from 'react';
import type { KnifeController } from '@/lib/knife-scene';
export default function KnifeStage({ wireframe, replay, onStatus, label }: {
  wireframe: boolean; replay: number; onStatus: (s: 'loading' | 'ready' | 'fallback') => void; label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<KnifeController | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let disposed = false;
    const abort = new AbortController();
    const fail = () => { if (!disposed) { setReady(false); onStatus('fallback'); } };
    async function start() {
      try {
        const { createKnifeScene } = await import('@/lib/knife-scene');
        if (disposed || !canvas.current) return;
        const instance = await createKnifeScene(canvas.current, abort.signal, fail);
        if (disposed) { instance.dispose(); return; }
        controller.current = instance;
        setReady(true); onStatus('ready');
      } catch (error) { if (!disposed) { console.warn('Knife preview unavailable:', error); fail(); } }
    }
    void start();
    return () => { disposed = true; abort.abort(); controller.current?.dispose(); controller.current = null; };
  }, [onStatus]);
  useEffect(() => { controller.current?.setWireframe(wireframe); }, [wireframe, ready]);
  useEffect(() => { if (replay) controller.current?.replay(); }, [replay]);
  return <div className={`knife-stage ${ready ? 'is-ready' : ''}`}>
    <img className="knife-poster" src="/models/knife-poster.png" width="1200" height="900" alt={label} fetchPriority="high" />
    <canvas ref={canvas} aria-label={label} role="img" />
  </div>;
}
