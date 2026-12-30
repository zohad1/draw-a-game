import { fromLink } from '@draw/game';
import { type Corners, type Picture, wholePicture } from '@draw/reader';
import { useCallback, useEffect, useState } from 'react';
import { Home } from './features/home/Home.tsx';
import { Paper } from './features/paper/Paper.tsx';
import { Workshop } from './features/workshop/Workshop.tsx';
import { ask } from './lib/engine.ts';
import { emptyGame, type Game, gameOf } from './lib/game.ts';
import { emptySheet, photoOf, toCanvas } from './lib/pictures.ts';

type Screen =
  | { at: 'home' }
  | { at: 'busy'; doing: string }
  | { at: 'paper'; photo: Picture; corners: Corners; found: boolean }
  | { at: 'workshop'; game: Game; photo?: { picture: Picture; corners: Corners }; draw?: boolean };

export function App() {
  const [screen, setScreen] = useState<Screen>({ at: 'home' });
  const [trouble, setTrouble] = useState('');

  /** Goes to a screen in such a way that the back button of the phone leads home. */
  const go = useCallback((next: Screen) => {
    if (next.at !== 'home' && !history.state?.inside) history.pushState({ inside: true }, '', '/');
    setTrouble('');
    setScreen(next);
    scrollTo(0, 0);
  }, []);

  const goHome = useCallback(() => {
    history.replaceState(null, '', '/');
    go({ at: 'home' });
  }, [go]);

  useEffect(() => {
    const look = async () => {
      if (location.hash.length < 2) return setScreen({ at: 'home' });
      const shared = await fromLink(location.hash.slice(1));
      if (shared) return setScreen({ at: 'workshop', game: gameOf(shared) });
      setScreen({ at: 'home' });
      setTrouble('This link is not complete. Ask your friend to send it again.');
    };
    look();
    addEventListener('popstate', look);
    return () => removeEventListener('popstate', look);
  }, []);

  const read = async (picture: Picture, corners: Corners) => {
    go({ at: 'busy', doing: 'Looking at your drawing' });
    const { sheet, level } = await ask('read', { photo: picture, corners });
    const game = { ...emptyGame(toCanvas(sheet)), level, id: crypto.randomUUID() };
    go({ at: 'workshop', game, photo: { picture, corners } });
  };

  const takePhoto = async (file: Blob) => {
    go({ at: 'busy', doing: 'Looking for the sheet of paper' });
    try {
      const photo = await photoOf(file);
      const corners = await ask('find', { photo });
      if (corners) await read(photo, corners);
      else go({ at: 'paper', photo, corners: wholePicture(photo), found: false });
    } catch {
      goHome();
      setTrouble('I cannot open this file. Is it a photo?');
    }
  };

  switch (screen.at) {
    case 'home':
      return (
        <Home
          trouble={trouble}
          onPhoto={takePhoto}
          onDraw={() => {
            const game = { ...emptyGame(toCanvas(emptySheet())), id: crypto.randomUUID() };
            go({ at: 'workshop', game, draw: true });
          }}
          onOpen={(game) => go({ at: 'workshop', game })}
        />
      );
    case 'busy':
      return (
        <main className="waiting">
          <h1 role="status">{screen.doing}…</h1>
        </main>
      );
    case 'paper':
      return <Paper {...screen} onDone={read} onPhoto={takePhoto} onHome={goHome} />;
    case 'workshop': {
      const { photo, game, draw } = screen;
      return (
        <Workshop
          key={game.id ?? game.name}
          start={game}
          draw={draw}
          onHome={goHome}
          onCorners={
            photo &&
            (() => go({ at: 'paper', photo: photo.picture, corners: photo.corners, found: true }))
          }
        />
      );
    }
  }
}
