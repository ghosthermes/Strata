---
name: strata-movements
description: Strata 0.31.0 (2026-12-01), item 261 engine half: a movement is one body in every realm (any region joins, one ladder led from the front, rulers' reach thins); what was tried and dropped, figures, what is not built
metadata:
  type: project
  modified: 2026-12-01T15:57:43.882Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.31.0 on 2026-12-01** (main a3443e6; artifact Version 90; engine stamp 854931ce). Follows 0.30.2 ([strata-0-30-2](strata-0-30-2.md)); part of M4 ([strata-m4](strata-m4.md)). The page half was 0.23.0 ([strata-m2](strata-m2.md)).

**Which rule decided it:** item 261 (causes become Victoria 3's movements), when in doubt copy Victoria 3, and success should breed its own threats (a wide realm is harder to hold). No new direct mood effect (item 289): only rungs move.

**The rule (crates/sim/src/causes.rs):**
- `Kind::wide()`: Ease, FreeTrade, Protection, Peace, Charter, Hours, Rotation. Their causes in one realm are chapters of one movement (`Sim::body(polity, kind)`). Bread, School, Road stay local. A chapter is still a `Cause` in a region with its own grievance, strength and leader.
- Joining: a chapter with strength `JOIN` 0.25, at any rung, founds a chapter every six months in the region of its realm where the grievance is sharpest (0.7 of the line), next door or not. Across borders: as before (from a strike that holds, to a neighbour).
- One ladder (`bodies_month`, called in `causes_month` before spreads): movement rung = highest chapter (`body_rung`). A chapter at that rung climbs by the lone-cause rule (`CLIMB` 0.35 / 0.70, six months on rung). A chapter behind comes out at `FOLLOW` (half the bar), a rung at a time (`follows`). A chapter with `rest` > 0 or its law tabled sits out (`stands`). One chapter alone behaves exactly as before.
- `causes_year`: a ruler nobody plays answers a strike with chance 1/max(2, n), n = places out in the realm (was a flat 1 in 2). The player's answers are not thinned (kept in sight under item 291).
- Page: chapter rows carry c[22] (movement rung) and c[23] (1 "coming out", 2 "sitting out"); glossary "movement" gives the rule.

**Tried and dropped:** pooled turnout (movement climbs when people-weighted strength of all chapters passes the bar). Every region that joined weakened the movement.

**Measured:** table 0 out of band; largest realm 7 to 9 of 24 from year 160 (10 before); Directorate 47% in 240 to 300. Without the thinning, lords' median unrest in 80 to 160 read 0.07 at 21% of the map (out of band): lords broke each follower while weak. Reordering alone (both rules off) moves order shares by about 5 points: read small table shifts as noise. Bots over 144 worlds, Idle / Steward / Builder mean first reign: lords 68 / 87 / 53, capital 39 / 67 / 81, Directorate 58 / 92 / 94, councils 44 / 66 / 79 (councils' Steward was 78). 191 of 191 bite; Atelier reads 10%, the next to flip (item 295).

**Test:** `a_movement_is_one_body_across_its_realm` in tests/politics.rs.

**Not built:** a movement has no leader, treasury or strength of its own; support on the page is the sum of chapters.
