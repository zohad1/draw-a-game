import { type Box, emptyPicture, type Pen, type Picture } from '@draw/reader';
import type { Dice } from './dice.ts';
import { type Colour, FELT, Hand, type Spot } from './pens.ts';

/** What the made-up child drew, and where. */
export interface Drawn {
  pen: Exclude<Pen, 'none'>;
  box: Box;
  mask: Uint8Array;
}
export interface Page {
  sheet: Picture;
  drawn: Drawn[];
}
export type Paper = 'plain' | 'ruled' | 'squared';

const round = (x: number, y: number, r: number, s = r, n = 16): Spot[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - 1.2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * s] as const;
  });

/** A page 1200 points wide with ground, dangers, things to collect and one hero. */
export function drawPage(dice: Dice, paper: Paper = 'plain', height = 848): Page {
  const width = 1200;
  const sheet = emptyPicture(width, height);
  print(sheet, paper);
  const taken = new Uint8Array(width * height);
  const drawn: Drawn[] = [];
  const colours = Object.fromEntries(
    Object.entries(FELT).map(([pen, all]) => [pen, dice.pick(all)]),
  ) as Record<Drawn['pen'], Colour>;
  const pen = dice.between(6, 13);

  /** Draws, unless it would touch something else. */
  const put = (kind: Drawn['pen'], work: (hand: Hand, colour: Colour) => void) => {
    const before = sheet.data.slice();
    const hand = new Hand(sheet, dice);
    work(hand, colours[kind]);
    const { ink } = hand;
    let [left, right, top, bottom] = [width, -1, height, -1];
    let free = true;
    for (let i = 0; i < ink.length && free; i++) {
      if (!ink[i]) continue;
      if (taken[i]) free = false;
      const [x, y] = [i % width, Math.floor(i / width)];
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (!free || right < 0) {
      sheet.data.set(before);
      return false;
    }
    const box = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
    const mask = new Uint8Array(box.width * box.height);
    const room = 17;
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (!ink[y * width + x]) continue;
        mask[(y - top) * box.width + x - left] = 1;
      }
    }
    for (let y = Math.max(0, top - room); y < Math.min(height, bottom + room); y++) {
      taken.fill(
        1,
        y * width + Math.max(0, left - room),
        y * width + Math.min(width, right + room),
      );
    }
    drawn.push({ pen: kind, box, mask });
    return true;
  };

  const { between, whole } = dice;
  for (let i = whole(3, 6); i > 0; i--) {
    const [x, y, w] = [between(40, 850), between(230, height - 50), between(150, 420)];
    put('dark', (hand, colour) => {
      const style = dice();
      const end: Spot = [Math.min(width - 30, x + w), y + between(-55, 55)];
      if (style < 0.65) hand.stroke([[x, y], end], pen, colour);
      else {
        const h = between(28, 60);
        const block: Spot[] = [
          [x, y],
          [end[0], y],
          [end[0], y + h],
          [x, y + h],
          [x, y],
        ];
        hand.stroke(block, pen, colour);
        if (style > 0.85) {
          hand.colourIn({ x, y, width: end[0] - x, height: h }, pen, colour, () => true);
        }
      }
    });
  }
  for (let i = whole(1, 4); i > 0; i--) {
    const [x, y, s] = [between(60, 1080), between(90, height - 80), between(38, 80)];
    put('red', (hand, colour) => {
      const style = dice();
      const spikes: Spot[] = [[x, y]];
      const n = style < 0.5 ? 1 : 3;
      for (let k = 0; k < n; k++)
        spikes.push([x + (k + 0.5) * s * 0.8, y - s], [x + (k + 1) * s * 0.8, y]);
      if (n === 1) spikes.push([x, y]);
      hand.stroke(spikes, pen, style > 0.35 && style < 0.5 ? (FELT.dark[0] as Colour) : colour);
      if (style > 0.25 && style < 0.5) {
        hand.colourIn({ x, y: y - s, width: s, height: s }, pen, colour, (u, v) => {
          const t = (v - (y - s)) / s;
          return t > 0.15 && t < 0.97 && Math.abs(u - x - s * 0.4) < t * s * 0.4 - 1;
        });
      }
    });
  }
  for (let i = whole(2, 7); i > 0; i--) {
    const [x, y, r] = [between(60, 1140), between(60, height - 60), between(16, 30)];
    put('green', (hand, colour) => {
      if (dice() < 0.6) hand.stroke(round(x, y, r), pen, colour);
      else {
        const star = Array.from({ length: 6 }, (_, k): Spot => {
          const a = (k * 2 * 2 * Math.PI) / 5 - Math.PI / 2;
          return [x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3];
        });
        hand.stroke(star, pen * 0.8, colour);
      }
    });
  }
  for (let tries = 0; tries < 40; tries++) {
    const [x, y, s] = [between(70, 700), between(80, height - 180), between(0.7, 1.7)];
    const done = put('blue', (hand, colour) => {
      const style = dice();
      if (style < 0.4) {
        // A stick figure, with arms that do not always reach the body.
        const gap = between(0, 9);
        hand.stroke(round(x, y, 18 * s), pen, colour);
        hand.stroke(
          [
            [x, y + 18 * s + gap],
            [x, y + 60 * s],
          ],
          pen,
          colour,
        );
        hand.stroke(
          [
            [x - 20 * s, y + 36 * s],
            [x + 20 * s, y + 32 * s],
          ],
          pen,
          colour,
        );
        hand.stroke(
          [
            [x - 17 * s, y + 88 * s],
            [x, y + 60 * s],
            [x + 17 * s, y + 88 * s],
          ],
          pen,
          colour,
        );
      } else {
        const [w, h] = [between(42, 60) * s, between(55, 80) * s];
        const block: Spot[] = [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
          [x, y],
        ];
        hand.stroke(style < 0.7 ? block : round(x + w / 2, y + h / 2, w / 2, h / 2), pen, colour);
        const eye = Math.max(4, pen * 0.6);
        const dark = FELT.dark[0] as Colour;
        hand.stroke(
          [
            [x + w * 0.35, y + h * 0.35],
            [x + w * 0.36, y + h * 0.36],
          ],
          eye,
          dark,
          0.3,
        );
        hand.stroke(
          [
            [x + w * 0.65, y + h * 0.35],
            [x + w * 0.66, y + h * 0.36],
          ],
          eye,
          dark,
          0.3,
        );
        if (dice() < 0.5)
          hand.stroke(
            [
              [x + w * 0.35, y + h * 0.65],
              [x + w * 0.65, y + h * 0.65],
            ],
            4,
            dark,
            0.8,
          );
      }
    });
    if (done) break;
  }
  return { sheet, drawn };
}

/** The lines of school paper. */
function print({ width, height, data }: Picture, paper: Paper) {
  if (paper === 'plain') return;
  const line = (i: number, colour: Colour) => {
    for (let c = 0; c < 3; c++)
      data[i * 4 + c] = Math.min(data[i * 4 + c] as number, colour[c] as number);
  };
  const gap = paper === 'ruled' ? 34 : 20;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across = y % gap < 1.5 && y > 60;
      const down = paper === 'squared' && x % gap < 1.5;
      if (across || down) line(y * width + x, [176, 200, 226]);
      if (paper === 'ruled' && Math.abs(x - 110) < 1.2) line(y * width + x, [232, 168, 172]);
    }
  }
}
