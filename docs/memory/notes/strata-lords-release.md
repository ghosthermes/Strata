---
name: strata-lords-release
description: Strata 0.36.0 (2026-12-01, main 87f4030): the lords' order on the contradiction engine as released; what the build thread added (lords_end, Risk.lords, aims reset, name buttons, works in the queue), bot spread, traps
metadata:
  type: project
  modified: 2026-12-01T20:19:17.673Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.36.0 on 2026-12-01** (main 87f4030; artifact Version 95; engine stamp f26ec5fd). Merged the engine thread's branch at e51f59a (lords on triangles by default: `triangles::lords_balance`, `LORDS_TIGHTEN 0.5`, `LORDS_GIVE_WAY 1.0`, `Triangles::bound`). Rule that decided the release: Ghosthermes's second gate, answer 1 (gate-2 (private note)).

**What the build thread added:**
- `history.rs` `Sim::lords_end(i, year) -> (balance, Option<Option<Mode>>)`: the ending rule in one place, called by `crisis()` and `risk()`. `Risk.lords: Option<(balance, ending 1 tighten / 2 give ground / 3 landlords to capital / 4 gives way, bound)>`; the page's risk box says it in words (glossary "balance of class power", "bound villages").
- Aims for a lords' seat reset: `player::aim_tiers` Tributary/Collapsed `[4.75, 7.6, 12.0]` (Idle reached the first aim 27% after the switch, 49% now). `tests/seat.rs` reads the tier, not a number.
- From play notes of that hour: the name of a building or work is the button (`nameBtn`, cost in the tooltip), works rising show in the Construction queue.
- Table re-pinned with 1 figure out of band on purpose: lords' unrest too low late (item 299). Band not widened.

**Bots (144 worlds, mean first reign, lords' seat):** Idle 54 (median 25), Steward 98, Builder 46, Squeeze 58. Engine thread's spread: Reform 72, Rescue 65, Patron 64, Warlord 59, Conqueror 90, Sumptuary 33, Levier 11. Levier falling at year 11 is for Ghosthermes's taste: not yet put to her.

**Traps:** `rich(t)` escapes inline tooltip markup: use glossary keys or ALIAS so it auto-links. A glossary key that is a common word links every use of it on the page.

**Next with the engine thread:** rent rule plus a landlord class under capital (item 301, [strata-ownership](strata-ownership.md)). They rebase onto main when told the commit.
