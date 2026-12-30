# 3. A robot that plays with the real rules

## The question

Most drawings cannot be won: a treasure is too high, or there is a hole that is too wide. A child sees only that the game is stupid. How do we find out before?

## Compared

| Way | For | Against |
| --- | --- | --- |
| Do nothing | No work | Of 100 random drawings, 5 could be won as they were |
| Rules of thumb: a jump is so high and so wide | Quick | Wrong as soon as a ceiling, a slope or danger is in the way. A promise that is sometimes false is worse than none |
| Make the hero fly if needed | Everything can be won | It is not a game any more |
| Play it with the same steps as a person | What it says is true, and it can be watched | Must be fast enough for a phone |

## Decided

The robot plays. The game has no chance in it, so the keys that won once win always. The robot goes from place to place with a small set of walks and jumps, and puts places that are nearly the same together. If the plan does not work out exactly, it tries again with smaller steps.

It takes 0.15 seconds on average. In 100 drawings, not one promise was false.

First it tries whether a higher jump or a smaller hero is enough. Only then does it ask for new lines. Each idea for lines is played before it is shown.
