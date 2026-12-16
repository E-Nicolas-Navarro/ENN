'use client';
import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { setLenis } from '@/lib/scroll';

// Smooth wheel scrolling for the homepage. Skipped entirely when the visitor
// asks for reduced motion, so the page keeps native, instant scrolling.
// Menu jumps travel the page: ease-in-out reads as moving between places,
// rather than an ease-out that rushes off and then crawls into the section.
const inOut = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export default function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lenis: Lenis | null = null;
    const sync = () => {
      lenis?.destroy();
      lenis = reduced.matches ? null : new Lenis({ autoRaf: true, anchors: { duration: 1.1, easing: inOut } });
      setLenis(lenis);
    };
    sync();
    reduced.addEventListener('change', sync);
    return () => { reduced.removeEventListener('change', sync); lenis?.destroy(); setLenis(null); };
  }, []);
  return null;
}
