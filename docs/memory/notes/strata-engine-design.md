---
name: strata-engine-design
description: Ghosthermes's decisions on the contradiction-engine design draft (2026-12-01): triangle shape, value, rupture, councils, player reach, order of work
metadata:
  type: project
  modified: 2026-12-01T08:27:53.171Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Design doc: (private design page). Background: [strata-rotors](strata-rotors.md).

Ghosthermes's answers, 2026-12-01:
- Triangle = two aspects and a mediation. RULE: where a modelling choice and Marx disagree, follow Marx.
- Value: as true as possible without significant lag.
- Layer 2 (forces vs relations per order): DECIDED on a card 2026-12-01: "Idle forces, through the rising class": plant left idle by the relations is the fetter (aspect), the class working the new forces carries the struggle (mediation).
- Councils: best theory, best evidence; gut order Marx/Engels, Lenin/Mao, Stalin/Trotsky; world conditions pick.
- Player reach: Victoria 3's approach: influence beyond historical materialism allowed only a little, as a reward or to let events complete.
- Order: triangles first, then the ledger.
- APPROVED as a whole by Ghosthermes 2026-12-01 (on a card, all nine points as recommended). Also settled: choices act on material things, never push unrest or clarity directly (no new direct mood effects); fixed class tables stay for now, classes from ownership with wealth beside income are an engine goal; the rate of profit must fall; only antagonistic triangles rupture (revisit after the toy). First step: capital's surplus triangle as a standalone toy, no game code touched. Layer 2 per-order capacity rule still goes to her before game code.

- Build progress, bars and measurements: [strata-engine-progress](strata-engine-progress.md).

Second gate, Ghosthermes 2026-12-01, engine parts: lords released on triangles (calm villages = item 299); only antagonistic triangles break orders; capital cycle ~10 yrs settled; RENT IS ITS OWN (non-antagonistic) TRIANGLE with landlords as a class, alongside ownership items 300-304 (build thread: owner shares Region.owners [state, capital, landed, workers] per plant kind, pools, privatise; engine: rent rule differential + absolute, r.rent and r.dividend[owner] from produce(), lords into landlords on English road); rent only a deduction; vanguard split named as clarity x organisation; "enough" = custom in every order (mine: necessary/keep_custom, own change after lords build); commune legacy counts people not land, revolutions test per kind (build thread's).

- General law of accumulation (item 302 blocker) DRAFTED 2026-12-02 in the design doc, last section: productivity index r.prod rises with deepening (invest - pooled), replaces Goodwin alpha; buildings need HANDS/prod (build thread's plant.rs); induced mechanisation when wages above custom. Capital only. APPROVED by Ghosthermes 2026-12-02. BUILT 0cecf6e (branch 78e63aa on 0.51.0), handed to build thread to ship with pools (302): SIGMA 0.5, MECH 2, Region.prod/prod_growth, Region::hands_per(), STRATA_LAW=off. SHIPPED as 0.53.0 (8576e9b) with pools. Effects: capital seats harder (Steward 79 to 68, second aim 35% to 13%; aims retune = item 304); housing all lowers workers org (reserve army).
- "Enough" social element (custom x (1 + gamma x gap)): Ghosthermes chose 2026-12-02 to build it behind a switch, OFF by default, measure table + all four orders' seat bots, bring her figures; on only with her word.
- Social element BUILT a9d85c3, off (STRATA_SOCIAL=on): outside capital enough = 0.7 x output pc x (1 + 0.25 x gap since custom); capital keeps custom. Custom-based readings failed again. Bots mild (lords Idle median 41->22, Directorate Sumptuary 70->62); table 2 out (Directorate late hunger pin). Ghosthermes chose Turn it on as measured 2026-12-02; ON by default in e483026 (STRATA_SOCIAL=off), handed for release 2026-12-03.
- Export of capital (item 40, doc section "Export of capital"): APPROVED by Ghosthermes on a card 2026-12-02. Build thread: Region.abroad + owned_abroad(), rights, sites; engine half BUILT f6803fb (EXPORT_SHARE 0.5, ENCLAVE_DRAW 0.2, ARISTOCRACY 0.2, STRATA_EXPORT=old). FINDING: v0 flow created capital from nothing; retired, late capital tools a head 63 -> ~7-10, late capital hunger 0.33, cycle 7.0. FIX 6121ed5: output a head x prod^PROD_YIELD under capital, gain to profit (wage share / yf, relative surplus value); PROD_YIELD 0.15, MECH_CAP 1.6: all in band, cycle 9.1, late tools ~8 (0.2 gives 11 but cycle 13.8). RELEASED 0.65.0 (df78a12, 2026-12-03). Ore-shortage hold tried and reverted (build thread kept early hunger floor).
