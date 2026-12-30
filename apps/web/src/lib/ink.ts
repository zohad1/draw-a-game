import { FINE, type Line } from '@draw/game';
import { INK } from './game.ts';
import { brush, canvasOf } from './pictures.ts';

export const TOOLS = ['dark', 'red', 'green', 'blue', 'eraser'] as const;
export type Tool = (typeof TOOLS)[number];
export interface Stroke {
  tool: Tool;
  points: { x: number; y: number }[];
}

/** Thick, so that a finger draws lines like a felt-tip. */
const PEN = 11;
const ERASER = 44;

export function drawStroke(context: CanvasRenderingContext2D, { tool, points }: Stroke, from = 0) {
  const first = points[Math.max(0, from - 1)];
  if (!first) return;
  context.lineWidth = tool === 'eraser' ? ERASER : PEN;
  context.strokeStyle = tool === 'eraser' ? '#fff' : INK[tool];
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(first.x, first.y);
  for (const { x, y } of points.slice(from)) context.lineTo(x, y);
  context.lineTo(points[points.length - 1]?.x ?? first.x, points[points.length - 1]?.y ?? first.y);
  context.stroke();
}

export function copyOf(sheet: HTMLCanvasElement): HTMLCanvasElement {
  const copy = canvasOf(sheet.width, sheet.height);
  brush(copy).drawImage(sheet, 0, 0);
  return copy;
}

/** The lines of the robot, drawn with a black pen. */
export function withLines(sheet: HTMLCanvasElement, lines: readonly Line[]): HTMLCanvasElement {
  const copy = copyOf(sheet);
  const context = brush(copy);
  for (const { x, y, width } of lines) {
    const middle = y * FINE + 4;
    drawStroke(context, {
      tool: 'dark',
      points: [
        { x: x * FINE + 5, y: middle },
        { x: (x + width) * FINE - 5, y: middle },
      ],
    });
  }
  return copy;
}
