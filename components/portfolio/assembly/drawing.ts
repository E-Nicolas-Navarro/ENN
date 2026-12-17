import {
  DepthTexture, Mesh, type MeshStandardMaterial, NearestFilter, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer,
} from 'three';

// A hidden-line drawing of the actual visible surfaces. The first pass
// records the normal, ink density and callout number. No triangle grid.
export function engraving(source: MeshStandardMaterial, chapter: number) {
  const light = source.color.r * .3 + source.color.g * .6 + source.color.b * .1;
  return new ShaderMaterial({
    vertexColors: true,
    uniforms: {
      paper: { value: Math.sqrt(light) },
      illuminated: { value: source.emissiveIntensity > 0 && source.emissive.getHex() !== 0 },
      glass: { value: source.transparent },
      section: { value: (chapter + 1) / 8 },
    },
    vertexShader: /* glsl */ `
      varying vec3 n;
      varying float visibility;
      void main() {
        n = normalMatrix * normal;
        visibility = color.r;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 n;
      varying float visibility;
      uniform bool glass, illuminated;
      uniform float paper, section;
      void main() {
        vec3 normal = normalize(n);
        vec3 key = normalize(vec3(-.57, .81, .39));
        float raking = max(0., dot(key, normal));
        float rim = pow(1. - clamp(normal.z, 0., 1.), 3.);
        float tone = (.13 + .7*paper) * (.21 + .65*raking + .13*normal.y);
        tone += .11*pow(max(dot(normal,normalize(vec3(.8,.42,.6))), 0.), 6.);
        tone = (tone + .16 * rim) * (.38 + .62 * visibility);
        // See the aperture through the glass, keep only the glancing rim.
        if (glass && normal.z > .45) discard;
        if (illuminated) tone = 1.;
        gl_FragColor = vec4(normal.xy * .5 + .5, tone, section);
      }
    `,
  });
}

export function createDrawing() {
  const depth = new DepthTexture(1, 1);
  const target = new WebGLRenderTarget(1, 1, {
    depthTexture: depth, magFilter: NearestFilter, minFilter: NearestFilter,
  });
  const screen = new Scene();
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    base: { value: target.texture }, distanceMap: { value: depth },
    px: { value: new Vector2() }, depthScale: { value: 1 }, pitch: { value: 1 },
    focus: { value: 0 }, emphasis: { value: 0 },
  };
  const ink = new ShaderMaterial({
    uniforms,
    depthTest: false, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D base, distanceMap;
      uniform vec2 px;
      uniform float depthScale, pitch, focus, emphasis;
      varying vec2 coord;
      vec3 unpackNormal(vec2 rg) {
        vec2 xy = rg * 2. - 1.;
        return vec3(xy, sqrt(max(0., 1. - dot(xy,xy))));
      }
      float stroke(vec2 d, vec3 n, float z) {
        vec2 uv = coord + d * px;
        vec4 sampleInk = texture2D(base, uv);
        if (sampleInk.a < .01) return 1.;
        // Compare the next sample to the local tangent plane. On a
        // sloping smooth surface depth changes do NOT constitute an edge.
        float dz = (texture2D(distanceMap,uv).r - z) * depthScale;
        float gap = smoothstep(.3, 1.7, dz * n.z - dot(n.xy, d));
        float crease = 1. - smoothstep(.43,.89, dot(n, unpackNormal(sampleInk.rg)));
        return max(.83 * gap, .66 * crease);
      }
      void main() {
        vec4 data = texture2D(base, coord);
        if (data.a < .01) discard;
        vec3 n = unpackNormal(data.xy);
        float z = texture2D(distanceMap, coord).r;
        float edge = max(max(stroke(vec2( 1,0), n,z), stroke(vec2(-1,0), n,z)),
                         max(stroke(vec2(0, 1), n,z), stroke(vec2(0,-1), n,z)));
        float h = (gl_FragCoord.x + gl_FragCoord.y) / pitch;
        float hatch = smoothstep(.70, .99, cos(h*1.44));
        float value = .041 + data.b * (.62 + .38 * hatch);
        value += .13 * pow(1. - n.z, 3.);
        value = max(value, edge * (.76 + .24*data.b));
        vec3 paper = vec3(.96, .985, .974);
        float picked = 1. - step(.045, abs(data.a - focus));
        vec3 tint = mix(paper, vec3(.53,1.,.73), picked * emphasis);
        gl_FragColor = vec4(tint * value * (1. + picked * emphasis * .36), 1.);
      }
    `,
  });
  const quad = new PlaneGeometry(2,2);
  screen.add(new Mesh(quad, ink));
  return {
    uniforms,
    resize(width: number, height: number, pixelRatio: number) {
      target.setSize(width, height);
      uniforms.px.value.set(1/width, 1/height);
      uniforms.pitch.value = pixelRatio;
    },
    draw(renderer: WebGLRenderer, scene: Scene, camera: OrthographicCamera) {
      uniforms.depthScale.value = (camera.far - camera.near) * target.height / (camera.top - camera.bottom);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, flat);
    },
    dispose() {
      target.dispose();
      quad.dispose();
      ink.dispose();
    },
  };
}
