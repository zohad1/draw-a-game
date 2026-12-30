import { toLink } from '@draw/game';
import { useEffect, useState } from 'react';
import type { Game } from '../../lib/game.ts';
import styles from './Share.module.css';

/** The whole game is in the link, so a friend can play it, and nothing is stored anywhere. */
export function Share({ game }: { game: Game }) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const title = game.name || 'A game that I drew';

  useEffect(() => {
    let current = true;
    setCopied(false);
    toLink(game).then((end) => {
      if (current) setLink(`${location.origin}/#${end}`);
    });
    return () => {
      current = false;
    };
  }, [game]);

  return (
    <div className={styles.share}>
      <label htmlFor="link">The game is inside of this link</label>
      <input id="link" readOnly value={link} onFocus={(event) => event.target.select()} />
      <div className="row">
        <button
          type="button"
          className="button"
          onClick={async () => {
            await navigator.clipboard.writeText(link).catch(() => undefined);
            setCopied(true);
          }}
        >
          Copy the link
        </button>
        {'share' in navigator && (
          <button
            type="button"
            className="button"
            onClick={() => navigator.share({ title, url: link }).catch(() => undefined)}
          >
            Send it
          </button>
        )}
        <span role="status">{copied && 'Copied.'}</span>
      </div>
    </div>
  );
}
