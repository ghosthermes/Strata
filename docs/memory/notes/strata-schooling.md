---
name: strata-schooling
description: Strata 0.34.0 (2026-12-01), items 306 and 307: the Lamp Societies want a schooling law (six laws, two rival answers per order), works on the Build page, a new seat's ruling class opens settled; rules, figures and traps
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.34.0 on 2026-12-01** (main 78afef1; artifact Version 93; engine stamp 1e30d904).

The ask: a Lamp Society wanted a commune to build a school, but the build menu had no schools. It should press for an education law instead, as in Victoria 3. Rule taken from it: no cause may ask for something the player cannot do. Rules that decided the build: copy Victoria 3, controls live where the thing is, in media res, the 15% rule.

**What it does:**
- `causes::law_wanted(Kind::School,..)`: `common_schools` (capital), `cadre_schools` (Directorate), `open_schools` (councils). Effect `school` is a marker; `laws::schools_by_law` begins a school in every ruled region without one, at passing and each year. Under the lords nobody asks.
- `causes::wide_at(kind, i)`: School is a realm-wide movement ("The Lamp Societies") only where `ruled(i)`. Making it wide everywhere moved the unplayed table. A labelled difference, to close with item 305 (movements-vic3 (private note)).
- Rival answers after Victoria 3's private schools: `fee_schools`, `institutes`, `bench_schools`: `tools +0.16` at passing and effect `bench +0.01` (tools 1% a year faster while it stands, in `standing_laws`). They do not answer the Lamp Societies.
- Build page: "Works of your realm" (`build.works` in the frame; buttons `data-build` + `data-at`).
- Item 307: `player::settled(mode)` 0.80 / 0.72 / 0.72 / 0.89 (lords, capital, Directorate, councils), applied in `take_seat`.

**Measured:** bite 62 / 78 / 38% (schools laws, causes risen) and 19 / 23 / 21% (rivals, tools). Table equals pin. 144 worlds, mean first reign Idle / Steward / Builder / Reform: lords 68 / 88 / 52 / 93, capital 45 / 74 / 81 / 64, Directorate 55 / 88 / 92 / 85, councils 48 / 71 / 89 / 58. Item 307 on the engine branch (lords switched, 24 worlds): Steward 87 to 100, Reform 17 to 33, Rescue 10 to 18; Levier 10 to 11 and Patron 13 to 13 still fall early.

**Traps found:**
- The test `every_question_has_more_than_one_answer` (tests/seat.rs): a new law group needs two answers per order.
- The bite check compares 5 years after a law: a yearly rate alone shows 3 to 6%.
- A Realm sub-page is chosen by its h3 title (`SUBS_DEF` in game.html): a new block with an unmatched title lands on Overview, hidden.
- New laws go at the end of laws.txt (saves name laws by place).
