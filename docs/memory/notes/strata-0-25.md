---
name: strata-0-25
description: Strata 0.25.0 (2026-12-01, 497e054): capital's new base landed from the engine thread; what the build thread retuned on top, where the pinned table lives now, and the two open balance findings (items 294, 295)
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Strata 0.25.0, commit 497e054 on main, engine stamp 2cf4ffd2, published as version 81 of the playable build. The coordinator cleared it under Ghosthermes's message of 2026-12-01 (decisions-delegated (private note)). Who owns which files: thread-ownership (private note).

**What landed from the engine thread** (`crates/sim/src/triangles.rs`, hooks in `produce` and `crisis`): under capital only, accumulation out of surplus with a capital-output ratio that rises with plant; "enough" as the working class's custom (25-year real income, times 0.85); crises write capital's book value down. The five triangles are read into `Region::tri` and act on nothing: crises still come from summed strain. `STRATA_KEEN=1` restores the old rules in native runs (checked: the old table byte for byte).

**What the build thread did on top:**
- Pension retune (`causes.rs`): `BOUGHT_HEADLESS` 12 months, `BOUGHT_REST` 18 months (a bought cause cannot climb). Buy off moved risings 4% on the new base, now 20%. A longer leaderless spell alone did nothing: leaderless causes still climb.
- Capital's aim tiers 2, 5, 28 (were 1.5, 5, 12) in `aim_tiers` (`player.rs`), by the documented rule (idle reaches the first in about half of worlds, a steward the second in two thirds, a builder the third in a quarter).
- Two tests in `tests/seat.rs` made to ask the rule (an estate may already stand).
- The pinned unplayed table is now in the repo: `tools/table-pinned.txt`. An unplayed change must leave `cargo run --release --example table` equal to it.
- `WHY=1` on the bite example prints every outcome with and without an option.

**Open findings (backlog, M4):**
- Item 294: patient rule under capital is very safe. Mean first reign over 48 worlds: Builder 66 to 90, Sumptuary 80 to 94, Patron 73 to 94; Idle 37, Squeeze 22, Rescue 54 to 35, Conqueror 70 to 55. A builder's line rises about twentyfold. Ghosthermes's rule that success should breed its own threats is not met there yet.
- Item 295: five capital options bite at 10 to 12% (levy on data, the dividend answer, Archive, Right to combine, tariff stance).

**Next:** M4 item 291, every realm on the player's rules. It needs `produce()` and `year_end`: message the engine thread before touching `produce()`.
