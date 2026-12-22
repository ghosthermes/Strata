### A tutorial that answers first use (item 547)

Raven, 22 Dec: "a basic automatic tutorial popup set, that highlights appropriate ui elements and reactively explains things when theyre used for the first time."

- **Thirteen boxes, each shown once.** A new game opens with a box beside the stopped clock and a gold line round it. Running the clock closes that box and brings one on the realm's figures. The rest come the first time their part is used or first appears: a page, a lever, a region chosen on the map, the map views, the strata buttons, a building ordered, the legends, a decision's card, a decision left waiting, the alerts, the year's card.
- **Short, and out of the way.** A title, two or three sentences, then badges. A box never stops the clock and never takes the keyboard; Space still runs the game with one open. One box at a time, and an open box holds still.
- **Off for good from any box.** Every box has "Turn tutorials off". The choice is kept on the device, as saves are, through reloads and new games. A tick box in the menu and in the start card's Settings turns them back on, from the first box.
- **Anchored by name.** A box finds its part of the screen by a `data-tut` name, so the layout can move without breaking it. The words are `text/tutorial.txt`.
- Of about thirty sittings sent from itch.io by 22 Dec, twelve never started the clock. The clock's own cue (item 537) stays; the first box points at it.
- Test: `tools/page/tutorial.js`. A browser driven by a script gets no boxes unless it asks, so the other page tests and the promo shots are unchanged.
