import { type Matrix3, type Matrix4, type Mesh, Raycaster, Vector3, type Vector2, type Vector4 } from 'three';
import type { IntroState } from './sentinel-intro';

// Pick the visible glass once in the rest pose. The GLB stores projected
// centres rather than depths; a flat screen offset would slip during a turn.
export function glassPoint(head: Mesh, vp: Matrix4, optic: Vector4, margin: number) {
  const inverse = vp.clone().invert();
  const point = new Vector3((optic.z - .5) * 2 * margin, (optic.w - .5) * 2 * margin, -1);
  const near = point.clone().applyMatrix4(inverse);
  const ray = new Raycaster(near, point.setZ(1).applyMatrix4(inverse).sub(near).normalize());
  return ray.intersectObject(head, false)[0]?.point;
}

export function createGuides(canvas: HTMLCanvasElement, head: Mesh, vp: Matrix4,
  primary: Vector4, secondary: Vector4, margin: number, pivot: Vector3, focusPoint: Vector2, live = vp) {
  const draw = createProjectedGuides(canvas);
  if (!draw) return;
  const main = glassPoint(head, vp, primary, margin);
  const aux = glassPoint(head, vp, secondary, margin);
  if (!main || !aux) return;

  // Match the WebGL projection in a logical 800 x 1000 portrait. Both
  // canvases use the same object-fit, crop and aspect ratio.
  const screen = new Vector3();
  function project(point: Vector3, turn: Matrix3, push: number) {
    screen.copy(point).sub(pivot).applyMatrix3(turn).add(pivot).applyMatrix4(live);
    const x = screen.x + (screen.x - focusPoint.x) * push * .155;
    const y = screen.y + (screen.y - focusPoint.y) * push * .155;
    return { x: (1 + x) * 400, y: (1 - y) * 500 };
  }

  return (width: number, height: number, turn: Matrix3, push: number, intro: IntroState) => {
    draw(width, height, project(main, turn, push), project(aux, turn, push), push, intro);
  };
}

type Point = { x: number; y: number };

// A live 3D camera can supply both positions directly in the same 800×1000 space.
export function createProjectedGuides(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  return (width: number, height: number, eye: Point, small: Point, push: number, intro: IntroState) => {
    const { guides, lock, acquire, slip } = intro;
    if (!guides) {
      // Release the backing store after the one-shot effect.
      if (canvas.width !== 1) canvas.width = canvas.height = 1;
      return;
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const loose = 1 - lock;
    const scale = 1 + push * .155;
    const w = 49 * scale + 48 * loose, h = 55 * scale + 35 * loose;
    const left = eye.x - w, right = eye.x + w, top = eye.y - h, bottom = eye.y + h;
    const edge = right + 142 + loose * 62;
    const base = bottom + 126 - loose * 48;
    const weight = Math.max(1, 700 / width);
    ctx.setTransform(width / 800, 0, 0, height / 1000, 0, 0);
    ctx.clearRect(0, 0, 800, 1000);
    ctx.strokeStyle = ctx.fillStyle = '#fff5ea';
    ctx.font = '500 ' + 10 * weight + 'px "Geist Mono", monospace';
    ctx.lineWidth = .92 * weight;
    // The outer frame follows the turn more slowly than the lens boxes.
    const cx = 400 + (eye.x - 360) * .25, cy = 460 + (eye.y - 400) * .25;
    ctx.globalAlpha = guides * .22;
    ctx.strokeRect(cx - 297, cy - 246, 594, 492);
    ctx.beginPath();
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      ctx.moveTo(cx + 297 * i, cy + 246 * j);
      ctx.lineTo(cx + 440 * i, cy + 366 * j);
    }
    ctx.stroke();
    // Triangulate the lens mounts first. The blue fixes drop out when
    // the diaphragm catches, leaving the finer optical measurements.
    if (acquire > 0) {
      const nodes = [
        [small.x - 47 - slip * 48, small.y + 23, 7],
        [eye.x + 48, top - 96, 11],
        [edge - 28, eye.y - 18 + slip * 70, 6],
        [eye.x - 30, bottom + 43, 8],
        [edge + 23, base + 55, 5],
      ];
      ctx.globalAlpha = guides * acquire * .73;
      ctx.beginPath();
      for (const [x, y] of nodes) ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = guides * acquire;
      for (const [x, y, r] of nodes) {
        ctx.fillStyle = '#164aff';
        ctx.beginPath();
        ctx.ellipse(x, y, r * (.72 + slip), r, -.28, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillText((x / 800).toFixed(4), x + 3, y - 1);
      }
    }
    if (acquire === 1) return;
    const opacity = guides * (1 - acquire);
    ctx.globalAlpha = opacity * .38;
    ctx.beginPath();
    for (const x of [left, edge]) { ctx.moveTo(x, 0); ctx.lineTo(x, 1000); }
    for (const y of [top, base]) { ctx.moveTo(0, y); ctx.lineTo(800, y); }
    ctx.stroke();
    ctx.globalAlpha = opacity * .72;
    ctx.strokeRect(left, top, w * 2, h * 2);
    ctx.strokeRect(small.x - 31 * scale, small.y - 39 * scale, 62 * scale, 78 * scale);
    ctx.globalAlpha = opacity * .5;
    ctx.strokeRect(right, top - 55 * loose, edge - right, base - top + 55 * loose);
    ctx.strokeRect(left - 56, base, 56, 56);
    ctx.globalAlpha = opacity * .86;
    // Normalized coordinates of the measured edges, not random readouts.
    for (const [x, y, value] of [[left, top, left / 800], [right, bottom, bottom / 1000],
      [edge, top, edge / 800], [left, base, base / 1000]]) {
      ctx.fillRect(x - 1.4, y - 1.4, 2.8, 2.8);
      ctx.fillText(value.toFixed(4), x + 5, y - 5);
    }
  };
}
