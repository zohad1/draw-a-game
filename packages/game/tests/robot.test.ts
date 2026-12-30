import {
  addLine,
  begin,
  help,
  type Level,
  levelOf,
  type Run,
  step,
  tryOut,
  worldOf,
} from '@draw/game';
import { diceOf, drawPage } from '@draw/studio';
import { describe, expect, it } from 'vitest';
import { levelFrom } from './level.ts';

function wins(level: Level, run: Run): boolean {
  const world = worldOf(level);
  return run.keys.reduce((state, keys) => step(world, state, keys), begin(world)).won;
}
const tryLevel = (rows: string[]) => tryOut(worldOf(levelFrom(rows)));

describe('the robot', () => {
  it('finds a way over gaps and dangers, and its keys win', () => {
    const rows = [
      '........................',
      '........................',
      '........o......o........',
      '..H....................o',
      '...........##..##.......',
      '....^...................',
      '#######..###......######',
    ];
    const level = levelFrom(rows);
    const trial = tryOut(worldOf(level));
    expect(trial.can && wins(level, trial.run)).toBe(true);
  });

  it('says what is out of reach', () => {
    const trial = tryLevel([
      '.........o',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      'H..o......',
      '..........',
      '##########',
    ]);
    expect(trial).toEqual({ can: false, why: 'far', far: 0b01 });
  });

  it('sees that there is no way back', () => {
    const trial = tryLevel([
      'o.........H.........o',
      '.....................',
      '#######..###..#######',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '..o..................',
      '.....................',
      '####.................',
    ]);
    // The coin at the bottom comes last, so it can be done.
    expect(trial.can).toBe(true);
    const two = tryLevel([
      'o.....H......o',
      '..............',
      '##..#####...##',
      ...new Array(12).fill('..............'),
      '.o..........o.',
      '..............',
      '####......####',
    ]);
    expect(two).toMatchObject({ can: false, why: 'trap' });
  });

  it('says that a hero over nothing falls', () => {
    expect(tryLevel(['..H..', '.....', '....o', '.....', '...##'])).toMatchObject({
      can: false,
      why: 'fall',
    });
  });

  it('gets past somebody who walks up and down', () => {
    const level = levelFrom([
      '....................',
      '....................',
      '....................',
      'H.........w........o',
      '####################',
    ]);
    const trial = tryOut(worldOf(level));
    expect(trial.can && wins(level, trial.run)).toBe(true);
  });

  it('goes to the door last', () => {
    const level = levelFrom(['............', '..D.H......o', '............', '############']);
    const trial = tryOut(worldOf(level));
    expect(trial.can && wins(level, trial.run)).toBe(true);
  });

  it('shows where to draw a line, and then it works', () => {
    const level = levelFrom([
      '...............o',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      'H...............',
      '................',
      '######..........',
    ]);
    const answer = help(level);
    expect(answer?.lines.length).toBeGreaterThan(0);
    const better = (answer?.lines ?? []).reduce(addLine, level);
    expect(answer?.trial.can && wins(better, answer.trial.run)).toBe(true);
  });

  it('makes a game of nearly every scribble, and never says so wrongly', () => {
    let made = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const page = drawPage(diceOf(seed * 13));
      const level = levelOf(
        page.sheet,
        page.drawn.map((drawn) => ({ ...drawn, ink: 1 })),
      );
      const answer = help(level);
      if (!answer?.trial.can) continue;
      made++;
      expect(wins(answer.lines.reduce(addLine, level), answer.trial.run)).toBe(true);
    }
    expect(made).toBeGreaterThan(33);
  });
});
