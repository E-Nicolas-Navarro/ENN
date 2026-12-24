import {
  DepthTexture, DoubleSide, type IUniform, Matrix4, Mesh, type MeshStandardMaterial,
  type Object3D, OrthographicCamera, Scene, ShaderMaterial, type WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { fabricSampling } from './sentinel-cloth';
import { fieldVaryings, coatFragment, surfaceMath } from './sentinel-coating';
import { MAX_FOLD } from './sentinel-motion';

const vertexShader = /* glsl */ `
  attribute vec2 _weave;
  attribute vec3 _seam;
  uniform sampler2D cloth;
  uniform vec3 pivot;
  uniform mat3 hoodTurn, shoulders;
  uniform float hemLag;
  #ifdef ROPE
    uniform vec3 cordAt[ROPE], cordAxis[ROPE], stockAt[ROPE], stockAxis[ROPE];
    // Shortest rotation between two unit axes. Keeps the lace round.
    vec3 bend(vec3 p, vec3 a, vec3 b) {
      vec3 k = cross(a, b);
      float c = dot(a, b);
      return p * c + cross(k, p) + k * dot(k, p) / max(.02, 1. + c);
    }
  #elif defined(TIE)
    uniform float swing;
  #endif
  varying vec3 facing, stock;
  varying vec2 cut, exposure;
  ${fieldVaryings}
  ${fabricSampling}
  void main() {
    corner = vec3(0.);
    corner[gl_VertexID % 3] = 1.;
    cut = _weave * 4.;
    stock = position * 1000.;
    exposure = vec2(color.r, _seam.z);
    vec3 delta = position - pivot;
    vec3 carried = shoulders * delta;
    #ifdef HOOD
      // Keep the two tails inside the collar; follow the skull above the
      // collarbone. The crown is anchored but the exposed hem breathes.
      float high = smoothstep(-.335, -.085, position.y);
      world = pivot + mix(carried, hoodTurn * delta, high);
      facing = mix(shoulders * normal, hoodTurn * normal, high);
      vec3 gust = clothOffset(_seam.xy) * ${MAX_FOLD};
      float freeEdge = 1. - .94 * smoothstep(.025, .217, position.y);
      world += vec3(gust.x, gust.z, -gust.y) * (.25 + .75 * high) * freeEdge;
      #ifdef ROPE
        // Each vertex keeps its place around the solved centreline.
        int link = 0;
        for (int i = 1; i < ROPE - 1; i++) if (position.y < stockAt[i].y) link = i;
        float along = (stockAt[link].y - position.y) / (stockAt[link].y - stockAt[link+1].y);
        vec3 spoke = position - mix(stockAt[link], stockAt[link+1], along);
        float turn = clamp(along, 0., 1.);
        vec3 was = hoodTurn * normalize(mix(stockAxis[link], stockAxis[link+1], turn));
        vec3 now = normalize(mix(cordAxis[link], cordAxis[link+1], turn));
        world = mix(cordAt[link], cordAt[link+1], along) + bend(hoodTurn * spoke, was, now);
        facing = bend(hoodTurn * normal, was, now);
      #elif defined(TIE)
        // Bend progressively below the eyelet. The ferrule is past the
        // end of the bend, so it translates as one solid piece.
        float rootY = TIE == 1 ? -.2117 : -.1753;
        float endY = TIE == 1 ? -.311 : -.298;
        float weight = smoothstep(0., 1., (rootY-position.y)/(rootY-endY));
        world += vec3(swing, .9*abs(swing)*abs(swing), .26*abs(swing))*weight;
      #endif
    #else
      world = pivot + carried;
      facing = shoulders * normal;
      // The loose binding takes up the last few millimetres of a turn;
      // buckles and the shoulder shells remain bolted to the lower frame.
      float cuff = smoothstep(-.562, -.362, position.y) * smoothstep(.12,.275,position.z)
                 * (1. - smoothstep(.19, .36, abs(position.x)));
      if (cuff > 0.) {
        vec3 gust = clothOffset(vec2(.5 + .75*position.x, .06)) * ${MAX_FOLD};
        world += cuff * (hemLag * vec3(1., position.x*1.7, .24)
                       + .25 * vec3(gust.x, gust.z, -gust.y));
      }
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 facing, stock;
  varying vec2 cut, exposure;
  uniform vec3 dye;
  uniform float metal, rough, thread;
  uniform bool lining;
  ${surfaceMath}
  ${coatFragment}

  float basket(vec2 uv) {
    // The warp and weft are periodic in actual seam coordinates. Filter
    // each axis before it gets smaller than a pixel, especially at the lip.
    vec2 pitch = fwidth(uv);
    vec2 band = 1. - smoothstep(vec2(.29), vec2(.72), pitch);
    vec2 twill = cos(uv * 6.283185 + .56 * sin(uv.yx * 3.14159)) * band;
    return .37 * (twill.x + twill.y) + .26 * twill.x*twill.y;
  }

  void main() {
    vec3 n = normalize(facing) * (gl_FrontFacing ? 1. : -1.);
    vec3 eye = normalize(cameraPosition-world);
    vec3 sun = normalize(vec3(-1.54,.83,1.));
    vec3 sky = normalize(vec3(.78,.61,.52));
    vec3 warm = vec3(1.,.775,.514);
    vec3 cool = vec3(.65,.78,1.);
    float edge = 1.-clamp(dot(n,eye),0.,1.);
    float fibre = grain(stock*.64)-.5;
    float wear = .66*grain(stock*.028) + .34*grain(stock*.119) - .5;
    float yarn = basket(cut * thread * 2.77 + wear*.37);
    float weave = thread > 0. ? .81*yarn + .72*fibre : .15*fibre;
    float ao = clamp(exposure.x, .065, 1.);
    float sunlit = max(0., dot(sun,n))*exposure.y;
    vec3 albedo = dye * max(.11, 1. + 1.03*wear + weave);
    float occlusion = lining ? .091 + .48 * smoothstep(-.018,.23,world.z) : 1.;
    vec3 diffuse = warm*sunlit*1.48 + cool*max(dot(n,sky),0.)*.44;
    diffuse += vec3(.133,.158,.181) + max(n.y,0.) * vec3(.422,.451,.489);
    diffuse += warm*.175*max(0.,-n.y);
    vec3 light = albedo * diffuse * (1.-.79*metal) * ao;
    vec3 ray = reflect(-eye,n);
    if (metal > .15) {
      float blur = .055 + rough * rough;
      vec3 spec = warm*strip(ray,sun,vec2(.13,.39),blur)*2.1
                + cool*strip(ray,sky,vec2(.275,.41),blur)
                + warm*strip(ray,vec3(-.07,.45,.92),vec2(.34,.056),blur)*.69;
      spec += .4*max(0.,ray.y+.12)*cool;
      light += mix(vec3(.044), albedo, metal)*spec*ao;
    } else {
      float nap = .042 + .081*sunlit + .054*max(n.y,0.);
      light += nap * edge*edge * mix(cool,warm,sunlit) * ao * max(0., 1. + weave);
    }
    if (!lining) {
      light *= mix(vec3(1.28,1.35,1.41), vec3(1.03,.99,.915), sunlit);
      light += .014 * edge * ao * (1. + fibre);
    }
    #ifndef HOOD
      // The return of the cowl sits behind the neck in deep shade, not
      // directly in the window like the portion across the chest.
      float inside = (1. - smoothstep(-.064,.142,world.z)) *
                     (1. - smoothstep(.184,.287,abs(world.x)));
      occlusion *= 1. - .95 * inside;
    #endif
    light *= occlusion * (.68 + .32*ao);
    gl_FragColor = fieldColor(vec4(tone(light), 1.), false, edge * edge * edge * edge);
  }
`;

export function tailor(source: MeshStandardMaterial, hood: boolean, field: Record<string, IUniform>, tie = 0, rope = 0) {
  const lining = source.name.includes('Felt lining');
  const thread = lining ? 123 : source.name.includes('Webbing') ? 76
    : /sailcloth|bias wrap|Cotton facing/.test(source.name) ? 110 : 0;
  return new ShaderMaterial({
    name: source.name,
    defines: tie ? { HOOD: 1, TIE: tie, ...rope && { ROPE: rope } } : hood ? { HOOD: 1 } : {},
    vertexShader, fragmentShader, vertexColors: true, side: DoubleSide,
    uniforms: {
      ...field, dye: { value: source.color }, metal: { value: source.metalness },
      rough: { value: source.roughness }, thread: { value: thread }, lining: { value: lining },
    },
  });
}

// Only the hood casts the large, moving shadow across the brow. Use the same
// vertex shader and cloth offsets as the visible panel. No second head draw.
export function createHoodShadow(root: Object3D, field: Record<string, IUniform>) {
  const caster = new Scene();
  const lamp = new OrthographicCamera(-.5, .5, .5, -.5, 1, 3);
  lamp.position.set(-1.54, .83, 1.);
  lamp.lookAt(0, 0, 0);
  lamp.updateMatrixWorld();
  const vp = new Matrix4().multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
  const depth = new DepthTexture(512, 512);
  const target = new WebGLRenderTarget(512, 512, { depthTexture: depth });
  const material = new ShaderMaterial({
    vertexShader, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
    defines: { HOOD: 1 }, vertexColors: true, uniforms: field, side: DoubleSide, colorWrite: false,
  });
  root.traverse(child => {
    if (child instanceof Mesh && /sailcloth|Felt lining|Cotton facing/.test(child.material.name)) {
      caster.add(new Mesh(child.geometry, material));
    }
  });
  return {
    uniforms: { sunVP: { value: vp }, canopy: { value: depth } },
    prepare(renderer: WebGLRenderer) { return renderer.compileAsync(caster, lamp); },
    update(renderer: WebGLRenderer) {
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        renderer.render(caster, lamp);
      } finally {
        renderer.setRenderTarget(previous);
      }
    },
    dispose() { material.dispose(); target.dispose(); },
  };
}
