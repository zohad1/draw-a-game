import type { Picture } from '@draw/reader';
import { type Colour, diceOf, FELT, Hand, type Spot } from '@draw/studio';
import { emptySheet } from './pictures.ts';

type Pen = (hand: Hand, colours: Record<'dark' | 'red' | 'green' | 'blue', Colour>) => void;

const round = (x: number, y: number, r: number, s = r): Spot[] =>
  Array.from({ length: 15 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 - 1.2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * s] as const;
  });
const star = (x: number, y: number, r: number): Spot[] =>
  Array.from({ length: 11 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q] as const;
  });

/** A round fellow with two feet and a tuft. */
function fellow(hand: Hand, x: number, feet: number, colour: Colour, ink: Colour) {
  hand.stroke(round(x, feet - 46, 31, 34), 9, colour, 1);
  hand.stroke(
    [
      [x - 13, feet - 12],
      [x - 15, feet - 3],
      [x - 22, feet - 3],
    ],
    9,
    colour,
    0.6,
  );
  hand.stroke(
    [
      [x + 13, feet - 12],
      [x + 13, feet - 3],
      [x + 24, feet - 3],
    ],
    9,
    colour,
    0.6,
  );
  hand.stroke(
    [
      [x - 4, feet - 80],
      [x + 2, feet - 94],
      [x + 8, feet - 81],
    ],
    7,
    colour,
    0.6,
  );
  hand.stroke(
    [
      [x + 2, feet - 54],
      [x + 3, feet - 49],
    ],
    8,
    ink,
    0.2,
  );
  hand.stroke(
    [
      [x + 18, feet - 54],
      [x + 19, feet - 49],
    ],
    8,
    ink,
    0.2,
  );
  hand.stroke(
    [
      [x + 2, feet - 34],
      [x + 10, feet - 29],
      [x + 19, feet - 35],
    ],
    5,
    ink,
    0.4,
  );
}

/** Red teeth on a line. */
function spikes(hand: Hand, x: number, y: number, n: number, colour: Colour) {
  const teeth: Spot[] = [[x, y]];
  for (let k = 0; k < n; k++) teeth.push([x + k * 34 + 17, y - 44], [x + k * 34 + 34, y]);
  hand.stroke(teeth, 9, colour, 1.2);
}

const hills: Pen = (hand, { dark, red, green, blue }) => {
  hand.stroke(
    [
      [24, 742],
      [120, 736],
      [250, 746],
      [360, 738],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [470, 742],
      [560, 712],
      [650, 706],
      [740, 738],
      [800, 744],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [900, 742],
      [1040, 736],
      [1176, 744],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [90, 585],
      [250, 575],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [350, 470],
      [520, 478],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [640, 385],
      [800, 372],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [920, 480],
      [1090, 470],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [985, 610],
      [1130, 604],
    ],
    11,
    dark,
    1.4,
  );
  spikes(hand, 585, 690, 2, red);
  spikes(hand, 1000, 722, 2, red);
  spikes(hand, 700, 358, 1, red);
  hand.stroke(round(165, 520, 22), 9, green, 1);
  hand.stroke(round(435, 415, 22), 9, green, 1);
  hand.stroke(star(665, 320, 30), 8, green, 0.8);
  hand.stroke(round(1120, 682, 22), 9, green, 1);
  hand.stroke(star(1030, 400, 30), 8, green, 0.8);
  fellow(hand, 150, 722, blue, dark);
};

const tower: Pen = (hand, { dark, red, green, blue }) => {
  hand.stroke(
    [
      [30, 790],
      [400, 786],
      [800, 792],
      [1170, 786],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [330, 690],
      [520, 684],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [610, 590],
      [800, 596],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [330, 488],
      [520, 494],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [600, 392],
      [790, 386],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [330, 290],
      [510, 284],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [90, 390],
      [220, 396],
    ],
    11,
    dark,
    1.4,
  );
  hand.stroke(
    [
      [900, 480],
      [1080, 474],
    ],
    11,
    dark,
    1.4,
  );
  spikes(hand, 560, 770, 3, red);
  spikes(hand, 900, 772, 2, red);
  spikes(hand, 700, 574, 1, red);
  hand.stroke(star(420, 218, 34), 8, green, 0.8);
  hand.stroke(round(425, 430, 22), 9, green, 1);
  hand.stroke(round(155, 335, 22), 9, green, 1);
  hand.stroke(round(990, 415, 22), 9, green, 1);
  hand.stroke(round(1110, 726, 22), 9, green, 1);
  fellow(hand, 130, 770, blue, dark);
};

const COLOURS = {
  dark: FELT.dark[0] as Colour,
  red: FELT.red[0] as Colour,
  green: FELT.green[0] as Colour,
  blue: FELT.blue[0] as Colour,
};

export const EXAMPLES = [
  { name: 'Over the hills', pen: hills, seed: 3 },
  { name: 'The tower', pen: tower, seed: 5 },
] as const;

/** Drawn when somebody wants to see it. A picture file would be larger than this. */
export function drawExample(which: number): { name: string; sheet: Picture } {
  const { name, pen, seed } = EXAMPLES[which % EXAMPLES.length] as (typeof EXAMPLES)[number];
  const sheet = emptySheet();
  pen(new Hand(sheet, diceOf(seed)), COLOURS);
  return { name, sheet };
}
