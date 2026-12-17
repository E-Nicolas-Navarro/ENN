import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, LineSegments, ShaderMaterial } from 'three';

// Compass arcs and tangents, in metres in the optical rail's local frame.
// These move in perspective with the lens rather than floating over the page.
export function createRuling() {
  const points: number[] = [], timing: number[] = [];
  function arc(cx: number, cy: number, z: number, r: number, at: number, seconds: number,
    opacity: number, from = 0, span = 2*Math.PI) {
    const count = Math.ceil(Math.abs(span)*46);
    for (let i = 0; i < count; i++) {
      for (const f of [i/count, (i+1)/count]) {
        const theta = from + span*f;
        points.push(cx+r*Math.cos(theta), cy+r*Math.sin(theta), z);
        timing.push(at+seconds*f, opacity);
      }
    }
  }
  function line(x: number, y: number, dx: number, dy: number, start: number, opacity: number) {
    points.push(x,y,0, x+dx,y+dy,0);
    timing.push(start, opacity, start+.74, opacity);
  }
  arc(0,0,0,.044,0,.72,.56,-1.2);
  arc(0,0,0,.054,.06,.91,.38,2.8,-5.8);
  arc(0,0,0,.060,.18,.53,.5,-2.8,2.1);
  arc(-.15,0,-.01049,.039,.68,.82,.61,2.2);
  arc(-.15,0,-.01049,.046,.81,.46,.4,.45,-3.2);
  for (const s of [-1,1]) {
    line(0,0,s*.53,0,.18,.26);
    line(0,0,0,s*.37,.28,.25);
    line(-.15,0,0,s*.48,.86,.26);
    line(0,.15,s*.58,0,1.06,.31);
    line(-.15,-.204,s*.7,0,1.38,.31);
    line(.054,0,0,s*.46,.66,.25);
    line(-.15,0,s*.67,s*.286,1.03,.42);
  }
  arc(0,0,0,.150,.46,1.36,.47,Math.PI);
  arc(-.15,0,0,.204,.85,1.18,.34,-2.05);
  arc(.096,-.19,-.07,.372,1.09,.94,.33,1.36,2.45);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('timing', new Float32BufferAttribute(timing, 2));
  const material = new ShaderMaterial({
    uniforms: { age: { value: 0 }, ink: { value: 0 }, left: { value: 0 } },
    transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */ `
      attribute vec2 timing;
      varying vec2 stroke;
      void main() {
        stroke = timing;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 stroke;
      uniform float age, ink, left;
      void main() {
        float t = age - stroke.x;
        float tip = smoothstep(-.075,.0,t) * (1. - .46*smoothstep(.01,.21,t));
        float quiet = left > 0. ? smoothstep(.45*left, left, gl_FragCoord.x) : 1.;
        gl_FragColor = vec4(.95,.98,1., ink * tip * stroke.y * quiet);
      }
    `,
  });
  const guides = new LineSegments(geometry,material);
  function expose(age: number, ink: number, left: number) {
    material.uniforms.age.value = age;
    material.uniforms.ink.value = ink;
    material.uniforms.left.value = left;
    guides.visible = ink > 0;
  }
  return { guides, expose };
}
