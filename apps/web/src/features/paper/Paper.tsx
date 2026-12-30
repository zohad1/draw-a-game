import type { Corners, Picture, Point } from '@draw/reader';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { toCanvas } from '../../lib/pictures.ts';
import { PhotoButton } from '../../parts/PhotoButton.tsx';
import styles from './Paper.module.css';

const NAMES = ['top left', 'top right', 'bottom right', 'bottom left'] as const;
const STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Props {
  photo: Picture;
  corners: Corners;
  /** False if the program could not see where the sheet ends. */
  found: boolean;
  onDone: (photo: Picture, corners: Corners) => void;
  onPhoto: (file: File) => void;
  onHome: () => void;
}

/** Lets a person say where the corners of the sheet are. */
export function Paper({ photo, corners: start, found, onDone, onPhoto, onHome }: Props) {
  const [corners, setCorners] = useState<Corners>(start);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = photo;

  useEffect(() => {
    canvas.current?.getContext('2d')?.drawImage(toCanvas(photo), 0, 0);
  }, [photo]);

  const put = (index: number, { x, y }: Point) => {
    const point = { x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)) };
    setCorners(
      (old) => old.map((corner, i) => (i === index ? point : corner)) as unknown as Corners,
    );
  };
  const drag = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    const box = canvas.current?.getBoundingClientRect();
    if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    put(index, {
      x: ((event.clientX - box.left) / box.width) * width,
      y: ((event.clientY - box.top) / box.height) * height,
    });
  };
  const nudge =
    (index: number, { x, y }: Point) =>
    (event: KeyboardEvent) => {
      const step = STEPS[event.key];
      if (!step) return;
      event.preventDefault();
      const far = event.shiftKey ? 25 : 5;
      put(index, { x: x + step[0] * far, y: y + step[1] * far });
    };

  return (
    <main className={styles.paper}>
      <h1>{found ? 'Move the corners' : 'Where is your sheet?'}</h1>
      <p>
        Pull the four dots to the corners of the sheet. If the photo shows nothing but the sheet,
        leave them.
      </p>
      <div
        className={styles.photo}
        style={{
          aspectRatio: `${width} / ${height}`,
          maxWidth: `${(65 * width) / height}dvh`,
        }}
      >
        <canvas ref={canvas} width={width} height={height} role="img" aria-label="Your photo" />
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <polygon points={corners.map(({ x, y }) => `${x},${y}`).join(' ')} />
        </svg>
        {corners.map((corner, i) => (
          <button
            key={NAMES[i]}
            type="button"
            aria-label={`Corner ${NAMES[i]}. Move it with the arrow keys.`}
            style={{ left: `${(corner.x / width) * 100}%`, top: `${(corner.y / height) * 100}%` }}
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={drag(i)}
            onKeyDown={nudge(i, corner)}
          />
        ))}
      </div>
      <div className="row">
        <button type="button" className="button strong" onClick={() => onDone(photo, corners)}>
          Make it a game
        </button>
        <PhotoButton onPhoto={onPhoto}>Another photo</PhotoButton>
        <button type="button" className="link" onClick={onHome}>
          Back to the start
        </button>
      </div>
    </main>
  );
}
