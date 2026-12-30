# Architecture

Everything runs in the browser. The host only gives out files.

```mermaid
flowchart LR
  photo[Photo] --> reader
  screen[Drawing on the screen] --> reader
  subgraph worker [In a worker]
    reader["@draw/reader<br/>sheet, light, pens, things"] --> level["@draw/game<br/>level"]
    level --> robot["robot and help"]
  end
  level --> play["play, 60 steps a second"]
  robot --> play
  level --> link["link"]
  link --> level
  level --> shelf[("shelf in the browser")]
```

| Part | What it does | Needs |
| --- | --- | --- |
| `packages/reader` | A photo becomes a clean sheet and a list of things, each with a colour and a shape | nothing |
| `packages/game` | Rules, steps, the robot, its help, and the link | the types of the reader |
| `packages/studio` | A made-up child and a made-up camera, for tests, measurements and the example | the reader |
| `apps/web` | The website | all three |
| `lab` | Measures how good the reader and the robot are | reader, game, studio |

The packages do not know that there is a browser. So their tests run in Node in a few seconds, and the measurements use the same code as the website.

## Rules that hold everywhere

- **The same keys always give the same game.** There is no chance and no clock in `play.ts`. That is why the robot can promise something: what it did once, works again on each phone.
- **The slow work is in a worker** (`lib/engine.worker.ts`). Reading a photo takes about half a second, and the page still answers.
- **Nothing in a link is trusted.** `link.ts` checks each number, and a broken link gives nothing instead of half a game.
- **The page may not talk to anybody.** The security policy in `vercel.json` allows only its own address.

## Folders of the website

```
apps/web/src
  features/home       the start page, and the games on this device
  features/paper      pulling the corners of the sheet
  features/workshop   the robot, changing things, drawing, sharing
  features/play       the stage: rules of the engine, pictures, keys, buttons
  lib                 the worker, pictures, the shelf, words, sounds
  parts               the pen, the robot, the button for a photo
```

## Tests

- Unit tests with made-up drawings: shadows, coloured-in areas, printed lines, eyes, slanted photos, rules of the game, the robot, broken links.
- Browser tests in Chrome, on a computer and on a phone: a photo becomes a game, it is won with keys and with thumbs, the robot's lines help, a friend plays the link, games are kept and thrown away. Each screen is checked for accessibility.
