import type { Line } from '@draw/game';
import { JUMP, LEFT, RIGHT } from '@draw/game';
import { type CSSProperties, type ReactNode, type RefObject, useRef } from 'react';
import type { Game } from '../../lib/game.ts';
import { clock } from '../../lib/words.ts';
import styles from './Stage.module.css';
import { type Mode, useGame } from './useGame.ts';

interface Props {
  game: Game;
  mode: Mode;
  race?: boolean;
  /** Where the robot would draw a line. */
  lines?: readonly Line[];
  onEnd?: (won: boolean) => void;
  /** Things that lie on the sheet, for example buttons to change them. */
  children?: ReactNode;
}

const nothing = () => undefined;

/** The sheet on the table, on which the game is played. */
export function Stage({ game, mode, race = false, lines = [], onEnd = nothing, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { score, pressed } = useGame(canvas, { game, mode, race, onEnd });
  const { width, height } = game.level;
  const playing = mode === 'play' || mode === 'watch';
  return (
    <div
      className={`${styles.stage} ${playing ? styles.playing : ''}`}
      style={{ '--ratio': width / height } as CSSProperties}
    >
      <div className={styles.sheet} style={{ aspectRatio: `${width} / ${height}` }}>
        <canvas
          ref={canvas}
          width={game.sheet.width}
          height={game.sheet.height}
          role="img"
          aria-label={game.name ? `The drawing "${game.name}"` : 'The drawing'}
        />
        {lines.length > 0 && !playing && <Dots lines={lines} width={width} height={height} />}
        {children}
        {playing && (
          <p className={styles.score}>
            <span className={styles.coins}>
              {score.coins} of {score.all}
            </span>
            {mode === 'play' && score.tries > 1 && <span>Try {score.tries}</span>}
          </p>
        )}
        {mode === 'play' && score.seconds !== undefined && (
          <p role="status" className={styles.won}>
            You won in {clock(score.seconds)}!
          </p>
        )}
      </div>
      {mode === 'play' && <Pads pressed={pressed} />}
    </div>
  );
}

function Dots({ lines, width, height }: { lines: readonly Line[]; width: number; height: number }) {
  return (
    <svg className={styles.dots} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {lines.map((line) => (
        <line
          key={`${line.x} ${line.y}`}
          x1={line.x + 3}
          x2={line.x + line.width - 3}
          y1={line.y + 2}
          y2={line.y + 2}
        />
      ))}
    </svg>
  );
}

const PADS = [
  { name: 'Left', key: LEFT, way: 'M15 5 8 12l7 7' },
  { name: 'Right', key: RIGHT, way: 'm9 5 7 7-7 7' },
  { name: 'Jump', key: JUMP, way: 'm5 15 7-7 7 7' },
] as const;

/** For phones. A thumb may slide from one button to the next. */
function Pads({ pressed }: { pressed: RefObject<number> }) {
  return (
    <div className={styles.pads}>
      {PADS.map(({ name, key, way }) => {
        const down = () => {
          pressed.current |= key;
        };
        const up = () => {
          pressed.current &= ~key;
        };
        return (
          <button
            key={name}
            type="button"
            aria-label={name}
            onPointerDown={(event) => {
              const { currentTarget: button, pointerId } = event;
              if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
              down();
            }}
            onPointerEnter={(event) => event.buttons && down()}
            onPointerUp={up}
            onPointerLeave={up}
            onPointerCancel={up}
            onContextMenu={(event) => event.preventDefault()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={way} />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
