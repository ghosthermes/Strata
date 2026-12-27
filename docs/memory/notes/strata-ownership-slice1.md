---
name: strata-ownership-slice1
description: Strata 0.35.0 (2026-12-01), ownership slice 1 (item 300): owner shares on every building, the rules chosen, what was measured, and what is left for slices 2 to 5
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.35.0 on 2026-12-01** (main 91cf452; artifact Version 94; engine stamp c3aac5dc). A record only: the unplayed table and save checksums equal 0.34.0. Plan and split: [strata-ownership](strata-ownership.md).

**What is in `owners.rs` (the build thread's file):**
- `N_OWNERS` 4 in the fixed order `STATE`, `CAPITAL`, `LANDED`, `WORKERS`. `Region.owners[g][k]`: shares of building g's levels, each row sums to 1.
- `founder(mode)`: lords LANDED, capital CAPITAL, Directorate STATE, councils and collapse WORKERS. The usual pace of building builds for the founder.
- A level a treasury pays for is STATE's, for the player and every ruler (`work_sites` in plant.rs).
- `may_own(mode, k)` + `Region::expropriate()`, run at every `count_plant`: lords suffer the estates and the crown; capital all but worker-held; a Directorate the state alone; councils the workers and the realm; collapse the workers. What is forbidden passes to the founder in the year the order changes.
- `own_change`: growth to the named owner; losses fall on private owners in proportion, then on the realm.
- `Region::owned()`: shares over all buildings of a region.

**Calls I made under copy Victoria 3 (told to the coordinator, not yet seen by Ghosthermes):** the order itself stands in for laws on who may own until slice 4; expropriation is at once, not gradual; capital takes nothing from the estates (that is where landlords come from); under councils the realm may hold what the commune raised or inherited from a Directorate.

**Measured** (6 worlds nobody plays, capitalist regions, realm / capital / estates): 2/34/64 at year 80, 4/54/42 at 160, 22/58/20 at 240, 43/44/13 at 300. Councils: realm 9% at 80, 43 to 49% later (plant inherited from a Directorate). Finding for slice 4: nobody sells, so capital keeps as realm plant what a Directorate took.

**Page:** `ownersLine` in game.html ("Held by..." with a slim bar): Build page per building over the realm, region Buildings page for the region and each building. `plant_json` rows end with the four shares; its fifth entry is the region's totals. Glossary key `owners`.

**Tool and tests:** `cargo run --release --example owners` (`SEEDS=n`); tests/owners.rs.

**Next:** the engine thread adds `Region.rent` and `Region.dividend[N_OWNERS]` (slice 2, item 301); the build thread shows them on the Books page and releases.
