type Point = Pick<Touch, 'clientX' | 'clientY'>;
type Step = Point & { dx: number; dy: number; dt: number };
type Controls = {
  start?: (point: Point) => void;
  move: (step: Step) => void;
  release?: (idleMs: number) => void;
  tap?: (point: Point) => void;
  touchOnly?: boolean;
};

// Pointer moves give fine control even before the browser's first touchmove.
// Once native scrolling cancels the pointer, passive touch events still reach
// the original target. Follow the same finger, never both streams at once.
export function bindSceneDrag(node: HTMLElement, signal: AbortSignal, controls: Controls) {
  const options = { signal, passive: true };
  let hand: {
    pointer?: number; finger?: number; touch: boolean;
    x: number; y: number; time: number;
    phase: 'tap' | 'pan' | 'drag';
  } | null = null;

  function begin(p: Point, time: number, touch: boolean, pointer?: number) {
    hand = { pointer, touch, x: p.clientX, y: p.clientY, time, phase: 'tap' };
    controls.start?.(p);
    return hand;
  }

  function move({ clientX, clientY }: Point, time: number) {
    if (!hand) return;
    const dx = clientX - hand.x, dy = clientY - hand.y;
    if (!dx && !dy) return;
    if (hand.phase !== 'drag' && Math.hypot(dx, dy) < 4) return;
    const dt = time - hand.time;
    hand.x = clientX;
    hand.y = clientY;
    hand.time = time;

    // Only the latest segment determines intent. Rebase while scrolling so
    // the first horizontal movement resumes here, not at the touch origin.
    const panY = hand.touch && !node.ownerDocument.fullscreenElement;
    if (panY && Math.abs(dy) >= 2 * Math.abs(dx)) {
      hand.phase = 'pan';
      return;
    }
    hand.phase = 'drag';
    controls.move({ clientX, clientY, dx, dy: panY ? 0 : dy, dt });
  }

  function end(p: Point, time: number) {
    // Some browsers only report the last few pixels on touchend.
    if (hand && (p.clientX !== hand.x || p.clientY !== hand.y)) move(p, time);
    const last = hand;
    hand = null;
    if (last?.phase === 'drag') controls.release?.(time - last.time);
    if (last?.phase === 'tap') controls.tap?.(p);
  }

  node.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { hand = null; return; }
    const finger = e.touches[0];
    const contact = hand?.touch && hand.finger === undefined ? hand : begin(finger, e.timeStamp, true);
    contact.finger = finger.identifier;
  }, options);
  node.addEventListener('touchmove', e => {
    if (!hand?.touch) return;
    const finger = e.touches[0];
    if (e.touches.length !== 1 || finger.identifier !== hand.finger) { hand = null; return; }
    if (hand.pointer === undefined) move(finger, e.timeStamp);
  }, options);
  node.addEventListener('touchend', e => {
    if (!hand?.touch) return;
    const finger = e.changedTouches[0];
    if (!e.touches.length && finger.identifier === hand.finger) end(finger, e.timeStamp);
    else hand = null;
  }, options);
  node.addEventListener('touchcancel', () => { if (hand?.touch) hand = null; }, options);

  // Mouse and pen retain two-axis orbit and capture outside the canvas.
  node.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || hand) return;
    const touch = e.pointerType === 'touch';
    if (controls.touchOnly && !touch) return;
    if (!touch) node.setPointerCapture(e.pointerId);
    begin(e, e.timeStamp, touch, e.pointerId);
  }, options);
  node.addEventListener('pointermove', e => {
    if (hand?.pointer === e.pointerId) move(e, e.timeStamp);
  }, options);
  node.addEventListener('pointerup', e => {
    if (hand?.pointer === e.pointerId) end(e, e.timeStamp);
  }, options);
  function cancel(e: PointerEvent) {
    if (hand?.pointer !== e.pointerId) return;
    if (hand.finger !== undefined) hand.pointer = undefined;
    else hand = null;
  }
  node.addEventListener('pointercancel', cancel, options);
  node.addEventListener('lostpointercapture', cancel, options);
}
