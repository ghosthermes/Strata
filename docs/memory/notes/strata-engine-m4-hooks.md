---
name: strata-engine-m4-hooks
description: Engine thread's M4 hooks for the build thread (items 228, 276, 216), released in Strata 0.68.0 on 2026-12-03, and the open layoffs item 341
metadata:
  type: project
  modified: 2026-12-03T10:38:14.186Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

On 2026-12-03 the build thread asked the engine thread for three M4 hooks. The engine thread took all three. Released as Strata 0.68.0 (main ddb6c5e).
- Item 228, the councils' shorter day. Region::hours = triangles::councils_day = method_lift^-DAY (DAY 0.5) under the councils, 1 elsewhere. Half of a better method's gain is taken as free time (Capital III ch. 48); under capital the gain is relative surplus value instead. STRATA_DAY=off keeps the old day. Seat free time = 1.1 - lever × hours. The build thread added plant::PUMP 0.35 for powered ore so the Mine bites. What is left of 228 (per-building methods, economy of scale) is the build thread's.
- Item 276, who hands over the take. Region::take_by holds the shares of the treasury inflow by class (Victoria 3's who-pays). Display only; shown on the class cards. Done.
- Item 216, capital's lean years. Measured and closed with no change: 5 to 7% of late capital regions are pinned at the hunger ceiling, in band. Lean years come from crowded land, a falling wage share and a custom "enough" that does not follow output down, not from unemployment. Probes: examples/lean.rs and examples/reserve.rs.
- Open: item 341. Unemployment moves only thinly with the wage cycle, so the reserve army shows as wage cuts rather than layoffs. This changes the wage rotor, so it needs a design Ghosthermes approves before any code. See [strata-engine-design](strata-engine-design.md) and [strata-m4](strata-m4.md).
