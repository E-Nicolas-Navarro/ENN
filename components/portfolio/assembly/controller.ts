import { createStage, home, type View } from './stage';

export type Controller = Awaited<ReturnType<typeof connect>>;
type Nodes = Parameters<typeof createStage>[0] & {
  slider: HTMLInputElement;
  select: (chapter: number) => void;
  failure: () => void;
};

export async function connect(nodes: Nodes, abort: AbortController) {
  const { canvas, slider, select, failure } = nodes;
  const signal = abort.signal;
  const scene = await createStage(nodes, signal);
  if (signal.aborted) {
    scene.dispose();
    throw signal.reason;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const view: View = { ...home, ink: true, active: 0, stroke: reduced.matches ? 1 : 0, emphasis: .33 };
  let visible = false, firstVisit = true;
  let frame = 0, speed = 0, last = 0;
  let sweep: { start: number; from: number; to: number; ms: number } | null = null;
  let orient: { start: number; yaw: number; elevation: number } | null = null;
  const clamp = (x: number) => Math.min(1, Math.max(0,x));
  const tilt = (x: number) => Math.min(.47, Math.max(-.25,x));

  function request() {
    if (visible && !frame && !signal.aborted) frame = requestAnimationFrame(paint);
  }
  function paint(t: number) {
    frame = 0;
    const dt = Math.min(.05, (t-last) / 1000);
    last = t;
    if (sweep) {
      const f = reduced.matches ? 1 : clamp((t - sweep.start) / sweep.ms);
      view.stroke = sweep.from + f*(sweep.to - sweep.from);
      if (f >= 1) sweep = null;
    }
    if (orient) {
      const f = reduced.matches ? 1 : clamp((t - orient.start) / 440);
      const k = (1-f)**3;
      view.yaw = home.yaw + orient.yaw*k;
      view.elevation = home.elevation + orient.elevation*k;
      if (f >= 1) orient = null;
    }
    if (reduced.matches || Math.abs(speed) < .008) speed = 0;
    if (speed) {
      view.yaw += speed*dt;
      speed *= Math.exp(-9*dt);
    }
    const percent = Math.round(view.stroke*100);
    slider.value = String(percent);
    slider.setAttribute('aria-valuetext', percent === 0 ? 'Assembled' : percent === 100 ? 'Exploded' : percent + '% separated');
    slider.style.setProperty('--travel', percent+'%');
    try { scene.draw(view); } catch (e) {
      console.error(e);
      failure();
      return;
    }
    if (speed || orient || sweep) request();
  }

  function setStroke(value: number, play = false) {
    sweep = null;
    if (play && !reduced.matches && value !== view.stroke) {
      sweep = { start: performance.now(), from: view.stroke, to: value,
        ms: Math.max(230, 1280 * Math.abs(view.stroke - value)) };
    } else view.stroke = value;
    request();
  }

  function reset() {
    speed = 0;
    const delta = view.yaw - home.yaw;
    orient = { start: performance.now(), yaw: Math.atan2(Math.sin(delta),Math.cos(delta)),
      elevation: view.elevation - home.elevation };
    request();
  }

  // Keep the page vertically scrollable on touch screens. The rail owns
  // disassembly; dragging on the drawing orbits the same physical parts.
  let hand: { id: number; x: number; y: number; time: number; dragging: boolean; velocity: number } | null = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    speed = 0;
    orient = null;
    canvas.setPointerCapture(e.pointerId);
    hand = { id: e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp, dragging:false, velocity:0 };
  }, { signal });
  canvas.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.id) return;
    const dx = e.clientX - hand.x, dy = e.clientY - hand.y;
    if (!hand.dragging && Math.hypot(dx,dy) < 4) return;
    hand.dragging = true;
    const delta = -dx * 5 / canvas.clientWidth;
    view.yaw += delta;
    if (e.pointerType !== 'touch') view.elevation = tilt(view.elevation + dy * 2 / canvas.clientHeight);
    const velocity = delta * 1000 / Math.max(8, e.timeStamp - hand.time);
    hand.velocity = .45*hand.velocity + .55*velocity;
    hand.time = e.timeStamp;
    hand.x = e.clientX; hand.y = e.clientY;
    request();
  }, { signal });
  canvas.addEventListener('pointerup', e => {
    if (!hand || e.pointerId !== hand.id) return;
    if (hand.dragging) {
      if (e.timeStamp - hand.time < 70) speed = Math.max(-3, Math.min(3,hand.velocity));
    } else {
      const rect = canvas.getBoundingClientRect();
      const part = scene.pick(e.clientX - rect.left, e.clientY - rect.top);
      if (part !== undefined) select(part);
    }
    hand = null;
    request();
  }, { signal });
  canvas.addEventListener('lostpointercapture', () => { hand = null; }, { signal });
  canvas.addEventListener('keydown', e => {
    if (e.key === 'Home') { e.preventDefault(); reset(); return; }
    if (!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    speed = 0;
    orient = null;
    if (e.key === 'ArrowRight') view.yaw += Math.PI/12;
    if (e.key === 'ArrowLeft') view.yaw -= Math.PI/12;
    if (e.key === 'ArrowUp') view.elevation = tilt(view.elevation + .09);
    if (e.key === 'ArrowDown') view.elevation = tilt(view.elevation - .09);
    request();
  }, { signal });
  canvas.addEventListener('webglcontextlost', failure, { signal });
  reduced.addEventListener('change', request, { signal });
  slider.addEventListener('pointerdown', () => { sweep = null; }, { signal });
  slider.addEventListener('input', () => setStroke(slider.valueAsNumber/100), { signal });
  // Loading can happen just below the fold. Do not spend the opening
  // stroke out of sight, or run the render loop while the hero is visible.
  const entrance = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .16;
    if (visible && firstVisit) {
      firstVisit = false;
      if (!reduced.matches) sweep = { start: performance.now()+240, from:0, to:1, ms:1850 };
    }
    request();
  }, { threshold: .16 });
  const resize = new ResizeObserver(() => { scene.resize(); request(); });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    entrance.disconnect();
    resize.disconnect();
    scene.dispose();
  }, { once: true });
  resize.observe(canvas);
  scene.resize();
  scene.draw(view);
  entrance.observe(canvas);
  return {
    setStroke, reset,
    focus(chapter: number) {
      view.active = chapter;
      view.emphasis = 1;
      request();
    },
    style(ink: boolean) { view.ink = ink; request(); },
  };
}
