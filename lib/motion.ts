/** Shared timeline in seconds. The tip traverses the E's exact cut diagonal. */
export const CUT_START = 0.8;
export const CUT_END = 1.12;
export const CLEAR_END = 1.5;
export const REVEAL_SECONDS = 2.9;
export const LOGO_SCALE = 0.0085;
export const LOGO_Y = 0.45;
export const CUT_TRIANGLE = [[126,81],[126,119],[88,119]] as const;
export function logoPoint(x: number, y: number): [number, number, number] {
  return [(x - 251) * LOGO_SCALE, (100 - y) * LOGO_SCALE + LOGO_Y, 0];
}
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export function smootherstep(t: number) {
  const x = clamp01(t);
  return x*x*x*(x*(x*6-15)+10);
}
const easeOutCubic = (t: number) => { const x = 1-clamp01(t); return 1-x*x*x; };
/** Pulls back slightly before accelerating: the wind-up of the slash. Exact at 0 and 1. */
const easeInBack = (t: number, c = 1.4) => { const x = clamp01(t); return (c+1)*x*x*x - c*x*x; };
/** Overshoots and springs back; returns exactly 1 once t >= 1. */
const easeOutBack = (t: number, c = 1.3) => { const x = clamp01(t)-1; return 1 + (c+1)*x*x*x + c*x*x; };
function mix(a:number,b:number,t:number) { return a+(b-a)*t; }
export function knifePose(seconds: number, x=0, y=0, reduced=false) {
  if (reduced) seconds = REVEAL_SECONDS;
  const settleT = (seconds-CLEAR_END)/(REVEAL_SECONDS-CLEAR_END);
  // Position settles smoothly; rotation and scale spring past their rest pose.
  const settle = reduced ? 1 : smootherstep(settleT);
  const spring = reduced ? 1 : easeOutBack(settleT, 1.6);
  const pop = reduced ? 1 : easeOutBack(settleT, .8);
  const approach = easeOutCubic(seconds/(CUT_START-.12));
  const cut = easeInBack((seconds-CUT_START)/(CUT_END-CUT_START));
  const clear = easeOutCubic((seconds-CUT_END)/(CLEAR_END-CUT_END));
  const start=logoPoint(126,81), end=logoPoint(88,119);
  const tipTarget=[mix(start[0],end[0],cut)+.5*(1-approach)-.5*clear,
    mix(start[1],end[1],cut)+.15*(1-approach)-.5*clear, .12];
  // Wind-up on entry, an arc through the slash, follow-through after it.
  const swingZ = Math.PI/4 + -.2*(1-approach) - .35*clamp01(cut) - .3*clear;
  const swingX = Math.PI/2 + .4*(1-approach) - .2*clear;
  const swingY = -.3*(1-approach) + .25*clear;
  const rotation = [mix(swingX,Math.PI/2-.18,spring)+(reduced?0:y*.16*settle),
    mix(swingY,0,spring)+(reduced?0:x*.24*settle),mix(swingZ,-.36,spring)];
  // Face the knife toward the viewer first, then rotate within the screen plane.
  // Intrinsic XYZ Euler composition would instead swing the blade into depth.
  const [rx,ry,rz]=rotation.map(v=>v/2);
  const [cx,cy,cz]=[rx,ry,rz].map(Math.cos),[sx,sy,sz]=[rx,ry,rz].map(Math.sin);
  const quaternion=[sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];
  const sinceCut = seconds-CUT_END;
  const fall = reduced ? 1 : clamp01(sinceCut/.6);
  return {
    rotation, quaternion,
    scale: mix(.38,1,pop),
    tipTarget, settle,
    progress: reduced ? 1 : clamp01(seconds/REVEAL_SECONDS),
    logoOpacity: reduced ? 0 : smootherstep(seconds/.25)*(1-smootherstep((seconds-CLEAR_END)/.6)),
    // Gravity: the chip accelerates as it falls.
    chipDrop: fall*fall,
    chipOpacity: reduced ? 0 : smootherstep(seconds/.25)*(1-smootherstep((seconds-CUT_END-.3)/.4)),
    // Short decaying shudder of the logo when the blade exits the cut.
    impact: reduced || sinceCut <= 0 || sinceCut >= .35 ? 0 : Math.sin(sinceCut*55)*(1-sinceCut/.35)**2,
  };
}
/** Translate the pivot so the actual mesh tip, not the origin, touches the cut. */
export function anchoredPosition(rotatedTip: ArrayLike<number>, pose: ReturnType<typeof knifePose>) {
  return [0,1,2].map(i => (pose.tipTarget[i]-rotatedTip[i])*(1-pose.settle));
}
