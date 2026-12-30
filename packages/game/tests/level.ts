import type { Kind, Level, Piece } from '@draw/game';

const PEN = { ground: 'dark', danger: 'red', walker: 'red', coin: 'green', door: 'green' } as const;

/** A level from letters: # ground, H hero, o coin, ^ danger, w walker, = spring, D door. */
export function levelFrom(rows: readonly string[], cell = 20): Level {
  const names: Record<string, Kind> = {
    '#': 'ground',
    H: 'hero',
    o: 'coin',
    '^': 'danger',
    w: 'walker',
    '=': 'spring',
    D: 'door',
  };
  const pieces: Piece[] = [];
  rows.forEach((row, y) => {
    for (const { 0: run, index } of row.matchAll(/#+|=+|\^+|[HowD]/g)) {
      const kind = names[run[0] as string] as Kind;
      const [width, height] = [run.length * cell, kind === 'ground' ? 6 : cell];
      const top = kind === 'spring' ? cell - 6 : 0;
      pieces.push({
        kind,
        pen: kind in PEN ? PEN[kind as keyof typeof PEN] : 'blue',
        box: { x: index * cell, y: y * cell + top, width, height: height - top },
        mask: new Uint8Array(width * (height - top)).fill(1),
      });
    }
  });
  return { width: (rows[0]?.length ?? 0) * cell, height: rows.length * cell, pieces };
}
