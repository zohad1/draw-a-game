import { type Judged, judge, type Level, levelOf } from '@draw/game';
import { type Corners, findPaper, type Picture, readDrawing, wholePicture } from '@draw/reader';

/** The slow work: reading a photo, and letting the robot play. */
export interface Tasks {
  find: { ask: { photo: Picture }; answer: Corners | undefined };
  read: {
    ask: { photo: Picture; corners?: Corners };
    answer: { sheet: Picture; level: Level };
  };
  judge: { ask: { level: Level }; answer: Judged };
}

const tasks: { [Name in keyof Tasks]: (ask: Tasks[Name]['ask']) => Tasks[Name]['answer'] } = {
  find: ({ photo }) => findPaper(photo),
  read: ({ photo, corners }) => {
    const { sheet, things } = readDrawing(photo, corners ?? wholePicture(photo));
    return { sheet, level: levelOf(sheet, things) };
  },
  judge: ({ level }) => judge(level),
};

self.onmessage = ({ data: { id, name, ask } }: MessageEvent) => {
  try {
    self.postMessage({ id, answer: tasks[name as keyof Tasks](ask) });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
