import sharp from 'sharp';
import { stat } from 'node:fs/promises';
const source = new URL('../public/brand/enn-hero.png', import.meta.url);
for (const width of [1600, 800]) {
  const output = new URL(`../public/brand/enn-hero${width === 800 ? '-800' : ''}.webp`, import.meta.url);
  await sharp(source.pathname).resize({ width }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(output.pathname);
  console.log(`${width}px: ${Math.round((await stat(output)).size / 1024)} KB`);
}
