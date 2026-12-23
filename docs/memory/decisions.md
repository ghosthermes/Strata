# Decisions, newest first

Dates are Pacific time. Quotes are Ghosthermes' own words.

- 2026-12-22 Strata must be runnable by Ghosthermes alone, with no AI assistant, from about 2027-01-01. The guide is docs/RUNNING-ALONE.md; work lands on main, not on branches; records for posterity go on the hub, decisions come to the project chat ("anything that needs me put it here for approvals and decisions or strata hub for posterity").
- 2026-12-22 Promotion posts are run by hand in January ("i will save working on these manual promotion runs for january"). The kit is release/promo-kit/JANUARY.md. r/WebGames is one post per three months, so it goes last.
- 2026-12-22 A basic automatic tutorial (item 547): a box the first time a part of the screen is used, with that part outlined. Every box can turn them off for good, kept on the device; settings turn them back on. This replaces "No tutorial script" of 2026-11-29. Boxes anchor on `data-tut` names, never on position.
- 2026-12-22 Balance may be tuned for play "even if its following the materialist engine rules": "we can tweak the balance without adjusting the determinism of the engine, so rebalancing on each update isnt a nightmare." Figures tuned for play live on one sheet, `crates/sim/data/balance.txt`; a rule still changes only by an approved design. Item 570.
- 2026-12-17 Every named Update gets a new itch cover image (630x500) drawn by the game's code: "for every Update, create a new itch.io icon for the game".
- 2026-12-17 The backlog is cut into named Updates on a weekly-to-monthly cadence; "patches are not Updates". "the expansions as they were are no longer expansions, but just backlog ideas": M7 is no longer a separate track. Rule in docs/PROCESS.md, "Updates"; column I of the Backlog sheet.
- 2026-12-17 The itch page is updated only for named releases ("true version releases, not patches"), about monthly. Named releases take geologic stages oldest first, Victoria style: 0.147.0 is "Fortunian", next is "Wuliuan". Rule and list in docs/PROCESS.md.
- 2026-12-18 First visit: "Year 80 for a first visit" (Ghosthermes, card). The start card opens on year 80 for a new player and on the era last begun for a returning one. A link with no era still means year 160.
- 2026-12-22 Play log, return visits (Ghosthermes: "yes, but we need pseudonymous identifiers that don't invalidate old versions either"). A random number kept in the browser rides with each itch log. Made only after a card that names it; an older yes is asked once more, an older no left alone; turning logs off deletes it; kept outside saves and settings; the receiver takes logs with or without it. Item 595.
- 2026-12-17 (evening) Play data from itch, superseding the line below: "On by default, opt-out card" (Ghosthermes, card). The copy played in the browser on itch.io sends the play log unless turned off; a card before the first game says so; nothing is sent before it is answered; no id is kept on the device; the downloaded file sends nothing. Receiver: one Cloudflare Worker and D1 table, tools/playlog-worker. The store page Privacy section must match before the build goes up. Item 533.
- 2026-12-17 Play data from itch: an opt-in "Copy my play log" button only ("oh absolutely"). The itch build still sends nothing.
- 2026-12-17 Map views letter the lands the view forms, in place of realm names: "it would be best if many map modes swapped
  the country titles for blob titles of whatever map mode blobs form." The About list runs newest first.
- 2026-12-17 A war that ends always stops the clock on a result card (item 517). A card over the game stops its clock.
- 2026-12-17 Continuity: the repo carries its own memory, so any harness and model can work it.
- 2026-12-16 Icons for whole resources and stats, like Vic3 and CK3, explained by tooltip (item 513).
- 2026-12-16 Typefaces cut to two: pixel for heads, Spectral for the rest. Supersedes the four-face rule.
- 2026-12-16 Tooltip border is a quiet line, gold when locked. Map-mode menu styled with swatches. Keep the Pigment palette, clear the speckle.
- 2026-12-16 Itch updates monthly when GitHub minutes reset: "this actually might represent a good repeatable release schedule."
- 2026-12-16 Pricing: free with a suggested $5 donation.
- 2026-12-15 First impressions: start map is a colour wash over terrain. Start card is a pinned seat, one ordered page.
  Play logging on the web build stays off until a first-launch consent card. The itch build sends nothing.
- 2026-12-11 Threads manage and merge their own PRs on green. Only design and taste calls go to Ghosthermes.
- 2026-12-10 Early access on itch 2026-12-29, full 1.0 later.
- 2026-12-09 AI voice bans: new text passes the Never list and voice-scan.py --strict.
- 2026-12-08 Art direction: Pigment default palette (Gruvbox kept as a pack), counted figures wherever people are counted,
  woodcuts on event cards before 1.0, logo redrawn as a core sample.
- 2026-12-08 War: fronts and occupation, three levers (call-up, who pays, war plan), six-month crisis before war,
  a lost war can turn into revolution.
- 2026-12-05 Player agency comes from superstructure. It sticks only when it fits the base, but can speed, slow or redirect it.
- 2026-12-05 Pop migration (item 418) is in 1.0. Desktop only.
- 2026-12-05 Long test runs happen on GitHub from a pushed branch. Short runs stay local.
- 2026-12-05 Map: past a pole the land returns turned round (true tiling). 36 regions.
- 2026-12-04 Roadmap order: fixes, M4 close, foundation slice, M8 The Ground, Engine II, rest of M3, M5, big playtest, M6.
  Physical world is base game. Metabolic rift and fossil climate are M7 expansions.
- 2026-12-04 Juice: particles and animation tied to engine determinism. Uninteresting things do not draw attention.
- 2026-12-03 Carceral institutions come in late stages or expansions.
- 2026-12-01 Ownership, landlords and rent copied from Vic3 (items 300 to 304). Movements move to the Vic3 system (305).
- 2026-12-01 Not done until the M7 expansions are deeply cointegrated.
- 2026-11-30 Training wheels are hidden, gradual damping, never announced.
- 2026-11-29 Events are Vic/CK pop-ups raised by economic conditions. Risky choices roll against the realm's own figures, odds shown.
  Wars show as colour-coded sparks. The player declares and negotiates but does not move units.
  Controls are five buttons per lever, not sliders. No tutorial script, tooltips in place.
- 2026-11-27 Rust. Never servers. Monetization first, product second. Argue against every conclusion before moving on.
- 2026-12-22, the frame follows Victoria 3 in shape, position and flow (Ghosthermes): top bar of figures, left rail of pages, a page docked left that shuts, clock and alerts on the right edge, lens at the bottom centre. Layout only; Strata keeps its own art, marks and words. New pages join the rail (`RAIL` in page/16-region.js); nothing new takes a fixed share of the frame. Elements the tutorial points at keep their `data-tut` names when moved.
- 2026-12-22, windows follow Victoria 3 too (Ghosthermes): the pages of politics take the whole screen, and any page can; an event's window stands over the map without dimming the game, says on its head whether it holds the clock, lapses or is news, and can be set aside to the right edge. Only a great question holds the clock. The tutorial never does.
- 2026-12-22, juice is tethered and safe (Ghosthermes' rules of 4 Dec applied; the photosensitive limits are a standing rule's call, not hers): no effect runs on a clock of its own. Each is thrown by a figure the engine moved or an order given, and sized by that change; under a threshold it throws nothing. A changed figure rolls and its letters take fresh ink that dries; no box of colour is filled (Ghosthermes, 22 Dec, of the first pass: "we don't want it to look too cheap or out of place"). Ink is at most once in 800 ms a figure and eight a second in all. What flies is pixel chips on a grid, in steps, from a real edge. Levers take no particles: a glow, a shake or a rattle (Ghosthermes, 22 Dec). A few moments carry weight (year card, treasury, lever, a war's end); the rest is ink or nothing. Effects read the world and never write to it. They live in page/28-juice.js; the map's light, pointer and day and night live in the map's own files. Effects has Full, Soft and Off on the View card; reduced motion stops every spark.
- 2026-12-22, the particle rule (Ghosthermes, verbatim): "particles are for elements that are volatile". And of levers: "i don't think juice on levers should be particles. it should be a glow or a shake or a rattle". Applied (the reading of what counts is the threads', not hers): battles and a war's end, risings, unrest, hunger, fire, rupture and price shocks may throw particles; levers, windows opening, buildings, stores such as the treasury and ordinary figures may not, and answer with light, a rattle, a roll or ink.
- 2026-12-22, a game keeps the balance figures it began on (standing rule "a save must open as the game that was saved", found by the Wuliuan playtest): a rebalance applies to new worlds only; a save carries its sheet and is replayed on it. A replay that still differs never opens silently: a card shows what was kept and what replayed, and the player chooses.
- 2026-12-22, saves across a change of rules (723, 724; standing rules decided, coordinator's order): the last build before the change is kept as a second file and old games open there; the two builds never write each other's running game; a figure that joins the balance sheet gets its old fixed value in `JOINED`, and `tools/page/sheets.js` holds that.
- 2026-12-22, controls and marks have depth (Ghosthermes, beside Victoria 3): a button is a lit, bevelled plate that sinks when pressed and stays sunk when chosen; a picture or mark sits in a well; a figure's tile is sunk. Depth comes from the pack's own ink and bevel. No glow: glow means heat. A tile for a thing says how it stands among the others (count, price, what it is made from and goes into) before any sentence does.
- 2026-12-22, the soundtrack is played live like every other sound (Ghosthermes): no recordings. A piece is data in scale degrees, read in the key the realm's figures set. The realm's condition changes which parts play and who plays them, never the loudness. Instruments come in sets a player can choose; a new set changes instruments and room, not notes. The title theme leans toward a record of past years kept on the device only, and is the plain theme with no record. A new piece must pass `StrataSound.Music.check()`: every bar the right length, no long note a step off its chord.
- 2026-12-22, Haze is the soundtrack's default set (Ghosthermes, by ear on the bench: "the runescape haze version is perfect imo"). The soundtrack is nine songs; a new one joins the playground's list and needs a time to play in `song()`.
- 2026-12-22, speeds (item 655). Ghosthermes on a card: "Speed 3: a year in about a minute". A month takes 36, 15, 6, 1.5 and 0.15 seconds at speeds 1 to 5. The half-second day of 30 Nov is speed 2. This replaces "do not move speed 3".
- 2026-12-22, living gauges enter only where the engine keeps their figures (the threads' reading of Ghosthermes' "think about the how and why in how these juices could enter the game"; she saw the placements and said "im happy"): fluid needs a store or a course and a flow; flame is for unrest alone and stays inside its bar; plasma has one home, the rupture triangle; a shine wipe marks a completion once and never crosses a figure; combustion is a fire inside a works' own picture ("a dark cavity the flame sits within and reacts against"). Gauges run on the game's clock, so a paused game is a still page, and each placement can be removed alone.
