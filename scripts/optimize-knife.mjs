// Keep the master untouched. Build a 2K web variant with embedded textures.
import fs from 'node:fs/promises';
import sharp from 'sharp';
const low = process.argv.includes('--low');
const size = low ? 1024 : 2048;
const input = await fs.readFile(new URL('../public/models/knife.glb', import.meta.url));
const jsonLength = input.readUInt32LE(12);
const gltf = JSON.parse(input.subarray(20, 20 + jsonLength).toString());
const binary = input.subarray(28 + jsonLength);
const replacements = new Map();
for (const image of gltf.images) {
  const view = gltf.bufferViews[image.bufferView];
  const bytes = binary.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  const pipeline = sharp(bytes).resize(size, size, { fit: 'inside', withoutEnlargement: true }).removeAlpha();
  // Preserve normal maps losslessly; JPEG for base color and packed metallic/roughness.
  const isNormal = image.name.includes('Normal');
  const out = await (isNormal ? pipeline.png({ compressionLevel: 9 }) : pipeline.jpeg({ quality: 92, chromaSubsampling: '4:4:4' })).toBuffer();
  replacements.set(image.bufferView, out);
  image.mimeType = isNormal ? 'image/png' : 'image/jpeg';
}
const parts = []; let offset = 0;
for (let i = 0; i < gltf.bufferViews.length; i++) {
  const view = gltf.bufferViews[i];
  const bytes = replacements.get(i) || binary.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  view.byteOffset = offset; view.byteLength = bytes.length;
  parts.push(bytes); offset += bytes.length;
  const padding = (4 - offset % 4) % 4;
  if (padding) { parts.push(Buffer.alloc(padding)); offset += padding; }
}
gltf.buffers[0].byteLength = offset;
let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
const head = Buffer.alloc(20); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + offset, 8); head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
const binHead = Buffer.alloc(8); binHead.writeUInt32LE(offset); binHead.writeUInt32LE(0x004e4942, 4);
const result = Buffer.concat([head, json, binHead, ...parts]);
await fs.writeFile(new URL(low ? '../public/models/knife-low.glb' : '../public/models/knife-web.glb', import.meta.url), result);
console.log(`Knife web: ${(result.length / 1e6).toFixed(2)} MB (master: ${(input.length / 1e6).toFixed(2)} MB)`);
