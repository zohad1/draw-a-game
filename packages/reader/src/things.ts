import { PENS, type Pen } from './ink.ts';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One thing that somebody drew. */
export interface Thing {
  /** The pen that most of it was drawn with. */
  pen: Exclude<Pen, 'none'>;
  box: Box;
  /** One byte for each point of the box: 1 where there is ink. */
  mask: Uint8Array;
  /** How many points have ink. */
  ink: number;
}

/** Parts of the same colour that are nearer than this are one thing, on a sheet 1200 points wide. */
const NEAR = 13;
/** Less ink than this is a speck of dust. */
const DUST = 170;

interface Part {
  pen: number;
  points: number[];
  box: Box;
}

export function findThings(pens: Uint8Array, width: number, height: number): Thing[] {
  let parts = join(partsOf(pens, width, height), width, height);
  parts = takeIn(parts, width);
  parts = together(parts, width, height);
  parts = takeIn(parts, width);
  return parts
    .filter((part) => part.points.length >= DUST && !isEdge(part, width, height))
    .map(({ pen, points, box }) => {
      const mask = new Uint8Array(box.width * box.height);
      for (const i of points) {
        mask[(Math.floor(i / width) - box.y) * box.width + (i % width) - box.x] = 1;
      }
      return { pen: PENS[pen] as Thing['pen'], box, mask, ink: points.length };
    })
    .sort((a, b) => b.ink - a.ink);
}

function boxOf(points: readonly number[], width: number): Box {
  let [left, right, top, bottom] = [width, 0, Number.POSITIVE_INFINITY, 0];
  for (const i of points) {
    const [x, y] = [i % width, Math.floor(i / width)];
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** Points of one colour that touch each other. */
function partsOf(pens: Uint8Array, width: number, height: number): Part[] {
  const seen = new Uint8Array(pens.length);
  const parts: Part[] = [];
  for (let start = 0; start < pens.length; start++) {
    const pen = pens[start] as number;
    if (!pen || seen[start]) continue;
    const points = [start];
    seen[start] = 1;
    for (let k = 0; k < points.length; k++) {
      const i = points[k] as number;
      const [x, y] = [i % width, Math.floor(i / width)];
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
          const j = v * width + u;
          if (seen[j] || pens[j] !== pen) continue;
          seen[j] = 1;
          points.push(j);
        }
      }
    }
    parts.push({ pen, points, box: boxOf(points, width) });
  }
  return parts;
}

/** Slivers of a wrong colour along the edge of a line go back to the line they touch. */
function join(parts: Part[], width: number, height: number): Part[] {
  const owner = new Int32Array(width * height).fill(-1);
  parts.forEach((part, k) => {
    for (const i of part.points) owner[i] = k;
  });
  const order = parts.map((_, k) => k).sort((a, b) => sizeOf(parts, a) - sizeOf(parts, b));
  const gone = new Set<number>();
  for (const k of order) {
    const part = parts[k] as Part;
    const touching = new Map<number, number>();
    let edge = 0;
    for (const i of part.points) {
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        const other = j < 0 || j >= owner.length ? -1 : (owner[j] as number);
        if (other === k) continue;
        edge++;
        if (other >= 0) touching.set(other, (touching.get(other) ?? 0) + 1);
      }
    }
    const [best, shared] = [...touching].sort((a, b) => b[1] - a[1])[0] ?? [-1, 0];
    if (best < 0) continue;
    const thin = part.points.length < edge * 1.3;
    if (part.points.length > DUST * 1.5 && !(thin && shared > edge * 0.3)) continue;
    const into = parts[best] as Part;
    if (into.points.length < part.points.length) continue;
    for (const i of part.points) owner[i] = best;
    into.points = into.points.concat(part.points);
    into.box = boxOf(into.points, width);
    gone.add(k);
  }
  return parts.filter((_, k) => !gone.has(k));
}

const sizeOf = (parts: Part[], k: number) => (parts[k] as Part).points.length;

/** Everything inside the outer line of a part, as a filled shape in its box. */
function filled({ points, box }: Part, width: number): Uint8Array {
  const [w, h] = [box.width + 2, box.height + 2];
  const shape = new Uint8Array(w * h);
  for (const i of points) {
    shape[(Math.floor(i / width) - box.y + 1) * w + (i % width) - box.x + 1] = 1;
  }
  const open = [0];
  shape[0] = 2;
  for (let k = 0; k < open.length; k++) {
    const i = open[k] as number;
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= shape.length || shape[j]) continue;
      shape[j] = 2;
      open.push(j);
    }
  }
  const inside = new Uint8Array(box.width * box.height);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      inside[y * box.width + x] = shape[(y + 1) * w + x + 1] === 2 ? 0 : 1;
    }
  }
  return inside;
}

/**
 * Eyes belong to the face around them. And if somebody drew an outline in black and coloured it
 * in, the colour says what the thing is.
 */
function takeIn(parts: Part[], width: number): Part[] {
  const order = [...parts].sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
  const gone = new Set<Part>();
  for (const outer of order) {
    if (gone.has(outer)) continue;
    const { box } = outer;
    const within = order.filter(
      (part) =>
        part !== outer &&
        !gone.has(part) &&
        part.box.x >= box.x - 3 &&
        part.box.y >= box.y - 3 &&
        part.box.x + part.box.width <= box.x + box.width + 3 &&
        part.box.y + part.box.height <= box.y + box.height + 3,
    );
    if (!within.length) continue;
    const inside = filled(outer, width);
    const room = inside.reduce((sum, v) => sum + v, 0) - outer.points.length;
    const held = within.filter((part) => {
      const n = part.points.filter((i) => {
        const [x, y] = [(i % width) - box.x, Math.floor(i / width) - box.y];
        return x >= 0 && y >= 0 && x < box.width && y < box.height && inside[y * box.width + x];
      }).length;
      return n > part.points.length * 0.8;
    });
    if (!held.length) continue;
    const amount = new Map<number, number>();
    for (const { pen, points } of held) amount.set(pen, (amount.get(pen) ?? 0) + points.length);
    const [pen, most] = [...amount].sort((a, b) => b[1] - a[1])[0] as [number, number];
    if (outer.pen === 1) {
      // A black line around a whole room is a wall. Around something coloured in, it is an outline.
      if (pen === 1 || most < room * 0.4) continue;
      outer.pen = pen;
    } else if (
      !held.every(
        (part) =>
          part.pen === 1 ||
          part.pen === outer.pen ||
          part.points.length < outer.points.length * 0.5,
      )
    ) {
      continue;
    }
    for (const part of held) {
      gone.add(part);
      outer.points = outer.points.concat(part.points);
    }
    outer.box = boxOf(outer.points, width);
  }
  return parts.filter((part) => !gone.has(part));
}

/** A head, a body and two feet that do not quite touch are one figure. */
function together(parts: Part[], width: number, height: number): Part[] {
  const owner = new Int32Array(width * height).fill(-1);
  parts.forEach((part, k) => {
    for (const i of part.points) owner[i] = k;
  });
  const parent = parts.map((_, k) => k);
  const root = (k: number): number => (parent[k] === k ? k : root(parent[k] as number));
  parts.forEach((part, k) => {
    if (part.pen === 1) return;
    const inPart = (j: number) => owner[j] === k;
    for (const i of part.points) {
      const [x, y] = [i % width, Math.floor(i / width)];
      const edge =
        x === 0 ||
        y === 0 ||
        x === width - 1 ||
        y === height - 1 ||
        !inPart(i - 1) ||
        !inPart(i + 1) ||
        !inPart(i - width) ||
        !inPart(i + width);
      if (!edge) continue;
      for (let v = Math.max(0, y - NEAR); v <= Math.min(height - 1, y + NEAR); v += 2) {
        for (let u = Math.max(0, x - NEAR); u <= Math.min(width - 1, x + NEAR); u += 2) {
          const other = owner[v * width + u] as number;
          if (other < 0 || other === k || (parts[other] as Part).pen !== part.pen) continue;
          if ((u - x) ** 2 + (v - y) ** 2 > NEAR * NEAR) continue;
          parent[root(other)] = root(k);
        }
      }
    }
  });
  const groups = new Map<number, Part>();
  parts.forEach((part, k) => {
    const group = groups.get(root(k));
    if (!group) groups.set(root(k), { ...part });
    else group.points = group.points.concat(part.points);
  });
  return [...groups.values()].map((part) => ({ ...part, box: boxOf(part.points, width) }));
}

/** The shadow or the table along the edge of the sheet is not a drawing. */
function isEdge({ box, points }: Part, width: number, height: number): boolean {
  const thin = Math.min(box.width, box.height) < width * 0.02;
  const outside =
    box.x < 4 || box.y < 4 || box.x + box.width > width - 4 || box.y + box.height > height - 4;
  const atEdge =
    box.x + box.width < width * 0.03 ||
    box.y + box.height < height * 0.03 ||
    box.x > width * 0.97 ||
    box.y > height * 0.97;
  return outside && atEdge && thin && points.length > 0;
}
