### An older game opens in the version that made it (items 723, 724)

A save is a world's number and the player's choices, replayed. Saves now keep their figures through a rebalance (720), but a change to the rules themselves still bends the replay, and the next Update changes the rules. So the last build before such a change rides beside the current one as a second file, and a game begun under the old rules is opened there.

- **The card's first choice is the version that made the game (723).** Where a kept game replays as another game because the rules changed, the card now leads with Open it in version N: the game as it was left, under the rules it was played on. Play on, New game and Copy the save code stay below it.
- **Neither build writes over the other's game.** The current build keeps its running game under one name and the older build under another. A kept game the current build cannot replay is set aside for the older build before anything else happens, so playing on here does not cost it. The older build reads the current build's kept game only when it has none of its own, and never writes it.
- **The title menu offers it.** With a game set aside, the title menu shows An older game with its realm and year. The older build's title menu shows Back to the current version.
- **A second file that is not there strands nobody.** The page asks for the file before leaving. If it is missing, the button says so and the player stays where they stand with the other choices. The row and the button appear only in a package that carries the older build: `const set = /*OLDER*/null` in `page/01-core.js` is stamped by the packaging with the file's place and version (`?older=path:version` does the same for tests).
- **A check guards the sheet (724).** `node tools/page/sheets.js` fails when `crates/sim/data/balance.txt` names a figure that the page has no older value for, and says what to add to `JOINED` in `page/01-core.js`. The six figures that joined after 0.155.0 moved there from the 0.154 sheet.
- Not proved here: that itch.io serves both files with one store of saves. Two files of one folder shared it in a local frame; the real test needs an upload.
- Item 722, the engine writing its world out so a save needs no replay, waits until after Wuliuan as a designed engine item.
- Page only. Tests `tools/page/older.js`, `tools/page/sheets.js`.
