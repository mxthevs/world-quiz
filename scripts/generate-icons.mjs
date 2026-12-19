// Generates the app's PNG icons (PWA) from public/favicon.svg.
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const svg = fs.readFileSync('public/favicon.svg', 'utf8');
// "Maskable" version: full background, no rounded corners, with a safe margin.
const maskable = svg
  .replace('rx="8"', 'rx="0"')
  .replace('<g ', '<g transform="translate(3.2 3.2) scale(0.8)" ');
for (const [name, src, size] of [
  ['icon-192.png', svg, 192],
  ['icon-512.png', svg, 512],
  ['icon-maskable-512.png', maskable, 512],
  ['apple-touch-icon.png', maskable, 180],
]) {
  fs.writeFileSync(
    `public/${name}`,
    new Resvg(src, { fitTo: { mode: 'width', value: size } }).render().asPng(),
  );
}
console.log('icons generated');
