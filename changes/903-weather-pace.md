# 903: the weather on the map moves slower and smoother

Raven: "weather could move a bit slower and smoother i'd say; at least cosmetically". The drawing
only; the engine's weather and what it does to harvests, roads and quays are untouched.

At the third speed five days pass a second, and the map drew each storm where the engine had it:
a front crossed its whole path in a second or two, in steps of several tiles.

- The storms are drawn on a clock of their own that never runs faster than 0.9 days a second.
  At the first speed that is the engine's own pace and each storm is shown where it is.
- Faster than that, the map shows the engine's weather a week at a time, slowed: it plays the
  week it has through at that pace, then takes up the week the engine has reached, each fading
  in and out. So at the second and third speeds the storms on the map are real ones from a
  recent week, not the ones over the land this instant.
- Droughts and floods, which last a season, are drawn from the engine's day as before. At the
  two fastest speeds the moving storms are still left out.
- Nothing is drawn more often: the same build of the weather sheet and the same map redraw,
  about seven times a second while the clock runs, and none when paused.
