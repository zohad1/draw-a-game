import { begin, JUMP, LEFT, RIGHT, type State, step } from './play.ts';
import type { World } from './world.ts';

/** One thing a player can do from the ground: these keys, then nothing until there is ground again. */
type Move = readonly number[];

const hold = (keys: number, ticks: number) => new Array<number>(ticks).fill(keys);
const MOVES: readonly Move[] = [LEFT, RIGHT].flatMap((way) => [
  hold(way, 7),
  [...hold(way | JUMP, 22), ...hold(way, 60)],
  [...hold(way | JUMP, 3), ...hold(way, 40)],
  [...hold(way | JUMP, 12), ...hold(way, 6)],
  [...hold(JUMP, 12), ...hold(way | JUMP, 10), ...hold(way, 50)],
  // Around an edge from below: away from it first, and back to it above.
  [...hold((LEFT + RIGHT - way) | JUMP, 9), ...hold(way | JUMP, 13), ...hold(way, 50)],
]);
/** Small steps, for places where the usual ones just do not fit. */
const SMALL: readonly Move[] = [LEFT, RIGHT].flatMap((way) => [
  hold(way, 2),
  hold(way, 4),
  [...hold(way | JUMP, 22), ...hold(way, 14)],
  [...hold(way | JUMP, 7), ...hold(way, 30)],
]);
const UP: Move = hold(JUMP, 22);
const WAIT: Move = hold(0, 12);
/** Longer than any fall on a sheet. */
const LONGEST = 260;

/** So near each other, two places are the same one for the robot. */
const cellOf = ({ x, feet }: State) => Math.round(x / 5) * 1000 + Math.round(feet / 4);
const fineCellOf = ({ x, feet }: State) => Math.round(x / 1.5) * 1000 + Math.round(feet);

/** Plays one move until the hero stands again. */
function make(world: World, from: State, move: Move, walkers: boolean, keep?: number[]): State {
  let state = from;
  for (let k = 0; k < LONGEST; k++) {
    const keys = move[k] ?? 0;
    keep?.push(keys);
    state = step(world, state, keys, walkers);
    if (state.dead || state.won || (state.onGround && k + 1 >= Math.min(move.length, 7))) break;
  }
  return state;
}

interface Edge {
  to: number;
  ticks: number;
  /** One bit for each coin on the way. The door is one bit more. */
  coins: number;
}
interface Place {
  state: State;
  edges: Edge[];
}

/** Every place where the hero can stand, and how to get from one to the next. */
export interface Atlas {
  start: number;
  places: Map<number, Place>;
  /** Everything that can be collected from the start, in some order. */
  reached: number;
}

const doorBit = (world: World) => (world.door ? 2 ** world.coins.length : 0);
export const everything = (world: World) => 2 ** world.coins.length - 1 + doorBit(world);

export function explore(world: World, most = 6000): Atlas {
  // The door only opens at the end. While exploring, it is one more coin.
  const open: World = world.door
    ? { ...world, coins: [...world.coins, world.door], door: undefined }
    : world;
  const never: World = { ...open, coins: [...open.coins, { x: -99, y: -99, width: 0, height: 0 }] };
  const first = make(never, begin(world), [], false);
  const places = new Map<number, Place>();
  let reached = first.coins;
  const start = cellOf(first);
  if (first.dead || !first.onGround) return { start, places, reached };
  const queue = [first];
  places.set(start, { state: first, edges: [] });
  for (let i = 0; i < queue.length && places.size < most; i++) {
    const state = queue[i] as State;
    const here = places.get(cellOf(state)) as Place;
    const clean = { ...state, coins: 0, tick: 0 };
    for (const move of [...MOVES, UP]) {
      const end = make(never, clean, move, false);
      if (end.dead || !end.onGround) continue;
      const to = cellOf(end);
      reached |= end.coins;
      here.edges.push({ to, ticks: end.tick, coins: end.coins });
      if (places.has(to)) continue;
      places.set(to, { state: end, edges: [] });
      queue.push(end);
    }
  }
  return { start, places, reached };
}

export interface Run {
  /** The keys of each tick. Whoever presses them wins. */
  keys: number[];
  seconds: number;
}
export type Trial =
  | { can: true; run: Run }
  | {
      can: false;
      /** fall: no ground under the hero. far: something cannot be reached. trap: no way back. */
      why: 'nothing to do' | 'fall' | 'far' | 'trap' | 'walker';
      /** One bit for each coin that cannot be reached, and one more for the door. */
      far: number;
    };

/** Plays a level like a person who tries everything, and says whether it can be won. */
export function tryOut(world: World, map: Atlas = explore(world)): Trial {
  const all = everything(world);
  if (!all) return { can: false, why: 'nothing to do', far: 0 };
  if (!map.places.size) return { can: false, why: 'fall', far: all };
  const far = all & ~map.reached;
  if (far) return { can: false, why: 'far', far };
  const back = new Map<number, Map<number, number>>();
  for (let bit = 1; bit <= all; bit *= 2) back.set(bit, waysTo(map, bit));
  const order = orderOf(world, map, back, all);
  if (!order) return { can: false, why: 'trap', far: 0 };
  const run = follow(world, order, back, false) ?? follow(world, order, back, true);
  return run
    ? { can: true, run }
    : { can: false, why: world.walkers.length ? 'walker' : 'trap', far: 0 };
}

/** A heap: always gives the entry with the smallest number first. */
class Heap<T> {
  readonly #all: { at: number; what: T }[] = [];
  get size() {
    return this.#all.length;
  }
  push(at: number, what: T) {
    const all = this.#all;
    let i = all.push({ at, what }) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if ((all[up] as { at: number }).at <= at) break;
      all[i] = all[up] as { at: number; what: T };
      i = up;
    }
    all[i] = { at, what };
  }
  pop(): { at: number; what: T } | undefined {
    const all = this.#all;
    const top = all[0];
    const last = all.pop();
    if (!top || !last || !all.length) return top;
    let i = 0;
    for (;;) {
      let next = i * 2 + 1;
      if (next >= all.length) break;
      if (
        next + 1 < all.length &&
        (all[next + 1] as { at: number }).at < (all[next] as { at: number }).at
      )
        next++;
      if ((all[next] as { at: number }).at >= last.at) break;
      all[i] = all[next] as { at: number; what: T };
      i = next;
    }
    all[i] = last;
    return top;
  }
}

/** How many ticks it takes from each place to collect one thing. */
export function waysTo({ places }: Atlas, bit: number): Map<number, number> {
  const into = new Map<number, { from: number; ticks: number }[]>();
  const best = new Map<number, number>();
  const heap = new Heap<number>();
  for (const [from, { edges }] of places) {
    for (const { to, ticks, coins } of edges) {
      if (coins & bit) heap.push(ticks, from);
      const list = into.get(to);
      if (list) list.push({ from, ticks });
      else into.set(to, [{ from, ticks }]);
    }
  }
  for (let next = heap.pop(); next; next = heap.pop()) {
    if (best.has(next.what)) continue;
    best.set(next.what, next.at);
    for (const { from, ticks } of into.get(next.what) ?? []) {
      if (!best.has(from)) heap.push(next.at + ticks, from);
    }
  }
  return best;
}

/** An order in which everything can be collected. The nearest comes first, if that works. */
function orderOf(
  world: World,
  map: Atlas,
  back: Map<number, Map<number, number>>,
  all: number,
): number[] | undefined {
  let left = 400;
  const door = doorBit(world);
  const search = (at: number, have: number): number[] | undefined => {
    if (have === all) return [];
    if (left-- < 0) return undefined;
    // From here to everywhere.
    const best = new Map<number, number>();
    const heap = new Heap<number>();
    const takes = new Map<number, { ticks: number; to: number }[]>();
    heap.push(0, at);
    for (let next = heap.pop(); next; next = heap.pop()) {
      if (best.has(next.what)) continue;
      best.set(next.what, next.at);
      for (const { to, ticks, coins } of map.places.get(next.what)?.edges ?? []) {
        for (let bit = 1; bit <= all; bit *= 2) {
          if (!(coins & bit) || have & bit) continue;
          const list = takes.get(bit) ?? [];
          list.push({ ticks: next.at + ticks, to });
          takes.set(bit, list);
        }
        if (!best.has(to)) heap.push(next.at + ticks, to);
      }
    }
    const open = all & ~have;
    const next = [...takes]
      .filter(([bit]) => bit !== door || open === door)
      .map(([bit, ways]) => {
        // Only an end from which the rest can still be reached is a good end.
        const good = ways
          .filter(({ to }) => {
            for (let other = 1; other <= all; other *= 2) {
              if (open & other && other !== bit && !back.get(other)?.has(to)) return false;
            }
            return true;
          })
          .sort((a, b) => a.ticks - b.ticks)[0];
        return { bit, good };
      })
      .filter((entry) => entry.good)
      .sort((a, b) => (a.good?.ticks ?? 0) - (b.good?.ticks ?? 0));
    for (const { bit, good } of next) {
      const rest = search((good as { to: number }).to, have | bit);
      if (rest) return [bit, ...rest];
    }
    return undefined;
  };
  return search(map.start, 0);
}

interface Node {
  state: State;
  keys: number[];
  before: Node | undefined;
}

/** Plays the plan for real, tick by tick, and finds its way around those who walk. */
function follow(
  world: World,
  order: readonly number[],
  back: Map<number, Map<number, number>>,
  careful: boolean,
): Run | undefined {
  const keys: number[] = [];
  let now = make(world, begin(world), [], true, keys);
  if (now.dead) return undefined;
  const door = doorBit(world);
  const moving = world.walkers.length > 0;
  const moves = [...MOVES, UP, ...(careful ? SMALL : []), ...(moving ? [WAIT] : [])];
  const near = (ways: Map<number, number>, state: State): number | undefined => {
    const cell = cellOf(state);
    let best: number | undefined;
    // The places of the plan are 5 points apart, so the next one counts as well.
    for (const by of [0, 1, -1, 1000, -1000, 1001, 999, -999, -1001]) {
      const ticks = ways.get(cell + by);
      if (ticks !== undefined && (best === undefined || ticks < best)) best = ticks;
    }
    return best;
  };
  for (const [i, bit] of order.entries()) {
    const has = (state: State) => (bit === door ? state.won : (state.coins & bit) !== 0);
    if (has(now) || now.won) continue;
    const ways = back.get(bit) as Map<number, number>;
    const heap = new Heap<Node>();
    const seen = new Set<number>();
    heap.push(0, { state: now, keys: [], before: undefined });
    let goal: Node | undefined;
    for (let tries = moving || careful ? 9000 : 3000; tries > 0 && heap.size && !goal; tries--) {
      const node = heap.pop()?.what as Node;
      const phase = moving ? Math.floor(node.state.tick / 10) % 97 : 0;
      const cell = (careful ? fineCellOf : cellOf)(node.state) * 100 + phase;
      if (seen.has(cell)) continue;
      seen.add(cell);
      for (const move of moves) {
        const pressed: number[] = [];
        const state = make(world, node.state, move, true, pressed);
        if (state.dead || (!state.onGround && !state.won)) continue;
        const next = { state, keys: pressed, before: node };
        if (has(state) || state.won) {
          const open = order
            .slice(i + 1)
            .filter((other) => other === door || !(state.coins & other));
          if (
            !state.won &&
            open.some((other) => near(back.get(other) as Map<number, number>, state) === undefined)
          )
            continue;
          goal = next;
          break;
        }
        const rest = near(ways, state);
        if (rest !== undefined) heap.push(state.tick - now.tick + rest * 1.1, next);
      }
    }
    if (!goal) return undefined;
    const parts: number[][] = [];
    for (let node: Node | undefined = goal; node; node = node.before) parts.push(node.keys);
    keys.push(...parts.reverse().flat());
    now = goal.state;
  }
  return now.won ? { keys, seconds: keys.length / 60 } : undefined;
}
