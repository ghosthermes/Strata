# 862: forecasts are worked out in short turns

Ghosthermes' frame meter, 23 Dec, at speed 5 on the globe: the middle frame took 16.8 ms and the
game still drew 18 frames a second, with stalls to 350 ms that none of the timed parts owned.

Profiled at speed 5 while opening pages, clicking and dragging the map: the longest holds were
not the beat, the page's writing or the drawing. They were the levers' forecasts. Each roll of a
forecast was one call into the engine, a copy of the game run five years on: 100 to 240 ms here.
A page of levers asks for more than a hundred rolls, one after another with 8 ms between, and
with the clock running the whole set was begun again every third year, which at speed 5 is
every three seconds. With Budget, Build, Movements or Classes open, the page was held about a
quarter of the time (9.5 s of a 40 s run, in 81 holds). A works forecast (hovering a build or
method button) was worse per hold: ten years, twice over, in one call.

- The engine's page side keeps the copy between calls: `fore_begin` and `fore_works_begin` take
  the copy and set the lever or give the order, `fore_run(slot, days)` runs it a few days,
  `fore_end(slot)` writes the answer. `forecast` and `forecast_works` are now those same steps
  run without a rest, so there is one way a forecast is made. Same copy, same dice, same days:
  the answer is the same to the last digit. `crates/web/src/lib.rs` only; `crates/sim` is
  untouched, so games and saves play out exactly as before.
- The page runs a forecast three days a call until its turn is up: 12 ms with the clock
  stopped, 8 ms at speeds 1 to 3, 4 ms at speeds 4 and 5 (`foreTurn`, `FORE_TURN`,
  `page/07-buildings.js`). The longest hold by a forecast fell from 242 ms to 22 ms here.
- At speeds 4 and 5 the strips keep the answer they have until the clock slows or stops, then
  ask again. A year there passes in less time than its forecasts take, so an answer begun again
  every third year was never the present's anyway.
- A works forecast under the pointer goes before the levers' own, one copy at a time.

What the player sees is unchanged except that the page no longer catches. The strips fill a
little more slowly while the clock runs fast, since the frame comes first.

Test: `node tools/page/forecast.js` (42 forecasts, levers and works in two worlds, run whole and
run in steps of several sizes, set side by side; no long turn at the top speed; every strip
fills with the clock stopped). Hooks under `?bench`: `__strata.foreBoth`, `__strata.foreStat`.
