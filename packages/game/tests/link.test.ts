import { change, fromLink, levelOf, toLink, USUAL_TUNE } from '@draw/game';
import { diceOf, drawPage } from '@draw/studio';
import { describe, expect, it } from 'vitest';

const page = drawPage(diceOf(5));
const level = levelOf(
  page.sheet,
  page.drawn.map((drawn) => ({ ...drawn, ink: 1 })),
);

describe('a link', () => {
  it('holds the whole game', async () => {
    const shared = {
      name: 'سارہ کا کھیل 🚀',
      level: change(level, 0, 'spring'),
      tune: { jump: 1.3, size: 0.75 },
    };
    const link = await toLink(shared);
    expect(link).toMatch(/^[\w-]+$/);
    expect(await fromLink(link)).toEqual(shared);
  });

  it('is short enough to send', async () => {
    const lengths: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const { sheet, drawn } = drawPage(diceOf(seed));
      const link = await toLink({
        name: '',
        tune: USUAL_TUNE,
        level: levelOf(
          sheet,
          drawn.map((one) => ({ ...one, ink: 1 })),
        ),
      });
      lengths.push(link.length);
    }
    expect(Math.max(...lengths)).toBeLessThan(8000);
  });

  it('gives nothing if it is broken or was changed', async () => {
    const link = await toLink({ name: 'a', level, tune: USUAL_TUNE });
    const dice = diceOf(3);
    expect(await fromLink('')).toBeUndefined();
    expect(await fromLink('hello')).toBeUndefined();
    expect(await fromLink(link.slice(0, link.length / 2))).toBeUndefined();
    for (let k = 0; k < 200; k++) {
      const at = dice.whole(0, link.length - 1);
      const shared = await fromLink(
        link.slice(0, at) + dice.pick([...'abcXYZ019-_']) + link.slice(at + 1),
      );
      // Either nothing, or something that is safe to play.
      for (const { box, mask } of shared?.level.pieces ?? []) {
        expect(mask.length).toBe(box.width * box.height);
        expect(box.x + box.width).toBeLessThanOrEqual((shared?.level.width ?? 0) + 1);
      }
    }
  });
});
