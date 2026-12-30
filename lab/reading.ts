// How well are photos of made-up drawings read? node lab/reading.ts [photos] [folder for bad ones]
import { writeFileSync } from 'node:fs';
import { findPaper, type Picture, readDrawing, wholePicture } from '@draw/reader';
import { diceOf, drawPage, type Paper, photograph, type Room } from '@draw/studio';
import { compare, moveTo } from './score.ts';

const times = Number(process.argv[2] ?? 40);
const folder = process.argv[3];
const save = (name: string, { width, height, data }: Picture) => {
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++)
    data.subarray(i * 4, i * 4 + 3).forEach((v, c) => {
      rgb[i * 3 + c] = v;
    });
  writeFileSync(
    `${folder}/${name}.ppm`,
    Buffer.concat([Buffer.from(`P6 ${width} ${height} 255\n`), rgb]),
  );
};
const conditions: [string, Paper, Room][] = [
  ['White paper', 'plain', {}],
  ['Lined paper', 'ruled', {}],
  ['Squared paper', 'squared', {}],
  ['Dark shadow', 'plain', { shadow: 0.5 }],
  ['Much grain', 'plain', { grain: 12 }],
  ['Held slanted', 'plain', { tilt: 160 }],
  ['So near that no table is seen', 'plain', { near: true }],
];
for (const [name, paper, room] of conditions) {
  let [drawn, right, extra, perfect, found, off, ms] = [0, 0, 0, 0, 0, 0, 0];
  const wrong: string[] = [];
  for (let seed = 1; seed <= times; seed++) {
    const dice = diceOf(seed * 31);
    const page = drawPage(dice, paper);
    const { photo, corners } = photograph(page.sheet, dice, room);
    const guess = findPaper(photo);
    if (guess) {
      found++;
      off +=
        corners.reduce(
          (sum, p, i) => sum + Math.hypot(p.x - (guess[i]?.x ?? 0), p.y - (guess[i]?.y ?? 0)),
          0,
        ) / 4;
    }
    const start = performance.now();
    const { things, sheet } = readDrawing(photo);
    ms += performance.now() - start;
    const score = compare(
      page.drawn,
      moveTo(things, guess ?? wholePicture(photo), corners, sheet, page.sheet),
    );
    drawn += score.drawn;
    right += score.right;
    extra += score.extra;
    const bad = [...score.wrongPen, ...score.missed.map((pen) => `no ${pen}`)];
    if (!bad.length && !score.extra) perfect++;
    else {
      wrong.push(`${seed}: ${bad.join(', ')} +${score.extra}`);
      if (folder && wrong.length <= 3) {
        const tag = `${name.replaceAll(' ', '-')}-${seed}`;
        save(tag, sheet);
        console.log(
          tag,
          things
            .map((t) => `${t.pen} ${t.box.x},${t.box.y} ${t.box.width}x${t.box.height}`)
            .join(' | '),
        );
      }
    }
  }
  console.log(
    `${name}: ${((right / drawn) * 100).toFixed(1)}% of ${drawn} things, ${extra} invented, ${perfect}/${times} sheets perfect, paper found ${found} (${(off / Math.max(1, found)).toFixed(0)} points off), ${(ms / times).toFixed(0)} ms`,
  );
  if (wrong.length) console.log(`   ${wrong.slice(0, 8).join(' ; ')}`);
}
