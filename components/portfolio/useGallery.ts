import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

type Drag = {
  id: number; start: number; y: number; base: number; width: number; origin: number;
  horizontal: boolean; previous: number; time: number; speed: number;
};

const clamp = (n: number, last: number) => Math.max(0, Math.min(last, n));
const translate = (x: number) => `translate3d(${x}px,0,0)`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sample the kit's unit-mass spring (k=620, damping=48) for the compositor.
// The first frame inherits both the position and the speed of the pointer.
function settle(distance: number, velocity: number) {
  const w = Math.sqrt(620 - 24 ** 2);
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 60;
    const x = Math.exp(-24 * t) * (distance * Math.cos(w*t) + (velocity + 24*distance) / w * Math.sin(w*t));
    return { translate: `${i === 20 ? 0 : x}px` };
  });
}

export function useGallery(index: number, last: number, select: (index: number) => void) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  // A re-grab starts at the visible frame, not at the pending destination.
  function stop(node: HTMLDivElement) {
    const style = getComputedStyle(node);
    const x = new DOMMatrixReadOnly(style.transform).m41 + (parseFloat(style.translate) || 0);
    node.getAnimations().forEach(a => a.cancel());
    return x;
  }

  function go(target: number, animate = false, velocity?: number) {
    const node = track.current;
    if (!node) return;
    const next = clamp(target, last);
    const offset = stop(node) + next * node.clientWidth;
    drag.current = null;
    node.style.transform = `translate3d(${-100 * next}%,0,0)`;
    select(next);
    if (!animate || reduced() || Math.abs(offset) < .5) return;
    if (velocity === undefined) {
      node.animate([{ translate: offset + 'px' }, { translate: '0px' }], { duration: 250, easing: 'cubic-bezier(.23,1,.32,1)' });
    } else {
      node.animate(settle(offset, velocity), { duration: 1000 / 3 });
    }
  }

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const reset = () => {
      drag.current = null;
      node.getAnimations().forEach(a => a.cancel());
      node.style.transform = `translate3d(${-100 * index}%,0,0)`;
    };
    // A native fling can swallow the next tap on an arrow. Only claim
    // single-finger swipes once the gallery has locked to the horizontal axis.
    const onTouchMove = (e: TouchEvent) => {
      if (drag.current?.horizontal && e.touches.length === 1 && e.cancelable) e.preventDefault();
    };
    node.addEventListener('touchmove', onTouchMove, { passive: false });
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    preference.addEventListener('change', reset);
    window.addEventListener('blur', reset);
    window.addEventListener('resize', reset);
    return () => {
      node.removeEventListener('touchmove', onTouchMove);
      preference.removeEventListener('change', reset);
      window.removeEventListener('blur', reset);
      window.removeEventListener('resize', reset);
    };
  }, [index]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current || !track.current) return;
    const width = e.currentTarget.clientWidth;
    const base = stop(track.current);
    track.current.style.transform = translate(base);
    drag.current = { id: e.pointerId, start: e.clientX, y: e.clientY, base, width,
      origin: clamp(Math.round(-base / width), last), horizontal: false,
      previous: e.clientX, time: e.timeStamp, speed: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !track.current) return;
    const dx = e.clientX - d.start, dy = e.clientY - d.y;
    if (!d.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        e.currentTarget.releasePointerCapture(d.id);
        go(d.origin);
        return;
      }
      d.horizontal = true;
    }
    const dt = e.timeStamp - d.time;
    if (dt > 0) {
      d.speed = (e.clientX - d.previous) * 1000 / dt;
      d.previous = e.clientX;
      d.time = e.timeStamp;
    }
    const raw = d.base + dx;
    const bound = -clamp(-raw, last * d.width);
    track.current.style.transform = translate(bound + .2 * (raw - bound));
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.horizontal) return go(index, true);
    const dx = e.clientX - d.start;
    const speed = e.timeStamp - d.time < 80 ? Math.max(-2400, Math.min(2400, d.speed)) : 0;
    const flick = !reduced() && Math.abs(speed) >= 500 && Math.abs(dx) >= 16;
    const distance = d.base + dx + d.origin * d.width;
    const step = flick ? Math.sign(speed) : Math.abs(distance) >= .4 * d.width ? Math.sign(distance) : 0;
    go(d.origin - step, true, speed);
  }

  function cancel(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d?.id === e.pointerId) go(d.origin, true, 0);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    go(keys[e.key]);
  }

  return { track, go, events: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel, onLostPointerCapture: cancel, onKeyDown } };
}
