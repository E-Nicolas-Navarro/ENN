// A shared travel field binds line, grain and material to the same point.
// Angular offsets let the strokes run around each ring before moving on.
const path = /* glsl */ `
  float route(vec3 ray) {
    float r = length(ray * vec3(.94, .89, .82));
    float a = atan(ray.y, ray.x + .000001);
    float sweep = .18 * sin(a + 15.*r) + .075 * sin(3.*a - 26.*r);
    float ramp = .032 * sin(27.*ray.x + 9.*ray.y) * smoothstep(.07, .22, r);
    return clamp(r + min(r, .136) * sweep + ramp, 0., .99);
  }
`;

// Reproject the 3D anchor into the live shot. Measure the wave in metres
// on the plane through that hit, so a recess cannot leave a second island
// of ink behind the front. Only the perimeter changes, never the wake.
const retrace = /* glsl */ `
  #include <packing>
  uniform sampler2D hit;
  struct Anchor { float slot; vec2 uv; mat4 local; float radius; float strength; };
  uniform Anchor fresh, prior;
  uniform vec3 fallback;
  uniform mat4 toClip;
  uniform vec4 gate;

  float strokeAt(Anchor tap, vec2 uv) {
    if (tap.strength == 0.) return 0.;
    float z = unpackRGBAToDepth(texture2D(hit,vec2(.25+.5*tap.slot,.5)));
    vec4 p = tap.local * vec4(vec3(tap.uv,z)*2. - 1., 1.);
    vec3 origin = z > .99999 ? fallback : p.xyz / p.w;
    vec4 centre = toClip * vec4(origin,1.);
    vec2 delta = ((uv*2.-1.)*centre.w - centre.xy) * gate.xy;
    float a = atan(delta.y,delta.x+.000001) + 2.8*origin.x - 1.6*origin.y;
    float r = tap.radius;
    // At any bearing the two edges move out together. Broad overlapping
    // swells break the circle, without randomising the distance per pixel.
    float swell = .135*sin(2.*a + .94 + 1.7*r)
                + .167*sin(3.*a - .47 - 2.1*r)
                + .078*sin(5.*a + 1.83 + 2.8*r)
                + .041*sin(8.*a + .15 - 1.6*r);
    float front = r + r/(1.+2.3*r)*swell;
    float d = front - length(delta);
    return tap.strength * smoothstep(-.020,.004,d) * (1.-smoothstep(.004,.043,d));
  }
`;

export const normalPass = /* glsl */ `
  uniform vec3 lens;
  varying vec3 world;
  #ifdef HEAD
    varying vec3 eyeNormal;
  #else
    varying vec3 facing;
  #endif
  ${path}
  void main() {
    #ifdef HEAD
      vec3 n = eyeNormal;
    #else
      vec3 n = gl_FrontFacing ? facing : -facing;
    #endif
    n = normalize(mat3(viewMatrix) * n);
    gl_FragColor = vec4(.5 + .5*n.xy, route(world-lens), .6 + .39*n.z);
  }
`;

const contours = /* glsl */ `
  uniform sampler2D surface, distances;
  uniform vec2 pixel;
  uniform float focal, farDepth;
  varying vec2 coord;
  vec3 normalOf(vec4 d) { return vec3(2.*d.rg - 1., (d.a-.6)/.39); }
  float mark(vec2 s, vec3 n, float depth, float tangent) {
    vec2 uv = coord + pixel * s;
    vec4 d = texture2D(surface, uv);
    if (d.a < .1) return 1.;
    // Test the next pixel against the local tangent plane: only a step
    // in depth or a hard change in the normal leaves ink. No triangulation.
    float stepZ = (texture2D(distances, uv).r - depth) * tangent;
    float gap = smoothstep(.45, 2., stepZ - dot(s,n.xy));
    float crease = 1. - smoothstep(.41, .94, dot(n,normalOf(d)));
    return max(.8*gap, .64*crease);
  }
  float edgeAt(vec3 n, float z) {
    // A perspective depth step depends on the distance at *this* pixel
    // and the off-axis ray, especially with the camera inside the hood.
    vec2 ray = (2.*coord - 1. + gate.zw) * gate.xy;
    float tangent = (n.z - dot(n.xy,ray)) * focal / (farDepth - z);
    return max(max(mark(vec2(-1,0), n,z,tangent), mark(vec2(1,0), n,z,tangent)),
                     max(mark(vec2(0,-1), n,z,tangent), mark(vec2(0,1), n,z,tangent)));
  }
`;

export const compose = /* glsl */ `
  ${retrace}
  ${contours}
  uniform float trace, paint, fade, shade;
  void main() {
    vec4 d = texture2D(surface, coord);
    if (d.a < .1) {
      gl_FragColor = vec4(0., 0., 0., fade);
      return;
    }
    float stock = smoothstep(-.075,.078,paint-d.b);
    float cover = (1.-stock)*fade;
    float wave = max(strokeAt(fresh,coord), strokeAt(prior,coord));
    if (max(cover,wave) < .001) discard;
    vec3 n = normalOf(d);
    float z = texture2D(distances, coord).r;
    float line = edgeAt(n,z);
    // The press borrows only the drawing's edges, not its black negative.
    // During the dolly it can only light material already in view.
    float glint = wave * smoothstep(.06,.75,line) * (1.-cover);
    float opacity = cover + glint;
    if (opacity < .001) discard;
    float front = trace - d.b;
    float ink = smoothstep(-.025,.012,front);
    float hot = 1. - smoothstep(.0, .058, abs(front));
    float sheen = pow(max(0., 1.-n.z), 4.);
    float value = (.009 + .105*sheen + .79*line) * ink * (1. + .68*hot);
    value *= mix(1., smoothstep(.36,.615,coord.x), shade);
    gl_FragColor = vec4(vec3(.94,.976,1.) * mix(value,1.,glint/opacity), opacity);
  }
`;

// Call the existing motor / garment vertex program first. This also keeps
// the two hanging straps, piston strokes and iris coupled to their grains.
export const grainVertex = (pose: string) => /* glsl */ `
  #define main poseSkin
  ${pose}
  #undef main
  ${path}
  uniform vec3 lens;
  uniform float trace, paint, pitch, age;
  varying float light, surfaceDust;
  vec3 noise(vec3 v) {
    v = fract(v * vec3(.11379,.1099,.0973));
    v += dot(v, v.yxz + 17.71);
    return fract((v.xxy + v.yzz)*v.zyx);
  }
  void main() {
    poseSkin();
    float r = route(world-lens);
    vec3 seed = noise(position * 2212. + float(gl_VertexID % 1837));
    vec3 dir = noise(seed * 71.3) * 2. - 1.;
    float travel = trace - r + .05 * (seed.y-.5);
    surfaceDust = 1. - smoothstep(-.06, .08, paint-r);
    float show = smoothstep(-.17, -.045, travel);
    if (show < .001 || surfaceDust < .001) {
      light = 0.;
      gl_Position = vec4(3.,3.,3.,1.);
      gl_PointSize = 1.;
      return;
    }
    float free = 1. - smoothstep(-.135, .012, travel);
    float amplitude = free*free*(.031 + min(.22,r*.48));
    vec3 flow = vec3(-dir.y,dir.x,dir.z) * sin(3.2*free + 2.*seed.z);
    vec3 grain = world + (dir + flow + vec3(-.46,.22,.12)) * amplitude;
    gl_Position = projectionMatrix * viewMatrix * vec4(grain,1.);
    // The dense macro sample would otherwise collapse into a white disc.
    // Thin the same stable subset as the lens recedes (no random respawn).
    float macro = 1. - smoothstep(.47, 1.56, gl_Position.w);
    float keep = .25 + .75 * max(macro,smoothstep(.057,.083,r));
    show *= 1. - smoothstep(keep-.06, keep+.06, seed.z);
    float bright = seed.x*seed.x;
    float twinkle = .87 + .13 * sin(7.*age + 32.*seed.z);
    light = show * (.36+.82*bright) * twinkle * (1. + .65*free);
    gl_PointSize = max(1.3, pitch * (1.32 + 1.31*bright + .8*macro + .53*free));
  }
`;

export const grainFragment = /* glsl */ `
  uniform sampler2D distances;
  uniform vec2 pixel;
  uniform float fade, shade;
  varying float light, surfaceDust;
  void main() {
    vec2 uv = gl_FragCoord.xy*pixel;
    float depth = texture2D(distances,uv).r;
    float visible = fade * surfaceDust;
    float behind = smoothstep(.00008, .003, gl_FragCoord.z-depth);
    float core = 1. - smoothstep(.12,.51,length(gl_PointCoord-.5));
    float margin = mix(1., smoothstep(.26,.58,gl_FragCoord.x*pixel.x), shade);
    gl_FragColor = vec4(.955,.986,1.,core * light * margin * visible * (1.-.945*behind));
  }
`;
