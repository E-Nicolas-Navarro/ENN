import {
  Mesh, type MeshStandardMaterial, OrthographicCamera, Raycaster, Scene, type ShaderMaterial,
  Vector2, Vector3, WebGLRenderer,
} from 'three';
import { fieldContext, loadFieldModel } from '@/lib/sentinel-model';
import { renderSize } from '@/lib/gpu-budget';
import { finish } from '@/lib/sentinel-finish';
import { chapters } from './chapters';
import { createDrawing, engraving } from './drawing';
import { displacement, unbatch } from './mechanism';
import assembly from './assembly.json';

export const home = { yaw: .73, elevation: .21 };
export type View = typeof home & {
  stroke: number; active: number; emphasis: number; ink: boolean;
};
type Plate = {
  canvas: HTMLCanvasElement;
  leaders: SVGSVGElement;
  axes: SVGPathElement;
  scale: HTMLElement;
};

export async function createStage(plate: Plate, signal: AbortSignal) {
  const { canvas, leaders, axes, scale } = plate;
  const context = fieldContext(canvas);
  const gltf = await loadFieldModel('sentinel', signal);
  signal.throwIfAborted();
  const { root, groups } = unbatch(gltf.scene, gltf.asset.extras.source, assembly);
  const scene = new Scene();
  scene.add(root);
  const camera = new OrthographicCamera(-1,1,1,-1,.1,5);
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw Error(gl.getProgramInfoLog(program) || gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || 'Plate shader');
  };
  const drawing = createDrawing();
  const inks = new Map<string, ShaderMaterial>();
  const metals = new Map<MeshStandardMaterial, ShaderMaterial>();
  const surfaces: { mesh: Mesh; ink: ShaderMaterial; metal: ShaderMaterial }[] = [];
  const clay = { value: false };
  const tags = [...leaders.querySelectorAll('g')];
  const pins = chapters.map((_, index) => ({
    line: tags[index].querySelector('path')!, end: tags[index].querySelector('circle')!,
  }));
  for (const [name, group] of groups) {
    const chapter = chapters.findIndex(item => item.parts.includes(name));
    group.userData.chapter = chapter;
    for (const mesh of group.children) {
      if (!(mesh instanceof Mesh)) continue;
      const source = mesh.material as MeshStandardMaterial;
      const key = chapter + source.uuid;
      if (!inks.has(key)) inks.set(key, engraving(source, chapter));
      if (!metals.has(source)) metals.set(source, finish(source, clay));
      surfaces.push({ mesh, ink: inks.get(key)!, metal: metals.get(source)! });
    }
  }

  let width = 1, height = 1, ink: boolean | undefined;
  const center = new Vector3();
  const p = new Vector3();
  const raster = new Vector2();
  function project(point: Vector3) {
    point.project(camera);
    return raster.set((1+point.x) * width/2, (1-point.y) * height/2);
  }
  const end = new Vector3();
  function guides(view: View) {
    const flipped = Math.sin(view.yaw) < 0;
    let strokes = '';
    chapters.forEach((item, index) => {
      const [name,x,y,z] = flipped && item.opposite ? item.opposite : item.pin;
      const origin = p.set(x,y,z).multiplyScalar(.001);
      const to = project(end.copy(origin).add(groups.get(name)!.position));
      const tx = to.x.toFixed(1), ty = to.y.toFixed(1);
      const from = project(origin);
      strokes += `M${from.x.toFixed(1)},${from.y.toFixed(1)}L${tx},${ty}`;
      const node = pins[index];
      const left = item.left !== flipped;
      // Buttons sit outside the drawing. The leader shoulders and their
      // witness points follow the 3D projection, including during rotation.
      const sx = left ? 23 : width - 23;
      const sy = Math.round(height * item.height);
      const hx = sx + (left ? 1 : -1) * Math.max(10, Math.abs(sx-Number(tx)) * .39);
      node.line.setAttribute('d', `M${sx},${sy}H${hx.toFixed(1)}L${tx},${ty}`);
      node.end.setAttribute('cx',tx);
      node.end.setAttribute('cy',ty);
    });
    axes.setAttribute('d', strokes);
    canvas.parentElement!.dataset.reverse = String(flipped);
  }
  const ray = new Raycaster();
  return {
    resize() {
      width = canvas.clientWidth || 1;
      height = canvas.clientHeight || 1;
      const size = renderSize(width,height,Math.max(1.65,devicePixelRatio));
      renderer.setSize(size.width,size.height,false);
      drawing.resize(size.width, size.height, size.width/width);
    },
    draw(view: View) {
      const { yaw, elevation, stroke } = view;
      if (view.ink !== ink) {
        ink = view.ink;
        for (const s of surfaces) s.mesh.material = ink ? s.ink : s.metal;
      }
      for (const [name, group] of groups) displacement(name, stroke, group.position);
      const f = stroke*stroke*(3-2*stroke);
      const aspect = width / height;
      // A constant physical scale at each stroke avoids zoom pumping when
      // orbiting. Leave room for the extended lenses when viewed in profile.
      // The furthest objective describes a 1.74 m diameter at the end
      // stop. Allow for the tallest piston at full tilt as well.
      const h = Math.max(.795 + .62*f, (.59 + 1.25*f) / aspect);
      camera.top = h/2;
      camera.right = camera.top * aspect;
      camera.bottom = -camera.top;
      camera.left = -camera.right;
      center.set(0, -.092 - .046*f, .033*f);
      camera.position.setFromSphericalCoords(2.4, Math.PI/2 - elevation, yaw).add(center);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      scale.style.width = (height * .1 / h).toFixed(2) + 'px';
      guides(view);
      if (ink) {
        drawing.uniforms.focus.value = (view.active+1)/8;
        drawing.uniforms.emphasis.value = view.emphasis;
        drawing.draw(renderer,scene,camera);
      } else {
        renderer.render(scene,camera);
      }
    },
    pick(x: number, y: number) {
      ray.setFromCamera(raster.set(2*x/width-1, 1-2*y/height),camera);
      const hit = ray.intersectObject(root)[0];
      return hit?.object.parent?.userData.chapter as number | undefined;
    },
    dispose() {
      for (const s of surfaces) s.mesh.geometry.dispose();
      for (const mat of [...inks.values(),...metals.values(),...metals.keys()]) mat.dispose();
      drawing.dispose();
      renderer.dispose();
    },
  };
}
