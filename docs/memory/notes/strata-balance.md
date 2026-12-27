---
name: strata-balance
description: How Strata balance is tested fast (table, bots, bite, sweep, questions), where the game stood at 0.15.1, and how the backlog sheet is laid out
metadata:
  type: project
  modified: 2026-12-01T00:45:21.430Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

See process-gates (private note) for storms and the push gate, [strata-storm-3a](strata-storm-3a.md) for what the Consequence storm built, pacing (private note) for the storyteller, [strata-council-troubles](strata-council-troubles.md).

**How to test.** In /home/user/strata:
- `cargo run --release --example table`: 8 unplayed worlds, 300 years, 2 seconds. Unplayed, so a seat-only change must leave it byte-identical (keep a copy and `cmp`). Bands are Claude's proposal, not confirmed by Ghosthermes.
- `cargo run --release --example playtest all 48` (or `<mode> 192`): bots from shared histories, 2.5 minutes. `AIMS=1` adds how far lines rise, aims reached and the legacy ledger; `WHY=1`, `LOST=1`, `FELL=1`, `TREAS=...`. Read the MEAN first reign, not the median (the median sits on the 100-year cap). Figures shift about 10 between sets of 48 worlds: use 192 to judge one order.
- `cargo run --release --example bite`: every option's movement (paired forks, `bite.rs`). Give effects margins well over 10%; tiny engine changes move results about 3 points. Each dilemma option is compared with the LAST option, seeded unasked in the capital, so every option needs regional effects of about 0.1.
- `cargo run --release --example sweep <mode> <lever 0..2> [worlds]`: one lever through its five settings (unrest, hunger, line at 2 and 5 years, first reign).
- `cargo run --release --example questions [worlds]` (`BUDGET=off`, `KINDS=1`): questions per decade, reeling, blows, and how often each dilemma is asked.
- To find what a suspect rule is worth, switch it off in the data, rerun the bot at 192 worlds, put it back. (This is how the free wartime strike ban was caught: 62 years with it, 53 without.)
- A milestone's closing balance pass (formerly a storm's wrap-up) needs the table in band AND the milestone's open backlog items worked through.

**State at 0.15.1 (commit 7a15e88, 2026-12-01; storm 3b closed).** Tests pass, bite 180 of 180, table unchanged since 0.7.x, 48 checksums agree, four worlds replay. First-reign means over 48 worlds, idle / steward / builder / squeeze: lords 77/68/46/28; capital 35/72/66/17; Directorate 59/88/86/63; councils 52/85/84/46. Bots Levier / Sumptuary / Patron: lords 48/46/51; capital 72/80/73; Directorate 35/60/83; councils 46/89/87. `YEARS=200` plays past the cap. `BOTS=Builder,Patron` plays only those; examples `jobs` (one seat housed against usual) and `books` (the treasury by heading, `HAND=-2` on every good). Storm progress: [strata-storm-3b](strata-storm-3b.md), [strata-books](strata-books.md), [strata-politics](strata-politics.md), [strata-storm-3b-close](strata-storm-3b-close.md).

**Releases.** 0.1.0 = commit 65d5fea, not tagged: tag once Ghosthermes has played and approved. Version rule: middle number per feature push, last for fixes. 0.11.0 c1a662b, 0.12.0 df04e25, 0.13.0 a3dce88, 0.14.0 d82187b, 0.15.0 a47e3bb, 0.15.1 7a15e88.

**Backlog:** layout, milestones and how to edit the sheet are in process (private note) (storm labels are retired; "row N" in older notes means item N).
