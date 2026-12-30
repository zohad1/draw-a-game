import { useEffect, useState } from 'react';
import type { Game } from '../../lib/game.ts';
import { Pen, type PenColour } from '../../parts/Pen.tsx';
import { PhotoButton } from '../../parts/PhotoButton.tsx';
import { Stage } from '../play/Stage.tsx';
import styles from './Home.module.css';
import { Shelf } from './Shelf.tsx';
import { useExample } from './useExample.ts';

const PENS: readonly { colour: PenColour; name: string; does: string }[] = [
  { colour: 'dark', name: 'Black', does: 'is ground to stand on' },
  { colour: 'red', name: 'Red', does: 'hurts' },
  { colour: 'green', name: 'Green', does: 'is treasure to collect' },
  { colour: 'blue', name: 'Blue', does: 'is you' },
];

interface Props {
  trouble: string;
  onPhoto: (file: File) => void;
  onDraw: () => void;
  onOpen: (game: Game) => void;
}

export function Home({ trouble, onPhoto, onDraw, onOpen }: Props) {
  const [which, setWhich] = useState(0);
  const example = useExample(which);
  useEffect(() => {
    document.title = 'Draw a Game, Then Play It';
  }, []);
  return (
    <main className={styles.home}>
      <section className={styles.first}>
        <div className={styles.words}>
          <h1>Draw a game, then play it</h1>
          <p>
            Four felt-tips and a sheet of paper. Take a photo, and your drawing is a game that your
            friends can play too.
          </p>
          {trouble && (
            <p role="alert" className={styles.trouble}>
              {trouble}
            </p>
          )}
          <div className="row">
            <PhotoButton strong onPhoto={onPhoto}>
              Take a photo of a drawing
            </PhotoButton>
            <button type="button" className="button" onClick={onDraw}>
              Draw here
            </button>
          </div>
        </div>
        <div className={styles.example}>
          {example ? (
            <Stage game={example} mode={example.judged ? 'show' : 'still'} />
          ) : (
            <div className={styles.empty} />
          )}
          <div className={styles.under}>
            <p>{example?.judged ? 'A robot is playing this drawing.' : 'A drawing.'}</p>
            <button
              type="button"
              className="link"
              disabled={!example}
              onClick={() => example && onOpen(example)}
            >
              Play it yourself
            </button>
            <button type="button" className="link" onClick={() => setWhich(which + 1)}>
              Show another
            </button>
          </div>
        </div>
      </section>
      <section aria-labelledby="pens">
        <h2 id="pens">What the colours do</h2>
        <ul className={styles.pens}>
          {PENS.map(({ colour, name, does }) => (
            <li key={colour}>
              <Pen colour={colour} />
              <p>
                <strong>{name}</strong> {does}
              </p>
            </li>
          ))}
        </ul>
        <p className={styles.tip}>
          Use thick pens on white or lined paper, and take the photo from above. Later you can tap
          any thing to make it a monster, a trampoline or a door.
        </p>
      </section>
      <Shelf onOpen={onOpen} />
      <footer className={styles.foot}>
        <p>
          Photos and games stay on this device. Nobody else sees them, unless you send a link.{' '}
          <a href="https://github.com/zohad1/draw-a-game">How it works</a>
        </p>
      </footer>
    </main>
  );
}
