---
name: strata-government-tiers
description: Item 930 tiers of government (Drumian): design doc, status, measures
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Design doc (Claude Doc, 24 Dec 2026): (private design page). Thread "Design government tiers for Drumian". APPROVED by Ghosthermes on a card, 2026-12-24.

STATUS: ALL FOUR SLICES ON MAIN, 25 Dec: PRs 246 (1, 2), 254 (3, the law), 255 (4, lasting charters, question `two_powers`, figure tier_charter; merge 3efd577d). Ten 0.202.0 games replay exactly, so no legacy file is needed. Nothing left off main. Icons are still missing for the Directorate's law groups "Courts and police", "The plant", "The cadre's share".

- Slice 3 figures: tier_law 1, tier_held_org 0.05. Appointed prefects' ledger stance at 0.8 made five capitalist realms in six pass it; 0.7 holds. `topped 40 150` with slice 4: Directorate usual 86, Security 71, every lever 66; councils (slice 3) 68, 43, 53.
- Bite reads the kept share alone as thin (2 to 9%), so six of the eight laws carry effects on plant, capacity and organisation too.
- Page tests: run at most two at a time on a 4-core container, or they time out. tools/page/view.js picks a random world and fails here and there.

- Figures on the balance sheet: tier_keeps 1, tier_org 0.25, tier_defies 0.4, tier_force 0.5, tier_hold 0.08; all nought = old worlds exactly (JOINED), so no legacy file.
- tier_org above 0.25 lets starving councils outlast the usual levers, undoing 1005. Always check with `topped 40 150` (mean reign, years): councils usual 70, Plan investment at top 41, every lever 68 (close; 40 worlds move about 10% by chance); Directorate usual 89, Security at top 69, every lever 57.
- Options strengthened because the bite gate read them thin: closed_borders_tools -0.36, binding_plan_tools 0.18 (new figure), arrivals_work_wage -0.04.
- LESSON: any change that moves worlds breaks page tests pinned to a world and seat (market, dealbutton, calmseat, icons, sky and others). Repoint the seat, keep the assertion.
- The alert for a ruled local body waits for a later slice. First slice of 545 (Provinces box) is already in the game.

Design: provincial government in each region outside the seat, local body in every region. One new figure, "kept at home" (share of the take that stays; law share + 0.6 x (holders' organisation - centre's reach), 2-50%). One new law group "Who runs the localities": custom 15%, held from the centre 5%, let go 30%, two answers in each of four orders. The rising's charter becomes lasting. Ruled class can hold a local body. Slices: 1 read-out, 2 effects, 3 law (bite 15% each), 4 charter + a two-powers question (first to drop).

Why not a vote per province: measured on 16 unplayed worlds, a province's own classes reject a law the realm backs only 2% (capital), 8% (councils), 0% (Directorate) of the time. 76% of capitalist realms have one region, so the local tier has to exist in the seat too.

Local seats = clout_in with property and means halved. Quarter weight made ruled majorities too common (39% capital, 80% Directorate); half gives 2% and 22%. Pull weight 0.3 left the figure too still, hence 0.6.

Measuring examples kept in (project files) (tiers.rs, tiers2.rs): copy into crates/sim/examples/ to run, about 40-60 s each; do not commit. slice2/s2.bundle there is superseded by PR 246.
