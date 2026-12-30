import { emptyPicture, type Picture, shrink } from './picture.ts';

export interface Point {
  x: number;
  y: number;
}
/** The sheet in the photo: top left, top right, bottom right, bottom left. */
export type Corners = readonly [Point, Point, Point, Point];

export const wholePicture = ({ width, height }: { width: number; height: number }): Corners => [
  { x: 0, y: 0 },
  { x: width, y: 0 },
  { x: width, y: height },
  { x: 0, y: height },
];

/** Eight numbers that say where a point of the flat sheet is in the photo. */
export function viewOf(corners: Corners, width: number, height: number): number[] {
  const flat = wholePicture({ width, height });
  const rows = corners.flatMap(({ x: u, y: v }, i) => {
    const { x, y } = flat[i] as Point;
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ];
  });
  for (let i = 0; i < 8; i++) {
    let best = i;
    for (let j = i + 1; j < 8; j++) {
      if (Math.abs(rows[j]?.[i] as number) > Math.abs(rows[best]?.[i] as number)) best = j;
    }
    const row = rows[best] as number[];
    rows[best] = rows[i] as number[];
    rows[i] = row;
    const lead = row[i] as number;
    if (Math.abs(lead) < 1e-12) throw new Error('These corners do not make a sheet.');
    for (let k = i; k < 9; k++) row[k] = (row[k] as number) / lead;
    for (let j = 0; j < 8; j++) {
      const other = rows[j] as number[];
      const part = other[i] as number;
      if (j === i || part === 0) continue;
      for (let k = i; k < 9; k++) other[k] = (other[k] as number) - part * (row[k] as number);
    }
  }
  return rows.map((row) => row[8] as number);
}

const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/** The sheet as if the camera was right above it, `width` points wide. */
export function straighten(photo: Picture, corners: Corners, width: number): Picture {
  const [a, b, c, d] = corners;
  const shape = (far(a, d) + far(b, c)) / Math.max(1, far(a, b) + far(d, c));
  const height = Math.round(width * Math.min(2, Math.max(0.4, shape)));
  const out = emptyPicture(width, height);
  const v = viewOf(corners, width, height) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const { data, width: w, height: h } = photo;
  for (let y = 0, k = 0; y < height; y++) {
    for (let x = 0; x < width; x++, k += 4) {
      const z = v[6] * (x + 0.5) + v[7] * (y + 0.5) + 1;
      const px = (v[0] * (x + 0.5) + v[1] * (y + 0.5) + v[2]) / z - 0.5;
      const py = (v[3] * (x + 0.5) + v[4] * (y + 0.5) + v[5]) / z - 0.5;
      const qx = Math.min(w - 1.001, Math.max(0, px));
      const qy = Math.min(h - 1.001, Math.max(0, py));
      const [left, top] = [qx | 0, qy | 0];
      const [s, t] = [qx - left, qy - top];
      const at = (top * w + left) * 4;
      const below = at + w * 4;
      for (let i = 0; i < 3; i++) {
        out.data[k + i] =
          ((data[at + i] as number) * (1 - s) + (data[at + 4 + i] as number) * s) * (1 - t) +
          ((data[below + i] as number) * (1 - s) + (data[below + 4 + i] as number) * s) * t;
      }
    }
  }
  return out;
}

/**
 * Looks for a sheet with four straight edges. Gives nothing if there is none, for example because
 * the photo was taken so near that only paper can be seen.
 */
export function findPaper(photo: Picture): Corners | undefined {
  const step = Math.max(1, Math.round(photo.width / 240));
  const { width, height, data } = shrink(photo, step);
  const size = width * height;
  // Paper is brighter than most tables, and has less colour than wood. In a shadow only the second
  // helps, and on a grey table only the first.
  const looks = [0, 1, 2].map(() => new Float32Array(size));
  for (let i = 0; i < size; i++) {
    const [r, g, b] = [data[i * 4] as number, data[i * 4 + 1] as number, data[i * 4 + 2] as number];
    const [low, high] = [Math.min(r, g, b), Math.max(r, g, b)];
    (looks[0] as Float32Array)[i] = low;
    (looks[1] as Float32Array)[i] = high;
    (looks[2] as Float32Array)[i] = (low / Math.max(24, high)) * 255;
  }
  let best: { corners: Corners; fit: number } | undefined;
  for (const look of looks) {
    const order = look.slice().sort();
    let last = -1;
    for (let part = 0.05; part < 0.8; part += 0.05) {
      const border = order[Math.floor(size * part)] as number;
      if (border - last < 3) continue;
      last = border;
      const found = sheetIn(look, border, width, height);
      if (found && found.fit > (best?.fit ?? 0.93)) best = found;
    }
  }
  if (!best) return undefined;
  const corners = best.corners.map(({ x, y }) => ({
    x: (x + 0.5) * step,
    y: (y + 0.5) * step,
  })) as unknown as Corners;
  return inwards(corners, step * 0.8);
}

/** The largest bright area, if it fills four straight edges. */
function sheetIn(look: Float32Array, border: number, width: number, height: number) {
  const size = width * height;
  const seen = new Uint8Array(size);
  let best: number[] = [];
  for (let start = 0; start < size; start++) {
    if (seen[start] || (look[start] as number) < border) continue;
    const found = spread(
      start,
      width,
      height,
      (j) => !seen[j] && (look[j] as number) >= border,
      seen,
    );
    if (found.length > best.length) best = found;
  }
  if (best.length < size * 0.12) return undefined;
  // What cannot be reached from outside is a drawing on the sheet, and belongs to it.
  const sheet = new Uint8Array(size);
  for (const i of best) sheet[i] = 1;
  const outside = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (x && y && x < width - 1 && y < height - 1) continue;
    if (!sheet[i] && !outside[i])
      spread(i, width, height, (j) => !outside[j] && !sheet[j], outside);
  }
  // Paper along two edges of the photo: the sheet goes on where the photo ends. What was found is
  // then only the part that is not in a shadow.
  const inset = Math.round(width * 0.02);
  const along = (length: number, at: (k: number) => number) => {
    let n = 0;
    for (let k = 0; k < length; k++) n += sheet[at(k)] as number;
    return n > length * 0.4 ? 1 : 0;
  };
  const cut =
    along(width, (k) => inset * width + k) +
    along(width, (k) => (height - 1 - inset) * width + k) +
    along(height, (k) => k * width + inset) +
    along(height, (k) => k * width + width - 1 - inset);
  if (cut > 1) return undefined;
  const points: number[] = [];
  for (let i = 0; i < size; i++) if (!outside[i]) points.push(i);
  const pick = (score: (x: number, y: number) => number): Point => {
    let [top, at] = [Number.NEGATIVE_INFINITY, 0];
    for (const i of points) {
      const value = score(i % width, Math.floor(i / width));
      if (value > top) [top, at] = [value, i];
    }
    return { x: at % width, y: Math.floor(at / width) };
  };
  const rough: Corners = [
    pick((x, y) => -x - y),
    pick((x, y) => x - y),
    pick((x, y) => x + y),
    pick((x, y) => y - x),
  ];
  const corners = alongEdges(rough, outside, width, height) ?? rough;
  const sidesLong = corners.map((p, i) => far(p, corners[(i + 1) % 4] as Point));
  if (Math.min(...sidesLong) < width * 0.2 || !isSheet(corners)) return undefined;
  let [both, only] = [0, 0];
  for (let i = 0; i < size; i++) {
    const inside = within(corners, i % width, Math.floor(i / width));
    if (inside && !outside[i]) both++;
    else if (inside || !outside[i]) only++;
  }
  if (!isSharp(corners, look, width, height)) return undefined;
  return { corners, fit: both / (both + only) };
}

/** Seen from a hand above the table, the corners of a sheet stay nearly square. */
function isSheet(corners: Corners): boolean {
  return corners.every((p, i) => {
    const [q, r] = [corners[(i + 1) % 4] as Point, corners[(i + 3) % 4] as Point];
    const cos = ((q.x - p.x) * (r.x - p.x) + (q.y - p.y) * (r.y - p.y)) / (far(p, q) * far(p, r));
    return Math.abs(cos) < 0.5;
  });
}

/** A sheet ends at once. A shadow ends slowly, so the edge of the light on a sheet is no edge. */
function isSharp(corners: Corners, look: Float32Array, width: number, height: number): boolean {
  return corners.every((p, i) => {
    const q = corners[(i + 1) % 4] as Point;
    const length = far(p, q);
    const [nx, ny] = [-(q.y - p.y) / length, (q.x - p.x) / length];
    const at = (t: number, d: number) => {
      const x = Math.round(p.x + (q.x - p.x) * t + nx * d);
      const y = Math.round(p.y + (q.y - p.y) * t + ny * d);
      return x < 0 || y < 0 || x >= width || y >= height ? undefined : look[y * width + x];
    };
    const shares: number[] = [];
    for (let t = 0.1; t < 0.9; t += 0.02) {
      const [a, b, c, d] = [at(t, -6), at(t, -2), at(t, 2), at(t, 6)];
      if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
      shares.push((c - b) / Math.max(8, Math.abs(d - a)));
    }
    if (shares.length < 8) return true;
    return (shares.sort((a, b) => a - b)[Math.floor(shares.length / 2)] as number) > 0.6;
  });
}

function spread(
  start: number,
  width: number,
  height: number,
  may: (j: number) => boolean,
  seen: Uint8Array,
): number[] {
  const found = [start];
  seen[start] = 1;
  for (let k = 0; k < found.length; k++) {
    const i = found[k] as number;
    const x = i % width;
    for (const j of [
      x > 0 ? i - 1 : -1,
      x < width - 1 ? i + 1 : -1,
      i - width,
      i + width < width * height ? i + width : -1,
    ]) {
      if (j < 0 || !may(j)) continue;
      seen[j] = 1;
      found.push(j);
    }
  }
  return found;
}

function within(corners: Corners, x: number, y: number): boolean {
  return corners.every((p, i) => {
    const q = corners[(i + 1) % 4] as Point;
    return (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x) >= 0;
  });
}

/** Lays a straight line along each edge. Where two of them meet is a corner, even a bent one. */
function alongEdges(rough: Corners, outside: Uint8Array, width: number, height: number) {
  const lines = rough.map((p, i) => {
    const q = rough[(i + 1) % 4] as Point;
    const length = far(p, q);
    const [ux, uy] = [(q.x - p.x) / Math.max(1, length), (q.y - p.y) / Math.max(1, length)];
    const [nx, ny] = [-uy, ux];
    let [n, a, b, aa, ab] = [0, 0, 0, 0, 0];
    for (let t = length * 0.12; t < length * 0.88; t++) {
      // From outside to inside, where does the sheet begin?
      for (let d = -6; d <= 6; d++) {
        const x = Math.round(p.x + ux * t + nx * d);
        const y = Math.round(p.y + uy * t + ny * d);
        if (x < 0 || y < 0 || x >= width || y >= height || outside[y * width + x]) continue;
        n++;
        a += t;
        b += d;
        aa += t * t;
        ab += t * d;
        break;
      }
    }
    if (n < length * 0.4) return undefined;
    const slope = (n * ab - a * b) / Math.max(1e-9, n * aa - a * a);
    const start = (b - slope * a) / n;
    return { x: p.x + nx * start, y: p.y + ny * start, ux: ux + nx * slope, uy: uy + ny * slope };
  });
  const corners: Point[] = [];
  for (let i = 0; i < 4; i++) {
    const [one, two] = [lines[(i + 3) % 4], lines[i]];
    if (!one || !two) return undefined;
    const cross = one.ux * two.uy - one.uy * two.ux;
    if (Math.abs(cross) < 0.2) return undefined;
    const t = ((two.x - one.x) * two.uy - (two.y - one.y) * two.ux) / cross;
    corners.push({ x: one.x + one.ux * t, y: one.y + one.uy * t });
  }
  return corners as unknown as Corners;
}

export function areaOf(corners: Corners): number {
  let sum = 0;
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4] as Point;
    sum += p.x * q.y - q.x * p.y;
  });
  return Math.abs(sum) / 2;
}

/** A little inside the edge, so that the table does not become a line in the game. */
function inwards(corners: Corners, by: number): Corners {
  const x = corners.reduce((sum, p) => sum + p.x, 0) / 4;
  const y = corners.reduce((sum, p) => sum + p.y, 0) / 4;
  return corners.map((p) => ({
    x: p.x + Math.sign(x - p.x) * by,
    y: p.y + Math.sign(y - p.y) * by,
  })) as unknown as Corners;
}
