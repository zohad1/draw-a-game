export interface Dice {
  (): number;
  between(low: number, high: number): number;
  whole(low: number, high: number): number;
  around(width: number): number;
  pick<T>(from: readonly T[]): T;
}

/** The same seed always gives the same numbers. */
export function diceOf(seed: number): Dice {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dice = next as Dice;
  dice.between = (low, high) => low + (high - low) * next();
  dice.whole = (low, high) => Math.floor(low + (high - low + 1) * next());
  dice.around = (width) =>
    width * Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());
  dice.pick = (from) => from[Math.floor(next() * from.length)] as (typeof from)[number];
  return dice;
}
