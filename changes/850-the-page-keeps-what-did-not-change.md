# 850, 851, 852: the page keeps what did not change; the map is drawn once a beat

Ghosthermes, 23 Dec: "My main concern now is performance optimization." And of where it lags:
"I think it's when the world is new, or playing and moving all the little things on screen. are
pops being rendered even off screen?"

The plain answer to the question: no. Walkers, caravans, boats, pickets and debates are each
set against the window before anything is painted, and the whole layer is left out when the
roads are too far off to see. They were also not where the time went. Measured at speed 5 in a
1920 by 1080 window, the engine took about 3% of the main thread and the movers 1 to 2%. The
realm's page and the top row, thrown away and built again five times a second, took about 15%,
and the map drawn again up to ten times a second another 10%.

## 850: the page

- `mend` (`page/16-region.js`): the top row and the realm's page are still written whole from
  the frame, but onto a spare sheet; the standing page is then walked beside it and only what
  differs is changed. What did not change is never touched, so the browser styles, lays out and
  paints nothing for it. A flowing bar keeps its stride and a tooltip keeps its anchor.
- `paneParts`: the realm's page comes as its parts, each written only when asked. A part whose
  words came out the same as last time is left unread. While the clock runs at speed 4 or 5, a
  part that stands only on inner pages that are not open is not written at all, for a second
  at most (`PANE_WHOLE_MS`). The page is written whole each second, at any pause, at speeds 1
  to 3, and at once when another inner page is opened. Which part stands on which inner page is
  learned from the last whole writing; a part that wrote nothing last time is always asked
  again, so a question or a war arrives at once.
- The gauges' own canvases and marks (`.jug`, `jug-`) and a drawn canvas's size are left as
  they stand.

The region's page and the legends are written as before.

## 851: the map

- With the clock running the beat asks for the map at the next frame instead of drawing it
  inside the beat, so the beat's work and the map's fall on two frames.
- At speeds 4 and 5 the sun, the weather and the waves no longer ask for drawings of their own
  between beats (`mapWithBeat`, `page/10-map.js`): the beat's drawing, at most a fifth of a
  second on, shows what they moved. At speeds 1 to 3 they ask as before.
- The plan of every town and works (`builtPlan`, `page/19-living.js`) was kept for one reading
  of the world, and the world is read again at every beat. It is kept now for as long as the
  works ordered, the towns and each region's order stand.

## 852: the season

- `seasonBuild` worked out three powers for every tile of the land; each takes two values over
  the whole world, north and south. They are worked out once.

## Measured

Speed 5, 1920 by 1080, twenty seconds, the same world before and after. This container has no
graphics card, so the frames a second are far below a desktop's; the main thread's own figures
are the ones that carry over.

| | year 80, before | after | year 240, before | after |
|---|---|---|---|---|
| frames a second | 11 | 16 | 10 | 16 |
| a beat's work, mean | 33.6 ms | 11.7 ms | 30.5 ms | 13.5 ms |
| a beat's work, 19 in 20 under | 59.9 ms | 29.7 ms | 65.4 ms | 34.5 ms |
| beats, ms a second | 190 | 104 | 181 | 109 |
| styling and layout, ms a second | 102 | 68 | 94 | 75 |
| reading HTML, ms a second | 22 | 8 | 18 | 8 |
| months a second | 5.6 | 6.6 | 5.8 | 6.5 |

Not changed: the engine and its results, what any page shows, how anything looks.

## Tests

`node tools/page/mend.js`: month by month, on every inner page, in three worlds, the mended
page is set beside the same page written whole (`STRATA_BENCH.mendCheck`) and must read the
same, element for element; after a run at the top speed the page at the pause is the whole page
again. `STRATA_BENCH.mend()` counts what was kept, changed, left unread and left unwritten;
`mendOff(true)` writes the page whole as before; `mapDraws()` counts the map's drawings and the
plans kept.

Passed here: dupes, smoke, pacing, ledger, rate, mend, frame, juice, gauges, levers, tutorial,
windows, hover, market, trends, seasons, night, living.

## Left for a second round

Making a new world (about 2.4 s of the 5.4 s is the ground, the rest the years of history) and
its first minute of play. The effects layer on a projected map, which is still sent whole to the
graphics card twenty times a second while anything moves.
