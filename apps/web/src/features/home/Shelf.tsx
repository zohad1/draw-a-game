import { useEffect, useState } from 'react';
import type { Game } from '../../lib/game.ts';
import { allKept, type Kept, takeDown, throwAway } from '../../lib/shelf.ts';
import styles from './Shelf.module.css';

type Shown = Kept & { picture: string };

/** The games that were made on this device. */
export function Shelf({ onOpen }: { onOpen: (game: Game) => void }) {
  const [games, setGames] = useState<Shown[]>([]);
  const [sure, setSure] = useState<string>();

  useEffect(() => {
    let current = true;
    let pictures: string[] = [];
    allKept()
      .then((kept) => {
        if (!current) return;
        const shown = kept.map((game) => ({
          ...game,
          picture: game.sheet ? URL.createObjectURL(game.sheet) : '',
        }));
        pictures = shown.map((game) => game.picture);
        setGames(shown);
      })
      // Private windows may have no shelf.
      .catch(() => undefined);
    return () => {
      current = false;
      for (const picture of pictures) URL.revokeObjectURL(picture);
    };
  }, []);

  if (games.length === 0) return null;
  return (
    <section aria-labelledby="shelf">
      <h2 id="shelf">Your games</h2>
      <ul className={styles.games}>
        {games.map((kept) => {
          const name = kept.name || 'Game without a name';
          return (
            <li key={kept.id}>
              <button
                type="button"
                className={styles.open}
                onClick={async () => {
                  const game = await takeDown(kept);
                  if (game) onOpen(game);
                }}
              >
                {kept.picture && <img src={kept.picture} alt="" />}
                {name}
              </button>
              <button
                type="button"
                className="link"
                aria-label={`${sure === kept.id ? 'Really throw away' : 'Throw away'}: ${name}`}
                onBlur={() => setSure(undefined)}
                onClick={async () => {
                  if (sure !== kept.id) return setSure(kept.id);
                  await throwAway(kept.id);
                  setGames(games.filter((game) => game.id !== kept.id));
                }}
              >
                {sure === kept.id ? 'Really throw away?' : 'Throw away'}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
