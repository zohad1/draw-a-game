import type { Box, Picture } from '@draw/reader';
import type { Dice } from './dice.ts';

export type Spot = readonly [number, number];
export type Colour = readonly [number, number, number];

/** What a pen leaves on white paper, as sets of felt-tips have them. */
export const FELT: Record<'dark' | 'red' | 'green' | 'blue', readonly Colour[]> = {
  dark: [
    [38, 36, 40],
    [55, 55, 60],
    [30, 32, 45],
  ],
  red: [
    [205, 38, 42],
    [222, 60, 40],
    [232, 88, 48],
    [214, 48, 96],
  ],
  green: [
    [40, 146, 70],
    [96, 170, 60],
    [20, 120, 84],
    [226, 196, 40],
  ],
  blue: [
    [32, 84, 190],
    [50, 130, 215],
    [40, 60, 150],
    [104, 66, 170],
  ],
};

/** Draws on the sheet, and writes down which points got ink. */
export class Hand {
  readonly #sheet: Picture;
  readonly #dice: Dice;
  readonly ink: Uint8Array;

  constructor(sheet: Picture, dice: Dice) {
    this.#sheet = sheet;
    this.#dice = dice;
    this.ink = new Uint8Array(sheet.width * sheet.height);
  }

  /** One stroke through all spots, as steady as a child's hand. */
  stroke(spots: readonly Spot[], width: number, colour: Colour, shake = 1.6) {
    const dice = this.#dice;
    const path: Spot[] = [];
    spots.forEach((to, i) => {
      const from = spots[i - 1];
      if (!from) {
        path.push([to[0] + dice.around(shake), to[1] + dice.around(shake)]);
        return;
      }
      const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 16));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        path.push([
          from[0] + (to[0] - from[0]) * t + dice.around(shake),
          from[1] + (to[1] - from[1]) * t + dice.around(shake),
        ]);
      }
    });
    const cover = this.#cover(path, width);
    this.#paint(cover, colour, dice.between(0.86, 1));
  }

  /** Colours a shape in with strokes beside each other, as people do it. */
  colourIn(
    { x, y, width, height }: Box,
    pen: number,
    colour: Colour,
    inside: (x: number, y: number) => boolean,
  ) {
    const gap = pen * this.#dice.between(0.7, 1.05);
    for (let v = y + pen / 2; v < y + height; v += gap) {
      let start: number | undefined;
      for (let u = x; u < x + width + 3; u += 3) {
        const now = u < x + width && inside(u, v);
        if (now) start ??= u;
        else if (start !== undefined) {
          if (u - start > pen)
            this.stroke(
              [
                [start, v],
                [u - 3, v],
              ],
              pen,
              colour,
              1,
            );
          start = undefined;
        }
      }
    }
  }

  #cover(path: readonly Spot[], width: number): { box: Box; amount: Float32Array } {
    const { width: w, height: h } = this.#sheet;
    const r = width / 2;
    const xs = path.map(([x]) => x);
    const ys = path.map(([, y]) => y);
    const left = Math.max(0, Math.floor(Math.min(...xs) - r - 1));
    const top = Math.max(0, Math.floor(Math.min(...ys) - r - 1));
    const right = Math.min(w, Math.ceil(Math.max(...xs) + r + 2));
    const bottom = Math.min(h, Math.ceil(Math.max(...ys) + r + 2));
    const box = {
      x: left,
      y: top,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top),
    };
    const amount = new Float32Array(box.width * box.height);
    for (let k = 0; k < path.length; k++) {
      const [ax, ay] = path[Math.max(0, k - 1)] as Spot;
      const [bx, by] = path[k] as Spot;
      const [dx, dy] = [bx - ax, by - ay];
      const length = dx * dx + dy * dy || 1;
      const x1 = Math.min(right - 1, Math.ceil(Math.max(ax, bx) + r + 1));
      const y1 = Math.min(bottom - 1, Math.ceil(Math.max(ay, by) + r + 1));
      for (let y = Math.max(top, Math.floor(Math.min(ay, by) - r - 1)); y <= y1; y++) {
        for (let x = Math.max(left, Math.floor(Math.min(ax, bx) - r - 1)); x <= x1; x++) {
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / length));
          const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
          const a = Math.min(1, Math.max(0, r - d + 0.5));
          const i = (y - top) * box.width + x - left;
          if (a > (amount[i] as number)) amount[i] = a;
        }
      }
    }
    return { box, amount };
  }

  #paint({ box, amount }: { box: Box; amount: Float32Array }, colour: Colour, strength: number) {
    const { data, width } = this.#sheet;
    for (let y = 0; y < box.height; y++) {
      for (let x = 0; x < box.width; x++) {
        const a = (amount[y * box.width + x] as number) * strength;
        if (a <= 0) continue;
        const i = (y + box.y) * width + x + box.x;
        if (a > 0.45) this.ink[i] = 1;
        for (let c = 0; c < 3; c++) {
          // Ink lets the paper through, so a second stroke is darker than the first.
          const through = 1 - a + (a * (colour[c] as number)) / 255;
          data[i * 4 + c] = (data[i * 4 + c] as number) * through;
        }
      }
    }
  }
}
