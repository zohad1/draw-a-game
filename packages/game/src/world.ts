import type { Box } from '@draw/reader';
import { type Level, type Piece, type Tune, USUAL_TUNE } from './level.ts';
import { Sums } from './sums.ts';

/** Heroes are often drawn much larger than the gaps they should fit through. */
const TALLEST = 44;
const SMALLEST = 16;
/** One picture of the game, in seconds. */
export const TICK = 1 / 60;

export interface Walker {
  piece: Piece;
  /** Where its left side is, and how far down it is moved there. */
  path: { x: number; y: number }[];
  /** Points of the path for one tick. */
  speed: number;
}

/** A level, prepared so that a step of the game costs almost nothing. */
export interface World {
  level: Level;
  tune: Tune;
  width: number;
  height: number;
  hero: { x: number; feet: number; width: number; height: number; scale: number };
  /** Everything that carries. */
  floor: Sums;
  /** Everything that also stops the hero from the side and from below. */
  walls: Sums;
  springs: Sums;
  dangers: Sums;
  walkers: Walker[];
  coins: Box[];
  door: Box | undefined;
  speed: number;
  gravity: number;
  leap: number;
  /** How high a jump goes. */
  high: number;
  /** So high a bump is, over which the hero walks. */
  bump: number;
}

/** The hero for drawings that have none. */
const LENT: Box = { x: 40, y: 20, width: 24, height: 34 };

export function worldOf(level: Level, tune: Tune = USUAL_TUNE): World {
  const { width, height, pieces } = level;
  const drawn = pieces.find((piece) => piece.kind === 'hero')?.box ?? LENT;
  const fit = Math.min(TALLEST / drawn.height, TALLEST / drawn.width, 1);
  const wanted = drawn.height * fit * tune.size;
  const tall = Math.max(SMALLEST, Math.round(wanted));
  const scale = tall / drawn.height;
  const wide = Math.max(8, Math.round(drawn.width * scale));
  const bump = Math.max(3, Math.round(tall * 0.2));

  const all = () => new Uint8Array(width * height);
  const [floor, springs, dangers] = [all(), all(), all()];
  const paint = (on: Uint8Array, { box, mask }: Piece) => {
    for (let y = 0; y < box.height; y++) {
      for (let x = 0; x < box.width; x++) {
        const [u, v] = [x + box.x, y + box.y];
        if (mask[y * box.width + x] && u < width && v < height) on[v * width + u] = 1;
      }
    }
  };
  for (const piece of pieces) {
    if (piece.kind === 'ground') paint(floor, piece);
    if (piece.kind === 'danger') paint(dangers, piece);
    if (piece.kind === 'spring') {
      paint(floor, piece);
      paint(springs, piece);
    }
  }
  const floorSums = new Sums(floor, width, height);
  const wallSums = new Sums(wallsOf(floor, width, height, Math.round(tall * 0.75)), width, height);
  const high = tall * 2.4 * tune.jump;
  // Higher jumps also take longer, so that they look the same.
  const rise = 0.36 * Math.sqrt(tune.jump);
  const speed = Math.max(95, tall * 3.6);
  return {
    level,
    tune,
    width,
    height,
    hero: {
      x: Math.round(drawn.x + (drawn.width - wide) / 2),
      feet: drawn.y + drawn.height,
      width: wide,
      height: tall,
      scale,
    },
    floor: floorSums,
    walls: wallSums,
    springs: new Sums(springs, width, height),
    dangers: new Sums(dangers, width, height),
    walkers: pieces
      .filter((piece) => piece.kind === 'walker')
      .map((piece) => walkerOf(piece, floorSums, wallSums, width, speed)),
    coins: pieces
      .filter((piece) => piece.kind === 'coin')
      .slice(0, 30)
      .map((piece) => piece.box),
    door: pieces.find((piece) => piece.kind === 'door')?.box,
    speed,
    gravity: (2 * high) / (rise * rise),
    leap: (2 * high) / rise,
    high,
    bump,
  };
}

/** A line that lies carries the hero, who can jump through it from below. One that stands is a wall. */
function wallsOf(floor: Uint8Array, width: number, height: number, tall: number): Uint8Array {
  const walls = new Uint8Array(floor.length);
  for (let x = 0; x < width; x++) {
    let start = -1;
    for (let y = 0; y <= height; y++) {
      const on = y < height && floor[y * width + x];
      if (on && start < 0) start = y;
      if (on || start < 0) continue;
      if (y - start >= tall) for (let v = start; v < y; v++) walls[v * width + x] = 1;
      start = -1;
    }
  }
  return walls;
}

/** A danger that walks to the end of its ground and back. In the air it flies to and fro. */
function walkerOf(piece: Piece, floor: Sums, walls: Sums, width: number, speed: number): Walker {
  const { box } = piece;
  const reach = Math.max(60, box.width * 4);
  const foot = (x: number, feet: number) =>
    floor.within(x + Math.floor(box.width * 0.3), feet, x + Math.ceil(box.width * 0.7), feet + 1);
  let ground: number | undefined;
  for (let down = -4; down < 40 && ground === undefined; down++) {
    if (foot(box.x, box.y + box.height + down)) ground = down;
  }
  const side = (step: 1 | -1) => {
    const path: { x: number; y: number }[] = [];
    let down = ground ?? 0;
    for (let k = 1; k < reach; k++) {
      const x = box.x + k * step;
      if (x < 0 || x + box.width > width) break;
      if (walls.within(x, box.y + down, x + box.width, box.y + down + box.height - 5)) break;
      if (ground !== undefined) {
        const feet = box.y + box.height;
        let next: number | undefined;
        for (let d = -3; d <= 3 && next === undefined; d++)
          if (foot(x, feet + down + d)) next = down + d;
        if (next === undefined) break;
        down = next;
      }
      path.push({ x, y: down });
    }
    return path;
  };
  const path = [...side(-1).reverse(), { x: box.x, y: ground ?? 0 }, ...side(1)];
  return { piece, path, speed: (speed * 0.4) / 60 };
}

/** Where a walker is after so many ticks. All start in the middle of their way. */
export function walkerAt(
  { path, speed }: Walker,
  tick: number,
): { x: number; y: number; back: boolean } {
  const last = path.length - 1;
  if (last < 1) return { ...(path[0] as { x: number; y: number }), back: false };
  const along = (tick * speed + last / 2) % (last * 2);
  const at = Math.round(along > last ? last * 2 - along : along);
  return { ...(path[at] as { x: number; y: number }), back: along > last };
}
