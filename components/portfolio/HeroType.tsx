'use client';
import { type CSSProperties, useEffect, useRef, useState } from 'react';

// Deterministic jitter so server and client agree on every delay.
const jitter = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Glyphs that switch on one block at a time, like a HUD drawing its type. */
export function Glyphs({ text, from = 0, total = 20 }: { text: string; from?: number; total?: number }) {
  return <>{[...text].map((char, k) => {
    const i = from + k;
    if (char === ' ') return ' ';
    // Mostly left to right, finished before the recognition flare (1.12s).
    const delay = .1 + (i / total) * .62 + jitter(i) * .14;
    return <span key={k} className="glyph" style={{ '--d': `${delay.toFixed(3)}s` } as CSSProperties}>{char}</span>;
  })}</>;
}

const NOISE = '▮▯▪/\\_-=+<>:01';

/** Mono text that decodes from noise, starting `delay` seconds after `play`. */
export function Decode({ text, play, delay = 0, duration = .5 }: { text: string; play: boolean; delay?: number; duration?: number }) {
  const [shown, setShown] = useState(text);
  const decoded = useRef(false);
  useEffect(() => {
    // Decode once per intro; a later language switch simply shows the text.
    if (!play || decoded.current) return setShown(text);
    decoded.current = true;
    let raf = 0, finished = false;
    const start = performance.now() + delay * 1000;
    const chars = [...text];
    function frame(now: number) {
      const t = (now - start) / 1000;
      if (t >= duration) { finished = true; return setShown(text); }
      setShown(chars.map((c, i) => {
        if (c === ' ') return c;
        const at = (i / chars.length) * duration * .75 + jitter(i) * duration * .25;
        if (t < at - .18) return '\u00a0';
        return t >= at ? c : NOISE[Math.floor(Math.random() * NOISE.length)];
      }).join(''));
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      if (!finished) decoded.current = false;
    };
  }, [play, text, delay, duration]);
  if (!play) return <span>{text}</span>;
  return <><span className="sr-only">{text}</span><span aria-hidden="true">{shown}</span></>;
}
