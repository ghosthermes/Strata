---
name: strata-books
description: Strata 0.14.0 (storm 3b slice 3): the Books page and the levy-to-subsidy lever on every good that replaced the priority good; rules, constants, what the bots found
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Slice 3 of [strata-storm-3b](strata-storm-3b.md), shipped 2026-12-01 as 0.14.0 (commit d82187b).

**What it is.** A Books sub-tab on the realm page (in, out, what is promised, a year from now). On the Market page each of the eight goods has five buttons, hard levy to heavy subsidy (`Seat::hand`, `Sim::set_hand`, rules in `goods.rs`). It replaces the player's single free "priority good"; other realms keep theirs by the old code path, so the unplayed table is byte-identical.

**Rules settled (Claude's design, copying Victoria 3's taxes and subsidies).**
- Subsidy: treasury pays 6% / 14% of the value made (`SUBSIDY`); hands drawn as to a favoured good at strength 1 / 1.7 (`PUSH`); the realm gets what the good is for. Not paid, and no push, when the treasury is empty.
- Levy: 8% / 18% of what is made leaves the home market before trade (`TAKE`); the treasury sees half its value, a quarter under the lords (`LEVY_PAYS`, `LEVY_PAYS_LORDS`); the realm gets the opposite of what the good is for, as strongly.
- What each good is for: grain and fuel hunger; ore and tools output; cloth calm; arms the rulers' ranks against the ruled; luxuries the rulers' grip (and street resentment); data watching the ruled.
- Bends: a data levy frees the ruled 2.5 times as much (`BLIND`); an arms levy disarms the rulers first (`DISARM`); under the councils a luxuries levy raises unrest (austerity for all) while it keeps the cadre from a caste.
- Scale: the realm's take is about 50 to 100 a year; a hard levy on an average good brings about 13, on everything about 115 (half that under the lords); a heavy subsidy on an average good costs about 20, on grain about 60.

**Found by the bots (48 worlds), left for the balance pass:** levy-everything costs the reign everywhere but under the lords, where it is a second squeeze (line at nine times in 49 years). Levies on luxuries and data are cheap under capital and the councils (councils reach the third aim in 52% of worlds against a builder's 25%, at a higher toll), dear under the Directorate. Backlog rows 236 to 239.

**How to apply:** when tuning, keep every setting's bite well over 10% (the light arms and data levies were the thin ones: 18% and 16% now). The lords' aims were set before levies existed.
