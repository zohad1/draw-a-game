# 5. The whole game is in the link

## The question

A drawing is made to be shown to somebody. How does the game get to a friend?

## Compared

| Way | For | Against |
| --- | --- | --- |
| Store the photo on a server | Short link, looks exactly like the drawing | Photos made by children on somebody's server, with names in them. Needs rules for deleting, somebody who looks at what is uploaded, and money |
| A file to send | Private | On a phone nobody knows how to open it |
| The game itself in the link | Nothing is stored, no account, works for ever | Long links, and only the shapes, not the photo |

## Decided

The link. For each thing it holds the colour, what it does, and its outline as "so many points without ink, so many with". That is packed with the compression that each browser has. The example has about 1,400 letters.

The part after `#` is not sent to any server, not even to ours. Nothing in it is trusted: each number has a limit, and a broken link gives a clear message.

The friend sees smooth shapes in the four colours. The photo stays with the person who took it.
