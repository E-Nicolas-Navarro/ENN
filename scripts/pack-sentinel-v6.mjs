/**
 * Pack Blender's per-joint streams into glTF 2.0. Standard PBR materials,
 * no images. Only the garment has a cut pattern. Motion comes from the actual constraints
 * (the moving sleeve translates and rotates, but is never scaled).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MeshoptEncoder as encoder, MeshoptSimplifier as simplifier } from 'meshoptimizer';

const [, , folder, output] = process.argv;
if (!folder || !output) throw new Error('Expected parts folder and .glb path');
const input = JSON.parse(readFileSync(join(folder, 'parts.json'), 'utf8'));
const field = input.field;
const raw = readFileSync(join(folder, 'parts.bin'));
await Promise.all([encoder.ready, simplifier.ready]);

const compression = 'EXT_meshopt_compression';
const required = [compression, 'KHR_mesh_quantization'];
const gltf = {
  asset: { version: '2.0', generator: 'ENN · Sentinel 04 / V6', extras: { source: input.source } },
  extensionsRequired: required,
  extensionsUsed: [...required, 'KHR_materials_emissive_strength'],
  buffers: [{ byteLength: 0 }, { byteLength: 0, extensions: { [compression]: { fallback: true } } }],
  bufferViews: [], accessors: [], materials: [], meshes: [], nodes: [],
  scenes: [{ nodes: [], extras: field }], scene: 0,
};
const binary = [];
const align = size => Math.ceil(size / 4) * 4;
const bytes = array => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);

function accessor(array, count, componentType, type, { kind, filter, ...opts } = {}) {
  const [bin, decoded] = gltf.buffers;
  const stride = array.byteLength / count;
  const source = kind ? encoder.encodeGltfBuffer(bytes(array), count, stride, kind) : bytes(array);
  const view = { buffer: 0, byteOffset: bin.byteLength, byteLength: source.byteLength };
  if (kind) {
    view.extensions = { [compression]: { ...view, byteStride: stride, count, mode: kind, filter } };
    view.buffer = 1;
    view.byteOffset = decoded.byteLength;
    view.byteLength = array.byteLength;
    decoded.byteLength += align(view.byteLength);
    view.target = kind === 'ATTRIBUTES' ? 34962 : 34963;
    if (kind === 'ATTRIBUTES') view.byteStride = stride;
  }
  binary.push(source, Buffer.alloc(align(source.byteLength) - source.byteLength));
  bin.byteLength += align(source.byteLength);
  const bufferView = gltf.bufferViews.push(view) - 1;
  return gltf.accessors.push({ bufferView, componentType, count, type, ...opts }) - 1;
}

const finishes = Object.keys(input.materials);
for (const name of finishes) {
  const { color, roughness, metalness, glass, light } = input.materials[name];
  const mat = {
    name,
    pbrMetallicRoughness: {
      baseColorFactor: [...color, glass ? .13 : 1],
      metallicFactor: metalness,
      roughnessFactor: roughness,
    },
  };
  if (glass) mat.alphaMode = 'BLEND';
  if (light) {
    mat.emissiveFactor = color;
    mat.extensions = { KHR_materials_emissive_strength: { emissiveStrength: light } };
  }
  gltf.materials.push(mat);
}

// Use a shared quantisation grid per assembly, large enough for the shoulders. The
// fourth (unused) component keeps positions/normals aligned for WebGL.
const scale = field ? 1 : .5;
const stride = field ? 12 : 7;
const vector = { kind: 'ATTRIBUTES', normalized: true };
let triangles = 0;
let vertices = 0;
function primitive(part) {
  const start = raw.byteOffset + part.offset;
  const data = new Float32Array(raw.buffer, start, part.vertices * stride);
  const faces = new Uint32Array(raw.buffer, start + data.byteLength, part.indices);
  const mat = input.materials[part.material];
  const xyz = new Float32Array(part.vertices * 3);
  const attributes = new Float32Array(part.vertices * 4);
  for (let i = 0; i < part.vertices; i++) {
    for (let j = 0; j < 3; j++) xyz[3*i+j] = data[stride*i+j];
    for (let j = 0; j < 4; j++) attributes[4*i+j] = data[stride*i+3+j];
  }
  // Reduce oversampled lathe rings and bevels. Retain material borders,
  // split normals, engravings and the high-curvature optical surfaces.
  const [indices] = simplifier.simplifyWithAttributes(
    faces, xyz, 3, attributes, 4, [.001, .001, .001, .00018], null,
    Math.floor(faces.length * (field ? .2 : .31) / 3) * 3,
    field ? .00057 : mat.glass ? .000065 : .00021, ['ErrorAbsolute'],
  );
  const [order, count] = encoder.reorderMesh(indices, true, true);
  const pos = new Int16Array(count * 4);
  const normal = new Float32Array(count * 4);
  const color = new Uint8Array(count * 4);
  const weave = field && new Uint16Array(count * 2);
  const seam = field && new Uint16Array(count * 4);
  const min = [32767, 32767, 32767], max = [-32767, -32767, -32767];
  for (let src = 0; src < order.length; src++) {
    const dst = order[src];
    if (dst === 0xffffffff) continue;
    for (let c = 0; c < 3; c++) {
      const q = Math.round(xyz[src*3+c] * 32767 / scale);
      if (!Number.isFinite(q) || Math.abs(q) > 32767) throw new Error(part.node + ': out of range');
      pos[4*dst+c] = q;
      normal[4*dst+c] = attributes[4*src+c];
      min[c] = Math.min(min[c], q);
      max[c] = Math.max(max[c], q);
      color[4*dst+c] = Math.round(attributes[4*src+3] * 63) * 4;
    }
    color[4*dst+3] = 255;
    if (field) {
      const start = stride * src + 7;
      const unit = k => Math.min(65535, Math.max(0, Math.round(data[start + k] * 65535)));
      weave[2*dst] = unit(0);
      weave[2*dst+1] = unit(1);
      seam[4*dst] = unit(2);
      seam[4*dst+1] = unit(3);
      seam[4*dst+2] = unit(4); // visibility of the winter sun
    }
  }
  vertices += count;
  triangles += indices.length / 3;
  const oct = encoder.encodeFilterOct(normal, count, 4, 8);
  const short = count < 65535;
  const index = short ? new Uint16Array(indices) : indices;
  return {
    attributes: {
      POSITION: accessor(pos, count, 5122, 'VEC3', { ...vector, min, max }),
      NORMAL: accessor(oct, count, 5120, 'VEC3', { ...vector, filter: 'OCTAHEDRAL' }),
      COLOR_0: accessor(color, count, 5121, 'VEC3', vector),
      ...field && {
        _WEAVE: accessor(weave, count, 5123, 'VEC2', vector),
        _SEAM: accessor(seam, count, 5123, 'VEC3', vector),
      },
    },
    material: finishes.indexOf(part.material),
    extras: part.linkage,
    indices: accessor(index, indices.length, short ? 5123 : 5125, 'SCALAR', { kind: 'TRIANGLES' }),
  };
}

const length = input.frames + 1;
const times = Float32Array.from({ length }, (_, i) => i / input.fps);
const time = !field && accessor(times, length, 5126, 'SCALAR', { min: [0], max: [times.at(-1)] });
const clip = { name: 'Giro', channels: [], samplers: [] };
for (const name of input.nodes) {
  const primitives = input.primitives.filter(p => p.node === name).map(primitive);
  const mesh = gltf.meshes.push({ name, primitives }) - 1;
  const samples = input.motion[name];
  const object = { name, mesh, scale: [scale, scale, scale] };
  const node = gltf.nodes.push(object) - 1;
  gltf.scenes[0].nodes.push(node);
  if (!samples) continue;
  object.translation = samples[0].slice(0, 3);
  for (const [path, n, from] of [['translation', 3, 0], ['rotation', 4, 3]]) {
    const values = samples.flatMap(frame => frame.slice(from, from + n));
    if (values.every((v, i) => Math.abs(v - values[i%n]) < 1e-7)) continue;
    const output = accessor(new Float32Array(values), length, 5126, 'VEC' + n);
    const sampler = clip.samplers.push({ input: time, output, interpolation: 'LINEAR' }) - 1;
    clip.channels.push({ sampler, target: { node, path } });
  }
}
if (clip.channels.length) gltf.animations = [clip];

const json = Buffer.from(JSON.stringify(gltf));
const size = align(json.length);
const binLength = gltf.buffers[0].byteLength;
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + size + binLength, 8);
header.writeUInt32LE(size, 12);
header.write('JSON', 16);
const chunk = Buffer.alloc(8);
chunk.writeUInt32LE(binLength);
chunk.write('BIN\0', 4);
const file = Buffer.concat([header, json, Buffer.alloc(size - json.length, 32), chunk, ...binary]);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, file);
if (field) {
  const pattern = readFileSync(join(folder, 'pattern.bin'));
  if (pattern.length !== 33 * 17 * 3 * 4) throw new Error('Invalid NeDO pattern');
  writeFileSync(join(dirname(output), 'pattern.bin'), pattern);
}
console.log({ vertices, triangles, bytes: file.length, channels: clip.channels.length });
