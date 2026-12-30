import { findInk } from './ink.ts';
import { flatten } from './light.ts';
import { type Corners, findPaper, straighten, wholePicture } from './paper.ts';
import type { Picture } from './picture.ts';
import { findThings, type Thing } from './things.ts';

export { PENS, type Pen, penOf } from './ink.ts';
export { type Corners, findPaper, type Point, viewOf, wholePicture } from './paper.ts';
export { emptyPicture, type Picture } from './picture.ts';
export type { Box, Thing } from './things.ts';

/** All drawings are looked at in this width. */
export const SHEET = 1200;

export interface Drawing {
  /** The sheet without shadows. */
  sheet: Picture;
  things: Thing[];
}

export function readDrawing(
  photo: Picture,
  corners: Corners = findPaper(photo) ?? wholePicture(photo),
): Drawing {
  const sheet = flatten(straighten(photo, corners, SHEET));
  const pens = findInk(sheet);
  return { sheet, things: findThings(pens, sheet.width, sheet.height) };
}
