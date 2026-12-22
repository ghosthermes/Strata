# Strata state, as of 2026-12-22

## Release
- The itch.io store page is public and early access launched early (ahead of the original 2026-12-29 date). Free, with a suggested $5 donation.
- The December build is 0.15x, marked In development. The 1.0 goals are unchanged.
- Cadence: the public itch build updates monthly when GitHub Actions minutes reset (about 2027-01-01). The development build keeps moving.
- The release must carry an honest AI disclosure on itch and Steam. Nothing in the game is AI art.

## Work in flight
- Main was 0.144.1 on 2026-12-12. Lane 1 list (war W1 to W6, items 443, 444, 272, 342, 222) merged.
- First-impression fixes: PR 36 (items 478 to 490), PR 44 (items 499 to 509, two typefaces: pixel heads, Spectral for the rest).
- Icons for resources and stats, item 513, PR 46 merged 2026-12-17. Next free item ID 514.
- Credit triangle approved 2026-12-16. Engine work on capital may start on a branch, off main until after 2026-12-29.
- Countertendencies approved 2026-12-16: one new lever (Pace of work) and a window tying Marx's six. Limited liability on PR 40.
- Superstructural player agency: design drafted, approval cards D1 to D5 sent 2026-12-05.

## Updates (since 2026-12-17)
- The backlog is cut into named Updates (docs/PROCESS.md, "Updates"); column I of the Backlog sheet says which. Fortunian = 0.147.0 shipped. Next: Wuliuan (credit, about 7 Jan), Drumian, Guzhangian, Paibian, Jiangshanian, Tremadocian, Floian (1.0 candidate), Dapingian = 1.0.0.
- The old M7 expansions are ordinary backlog now, in Updates after 1.0.
- Every Update gets a new itch cover (630x500) drawn by the game's code. Store banner is item 515. Next free item ID 533.

## Open for Ghosthermes
- Ruler window (item 122).
- BLR itch studio profile, drafts in the Duet project files, awaiting a verdict.
- Long-play fixes, items 516 to 524 (Raven's play of 2026-12-17): tooltips at speeds 4 and 5, news told the same at every speed, war result card, native titles into the tip window, map views that explain themselves and letter their own lands, loading plate, war fronts, About in order, Copy my play log. Page only. Test tools/page/longplay.js.
- First itch player comment (remullian, 2026-12-17) logged as items 525 to 529: product inputs and outputs, map room, a visible legislature, trade policies, inflow and outflow reports.
- No play log has reached the store since 2026-12-12: logging waits for the consent card's yes.
- Item 533, play logs from itch.io, on unless turned off: game side and receiver written (`tools/playlog-worker`). The `strata-playlog` Cloudflare Worker and D1 database are deployed and receiving logs (verified 2026-12-20, 696 KB D1 database). Remaining check: confirm the store page Privacy text from `release/itch/PAGE.md` is live on itch.io.
- PRs #51 to #61 merged on `main` (`c1af37d`, 2026-12-18): store banners (514), named geologic Updates (PRs #52, #53), 0.150.0 long-play fixes and moving map (516 to 524, 530 to 532), store shot polish (497), 0.151.0 itch play logs (533), won war and year card span (534, 535), square mark and tab icon (536), clock start cue and taken land display (537, 538).
- Continuity layout: `AGENTS.md` is symlinked to `CLAUDE.md` and `GEMINI.md` (added on `feat/project-brain-state`).
- Items 534 and 535, from the first itch play log (2026-12-18): a realm that gave in now ends on a card that says Won; the year's card and the log's yearly line span a whole year. Test tools/page/warend.js. Waits in changes/ for the release train. Next free item ID 536.
- Item 536, a square mark and tab icon (2026-12-18): the logo's S as a core sample, drawn by `tools/promo/mark.js` into `release/brand/` and the icon line of game.html. The shape waits on Ghosthermes' taste. Waits in changes/ for the release train. Next free item ID 537.
- Item 559, the title menu (2026-12-22, Ghosthermes: "players trying to return to their last played saves will instead be greeted with a wastefully generated world"): with a game kept on the device the page opens on a title menu, Continue first, then New game, Load game, About, and makes no world until asked. `titleCard` and `lastSave`; `blank` says no world stands for the start card. The autosave leaves its realm and date under `strata-save-meta`. Main menu from a game goes to the same menu. A first visit still opens on the start card. Test tools/page/continue.js. Waits in changes/ for the release train. Layout items: next free 560.
- Items 537 and 538, from the first nine games strangers sent from itch.io (2026-12-18): the clock says how to start it until a game's first day is lived (five of nine never started it); a region taken from a realm of another order shows as Taken on the war's card. Test tools/page/firstgames.js. Waits in changes/ for the release train.
- Logged from the same games, open: 540 the gap between speeds (a year takes 3 minutes at speed 3, 18 seconds at 4, under a second at 5; both full games ran at 5 and were over in six minutes), 541 debt (both players defaulted, one twice in four years while its credit read as shut for ten), 542 petitions left unanswered loop through strike and rising at no lasting cost, 543 the line "the Directorate's grip slipped, but the Directorate tightened its grip". Next free item ID 544.
- Item 539 (2026-12-18, Ghosthermes on a card: "Year 80 for a first visit"): a first visit opens on year 80; a returning player opens on the era they last began in. Waits in changes/ for the release train.
- Item 547, the tutorial (2026-12-22): thirteen first-use boxes in `page/27-tutorial.js`, words in `text/tutorial.txt`, anchors by `data-tut` name, kept under `strata-tutor` on the device. Test tools/page/tutorial.js. Waits in changes/ for the release train. 548 and 549 are held for it; the layout pass has 550 to 569, the rebalance 570 to 589.
- Items 550 to 552 (2026-12-22, Ghosthermes: "adhere to Victoria 3's ui design a lot harder. at least in shape, position, and flow"): Victoria 3's frame. In play on a wide screen: one top bar with the realm's figures, a rail of eleven marks down the left edge (`#rail`, `data-rail`), a page docked beside it that shuts (`body.panelshut`, `strataPanel`), the clock and `#outliner` over the map's right edge, the lens at the bottom centre. The tab strip and the realm's sub-tabs remain only on a narrow screen. `data-tut` names mark what the tutorial points at. Test tools/page/frame.js. Waits in changes/ for the release train. Open: 553 outliner pins, 554 density inside each page, 555 remember the panel shut. Layout items run 550 to 569; next free 556.
- Balance sheet, item 570 (2026-12-22, Ghosthermes: "we can tweak the balance without adjusting the determinism of the engine, so rebalancing on each update isnt a nightmare"): figures tuned for play live in `crates/sim/data/balance.txt`, read by `crates/sim/src/balance.rs`. Try one with `STRATA_BALANCE="name=value"` or `&balance=name:value` on the page's link. `FEEL=1` on the playtest example reads what a game is like to sit through. Page tests that replay a recorded game take the old figures from `tools/page/recorded-balance.js`. First pass: habits of living fall in 12 years (546), speed 5 is ten times speed 4, a year in about 2 seconds (540). `tools/table-pinned.txt` re-pinned. Open from the same read: 542 (heavier marks from unanswered strikes and risings were tried and failed the bite gate on five options), 571 the treasury has nothing to buy, 572 the hunger reading is want against custom, 573 the lords' quiet first twenty years, 574 answers to causes are cheap. Rebalance items take IDs 570 to 589.
