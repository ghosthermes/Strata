---
name: strata-m8-slice3
description: M8 slice 3 (0.99.0): the ground's economy (land.rs), generator 3, the re-pin and what it left
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Shipped 0.99.0 (main 856562f, 2026-12-05, artifact Version 169). Parent note: [strata-m8-ground](strata-m8-ground.md).

- Generator 3 (item 410): generator 2 with rain pulled toward the median (ground.rs RAIN_SPREAD [0.75 below, 0.5 above], RAIN_BEND 6000), temperate rainforest needs 1,400 mm and 2.8x what the sun takes; K3_FERT 0.90647, K3_RUINS 0.90454 keep region means in gen-1 units. Land rain p10 17, p50 620, p90 1784 mm. Frozen: tests/generator.rs PINNED_3. world::GEN = 3, world::PINNED = 3 (tests, bite, table all on gen 3 now; `generate()` ignores the caller's region count and uses regions_of(PINNED)).
- land.rs (item 396, Vic3 arable land and resource slots, standing rule): Region.land: Option<Land> (None on gen 1). Caps: farms FARMS_PER 0.25 x fertility + FISH_PER 2 x fish; mines MINES_PER 2 x (metals+iron); fuel works FUEL_PER 1 x (coal+timber) + RUIN_FUEL 0.2 x ruins; DEP_OTHER 0.4, K_TILES 0.22432. Harvest = (1+water) x season / MEAN_GRAIN 1.1202; heat need 1+0.02(5-cold) clamped 0.7-1.5, / MEAN_HEAT 0.9315; south = harvest +6 months. Env (native): STRATA_LAND=off, STRATA_LAND_SKIP=caps,grain,heat,south. examples/landcal.rs measures.
- Plant: Region::room/full(<0.5)/cap; usual pace capped at room; site_blocked, rulers, pools, abroad skip full ground; a site finishing on full ground adds only the room left and Region::refused counts the rest (tests/plant.rs accounting).
- Page: plant_json row entry 12 = cap (-1 none); sel.land = [farms, fuel, mines, harvest, heat, south, months, cold]; region overview box "The ground" (16-region.js groundHTML); tools/page/ground.js checks it.
- Bite: buildings ordered only where !full (as the Build page); report_from runs the four orders on threads (single thread took 23 min on gen 3). Mine 8% to 18%. 226/226.
- Table re-pinned on gen 3: 3 out (hunger ceilings: Directorate 160-240 11%, 240-300 12%; capital 240-300 10%). Gen 1 had 1. Left for gate B with 204, 405 and 88's rest.
- Item 88 measured (tradeshare.rs vs STRATA_LAND=off): grain price CV 0.19 vs 0.13; grain corr +0.06 vs -0.08; specialisation 0.270 vs 0.254. 88 moved back to M4 label, for gate B.
- Logged: 411 (height/roughness in war and roads, great rivers as trade; engine-core, needs a design for Ghosthermes), 412 (stone, clay, salt uses; oil waits for M7).
- Slice 4 (the living map, 0.100.0 on): [strata-m8-slice4](strata-m8-slice4.md).
- Old saves: gen-2 games (0.97/0.98) keep their map and gain the ground's economy, so history replays differently.
