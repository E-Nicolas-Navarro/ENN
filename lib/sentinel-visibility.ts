import {
  type Camera, Color, CustomBlending, DoubleSide, Matrix4, MaxEquation, Mesh, NearestFilter,
  type Object3D, OneFactor, Scene, ShaderMaterial, Vector4, type WebGLRenderer, WebGLRenderTarget,
} from 'three';

// A plate only knows what the camera could see. When the jaw turns, the
// recessed walls behind the bridge must not receive the photo of its front
// edge. Store the nearest surface in each source view once, not per frame.
// RGB hold the three head views. Alpha has the neck and shoulder binding
// stacked in two rows. MAX blending finds the closest surface in all five
// views without additional files, a depth buffer or a readback.
export function bakeVisibility(renderer: WebGLRenderer, camera: Camera, rig: Object3D,
  vp: Matrix4, margin: number, crops: { head: Vector4; body: Vector4; collar: Vector4 },
  cheek: Matrix4, flank: Matrix4) {
  const depths = new WebGLRenderTarget(1024, 1024, {
    minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false,
    depthBuffer: false, stencilBuffer: false,
  });
  const pass = new Scene();
  const materials: ShaderMaterial[] = [];
  // 0.5 m on each side of the model origin, nearer surfaces are brighter.
  const datum = vp.elements[15] + .5;
  function crop(bounds: Vector4) {
    const { x, y, z, w } = bounds;
    return new Matrix4().set(
      .5 * z / margin, 0, 0, (.5 - x) * z,
      0, .5 * w / margin, 0, (.5 - y) * w,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ).multiply(vp);
  }
  function add(name: string, projection: Matrix4, mask: Vector4, row = 0) {
    const material = new ShaderMaterial({
      vertexShader: `
        uniform mat4 source;
        uniform float row;
        varying float localY;
        void main() {
          vec4 p = source * vec4(position, 1.);
          gl_Position = vec4(2. * p.xy - p.ww, 0., p.w);
          localY = p.y / p.w;
          if (row != 0.) gl_Position.y = .5 * (gl_Position.y + row * p.w);
        }`,
      fragmentShader: `
        uniform float datum;
        uniform vec4 channel;
        varying float localY;
        void main() {
          if (localY < 0. || localY > 1.) discard;
          gl_FragColor = channel * (datum - 1. / gl_FragCoord.w);
        }`,
      uniforms: { source: { value: projection }, datum: { value: datum }, channel: { value: mask }, row: { value: row } },
      side: DoubleSide, forceSinglePass: true, depthTest: false, depthWrite: false,
      transparent: true, blending: CustomBlending, blendEquation: MaxEquation,
      blendSrc: OneFactor, blendDst: OneFactor,
    });
    const mesh = new Mesh((rig.getObjectByName(name) as Mesh).geometry, material);
    mesh.frustumCulled = false;
    materials.push(material);
    pass.add(mesh);
  }
  add('head', crop(crops.head), new Vector4(1, 0, 0, 0));
  add('head', cheek, new Vector4(0, 1, 0, 0));
  add('head', flank, new Vector4(0, 0, 1, 0));
  add('body', crop(crops.body), new Vector4(0, 0, 0, 1), -1);
  add('collar', crop(crops.collar), new Vector4(0, 0, 0, 1), 1);
  const previous = renderer.getRenderTarget();
  const clear = renderer.getClearColor(new Color());
  const alpha = renderer.getClearAlpha();
  try {
    renderer.setRenderTarget(depths);
    renderer.setClearColor(0, 0);
    renderer.render(pass, camera);
  } finally {
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear, alpha);
    for (const material of materials) material.dispose();
  }
  return { depths, datum };
}
