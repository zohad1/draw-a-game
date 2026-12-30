import type { Tasks } from './engine.worker.ts';

type Waiting = { done(value: unknown): void; failed(error: Error): void };

let worker: Worker | undefined;
let next = 0;
const waiting = new Map<number, Waiting>();

/** Asks the thread that does the slow work, so that the page never stops. */
export function ask<Name extends keyof Tasks>(
  name: Name,
  question: Tasks[Name]['ask'],
): Promise<Tasks[Name]['answer']> {
  if (!worker) {
    worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent) => {
      const one = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) one?.failed(new Error(data.error));
      else one?.done(data.answer);
    };
  }
  const id = next++;
  return new Promise((done, failed) => {
    waiting.set(id, { done: done as Waiting['done'], failed });
    worker?.postMessage({ id, name, ask: question });
  });
}
