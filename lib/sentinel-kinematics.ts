import { Matrix3, Matrix4, Quaternion, Vector2, Vector3 } from 'three';
import type { SentinelMotion } from './sentinel-motion';

// The registration camera and the visitor's camera coincide at rest. Only
// the latter orbits. Moving the texture projection too would flatten the
// nose back onto the screen and make the sight reticles slide off the glass.
export function createView(projection: Matrix4, view: Matrix4) {
  const camera = view.clone().invert();
  const right = new Vector3().setFromMatrixColumn(camera, 0).setZ(0).normalize();
  const forward = new Vector3().setFromMatrixColumn(camera, 2).normalize();
  const rest = new Matrix4().multiplyMatrices(projection, view);
  const live = rest.clone();
  const eye = new Vector3().setFromMatrixPosition(camera);
  const home = eye.clone();
  const head = new Matrix3(), shoulders = new Matrix3(), angles = new Vector2();
  const tilt = new Matrix4(), turn = new Matrix4(), roll = new Matrix4();
  // Orbit about a point inside the mask, not the pivot low in the neck.
  const centre = new Matrix4().makeTranslation(-.024, -.062, -.044);
  const inverse = centre.clone().invert();
  const movingView = new Matrix4();
  function rotation(yaw: number, pitch: number, lean: number) {
    turn.makeRotationZ(yaw);
    tilt.makeRotationAxis(right, -pitch);
    roll.makeRotationAxis(forward, lean);
    return roll.multiply(tilt).multiply(turn);
  }
  function update(m: SentinelMotion) {
    head.setFromMatrix4(rotation(m.yaw.value, m.pitch.value, m.roll.value));
    shoulders.setFromMatrix4(rotation(m.shoulderYaw.value, m.shoulderPitch.value, m.shoulderRoll.value));
    const yaw = m.orbitYaw.value, pitch = m.orbitPitch.value;
    movingView.copy(view).multiply(centre).multiply(rotation(yaw, pitch, 0)).multiply(inverse);
    live.multiplyMatrices(projection, movingView);
    eye.setFromMatrixPosition(movingView.invert());
    angles.set(m.yaw.value + yaw, m.pitch.value + pitch);
  }
  return { rest, live, home, eye, head, shoulders, angles, update };
}

// Four rigid transforms in one draw, in the same order as the GLB's _drive
// attribute. The lower shoe and rod form one part, the gland, barrel and
// upper ball joint another. There is no interpolation along a metal part.
export function createPistons(pivot: Vector3, data: Record<string, number[]>) {
  const drive = Array.from({ length: 4 }, () => new Matrix4());
  const foot = [new Vector3().fromArray(data.footL), new Vector3().fromArray(data.footR)];
  const socket = [new Vector3().fromArray(data.socketL), new Vector3().fromArray(data.socketR)];
  const length = foot.map((base, i) => base.distanceTo(socket[i]));
  const axis = foot.map((base, i) => socket[i].clone().sub(base).normalize());
  const travel = new Vector3().fromArray(data.travel);
  const stroke = new Vector2();
  const lo = new Vector3(), hi = new Vector3(), line = new Vector3();
  const shift = new Vector3(), aim = new Quaternion();
  function seat(transform: Matrix4, rest: Vector3, now: Vector3) {
    // Rotate around the part's own socket and then move that socket.
    shift.copy(rest).applyQuaternion(aim).negate().add(now);
    transform.makeRotationFromQuaternion(aim).setPosition(shift);
  }
  function update(head: Matrix3, shoulders: Matrix3) {
    for (let i = 0; i < 2; i++) {
      lo.copy(foot[i]).sub(pivot).applyMatrix3(shoulders).add(pivot);
      hi.copy(socket[i]).sub(pivot).applyMatrix3(head).add(pivot);
      stroke.setComponent(i, line.subVectors(hi, lo).length() - length[i]);
      aim.setFromUnitVectors(axis[i], line.normalize());
      seat(drive[2 * i], foot[i], lo);
      seat(drive[2 * i + 1], socket[i], hi);
    }
  }
  return { drive, foot, socket, axis, travel, stroke, update };
}
