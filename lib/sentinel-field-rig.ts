import {
  Euler, Matrix3, Matrix4, Mesh, type Object3D, PerspectiveCamera, Quaternion, Vector3, Vector4,
} from 'three';
import { createPistons } from './sentinel-kinematics.ts';
import type { SentinelMotion } from './sentinel-motion';

export type FieldPose = {
  position: number[]; rotation: number[]; eye: number[]; fov: number; follow: number;
};

function member(root: Object3D, name: string) {
  const node = root.getObjectByName(name);
  if (!node) throw new Error('Missing Sentinel part: ' + name);
  return node;
}

// All movements are applied from the neutral pose, never accumulated. The
// studio and cover have the same rigid head: only its parent and camera differ.
export function createFieldRig(model: Object3D, pose: FieldPose) {
  const head = member(model, 'Head'), joint = member(model, 'Bearing');
  const stand = member(model, 'Stand');
  const parts = ['LRod', 'LBarrel', 'RRod', 'RBarrel'].map(name => member(model, name));
  const anchors = parts.map(obj => obj.position.clone());
  const pivot = head.position.clone();
  const actuators = createPistons(pivot, {
    footL: anchors[0].toArray(), socketL: anchors[1].toArray(),
    footR: anchors[2].toArray(), socketR: anchors[3].toArray(),
    travel: [.021, .14, .137], // boot, sleeve, rod from the V6 drawing (m)
  });
  model.position.fromArray(pose.position);
  model.quaternion.fromArray(pose.rotation).normalize();
  const orientation = model.quaternion;
  const inverse = orientation.clone().invert();
  const worldPivot = pivot.clone().applyQuaternion(orientation).add(model.position);
  const camera = new PerspectiveCamera(pose.fov, .8, 1.2, 4);
  const home = new Vector3().fromArray(pose.eye);
  const centre = new Vector3(-.024, -.044, .062);
  const primary = new Vector4(), secondary = new Vector4();
  const lens = new Vector3(), auxiliary = new Vector3(), ndc = new Vector3();
  function project(target: Vector4, point: Vector3, view: PerspectiveCamera) {
    ndc.copy(point).project(view);
    target.set(400 * (1 + ndc.x), 500 * (1 - ndc.y), .5 + ndc.x * .5, .5 + ndc.y * .5);
  }
  function frameOptics(view: PerspectiveCamera) {
    project(primary, lens, view);
    project(secondary, auxiliary, view);
  }
  function optic(point: Vector3, x: number, reach: number) {
    // The optical rail is transverse at y=0. Glass centres are measured in
    // metres from the neutral model, before the GLB's quantisation scale.
    point.set(x, 0, reach).sub(pivot).applyQuaternion(head.quaternion).add(pivot);
    point.applyQuaternion(orientation).add(model.position);
  }

  const mechanisms: ((m: SentinelMotion) => void)[] = [];
  head.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const { kind, row, pin, axis } = object.geometry.userData;
    if (kind === 'vent') {
      // Pins are authored in the rest head, whereas the primitive lives in
      // the local quantisation grid under Head. No part of the cheek bends.
      const origin = new Vector3().fromArray(pin).divide(head.scale);
      const line = new Vector3().fromArray(axis).normalize();
      mechanisms.push(m => {
        object.quaternion.setFromAxisAngle(line, -.44 * m.fins[row].value);
        object.position.copy(origin).applyQuaternion(object.quaternion).negate().add(origin);
      });
    } else if (kind === 'survey' || kind === 'range') {
      const main = kind === 'survey';
      const origin = new Vector3(main ? .075 : -.075, 0, 0).sub(pivot).divide(head.scale);
      const throwX = (main ? .0039 : .00185) / head.scale.x;
      mechanisms.push(m => {
        const stop = Math.max(m.iris.value, m.temper?.lid.value ?? 0) * (main ? .245 : .13);
        object.scale.set(1 - stop, 1 - stop, 1);
        object.position.set(origin.x * stop + throwX * m.gazeX,
          origin.y * stop + throwX * m.gazeY, 0);
      });
    }
  });

  const angles = new Euler(0, 0, 0, 'ZXY');
  const local = new Matrix3(), base = new Matrix3(), turn = new Matrix4();
  const hood = new Matrix3(), shoulders = new Matrix3();
  const neck = new Quaternion(), coat = new Quaternion(), fabric = new Quaternion();
  function rotation(q: Quaternion) {
    return turn.makeRotationFromQuaternion(q);
  }
  function update(m: SentinelMotion) {
    // Motor and orbit share the travel. At the right stop we see the optical
    // rail approximately head-on, without asking the rods for a 29° swing.
    const recoil = m.temper;
    const yaw = recoil ? Math.max(-.3, Math.min(.3, m.yaw.value + recoil.yaw.value)) : m.yaw.value;
    const pitch = recoil ? Math.max(-.19, Math.min(.19, m.pitch.value + recoil.pitch.value)) : m.pitch.value;
    neck.setFromEuler(angles.set(-pitch, 1.35 * yaw, m.roll.value + (recoil?.roll.value ?? 0)));
    coat.setFromEuler(angles.set(-m.shoulderPitch.value, m.shoulderYaw.value, m.shoulderRoll.value));
    fabric.identity().slerp(neck, pose.follow);
    hood.setFromMatrix4(rotation(fabric));
    shoulders.setFromMatrix4(rotation(coat));
    head.quaternion.copy(inverse).multiply(neck).multiply(orientation);
    joint.quaternion.copy(head.quaternion);
    stand.quaternion.copy(inverse).multiply(coat).multiply(orientation);
    stand.position.copy(pivot).applyQuaternion(stand.quaternion).negate().add(pivot);
    local.setFromMatrix4(rotation(head.quaternion));
    base.setFromMatrix4(rotation(stand.quaternion));
    actuators.update(local, base);
    parts.forEach((obj, i) => {
      obj.position.copy(anchors[i]).applyMatrix4(actuators.drive[i]);
      obj.quaternion.setFromRotationMatrix(actuators.drive[i]);
    });
    for (const move of mechanisms) move(m);
    camera.quaternion.setFromEuler(angles.set(-m.orbitPitch.value, 1.48 * m.orbitYaw.value, 0)).invert();
    camera.position.copy(home).sub(centre).applyQuaternion(camera.quaternion).add(centre);
    camera.zoom = (1 + .155 * m.push.value) * (1 + .055 * (recoil?.lean.value ?? 0)) * (1 + .09 * m.depth);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    optic(lens, .075, .19684);
    optic(auxiliary, -.075, .18635);
    frameOptics(camera);
  }
  return { camera, lens, auxiliary, hood, shoulders, worldPivot, primary, secondary, actuators, update, frameOptics };
}
