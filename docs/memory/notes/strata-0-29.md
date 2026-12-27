---
name: strata-0-29
description: Strata 0.29.0 (2026-12-01): the engine thread's "investment follows sales" released; why the Atelier and Archive got effects of their own; the bite check now samples sixteen worlds; and 0.30.0 (item 296: organisation reads how many are gathered in works, the taper on)
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released 2026-12-01 as 0.29.0** (main 964b6fb, on the engine thread's ec97067; artifact Version 86; engine stamp 2241d979; table re-pinned, 0 out of band). Follows 0.28.0 ([strata-rulers](strata-rulers.md)).

**The engine thread's part:** capital's owners plough back only profit they sold goods for (`triangles::unsold`, `sales_on`, their block in `produce()`, `Region::held_was`). Unsold goods pile toward an overproduction crash: a second road to crisis (decided by the coordinator for Ghosthermes under err to Marx). `STRATA_SALES=off` restores 0.28.0's rule. Their figures: a capital crisis every 9.6 years; crises by layer surplus 2884, class power 397, overproduction 339 (was 9); bots at 144 worlds Idle 37, Steward 63, Builder 66.

**The build thread's part (Claude's calls, reported to Ghosthermes, not yet answered):**
- "building: Atelier" fell to 9.5% on the bite check. Measured and found useless: its price (9 to 11% at any price: housing saturates because only the comfortable buy luxuries), goods unsold as an outcome (6%), slower wear of the rulers' unity (2%).
- What was built in 0.29.0 and then REWORKED in 0.30.1 (main 202820b, artifact Version 88, engine stamp c02d4274) after the coordinator checked it against the gate rule (item 289, material things only): 0.29.0 pushed the rulers' cohesion and the ruled's clarity straight from a housed trade. Now the route is consumption: `Region::plenty(g)` (how much more a coin buys than at par, full at `PLENTY` = a quarter more), `Region::furnished` (`ATELIER` 0.16 times plenty of luxuries gathers the rulers' unity; not under councils), `Region::on_file` (`FILES` 1.0 times plenty of data adds to `propaganda` in `consciousness()`). Bite: Atelier 11%, Archive 12%. Lesson: a new effect on cohesion, clarity or unrest must pass through a good consumed, a job, or another material stock, never from a building standing.
- `bite::WORLDS` is sixteen worlds, not eight. With eight, capital had 16 forks and buildings read 8 to 28% from one build to the next (pure noise). With sixteen (36 forks): Farm 61, Fuel 25, Mine 12, Weaving 16, Forge 21, Arsenal 29, Atelier 17, Archive 14. The bite test now takes about five minutes; the whole test gate about ten.
- Item 295 (thin bites) stays open. Thin options sit within 3 points of the 10% bar and flip with any engine change (0.30.1: "Call up the reserves" fell to 9% and was made larger).

**Lesson:** the bite check's reading for a thin option is noise of about 3 points at sixteen worlds and worse at eight. Before redesigning an option that reads 9%, check how many forks the reading rests on.

**0.30.0 (main 1b6cf01, 2026-12-01; artifact Version 87; engine stamp c38b551c): item 296 done.** Density in `consciousness()` = the order's constant times `GATHER0 + 2(1-GATHER0)*housed_all()`, `GATHER0` 0.75 (usual pace = old figure; fully housed a quarter faster). `triangles::taper_on` defaults on. `STRATA_GATHER=0` + `STRATA_TAPER=0` give the 0.29.0 table. Councils' commoners near 0.80 (were pinned 0.99). At twice the slope one realm held over half the map (out of band), so it was halved. Unplayed world: councils 21-22% of the map late (26-27), Directorate 39-49% (36-42): watch the Directorate's weight. A capital crisis every 9.1 years. Aims: Directorate 1.2 / 2.55 / 3.35; others as at 0.28. Bots at 144: capital Idle 45, Steward 71, Builder 76; councils 44, 78, 71; Directorate 61, 90, 96.

**Next:** the engine thread measures the lords' switch on 0.30.0 and hands it over for release; then later slices of 291 (rulers' levers, levies, laws, war).
