import {
  AdditiveBlending, BufferGeometry, Camera, DepthTexture, Mesh, NearestFilter, PlaneGeometry, Points,
  Scene, ShaderMaterial, Vector2, Vector4, type WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { createFieldRig } from '../sentinel-field-rig';
import { createContact } from './contact.ts';
import { compose, grainFragment, grainVertex, normalPass } from './exposure.ts';
import { createRuling } from './ruling.ts';
import { sampleSkin } from './samples.ts';
import { yieldToBrowser } from '../yield-to-browser.ts';
import { DURATION, exposure } from './shot.ts';

const screenVertex = /* glsl */ `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

export function createLinework({ renderer, world, rig, viewport }: {
  renderer: Pick<WebGLRenderer, 'compile' | 'render' | 'setRenderTarget' | 'setViewport' | 'clear' | 'autoClear'> & {
    domElement: Pick<HTMLCanvasElement, 'width' | 'height' | 'clientWidth' | 'clientHeight'>;
  };
  world: Scene;
  rig: Pick<ReturnType<typeof createFieldRig>, 'camera' | 'lens'>;
  viewport: Vector4;
}) {
  const { lens } = rig;
  const head = world.getObjectByName('Head')!;
  const drawing = new Scene(), sky = new Scene(), screen = new Scene();
  const flat = new Camera();
  const layer = new WebGLRenderTarget(1, 1, {
    depthTexture: new DepthTexture(1,1), minFilter: NearestFilter, magFilter: NearestFilter,
  });
  const plane = new PlaneGeometry(2,2);
  const distances = { value: layer.depthTexture };
  const contact = createContact(renderer,head,lens,plane,screenVertex,distances);
  const ink = {
    ...contact.uniforms, surface: { value: layer.texture }, distances,
    pixel: { value: new Vector2() }, lens: { value: lens },
    age: { value: 0 }, pitch: { value: 1 }, shade: { value: 0 },
    focal: { value: 1 }, farDepth: { value: 1 }, gate: { value: new Vector4() },
    trace: { value: 0 }, paint: { value: 0 }, fade: { value: 1 },
  };
  const negative = new ShaderMaterial({
    uniforms: ink, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: screenVertex,
    fragmentShader: compose,
  });
  screen.add(new Mesh(plane,negative));
  const { guides, expose } = createRuling();
  sky.add(guides);

  // The negative and the grains borrow the live vertex transforms. They
  // never change the materials or reparent parts of the original assembly.
  const films = new Map<ShaderMaterial, { solid: ShaderMaterial; dust: ShaderMaterial }>();
  const samples: { mesh: Mesh; grains: Points }[] = [];
  world.updateMatrixWorld(true);
  world.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const m = mesh.material as ShaderMaterial;
    if (m.transparent) return; // trace the actual diaphragm behind the glass
    if (!films.has(m)) {
      const link = { defines: m.defines, uniforms: { ...m.uniforms, ...ink }, vertexColors: true };
      const solid = new ShaderMaterial({
        ...link, side: m.side, vertexShader: m.vertexShader, fragmentShader: normalPass,
      });
      const dust = new ShaderMaterial({
        ...link, vertexShader: grainVertex(m.vertexShader), fragmentShader: grainFragment,
        depthWrite: false, depthTest: false, transparent: true, blending: AdditiveBlending,
      });
      films.set(m,{solid, dust});
    }
    const { solid, dust } = films.get(m)!;
    const mask = new Mesh(mesh.geometry, solid);
    const grains = new Points(new BufferGeometry(), dust);
    for (const copy of [mask, grains]) {
      copy.matrixAutoUpdate = copy.matrixWorldAutoUpdate = false;
      copy.matrixWorld = mesh.matrixWorld;
      copy.frustumCulled = false;
    }
    drawing.add(mask);
    sky.add(grains);
    samples.push({ mesh, grains });
  });
  return {
    duration: DURATION,
    async prepare(compiler: Pick<WebGLRenderer, 'compileAsync'>, signal: AbortSignal) {
      const contours = compiler.compileAsync(drawing, rig.camera);
      const overlay = compiler.compileAsync(screen, flat);
      // Sample all triangles, but not in one long task. This runs once,
      // never in the render loop or when the user replays the shot.
      let start = performance.now();
      for (const { mesh, grains } of samples) {
        signal.throwIfAborted();
        sampleSkin(mesh, lens, grains.geometry);
        grains.geometry.computeBoundingSphere();
        if (performance.now() - start >= 6) {
          await yieldToBrowser();
          start = performance.now();
        }
      }
      signal.throwIfAborted();
      await Promise.all([contours, overlay, compiler.compileAsync(sky, rig.camera)]);
    },
    press: contact.press,
    scanning: contact.active,
    reset: contact.reset,
    draw(t: number, camera: Camera, pass: 'opening' | 'contact') {
      const opening = pass === 'opening';
      const { width, height, clientWidth, clientHeight } = renderer.domElement;
      const { trace, paint, guides: weight, fade } = exposure(opening ? t : DURATION);
      ink.age.value = t;
      ink.trace.value = trace;
      ink.paint.value = paint;
      ink.fade.value = fade;
      ink.pitch.value = width / clientWidth * Math.max(.66, Math.min(1.1, clientHeight/850));
      ink.pixel.value.set(1/width,1/height);
      const p = camera.projectionMatrix.elements;
      ink.focal.value = height * p[5] * .5;
      ink.farDepth.value = .5 - .5*p[10];
      ink.gate.value.set(1/p[0], 1/p[5], p[8], p[9]);
      ink.shade.value = viewport.x > 0 ? Math.min(1,.48+t)*fade : 0;
      layer.setSize(width,height);
      if (opening) {
        world.updateMatrixWorld();
        guides.position.copy(lens);
        head.getWorldQuaternion(guides.quaternion);
        expose(t,weight*1.92,viewport.x > 0 ? width*.62 : 0);
      }
      try {
        renderer.setRenderTarget(layer);
        renderer.render(drawing,camera);
        renderer.setRenderTarget(null);
        contact.bind(t,camera);
        renderer.setViewport(0,0,width,height);
        // Reveal the actual antialiased hero through the negative. No
        // still-image crossfade or discontinuity when the effect lets go.
        if (opening) {
          if (paint > -.075) renderer.render(world,camera);
          else renderer.clear();
        }
        renderer.autoClear = false;
        renderer.render(screen,flat);
        // A press lights the live contours only. Never replay dust or guides.
        if (opening) renderer.render(sky,camera);
      } finally {
        renderer.autoClear = true;
        renderer.setRenderTarget(null);
      }
    },
    dispose() {
      for (const {solid,dust} of films.values()) { solid.dispose(); dust.dispose(); }
      for (const { grains } of samples) grains.geometry.dispose();
      contact.dispose();
      layer.dispose();
      guides.geometry.dispose();
      guides.material.dispose();
      negative.dispose();
      plane.dispose();
    },
  };
}
