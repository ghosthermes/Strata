# 863: the frame meter names its long holds

Ghosthermes' frame meter report, 23 Dec: "beat ... each 22.6 · longest 337" and "page ... each
18.2 · longest 317".

The meter said a beat once took 337 ms and the page's writing 317 ms. It could not say what was
inside them. With the forecasts out of the way (862), busy play at speed 5 was profiled again
here, zoomed in, from year 100 to year 170: no beat or page writing held the page over 80 ms
except where it waited on the map's drawing, and saving the game takes 0.3 ms. This machine has
no graphics card, so what took 317 ms on a desktop with one does not show here. The game has to
name it where it is played.

- With the meter on, the page's named pieces of work are timed where they stand inside one
  another: the beat, the page, each inner page (budget, build, market, movements, classes, laws,
  hegemony, war), the top bar, the alerts, the rail, the cards, reading the world, saving, and
  the map's kinds. A piece that holds the page 50 ms or more is kept with what was inside it,
  the three longest of each kind.
- Where the browser gives its own account of long frames (Chromium does), the eight longest of
  100 ms and over are kept: how long the scripts ran, how long the page was laid out, and what
  began the longest script.
- Both are added to the report from **Copy the report**, for example:
  `beat 77 (page 59 (map 29, realm page 17, top bar 10), read the world 4, question card 3) · year 166`
- Off, each timed call costs one test and nothing is kept. Nothing is sent anywhere.

`page/34-holds.js` (new; `32-meter.js` is not edited, its `mtSet` and `mtReport` are wrapped).
Test: `node tools/page/holds.js`. Hook: `__strata.holds()`.
