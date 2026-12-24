# 980: the ships' ways are searched for in short turns

On the flat map, where a new player starts, a profile of a game's first half minute found one kind
of long hold again and again: the search for the ships' ways, one way a task since item 933, each
60 to 120 ms where it was measured and longer on a slow machine, one every quarter second.

Now a search can be left and taken up again, and is carried on for 5 ms at a time while the page is
idle. Stretches of script over 40 ms in the first six seconds: 16 before, 3 after (one run each).
The ways are found a little sooner too (58 of them in about 10 seconds, 12.6 before), since no
breath is needed between two. The same ways, found in the same order.

Also looked at and left alone: zooming, panning, opening pages, year ends and saving hold the page
40 to 85 ms at the worst where there is no graphics card, and memory stays level over seventy
years of play (15 to 18 MB).

- `wayOpen`, `wayRun`, `seaOpen`, `seaPath`, `seaWays` in `page/19-living.js`; hook
  `STRATA_BENCH.seaWays(check)`; test `tools/page/turns.js`.
