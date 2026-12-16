'use client';
import { useEffect } from 'react';
import { heroDepth } from '@/lib/hero-depth';

// The copy leaves faster than the page. The robot lags behind it while
// the camera pushes in (lib/sentinel-field.ts).
//
// One number drives it all: --depth on the section (0 at rest, 1 once the
// hero has scrolled away), read by globals.css and by the render loop. Lenis
// moves the native scroll position, so a scroll listener sees its smoothing.
export default function HeroDepth() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('.identity-hero');
    if (!hero) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    const update = () => {
      raf = 0;
      const depth = reduced.matches ? 0
        : Math.min(1, Math.max(0, window.scrollY / Math.max(1, hero.offsetTop + hero.offsetHeight)));
      if (depth === heroDepth.value) return;
      heroDepth.value = depth;
      hero.style.setProperty('--depth', depth.toFixed(4));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduced.addEventListener('change', schedule);
    update();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduced.removeEventListener('change', schedule);
      heroDepth.value = 0;
    };
  }, []);
  return null;
}
