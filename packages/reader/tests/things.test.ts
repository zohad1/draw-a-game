import { emptyPicture, type Picture, readDrawing, wholePicture } from '@draw/reader';
import { type Dice, diceOf, FELT, Hand, type Spot } from '@draw/studio';
import { describe, expect, it } from 'vitest';

function draw(work: (hand: Hand) => void, dice: Dice = diceOf(1)) {
  const sheet: Picture = emptyPicture(1200, 848);
  work(new Hand(sheet, dice));
  return readDrawing(sheet, wholePicture(sheet)).things;
}
const { dark, red, green, blue } = FELT;
const box = (x: number, y: number, w: number, h: number): Spot[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
  [x, y],
];

describe('things', () => {
  it('keeps the parts of a figure together', () => {
    const things = draw((hand) => {
      hand.stroke(box(300, 200, 50, 50), 9, blue[0] as never);
      hand.stroke(
        [
          [325, 268],
          [325, 340],
        ],
        9,
        blue[0] as never,
      );
    });
    expect(things.map(({ pen }) => pen)).toEqual(['blue']);
    expect(things[0]?.box.height).toBeGreaterThan(130);
  });

  it('takes black eyes as a part of the face', () => {
    const things = draw((hand) => {
      hand.stroke(box(300, 200, 110, 110), 9, blue[0] as never);
      hand.stroke(
        [
          [330, 240],
          [331, 245],
        ],
        14,
        dark[0] as never,
      );
      hand.stroke(
        [
          [375, 240],
          [376, 245],
        ],
        14,
        dark[0] as never,
      );
    });
    expect(things.map(({ pen }) => pen)).toEqual(['blue']);
  });

  it('goes by the colour if a black outline is coloured in', () => {
    const things = draw((hand) => {
      hand.stroke(box(300, 200, 120, 90), 9, dark[0] as never);
      hand.colourIn({ x: 310, y: 210, width: 100, height: 70 }, 10, red[0] as never, () => true);
    });
    expect(things.map(({ pen }) => pen)).toEqual(['red']);
  });

  it('does not take a room for an outline', () => {
    const things = draw((hand) => {
      hand.stroke(box(100, 100, 900, 600), 9, dark[0] as never);
      hand.stroke(box(300, 300, 50, 50), 9, green[0] as never);
      hand.stroke(box(600, 300, 60, 60), 9, blue[0] as never);
    });
    expect(things.map(({ pen }) => pen).sort()).toEqual(['blue', 'dark', 'green']);
  });

  it('parts a spike from the ground on which it stands', () => {
    const things = draw((hand) => {
      hand.stroke(
        [
          [200, 500],
          [900, 500],
        ],
        11,
        dark[0] as never,
      );
      hand.stroke(
        [
          [500, 490],
          [530, 420],
          [560, 490],
          [500, 490],
        ],
        11,
        red[0] as never,
      );
    });
    expect(things.map(({ pen }) => pen).sort()).toEqual(['dark', 'red']);
  });

  it('sees areas that are fully painted', () => {
    const things = draw((hand) => {
      hand.colourIn({ x: 200, y: 400, width: 500, height: 200 }, 14, dark[1] as never, () => true);
    });
    expect(things).toHaveLength(1);
    const [ground] = things;
    expect((ground?.ink ?? 0) / 100_000).toBeGreaterThan(0.85);
  });

  it('finds nothing on an empty sheet', () => {
    expect(draw(() => undefined)).toEqual([]);
  });
});
