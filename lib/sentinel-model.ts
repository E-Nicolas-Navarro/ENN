import { SENTINEL_FIELD } from './sentinel-motion';

// Check the actual canvas before requesting the models. A device without
// WebGL 2 should go straight to its poster, not download five MB first.
export function fieldContext(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw new Error('WebGL 2 unavailable');
  return context;
}

// About and the portrait pose the same head independently. Retain the
// compressed bytes for the lifetime of the page, not a mutable scene graph.
let head: ArrayBuffer | undefined;

async function bytes(name: 'sentinel' | 'wardrobe', signal: AbortSignal) {
  let source = name === 'sentinel' ? head : undefined;
  if (!source) {
    const response = await fetch(SENTINEL_FIELD + name + '.glb', { signal });
    if (!response.ok) throw new Error('Missing Sentinel ' + name);
    source = await response.arrayBuffer();
    if (name === 'sentinel') head = source;
  }
  return source;
}

export async function loadFieldModel(name: 'sentinel' | 'wardrobe', signal: AbortSignal) {
  const [source, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    bytes(name, signal),
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  signal.throwIfAborted();
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(source, '');
}

// Keep the capability check lightweight. Once it passes, request both
// models and the renderer in parallel instead of waiting for Three first.
export async function loadPortrait(canvas: HTMLCanvasElement, signal: AbortSignal,
  overlay: HTMLCanvasElement | null) {
  const context = fieldContext(canvas);
  const [body, suit, { createSentinel }] = await Promise.all([
    loadFieldModel('sentinel', signal),
    loadFieldModel('wardrobe', signal),
    import('./sentinel-field'),
  ]);
  signal.throwIfAborted();
  return createSentinel(canvas, signal, { context, body, suit }, overlay);
}
