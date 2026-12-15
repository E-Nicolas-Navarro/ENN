'use client';
import { useEffect, useRef } from 'react';
/** Muted loop that only plays while on screen and never autoplays for reduced motion. */
export default function FeatureVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current; if (!el) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !reduced.matches) void el.play().catch(() => {}); else el.pause();
    }, { threshold: .25 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <video ref={video} src={src} poster={poster} muted loop playsInline preload="metadata" aria-label={label} controls={false} width="1600" height="676" />;
}
