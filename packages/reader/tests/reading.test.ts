import { findPaper, penOf, readDrawing, wholePicture } from '@draw/reader';
import { type Dice, diceOf, drawPage, FELT, type Paper, photograph, type Room } from '@draw/studio';
import { describe, expect, it } from 'vitest';
import { compare, moveTo } from '../../../lab/score.ts';

const PHOTOS = 6;

function read(dice: Dice, paper: Paper, room: Room) {
  const page = drawPage(dice, paper);
  const { photo, corners } = photograph(page.sheet, dice, room);
  const { sheet, things } = readDrawing(photo);
  const found = findPaper(photo) ?? wholePicture(photo);
  return compare(page.drawn, moveTo(things, found, corners, sheet, page.sheet));
}

describe('a photo of a drawing', () => {
  it.each<[string, Paper, Room]>([
    ['on white paper', 'plain', {}],
    ['on lined paper', 'ruled', {}],
    ['on squared paper', 'squared', {}],
    ['in a dark shadow', 'plain', { shadow: 0.5 }],
    ['with much grain', 'plain', { grain: 12 }],
    ['held slanted', 'plain', { tilt: 160 }],
    ['so near that no table is seen', 'plain', { near: true }],
  ])('is read right %s', (_, paper, room) => {
    let [drawn, right, extra] = [0, 0, 0];
    for (let seed = 1; seed <= PHOTOS; seed++) {
      const score = read(diceOf(seed * 77 + 5), paper, room);
      drawn += score.drawn;
      right += score.right;
      extra += score.extra;
    }
    expect(right / drawn).toBeGreaterThan(0.95);
    expect(extra).toBeLessThanOrEqual(1);
  });

  it('finds the four corners of the sheet', () => {
    const dice = diceOf(4);
    const { photo, corners } = photograph(drawPage(dice).sheet, dice);
    const found = findPaper(photo);
    corners.forEach((corner, i) => {
      expect(Math.abs(corner.x - (found?.[i]?.x ?? 0))).toBeLessThan(25);
      expect(Math.abs(corner.y - (found?.[i]?.y ?? 0))).toBeLessThan(25);
    });
  });

  it('knows all pens of a usual set', () => {
    const order = ['none', 'dark', 'red', 'green', 'blue'];
    for (const [pen, colours] of Object.entries(FELT)) {
      for (const [r, g, b] of colours) expect(order[penOf(r, g, b)]).toBe(pen);
    }
  });
});
