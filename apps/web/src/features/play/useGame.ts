import { begin, JUMP, LEFT, RIGHT, type State, step, TICK, worldOf } from '@draw/game';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { type Game, INK } from '../../lib/game.ts';
import { sound } from '../../lib/sound.ts';
import { artOf } from './art.ts';
import { Painter } from './painter.ts';

/** still: only the drawing. play: a person plays. watch: the robot plays, once. show: again and again. */
export type Mode = 'still' | 'play' | 'watch' | 'show';

export interface Score {
  coins: number;
  all: number;
  tries: number;
  /** Set when it is won. */
  seconds: number | undefined;
}

const KEYS: Record<string, number> = {
  ArrowLeft: LEFT,
  KeyA: LEFT,
  ArrowRight: RIGHT,
  KeyD: RIGHT,
  ArrowUp: JUMP,
  KeyW: JUMP,
  Space: JUMP,
};
/** Ticks until it begins again. */
const AFTER_DEATH = 40;
const AFTER_SHOW = 90;

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Options {
  game: Game;
  mode: Mode;
  /** The robot runs along, as a pale shape. */
  race: boolean;
  onEnd: (won: boolean) => void;
}

/** Runs a game on a canvas. What fingers press goes into `pressed`. */
export function useGame(
  canvas: RefObject<HTMLCanvasElement | null>,
  { game, mode, race, onEnd }: Options,
) {
  const { level, tune, sheet, judged } = game;
  const world = useMemo(() => worldOf(level, tune), [level, tune]);
  const art = useMemo(() => artOf(level, sheet), [level, sheet]);
  const pressed = useRef(0);
  const ended = useRef(onEnd);
  ended.current = onEnd;
  const all = world.coins.length;
  const [score, setScore] = useState<Score>({ coins: 0, all, tries: 1, seconds: undefined });
  const run = judged?.trial.can ? judged.trial.run.keys : undefined;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const calm = isCalm();
    const painter = new Painter(element, world, art, calm);
    const robot = mode === 'watch' || mode === 'show';
    const loud = mode === 'play' || mode === 'watch';
    let state = begin(world);
    let ghost: State | undefined = race && run && mode === 'play' ? begin(world) : undefined;
    let tries = 1;
    let [frame, last, late, over] = [0, 0, 0, 0];
    setScore({ coins: 0, all, tries, seconds: undefined });
    painter.paint(state);
    if (mode === 'still' || (robot && !run) || (mode === 'show' && calm)) return;

    const again = () => {
      state = begin(world);
      if (ghost) ghost = begin(world);
      over = 0;
    };
    const tick = () => {
      if (state.dead || state.won) {
        over++;
        if (state.dead && mode === 'play' && over > AFTER_DEATH) {
          tries++;
          again();
          setScore({ coins: 0, all, tries, seconds: undefined });
        } else if (mode === 'show' && over > AFTER_SHOW) again();
        return;
      }
      const before = state;
      const keys = robot ? (run?.[state.tick] ?? 0) : pressed.current;
      state = step(world, state, keys);
      if (ghost && run) ghost = step(world, ghost, run[ghost.tick] ?? 0);
      const { hero } = world;
      const middle = { x: state.x + hero.width / 2, y: state.feet - hero.height / 2 };
      if (loud && before.vy >= 0 && state.vy < -world.leap * 0.7) {
        sound(state.vy < -world.leap * 1.2 ? 'spring' : 'jump');
      }
      if (!before.onGround && state.onGround && before.vy > world.leap * 0.4) painter.land();
      if (state.coins !== before.coins) {
        world.coins.forEach((coin, i) => {
          if (!((state.coins ^ before.coins) & (1 << i))) return;
          painter.burst(coin.x + coin.width / 2, coin.y + coin.height / 2, 9, INK.green);
        });
        if (loud && !state.won) sound('coin');
        const coins = state.coins.toString(2).replaceAll('0', '').length;
        setScore({ coins, all, tries, seconds: undefined });
      }
      if (state.dead) {
        painter.burst(middle.x, Math.min(world.height - 6, middle.y), 14, INK.blue);
        if (loud) sound('dead');
        if (mode === 'watch') ended.current(false);
      }
      if (state.won) {
        painter.burst(middle.x, middle.y, 60);
        if (loud) sound('won');
        setScore({ coins: all, all, tries, seconds: state.tick * TICK });
        if (mode !== 'show') ended.current(true);
      }
    };
    const draw = (now: number) => {
      // Phones with 120 pictures a second must not play twice as fast.
      late = Math.min(0.1, late + (last ? (now - last) / 1000 : 0));
      last = now;
      for (; late >= TICK; late -= TICK) tick();
      painter.paint(state, ghost);
      const done = (state.won || (state.dead && mode !== 'play')) && mode !== 'show';
      if (!done || painter.busy) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [canvas, world, art, mode, race, run, all]);

  useEffect(() => {
    if (mode !== 'play') return;
    pressed.current = 0;
    const typing = (target: EventTarget | null) =>
      target instanceof HTMLElement && target.matches('input, select, textarea');
    const down = (event: KeyboardEvent) => {
      const key = KEYS[event.code];
      if (!key || typing(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      pressed.current |= key;
    };
    const up = (event: KeyboardEvent) => {
      const key = KEYS[event.code];
      if (!key || typing(event.target)) return;
      event.preventDefault();
      pressed.current &= ~key;
    };
    const release = () => {
      pressed.current = 0;
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', release);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', release);
    };
  }, [mode]);

  return { score, pressed };
}
