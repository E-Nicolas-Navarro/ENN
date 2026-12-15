/** Single-pass studio metal. Analytic reflections: no environment textures or PMREM. */
export const ennShader = /* wgsl */ `
struct Params { mvp: mat4x4f, model: mat4x4f, eye: vec4f, light: vec4f, finish: vec4f };
@group(0) @binding(0) var<uniform> params: Params;
struct VertexOut { @builtin(position) clip: vec4f, @location(0) world: vec3f, @location(1) normal: vec3f };
@vertex fn vs_main(@location(0) position: vec3f, @location(1) normal: vec3f) -> VertexOut {
  var out: VertexOut;
  let world = params.model * vec4f(position, 1.0);
  out.clip = params.mvp * vec4f(position, 1.0);
  out.world = world.xyz;
  out.normal = (params.model * vec4f(normal, 0.0)).xyz;
  return out;
}
fn band(value: f32, width: f32) -> f32 { let x = value / width; return exp(-x*x); }
fn aces(x: vec3f) -> vec3f { return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), vec3f(0.0), vec3f(1.0)); }
@fragment fn fs_main(v: VertexOut) -> @location(0) vec4f {
  let n = normalize(v.normal);
  let view = normalize(params.eye.xyz - v.world);
  let light = normalize(params.light.xyz - v.world);
  let halfVector = normalize(view + light);
  let ndv = max(dot(n, view), 0.001);
  let ndl = max(dot(n, light), 0.0);
  let ndh = max(dot(n, halfVector), 0.0);
  let r = reflect(-view, n);
  let graphite = params.finish.x;
  let roughness = mix(0.18, 0.37, graphite);
  let panelWidth = mix(0.12, 0.28, graphite);
  let upper = band(r.y - 0.25 + params.light.x*0.045, panelWidth);
  let side = band(r.x + r.y*0.18 - 0.48, panelWidth*0.5);
  let lower = band(r.y + 0.68, panelWidth*0.7);
  let env = vec3f(0.06,0.075,0.10) + vec3f(2.0,2.05,2.12)*upper + vec3f(1.3,1.45,1.7)*side + vec3f(0.48,0.42,0.33)*lower;
  let f0 = mix(vec3f(0.64,0.68,0.72), vec3f(0.13,0.14,0.16), graphite);
  let fresnel = f0 + (vec3f(1.0)-f0)*pow(1.0-ndv,5.0);
  let a2 = roughness*roughness*roughness*roughness;
  let denom = ndh*ndh*(a2-1.0)+1.0;
  let distribution = a2 / max(3.14159265*denom*denom,0.00001);
  let k = (roughness+1.0)*(roughness+1.0)/8.0;
  let geometryTerm = ndv/(ndv*(1.0-k)+k) * ndl/(ndl*(1.0-k)+k);
  let specular = fresnel * distribution * geometryTerm / max(4.0*ndv*ndl,0.001);
  let diffuse = mix(vec3f(0.035),vec3f(0.025,0.028,0.033),graphite)*ndl;
  let color = (env*fresnel + specular*ndl*2.3 + diffuse)*params.light.w;
  return vec4f(pow(aces(color),vec3f(1.0/2.2)),1.0);
}`;
