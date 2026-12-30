import { emptyPicture, type Picture, SHEET } from '@draw/reader';

/** Large enough for thin pens, small enough for old phones. */
const LONGEST = 1800;

export function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function brush(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot draw.');
  return context;
}

/** A photo from the phone, turned the right way up. */
export async function photoOf(file: Blob): Promise<Picture> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = canvasOf(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  const context = brush(canvas);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return pictureOf(canvas);
}

export function pictureOf(canvas: HTMLCanvasElement): Picture {
  const { width, height, data } = brush(canvas).getImageData(0, 0, canvas.width, canvas.height);
  return { width, height, data };
}

export function toCanvas({ width, height, data }: Picture): HTMLCanvasElement {
  const canvas = canvasOf(width, height);
  brush(canvas).putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  return canvas;
}

export const emptySheet = (): Picture => emptyPicture(SHEET, 848);

/** For the shelf. The paper is white, so this is small. */
export function blobOf(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((done) => canvas.toBlob(done, 'image/webp', 0.85));
}

export async function sheetOf(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob);
  const canvas = canvasOf(bitmap.width, bitmap.height);
  brush(canvas).drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}
