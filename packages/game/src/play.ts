import type { Box } from '@draw/reader';
import { TICK, type World, walkerAt } from './world.ts';

/** What the player holds down, as bits. */
export const LEFT = 1;
export const RIGHT = 2;
export const JUMP = 4;

/** Everything that changes while somebody plays. The same keys always give the same game. */
export interface State {
  tick: number;
  /** The left side of the hero, and the row below the feet. */
  x: number;
  feet: number;
  vx: number;
  vy: number;
  onGround: boolean;
  /** Ticks since there was ground, so that a jump a moment too late still counts. */
  since: number;
  /** Ticks since the jump key went down, so that one a moment too early counts as well. */
  asked: number;
  held: boolean;
  /** One bit for each coin. */
  coins: number;
  dead: boolean;
  won: boolean;
}

const LATE = 5;
const EARLY = 6;
const NEVER = 99;

export function begin({ hero }: World): State {
  return {
    tick: 0,
    x: hero.x,
    feet: hero.feet,
    vx: 0,
    vy: 0,
    onGround: false,
    since: NEVER,
    asked: NEVER,
    held: false,
    coins: 0,
    dead: false,
    won: false,
  };
}

const allCoins = (world: World) => 2 ** world.coins.length - 1;

/** One sixtieth of a second. */
export function step(world: World, from: State, keys: number, walkers = true): State {
  const { hero, walls, floor, bump } = world;
  const s = { ...from, tick: from.tick + 1 };
  if (s.dead || s.won) return s;
  const jump = (keys & JUMP) !== 0;
  s.asked = jump && !s.held ? 0 : Math.min(NEVER, s.asked + 1);
  s.held = jump;

  const way = (keys & RIGHT ? 1 : 0) - (keys & LEFT ? 1 : 0);
  const pull = world.speed * (s.onGround ? 0.22 : 0.14);
  const wanted = way * world.speed;
  s.vx += Math.max(-pull, Math.min(pull, wanted - s.vx));

  const [footLeft, footRight] = [Math.floor(hero.width * 0.2), Math.ceil(hero.width * 0.8)];
  const carries = (x: number, row: number) =>
    floor.within(x + footLeft, row, x + footRight, row + 1);
  const blocked = (x: number, feet: number) =>
    walls.within(x, feet - hero.height, x + hero.width, feet - bump);

  // Sideways, one point after the other, up and down over the bumps of a hand-drawn line.
  const goal = s.x + s.vx * TICK;
  let x = Math.round(s.x);
  let feet = Math.round(s.feet);
  const side = Math.round(goal) > x ? 1 : -1;
  while (x !== Math.round(goal)) {
    const next = x + side;
    if (next < 0 || next + hero.width > world.width || blocked(next, feet)) {
      s.vx = 0;
      break;
    }
    x = next;
    if (!s.onGround) continue;
    let up = 0;
    while (up <= bump && carries(x, feet - up - 1)) up++;
    if (up <= bump) feet -= up;
    if (!up)
      for (let k = 0; k < bump && !carries(x, feet); k++)
        if (carries(x, feet + k + 1)) feet += k + 1;
  }
  s.x = x === Math.round(goal) ? Math.max(0, goal) : x;

  if (s.onGround && !carries(x, feet)) s.onGround = false;
  s.since = s.onGround ? 0 : Math.min(NEVER, s.since + 1);
  if (s.asked <= EARLY && s.since <= LATE) {
    s.vy = -world.leap;
    s.onGround = false;
    s.since = NEVER;
    s.asked = NEVER;
  }
  if (s.onGround) {
    s.vy = 0;
    s.feet = feet;
  } else {
    // Letting go of the key early makes a small jump.
    const heavy = s.vy < 0 && !jump && s.vy > -world.leap * 1.05 ? 2.6 : 1;
    s.vy = Math.min(world.leap * 1.2, s.vy + world.gravity * heavy * TICK);
    const fall = (feet === Math.round(s.feet) ? s.feet : feet) + s.vy * TICK;
    while (feet !== Math.round(fall)) {
      if (s.vy < 0) {
        if (walls.within(x + 1, feet - hero.height - 1, x + hero.width - 1, feet - hero.height)) {
          s.vy = 0;
          break;
        }
        feet--;
      } else {
        if (carries(x, feet) && !carries(x, feet - 1)) {
          s.onGround = true;
          break;
        }
        feet++;
      }
    }
    if (!s.onGround && s.vy >= 0 && carries(x, feet) && !carries(x, feet - 1)) s.onGround = true;
    s.feet = feet === Math.round(fall) && !s.onGround ? fall : feet;
    if (s.onGround) {
      s.vy = 0;
      s.since = 0;
      if (world.springs.within(x + footLeft, feet, x + footRight, feet + 3)) {
        s.vy = -world.leap * 1.5;
        s.onGround = false;
        s.since = NEVER;
      }
    }
  }
  touch(world, s, x, feet, walkers);
  return s;
}

function touch(world: World, s: State, x: number, feet: number, walkers: boolean) {
  const { hero } = world;
  // Only the middle of the hero can be hurt. Everything else feels unfair.
  const [dx, dy] = [Math.round(hero.width * 0.22), Math.round(hero.height * 0.15)];
  const body = {
    x: x + dx,
    y: feet - hero.height + dy,
    width: hero.width - dx * 2,
    height: hero.height - dy - 1,
  };
  if (
    feet > world.height + hero.height ||
    world.dangers.within(body.x, body.y, body.x + body.width, body.y + body.height) > 2
  ) {
    s.dead = true;
    return;
  }
  if (walkers) {
    for (const walker of world.walkers) {
      const at = walkerAt(walker, s.tick);
      const { width, height, y } = walker.piece.box;
      const [wx, wy] = [width * 0.18, height * 0.18];
      if (
        meet(body, { x: at.x + wx, y: y + at.y + wy, width: width - 2 * wx, height: height - wy })
      ) {
        s.dead = true;
        return;
      }
    }
  }
  const whole = { x, y: feet - hero.height, width: hero.width, height: hero.height };
  world.coins.forEach((coin, i) => {
    if (!(s.coins & (1 << i)) && meet(whole, coin)) s.coins |= 1 << i;
  });
  const wants = world.coins.length > 0 || world.door !== undefined;
  s.won = wants && s.coins === allCoins(world) && (!world.door || meet(whole, world.door));
}

const meet = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
