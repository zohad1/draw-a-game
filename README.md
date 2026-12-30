# Draw a Game, Then Play It

[![CI](https://github.com/zohad1/draw-a-game/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/draw-a-game/actions/workflows/ci.yml)

**Try it: [draw-a-game.vercel.app](https://draw-a-game.vercel.app)**

**Four felt-tips, a sheet of paper and a photo.** Black is ground, red hurts, green is treasure, and blue is you. Take a photo, and the drawing is a game. A robot plays it first, and if it cannot be won, the robot shows where a line is missing.

![The start page: a robot plays a drawing](docs/images/home.webp)

- **Your own drawing moves.** The hero and the treasure are cut out of the photo, like with scissors.
- **A robot tries it first.** It finds a way to win, or it says which treasure it cannot reach and shows with dots where to draw a black line. Draw it on the paper, or let the robot draw it.
- **Works with photos as people take them.** Shadows, a table around the sheet, a slanted phone, lined and squared paper.
- **Tap a thing to change it.** A red blob can be a monster that walks, a green one a trampoline or a door.
- **No paper there?** Draw on the screen with the same four pens.
- **Send it to a friend.** The whole game is inside of the link. There is no server that keeps drawings of children.
- **Race the robot.** It runs along as a pale shape.

![A game from a photo, playing it, drawing on the screen, and the robot's help](docs/images/phone.webp)

## How good it is

Measured with **made-up drawings and made-up photos**, where the truth is known: 40 photos for each row, with 388 things in them.

| Photo | Things read right | Things that are not there | Sheet found |
| --- | --- | --- | --- |
| White paper | 99.5% | 0 | 40 of 40 |
| Lined paper | 99.5% | 0 | 40 of 40 |
| Squared paper | 99.2% | 2 | 40 of 40 |
| Dark shadow | 99.5% | 0 | 40 of 40 |
| Much grain | 99.5% | 0 | 40 of 40 |
| Held slanted | 99.5% | 0 | 40 of 40 |
| So near that no table is seen | 99.5% | 0 | takes the whole photo |

A photo takes about half a second on a laptop.

The robot got 100 drawings that were thrown together at random. Only 5 could be won as they were, and one with a hero that jumps higher. For 89 it found lines that help, 3.1 on average. 5 it could not save. Each time it promised that a drawing can be won, that was true. It needed 0.15 seconds on average and 0.5 at most.

**No child has tried it yet**, and no real photo is in these numbers. [How it works](docs/how-it-works.md) says what it cannot do.

## Run it

You need Node 24.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests of the reader, the game, the robot and the link |
| `npm run test:e2e` | The website in Chrome, on a computer and a phone. Build it first |
| `npm run measure` | The numbers above |
| `npm run lint` and `npm run typecheck` | Checks the code |

## Deploy

One project on Vercel in the free plan, with `vercel.json` as it is. It has only files: no server, no keys, no database.

## More

- [How it works, and what it cannot do](docs/how-it-works.md)
- [Architecture](docs/architecture.md)
- [Design](docs/design.md)
- [Decisions](docs/adr)

MIT licence.
