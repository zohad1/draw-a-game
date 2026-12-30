import type { Kind, Level, Piece, Trial, Tune } from '@draw/game';

/** What each kind of thing does, in the words of a child. */
export const DOES: Record<Kind, { name: string; does: string }> = {
  ground: { name: 'Ground', does: 'You can stand on it' },
  danger: { name: 'Danger', does: 'It hurts' },
  walker: { name: 'Monster', does: 'It walks up and down, and hurts' },
  coin: { name: 'Treasure', does: 'Collect it' },
  spring: { name: 'Trampoline', does: 'It throws you up' },
  door: { name: 'Door', does: 'Go there at the end' },
  hero: { name: 'Hero', does: 'This is you' },
  picture: { name: 'Only a picture', does: 'It does nothing' },
};
export const ORDER: readonly Kind[] = [
  'ground',
  'danger',
  'walker',
  'coin',
  'spring',
  'door',
  'hero',
  'picture',
];

const PEN = { dark: 'black', red: 'red', green: 'green', blue: 'blue' } as const;

export function placeOf({ box }: Piece, { width, height }: Level): string {
  const x = (box.x + box.width / 2) / width;
  const y = (box.y + box.height / 2) / height;
  const side = x < 0.33 ? 'left' : x > 0.67 ? 'right' : 'middle';
  const high = y < 0.33 ? 'top' : y > 0.67 ? 'bottom' : '';
  return `${high} ${side}`.trim();
}

export const nameOf = (piece: Piece, level: Level) =>
  `${DOES[piece.kind].name}, ${PEN[piece.pen]}, ${placeOf(piece, level)}`;

export function clock(seconds: number): string {
  return seconds < 60
    ? `${seconds.toFixed(1)} seconds`
    : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')} minutes`;
}

const count = (bits: number) => bits.toString(2).replaceAll('0', '').length;

/** One sentence that says how the robot did. */
export function robotSays(trial: Trial, tune: Tune, lines: number, level: Level): string {
  if (trial.can) {
    const better = [tune.jump > 1 && 'jump higher', tune.size < 1 && 'a bit smaller'].filter(
      Boolean,
    );
    const help = better.length
      ? ` I made your hero ${better.join(' and ')}, or it would not work.`
      : '';
    return `I won in ${clock(trial.run.seconds)}.${help}`;
  }
  const draw = lines
    ? ` Draw ${lines === 1 ? 'the dotted line' : `the ${lines} dotted lines`} with a black pen, and it works.`
    : '';
  switch (trial.why) {
    case 'nothing to do':
      return level.pieces.length
        ? 'There is nothing to collect. Draw something green, or tap a thing and make it a treasure.'
        : 'I see an empty sheet. Draw with thick pens, and take the photo from above.';
    case 'fall':
      return `There is no ground under your hero.${draw}`;
    case 'far': {
      const many = count(trial.far);
      return `I cannot reach ${many === 1 ? 'one thing' : `${many} things`}.${draw || ' Draw black lines to get there.'}`;
    }
    case 'trap':
      return `I can reach everything, but not in one go: somewhere there is no way back.${draw}`;
    case 'walker':
      return 'I cannot get past the monster. Perhaps you can!';
  }
}
