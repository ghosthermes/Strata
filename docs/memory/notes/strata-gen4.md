---
name: strata-gen4
description: Generator 4 (0.104.0): the 60-region world on craton continents; costs, tests, traps
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Parent: [strata-m8-ground](strata-m8-ground.md). Released after [strata-m8-slice4](strata-m8-slice4.md).

- ASKS: 5 Dec, a larger world now that phones are off, and continents less spindly, more like the earth's. DECIDED by Ghosthermes on a card: 60 regions (from 36), two thirds larger.
- SHIPPED 0.104.0 (d5d383d, 5 Dec, V174, item 413 Done row 291). Region size kept, so 660 tiles wide (even: the bottom seam needs W/2); ground::r_km 8,213 km; 23 plates; peoples and weather rates scale with area (weather `more` = (rk/R_KM)^2). world::GEN = PINNED = 4; gens 1-3 still frozen; saves keep their generator.
- Native cost by region count (36/48/60/72/96): history 160 y 1.45/2.0/2.7/3.3/4.7 s, realms at year 160 22/28/32/37/55.
- Continents: 4-7 cratons (ground::cratons; weights u^1.6+0.12 so sum r^2 = 1.7, stretch 1-1.9, warp 0.4), crust = 0.3 core + fbm detail +-0.03 plate; continental rift depth 0.04 (0.3 made straight seaways). 21% of coast near a plate edge (gen 3: 35%; tests/generator.rs). K4_* keep region figures in gen 1 units; coasts not normalised (9 coast tiles, 2.1 sea links a region).
- Table re-pinned 2 out (Directorate hunger ceilings, gate B); ruling-order changes read per 24 regions (examples/table.rs).
- Desktop: start 5.8-7.5 s (was 3.8; spread is seed-driven, each new game is a new world), engine 41 or 57 MB, frames 16.8 ms. perf-budget.json rebased over six runs (ready 10000, wasm 72, heap 50, frame 44 KB).
- Tests restated (one-world tests): owners (capital from abroad can come and go inside a year: read r.abroad on the closing day; works run only on days 0/7/14/21), plant queue (fill with cloth: fuel room is ground-limited), seat thirty_years_on (needs a land neighbour). Full sim tests ~50 min (bite 26 min): background Bash needs timeout 7200000.
- TRAP: wars cross only land borders; one-region islands (0.6% of gen-4 regions; most peopled region in 3 of 40 worlds) are never fought over. Noted on item 411 (an engine design for Ghosthermes first).
- Next: M3's map items 63, 91, 133, 364.
