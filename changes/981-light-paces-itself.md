# 981: the light on the sea and land paces itself where there is no graphics card

Where the browser has no graphics card to draw with, the light pass alone held the running flat map
to half its frames: 28 a second with it, 53 without (1920 by 1080, speed 3).

The two frames after each painting are now timed, and where they run long, painting after painting,
the next painting waits up to 120 ms in place of 30. The swell and the sun move at the same speed,
shown in fewer steps. Three runs each way: 29 frames a second before, 38 after. A machine whose
frames come on time is not touched, nor is a screen of thirty frames a second.

- `SEA_REST`, `seaRested`, `seaTick` in `page/18-ground.js`; hook `STRATA_BENCH.seaRest()`; test
  `tools/page/turns.js`.
