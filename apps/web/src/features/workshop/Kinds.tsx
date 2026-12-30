import type { Kind, Piece } from '@draw/game';
import { DOES, ORDER } from '../../lib/words.ts';
import styles from './Kinds.module.css';

interface Props {
  piece: Piece;
  onChange: (kind: Kind) => void;
  onClose: () => void;
}

/** What should this thing do? */
export function Kinds({ piece, onChange, onClose }: Props) {
  return (
    <div className={styles.kinds}>
      <fieldset>
        <legend>What is this?</legend>
        {ORDER.map((kind) => (
          <label key={kind}>
            <input
              type="radio"
              name="kind"
              checked={piece.kind === kind}
              onChange={() => onChange(kind)}
            />
            <span>
              <strong>{DOES[kind].name}</strong> {DOES[kind].does}
            </span>
          </label>
        ))}
      </fieldset>
      <button type="button" className="button" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
