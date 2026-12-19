import assert from 'node:assert/strict';
import test from 'node:test';
import { bindSceneDrag } from '../lib/scene-drag.ts';

function viewer(touchOnly = false) {
  const controller = new AbortController();
  const log: (string | number[])[] = [];
  const node = Object.assign(new EventTarget(), {
    ownerDocument: { fullscreenElement: null as object | null },
    setPointerCapture: (id: number) => log.push('capture ' + id),
  });
  bindSceneDrag(node as unknown as HTMLElement, controller.signal, {
    touchOnly,
    start: () => log.push('start'),
    move: ({ dx, dy }) => log.push([dx, dy]),
    tap: () => log.push('tap'),
    release: () => log.push('release'),
  });
  function send(type: string, data: object) {
    const event = Object.assign(new Event(type, { cancelable: true }), data);
    assert.ok(node.dispatchEvent(event), 'must not suppress native pan or pinch');
  }
  function pointer(type: string, clientX = 0, clientY = 0, pointerType = 'touch') {
    send(type, { pointerId: 7, isPrimary: true, button: 0, clientX, clientY, pointerType });
  }
  function touch(type: string, clientX = 0, clientY = 0, identifier = 0) {
    const point = { identifier, clientX, clientY };
    send(type, { touches: type === 'touchend' ? [] : [point], changedTouches: [point] });
  }
  return { log, node, controller, pointer, touch, send };
}

test('the same finger can scroll, orbit, scroll and reverse without lifting', () => {
  const { log, pointer, touch } = viewer();
  pointer('pointerdown');
  touch('touchstart');
  pointer('pointermove', 2, -15);
  touch('touchmove', 2, -15);
  pointer('pointercancel');
  pointer('lostpointercapture');
  touch('touchmove', 5, -65);
  touch('touchmove', 85, -67);
  touch('touchmove', 82, -25);
  touch('touchmove', 12, -23);
  touch('touchend', 12, -23);
  assert.deepEqual(log, ['start', [80, 0], [-70, 0], 'release']);
});

test('short drags register before the first touchmove, without applying both streams', () => {
  const { log, pointer, touch } = viewer();
  pointer('pointerdown');
  touch('touchstart');
  pointer('pointermove', 6, 1);
  assert.deepEqual(log, ['start', [6, 0]]);
  pointer('pointermove', 20, 3);
  touch('touchmove', 20, 3);
  pointer('pointerup', 20, 3);
  touch('touchend', 20, 3);
  assert.deepEqual(log, ['start', [6, 0], [14, 0], 'release']);
});

test('scrolls, pinches and interrupted touches cannot select a part or start a fling', () => {
  const { log, touch, send } = viewer();
  touch('touchstart');
  touch('touchmove', 2, 40);
  touch('touchend', 2, 40);
  touch('touchstart');
  send('touchstart', { touches: [{ identifier: 0 }, { identifier: 1 }] });
  touch('touchmove', 32, 0);
  touch('touchend', 32, 0);
  touch('touchstart');
  touch('touchcancel');
  touch('touchend');
  touch('touchstart', 90, 90, 2);
  touch('touchend', 91, 89, 2);
  assert.deepEqual(log, ['start', 'start', 'start', 'start', 'tap']);
});

test('pen retains two axes; touch-only surfaces leave mouse hover alone', () => {
  const { log, pointer, controller } = viewer();
  pointer('pointerdown', 10, 20, 'pen');
  pointer('pointermove', 16, 42, 'pen');
  controller.abort();
  pointer('pointerup', 16, 42, 'pen');
  assert.deepEqual(log, ['capture 7', 'start', [6, 22]]);
  const cover = viewer(true);
  cover.pointer('pointerdown', 10, 20, 'mouse');
  assert.deepEqual(cover.log, []);
});
