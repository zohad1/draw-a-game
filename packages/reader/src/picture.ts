/** Four bytes for each point: red, green, blue, and one that is not used. */
export interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export const emptyPicture = (width: number, height: number): Picture => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4).fill(255),
});

/** The middle of `step` by `step` points, for looking at the whole picture quickly. */
export function shrink({ width, height, data }: Picture, step: number): Picture {
  const small = emptyPicture(Math.floor(width / step), Math.floor(height / step));
  const all = step * step;
  for (let y = 0, o = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++, o += 4) {
      let [r, g, b] = [0, 0, 0];
      for (let v = 0; v < step; v++) {
        let i = ((y * step + v) * width + x * step) * 4;
        for (let u = 0; u < step; u++, i += 4) {
          r += data[i] as number;
          g += data[i + 1] as number;
          b += data[i + 2] as number;
        }
      }
      small.data[o] = r / all;
      small.data[o + 1] = g / all;
      small.data[o + 2] = b / all;
    }
  }
  return small;
}
