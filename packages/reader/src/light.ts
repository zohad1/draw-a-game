import { emptyPicture, type Picture, shrink } from './picture.ts';

const CELL = 4;
/** Twice this is wider than a felt-tip line, in cells. */
const REACH = 5;

type Channels = [Float32Array, Float32Array, Float32Array];

/**
 * The sheet without shadows and without the colour of the lamp: paper becomes white,
 * and ink keeps its colour.
 */
export function flatten(sheet: Picture): Picture {
  const small = shrink(sheet, CELL);
  const { width, height } = small;
  const size = width * height;
  const seen = [0, 1, 2].map((c) => {
    const channel = new Float32Array(size);
    for (let i = 0; i < size; i++) channel[i] = small.data[i * 4 + c] as number;
    return channel;
  }) as Channels;
  // Lines vanish when each place takes the brightest around it, and then the darkest of those.
  const paper = seen.map((channel) =>
    slide(slide(channel, width, height, Math.max), width, height, Math.min),
  ) as Channels;
  fillPainted(paper, seen, width, height);
  const out = emptyPicture(sheet.width, sheet.height);
  for (let c = 0; c < 3; c++) {
    const light = soften(paper[c] as Float32Array, width, height);
    for (let y = 0; y < sheet.height; y++) {
      const v = Math.min(height - 1.001, Math.max(0, (y + 0.5) / CELL - 0.5));
      const row = (v | 0) * width;
      const t = v - (v | 0);
      for (let x = 0; x < sheet.width; x++) {
        const u = Math.min(width - 1.001, Math.max(0, (x + 0.5) / CELL - 0.5));
        const i = row + (u | 0);
        const s = u - (u | 0);
        const here =
          ((light[i] as number) * (1 - s) + (light[i + 1] as number) * s) * (1 - t) +
          ((light[i + width] as number) * (1 - s) + (light[i + width + 1] as number) * s) * t;
        const k = (y * sheet.width + x) * 4 + c;
        out.data[k] = ((sheet.data[k] as number) * 255) / Math.max(8, here);
      }
    }
  }
  return out;
}

/** The brightest or darkest value of a square around each cell. */
function slide(
  from: Float32Array,
  width: number,
  height: number,
  pick: (a: number, b: number) => number,
  reach = REACH,
): Float32Array {
  const along = (
    input: Float32Array,
    step: number,
    length: number,
    starts: (i: number) => number,
  ) => {
    const out = new Float32Array(input.length);
    for (let line = 0; line < input.length / length; line++) {
      const start = starts(line);
      for (let i = 0; i < length; i++) {
        let value = input[start + i * step] as number;
        const [low, high] = [Math.max(0, i - reach), Math.min(length - 1, i + reach)];
        for (let k = low; k <= high; k++) value = pick(value, input[start + k * step] as number);
        out[start + i * step] = value;
      }
    }
    return out;
  };
  return along(
    along(from, 1, width, (line) => line * width),
    width,
    height,
    (line) => line,
  );
}

/**
 * Areas that somebody coloured in are not paper, also if paper shines through between the strokes.
 * They take the light of the paper around them.
 */
function fillPainted(paper: Channels, seen: Channels, width: number, height: number) {
  const size = width * height;
  const usual = paper.map((channel) => channel.slice().sort()[Math.floor(size * 0.8)] as number);
  // Paper is even. Pens are not, and neither is the edge of a shadow.
  const low = slide(seen[1], width, height, Math.min, 1);
  const high = slide(seen[1], width, height, Math.max, 1);
  const open: number[] = [];
  const known = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    const parts = seen.map(
      (channel, c) => (channel[i] as number) / Math.max(1, usual[c] as number),
    );
    const [least, most] = [Math.min(...parts), Math.max(...parts)];
    const even = (low[i] as number) > (high[i] as number) * 0.84;
    // A shadow is dark in all colours alike, and never as dark as ink.
    if (!even || most < 0.36 || least < most * 0.78) continue;
    known[i] = 1;
    open.push(i);
  }
  if (open.length < size * 0.04) return;
  const around = paper.map((channel) => {
    const only = channel.map((value, i) => (known[i] ? value : Number.POSITIVE_INFINITY));
    return slide(only, width, height, Math.min, REACH * 2);
  }) as Channels;
  // The light flows from the paper into everything else.
  const flow = paper.map((channel) => channel.slice()) as Channels;
  for (let k = 0; k < open.length; k++) {
    const i = open[k] as number;
    const x = i % width;
    for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (j < 0 || j >= size || known[j]) continue;
      known[j] = 2;
      for (const channel of flow) channel[j] = channel[i] as number;
      open.push(j);
    }
  }
  for (let i = 0; i < size; i++) {
    if (known[i] !== 2) continue;
    // Brighter than the darkest paper near it: a line, or the edge of a shadow. That is right already.
    const right = paper.every((channel, c) => {
      const least = Math.min(
        (around[c] as Float32Array)[i] as number,
        (flow[c] as Float32Array)[i] as number,
      );
      return (channel[i] as number) > least * 0.93;
    });
    if (right) continue;
    paper.forEach((channel, c) => {
      channel[i] = (flow[c] as Float32Array)[i] as number;
    });
  }
}

function soften(channel: Float32Array, width: number, height: number): Float32Array {
  let from = channel;
  for (let round = 0; round < 2; round++) {
    const out = new Float32Array(from.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let [sum, n] = [0, 0];
        for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
          for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++, n++) {
            sum += from[v * width + u] as number;
          }
        }
        out[y * width + x] = sum / n;
      }
    }
    from = out;
  }
  return from;
}
