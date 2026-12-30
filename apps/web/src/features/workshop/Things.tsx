import type { Level } from '@draw/game';
import { DOES, nameOf } from '../../lib/words.ts';
import styles from './Things.module.css';

interface Props {
  level: Level;
  chosen: number | undefined;
  onChoose: (index: number) => void;
}

const USUAL = { dark: 'ground', red: 'danger', green: 'coin', blue: 'hero' } as const;

/** A button on every thing of the drawing. Small things lie on top of large ones. */
export function Things({ level, chosen, onChoose }: Props) {
  const order = level.pieces
    .map((piece, index) => ({ piece, index, size: piece.box.width * piece.box.height }))
    .sort((a, b) => b.size - a.size);
  return (
    <div className={styles.things}>
      {order.map(({ piece, index }) => {
        const { x, y, width, height } = piece.box;
        return (
          <button
            key={index}
            type="button"
            aria-pressed={index === chosen}
            aria-label={nameOf(piece, level)}
            style={{
              left: `${(x / level.width) * 100}%`,
              top: `${(y / level.height) * 100}%`,
              width: `${(width / level.width) * 100}%`,
              height: `${(height / level.height) * 100}%`,
            }}
            onClick={() => onChoose(index)}
          >
            {piece.kind !== USUAL[piece.pen] && <span>{DOES[piece.kind].name}</span>}
          </button>
        );
      })}
    </div>
  );
}
