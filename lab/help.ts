/**
 * Can every scribble be won with the help of the robot? The drawings are thrown together at random,
 * so most of them cannot be won as they are.
 *   node lab/help.ts [drawings]
 */
import { addLine, begin, judge, levelOf, step, worldOf } from '@draw/game';
import { diceOf, drawPage } from '@draw/studio';

const drawings = Number(process.argv[2] ?? 100);
let [asDrawn, otherHero, withLines, added, never, wrong, all, longest] = [0, 0, 0, 0, 0, 0, 0, 0];

for (let seed = 1; seed <= drawings; seed++) {
  const page = drawPage(diceOf(seed * 31), 'plain');
  const level = levelOf(
    page.sheet,
    page.drawn.map((thing) => ({ ...thing, ink: 0 })),
  );
  const start = performance.now();
  const { trial, tune, lines } = judge(level);
  const time = performance.now() - start;
  all += time;
  longest = Math.max(longest, time);
  if (trial.can) {
    if (tune.jump === 1 && tune.size === 1) asDrawn++;
    else otherHero++;
  } else if (lines.length) {
    withLines++;
    added += lines.length;
  } else never++;

  // Whatever the robot promises has to be true.
  const world = worldOf(lines.reduce(addLine, level), tune);
  const again = trial.can ? trial : judge(world.level).trial;
  if (again.can) {
    const end = again.run.keys.reduce((state, keys) => step(world, state, keys), begin(world));
    if (!end.won) wrong++;
  } else if (lines.length) wrong++;
}
console.log(`${drawings} random drawings:
  won as drawn                      ${asDrawn}
  won with a higher jump or smaller ${otherHero}
  won with new lines                ${withLines} (${(added / Math.max(1, withLines)).toFixed(1)} lines each)
  not saved                         ${never}
  promised, but not true            ${wrong}
  time ${(all / drawings).toFixed(0)} ms, longest ${longest.toFixed(0)} ms`);
