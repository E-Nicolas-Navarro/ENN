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

// The site's ease-out (--out: cubic-bezier(.23, 1, .32, 1)) as a quint.
const out = (t: number) => 1 - Math.pow(1 - t, 5);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Scroll by `delta` with a short ease-out glide; instant without Lenis or with reduced motion. */
export function glideBy(delta: number) {
  if (Math.abs(delta) < 1) return;
  if (!lenis || reduced()) return jumpBy(delta);
  lenis.resize();
  // Longer trips take a little longer, within a tight range.
  const duration = Math.min(.62, Math.max(.36, Math.abs(delta) / 1500));
  lenis.scrollTo(window.scrollY + delta, { duration, easing: out, force: true });
}
