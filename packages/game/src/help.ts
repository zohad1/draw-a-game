import { addLine, type Level, type Line, type Tune, USUAL_TUNE } from './level.ts';
import type { State } from './play.ts';
import { type Atlas, everything, explore, type Trial, tryOut, waysTo } from './robot.ts';
import { type World, worldOf } from './world.ts';

export interface Help {
  /** Draw these, and the game can be won. */
  lines: Line[];
  trial: Trial;
}

/** What the robot says about a drawing. */
export interface Judged {
  /** The hero with which it was tried. */
  tune: Tune;
  trial: Trial;
  /** If it cannot be won: draw these, and it can. Sometimes nothing helps. */
  lines: Line[];
}

/** A higher jump and a smaller hero save many drawings, without a single new line. */
const TUNES: readonly Tune[] = [
  USUAL_TUNE,
  { jump: 1.3, size: 1 },
  { jump: 1, size: 0.75 },
  { jump: 1.6, size: 1 },
  { jump: 1.6, size: 0.75 },
];

/** Tries a drawing, and if it cannot be won, finds out what would help. */
export function judge(level: Level): Judged {
  let first: Trial | undefined;
  for (const tune of TUNES) {
    const trial = tryOut(worldOf(level, tune));
    if (trial.can) return { tune, trial, lines: [] };
    first ??= trial;
    if (trial.why === 'nothing to do' || trial.why === 'fall') break;
  }
  return { tune: USUAL_TUNE, trial: first as Trial, lines: help(level)?.lines ?? [] };
}

const MOST_LINES = 7;

/** Finds where to draw a few short lines so that a level can be won. */
export function help(level: Level, tune?: Tune): Help | undefined {
  let lines: Line[] = [];
  for (let round = 0; round < 8; round++) {
    const world = worldOf(withLines(level, lines), tune);
    const atlas = explore(world);
    const trial = tryOut(world, atlas);
    if (trial.can) return { lines, trial };
    if (trial.why === 'nothing to do' || trial.why === 'walker') return undefined;
    const more =
      trial.why === 'fall' ? [underHero(world)] : bridge(level, lines, world, atlas, trial.far);
    if (!more || lines.length + more.length > MOST_LINES) return undefined;
    lines = [...lines, ...more];
  }
  return undefined;
}

const withLines = (level: Level, lines: readonly Line[]) =>
  lines.reduce((all, line) => addLine(all, line), level);

const lineWidth = ({ hero }: World) => Math.max(36, Math.round(hero.width * 1.9));

function underHero(world: World): Line {
  const { hero } = world;
  const width = lineWidth(world);
  return {
    x: Math.round(Math.min(world.width - width, Math.max(0, hero.x + hero.width / 2 - width / 2))),
    y: Math.min(world.height - 5, hero.feet + 1),
    width,
  };
}

interface Spot {
  /** The middle of the feet. */
  x: number;
  y: number;
  before?: Spot;
}

/** The shortest row of new lines from where the hero can be to where they have to go. */
function bridge(
  level: Level,
  lines: readonly Line[],
  world: World,
  atlas: Atlas,
  far: number,
): Line[] | undefined {
  const { hero } = world;
  const middle = ({ x, feet }: State): Spot => ({ x: x + hero.width / 2, y: feet });
  let from: Spot[];
  let there: (spot: Spot, ease: number) => boolean;
  if (far) {
    from = [...atlas.places.values()].map(({ state }) => middle(state));
    const goals = [...world.coins, ...(world.door ? [world.door] : [])].filter(
      (_, i) => far & (1 << i),
    );
    there = (spot, ease) =>
      goals.some((box) => {
        const top = spot.y - hero.height - world.high * ease;
        const beside = Math.max(0, box.x - spot.x, spot.x - box.x - box.width);
        return (
          beside < hero.width * 0.5 + world.high * 0.4 && box.y + box.height > top && box.y < spot.y
        );
      });
  } else {
    // Everything can be reached, but not in one go: somewhere there is no way back.
    const all = everything(world);
    const ways: Map<number, number>[] = [];
    for (let bit = 1; bit <= all; bit *= 2) ways.push(waysTo(atlas, bit));
    const home: Spot[] = [];
    from = [];
    for (const [cell, { state }] of atlas.places) {
      (ways.every((way) => way.has(cell)) ? home : from).push(middle(state));
    }
    if (!home.length || !from.length) return undefined;
    there = (spot, ease) => home.some((place) => canJump(world, spot, place, ease));
  }
  const width = lineWidth(world);
  const old = scoreOf(world, atlas);
  for (const ease of [0.72, 0.88]) {
    const spots = freeSpots(world, width);
    let tries = 10;
    for (const end of chains(world, from, spots, there, ease)) {
      if (tries-- <= 0) break;
      const row: Line[] = [];
      for (let spot: Spot | undefined = end; spot?.before; spot = spot.before) {
        row.unshift({ x: Math.round(spot.x - width / 2), y: spot.y, width });
      }
      // A guess is only a guess. The robot has to get further with it.
      const next = worldOf(withLines(level, [...lines, ...row]), world.tune);
      if (scoreOf(next, explore(next)) > old) return row;
    }
  }
  return undefined;
}

/** How far the robot gets: all it can reach, and whether it can also come back. */
function scoreOf(world: World, atlas: Atlas): number {
  let n = 0;
  for (let bit = 1; bit <= everything(world); bit *= 2) if (atlas.reached & bit) n++;
  const trial = tryOut(world, atlas);
  return n + (trial.can ? 100 : 0);
}

/** Where a new line would not touch anything and the hero has room to stand. */
function freeSpots(world: World, width: number): Spot[] {
  const { hero, walls, floor, dangers } = world;
  const spots: Spot[] = [];
  for (let y = hero.height + 6; y < world.height - 6; y += 9) {
    for (let x = width / 2 + 2; x < world.width - width / 2; x += 17) {
      const [left, right] = [Math.floor(x - width / 2), Math.ceil(x + width / 2)];
      if (floor.within(left, y - 5, right, y + 8)) continue;
      if (walls.within(left, y - hero.height - 4, right, y)) continue;
      if (dangers.within(left - 4, y - hero.height - 4, right + 4, y + 8)) continue;
      spots.push({ x, y });
    }
  }
  return spots;
}

/** Could the hero jump from here to there, with some ease? */
function canJump(world: World, from: Spot, to: Spot, ease: number): boolean {
  const up = from.y - to.y;
  if (up > world.high * ease) return false;
  const time = world.leap / world.gravity + Math.sqrt((2 * (world.high - up)) / world.gravity);
  return Math.abs(to.x - from.x) < world.speed * Math.min(1.1, time) * ease;
}

/** Rows of spots that lead there, those with the fewest lines first. */
function* chains(
  world: World,
  from: readonly Spot[],
  spots: readonly Spot[],
  there: (spot: Spot, ease: number) => boolean,
  ease: number,
): Generator<Spot> {
  let edge: Spot[] = from.filter((_, i) => i % Math.ceil(from.length / 250) === 0);
  let left = [...spots];
  for (let round = 0; round < 5 && edge.length; round++) {
    const next: Spot[] = [];
    const rest: Spot[] = [];
    for (const spot of left) {
      // The nearest place to jump from makes the most natural way.
      let best: Spot | undefined;
      let bestFar = Number.POSITIVE_INFINITY;
      for (const place of edge) {
        const distance = Math.abs(place.x - spot.x) + Math.abs(place.y - spot.y) * 1.5;
        if (distance < bestFar && canJump(world, place, spot, ease))
          [best, bestFar] = [place, distance];
      }
      if (best) next.push({ x: spot.x, y: spot.y, before: best });
      else rest.push(spot);
    }
    const good = next.filter((spot) => there(spot, ease));
    // Several that are not all in the same corner.
    for (let k = 0; k < Math.min(6, good.length); k++) {
      yield good[Math.floor(((k + 0.5) * good.length) / Math.min(6, good.length))] as Spot;
    }
    edge = next;
    left = rest;
  }
}
