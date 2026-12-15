/**
 * Framebuffer budget. DPR is capped at 2 so HiDPI screens (e.g. 1.6x scaling) render
 * at native sharpness; total pixels stay bounded for very large windows. Textures stay 1K.
 */
export const GPU_BUDGET = { maxDpr: 2, maxPixels: 2_600_000, textureSize: 1024 } as const;
export function renderSize(width:number,height:number,dpr:number) {
  const w=Math.max(1,width), h=Math.max(1,height);
  const ratio=Math.min(Math.max(.1,dpr),GPU_BUDGET.maxDpr,Math.sqrt(GPU_BUDGET.maxPixels/(w*h)));
  return { width:Math.max(1,Math.floor(w*ratio)), height:Math.max(1,Math.floor(h*ratio)) };
}
