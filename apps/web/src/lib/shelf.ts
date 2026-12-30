import { fromLink, toLink } from '@draw/game';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { type Game, gameOf } from './game.ts';
import { blobOf, sheetOf } from './pictures.ts';

/** A game on this phone. Nothing of it is anywhere else. */
export interface Kept {
  id: string;
  name: string;
  changed: number;
  link: string;
  sheet: Blob | null;
}
interface Shelf extends DBSchema {
  games: { key: string; value: Kept };
}

let opened: Promise<IDBPDatabase<Shelf>> | undefined;
const shelf = () => {
  opened ??= openDB<Shelf>('draw-a-game', 1, {
    upgrade: (db) => {
      db.createObjectStore('games', { keyPath: 'id' });
    },
  });
  return opened;
};

export async function keep(game: Game): Promise<string> {
  const id = game.id ?? crypto.randomUUID();
  const link = await toLink(game);
  const kept = { id, name: game.name, changed: Date.now(), link, sheet: await blobOf(game.sheet) };
  await (await shelf()).put('games', kept);
  return id;
}

export async function allKept(): Promise<Kept[]> {
  const games = await (await shelf()).getAll('games');
  return games.sort((a, b) => b.changed - a.changed);
}

export async function takeDown({ id, link, sheet }: Kept): Promise<Game | undefined> {
  const shared = await fromLink(link);
  if (!shared) return undefined;
  const game = gameOf(shared);
  return { ...game, id, sheet: sheet ? await sheetOf(sheet) : game.sheet };
}

export async function throwAway(id: string) {
  await (await shelf()).delete('games', id);
}
