### The clock says how to start; land taken reads as taken (items 537, 538)

Both from the first nine games strangers sent from itch.io (0.151.0, 18 Dec).

- **537 The clock says how to start.** Seven of the nine never ran a day. Five of those never started the clock at all, and three of the five had pulled levers and given orders first. The game opens stopped and the only sign was the word "paused" in the top bar. Until the first day of a game is lived, the clock now reads "paused · press ▶ or Space to start" with a gold border, and the words start it when pressed. After the first day it reads "paused" as before.
- **538 Land taken reads as taken.** A player's Directorate took Dokont from a Combine. The war's card said "No land changed hands": it counted only regions living under the player's own order, and a region just taken keeps its old order until it is remade. The card and the play log now count land by whose realm it lies in, so the card says Won and lists the region under Taken. The play log's yearly "reg" figure counts the same way.
- Test: `tools/page/firstgames.js`, on that player's game.
