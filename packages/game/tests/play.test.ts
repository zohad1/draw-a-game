import { begin, JUMP, LEFT, RIGHT, type State, step, type World, worldOf } from '@draw/game';
import { describe, expect, it } from 'vitest';
import { levelFrom } from './level.ts';

function press(world: World, keys: number, ticks: number, from: State = begin(world)): State {
  let state = from;
  for (let k = 0; k < ticks; k++) state = step(world, state, keys);
  return state;
}
const flat = [
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..H...........................',
  '...........................o..',
  '##############################',
];

describe('the hero', () => {
  it('falls onto the ground and stands there', () => {
    const world = worldOf(levelFrom(flat));
    const state = press(world, 0, 60);
    expect(state.onGround).toBe(true);
    expect(state.feet).toBe(120);
    expect(press(world, 0, 60, state)).toMatchObject({ x: state.x, feet: 120 });
  });

  it('walks, and wins with the last coin', () => {
    const world = worldOf(levelFrom(flat));
    expect(press(world, RIGHT, 400).won).toBe(true);
    expect(press(world, LEFT, 400).x).toBe(0);
  });

  it('jumps as high as promised, and less when the key is let go', () => {
    const world = worldOf(levelFrom(flat));
    const top = (ticks: number) => {
      let state = press(world, 0, 60);
      let best = state.feet;
      for (let k = 0; k < 60; k++) {
        state = step(world, state, k < ticks ? JUMP : 0);
        best = Math.min(best, state.feet);
      }
      return 120 - best;
    };
    expect(top(40)).toBeGreaterThan(world.high * 0.9);
    expect(top(40)).toBeLessThan(world.high * 1.05);
    expect(top(3)).toBeLessThan(world.high * 0.6);
  });

  it('jumps only once while the key is held', () => {
    const world = worldOf(levelFrom(flat));
    const state = press(world, JUMP, 200, press(world, 0, 60));
    expect(state.onGround).toBe(true);
  });

  it('jumps through a thin line from below, and lands on it', () => {
    const world = worldOf(levelFrom(['.......o', '........', '#####...', '..H.....', '########']));
    let state = press(world, 0, 60);
    state = press(world, 0, 40, press(world, JUMP, 40, state));
    expect(state.feet).toBe(40);
  });

  it('is stopped by a wall', () => {
    const rows = flat.map((row, y) => (y < 6 ? `${row.slice(0, 10)}#${row.slice(11)}` : row));
    const level = levelFrom(rows);
    // Six short pieces above each other, made into one that stands.
    for (const piece of level.pieces) {
      if (piece.kind !== 'ground' || piece.box.width > 20) continue;
      piece.box.height = 20;
      piece.mask = new Uint8Array(400).fill(1);
    }
    const state = press(worldOf(level), RIGHT | JUMP, 400);
    expect(state.x).toBeLessThan(200);
  });

  it('walks up and down a hand-drawn slope', () => {
    const level = levelFrom([
      'H..........',
      '...........',
      '...........',
      '...........',
      '..........o',
      '...........',
    ]);
    const [width, height] = [220, 80];
    const mask = new Uint8Array(width * height);
    for (let x = 0; x < width; x++) {
      const y = Math.round(40 + Math.sin(x / 14) * 3 + x * 0.12);
      for (let v = 0; v < 5; v++) mask[(y + v) * width + x] = 1;
    }
    level.pieces.push({ kind: 'ground', pen: 'dark', box: { x: 0, y: 25, width, height }, mask });
    const world = worldOf(level);
    let state = press(world, 0, 40);
    let inAir = 0;
    for (let k = 0; k < 90 && !state.won; k++) {
      state = step(world, state, RIGHT);
      if (!state.onGround) inAir++;
    }
    expect(inAir).toBe(0);
    expect(state.x).toBeGreaterThan(120);
  });

  it('is hurt by red, and by leaving the sheet below', () => {
    expect(
      press(
        worldOf(
          levelFrom([...flat.slice(0, 5), '......^.......................', flat[6] as string]),
        ),
        RIGHT,
        200,
      ).dead,
    ).toBe(true);
    expect(press(worldOf(levelFrom(['..H..', '.....', '.....'])), 0, 200).dead).toBe(true);
  });

  it('is thrown up by a spring', () => {
    const world = worldOf(
      levelFrom([...flat.slice(0, 5), '..=...........................', flat[6] as string]),
    );
    let best = 200;
    let state = begin(world);
    for (let k = 0; k < 120; k++) {
      state = step(world, state, 0);
      best = Math.min(best, state.feet);
    }
    expect(120 - best).toBeGreaterThan(world.high * 1.3);
  });

  it('needs all coins before the door counts', () => {
    const world = worldOf(levelFrom(['..........', '..........', 'H..D.....o', '##########']));
    const state = press(world, RIGHT, 45);
    expect(state.won).toBe(false);
    const all = press(world, RIGHT, 200, state);
    expect(all.coins).toBe(1);
    expect(press(world, LEFT, 200, all).won).toBe(true);
  });

  it('is made smaller if somebody drew a giant', () => {
    const level = levelFrom(['H....', '.....', '#####'], 120);
    expect(worldOf(level).hero.height).toBe(44);
  });
});
