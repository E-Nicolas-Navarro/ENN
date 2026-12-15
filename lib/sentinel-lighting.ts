// The base plate is already lit in Cycles. Evaluate the *change* in
// illumination only. Both light lobes stay fixed in world space as the
// ceramic plates turn and the camera moves around the retaining rings.
export const relight = `
uniform vec3 eye, home;
#ifdef HEAD
uniform mat3 turn;
uniform vec3 pivot;
varying vec3 restPoint, restNormal;

vec3 arcade(vec3 r) {
  vec3 key = normalize(vec3(-1.54, -1., .83));
  float lowSun = pow(max(0., dot(r, key)), 38.);
  float pane = smoothstep(.12, .28, r.z) * (1. - smoothstep(.62, .83, r.z));
  float wall = smoothstep(.32, .67, -r.x) * (1. - smoothstep(.20, .41, r.y));
  float mullion = .59 + .41 * smoothstep(.09, .24, abs(sin(12. * r.y + r.z)));
  return vec3(.96, .76, .47) * lowSun + vec3(.42, .61, .77) * pane * wall * mullion;
}

vec3 relightMask(vec3 color, float lens) {
  vec3 n = normalize(restNormal);
  vec3 moved = turn * (restPoint - pivot) + pivot;
  vec3 v0 = normalize(home - restPoint);
  vec3 v1 = normalize(eye - moved);
  n *= dot(n, v0) < 0. ? -1. : 1.;
  vec3 facing = turn * n;
  vec3 key = normalize(vec3(-1.54, -1., .83));
  float diffuse = max(0., dot(facing, key)) - max(0., dot(n, key));
  vec3 change = arcade(reflect(-v1, facing)) - arcade(reflect(-v0, n));
  float luma = dot(color, vec3(.27, .64, .09));
  float metal = smoothstep(.055, .18, luma) * (1. - smoothstep(.39, .78, luma));
  float specular = mix(.049, .186, metal) + .155 * lens;
  vec3 direct = color * diffuse * (.38 - .24 * lens);
  return max(vec3(0.), color + direct + specular * change * (1. - color * .65));
}
#elif defined(PISTONS)
varying vec3 rodNormal;
varying vec2 clearance;
varying vec3 shaftPoint;

vec3 chrome(vec3 color) {
  // The rod slides through a close-fitting wiper. Occlusion follows the
  // moving seal, while the hard reflection runs along the steel, not the UV.
  vec3 r = reflect(normalize(shaftPoint - eye), normalize(rodNormal));
  float glint = pow(max(0., dot(r, normalize(vec3(-.74, -.65, -.12)))), 34.);
  float light = smoothstep(.0, .010, min(clearance.x, clearance.y));
  return (color + .28 * vec3(1., .85, .61) * glint) * mix(.51, 1., light);
}
#endif
`;

