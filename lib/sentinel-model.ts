import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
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

export async function loadFieldModel(name: 'sentinel' | 'wardrobe', signal: AbortSignal) {
  let source = name === 'sentinel' ? head : undefined;
  if (!source) {
    const response = await fetch(SENTINEL_FIELD + name + '.glb', { signal });
    if (!response.ok) throw new Error('Missing Sentinel ' + name);
    source = await response.arrayBuffer();
    if (name === 'sentinel') head = source;
  }
  signal.throwIfAborted();
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(source, '');
}
