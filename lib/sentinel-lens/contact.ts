import {
  Camera, type DepthTexture, type IUniform, MathUtils, Matrix4, Mesh, type Object3D, type PlaneGeometry, Scene,
  ShaderMaterial, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { lensSpace } from './shot.ts';

const INK_END = 1.08;

function anchor(slot: number) {
  return { slot, uv: new Vector2(), local: new Matrix4(), at: -Infinity, radius: 0, strength: 0 };
}

// The optics lead. A little silver catches the seams just after the light
// comes up, then falls away as the front reaches the hood and shoulders.
function advance(tap: ReturnType<typeof anchor>, t: number, gain = 1) {
  const age = t - tap.at;
  if (age >= INK_END || gain === 0) {
    tap.strength = 0;
    return;
  }
  tap.radius = .004 + age * (.355 + .255 * age);
  tap.strength = .24 * gain * MathUtils.smoothstep(age,.02,.16) * (1 - MathUtils.smoothstep(age,.46,INK_END));
}

// Store one depth sample per tap, on the GPU. Never block the pointer handler on
// readPixels, and don't raycast against the *undeformed* hood on the CPU.
const pick = /* glsl */ `
  #include <packing>
  uniform sampler2D distances;
  uniform vec2 touch;
  void main() {
    float z = touch.x < 0. ? 1. : texture2D(distances,touch).r;
    gl_FragColor = packDepthToRGBA(z);
  }
`;

type ContactRenderer = Pick<WebGLRenderer, 'compile' | 'render' | 'setRenderTarget'>;

export function createContact(renderer: ContactRenderer, head: Object3D, lens: Vector3,
  plane: PlaneGeometry, vertexShader: string, distances: IUniform<DepthTexture | null>) {
  const flat = new Camera();
  // A second texel lets the last stroke dry while a new one starts. Scissor
  // the clear as well as the draw so the other depth sample stays intact.
  const stamp = new WebGLRenderTarget(2,1,{ depthBuffer: false });
  stamp.scissorTest = true;
  stamp.scissor.set(0,0,1,1);
  const touch = { value: new Vector2() };
  const current = new Matrix4(), fallback = new Vector3();
  const uniforms = {
    hit: { value: stamp.texture }, toClip: { value: new Matrix4() }, fallback: { value: fallback },
    fresh: { value: anchor(1) }, prior: { value: anchor(0) },
  };
  const picker = new ShaderMaterial({
    uniforms: { touch, distances }, vertexShader, fragmentShader: pick,
    depthTest: false, depthWrite: false,
  });
  const record = new Scene();
  record.add(new Mesh(plane,picker));
  renderer.compile(record,flat);
  let pending = false, ink = 1;
  const active = (t: number) => pending || t - uniforms.fresh.value.at < INK_END;
  return {
    uniforms, active,
    press(x: number, y: number, level = 1) { touch.value.set(x,y); pending = true; ink = level; },
    reset() {
      pending = false;
      uniforms.fresh.value.at = uniforms.prior.value.at = -Infinity;
      uniforms.fresh.value.strength = uniforms.prior.value.strength = 0;
    },
    bind(t: number, camera: Camera) {
      if (!active(t)) {
        uniforms.fresh.value.strength = uniforms.prior.value.strength = 0;
        return;
      }
      lensSpace(current,head.matrixWorld,camera,lens,fallback);
      if (pending) {
        pending = false;
        const next = uniforms.prior.value;
        uniforms.prior.value = uniforms.fresh.value;
        uniforms.fresh.value = next;
        next.at = t;
        next.local.copy(current);
        next.uv.copy(touch.value);
        stamp.scissor.x = next.slot;
        renderer.setRenderTarget(stamp);
        renderer.render(record,flat);
        renderer.setRenderTarget(null);
      }
      uniforms.toClip.value.copy(current).invert();
      const fresh = uniforms.fresh.value;
      advance(fresh,t,ink);
      advance(uniforms.prior.value,t,ink * (1 - MathUtils.smoothstep(t-fresh.at,0,.14)));
    },
    dispose() { stamp.dispose(); picker.dispose(); },
  };
}
