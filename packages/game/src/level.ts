import type { Box, Pen, Thing } from '@draw/reader';

/** What a thing does in the game. */
export const KINDS = [
  'ground',
  'danger',
  'coin',
  'hero',
  'walker',
  'spring',
  'door',
  'picture',
] as const;
export type Kind = (typeof KINDS)[number];

/** A thing in the game. Its box and its mask are half as fine as the sheet. */
export interface Piece {
  kind: Kind;
  pen: Exclude<Pen, 'none'>;
  box: Box;
  mask: Uint8Array;
}
export interface Level {
  width: number;
  height: number;
  pieces: Piece[];
}

/** How the hero is made for a level. */
export interface Tune {
  /** 1 is the usual jump: a bit more than twice as high as the hero. */
  jump: number;
  /** 1 is as large as drawn, but never too large to play. */
  size: number;
}

export const USUAL_TUNE: Tune = { jump: 1, size: 1 };

/** Points of the sheet for one point of the game. */
export const FINE = 2;

const USUAL: Record<Piece['pen'], Kind> = {
  dark: 'ground',
  red: 'danger',
  green: 'coin',
  blue: 'hero',
};

/** Black is ground, red hurts, green is collected, and the largest blue thing is the hero. */
export function levelOf(sheet: { width: number; height: number }, things: readonly Thing[]): Level {
  const pieces = things.map((thing) => ({
    kind: USUAL[thing.pen],
    pen: thing.pen,
    ...half(thing),
  }));
  const heroes = pieces
    .filter((piece) => piece.kind === 'hero')
    .sort((a, b) => sizeOf(b.box) - sizeOf(a.box));
  for (const piece of heroes.slice(1)) piece.kind = 'picture';
  return {
    width: Math.ceil(sheet.width / FINE),
    height: Math.ceil(sheet.height / FINE),
    pieces,
  };
}

const sizeOf = (box: Box) => box.width * box.height;

function half({ box, mask }: Thing): { box: Box; mask: Uint8Array } {
  const x = Math.floor(box.x / FINE);
  const y = Math.floor(box.y / FINE);
  const width = Math.floor((box.x + box.width - 1) / FINE) - x + 1;
  const height = Math.floor((box.y + box.height - 1) / FINE) - y + 1;
  const small = new Uint8Array(width * height);
  for (let v = 0; v < box.height; v++) {
    for (let u = 0; u < box.width; u++) {
      if (!mask[v * box.width + u]) continue;
      small[(Math.floor((v + box.y) / FINE) - y) * width + Math.floor((u + box.x) / FINE) - x] = 1;
    }
  }
  return { box: { x, y, width, height }, mask: small };
}

/** Makes one thing do something else. There is only one hero. */
export function change(level: Level, index: number, kind: Kind): Level {
  const pieces = level.pieces.map((piece, i) => {
    if (i === index) return { ...piece, kind };
    return kind === 'hero' && piece.kind === 'hero'
      ? { ...piece, kind: 'picture' as const }
      : piece;
  });
  return { ...level, pieces };
}

/** Adds a straight line of ground, as if somebody had drawn it. */
export function addLine(level: Level, line: Line): Level {
  const [width, height] = [Math.round(line.width), 4];
  return {
    ...level,
    pieces: [
      ...level.pieces,
      {
        kind: 'ground',
        pen: 'dark',
        box: { x: Math.round(line.x), y: Math.round(line.y), width, height },
        mask: new Uint8Array(width * height).fill(1),
      },
    ],
  };
}
export interface Line {
  x: number;
  y: number;
  width: number;
}

/** After something was drawn on the sheet: what somebody changed before stays changed. */
export function keepChanges(before: Level, after: Level): Level {
  const pieces = after.pieces.map((piece) => {
    const same = before.pieces.find((old) => old.pen === piece.pen && alike(old.box, piece.box));
    return same ? { ...piece, kind: same.kind } : piece;
  });
  return { ...after, pieces };
}

function alike(a: Box, b: Box): boolean {
  const near = (p: number, q: number) => Math.abs(p - q) <= 4;
  return near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height);
}
