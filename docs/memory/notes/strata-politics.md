---
name: strata-politics
description: Strata storm 3b slice 4 (0.15.0, commit a47e3bb, 2026-12-01), politics that follow what you built: the three causes that want a law, strikes that empty buildings, constants, how it was sized and what it left for the balance pass
metadata:
  type: project
  modified: 2026-12-01T04:41:43.541Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Slice 4 of [strata-storm-3b](strata-storm-3b.md), shipped as 0.15.0 (commit a47e3bb). Ghosthermes's wish: success breeds its own threats. Route copied from Victoria 3 (her rule: in doubt copy Vic3 or CK3): what is built makes people, the people want a law, the way through is the law track. Applies only where buildings are counted (the player's realm), so the unplayed table is byte-identical.

**Rules (crates/sim/src/causes.rs, plant.rs, laws.rs, works.rs).**
- Three cause kinds: `Charter` (traders under the lords, wants law "trade_charter"), `Hours` (proletariat; "ten_hours" under capital, "thaw" under a Directorate), `Rotation` (commoners under the councils, "rotation"). `causes::law_wanted(kind, mode)`. Grievance = `built_over` (how far past the usual half housed) times how organised the class concerned is; zero once the law is in force.
- Conceding (answer 0) calls `Sim::propose` for the law: 40 treasury, one bill at a time. While its bill is on the table the cause does not climb and backs it (`causes_behind`, 0.15 x strength x (1 + rung), cap 0.6 a year).
- `Region::struck`: a strike takes `STRUCK` = 20% of housed hands out, a rising 45%, times strength, thinning after 12 months on the rung. Only `Kind::stops_work()` causes do it (bread, ease, peace and the three above; not school, road, trade).
- The middle's weight on a bill = 0.2 x (share / usual share), clamped 0.25 to 2.
- `TOWNS_ORGANISE`, `OFFICES_HARDEN` = 0.012 a year: traders under lords, cadre under councils/Directorate organise faster past the usual half.
- Councils' aims are now 1.08 / 2.0 / 2.6.

**How it was sized.** STRUCK began at 0.3 / 0.6: unanswered strikes ate a third of a building's gain and the Forge fell under the 10% bite line (the standing gate). At 0.2 / 0.45 they eat about a fifth; bite is 180 of 180, buildings 12 to 15% (Arsenal 25%). A school strike once idled 30% of hands for years, hence `stops_work` and the thinning.

**Bots at 0.15.0, first-reign years over 48 worlds, idle / steward / builder / squeeze:** lords 77/68/46/28; capital 35/72/66/17; Directorate 59/88/86/63; councils 52/85/84/46. Builders now carry 0.8 to 1.0 laws a reign (none before).

**Left for the balance pass (Claude's notes, backlog rows 241 to 245; not Ghosthermes's calls):** under the lords a builder reaches no aim at all (line 2.1x against an idle 5.7x; older than this slice); buildings bite thinly; a law cause can reach a rising before the player notices its petition; other realms raise no such causes; no way to promise a law for later.

**Tools:** `tests/politics.rs` (6 tests); `examples/jobs.rs` prints causes, struck, bill; browser script /tmp/claude-0/pol1.js `<era> <seed>` (session scratch, may be gone).
