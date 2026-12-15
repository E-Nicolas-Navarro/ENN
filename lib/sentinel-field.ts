import {
  BufferAttribute, BufferGeometry, Points, Camera, LinearSRGBColorSpace, Mesh, MeshStandardMaterial, PlaneGeometry,
  Scene, ShaderMaterial, TextureLoader, Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { renderSize } from './gpu-budget';
import { SentinelMotion, SENTINEL_BASE, SENTINEL_FIELD } from './sentinel-motion';
import { type IntroMode, introState, SETTLED } from './sentinel-intro';
import { createFabric } from './sentinel-cloth';
import { bloomVertex, bloomComposite, createCloud } from './sentinel-cloud';
import { createProjectedGuides } from './sentinel-guides';
import { createFieldRig, type FieldPose } from './sentinel-field-rig';
import { finish } from './sentinel-finish';
import { createHoodShadow, tailor } from './sentinel-wardrobe';

async function assembly(name: string, signal: AbortSignal) {
  const res = await fetch(SENTINEL_FIELD + name + '.glb', { signal });
  if (!res.ok) throw new Error('Missing Sentinel ' + name);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await res.arrayBuffer(), '');
}

// The only bitmap in the live scene is the empty, out-of-focus courtyard.
// It sits behind the robot: never a material on the head or on the garment.
const courtyard = /* glsl */ `
  varying vec2 uvBloom;
  uniform sampler2D court;
  uniform vec2 orbit;
  uniform bool showWire;
  void main() {
    vec2 uv = .5 + .88 * (uvBloom - .5) + orbit * vec2(.29, .25);
    vec3 color = texture2D(court, uv).rgb;
    if (showWire) color = vec3(.012, .019, .025) + color * .055;
    gl_FragColor = vec4(color, 0.);
  }
`;

export async function createSentinel(canvas: HTMLCanvasElement, signal: AbortSignal, overlay?: HTMLCanvasElement | null) {
  const [body, suit, court] = await Promise.all([
    assembly('sentinel', signal),
    assembly('wardrobe', signal),
    new TextureLoader().loadAsync(SENTINEL_BASE + 'window.webp'),
  ]);
  signal.throwIfAborted();
  const motion = new SentinelMotion();
  const rig = createFieldRig(body.scene, suit.scene.userData as FieldPose);
  const { camera, primary, secondary } = rig;
  const fabric = createFabric(motion);
  const guides = overlay && createProjectedGuides(overlay);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  // The field shaders encode their result directly, including when drawing
  // into the temporary target that supplies the introduction's point cloud.
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw new Error(gl.getProgramInfoLog(program) || gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || 'Field shader');
  };
  const world = new Scene();
  const field = {
    hoodTurn: { value: rig.hood }, shoulders: { value: rig.shoulders }, pivot: { value: rig.worldPivot },
    cloth: { value: fabric.cloth }, hemLag: { value: 0 }, introTime: { value: -1 },
    primaryOptic: { value: primary }, secondaryOptic: { value: secondary },
    gaze: { value: new Vector2() }, orbit: { value: new Vector2() }, resolution: { value: new Vector2() },
    showWire: { value: false }, focus: { value: 0 }, sunlight: { value: 0 }, ignite: { value: 1 },
  };
  const ties = [0, 1].map(() => ({ swing: { value: 0 }, velocity: 0 }));
  let elapsed = 0;
  const shadow = createHoodShadow(suit.scene.getObjectByName('Hood')!, field);
  const lighting = { ...field, ...shadow.uniforms };
  const quad = new PlaneGeometry(2, 2);
  const background = new Mesh(quad, new ShaderMaterial({
    vertexShader: bloomVertex, fragmentShader: courtyard, depthWrite: false,
    uniforms: { court: { value: court }, orbit: field.orbit, showWire: field.showWire },
  }));
  background.frustumCulled = false;
  background.renderOrder = -1;
  world.add(background, body.scene, suit.scene);
  // Suspended motes occupy a shallow volume in front of the portrait.
  const dustGeo = new BufferGeometry();
  const seeds = new Float32Array(96 * 3);
  for (let i = 0; i < seeds.length; i++) {
    const n = Math.sin(i * 127.1 + 17.4) * 43758.545;
    seeds[i] = n - Math.floor(n);
  }
  dustGeo.setAttribute('position', new BufferAttribute(seeds, 3));
  const dustMat = new ShaderMaterial({
    uniforms: { age: { value: 0 }, density: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float age, density; varying float glow;
      void main() {
        float y = fract(position.y + age * (.008 + .009 * position.z));
        vec3 p = vec3((position.x-.5)*1.3+.024*sin(age*.38+position.y*20.),
                      y*1.4-.75,.10+.47*position.z);
        glow = smoothstep(0.,.12,y)*(1.-smoothstep(.86,1.,y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        gl_PointSize = density * (1.6 + 2.1*position.z);
      }`,
    fragmentShader: `varying float glow; void main(){
      float a = 1.-smoothstep(.03,.5,length(gl_PointCoord-.5));
      gl_FragColor = vec4(.99,.87,.69,.38*a*glow);
    }`,
  });
  const dust = new Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  world.add(dust);
  let triangleCount = 0;
  const surfaces: { mesh: Mesh; rest: BufferGeometry; expanded?: BufferGeometry }[] = [];
  const materials = new Set<ShaderMaterial>();
  for (const model of [body.scene, suit.scene]) {
    const cache = new Map<string, ShaderMaterial>();
    model.traverse(mesh => {
      if (!(mesh instanceof Mesh)) return;
      const source = mesh.material as MeshStandardMaterial;
      const hood = mesh.parent?.name === 'Hood';
      const kind = mesh.geometry.userData.kind;
      const tie = kind === 'tieL' ? 1 : kind === 'tieR' ? 2 : 0;
      const key = source.uuid + (hood ? ':hood' : '') + tie;
      if (!cache.has(key)) {
        const material = model === body.scene
          ? finish(source, { value: false }, lighting) : tailor(source, hood, tie ? { ...field, swing: ties[tie-1].swing } : field, tie);
        cache.set(key, material);
        materials.add(material);
      }
      mesh.material = cache.get(key)!;
      const rest = mesh.geometry;
      triangleCount += (rest.index?.count ?? rest.attributes.position.count) / 3;
      surfaces.push({ mesh, rest });
    });
  }

  const cloud = createCloud();
  const screen = new Scene(), flat = new Camera();
  const scan = new ShaderMaterial({
    vertexShader: bloomVertex, fragmentShader: bloomComposite,
    defines: { LOCAL_GLOW: 1 }, depthTest: false, depthWrite: false,
    uniforms: {
      bloomBase: { value: null }, dark: { value: 0 }, scatter: { value: 0 },
      mono: { value: 0 }, slip: { value: 0 }, rows: { value: 0 },
    },
  });
  screen.add(new Mesh(quad, scan), cloud.points);
  let target: WebGLRenderTarget | undefined;
  let assembling: IntroMode | null = null;
  function startIntro(mode: IntroMode) {
    if (!assembling && motion.greet() && !field.showWire.value) assembling = mode;
  }
  function finishIntro() {
    if (!assembling) return;
    assembling = null;
    draw(0);
  }
  function setWireframe(enabled: boolean) {
    if (enabled === field.showWire.value) return;
    assembling = null;
    field.showWire.value = enabled;
    for (const item of surfaces) {
      // Barycentric edges need a private corner per face, but only while
      // inspecting the mesh. Never discard the indexed geometry.
      item.mesh.geometry = enabled ? (item.expanded ??= item.rest.toNonIndexed()) : item.rest;
    }
    draw(0);
  }
  function resize() {
    const width = Math.max(canvas.clientWidth, .8 * canvas.clientHeight);
    // Supersample fine grille wire, cylinder glints and the small transfers
    // on standard-DPI displays. Keep the same absolute framebuffer limit.
    const size = renderSize(width, width * 1.25, Math.max(1.42, window.devicePixelRatio));
    renderer.setSize(size.width, size.height, false);
    field.resolution.value.set(size.width, size.height);
    target?.setSize(size.width, size.height);
    scan.uniforms.rows.value = Math.min(296, .32 * size.height);
    cloud.resize(size.width);
  }
  function draw(seconds: number, neural: Float32Array | null = null) {
    dustMat.uniforms.age.value += Math.min(seconds,.1);
    dustMat.uniforms.density.value = canvas.width / 800;
    dust.visible = !field.showWire.value;
    motion.advance(seconds);
    // Two damped pendulums: the heavier tips lag the turn, then settle
    // under gravity. Short substeps keep the spring stable on touch devices.
    const dt = Math.min(seconds, .1);
    const steps = Math.ceil(dt * 120);
    for (let n = 0; n < steps; n++) {
      const h = dt / steps;
      elapsed += h;
      ties.forEach((tie, i) => {
        const breeze = motion.wind ? .24*Math.sin(elapsed*1.7+i*.8) + .12*Math.sin(elapsed*3.1+i) : 0;
        tie.velocity += h * (breeze - .95*motion.yaw.velocity - (i ? 39 : 52)*tie.swing.value - 4.4*tie.velocity);
        tie.swing.value += h*tie.velocity;
      });
    }
    rig.update(motion);
    fabric.update(seconds, neural);
    const intro = assembling ? introState(motion.greetingAge, assembling) : SETTLED;
    if (intro === SETTLED) assembling = null;
    field.hemLag.value = motion.hemLag.value;
    field.sunlight.value = motion.sunlight;
    field.gaze.value.set(motion.gazeX, motion.gazeY);
    field.orbit.value.set(motion.orbitYaw.value, motion.orbitPitch.value);
    field.focus.value = motion.focus.value;
    field.introTime.value = assembling ? motion.greetingAge : -1;
    field.ignite.value = intro.ignite;
    guides?.(canvas.width, canvas.height, primary, secondary, motion.push.value, intro);
    shadow.update(renderer);
    if (!assembling) {
      // No screen-space pass, particle work or offscreen framebuffer at rest.
      if (target) {
        target.dispose();
        target = undefined;
        scan.uniforms.bloomBase.value = null;
      }
      renderer.render(world, camera);
      return;
    }
    target ??= new WebGLRenderTarget(canvas.width, canvas.height);
    try {
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    scan.uniforms.bloomBase.value = target.texture;
    scan.uniforms.mono.value = intro.mono;
    scan.uniforms.slip.value = intro.slip;
    scan.uniforms.scatter.value = intro.scatter;
    scan.uniforms.dark.value = intro.dark;
    cloud.update(target.texture, motion.greetingAge, intro);
    renderer.render(screen, flat);
  }
  function dispose() {
    for (const { rest, expanded } of surfaces) {
      rest.dispose();
      expanded?.dispose();
    }
    for (const material of materials) material.dispose();
    target?.dispose();
    dustGeo.dispose(); dustMat.dispose();
    shadow.dispose();
    fabric.cloth.dispose();
    court.dispose();
    background.material.dispose();
    quad.dispose();
    scan.dispose();
    cloud.dispose();
    renderer.dispose();
  }
  return { motion, draw, resize, dispose, setWireframe, startIntro, finishIntro, triangleCount };
}
