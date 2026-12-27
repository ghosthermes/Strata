---
name: strata-storm-3b
description: Strata storm 3b "Buildings and jobs" (approved 2026-11-30): the four slices, all shipped (0.12.0 buildings, 0.13.0 jobs by class, 0.14.0 the books, 0.15.0 politics), the design rules settled and the balance pass that is left
metadata:
  type: project
  modified: 2026-12-01T02:39:30.779Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Approved by Ghosthermes on a decision card 2026-11-30, so that most of the play is buildings, jobs, economy and politics (play-room (private note)). Standing rule applied throughout: in doubt, copy Victoria 3 or Crusader Kings 3.

**Slices as put to her:** (1) buildings you raise through a construction queue; (2) jobs by class in each building, people moving between them; (3) the books: a budget and market page with goods levers; (4) politics that follow what you built, so success breeds its own threats; then a balance and polish pass over the "3b Economy" backlog rows. Old saves break.

**Slice 1, buildings (0.12.0, `crates/sim/src/plant.rs`).**
- One building per good (farm, fuel works, mine, weaving mill, forge, arsenal, atelier, archive). A level houses 100 hands. Hands at home yield 0.6, in a building 1.4 (half housed = exactly the old 1.0).
- Counted only in the player's realm (`Region::counted`); everywhere else half of each trade is taken as housed, so the unplayed balance table stays byte-identical.
- The realm keeps up "the usual pace" (half housed) by itself each year; the player's orders go beyond it. Without this an idle lords' seat fell in 26 years instead of 70.
- Queue: `Seat::sites`, 2 sites at once, up to 30 orders, paid weekly, draws tools/ore/fuel. Hands are pulled toward buildings with room (`PULL = 2`). Arsenals: army up to +40%. Forges: tools up to +1.2% a year.
- Economy of scale was tried and dropped (an idle seat came out better off than an uncounted region). Aims reset for buildings (see `aim_tiers`; lords unchanged).
- Bots `Builder` and `IdleBuilder`. Under the lords building shortens the reign (paid from the hoard, speeds the tools that end their order). Left as the contradiction it is.

**Slice 2, jobs by class (0.13.0, commit a3dce88, `Region::shape_jobs` in plant.rs).**
- Vic3 gives each building professions; here the building moves the class shares, because classes are whole distributions. `built_over` = distance from the usual half housed (-1 to 1).
- Capital: petty owners 12% toward 3% (`OWN_ACCOUNT` 0.75), the rest live by a wage. Lords: traders 6% toward 10.5% with trades other than farming, and take more. Councils and Directorate: cadre up to half again (`OFFICES` 0.5). Empty room hires the unwaged (`HIRING` 0.6). The exploited organise up to 0.6% a year faster fully housed (`GATHERED`).
- Fixed: a change of order at the seat lost every ordered building (region now stays counted while in the player's polity).
- Measured, rules on against off (builder bots, 48 worlds): line gains about a tenth less a year; reigns unchanged except lords (42 against 47). So the class shifts are visible but breed no threat yet: that is slice 4's job.
- Aims moved: Directorate third 3.4, councils second 1.8.
- Page: "Who works how" on a region's Buildings page.

**Slice 3, the books (0.14.0, commit d82187b):** see [strata-books](strata-books.md).

**Slice 4, politics that follow what you built (0.15.0, commit a47e3bb):** see [strata-politics](strata-politics.md). **Closed at 0.15.1** with a balance pass: [strata-storm-3b-close](strata-storm-3b-close.md).

**Left for the balance pass (Claude's notes, not yet Ghosthermes's calls):** other realms build only at the usual pace and neither levy nor meet the new politics (letting them moves the table); buildings bite at only 12 to 15%; under the lords a builder reaches no aim.

**How to apply:** each slice ships as its own version with gates and something for Ghosthermes to try. Do not polish wording (language storm is late) or the look (theme storm).
