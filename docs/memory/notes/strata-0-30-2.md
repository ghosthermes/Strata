---
name: strata-0-30-2
description: Strata 0.30.2 (2026-12-01), item 217 (year one is no longer a famine: the world opens with a year of trade behind it), the Archive and Mine retunes it forced, and the standing weakness of thin bites (item 295)
metadata:
  type: project
  modified: 2026-12-01T15:29:55.254Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.30.2 on 2026-12-01** (main 5974b5c; artifact Version 89; engine stamp eeb078c0). Follows 0.30.1 ([strata-0-29](strata-0-29.md)); part of M4 ([strata-m4](strata-m4.md)).

**Item 217, cause and fix:** a new world had `Region.output` at 0 and markets that had never traded, so year one's market want was 0.39 and every seed read hunger 0.55 to 1.0. `Sim::new` now ends with `warm_start` (history.rs): a scratch clone runs `produce` for every region and twelve `market` months, and the world keeps only each region's `output` and `market`. Market want in year one is 0.03 to 0.04. What is left under the lords (about 0.55 hungry at the largest quiet seat for the first seven years) is their own leanness, kept as history. `STRATA_COLD_START=1` (native) opens the old way. Tool for reading first years: `cargo run --release --example y1` (`SEEDS=n`, `SEAT=1`, `WHY=1`).

**Thin bites flipped twice in the changed world, each fixed by a material route (not a direct push, item 289):**
- Archive 9%: `plant::PLENTY` 0.25 to 0.15 (a good is plentiful when a coin buys a seventh more than at par) and `plant::FILES` 1.0 to 5/3.
- Mine 9%: goods.rs `fed`: a forge or arsenal short of ore or fuel loses 0.85 of its output per point short, floor 0.15 (was 0.6, floor 0.3).
- Buildings after both: Farm 71%, Fuel works 32%, Forge 27%, Weaving mill 20%, Arsenal 19%, Archive 16%, Mine 14%, Atelier 13%. 191 of 191 bite.

**Lesson (item 295, told to the coordinator):** every engine change flips one or two options that sit at 10 to 14%. Before a gate run, list them with `ONLY="building: " cargo run -q --release --example bite` (about a minute) rather than waiting twelve minutes for the full gate to fail. A lasting answer would be a margin rule (hold every option at 15% when made). Still thin at 0.30.2: Shock brigades 10%, Staple right 12%, tariff stance 12%, Working hours highest (councils) 12%, Atelier 13%, Equality lowest (councils) 13%.

**Figures at 0.30.2 (144 worlds, Idle / Builder mean first reign):** lords 63 / 51, capital 43 / 80, Directorate 60 / 91, councils 43 / 78. Idle reaches the first aim in 47 to 58% everywhere. Builder second and third aim: capital 63% / 34%, Directorate 60% / 19%, councils 72% / 26%, lords 36% / 0% (the lords' Builder has been low since storm 3b; not caused here). Table: 0 out of band; people 206,665; largest realm 9 to 10 of 24; Directorate 51% of the map in 240 to 300 (watch item).

**Bot names are case-sensitive:** `BOTS=Idle,Builder` (lower case plays nobody and prints only the header).
