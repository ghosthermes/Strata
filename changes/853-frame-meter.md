# 853: a frame meter, so the game times itself where it is played

Ghosthermes, 23 Dec: "My main concern now is performance optimization."

The page is built and measured on a machine with no graphics card, where drawing is done by the
processor and takes half of every second. Nothing measured there says what a frame costs on a
desktop with a card, which is the machine the game is for. Items 850 to 852 cut what could be
measured there; what is left is drawing, and the drawing has to be timed on a real card.

- View has a new row, **Frame meter**, Off as made. On, a small box at the map's lower left
  reads the last second: frames a second, the middle frame, the frame 19 in 20 are under, the
  worst, and how long each kind of work held the page (the beat, the page's writing inside it,
  the map's drawing, the movers' layer, the light pass, the projection), with what a projected
  map sent to the graphics card.
- **Copy the report** sets the last half minute in the box, picked out, and copies it where the
  browser allows: the build, the window, the view, the speed, the card's name and the figures.
- Nothing is sent anywhere. Off, each timed call costs one test and nothing is kept. The choice
  is kept on the device with the other View settings.

`page/32-meter.js`. A projected map's count of layers sent (`PJ.sent`) is now kept outside
`?bench` too. Test: `node tools/page/meter.js`. Hooks: `__strata.meter()`, `__strata.meterSet(on)`.

## Found on the way: a new world

Measured, not changed. A new world at year 80 takes about 5.4 s here and at year 240 about
11.3 s. Of the first, 2.4 s is making the ground (`ground::attempt`) and the rest the years of
history, about 37 ms a year, a quarter of that in `det::exp`. Link-time optimisation with one
codegen unit gained 2 to 3%, and `wasm-opt -O3` nothing, so the build is left as it is. A
faster start needs work inside the engine that keeps every result to the bit; that is a design
to draft and have approved first.
