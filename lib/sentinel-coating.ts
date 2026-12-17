import { breakup } from './sentinel-cloud';

// Stock space for the paint and yarn, world space for the lighting.
// The field renderer and its temporary particle target both store sRGB.
export const surfaceMath = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    vec2 s = vec2(0.,1.);
    vec4 a = vec4(hash(i), hash(i+s.yxx), hash(i+s.xyx), hash(i+s.yyx));
    vec4 b = vec4(hash(i+s.xxy), hash(i+s.yxy), hash(i+s.xyy), hash(i+s.yyy));
    vec4 m = mix(a,b,f.z);
    return mix(mix(m.x,m.y,f.x), mix(m.z,m.w,f.x), f.y);
  }

  float shine(vec3 r, vec3 lamp, float spread) {
    return pow(max(0., dot(r,normalize(lamp))), spread);
  }

  // Rectangular strip lights reflected in each curved surface.
  float strip(vec3 r, vec3 centre, vec2 size, float feather) {
    vec3 z = normalize(centre);
    vec3 x = normalize(cross(vec3(0.,1.,0.),z));
    vec2 uv = abs(vec2(dot(r,x),dot(r,cross(z,x))));
    vec2 t = 1. - smoothstep(size-vec2(feather),size+vec2(feather),uv);
    return t.x*t.y * smoothstep(.05,.55,dot(r,z));
  }

  vec3 tone(vec3 a) {
    return clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);
  }

`;

export const fieldVaryings = /* glsl */ `
  varying vec3 corner;
  varying vec3 world;
`;

export const coatFragment = /* glsl */ `
  ${fieldVaryings}
  uniform bool showWire;
  uniform float sunlight, introTime, feather;
  uniform vec4 primaryOptic, secondaryOptic;
  uniform vec2 resolution;
  ${breakup}
  // Alpha is spare on an opaque surface. During the intro it carries how far
  // a point may disperse; afterwards, how edge-on it is to the camera, which
  // is where the aura's grains are born.
  vec4 fieldColor(vec4 sampleLight, bool glass, float grazing) {
    vec4 rgba = sRGBTransferOETF(sampleLight);
    vec3 color = rgba.rgb;
    if (showWire) {
      vec3 span = max(fwidth(corner), vec3(.00001));
      vec3 d = corner / span;
      float edge = 1. - smoothstep(.0, .82, min(d.x, min(d.y, d.z)));
      float density = max(span.x, max(span.y, span.z));
      float opacity = mix(.7, .07, smoothstep(.14, 1.4, density));
      vec3 shell = vec3(.018, .035, .045) + color * .28;
      float amber = smoothstep(.29, .56, color.r - color.b);
      shell += amber * color.r * vec3(.62, .31, .035);
      color = mix(shell, vec3(.79, .9, .95), edge * opacity);
    } else if (sunlight > 0.) {
      float t = dot(world, vec3(.476, .874, -.101));
      float window = 1. - smoothstep(.035, .115, abs(t - mix(.42, -.50, sunlight)));
      window *= smoothstep(0., .24, sunlight) * (1. - smoothstep(.75, 1., sunlight));
      color += window * color * max(1. - color, 0.) * vec3(.51, .32, .13);
    }
    float a = rgba.a;
    if (introTime >= 0.) {
      vec2 uv = gl_FragCoord.xy / resolution;
      // At macro scale the face fills the edge of the 4:5 amber plate.
      // Ease it into the space under the name rather than exposing a cut.
      float margin = mix(1., smoothstep(.08,.355,uv.x), feather);
      color *= margin;
      if (!glass) a = fragmentation(uv, introTime)*margin;
    } else if (!glass) {
      a = grazing;
    }
    return vec4(color, a);
  }
`;
