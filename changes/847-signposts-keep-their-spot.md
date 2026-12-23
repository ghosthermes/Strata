# 847: on a projected map the names keep their spot while the map moves

Ghosthermes, 23 Dec: "the 2d map name signposts flicker and reposition during map movements too
eagerly. the repositioning is good but should happen less frequently".

Every paint settled every name afresh: which of its spots was free, and whether it had room at
all. Through a turn, names blinked off and on as their neighbours slid past.

- Each name remembers its spot. While the view moves it rides with its place and keeps that spot.
  It takes another only when it would plainly lie over a name placed before it, and a name that
  had no room waits.
- 0.45 seconds after the view rests, all names are settled again, each trying its own spot first.
- A name that changes spot slides there, and one that comes or goes fades, over 0.22 seconds.
- The plain flat map is untouched: its names are lettered on the land and move with it.

Counted here on the start screen, globe far out, 1600 by 900: 48 names blinked through one long
drag before and 8 after; 22 through held keys before and 1 after. Those left now fade.
`STRATA_BENCH.signStat()` counts them; `signStick(false)` gives the old behaviour for comparison.

Test: `node tools/page/view.js`. Its world is random and often has few names in sight, so the
check there is a ceiling, and the counts above are the evidence.
