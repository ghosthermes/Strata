---
name: strata-war-everywhere
description: Strata 0.33.0 (2026-12-01), item 28: every ruler fights wars by the player's rule; fronts three times faster; infamy and the league of neighbours; what was measured, what is kept different, tools and switches
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.33.0 on 2026-12-01** (main 1c19528; artifact Version 92; engine stamp 6bc6f195). Follows 0.32.0 ([strata-hand](strata-hand.md)); fourth slice of item 291.

**Rules that decided it:** the gate of 1 Dec (item 291), copy Victoria 3 (tempo, infamy), success should breed its own threats (the league), her 15% rule (the Atelier).

**The rule (war.rs, history.rs `wars()`, rulers.rs `Purse`):**
- `wars()` declares, never conquers: stronger by 1.3, 80 in the treasury, no truce, one war of its own. Weighed yearly at 0.06/5.
- `step_wars` fights every war in `wars_on` alike: upkeep from each realm's treasury, `Purse::weary`, `Purse::truce`. Functions work by side; the player's wrap them. `Sim::my_war()` finds hers: never assume index 0.
- `DRIFT` 0.5 (was 0.16). `Purse::infamy` for every realm, hers too: +1 per province taken, fades 0.05 a year. From 2, 40 chances in 100 a year of war (40 more per point) that the strongest neighbour at peace joins the other side. Never the player.
- `plant::FINE` 0.3 (Atelier bite 9% to 17%).

**Measured:** drift 0.16: the world stays 23 realms, largest 2 of 24. Drift 0.6 without the league: a Conqueror bot takes 12 to 18 regions. Final: about 13 provinces change hands a century a world (13.8 before), realms 18 / 14 / 12 / 14, largest 4 / 5 / 7 / 7. Table 0 out of band. 144 worlds, mean first reign Idle / Steward / Builder / Conqueror / Warlord: lords 68 / 88 / 52 / 79 / 29, capital 41 / 75 / 82 / 66 / 18, Directorate 57 / 93 / 93 / 83 / 55, councils 48 / 73 / 89 / 65 / 35. Conqueror gains 5.5 to 8.3 regions (was 3.8 to 4.7). Warlord falls in 46 to 59 of 144 (was 30 to 40).

**Kept different, labelled:** peace is popular and a refused offer costs unrest only in her realm (item 288); a conqueror nobody plays imposes its order 3 in 10 (item 167); nobody joins a war for her except by `call_ally`.

**Tools:** `cargo run --release --example wars` (`SEEDS=n`). Native switches: `STRATA_WARS=old`, `STRATA_DRIFT`, `STRATA_WARX="edge,chance,demand,league_at,league_odds,fades"`. Browser check /tmp/claude-0/bal/war33.js. Tests: tests/wars.rs, tests/wars_old.rs.

**Not built:** the player joining others' wars; rulers calling allies for money.
