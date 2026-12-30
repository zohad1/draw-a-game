import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { copyOf, drawStroke, type Stroke, TOOLS, type Tool } from '../../lib/ink.ts';
import { brush } from '../../lib/pictures.ts';
import { Pen } from '../../parts/Pen.tsx';
import styles from './DrawOn.module.css';

const NAMES: Record<Tool, string> = {
  dark: 'Black: ground',
  red: 'Red: danger',
  green: 'Green: treasure',
  blue: 'Blue: you',
  eraser: 'Eraser',
};

interface Props {
  sheet: HTMLCanvasElement;
  busy: boolean;
  onDone: (sheet: HTMLCanvasElement) => void;
  /** Missing on an empty sheet, where there is nothing to go back to. */
  onCancel?: () => void;
}

/** Felt-tips for the screen. */
export function DrawOn({ sheet, busy, onDone, onCancel }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef<Stroke>(undefined);
  const [tool, setTool] = useState<Tool>('dark');
  const [strokes, setStrokes] = useState<readonly Stroke[]>([]);

  useEffect(() => {
    if (!canvas.current) return;
    const context = brush(canvas.current);
    context.drawImage(sheet, 0, 0);
    for (const stroke of strokes) drawStroke(context, stroke);
  }, [sheet, strokes]);

  const add = (event: PointerEvent<HTMLCanvasElement>) => {
    const stroke = now.current;
    if (!stroke) return;
    const { currentTarget: paper, nativeEvent } = event;
    const box = paper.getBoundingClientRect();
    const from = stroke.points.length;
    // Fast fingers make more points than there are pictures on the screen.
    const all = nativeEvent.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY } of all.length ? all : [nativeEvent]) {
      stroke.points.push({
        x: ((clientX - box.left) / box.width) * paper.width,
        y: ((clientY - box.top) / box.height) * paper.height,
      });
    }
    drawStroke(brush(paper), stroke, from);
  };
  const end = () => {
    const stroke = now.current;
    now.current = undefined;
    if (stroke) setStrokes((old) => [...old, stroke]);
  };

  return (
    <div className={styles.draw}>
      <canvas
        ref={canvas}
        className={styles.sheet}
        width={sheet.width}
        height={sheet.height}
        role="img"
        aria-label="The sheet. Draw on it with a finger or a mouse."
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          now.current = { tool, points: [] };
          add(event);
        }}
        onPointerMove={(event) => event.isPrimary && add(event)}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <fieldset className={styles.tools}>
        <legend className="hidden">Pens</legend>
        {TOOLS.map((one) => (
          <label key={one} className={styles.tool}>
            <input
              type="radio"
              name="tool"
              className="hidden"
              checked={one === tool}
              onChange={() => setTool(one)}
            />
            {one === 'eraser' ? <span className={styles.eraser} /> : <Pen colour={one} />}
            <span>{NAMES[one]}</span>
          </label>
        ))}
      </fieldset>
      <div className="row">
        <button
          type="button"
          className="button strong"
          disabled={busy || (strokes.length === 0 && !onCancel)}
          onClick={() => {
            const drawn = copyOf(sheet);
            for (const stroke of strokes) drawStroke(brush(drawn), stroke);
            onDone(drawn);
          }}
        >
          {busy ? 'Looking at it…' : 'Make it a game'}
        </button>
        <button
          type="button"
          className="button"
          disabled={strokes.length === 0}
          onClick={() => setStrokes(strokes.slice(0, -1))}
        >
          Undo
        </button>
        {onCancel && (
          <button type="button" className="link" onClick={onCancel}>
            Do not draw
          </button>
        )}
      </div>
    </div>
  );
}
