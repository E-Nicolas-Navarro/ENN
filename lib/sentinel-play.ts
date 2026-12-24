import type { Camera, Vector4 } from 'three';
import type { createCords } from './sentinel-cords';
import type { Temper } from './sentinel-temper';

type Client = { clientX: number; clientY: number };
type Play = {
  canvas: HTMLCanvasElement; overlay: HTMLCanvasElement; signal: AbortSignal;
  temper: Temper; cords: ReturnType<typeof createCords>;
  camera: Camera; primary: Vector4; secondary: Vector4;
  locate: (point: Client) => { x: number; y: number; height: number; aspect: number };
  ready: () => boolean;
};

// What the pointer does around the portrait, beyond a click: how it moves,
// the drawstrings it can pull and the links it is about to open. The stage
// button keeps its own aim, focus and press handlers.
export function createPlay({ canvas, overlay, signal, temper, cords, camera, primary, secondary, locate, ready }: Play) {
  const stage = canvas.parentElement!, hero = canvas.closest('section')!;
  let hand: { id: number; x: number; y: number; moved: boolean } | null = null;
  let swallow = false;

  function reach(e: PointerEvent) {
    const p = locate(e), pixels = e.pointerType === 'touch' ? 26 : 17;
    const x = 2 * p.x - 1, y = 2 * p.y - 1;
    return { x, y, hit: ready() ? cords.pick(camera, x, y, 2 * pixels / p.height, p.aspect) : null };
  }

  function letGo() {
    if (!hand) return;
    const { moved } = hand, pull = cords.pull;
    hand = null;
    cords.drop();
    stage.style.cursor = '';
    if (moved && pull && pull.amount > .2) temper.touch({ zone: 'hood', x: 0, y: 0, side: pull.side, snap: pull.amount });
  }

  stage.addEventListener('pointerdown', e => {
    swallow = false;
    if (!e.isPrimary || e.button !== 0) return;
    const { x, y, hit } = reach(e);
    if (!hit) return;
    hand = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    cords.grab(camera, hit, x, y);
    stage.setPointerCapture(e.pointerId);
    stage.style.cursor = 'grabbing';
  }, { signal });
  stage.addEventListener('pointermove', e => {
    if (hand) {
      if (e.pointerId !== hand.id) return;
      if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) > 4) hand.moved = swallow = true;
      const p = locate(e);
      return cords.drag(2 * p.x - 1, 2 * p.y - 1);
    }
    if (e.pointerType === 'touch') return;
    stage.style.cursor = reach(e).hit ? 'grab' : '';
    if (!ready()) return temper.leave();
    const p = locate(e);
    const dx = (p.x - (primary.z + secondary.z) / 2) * p.aspect, dy = p.y - (primary.w + secondary.w) / 2;
    temper.sense(p.x * p.aspect, p.y, Math.hypot(dx, dy) < .3, dx < 0 ? -1 : 1);
  }, { signal });
  stage.addEventListener('pointerleave', () => temper.leave(), { signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stage.addEventListener(type, e => { if (e.pointerId === hand?.id) letGo(); }, { signal });
  }
  // A finger on a drawstring pulls it. Anywhere else it still scrolls.
  stage.addEventListener('touchstart', e => {
    if (hand && e.cancelable && e.touches.length === 1) e.preventDefault();
  }, { signal, passive: false });
  // The end of a pull is not a press on whatever lies under the pointer.
  stage.addEventListener('click', e => {
    if (swallow && e.detail) e.stopImmediatePropagation();
    swallow = false;
  }, { signal, capture: true });

  // Links live in the hero and in the header above it. The hero copy is
  // mounted again on every replay, so listen from outside.
  let link: Element | null = null;
  function look(target: EventTarget | null) {
    const next = target instanceof Element ? target.closest('a') : null;
    if (next === link) return;
    link = next;
    if (!next || !ready()) return temper.watch(null);
    // Same axes as the stage's own aim: zero is straight over the portrait.
    const box = next.getBoundingClientRect(), bounds = stage.getBoundingClientRect();
    const middle = bounds.right - overlay.clientWidth / 2, dx = box.left + box.width / 2 - middle;
    temper.watch({
      x: 1.25 * dx / (dx < 0 ? middle - bounds.left : bounds.right - middle),
      y: 1 - 2 * (box.top + box.height / 2 - bounds.top) / bounds.height,
    });
  }
  for (const area of [hero, document.querySelector('.header')]) {
    area?.addEventListener('pointerover', e => {
      if ((e as PointerEvent).pointerType !== 'touch') look(e.target);
    }, { signal });
    area?.addEventListener('pointerleave', () => look(null), { signal });
    area?.addEventListener('focusin', e => {
      if ((e.target as Element).matches(':focus-visible')) look(e.target);
    }, { signal });
    area?.addEventListener('focusout', () => look(null), { signal });
  }
}
