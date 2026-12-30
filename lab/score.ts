import { type Box, type Corners, type Thing, viewOf } from '@draw/reader';
import type { Drawn } from '@draw/studio';

export interface Score {
  drawn: number;
  right: number;
  wrongPen: string[];
  missed: string[];
  extra: number;
}

const shared = (a: Box, b: Box) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const both = Math.max(0, w) * Math.max(0, h);
  return both / (a.width * a.height + b.width * b.height - both);
};
const wider = ({ x, y, width, height }: Box, by: number) => ({
  x: x - by,
  y: y - by,
  width: width + by * 2,
  height: height + by * 2,
});

/** Compares what was drawn with what was found. */
export function compare(drawn: readonly Drawn[], things: readonly Thing[]): Score {
  const used = new Set<Thing>();
  const score: Score = { drawn: drawn.length, right: 0, wrongPen: [], missed: [], extra: 0 };
  for (const { pen, box } of drawn) {
    const [best] = things
      .filter((thing) => !used.has(thing))
      .map((thing) => ({ thing, fit: shared(wider(box, 9), wider(thing.box, 9)) }))
      .sort((a, b) => b.fit - a.fit);
    if (!best || best.fit < 0.6) {
      score.missed.push(pen);
      continue;
    }
    used.add(best.thing);
    if (best.thing.pen === pen) score.right++;
    else score.wrongPen.push(`${pen} as ${best.thing.pen}`);
  }
  score.extra = things.length - used.size;
  return score;
}

/** Where things that were found with one set of corners lie on the sheet with the true corners. */
export function moveTo(
  things: readonly Thing[],
  found: Corners,
  truth: Corners,
  size: { width: number; height: number },
  sheet: { width: number; height: number },
): Thing[] {
  const there = viewOf(found, size.width, size.height);
  const t = viewOf(truth, sheet.width, sheet.height);
  const at = (v: readonly number[], x: number, y: number) => {
    const [a, b, c, d, e, f, g, h] = v as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const z = g * x + h * y + 1;
    return [(a * x + b * y + c) / z, (d * x + e * y + f) / z] as const;
  };
  const back = (u: number, v: number) => {
    // Two equations with x and y on the true sheet.
    const [a, b, c, d, e, f, g, h] = t as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const [p, q, r, s] = [a - g * u, b - h * u, d - g * v, e - h * v];
    const det = p * s - q * r;
    return [((u - c) * s - q * (v - f)) / det, (p * (v - f) - r * (u - c)) / det] as const;
  };
  return things.map((thing) => {
    const { x, y, width, height } = thing.box;
    const spots = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ].map(([a, b]) => back(...at(there, a as number, b as number)));
    const xs = spots.map(([a]) => a);
    const ys = spots.map(([, b]) => b);
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    return {
      ...thing,
      box: { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top },
    };
  });
}
