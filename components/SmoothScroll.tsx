'use client';
import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { setLenis } from '@/lib/scroll';

// Smooth wheel scrolling for the homepage. Skipped entirely when the visitor
// asks for reduced motion, so the page keeps native, instant scrolling.
export default function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lenis: Lenis | null = null;
    const sync = () => {
      lenis?.destroy();
      lenis = reduced.matches ? null : new Lenis({ autoRaf: true, anchors: true });
      setLenis(lenis);
    };
    sync();
    reduced.addEventListener('change', sync);
    return () => { reduced.removeEventListener('change', sync); lenis?.destroy(); setLenis(null); };
  }, []);
  return null;
}
