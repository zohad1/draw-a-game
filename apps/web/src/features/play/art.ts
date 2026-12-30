import { FINE, type Level, type Piece } from '@draw/game';
import { brush, canvasOf } from '../../lib/pictures.ts';

/** Room around a cut-out for its white edge and its shadow. */
export const PAD = 16;
const EDGE = 7;

/** The drawing, cut into what stays on the sheet and what moves. */
export interface Art {
  base: HTMLCanvasElement;
  /** Cut out with scissors, with a white edge. Only things that move have one. */
  cuts: Map<Piece, HTMLCanvasElement>;
}

export function artOf(level: Level, sheet: HTMLCanvasElement): Art {
  const base = canvasOf(sheet.width, sheet.height);
  const context = brush(base);
  context.drawImage(sheet, 0, 0);
  const cuts = new Map<Piece, HTMLCanvasElement>();
  for (const piece of level.pieces) {
    if (!['hero', 'coin', 'walker'].includes(piece.kind)) continue;
    cuts.set(piece, cutOut(piece, sheet));
    // Where it was, there is a white hole.
    const { box } = piece;
    context.globalCompositeOperation = 'source-over';
    context.drawImage(shapeOf(piece, false, 5), box.x * FINE - PAD, box.y * FINE - PAD);
  }
  return { base, cuts };
}

/** The outline of a thing in white, a bit larger than it is. */
function shapeOf({ box, mask }: Piece, filled: boolean, edge: number): HTMLCanvasElement {
  const small = canvasOf(box.width, box.height);
  const dots = brush(small);
  dots.fillStyle = '#fff';
  const inside = filled ? fill(mask, box.width, box.height) : mask;
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) if (inside[y * box.width + x]) dots.fillRect(x, y, 1, 1);
  }
  const shape = canvasOf(box.width * FINE + PAD * 2, box.height * FINE + PAD * 2);
  const context = brush(shape);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    context.drawImage(
      small,
      PAD + Math.cos(a) * edge,
      PAD + Math.sin(a) * edge,
      box.width * FINE,
      box.height * FINE,
    );
  }
  context.drawImage(small, PAD, PAD, box.width * FINE, box.height * FINE);
  return shape;
}

function cutOut(piece: Piece, sheet: HTMLCanvasElement): HTMLCanvasElement {
  const shape = shapeOf(piece, true, EDGE);
  const picture = canvasOf(shape.width, shape.height);
  const inks = brush(picture);
  inks.drawImage(shape, 0, 0);
  inks.globalCompositeOperation = 'source-atop';
  inks.drawImage(sheet, PAD - piece.box.x * FINE, PAD - piece.box.y * FINE);
  const cut = canvasOf(shape.width, shape.height);
  const context = brush(cut);
  context.shadowColor = 'rgb(38 37 43 / 0.45)';
  context.shadowBlur = 5;
  context.shadowOffsetY = 3;
  context.drawImage(picture, 0, 0);
  return cut;
}

/** Everything that is inside of the outer line. */
function fill(mask: Uint8Array, width: number, height: number): Uint8Array {
  const outside = new Uint8Array(mask.length);
  const open: number[] = [];
  const add = (x: number, y: number) => {
    const i = y * width + x;
    if (x < 0 || y < 0 || x >= width || y >= height || mask[i] || outside[i]) return;
    outside[i] = 1;
    open.push(i);
  };
  for (let x = 0; x < width; x++) {
    add(x, 0);
    add(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    add(0, y);
    add(width - 1, y);
  }
  for (let k = 0; k < open.length; k++) {
    const i = open[k] as number;
    const [x, y] = [i % width, Math.floor(i / width)];
    add(x + 1, y);
    add(x - 1, y);
    add(x, y + 1);
    add(x, y - 1);
  }
  return outside.map((value) => 1 - value);
}
