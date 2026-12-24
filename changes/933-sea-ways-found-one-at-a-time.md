# 933: the sea ways are found one at a time, so the page no longer stands still for all of them

Ghosthermes' self-moving run on the globe (item 932, 23 Dec 2026): turning held 59 frames a second,
but one frame took 1933 ms just after the game opened, and the browser named an idle task for it.

The ships' ways from seat to seat are found when first wanted, each a search over the world's
waters. All of them were found in one idle task: 1730 ms where there is no card, on any view of the
map, once a game and again whenever new sea lanes open. Now one way is found a task, with a breath
of 150 ms before the next (the longest task here: 89 ms). The same ways are found in the same order,
and the ships set out when the last is found, as before, a few seconds after the map opens.

Also read from that run: a zoom's box is kept (item 932) only while the wheel keeps turning. The
run's zoom steps came half a second apart, longer than the rest that cuts the box close, so each
step still cut one. A real wheel turns faster. What a new box costs is still the larger matter and
is phase 2's.

- `seaWays` in `page/19-living.js`; test `tools/page/trade.js` (unchanged, passes).
