---
name: strata-rulers
description: Strata 0.28.0 (2026-12-01), item 291 second half first slice (every ruler keeps a treasury, pays for works, orders buildings) and item 297 (a level of building costs three times); what was measured, the design chosen, what is a stand-in, and what is left
metadata:
  type: project
  modified: 2026-12-01T12:49:37.505Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.28.0 on 2026-12-01** (main b6e79b6; artifact Version 85; engine stamp 60900e07). Follows 0.27.1 ([strata-0-27](strata-0-27.md)); part of M4 ([strata-m4](strata-m4.md)).

**What it has:** `crates/sim/src/rulers.rs`: a `Purse` on every `Polity` (treasury in the player's units, income by the player's rule via `purse_income`, the same leak above 300 except lords, building sites, a building fund). `plant::work_sites` works any queue, so the player's and every ruler's sites are paid and raised by one rule. Other realms pay for works from their treasury. `rulers_year`: at most one order a year for what the realm is short of or what is dear (threshold `WANT` 0.12), leaning to the order's taste and to bread where people go short. `take_seat` hands the realm's sites on order to the player. The page shows a foreign region's treasury and orders. Switches (native): `STRATA_RULERS_IDLE`, `STRATA_WORKS_FREE` (both set: table equals the 0.27.0 pin), `STRATA_PRICE` (multiplier, default 1; 0.333 is the old price), `STRATA_SHARE`. Tool: `cargo run --release --example purses`.

**Finding (item 297):** a level of building cost 2 to 9 in all; a realm takes in 30 to 170 a year. Money limited nobody. With rulers free to order at the old price every realm was fully built by year 80. At 8 or 20 times it was still built out by year 160, because other rulers' treasuries pay for no army, pension or act and sit at 600 to 900. At TEN times, building under capital paid no better than stewardship (line 5.2% a year against 5.0%) and two building options fell under the 10% bite bar.

**Design chosen (Claude's call under copy Victoria 3 and item 294; told to Ghosthermes in the release report, she has not answered):** a level costs THREE times what it did, for the player and everyone (baked into `plant::DEFS`); other rulers build out of `BUILD_SHARE` = 0.03 of income (about a thirtieth), a labelled stand-in until they carry the player's other costs. Measured: 191 of 191 options bite; unplayed table 0 out of band (capital 15 / 52 / 29 / 24% of the map, 223k people at year 300); realms +0.05 built over the usual at year 160, +0.09 to +0.20 at 300. Lords almost never build (seldom short of anything) and their treasuries pile into the thousands.

**Bots, and a lesson:** over 48 worlds capital's Steward read 81 years mean first reign against 62 with rulers idle, which looked like item 294 coming back. Over 144 worlds it is 68 against 63 (Builder 74 against 69, Idle 40 against 37). A mean first reign over 48 worlds wanders by about ten years: read aims and reign lengths over 144 worlds (`playtest <mode> 144`, `BOTS=a,b`) before acting on a difference. Aims at 0.28.0: lords 5.75 / 8 / 12 (unchanged), capital 1.4 / 5 / 11.5, Directorate 1.2 / 2.25 / 3.0, councils 1.06 / 1.65 / 2.3.

**Left (later slices of 291):** per-realm levers, levies on goods, laws, acts, war upkeep (needs seat state moved onto the polity); then `BUILD_SHARE` goes. Lords' idle treasuries want something to buy.
