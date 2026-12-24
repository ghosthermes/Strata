# 865, 866: a world is made beside the page, and the next ones ahead

Ghosthermes, 23 Dec, on where the game lags: "I think it's when the world is new".

Measured first. A new world at year 80 holds the page for about 5 s on the build machine: half
is the ground, half the eighty years of history, and neither has one slow place to cut (the
largest single cost, the engine's own `exp`, is a fifth, spread over thirteen million calls with
different numbers). The engine's answers must not move by a bit, so nothing in it was changed.

- **865.** The same engine makes the world in a worker of its own, and its whole memory is
  copied into a fresh engine on the page (about 50 MB, under 0.1 s). The page is no longer held
  for the wait: the loading plate's tip can be turned, the music does not stall, the browser
  never offers to stop the page. During the wait the page takes no clicks or keys, as before.
  The first world is asked for as soon as the engine is read, while the rest of the page is
  still being set up.
- **866.** Worlds likely to be asked for next are made ahead while a card is read. From the
  start card: the other three eras of its world, nearest first, then the next new world. From
  the title menu: the world of the game Continue would load, then the world New game would
  make. Asked for, each is a copy: year 160 came up in under a second where it took 7. Continue
  replays only the days played. One world is made ahead at a time (two with eight cores, none
  with fewer than four or under 4 GB), at most five are held, and all are let go when a game
  begins, so nothing runs behind play.
- Where the host refuses a worker, the world is made on the page as before. `?nomake` in the
  address turns the whole change off, `?noahead` only the making ahead.

- An engine that cannot be started for the work asked of it is no longer passed over. A load
  says so on the menu it was asked from and leaves the save kept; a new world shows the engine's
  own card. Before, the work ran on whatever engine was there.

Sameness. The engine is untouched, so the pinned table and the same-engine check cannot move.
What is new is the copy, and `tools/page/premake.js` proves it on the built page: a world made
beside the page has the checksum and the realms of the same world made with `?nomake`, at years
0, 80 and 160, for a typed world number, after another seat is picked, and a game played, kept
and continued comes back with the checksum its save recorded.

`page/01-core.js` (`MADE`, `worldWant`, `worldMade`, `worldOn`, `worldAhead`, `madeRest`,
`aheadStart`, `aheadTitle`, `rollSeed`), `page/06-story.js` (`boot` takes the world the engine
already holds). Page tests that changed era and then slept now wait for the start card.
Bench: `STRATA_BENCH.made`, `STRATA_BENCH.sum()`, `boot[].made`.

## 24 Dec: the plate waits for the first map

The loading plate now stays up until the map the work leads to has been drawn once and, on a
projected map, painted once (2.5 s at most). The first drawing of a world and the first globe
frame, about half a second each, showed as a held frame just after a saved game opened; they are
now part of the wait behind the plate. `slowlyOn` in `page/01-core.js`, `PLATE_HOLD_MS`.
