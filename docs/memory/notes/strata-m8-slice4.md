---
name: strata-m8-slice4
description: M8 slice 4, the living map (0.100.0 on): day and night, towns, armies; what each step left and what is next
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Parent: [strata-m8-ground](strata-m8-ground.md). Before: [strata-m8-slice3](strata-m8-slice3.md). After: [strata-gen4](strata-gen4.md) (0.104.0). All page code in crates/cli/assets/page/19-living.js (placed before 17-cards.js, which boots at top level).

- STEP 1, 0.100.0 (04f3b36, 5 Dec, V170): day and night (397, Done row 285). NIGHT state; sun round the pole (first axis) by phase, declination -0.41 cos(2pi(month+0.33)/12); setInterval 400 ms advances phase only while `timer`; noon over the view centre when a game starts; lights = hash < min(0.2, 0.004 pop/land tiles) x (0.4+1.2 fert); seats bright by tools/25. ground_layer(9) = tile place on sphere (3 int8). Pref `day` (04-data.js dayMin). BENCH.night()/nightTo(). tools/page/night.js.
- STEP 2, 0.101.0 (307caa1, 5 Dec, V171): towns (398) and armies (399, Done row 286). Towns: per region the seat + best tiles (fert + river + coast - height + hash), chord > 0.052 apart, up to 10, once a world; shown round(pop/3000), Zipf sizes, houses round(log2(1+people/600)) 1-6; from cw 4 CSS px, seat town + order mark from cw 14. Armies: F.mil at F.pseat in peace, split over up to 4 own front regions in war; banner from cw 3, pips (5,000 each, max 20) from cw 8; own banner has a gilt finial. Night shade not dithered from cw 6. livingReset() in groundLoad. BENCH.living/livingDrawn/look(i,z)/seatTile/fronts/regionOf. tools/page/living.js.
- Calibration seen: region pop at start p10 5k, p50 11k, max 40k; Sim::military per realm 1k (year 80) to 130k.
- STEP 3, 0.102.0 (94b00a4, 5 Dec, V172): 229, 400, 398 Done (rows 287-289). Frame gains lv. Fields: 3 tiles a farm level, BFS from shown towns over fert >= 40, pattern per order, drawn before night (livingGround). Roads: Dijkstra (WD must be Float64Array: float32 churned 10 s) in requestIdleCallback; grade 0 tracks, 1 road where a ROAD work is built, 2 rail if also tools >= 12. Marks: mines, fuel, shops beside towns. 8x5 SPRITE pictures cached; Buildings page icons. Region names drop below the seat's town at cw >= 14.
- STEP 4, 0.103.0 (fc3c0de, 5 Dec, V173): weather (75, Done row 290). crates/sim/src/weather.rs: pure function of seed + week, systems formed w-3..w, carried on winds; Sim.climate (Arc) + Sim.wx; grain_at/way feed goods.rs; spoil to market.stock; EventKind::Weather (22). STRATA_WEATHER=off = old engine bit for bit. Calibration (examples/weathercal.rs): mean loss 1.7%, p99 21%. Page: 19-living.js weather section, pref `wx`, tools/page/weather.js. Bite: Charter of the commons fixed by covenant -0.8 -> -0.6 (25%).
- Laws that change the land are not drawn (note on 400).
