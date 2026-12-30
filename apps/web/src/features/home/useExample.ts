import { useEffect, useState } from 'react';
import { ask } from '../../lib/engine.ts';
import { drawExample } from '../../lib/examples.ts';
import { emptyGame, type Game } from '../../lib/game.ts';
import { toCanvas } from '../../lib/pictures.ts';

/** Draws an example, reads it like any other drawing, and lets the robot try it. */
export function useExample(which: number): Game | undefined {
  const [game, setGame] = useState<Game>();
  useEffect(() => {
    let current = true;
    (async () => {
      const { name, sheet: photo } = drawExample(which);
      const { sheet, level } = await ask('read', { photo });
      const read = { ...emptyGame(toCanvas(sheet)), name, level };
      if (current) setGame(read);
      const judged = await ask('judge', { level });
      if (current) setGame({ ...read, judged, tune: judged.tune });
    })();
    return () => {
      current = false;
    };
  }, [which]);
  return game;
}
