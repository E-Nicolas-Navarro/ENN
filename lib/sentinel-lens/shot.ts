import { type Camera, Euler, type Matrix4, PerspectiveCamera, Quaternion, Vector3, type Vector4 } from 'three';

export const DURATION = 3.62;
const GUIDE_END = 2.98;
export type HeroTake = 'lens' | 'amber' | 'original';

function smooth(time: number, start: number, end: number) {
  const f = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return f * f * (3 - 2 * f);
}

// The fronts travel in metres, not in UVs. The trace gets a head start
// so there's a readable, fully drawn portrait before the paint catches up.
export function exposure(t: number) {
  const fill = Math.max(0, t - 1.68);
  return {
    trace: .021 + .081*t + .052*t*t*t,
    paint: -.094 + .377*fill + .153*fill*fill,
    guides: smooth(t, .08, .42) * (1 - smooth(t, 2.14, GUIDE_END)),
    fade: 1 - smooth(t, 3.08, DURATION),
  };
}

// Map a depth sample to the skull's moving frame in metres, not the GLB's
// quantised local units. Keep the matrix at press time as well as today's.
export function lensSpace(out: Matrix4, head: Matrix4, camera: Camera, lens: Vector3, fallback: Vector3) {
  out.extractRotation(head).copyPosition(head).invert();
  fallback.copy(lens).applyMatrix4(out);
  return out.multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
}

// Amber grains are sampled in the original 4:5 film, whereas the lens shot
// fills the canvas. Undo just that crop, including the off-axis lens lock.
// Projecting through this film and placing it back in frame must be an
// identity for every depth, not just the centre of the primary lens.
export function portraitCamera(out: PerspectiveCamera, shot: PerspectiveCamera, frame: Vector4) {
  out.copy(shot, false);
  const m = out.projectionMatrix.elements;
  m[0] /= frame.z;
  m[5] /= frame.w;
  m[8] = (m[8] + 2*frame.x - 1) / frame.z + 1;
  m[9] = (m[9] + 2*frame.y - 1) / frame.w + 1;
  out.projectionMatrixInverse.copy(out.projectionMatrix).invert();
  return out;
}

// Keep the crop of the live model, but let the sampling film reach under
// the title. On a wide screen the first macro lens is otherwise off-film.
export function amberFrame(out: Vector4, portrait: Vector4) {
  const extra = Math.max(0,portrait.x - .36);
  const vertical = extra * portrait.w / portrait.z;
  return out.set(portrait.x-extra, portrait.y-vertical*.5, portrait.z+extra, portrait.w+vertical);
}

// Guides use the CSS portrait throughout. The particle buffer needs the
// overscan UVs; the optical halos take back the portrait UVs afterwards.
export function registerOptic(optic: Vector4, film: Vector4, portrait: Vector4, sampling: boolean) {
  const u = (film.x + optic.z*film.z - portrait.x) / portrait.z;
  const v = (film.y + optic.w*film.w - portrait.y) / portrait.w;
  optic.set(800*u,1000*(1-v),sampling ? optic.z : u,sampling ? optic.w : v);
}

// Move along the live lens-to-camera vector. A change in focal length alone
// would leave the parallax of the lens stack and its housing unchanged.
export function createShot() {
  const camera = new PerspectiveCamera();
  const orbit = new Quaternion(), angles = new Euler(0,0,0,'YXZ');
  const ndc = new Vector3();
  return (base: PerspectiveCamera, lens: Vector3, view: Vector4, w: number, h: number, t: number) => {
    const travel = smooth(t, -.08, 2.66);
    const turn = 1 - smooth(t, 0, 1.68);
    const correction = smooth(t, .45, 1.53) * (1 - smooth(t, 1.53, 2.74));
    const lock = 1 - smooth(t, .7, 2.65);
    const narrow = view.x <= 0;
    const start = narrow ? Math.max(.11, .101*h/w) : .112;
    const fraction = start + (1 - start) * travel;
    orbit.setFromEuler(angles.set(.085 * turn, -.48 * turn + .11 * correction, 0));
    camera.copy(base, false);
    camera.near *= fraction;
    camera.position.sub(lens).applyQuaternion(orbit).multiplyScalar(fraction).add(lens);
    camera.quaternion.premultiply(orbit);
    camera.rotateZ(-.13 * turn + .036 * correction);
    camera.updateMatrixWorld();
    // Project the original 4:5 gate onto the entire canvas. Overscan is
    // essential: the macro lens and construction lines cross its left edge.
    camera.setViewOffset(view.z, view.w, -view.x, view.y + view.w - h, w, h);
    ndc.copy(lens).project(camera);
    const x = narrow ? 0 : .31 + .14 * smooth(t, .15, 1.32);
    const y = narrow ? .10 : .01 + .16 * smooth(t, .34, 1.66);
    camera.projectionMatrix.elements[8] += (ndc.x - x) * lock;
    camera.projectionMatrix.elements[9] += (ndc.y - y) * lock;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return camera;
  };
}
