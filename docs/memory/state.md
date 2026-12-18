# Strata state, as of 2026-12-17

## Release
- itch.io early access opens 2026-12-29 on blacklotusreforged.itch.io. Free, with a suggested $5 donation.
- Store page goes public 2026-12-18. Freeze 2026-12-21. Internal playtest 2026-12-22 and 23.
- The December build is 0.15x, marked In development. The 1.0 goals are unchanged.
- Cadence: the public itch build updates monthly when GitHub Actions minutes reset. The development build keeps moving.
- The release must carry an honest AI disclosure on itch and Steam. Nothing in the game is AI art.

## Work in flight
- Main was 0.144.1 on 2026-12-12. Lane 1 list (war W1 to W6, items 443, 444, 272, 342, 222) merged.
- First-impression fixes: PR 36 (items 478 to 490), PR 44 (items 499 to 509, two typefaces: pixel heads, Spectral for the rest).
- Icons for resources and stats, item 513, PR 46 merged 2026-12-17. Next free item ID 514.
- Credit triangle approved 2026-12-16. Engine work on capital may start on a branch, off main until after 2026-12-29.
- Countertendencies approved 2026-12-16: one new lever (Pace of work) and a window tying Marx's six. Limited liability on PR 40.
- The Wuliuan Update's engine work is draft PR 40 (items 495, 510, 511, 512, 514): the banks, the credit triangle with the Discount rate, company law, the Pace of work and the rate of profit window, concentration with the trusts law question and the dilemma A trust corners the market. All four checks pass on it as of 2026-12-18, the whole bite gate included (calibration notes in changes/510-calibration.md). Owed before it merges: the pinned table re-pinned; the rulers' pressing (STRATA_PRESS) and law floors for rulers (STRATA_FLOORS) are built and off.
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
- Item 533, play logs from itch.io, on unless turned off: game side and receiver written (tools/playlog-worker). Waiting on: the receiver deployed to Cloudflare, then the store page Privacy text pasted from release/itch/PAGE.md when the build goes up. Next free item ID 534.
- Items 534 and 535, from the first itch play log (2026-12-18): a realm that gave in now ends on a card that says Won; the year's card and the log's yearly line span a whole year. Test tools/page/warend.js. Waits in changes/ for the release train. Next free item ID 536.
- Item 536, a square mark and tab icon (2026-12-18): the logo's S as a core sample, drawn by `tools/promo/mark.js` into `release/brand/` and the icon line of game.html. The shape waits on Ghosthermes' taste. Waits in changes/ for the release train. Next free item ID 537.
- Items 537 and 538, from the first nine games strangers sent from itch.io (2026-12-18): the clock says how to start it until a game's first day is lived (five of nine never started it); a region taken from a realm of another order shows as Taken on the war's card. Test tools/page/firstgames.js. Waits in changes/ for the release train.
- Logged from the same games, open: 539 which era a first visit opens on (it opens on year 160, "you inherit a crisis"; year 80 is labelled "a good first game"), 540 the gap between speeds (a year takes 3 minutes at speed 3, 18 seconds at 4, under a second at 5; both full games ran at 5 and were over in six minutes), 541 debt (both players defaulted, one twice in four years while its credit read as shut for ten), 542 petitions left unanswered loop through strike and rising at no lasting cost, 543 the line "the Directorate's grip slipped, but the Directorate tightened its grip". Next free item ID 544.
