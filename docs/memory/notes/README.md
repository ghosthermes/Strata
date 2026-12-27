# Working notes

These are working notes, not settled design. Claude wrote them while the game was being built, in November and
December 2026, and much of it was still being learned. Parts are out of date, and parts were tried and dropped.

Where a note differs from the code, trust the code. After that trust `docs/memory/decisions.md`,
`docs/HOW-IT-WORKS.md` and `CHANGELOG.md`.

Quotes and private links are taken out. "(private note)" and "(private design page)" mark something that is not
published here. "Her" in a note is sometimes the player and sometimes Ghosthermes. Paths under `/tmp` are gone.

## The 47 notes

- [strata-0-25](strata-0-25.md): Strata 0.25.0 (2026-12-01, 497e054): capital's new base landed from the engine thread; what the build thread retuned on top, where the pinned table lives now, and the two open balance findings (items 294, 295)
- [strata-0-27](strata-0-27.md): Strata 0.27.0 and 0.27.1 (2026-12-01): capital's crises switched from strain sums to the contradiction triangles; what was released, how the page reads it, measured figures, and what is still on the old rule
- [strata-0-29](strata-0-29.md): Strata 0.29.0 (2026-12-01): the engine thread's "investment follows sales" released; why the Atelier and Archive got effects of their own; the bite check now samples sixteen worlds; and 0.30.0 (item 296: organisation reads how many are gathered in works, the taper on)
- [strata-0-30-2](strata-0-30-2.md): Strata 0.30.2 (2026-12-01), item 217 (year one is no longer a famine: the world opens with a year of trade behind it), the Archive and Mine retunes it forced, and the standing weakness of thin bites (item 295)
- [strata-305-plan](strata-305-plan.md): Plan for Strata item 305 (Victoria 3 movements, ideologies, laws): four slices, clout formula, creeds by clarity, keep-the-law and owners' movements, the bloc; doc link
- [strata-alarm](strata-alarm.md): Strata 0.40.0 (2026-12-01, main df2aa00), item 325: alarm, encirclement that grows with a commune's success; the rule, constants, what was measured, what is kept different, tools, and what the engine thread still owes
- [strata-balance](strata-balance.md): How Strata balance is tested fast (table, bots, bite, sweep, questions), where the game stood at 0.15.1, and how the backlog sheet is laid out
- [strata-books](strata-books.md): Strata 0.14.0 (storm 3b slice 3): the Books page and the levy-to-subsidy lever on every good that replaced the priority good; rules, constants, what the bots found
- [strata-council-troubles](strata-council-troubles.md): What should trouble a council (communal) realm in Strata, and in what order (decided 2026-11-29)
- [strata-engine-design](strata-engine-design.md): Ghosthermes's decisions on the contradiction-engine design draft (2026-12-01): triangle shape, value, rupture, councils, player reach, order of work
- [strata-engine-faults](strata-engine-faults.md): Engine faults 1000-1007 (24 Dec playtest): what shipped, held, measured
- [strata-engine-m4-hooks](strata-engine-m4-hooks.md): Engine thread's M4 hooks for the build thread (items 228, 276, 216), released in Strata 0.68.0 on 2026-12-03, and the open layoffs item 341
- [strata-engine-progress](strata-engine-progress.md): Contradiction engine build log (2026-12-01): toy, shadow, bars, capital base fixes released in 0.25.0, the other orders, switch-over plan status
- [strata-five-systems](strata-five-systems.md): Design of the five 1.0 systems from migration Part 2 (enclosure, births/deaths, rent, skills, press)
- [strata-gen4](strata-gen4.md): Generator 4 (0.104.0): the 60-region world on craton continents; costs, tests, traps
- [strata-government-tiers](strata-government-tiers.md): Item 930 tiers of government (Drumian): design doc, status, measures
- [strata-hand](strata-hand.md): Strata 0.32.0 (2026-12-01), item 238: every ruler lays the player's hand on goods at the player's price; why it changes nothing yet, what makes it bite, and the tests it broke
- [strata-landlords](strata-landlords.md): Strata 0.39.0 (2026-12-01, main 53c5eca): landlords and ground rent under capital as released; the trinity-formula decision, how the class is sized, the Books section, test fixes, traps and what is left
- [strata-lords-release](strata-lords-release.md): Strata 0.36.0 (2026-12-01, main 87f4030): the lords' order on the contradiction engine as released; what the build thread added (lords_end, Risk.lords, aims reset, name buttons, works in the queue), bot spread, traps
- [strata-m2](strata-m2.md): Strata milestone M2 "Windows and events" (opened 2026-11-30 on Ghosthermes's card): slices 0.18.0 event windows, 0.19.0 laws by question, 0.20.0 class cards, 0.21.0 War page, 0.22 choices that can fail, 0.23.0 Movements page, 0.24.0 closing balance pass (giving in); what is left
- [strata-m3-map](strata-m3-map.md): M3's map items (91 goods, 133 chart style, 63 moving features, 364 strata presets): what shipped, numbers, next
- [strata-m4](strata-m4.md): Strata milestone M4 "The world's economy": item 291 (every realm on the player's rules), 0.26.0 and 0.28.0 shipped on 2026-12-01, what they found, what is still seat-only, and what comes next
- [strata-m8-ground](strata-m8-ground.md): The world map as milestone M8 The Ground, its items, design gate and the revised roadmap order
- [strata-m8-slice3](strata-m8-slice3.md): M8 slice 3 (0.99.0): the ground's economy (land.rs), generator 3, the re-pin and what it left
- [strata-m8-slice4](strata-m8-slice4.md): M8 slice 4, the living map (0.100.0 on): day and night, towns, armies; what each step left and what is next
- [strata-migration](strata-migration.md): Migration design (item 418) and the 1.0 missing-systems review: doc, what it proposes, her answers
- [strata-movements](strata-movements.md): Strata 0.31.0 (2026-12-01), item 261 engine half: a movement is one body in every realm (any region joins, one ladder led from the front, rulers' reach thins); what was tried and dropped, figures, what is not built
- [strata-multi-core](strata-multi-core.md): Multi-core design (items 869-879, 24 Dec): the proposal, steps, why no engine threads, approval state
- [strata-ownership-slice1](strata-ownership-slice1.md): Strata 0.35.0 (2026-12-01), ownership slice 1 (item 300): owner shares on every building, the rules chosen, what was measured, and what is left for slices 2 to 5
- [strata-ownership](strata-ownership.md): Landlords, rent and ownership of buildings in Strata (copy Victoria 3: estates, financial districts, workers invest; polity-built is nationalised); the slices planned and the split with the engine thread
- [strata-peace-table](strata-peace-table.md): Strata peace table (item 311): slice 1 in 0.38.0 (humble, pay, province), slice 2 in 0.41.0 (subject realms, annexation, who signs a white peace); rules, measured findings, what is left, traps
- [strata-politics](strata-politics.md): Strata storm 3b slice 4 (0.15.0, commit a47e3bb, 2026-12-01), politics that follow what you built: the three causes that want a law, strikes that empty buildings, constants, how it was sized and what it left for the balance pass
- [strata-rotors](strata-rotors.md): What Strata's rotors really do in code (a gauge, not the motor), Ghosthermes's design intent, and the audit's open recommendations (2026-12-01)
- [strata-rulers](strata-rulers.md): Strata 0.28.0 (2026-12-01), item 291 second half first slice (every ruler keeps a treasury, pays for works, orders buildings) and item 297 (a level of building costs three times); what was measured, the design chosen, what is a stand-in, and what is left
- [strata-schooling](strata-schooling.md): Strata 0.34.0 (2026-12-01), items 306 and 307: the Lamp Societies want a schooling law (six laws, two rival answers per order), works on the Build page, a new seat's ruling class opens settled; rules, figures and traps
- [strata-sim-model](strata-sim-model.md): Strata's simulation design as argued with Ghosthermes on 2026-11-29: pops, sub-classes, rotors, heuristics, scriptlets
- [strata-speed-design](strata-speed-design.md): Two-phase speed design (items 890-899, 23 Dec): map held on the card, steps, targets, approval state
- [strata-storm-3a](strata-storm-3a.md): What Strata's storm 3a "Consequence, core" built (0.8.0 to 0.10.1, closed 2026-11-30), the rules it set and what it found
- [strata-storm-3b-close](strata-storm-3b-close.md): How Strata storm 3b "Buildings and jobs" closed at 0.15.1 (commit 7a15e88, 2026-12-01): what the balance pass changed (lords' estate, a price on the luxuries levy), what it measured and left, and what is carried over
- [strata-storm-3b](strata-storm-3b.md): Strata storm 3b "Buildings and jobs" (approved 2026-11-30): the four slices, all shipped (0.12.0 buildings, 0.13.0 jobs by class, 0.14.0 the books, 0.15.0 politics), the design rules settled and the balance pass that is left
- [strata-superstructure](strata-superstructure.md): Superstructural agency design thread (from 2026-12-06): doc, core idea, status, decisions
- [strata-terrain-gen6](strata-terrain-gen6.md): Thread "Improve Strata's terrain generation" (23 Dec): diagnosis, generator 6 prototype, state
- [strata-trades](strata-trades.md): Trades and their tempers design (Vic3 jobs->class->politics), doc, gates, slices
- [strata-war-cost](strata-war-cost.md): Strata 0.37.0 (2026-12-01, main e9226cf): war costs by its own dynamics (no fee, call-up, reserves), declare from another realm, lost presses fixed, peace always names a province; what was measured, what is left (items 310, 311), traps
- [strata-war-design](strata-war-design.md): War design pass (from 2026-12-09): doc, the seven parts, slices W1-W6, gate status
- [strata-war-everywhere](strata-war-everywhere.md): Strata 0.33.0 (2026-12-01), item 28: every ruler fights wars by the player's rule; fronts three times faster; infamy and the league of neighbours; what was measured, what is kept different, tools and switches
- [strata-world-market](strata-world-market.md): World market as a game (items 710-719, from 22 Dec): layer 1 built, engine backlog
