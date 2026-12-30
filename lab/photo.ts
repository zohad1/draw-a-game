/**
 * Makes the photo for the browser tests: an example drawing on a table, held slanted, with a shadow.
 *   node lab/photo.ts photo.ppm
 */
import { writeFileSync } from 'node:fs';
import { diceOf, photograph } from '@draw/studio';
import { drawExample } from '../apps/web/src/lib/examples.ts';

const { photo } = photograph(drawExample(0).sheet, diceOf(4), { shadow: 0.45, tilt: 130 });
const { width, height, data } = photo;
const points = Buffer.alloc(width * height * 3);
for (let i = 0; i < width * height; i++) points.set(data.subarray(i * 4, i * 4 + 3), i * 3);
writeFileSync(
  process.argv[2] ?? 'photo.ppm',
  Buffer.concat([Buffer.from(`P6 ${width} ${height} 255\n`), points]),
);
