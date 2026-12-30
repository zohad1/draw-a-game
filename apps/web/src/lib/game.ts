import {
  FINE,
  type Judged,
  type Level,
  levelOf,
  type Shared,
  type Tune,
  USUAL_TUNE,
} from '@draw/game';
import { SHEET } from '@draw/reader';
import { brush, canvasOf } from './pictures.ts';

/** A game on the table. */
export interface Game {
  /** The place on the shelf. Games from a link have none until somebody keeps them. */
  id?: string;
  name: string;
  level: Level;
  tune: Tune;
  /** The drawing itself, without shadows. */
  sheet: HTMLCanvasElement;
  /** What the robot said, as soon as it is done. */
  judged?: Judged;
}

export const INK = {
  dark: '#26252b',
  red: '#e2303a',
  green: '#1f9a55',
  blue: '#2561cf',
} as const;

export const emptyGame = (sheet: HTMLCanvasElement): Game => ({
  name: '',
  level: levelOf(sheet, []),
  tune: USUAL_TUNE,
  sheet,
});

/** A link has no photo in it. Its things are drawn again with smooth felt-tips. */
export function gameOf({ name, level, tune }: Shared): Game {
  const sheet = canvasOf(SHEET, Math.round((level.height / level.width) * SHEET));
  const context = brush(sheet);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.imageSmoothingQuality = 'high';
  for (const { box, mask, pen } of level.pieces) {
    const small = canvasOf(box.width + 2, box.height + 2);
    const inks = brush(small);
    inks.fillStyle = INK[pen];
    for (let y = 0; y < box.height; y++) {
      for (let x = 0; x < box.width; x++) {
        if (mask[y * box.width + x]) inks.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    context.drawImage(
      small,
      (box.x - 1) * FINE,
      (box.y - 1) * FINE,
      small.width * FINE,
      small.height * FINE,
    );
  }
  return { name, level, tune, sheet };
}
