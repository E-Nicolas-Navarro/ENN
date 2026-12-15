import type Lenis from 'lenis';

// The homepage's Lenis instance, if smooth scrolling is on. Instant jumps must
// go through it: a native scroll alone gets pulled back to Lenis's last target.
let lenis: Lenis | null = null;
export function setLenis(instance: Lenis | null) { lenis = instance; }

export function jumpBy(delta: number) {
  if (!lenis) return window.scrollBy({ top: delta, behavior: 'instant' });
  lenis.resize(); // the document height may have just changed
  lenis.scrollTo(window.scrollY + delta, { immediate: true, force: true });
}
