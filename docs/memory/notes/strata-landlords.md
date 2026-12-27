---
name: strata-landlords
description: Strata 0.39.0 (2026-12-01, main 53c5eca): landlords and ground rent under capital as released; the trinity-formula decision, how the class is sized, the Books section, test fixes, traps and what is left
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.39.0 on 2026-12-01** (main 53c5eca; artifact Version 99; engine stamp 2af96aae). Ownership slice 2, item 301 ([strata-ownership](strata-ownership.md)).

**The rent rule** is the engine thread's (`triangles::ground_rent`, merged from their 9dca81d): differential plus absolute rent (`ABS_RENT` 0.05) on the farms, fuel works and mines the estates hold; it comes off capital's surplus. Not mine to change (thread-ownership (private note)).

**Decision made under her rules (strict Marxism, labels match mechanisms): the trinity formula.** Rent to the landowner, profit to capital. First tried Victoria 3's reading (the estates draw profit by the share of plant they hold): right after a change of order the estates hold 99% of the plant and capital's class starved. So `Region.dividend` = [drawn x realm's share, drawn x (1 - realm's share), rent, 0], drawn = profits x (1 - reinvest). I changed the engine thread's formula for that field and told them.

**The class** (`ClassKind::Landlords`, last variant, ruling role, capital's layout only, after Capital so `ruling()` still finds Capital):
- Size, set in `shape_jobs` each year: of the 2% who own, last year's rent / (drawn + rent) (`Region::rent_of_table`), at most `plant::LANDLORDS` 0.4 (so capital stays the larger: `set_mode` carries over the largest ruling class).
- Under `plant::LANDED_CLASS` 0.02 of the owners' table: class in name only (`history::LANDLORDS_FLOOR` 0.0002), `Region::has_landlords()` false, one table with capital, hidden from every page (filtered in web/lib.rs).
- Where a class: they eat the rent, capital eats drawn; incomes a head come out about equal. They are rich consumers. No causes, no laws yet (items 303, 304).

**Page:** `CLASSES[9]`, `ROLE_OF`, `RULING`, a face set; `ownersDrewHTML` under the Books (capital's seats only); frame `owners: [[drawn by owner], rent, output, regions with landlords, [share of buildings by owner]]`; glossary "ground rent", "landlords", "dividends". Browser check /tmp/claude-0/bal/rent39.js.

**Measured:** table 0 out of band (lords' unrest floor 0.04 on purpose, item 299 closed as explained). Unplayed capital's tools a head, years 160 to 240: 21.1 to 17.0. Capital's seats, 144 worlds: Idle 45, Steward 75, Builder 80, Conqueror 66 (+6.3 regions).

**New item 326:** what the realm's own buildings earn under capital stays at capital's table; pay it to the treasury (Victoria 3), with slice 3 (302). The Books page says so in words.

**Traps:**
- An income is never entered under 0.05 a head, and people are counted again after incomes: a test cannot equate "eaten" with "drawn".
- `r.rent` and `r.dividend` are not cleared when a region leaves capital.
- Tests that hung on one world's history broke three times this release. Fixed to read several worlds: plant.rs own-account (means over paired forks, `seated_in(seed, …)`), the queue test (clears the seat's queue), politics.rs `until_cause` (`seated_from`), two in peace.rs, the zealot test in causes.rs. Write new tests that way.
