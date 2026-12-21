// During one-time scene setup, give the browser a chance to handle input
// and paint between batches without tying progress to the display rate.
export function yieldToBrowser() {
  const { scheduler } = globalThis as { scheduler?: { yield?: () => Promise<void> } };
  return scheduler?.yield?.() ?? new Promise<void>(resolve => setTimeout(resolve, 0));
}
