# 904: the world's tables are made before the game opens

Ghosthermes' frame meter reports, 23 Dec 2026: the first drawing of the map after a game opened
held the page 350 to 520 ms.

Profiled, a third of it is three tables that hang on the world alone and were made inside that
first drawing: every tile's place on the sphere with the weather's cells over it, each region's
places, and the ways between them. They are now made one at a time while the page is idle, as
soon as a world stands, so a new game's first drawing finds them ready. Measured where there is no
graphics card: 606 ms to 400. The same tables from the same calls, so nothing drawn changes.

Not helped: a saved game opened straight from the title, where there is no idle moment before the
first drawing; and what is left of the first drawing (the ground's squares for the opening view,
the lamps and the works' signs, which hang on the game's state).

- `livingWarm`, `WARM` in `page/19-living.js`; hook `STRATA_BENCH.warm()`.
