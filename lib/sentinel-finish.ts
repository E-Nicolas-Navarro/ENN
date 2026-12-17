import { Color, type IUniform, MeshStandardMaterial, ShaderMaterial } from 'three';
import { fieldVaryings, coatFragment, surfaceMath } from './sentinel-coating';

// The mesh carries real split normals and one scalar of *local* visibility.
// The studio is analytic: no UVs, photograph, screen-space card or cubemap.
const vertexShader = /* glsl */ `
  varying vec3 eyeNormal;
  varying vec3 stock;
  varying float visibility;
  #ifdef FIELD
    ${fieldVaryings}
  #endif
  void main() {
    #ifdef FIELD
      world = (modelMatrix * vec4(position,1.)).xyz;
      eyeNormal = mat3(modelMatrix) * normal;
      corner = vec3(0.);
      corner[gl_VertexID % 3] = 1.;
    #else
      eyeNormal = normalMatrix * normal;
    #endif
    stock = position * 500.0; // quantised in half metres, grain in millimetres
    visibility = color.r;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 eyeNormal;
  varying vec3 stock;
  varying float visibility;
  uniform vec3 enamel;
  uniform vec3 radiance;
  uniform float metal;
  uniform float rough, cylinder;
  uniform bool optical;
  uniform bool clay;

  #ifdef FIELD
    ${coatFragment}
    uniform float ignite, focus, clock;
    uniform vec2 gaze, pulse;
    uniform vec3 lampColor;
    uniform sampler2D canopy;
    uniform mat4 sunVP;
    float daylight(vec3 pt) {
      vec3 q = .5 + .5 * (sunVP * vec4(pt,1.)).xyz;
      // Spiral disk in the plane of the low winter sun. Depth is linear in
      // its orthographic frame. Use metres, not the display pixel pitch.
      vec2 ray = vec2(.0047,0.);
      mat2 spiral = mat2(-.737,.675,-.675,-.737);
      float shade = 0.;
      for (int i = 0; i < 16; ++i) {
        float test = texture2D(canopy, q.xy + ray * sqrt(float(i))).r;
        shade += smoothstep(.001,.013,q.z - test);
        ray = spiral * ray;
      }
      return 1. - shade * .0625;
    }
  #endif
  ${surfaceMath}
  void main() {
    vec3 n = normalize(eyeNormal);
    #ifdef FIELD
      vec3 v = normalize(cameraPosition - world);
      vec3 sun = normalize(vec3(-1.54,.83,1.));
    #else
      vec3 v = vec3(0.,0.,1.);
      vec3 sun = normalize(vec3(-.77,.57,.74));
    #endif
    vec3 ray = reflect(-v, n);
    float edge = pow(1. - clamp(dot(n,v),0.,1.), 4.);
    vec3 east = normalize(vec3(.72,.24,.75));
    vec3 rim = normalize(vec3(.71,.54,-.58));
    vec3 west = normalize(vec3(-.83,-.14,-.58));
    vec3 warm = vec3(1.,.831,.618);
    vec3 cool = vec3(.66,.799,1.);
    // Scatter is measured radially inside each real objective in the
    // stock's frame. It therefore stays behind the glass while orbiting.
    vec2 axis = stock.xy - vec2(75.,171.);
    #ifdef FIELD
      axis -= gaze * (stock.x > 0. ? 3.9 : 1.85);
    #endif
    float survey = smoothstep(178.,190.,stock.z) * exp(-length(axis)*.114);
    float small = smoothstep(181.,191.,stock.z) * exp(-length(axis+vec2(150.,0.))*.19);
    #ifdef FIELD
      // Preserve the hue through the highlight rolloff. The glass and the
      // small lights respond on separate circuits, not the camera motor.
      vec3 lamp = lampColor * sqrt(lampColor);
      vec3 objective = lamp * ignite * (.72 + .25 * focus + 1.44 * pulse.x)
        * (.93 + .07 * sin(clock * 1.3 - .6));
    #else
      vec3 objective = vec3(1.,.247,.018);
    #endif
    if (optical) {
      float key = strip(ray,sun,vec2(.121,.376),.038);
      float line = strip(ray,vec3(-.125,.59,.96),vec2(.224,.033),.021);
      float side = strip(ray,east,vec2(.29,.37),.093);
      vec3 reflection = warm * (1.56*key + .91*line) + cool * .68*side;
      #ifdef FIELD
        // Long mullioned highlight in the curved coating. Only the glass
        // receives the reflection, not the emissive return behind it.
        float arcade = strip(ray,vec3(-.775,.35,.68),vec2(.38,.24),.033);
        float bars = smoothstep(.18,.31,abs(sin(ray.x*31. + ray.y*9.)));
        reflection += arcade * mix(.095,.64,bars) * vec3(.62,.93,1.);
        key = .68*key + arcade * bars * .46;
      #endif
      vec3 coat = mix(vec3(.12,.037,.014), vec3(.054,.144,.143), smoothstep(.02,.8,n.y));
      coat += survey*objective*.91 + small*objective*.24;
      float a = .112 + .76*key + .55*line + .22*side + edge*.66;
      gl_FragColor = vec4(tone(coat+reflection),clamp(a,0.,1.));
    } else {
      float ao = clamp(visibility,0.,1.);
      vec3 base = clay ? vec3(.45,.44,.421) : enamel;
      #ifdef FIELD
        // The GLB's warm emitters have orange enamel too. Change those
        // inserts only; the ochre calibration marks are paint, not LEDs.
        if (radiance.r > 0.) base = lamp * .16;
      #endif
      float m = clay ? .08 : metal;
      float r = clay ? .61 : rough;
      if (!clay) {
        float variation = .42*grain(stock*.067) + .43*grain(stock*.38)
                        + .15*grain(stock*1.52) - .5;
        base *= 1. + variation * .56;
        if (base.r > base.b*4.) base.gb *= vec2(.58,.49);
        r = clamp(r + variation*.24,.08,.89);
      }
      vec3 diffuse = warm*max(dot(n,sun),0.)*1.27 + cool*max(dot(n,east),0.)*.303;
      diffuse += max(dot(n,rim),0.)*cool*1.38 + max(dot(n,west),0.)*warm*.72;
      diffuse += vec3(.12,.127,.15) + cool*.31*max(n.y,0.) + warm*.18*max(-n.y,0.);
      float width = r*r*1.22 + .04;
      vec3 spec = warm*strip(ray,sun,vec2(.164,.398),width)*1.47
                + cool*strip(ray,east,vec2(.262,.31),width)*.73
                + warm*strip(ray,vec3(-.07,.45,.92),vec2(.35,.043),width)*.48
                + cool*strip(ray,rim,vec2(.122,.47),width)*1.62
                + warm*strip(ray,west,vec2(.219,.4),width)*.95;
      spec += shine(ray,sun,14./width)*warm*1.72 + shine(ray,rim,16./width)*cool*2.1;
      spec += .36*max(ray.y+.23,0.)*cool + .21*max(-ray.y,0.)*warm;
      vec3 f = mix(vec3(.04),base,m);
      vec3 light = diffuse*base*(1.-.81*m)*ao*ao;
      light += mix(f,vec3(.64),edge) * spec * (1.-.71*r) * ao;
      light += edge * vec3(.064,.075,.1)*ao;
      #ifdef FIELD
        float open = smoothstep(.015,.224, world.z - .16*world.x);
        float sunlit = daylight(world);
        vec3 bounce = mix(vec3(.23,.25,.31), vec3(1.18,1.058,.985), sunlit);
        light *= mix(.264, 1., open) * bounce;
        float cathode = step(5.,radiance.r);
        float reply = mix(pulse.y, pulse.x, cathode);
        float idle = .91 + .09 * sin(clock * 1.3 + cathode);
        light += lamp * radiance.r * ignite * (.42 * idle + .82 * reply);
        light += objective * (survey*.71 + small*.181) * max(.37,ao);
      #else
        if (!clay) {
          light += radiance*vec3(.84,.49,.152);
          light += objective * (survey*.77 + small*.116) * ao;
        }
      #endif
      // In a lathe mesh both end rings are hidden in the socket and the
      // wiper. Interpolating their AO makes even the extended shaft black.
      // Use a long highlight that travels with the exposed metal instead.
      if (!clay && cylinder > 0.) {
        #ifdef FIELD
          float crossSection = (mat3(viewMatrix) * n).x;
        #else
          float crossSection = n.x;
        #endif
        float broad = exp(-8. * pow(abs(crossSection + .17), 2.));
        float line = exp(-68. * pow(abs(crossSection + .29), 2.));
        float returnLight = exp(-58. * pow(abs(crossSection - .59), 2.));
        vec3 stripe = (.039 + .39 * broad) * cool + 1.31 * line * warm + .296*returnLight*cool;
        light += cylinder * stripe * (.48 + .52*max(dot(n,v),0.));
      }
      gl_FragColor = vec4(tone(light),1.);
    }
    #ifdef FIELD
      gl_FragColor = fieldColor(gl_FragColor, optical, edge);
    #else
      #include <colorspace_fragment>
    #endif
  }
`;

export function finish(source: MeshStandardMaterial, clay: { value: boolean }, field?: Record<string, IUniform>) {
  return new ShaderMaterial({
    name: source.name,
    vertexShader,
    fragmentShader,
    defines: field ? { FIELD: 1, HEAD: 1 } : {},
    vertexColors: true,
    transparent: source.transparent,
    depthWrite: !source.transparent,
    uniforms: {
      ...field, clay,
      enamel: { value: source.color.clone() },
      radiance: { value: new Color().copy(source.emissive).multiplyScalar(source.emissiveIntensity) },
      metal: { value: source.metalness },
      rough: { value: source.roughness },
      cylinder: { value: source.name.endsWith('Bright cut') ? 1 : source.name.endsWith('Phosphate') ? .12 : 0 },
      optical: { value: source.transparent },
    },
  });
}
