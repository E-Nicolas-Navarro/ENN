'use client';
import { useEffect, useRef } from 'react';
import { sentinelEye } from '@/lib/sentinel-eye';
import { portraitCrop } from '@/lib/hero-portrait';

// A tracking block in the portrait's registration language
// (lib/sentinel-guides.ts). It follows the mouse across the hero and, when
// the pointer leaves, settles back on the robot's live lens
// (lib/sentinel-eye.ts). While the two are apart, a dotted sight line joins
// them: the robot turns towards the pointer and the line shows what it is
// looking at.
//
// Kept light on purpose: a faint X/Y crosshair, a small square with two
// rings (the outer one turning) and a normalized readout. At rest, with the
// point on the lens, nothing is drawn. A 2D canvas behind the copy.

const INK = '255 245 234'; // #fff5ea
// Fallback lens position in the 4:5 render (800 × 1000 units), before the
// first live frame or for the static poster.
const EYE = { x: 448 / 800, y: 352 / 1000 };

export default function HeroPerspective({ intro }: { intro: 'pending' | 'play' | 'static' }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<number | null>(null);

  useEffect(() => {
    // Arrive after the intro copy and most of the trailing grains.
    if (intro === 'play' && shown.current === null) shown.current = performance.now() + 2600;
    if (intro === 'static' && shown.current === null) shown.current = performance.now();
  }, [intro]);

  useEffect(() => {
    const node = canvas.current;
    const section = node?.parentElement;
    const ctx = node?.getContext('2d');
    if (!node || !section || !ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const font = getComputedStyle(section).getPropertyValue('--mono') || 'monospace';

    let width = 0, height = 0, dpr = 1;
    const eye = { x: 0, y: 0 };
    const crop = { x: 0, y: 0, w: 0, h: 0 };
    const vp = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let pointer = false, placed = false;
    let raf = 0, last = 0, visible = true, spin = 0;

    function measure() {
      // The canvas, not the section: it moves with the portrait on scroll.
      const box = node!.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      width = box.width; height = box.height;
      node!.width = Math.round(width * dpr);
      node!.height = Math.round(height * dpr);
      // Map the eye through the portrait's CSS crop (object-fit: cover).
      const art = section!.querySelector<HTMLElement>('.hero-sentinel img');
      const r = art?.getBoundingClientRect();
      if (r && r.width) {
        Object.assign(crop, portraitCrop(width, r.height, r.width, getComputedStyle(art!).objectPosition));
        crop.y += r.top - box.top;
      } else {
        crop.w = 0;
      }
      locate();
      if (!pointer) { target.x = eye.x; target.y = eye.y; }
      if (!placed) { vp.x = eye.x; vp.y = eye.y; placed = true; }
    }

    // Where the lens is on the hero right now.
    function locate() {
      if (!crop.w) { eye.x = width * .74; eye.y = height * .36; return; }
      const live = Number.isFinite(sentinelEye.x);
      eye.x = crop.x + (live ? sentinelEye.x / 800 : EYE.x) * crop.w;
      eye.y = crop.y + (live ? sentinelEye.y / 1000 : EYE.y) * crop.h;
    }

    function line(x1: number, y1: number, x2: number, y2: number) {
      ctx!.moveTo(x1, y1); ctx!.lineTo(x2, y2);
    }

    function draw(fade: number) {
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);
      if (fade <= 0) return;
      ctx!.font = `500 10px ${font}`;
      ctx!.textBaseline = 'top';
      const { x, y } = vp;
      // Everything hangs off the gaze: at rest (point on the lens) the hero
      // stays clean; as the pointer pulls away, the point and its sight line
      // come up together.
      const dx = x - eye.x, dy = y - eye.y, gap = Math.hypot(dx, dy);
      const sight = Math.min(1, Math.max(0, (gap - 30) / 90)) * fade;
      if (sight <= 0) return;
      ctx!.lineWidth = 1;

      // Faint full-bleed crosshair through the point.
      ctx!.beginPath();
      ctx!.strokeStyle = `rgb(${INK} / ${.1 * sight})`;
      line(0, Math.round(y) + .5, width, Math.round(y) + .5);
      line(Math.round(x) + .5, 0, Math.round(x) + .5, height);
      ctx!.stroke();

      // The point: square, outer bracket and readout.
      ctx!.fillStyle = `rgb(${INK} / ${.9 * sight})`;
      ctx!.fillRect(x - 1.4, y - 1.4, 2.8, 2.8);
      ctx!.strokeStyle = `rgb(${INK} / ${.6 * sight})`;
      ctx!.strokeRect(Math.round(x) - 7.5, Math.round(y) - 7.5, 15, 15);
      // Two rings: a fine inner circle and an outer one broken into arcs
      // that turn slowly, as a lens ring would.
      ctx!.strokeStyle = `rgb(${INK} / ${.35 * sight})`;
      ctx!.beginPath();
      ctx!.arc(x, y, 24, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.strokeStyle = `rgb(${INK} / ${.5 * sight})`;
      ctx!.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = spin + i * Math.PI * 2 / 3;
        ctx!.moveTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40);
        ctx!.arc(x, y, 40, a, a + Math.PI * .42);
      }
      ctx!.stroke();
      ctx!.font = `500 10px ${font}`;
      ctx!.textBaseline = 'top';
      ctx!.fillStyle = `rgb(${INK} / ${.72 * sight})`;
      const label = `${(x / width).toFixed(4)}  ${(y / height).toFixed(4)}`;
      const flip = x > width - 140;
      ctx!.textAlign = flip ? 'right' : 'left';
      ctx!.fillText(label, x + (flip ? -14 : 14), y + 10);
      ctx!.textAlign = 'left';

      // Sight line from the lens to the point.
      {
        const ux = dx / gap, uy = dy / gap;
        ctx!.strokeStyle = `rgb(${INK} / ${.55 * sight})`;
        ctx!.setLineDash([2, 4]);
        ctx!.beginPath();
        line(eye.x + ux * 12, eye.y + uy * 12, x - ux * 10, y - uy * 10);
        ctx!.stroke();
        ctx!.setLineDash([]);
        // Lens bracket, as the registration guides frame it.
        ctx!.strokeStyle = `rgb(${INK} / ${.7 * sight})`;
        ctx!.beginPath();
        const e = 9, c = 4;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          line(eye.x + sx * e, eye.y + sy * e, eye.x + sx * (e - c), eye.y + sy * e);
          line(eye.x + sx * e, eye.y + sy * e, eye.x + sx * e, eye.y + sy * (e - c));
        }
        ctx!.stroke();
        // Distance at the midpoint, in units of the hero's width.
        ctx!.fillStyle = `rgb(${INK} / ${.6 * sight})`;
        ctx!.textAlign = 'center';
        ctx!.fillText((gap / width).toFixed(4), (x + eye.x) / 2, (y + eye.y) / 2 + 6);
        ctx!.textAlign = 'left';
      }
    }

    function frame(now: number) {
      raf = 0;
      const dt = Math.min(.05, last ? (now - last) / 1000 : 0);
      last = now;
      const start = shown.current;
      const fade = start === null ? 0 : Math.min(1, Math.max(0, (now - start) / 900));
      const still = reduced.matches;
      locate();
      if (!pointer) { target.x = eye.x; target.y = eye.y; }
      if (still) {
        vp.x = eye.x; vp.y = eye.y;
      } else {
        // Critically damped follow: quick to start, soft to land.
        const k = 1 - Math.exp(-dt * (pointer ? 7 : 3.2));
        vp.x += (target.x - vp.x) * k;
        vp.y += (target.y - vp.y) * k;
        spin += dt * .35;
      }
      draw(fade);
      // Run while fading in, following, or tracking the turning head.
      const settled = Math.hypot(target.x - vp.x, target.y - vp.y) < .3;
      // Keep drawing while the point is out: it tracks the turning head and
      // its outer ring turns.
      if (visible && (fade < 1 || !settled || (!still && pointer))) raf = requestAnimationFrame(frame);
    }

    const wake = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const box = node.getBoundingClientRect();
      pointer = true;
      target.x = e.clientX - box.left;
      target.y = e.clientY - box.top;
      wake();
    };
    const leave = () => { pointer = false; target.x = eye.x; target.y = eye.y; wake(); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
    const ro = new ResizeObserver(() => { measure(); wake(); });
    section.addEventListener('pointermove', move);
    section.addEventListener('pointerleave', leave);
    reduced.addEventListener('change', wake);
    io.observe(section);
    ro.observe(section);
    // The portrait's crop settles after layout; re-measure once it has.
    const settle = setTimeout(() => { measure(); wake(); }, 600);
    measure();
    wake();
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      io.disconnect();
      ro.disconnect();
      section.removeEventListener('pointermove', move);
      section.removeEventListener('pointerleave', leave);
      reduced.removeEventListener('change', wake);
    };
  }, []);

  return <canvas ref={canvas} className="hero-perspective" aria-hidden="true" />;
}
