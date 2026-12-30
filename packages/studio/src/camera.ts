import { type Corners, emptyPicture, type Picture, viewOf } from '@draw/reader';
import type { Dice } from './dice.ts';

export interface Photo {
  photo: Picture;
  /** Where the sheet really is. */
  corners: Corners;
}
export interface Room {
  /** How dark the darkest shadow is, 0 to 1. */
  shadow?: number;
  /** Takes the photo so near that no table can be seen. */
  near?: boolean;
  tilt?: number;
  grain?: number;
}

/** A photo of the sheet on a table, by hand and in the light of a room. */
export function photograph(sheet: Picture, dice: Dice, room: Room = {}): Photo {
  const [width, height] = [1440, 1080];
  const tilt = room.tilt ?? 60;
  const fit = room.near ? 1.04 : dice.between(0.8, 0.92);
  const w = width * fit;
  const h = Math.min(height * (room.near ? 1.04 : 0.93), (w * sheet.height) / sheet.width);
  const [x, y] = [(width - w) / 2, (height - h) / 2];
  const by = () => (room.near ? 0 : dice.between(-tilt, tilt) / 2);
  const corners: Corners = [
    { x: x + by(), y: y + by() },
    { x: x + w + by(), y: y + by() },
    { x: x + w + by(), y: y + h + by() },
    { x: x + by(), y: y + h + by() },
  ];
  // From the photo to the sheet: the same eight numbers, the other way round.
  const back = invert(viewOf(corners, sheet.width, sheet.height));
  const wood = [dice.between(90, 170), dice.between(60, 120), dice.between(35, 90)] as const;
  const lamp = [dice.between(0.88, 1), dice.between(0.84, 0.94), dice.between(0.64, 0.95)] as const;
  const paper = [250, 249, 244] as const;
  const way = dice.between(0, 6.28);
  const [fallX, fallY] = [Math.cos(way) / width, Math.sin(way) / height];
  const fall = dice.between(0.05, 0.4);
  const dark = room.shadow ?? (dice() < 0.6 ? dice.between(0.2, 0.45) : 0);
  const [edgeX, edgeY, edgeWay, soft] = [
    dice.between(0.2, 0.8) * width,
    dice.between(0.2, 0.8) * height,
    dice.between(0, 6.28),
    dice.between(8, 60),
  ];
  const grain = room.grain ?? dice.between(2, 6);
  const exposure = dice.between(0.8, 1.02);
  const photo = emptyPicture(width, height);
  const plain = new Float32Array(width * height * 3);
  for (let v = 0, k = 0; v < height; v++) {
    for (let u = 0; u < width; u++, k += 3) {
      const z = back[6] * u + back[7] * v + back[8];
      const sx = (back[0] * u + back[1] * v + back[2]) / z - 0.5;
      const sy = (back[3] * u + back[4] * v + back[5]) / z - 0.5;
      const on = sx > 0 && sy > 0 && sx < sheet.width - 1 && sy < sheet.height - 1;
      const line =
        1 + 0.12 * Math.sin(v * 0.09 + Math.sin(u * 0.013) * 2) * Math.sin(v * 0.023 + u * 0.004);
      const light =
        exposure *
        (1 - fall * ((u - width / 2) * fallX + (v - height / 2) * fallY + 0.5)) *
        (1 -
          dark /
            (1 +
              Math.exp(
                ((u - edgeX) * Math.cos(edgeWay) + (v - edgeY) * Math.sin(edgeWay)) / soft,
              )));
      for (let c = 0; c < 3; c++) {
        let value = (wood[c] as number) * line;
        if (on) {
          const [left, top] = [sx | 0, sy | 0];
          const [s, t] = [sx - left, sy - top];
          const i = (top * sheet.width + left) * 4 + c;
          const j = i + sheet.width * 4;
          const d = sheet.data;
          const ink =
            ((d[i] as number) * (1 - s) + (d[i + 4] as number) * s) * (1 - t) +
            ((d[j] as number) * (1 - s) + (d[j + 4] as number) * s) * t;
          value = (ink * (paper[c] as number)) / 255;
        }
        plain[k + c] = value * light * (lamp[c] as number);
      }
    }
  }
  // The lens is not perfectly sharp, and small sensors have grain.
  const blur = dice.between(0.15, 0.3);
  for (let v = 0, i = 0; v < height; v++) {
    for (let u = 0; u < width; u++, i++) {
      for (let c = 0; c < 3; c++) {
        const at = (x: number, y: number) =>
          plain[
            (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) *
              3 +
              c
          ] as number;
        const value =
          at(u, v) * (1 - blur * 2) +
          ((at(u - 1, v) + at(u + 1, v) + at(u, v - 1) + at(u, v + 1)) * blur) / 2;
        photo.data[i * 4 + c] = value + dice.around(grain);
      }
    }
  }
  return { photo, corners };
}

type Nine = [number, number, number, number, number, number, number, number, number];
function invert(v: readonly number[]): Nine {
  const [a, b, c, d, e, f, g, h, i] = [...v, 1] as Nine;
  return [
    e * i - f * h,
    c * h - b * i,
    b * f - c * e,
    f * g - d * i,
    a * i - c * g,
    c * d - a * f,
    d * h - e * g,
    b * g - a * h,
    a * e - b * d,
  ];
}
