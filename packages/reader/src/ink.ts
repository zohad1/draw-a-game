import type { Picture } from './picture.ts';

/** What the pen was: nothing, dark, red, green or blue. */
export const PENS = ['none', 'dark', 'red', 'green', 'blue'] as const;
export type Pen = (typeof PENS)[number];

/** Orange, pink and brown count as red, yellow as green, purple as blue. */
export function penOf(r: number, g: number, b: number): number {
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const colour = high - low;
  // How much colour there is, compared with how much ink there is.
  if (colour < 26 || colour < (255 - low) * 0.27) return 1;
  let hue: number;
  if (high === r) hue = (((g - b) / colour) * 60 + 360) % 360;
  else if (high === g) hue = ((b - r) / colour) * 60 + 120;
  else hue = ((r - g) / colour) * 60 + 240;
  if (hue < 42 || hue >= 318) return 2;
  return hue < 172 ? 3 : 4;
}

/** For each point the number of its pen, from a sheet that was made flat. */
export function findInk({ width, height, data }: Picture): Uint8Array {
  const size = width * height;
  const ink = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    const k = i * 4;
    ink[i] = 255 - Math.min(data[k] as number, data[k + 1] as number, data[k + 2] as number);
  }
  // Printed lines are thin and pale, so there is little ink around each of their points.
  const around = inkAround(ink, width, height);
  const steps = new Uint32Array(256);
  for (const value of around) steps[value] = (steps[value] as number) + 1;
  // How dark the pens of this drawing are says what pale means.
  let all = 0;
  for (let v = 48; v < 256; v++) all += steps[v] as number;
  let [dark, left] = [255, all * 0.25];
  while (dark > 48 && left > 0) left -= steps[dark--] as number;
  const strong = Math.min(95, Math.max(48, dark * 0.42));
  const weak = strong * 0.8;
  const found = new Uint8Array(size);
  let edge: number[] = [];
  for (let i = 0; i < size; i++) {
    if ((around[i] as number) < strong || (ink[i] as number) < weak) continue;
    found[i] = 1;
    edge.push(i);
  }
  // The soft edge of a line belongs to it, but only two points of it.
  for (let round = 0; round < 2; round++) {
    const next: number[] = [];
    for (const i of edge) {
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= size || found[j] || (ink[j] as number) < weak) continue;
        found[j] = 1;
        next.push(j);
      }
    }
    edge = next;
  }
  // The colour of a point is that of the ink around it, because edges and grain have odd colours.
  const pens = new Uint8Array(size);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!found[i]) continue;
      let [r, g, b, sum] = [0, 0, 0, 0];
      for (let v = Math.max(0, y - 2); v <= Math.min(height - 1, y + 2); v++) {
        for (let u = Math.max(0, x - 2); u <= Math.min(width - 1, x + 2); u++) {
          const j = v * width + u;
          if (!found[j]) continue;
          const weight = (ink[j] as number) ** 2;
          r += (data[j * 4] as number) * weight;
          g += (data[j * 4 + 1] as number) * weight;
          b += (data[j * 4 + 2] as number) * weight;
          sum += weight;
        }
      }
      pens[i] = penOf(r / sum, g / sum, b / sum);
    }
  }
  return pens;
}

/** The usual amount of ink in the five by five points around each point. */
function inkAround(ink: Uint8Array, width: number, height: number): Uint8Array {
  const rows = new Uint16Array(ink.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let u = x - 2; u <= x + 2; u++) {
        sum += ink[y * width + Math.min(width - 1, Math.max(0, u))] as number;
      }
      rows[y * width + x] = sum;
    }
  }
  const out = new Uint8Array(ink.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let v = y - 2; v <= y + 2; v++) {
        sum += rows[Math.min(height - 1, Math.max(0, v)) * width + x] as number;
      }
      out[y * width + x] = sum / 25;
    }
  }
  return out;
}
