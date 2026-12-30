import { addLine, change, type Kind, keepChanges, type Level } from '@draw/game';
import { useEffect, useState } from 'react';
import { ask } from '../../lib/engine.ts';
import type { Game } from '../../lib/game.ts';
import { withLines } from '../../lib/ink.ts';
import { pictureOf, toCanvas } from '../../lib/pictures.ts';
import { keep } from '../../lib/shelf.ts';

/** A game on the table: each change makes the robot try it again, and is kept on this device. */
export function useWorkshop(start: Game) {
  const [game, setGame] = useState(start);
  const [reading, setReading] = useState(false);
  const { level, judged, id } = game;

  useEffect(() => {
    if (judged) return;
    let current = true;
    ask('judge', { level }).then((answer) => {
      if (!current) return;
      setGame((old) => ({ ...old, judged: answer, tune: answer.tune }));
    });
    return () => {
      current = false;
    };
  }, [level, judged]);

  useEffect(() => {
    if (!id || !judged || level.pieces.length === 0) return;
    // Not after every letter of the name.
    const wait = setTimeout(() => keep(game).catch(() => undefined), 400);
    return () => clearTimeout(wait);
  }, [game, id, judged, level]);

  /** Whoever changes a game of somebody else gets a copy. */
  const put = (part: Partial<Game> & { level?: Level }) =>
    setGame((old) => ({
      ...old,
      ...part,
      id: old.id ?? crypto.randomUUID(),
      judged: part.level ? undefined : old.judged,
    }));

  return {
    game,
    reading,
    rename: (name: string) => put({ name }),
    changeKind: (index: number, kind: Kind) => put({ level: change(level, index, kind) }),
    /** Draws what the robot asks for. */
    addLines: () => {
      const lines = judged?.lines ?? [];
      put({ level: lines.reduce(addLine, level), sheet: withLines(game.sheet, lines) });
    },
    /** Something was drawn, so the sheet is read again. */
    drawn: async (canvas: HTMLCanvasElement) => {
      setReading(true);
      try {
        const { sheet, level: next } = await ask('read', { photo: pictureOf(canvas) });
        put({ sheet: toCanvas(sheet), level: keepChanges(level, next) });
      } finally {
        setReading(false);
      }
    },
  };
}
