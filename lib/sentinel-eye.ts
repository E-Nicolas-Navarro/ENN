// The live position of the Sentinel's large lens (the rig's secondary optic) in the portrait's logical
// 800 × 1000 space, written by the hero render loop (lib/sentinel-field.ts)
// and read by overlays that converge on it (components/HeroPerspective.tsx).
// NaN until the first frame.
export const sentinelEye = { x: NaN, y: NaN };
