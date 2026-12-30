# How it works

## From the photo to things

1. **Find the sheet.** The program looks for a bright area with four straight sides. It looks in three ways, because a white sheet on a white table needs another look than one on wood. If the sides are not straight or not sharp, it does not guess: it takes the whole photo, or asks you to pull four dots to the corners.
2. **Make it flat.** The four corners become a proper rectangle, 1200 points wide.
3. **Take away the shadows.** Paper is even, and pens are not. So the program knows which places are paper, sees how bright the paper is there, and makes all of it white. Areas that somebody coloured in take the light of the paper around them.
4. **Which pen?** Each point is black, red, green, blue or paper. Orange and pink count as red, yellow as green, purple as blue. The thin printed lines of school paper have too little ink and vanish.
5. **Which points belong together?** Points of one colour that touch are one thing. Two eyes inside of a blue hero belong to the hero, and a black outline that is coloured in red is one red thing.

There is no trained model in it. [Why](adr/0001-colours-say-what-a-thing-does.md)

## From things to a game

- **Black** is ground. Thick shapes are walls. Thin lines can be jumped through from below.
- **Red** hurts. **Green** is treasure, and who has all of it has won. If there is a door, one has to go there afterwards.
- The largest **blue** thing is the hero. If it is drawn very large, it is made smaller, so that it can move. If there is none, the game lends one.

Everything can be changed with a tap: ground, danger, monster, treasure, trampoline, door, hero, or only a picture.

## The robot

The robot plays with exactly the same rules as a person: the same keys, the same jump, 60 steps in a second. It tries walks and jumps from every place that it reaches, and remembers where they lead. In the end it knows each place that a hero can get to, and from which of them one can still get to the rest.

Then it says one of these things:

| It says | It means |
| --- | --- |
| I won in 5.7 seconds | It has a list of keys that wins. You can watch it |
| I made your hero jump higher, or it would not work | A small change was enough |
| I cannot reach 2 things | They are too high or too far |
| Somewhere there is no way back | Everything can be reached, but not in one go |
| There is no ground under your hero | The hero falls out of the picture at once |

If it cannot win, it looks for free places for new lines that make a way there, with as few lines as possible. It tries each idea by playing the game with the new lines in it. So the dots are never only a guess.

## The link

The outlines of all things are packed into about 1,400 letters after the `#` of the link. Browsers do not send that part to any server. The photo itself is not in it: a friend sees the shapes in the four colours, drawn smoothly.

## What it cannot do

- **It has only been tested with made-up drawings and photos.** Real paper is crumpled, real pens run dry, and real children have their own ideas.
- **Pencil and thin ballpoint pens** are often too pale. Thick felt-tips are best.
- **Things that touch in the same colour are one thing.** Two green coins that overlap count as one treasure.
- **Tiny red things with a thick black outline** can be read as black. In the tests these were 2 of 388 things. Tap them to change it.
- **A sheet with a pattern or in a strong colour** confuses it. White, lined and squared paper are fine.
- **It does not know what a thing shows.** A black dragon is ground until you say that it is a monster.
- **The robot is careful with monsters**, but it does not find every way past them. If it says "I cannot get past the monster", perhaps you can.
- **Long links.** The link has about 1,000 to 1,600 letters, and more for a sheet full of details. A few messengers cut long links off.
- Photos and games are kept in the browser. If somebody clears the data of the browser, they are gone.
