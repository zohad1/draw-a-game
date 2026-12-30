import { KINDS, type Level, type Piece, type Tune } from './level.ts';

const VERSION = 1;
const PENS = ['dark', 'red', 'green', 'blue'] as const;
/** A link comes from somebody else, so nothing in it is trusted. */
const LARGEST = 1200;
const MOST_PIECES = 200;
const LONGEST_NAME = 40;

export interface Shared {
  name: string;
  level: Level;
  tune: Tune;
}

/** The whole game as a few letters for the end of a link. Nothing has to be stored anywhere. */
export async function toLink({ name, level, tune }: Shared): Promise<string> {
  const out: number[] = [VERSION];
  const number = (value: number) => {
    let rest = value;
    while (rest > 127) {
      out.push((rest & 127) | 128);
      rest = Math.floor(rest / 128);
    }
    out.push(rest);
  };
  const letters = new TextEncoder().encode([...name].slice(0, LONGEST_NAME).join(''));
  number(letters.length);
  out.push(...letters);
  number(Math.round(tune.jump * 20));
  number(Math.round(tune.size * 20));
  number(level.width);
  number(level.height);
  number(level.pieces.length);
  for (const { kind, pen, box, mask } of level.pieces) {
    out.push(KINDS.indexOf(kind) * 4 + PENS.indexOf(pen));
    for (const value of [box.x, box.y, box.width, box.height]) number(value);
    // How many points without ink, then how many with, and so on.
    let [now, run] = [0, 0];
    for (const point of mask) {
      if (point === now) run++;
      else {
        number(run);
        [now, run] = [point, 1];
      }
    }
    number(run);
  }
  const small = await through(new Uint8Array(out), new CompressionStream('deflate-raw'));
  return btoa(Array.from(small, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

/** Gives nothing if the link is broken. */
export async function fromLink(text: string): Promise<Shared | undefined> {
  try {
    const letters = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    const small = Uint8Array.from(letters, (letter) => letter.charCodeAt(0));
    return read(await through(small, new DecompressionStream('deflate-raw')));
  } catch {
    return undefined;
  }
}

function read(bytes: Uint8Array): Shared {
  let at = 0;
  const byte = () => {
    const value = bytes[at++];
    if (value === undefined) throw new Error('The link ends too early.');
    return value;
  };
  const number = (most: number) => {
    let [value, by] = [0, 1];
    for (let next = byte(); ; next = byte()) {
      value += (next & 127) * by;
      by *= 128;
      if (value > most || by > 2 ** 35) throw new Error('A number is too large.');
      if (next < 128) return value;
    }
  };
  if (byte() !== VERSION) throw new Error('This link is from another version.');
  const length = number(LONGEST_NAME * 4);
  const name = new TextDecoder().decode(bytes.subarray(at, at + length));
  at += length;
  const tune = { jump: number(60) / 20, size: number(40) / 20 };
  if (tune.jump < 0.5 || tune.size < 0.25) throw new Error('No hero is like that.');
  const [width, height] = [number(LARGEST), number(LARGEST)];
  const pieces: Piece[] = [];
  for (let left = number(MOST_PIECES); left > 0; left--) {
    const sort = byte();
    const kind = KINDS[sort >> 2];
    const pen = PENS[sort & 3];
    const box = {
      x: number(width),
      y: number(height),
      width: number(width),
      height: number(height),
    };
    if (!kind || !pen || box.x + box.width > width + 1 || box.y + box.height > height + 1) {
      throw new Error('A thing is outside of the sheet.');
    }
    const mask = new Uint8Array(box.width * box.height);
    let [now, filled] = [0, 0];
    while (filled < mask.length) {
      const run = number(mask.length - filled);
      if (now) mask.fill(1, filled, filled + run);
      filled += run;
      now = 1 - now;
    }
    pieces.push({ kind, pen, box, mask });
  }
  return { name, tune, level: { width, height, pieces } };
}

const LARGEST_GAME = 2_000_000;

async function through(
  bytes: Uint8Array<ArrayBuffer>,
  change: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const stream = new Blob([bytes]).stream().pipeThrough(change);
  const reader = stream.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length;
    // A few bytes can become many. Nobody draws that much.
    if (size > LARGEST_GAME) throw new Error('This game is too large.');
    parts.push(part.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
