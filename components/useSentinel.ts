import { useEffect, useRef, useState } from 'react';
import { isDataSaving, watchDataSaving } from '@/lib/data-saving';
import { loadPortrait } from '@/lib/sentinel-model';
import type { HeroTake } from '@/lib/sentinel-lens/shot';
import type { SentinelScene } from '@/lib/sentinel-scene';
import type { NeuralHood } from '@/lib/sentinel-nedo';

type Scene = SentinelScene & {
  replay?: (take: HeroTake) => void;
  pulse?: (event: MouseEvent) => void;
};

export function useSentinel(active: boolean, presentation: 'hero' | 'study' = 'study') {
  const canvas = useRef<HTMLCanvasElement>(null);
  const guides = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(true);
  const [wind, setWind] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scene, setScene] = useState<Scene | null>(null);
  const [requestNeural, setRequestNeural] = useState(false);
  const solver = useRef<NeuralHood | null>(null);
  const [neuralState, setNeuralState] = useState<'off' | 'pending' | 'on' | 'unavailable'>('off');
  // Lets the hero copy share the portrait's clock: 'play' fires on the
  // same frame the intro starts, 'static' when there is no intro to follow.
  const [intro, setIntro] = useState<'pending' | 'play' | 'static'>('pending');

  useEffect(() => {
    if (presentation !== 'hero') return;
    // Allow the comparison's lettering to play even on a slow GPU.
    const late = setTimeout(() => setIntro(i => i === 'pending' ? 'play' : i), 2400);
    return () => clearTimeout(late);
  }, [presentation]);

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const saving = isDataSaving();
      setPaused(reduced.matches || saving);
      if (reduced.matches || saving) setIntro('static');
      if (saving) setStarted(false); // Abort a pending download as well.
    };
    update();
    const unwatch = watchDataSaving(update);
    reduced.addEventListener('change', update);
    return () => {
      unwatch();
      reduced.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    if (!active || !canvas.current) return;
    let inside = false;
    const check = () => setVisible(inside && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inside = entry.isIntersecting; check(); });
    observer.observe(canvas.current);
    document.addEventListener('visibilitychange', check);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', check);
      setVisible(false);
      setStarted(false);
    };
  }, [active]);

  useEffect(() => {
    // Explicit inspection may load a still mesh without opting into motion.
    if (visible && (!paused || wireframe)) setStarted(true);
  }, [paused, visible, wireframe]);

  useEffect(() => {
    if (active && !failed) scene?.setWireframe(wireframe);
  }, [active, failed, scene, wireframe]);

  useEffect(() => {
    const target = canvas.current;
    if (!target || !started || !active || failed) return;
    const abort = new AbortController();
    let instance: Scene | undefined;
    function fail() {
      if (abort.signal.aborted) return;
      setFailed(true);
      setIntro(i => i === 'pending' ? 'static' : i);
    }
    let width = 0, height = 0;
    function resize() {
      if (!target || !instance) return;
      // ResizeObserver also reports the initial size right after observe().
      if (width === target.clientWidth && height === target.clientHeight) return;
      width = target.clientWidth;
      height = target.clientHeight;
      instance.resize();
      instance.draw(0);
    }
    const observer = new ResizeObserver(resize);
    target.addEventListener('webglcontextlost', fail);
    async function start(node: HTMLCanvasElement) {
      try {
        if (presentation === 'hero') {
          if (isDataSaving()) return;
          instance = await loadPortrait(node, abort.signal, guides.current);
        } else {
          const { createSentinel } = await import('@/lib/sentinel-scene');
          if (abort.signal.aborted) return;
          instance = await createSentinel(node, abort.signal, guides.current);
        }
        if (abort.signal.aborted) return instance.dispose();
        if (presentation === 'hero') {
          const reduced = matchMedia('(prefers-reduced-motion: reduce)');
          const still = reduced.matches || isDataSaving();
          if (!still) instance.startIntro('boot');
          setIntro(still ? 'static' : 'play');
          // Changing the system setting should leave a finished portrait,
          // unlike a manual pause, which holds the exact frame.
          reduced.addEventListener('change', e => {
            if (e.matches) instance?.finishIntro();
          }, { signal: abort.signal });
        }
        resize();
        observer.observe(node);
        setScene(instance);
      } catch (error) {
        if (!abort.signal.aborted) console.warn('Sentinel: still preview', error);
        fail();
      }
    }
    void start(target);
    return () => {
      abort.abort();
      observer.disconnect();
      target.removeEventListener('webglcontextlost', fail);
      instance?.dispose();
      setScene(null);
    };
  }, [started, active, failed, presentation]);

  useEffect(() => {
    if (!scene || !requestNeural || !active) return;
    if (!('gpu' in navigator)) {
      setNeuralState('unavailable');
      setRequestNeural(false);
      return;
    }
    const abort = new AbortController();
    let instance: NeuralHood | undefined;
    setNeuralState('pending');
    async function start() {
      try {
        const { createNeuralHood } = await import('@/lib/sentinel-nedo');
        if (abort.signal.aborted) return;
        instance = await createNeuralHood(abort.signal, presentation === 'hero');
        if (abort.signal.aborted) return instance.dispose();
        solver.current = instance;
      } catch (error) {
        if (!abort.signal.aborted) {
          if (!(error instanceof Error && error.name === 'WebGPUUnavailableError')) {
            console.warn('Sentinel: lightweight fabric', error);
          }
          setNeuralState('unavailable');
          setRequestNeural(false);
        }
      }
    }
    void start();
    return () => {
      abort.abort();
      // Detach synchronously: an already scheduled frame must not advance
      // a disposed WebGPU world while React commits the new control state.
      solver.current = null;
      instance?.dispose();
    };
  }, [active, requestNeural, scene, presentation]);

  useEffect(() => {
    if (!scene || !active || !visible || paused || failed) return;
    const stage = scene;
    stage.motion.wind = wind;
    let raf: number, last = performance.now(), firstSnapshot = true;
    function tick(now: number) {
      const dt = Math.max(0, Math.min(.1, (now - last) / 1000));
      last = now;
      let offsets = null;
      if (requestNeural && solver.current && dt > 0) {
        try {
          offsets = solver.current.step(dt, wind, stage.motion.yaw.velocity);
          if (offsets && firstSnapshot) { setNeuralState('on'); firstSnapshot = false; }
        } catch (error) {
          console.warn('Sentinel: lightweight fabric', error);
          setNeuralState('unavailable');
          setRequestNeural(false);
        }
      }
      stage.draw(dt, offsets);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, scene, visible, paused, failed, requestNeural, wind]);

  return {
    canvas, guides, motion: scene?.motion, failed, wind, paused, neuralState, intro,
    replay: !paused && !failed ? scene?.replay : undefined,
    pulse: !paused && !failed ? scene?.pulse : undefined,
    wireframe, triangleCount: scene?.triangleCount,
    toggleWireframe: () => setWireframe(value => !value),
    togglePause: () => setPaused(p => !p),
    toggleWind: () => setWind(w => !w),
    toggleNeural: () => {
      setNeuralState(requestNeural ? 'off' : 'pending');
      setRequestNeural(!requestNeural);
    },
  };
}
