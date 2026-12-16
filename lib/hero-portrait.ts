// Both the sight line and the WebGL viewport follow the 4:5 image's CSS
// object-fit: cover. In a wide hero the portrait is anchored on the right.
export function portraitCrop(width: number, height: number, slot: number, position: string) {
  const [x, y] = position.split(' ').map(value => parseFloat(value) / 100);
  const w = Math.max(slot, height * .8), h = w * 1.25;
  return {
    x: width - slot + (slot - w) * x,
    y: (height - h) * y,
    w, h,
  };
}
