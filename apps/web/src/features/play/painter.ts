import { FINE, type Piece, type State, type World, walkerAt } from '@draw/game';
import { INK } from '../../lib/game.ts';
import { type Art, PAD } from './art.ts';

interface Scrap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  colour: string;
  left: number;
}

const COLOURS = Object.values(INK);

/** Shows the game on a canvas that is as large as the sheet. */
export class Painter {
  readonly #context: CanvasRenderingContext2D;
  readonly #world: World;
  readonly #art: Art;
  readonly #calm: boolean;
  readonly #hero: Piece | undefined;
  readonly #coins: Piece[];
  #scraps: Scrap[] = [];
  #facing = 1;
  #squash = 0;

  constructor(canvas: HTMLCanvasElement, world: World, art: Art, calm: boolean) {
    this.#context = canvas.getContext('2d') as CanvasRenderingContext2D;
    this.#world = world;
    this.#art = art;
    this.#calm = calm;
    this.#hero = world.level.pieces.find((piece) => piece.kind === 'hero');
    this.#coins = world.level.pieces.filter((piece) => piece.kind === 'coin').slice(0, 30);
  }

  /** Paper scraps fly, for example where a treasure was. */
  burst(x: number, y: number, many: number, colour?: string) {
    if (this.#calm) return;
    for (let k = 0; k < many; k++) {
      const [a, v] = [Math.random() * Math.PI * 2, 2 + Math.random() * 5];
      this.#scraps.push({
        x: x * FINE,
        y: y * FINE,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 3,
        turn: Math.random() * 6,
        colour: colour ?? (COLOURS[k % COLOURS.length] as string),
        left: 45 + Math.random() * 30,
      });
    }
  }

  /** The hero gets flat for a moment. */
  land() {
    if (!this.#calm) this.#squash = 1;
  }

  paint(state: State, ghost?: State) {
    const context = this.#context;
    context.drawImage(this.#art.base, 0, 0);
    const beat = this.#calm ? 0 : state.tick / 60;
    this.#coins.forEach((coin, i) => {
      if (state.coins & (1 << i)) return;
      this.#thing(coin, 0, Math.sin(beat * 3 + i) * 3, 1);
    });
    for (const walker of this.#world.walkers) {
      const at = walkerAt(walker, state.tick);
      const { box } = walker.piece;
      const hop = this.#calm ? 0 : -Math.abs(Math.sin(beat * 7)) * 4;
      this.#thing(walker.piece, (at.x - box.x) * FINE, at.y * FINE + hop, at.back ? -1 : 1);
    }
    if (ghost && !ghost.dead) this.#figure(ghost, 0.32, ghost.vx < 0 ? -1 : 1, 0);
    if (Math.abs(state.vx) > 5) this.#facing = state.vx < 0 ? -1 : 1;
    this.#squash *= 0.86;
    if (!state.dead) this.#figure(state, 1, this.#facing, this.#squash);
    this.#fly();
  }

  /** True while something still moves after the end. */
  get busy() {
    return this.#scraps.length > 0;
  }

  #thing(piece: Piece, dx: number, dy: number, side: number) {
    const cut = this.#art.cuts.get(piece);
    if (!cut) return;
    const { x, y, width } = piece.box;
    const context = this.#context;
    context.save();
    context.translate((x + width / 2) * FINE + dx, y * FINE + dy);
    context.scale(side, 1);
    context.drawImage(cut, (-width / 2) * FINE - PAD, -PAD);
    context.restore();
  }

  #figure(
    { x, feet, vx, vy, onGround, tick }: State,
    strength: number,
    side: number,
    flat: number,
  ) {
    const context = this.#context;
    const { hero, leap } = this.#world;
    context.save();
    context.globalAlpha = strength;
    context.translate((x + hero.width / 2) * FINE, feet * FINE + 2);
    const walks = onGround && Math.abs(vx) > 10 && !this.#calm;
    if (walks) {
      context.rotate(Math.sin(tick * 0.35) * 0.09);
      context.translate(0, -Math.abs(Math.sin(tick * 0.35)) * 5);
    }
    const long = this.#calm || onGround ? 0 : Math.min(0.14, (Math.abs(vy) / leap) * 0.14);
    const scale = hero.scale;
    context.scale(side * scale * (1 + flat * 0.18 - long), scale * (1 - flat * 0.2 + long));
    const cut = this.#hero && this.#art.cuts.get(this.#hero);
    if (cut && this.#hero) {
      const { width, height } = this.#hero.box;
      context.drawImage(cut, (-width / 2) * FINE - PAD, -height * FINE - PAD);
    } else {
      this.#lent();
    }
    context.restore();
  }

  /** A hero for drawings without one. */
  #lent() {
    const context = this.#context;
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.strokeStyle = INK.blue;
    context.fillStyle = '#fff';
    context.beginPath();
    context.ellipse(0, -38, 20, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.beginPath();
    for (const x of [-9, 9]) {
      context.moveTo(x, -12);
      context.lineTo(x, -3);
    }
    context.stroke();
    context.fillStyle = INK.dark;
    for (const x of [1, 11]) context.fillRect(x, -44, 4, 7);
  }

  #fly() {
    const context = this.#context;
    for (const scrap of this.#scraps) {
      scrap.x += scrap.vx;
      scrap.y += scrap.vy;
      scrap.vy += 0.22;
      scrap.turn += 0.2;
      scrap.left--;
      context.save();
      context.translate(scrap.x, scrap.y);
      context.rotate(scrap.turn);
      context.globalAlpha = Math.min(1, scrap.left / 15);
      context.fillStyle = scrap.colour;
      context.fillRect(-7, -4, 14, 8);
      context.restore();
    }
    this.#scraps = this.#scraps.filter((scrap) => scrap.left > 0);
  }
}
