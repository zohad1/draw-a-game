/** How many marked points a rectangle has, without counting them each time. */
export class Sums {
  readonly #sums: Int32Array;
  readonly #width: number;
  readonly #height: number;

  constructor(marks: Uint8Array, width: number, height: number) {
    this.#width = width;
    this.#height = height;
    this.#sums = new Int32Array((width + 1) * (height + 1));
    for (let y = 0; y < height; y++) {
      let row = 0;
      for (let x = 0; x < width; x++) {
        row += marks[y * width + x] ? 1 : 0;
        this.#sums[(y + 1) * (width + 1) + x + 1] =
          (this.#sums[y * (width + 1) + x + 1] as number) + row;
      }
    }
  }

  /** From left and top up to, but without, right and bottom. */
  within(left: number, top: number, right: number, bottom: number): number {
    const x0 = Math.max(left, 0);
    const y0 = Math.max(top, 0);
    const x1 = Math.min(right, this.#width);
    const y1 = Math.min(bottom, this.#height);
    if (x1 <= x0 || y1 <= y0) return 0;
    const line = this.#width + 1;
    const sums = this.#sums;
    return (
      (sums[y1 * line + x1] as number) -
      (sums[y0 * line + x1] as number) -
      (sums[y1 * line + x0] as number) +
      (sums[y0 * line + x0] as number)
    );
  }
}
