# Changelog

Version numbers: the middle number rises with each push of new features, the last with fixes.
0.1.0 is the first build meant for someone who has never seen the game.

## 0.155.0

Victoria 3's frame, second round (553, 556-558), a title menu that continues a kept game (559), the tutorial's boxes restyled and covering crises (547), and a returning-player number in the itch play log (595). Page only: the engine and the pinned table are untouched.

**Victoria 3's frame, second round: whole-screen politics, event windows, pins, loading tips (items 553, 556, 557, 558)**

Raven, 22 Dec: "in vic3 some screens actually take over the whole screen interface, like the government panels", "popup windows that can be minimized, some ignored, some time out, but some critical ones won't let you continue time until you choose. we have a kernel of that but it needs to resemble the vic 3 shape and function and flow more", "loading screens have tips too". Shape, function and flow only: the art, palette, marks and words stay Strata's own.

- **Politics takes the whole screen (557).** Movements, Classes, Laws and Hegemony open over the whole map, their parts side by side in columns, with the four as tabs across the head. The square in a page's head puts any page over the map, or back beside it; the choice holds while the game is open. The clock stays in sight on a wide page.
- **An event's window stands over the map (558).** No more dimmed game behind it: the map, the rail and the page stay in reach. A strip across the window's head says which kind it is: **Holds the clock** (a great question; time waits for the answer), **N mo left** with a bar (a question that lapses with the year), or **News**. The bar beside the cross sets the window aside; it waits on the right edge under the clock, and a press there brings it back as it was. The rules are the ones the game already had; the window now says which applies.
- **The outliner pins what is under way (553).** Under the alerts on the right edge: your wars and how each stands, the bill on the table and how far along it is, the sites under construction, the movements by how far each has climbed. A row opens its page. A group folds to its count.
- **A tip on the loading plate (556).** While the world is made, the corner shows one entry from the glossary, and Another tip shows the next.
- A page's head carries its mark beside its name.
- For the tutorial: new `data-tut` names `parked`, `pins`, `panel-wide`. An event's card carries `#card.float`; a wide page sets `body.panelfull`.
- Tests: `tools/page/windows.js` (new, 43 checks at 1280 and 1920 wide).
- Open, logged: 554 the density pass inside each page (meters, small marks and counts in place of rows of words, page by page); 555 the panel remembered shut or open across visits; 559 a window set aside that lapses says so on the right edge when it goes; 560 the wide page's own layouts for Build and the Market.

**A returning player continues their game (item 559)**

Raven, 22 Dec: "players trying to return to their last played saves will instead be greeted with a wastefully generated world when they boot their game." Until now the page made a new world and ran its history before it showed anything, and Continue last game sat at the foot of the start card; pressing it made the saved world a second time.

- **A title menu, Continue first.** With a game kept on the device the page opens on a menu, as Victoria 3's does: Continue, New game, Load game, About. No world is made to show it: on the test machine the menu is up in a third of a second, where the start card took five and a half.
- **Continue names its game.** The realm in its order's colour, the date, and when it was kept. The month-end autosave now leaves that line beside itself (`strata-save-meta`); an autosave from before this build shows its year counted from the days in it. Continue takes the newest of the autosave and the named saves.
- **Main menu makes no world either.** From a game, Main menu goes to the same title menu; a world is made only on New game.
- **A first visit is as it was.** With nothing to continue the page opens straight on the start card. A link to some other world opens that world; the start card there still carries Continue last game.
- Page only, no engine change. Test `tools/page/continue.js`.

**The tutorial's card box covers crises too (item 547)**

- The box for a card that stops the clock showed only on a dilemma. Since the rebalance of 0.154.0 a new player often meets a crisis card first and got no box. It now shows on the first dilemma or crisis card, headed "The clock stopped".
- `tools/page/tutorial.js` pressed the middle of the map to choose a region; in the rebalanced test world that spot is sea. It now presses spots until one is land.
- **A box is a small pale slip now.** Raven, 22 Dec: "a bit too big, and don't look distinct from the rest of the ui in color/texture ... implicitly tutorial color. lighter i'd imagine? softer." A box is about a third narrower with smaller type. It is no longer a window: no grain, no corner metal, no plate. It takes one pale tone mixed from the pack's own paper, round corners and a soft shadow, and the line round the part it explains is the same tone, dashed. Nothing else on the page uses that tone or a round corner.

**Who comes back (item 595)**

- A play log from itch.io now carries a random number kept in the player's browser, the same for each of their games, so return visits can be counted. It is made in the browser, holds nothing about the player, and is deleted when logs are turned off. Resting the mouse on "send play logs" in the menu shows it, for a player who wants their logs removed.
- The card before the first game names the number. A player who said yes to the earlier card, which promised no such number, is shown the card once more before a number is made or sent. A player who said no is not asked again.
- Nothing older breaks. The number is kept outside saves and settings, so every save loads as before. The receiver takes logs with or without it, so builds 0.151 to 0.154 keep reporting, and their games are counted apart as carrying no number.
- Receiver: a `pid` column (`tools/playlog-worker/migrate-2.sql`), `GET /players`, `DELETE /player/<number>`. `node tools/playlog-read.js --remote --players` prints who came back. The receiver must be migrated and redeployed to store the number; until then the old one drops it and keeps the log.
- The store page's Privacy section changes again (`release/itch/PAGE.md`): paste it into the itch page when this build goes up.
- Tests: `tools/page/itchlog.js`, `tools/playlog-worker/test.js`.

For the release thread: an about.txt line, for example "New in 0.155: on itch.io a play log carries a random number kept in your browser, so the developer can count who comes back. The card names it, and asks once more if you agreed before it existed. Turning logs off deletes it."

## 0.154.0

The first rebalance for play, through a balance sheet of tunable figures (570, 540, 546). The engine's rules are unchanged in kind; the figures they read moved, so saves from 0.153 load but play on differently. All four checks passed on PR 68.

**A balance sheet, and the first rebalance for play (items 570, 540, 546)**

Raven, 22 Dec: "id like you to do a general rebalance for player experience, in case anything is just making the game boring. (even if its following the materialist engine rules) we can tweak the balance without adjusting the determinism of the engine, so rebalancing on each update isnt a nightmare."

**The sheet (570).** `crates/sim/data/balance.txt` holds the figures tuned for how the game plays, one name and one number each; `crates/sim/src/balance.rs` reads it and the rules name their figure. Nineteen figures to start: how fast habits of living move, the dice and spacing of questions, what unanswered strikes and risings cost and leave behind, what the ruler's answers to a cause are worth. No rule changed: with the old figures the table of unplayed worlds is the same byte for byte, and three recorded games replay to the same wars.

- Try a figure without a rebuild: `STRATA_BALANCE="custom_years_down=8" cargo run --release --example table`, or in the browser `#world=7&era=160&balance=custom_years_down:8`.
- `FEEL=1 cargo run --release --example playtest all 24` adds a line per bot on what a game is like to sit through: questions a decade by how far into the game, and the share of decades that were dull, flat, or starved with nothing coming of it.
- Page tests that replay a recorded game add `tools/page/recorded-balance.js` to their link, so a rebalance leaves their history alone. When a figure changes, its old value goes in that file.

**What changed, and why.** Read from the eight longest games sent from itch.io (71 to 378 years) and bots over 250 years on 24 worlds.

- **Habits of living fall in 12 years, not 25** (546). The three long games that sat at 90 to 100% hunger were under late capital, and the people were not starving: they earned more than fed regions did (4.1 against 3.5), but a fall in real wages left them under what they had grown used to, and at 25 years that reading stays pinned for about forty. Unplayed worlds: capital's regions pinned at the ceiling of hunger fell from 10% to 7% (years 160 to 240) and 15% to 7% (240 to 300), both back inside the table's band; changes of ruling order a century went from 26 and 25 to 22 and 22.
- **Speed 5 is ten times speed 4, as 4 is ten times 3** (540). A year took 3 minutes at speed 3, 18 seconds at 4 and under a second at 5; speed 5 now takes about 2 seconds. Speed 3 stays where Raven set it on 30 Nov (half a second a day), and speeds 1, 2 and 4 are as they were.

- **Closed borders costs more tools** (-0.2 to -0.24, now a figure on the sheet that `laws.txt` names as `@closed_borders_tools`: a data file can take any number from the sheet this way). Under capital the law moved tools by 12% in the bite gate before, and by 10% once habits fall faster, a hair under its line; it now moves 14% under capital. (-0.27 was tried first: it took the Weaving mill to 8% against 10. The thin options trade places whenever the world shifts, which is its own item, 575.).

The table goes from three figures outside their bands to two, both outside before: capital's early hunger (0.03 against a floor of 0.05) and changes of ruling order in the first eighty years (40 a century, at the band's edge; 42 before).

**Found and not changed** (each needs more than a figure, or a taste call):

- 575: the bite gate's thin options trade places whenever the world shifts. Three full runs on this change failed five options, then Closed borders, then the Weaving mill (21%, 8% and 13% at three weights of an unrelated law). Options a point or two over their line will be tipped by any rebalance. They want real margins, or a gate that reads more worlds for an option near its line.
- 542: unanswered strikes and risings still cost nothing that lasts. Tried: organisation left by a spent strike 0.02 to 0.04, by a burned-out rising 0.03 to 0.06, and its push on temper 0.06 to 0.09. Doing nothing then cost a bot more (capital's mean first reign idle against building 66/90 became 47/78), but the bite gate lost five options: the extra organisation drowned Hall, Right to combine and two union answers (8 to 10% against 10), and the temper mark alone took the Mine to 7% against 8. All three figures stand as they were. The cost wants a place that does not raise everyone's organisation.
- 571: the treasury has nothing to buy. A governing, building bot sat on five years' income in 53 to 74% of years; the largest realm played held 2,000 to 3,000 for 150 years. Costs are flat and income grows with the realm.
- 572: the reading called hunger is people short of what they are used to, not people starving. At the ceiling it reads as famine while nobody dies of it.
- 573: the lords' first twenty years ask 0.6 questions a decade (other orders 1.4 to 1.9), and 28 of 47 outside games began at year 0.
- 574: one player answered causes 2,089 times in a 378-year game: answering is cheap enough to hold the lid on for ever. The three answer figures are on the sheet, unchanged, waiting on a replay of that game.

Tests: `balance::tests` (the sheet gives every figure and no other; an override changes one figure and refuses a wrong name).

## 0.153.0

Victoria 3's frame (550-552) and a tutorial that answers first use (547). Page only: the engine and the pinned table are untouched.

**A tutorial that answers first use (item 547)**

Raven, 22 Dec: "a basic automatic tutorial popup set, that highlights appropriate ui elements and reactively explains things when theyre used for the first time."

- **Thirteen boxes, each shown once.** A new game opens with a box beside the stopped clock and a gold line round it. Running the clock closes that box and brings one on the realm's figures. The rest come the first time their part is used or first appears: a page, a lever, a region chosen on the map, the map views, the strata buttons, a building ordered, the legends, a decision's card, a decision left waiting, the alerts, the year's card.
- **Short, and out of the way.** A title, two or three sentences, then badges. A box never stops the clock and never takes the keyboard; Space still runs the game with one open. One box at a time, and an open box holds still.
- **Off for good from any box.** Every box has "Turn tutorials off". The choice is kept on the device, as saves are, through reloads and new games. A tick box in the menu and in the start card's Settings turns them back on, from the first box.
- **Anchored by name.** A box finds its part of the screen by a `data-tut` name, so the layout can move without breaking it. The words are `text/tutorial.txt`.
- Of about thirty sittings sent from itch.io by 22 Dec, twelve never started the clock. The clock's own cue (item 537) stays; the first box points at it.
- Test: `tools/page/tutorial.js`. A browser driven by a script gets no boxes unless it asks, so the other page tests and the promo shots are unchanged.

**Victoria 3's frame: a rail, a page that shuts, one top bar (items 550, 551, 552; closes 95, answers 368 and 526)**

Raven, 22 Dec: "a ui real estate freer pass. theres a lot of clunkiness to our ui. we should try to adhere to Victoria 3's ui design a lot harder. at least in shape, position, and flow." The standing rule decided the rest: when in doubt, copy Victoria 3. Layout only: the art, palette, marks and words are Strata's own.

- **One top bar (552).** The realm's figures moved up into the top bar, one row where there were two. Each figure keeps its mark, its change and its line; the unit is in its tooltip.
- **A rail down the left edge (550).** The Realm, Region and Legends tabs and the realm's row of nine sub-tabs are now eleven marks in a rail: Realm, Build, Books, Market, Movements, Classes, Laws, Hegemony, War, then Region and Legends. Hover a mark for its name. F1 to F9 open the realm's pages (F5 is left to the browser).
- **A page opens beside the rail and shuts again (550).** Its mark once more, the cross, or Esc shuts it, and the map takes the room: at 1280 by 720 the map had 55% of the frame's width; it now has 59% with a page open and 96% with it shut. A region chosen on the map opens the Region page.
- **The clock and what wants an answer, on the right edge (551).** The date and the clock stand over the map's top right corner. Under them, one under another: the decision that waits, then the alerts.
- **The lens at the bottom centre.** What the map shows, and its key, float over the bottom of the map. News comes in at the bottom right. The year's card stands on the map, clear of the page.
- A narrow screen and the screen where a seat is chosen keep the stacked frame.
- For the tutorial: every element it points at carries a `data-tut` name, and `strataPanel.open("realm", "build")`, `.close()`, `.isOpen()`, `.at()` open and shut pages by name.
- Tests: `tools/page/frame.js` (new, 41 checks at 1280 and 1920 wide and on a narrow screen). The page tests that used the tab strip open their pages through the rail or `strataPanel`.
- Open, logged: 553 an outliner with pins (wars, building sites, the bill on the table) as Victoria 3's has; 554 a density pass inside each page, now that a page is 37% of the frame; 555 the panel remembered shut or open across visits.

## 0.152.0

What the first games from itch.io showed (534, 535, 537, 538), a first visit on year 80 (539), the square mark and store shapes (536), and a voice and accessibility pass on the shell. The engine is untouched; three lines of law and dilemma text changed wording only.

**A won war reads as won; a year's card spans the year (items 534, 535)**

Both from the first play log sent from itch.io.

- A realm that gave in and took terms with no land moving (your order put in, a humbling, reparations) ended on a card and a log line that said "No land changed hands, Signed at the table". The card read only the peace's own line and missed the line before it, where the other side gave in. It now reads both, and where neither side gave in it reads who the terms were laid on. The outcome itself was always right; only the card and the log were wrong.
- The year's card and the play log's yearly line set the last reading of the old year against the first of the new, one beat apart. Figures that move at the year's turn looked right, but the product and the treasury, which move by the month, showed almost no change (19,025 to 19,025). Both now set a year's opening against the next year's opening. The first year after a save is loaded shows its figures without a change.
- Test: `tools/page/warend.js`, on that player's game.

**A square mark and a tab icon (item 536)**

- Strata has a square mark: the S of the logo as a core sample. Five layers, lightest at the top, make the letter, and the contradiction triangle sits in its upper notch in vermilion. It is drawn on a 16 by 16 grid, so the 16-pixel tab icon is the drawing itself.
- The game page carries the mark as its tab icon, inside the one file. It shows where the page is opened directly: the offline download and the GitHub Pages build. Inside the itch.io and claude.ai frames the host's own icon shows.
- `release/brand/` holds the mark from 16 to 1024 pixels, `favicon.ico` and `favicon.svg`, for store pages and avatars.
- Tool: `node tools/promo/mark.js` redraws everything; `--check` fails if a file or the page's icon line is out of step.
- The store's other shapes are in `release/brand/` too, all in the core-sample banner's look: a wide cover (21:9, 2520 by 1080), a social card (1200 by 630) and the word alone on nothing (1120 by 256), with a dark line round each letter so it reads on white and on black. `node tools/promo/banner.js store` redraws them.

**The clock says how to start; land taken reads as taken (items 537, 538)**

Both from the first nine games strangers sent from itch.io (0.151.0, 18 Dec).

- **537 The clock says how to start.** Seven of the nine never ran a day. Five of those never started the clock at all, and three of the five had pulled levers and given orders first. The game opens stopped and the only sign was the word "paused" in the top bar. Until the first day of a game is lived, the clock now reads "paused · press ▶ or Space to start" with a gold border, and the words start it when pressed. After the first day it reads "paused" as before.
- **538 Land taken reads as taken.** A player's Directorate took Dokont from a Combine. The war's card said "No land changed hands": it counted only regions living under the player's own order, and a region just taken keeps its old order until it is remade. The card and the play log now count land by whose realm it lies in, so the card says Won and lists the region under Taken. The play log's yearly "reg" figure counts the same way.
- Test: `tools/page/firstgames.js`, on that player's game.

**A first visit opens on year 80 (item 539)**

Raven's card, 18 Dec: "Year 80 for a first visit".

- The start card opened on year 160, the era its own button marks as harder, where you inherit a crisis. Four of the first nine games sent from itch.io began there and three of those never ran a day. A first visit now opens on year 80, the era marked "a good first game".
- A player who has begun a game comes back to the era they last began in. A link that names no era still means year 160, so old links open the world they named.
- Test: two checks in `tools/page/startcard.js`.

## 0.151.0

Play logs from itch.io (533), on unless the player turns them off. Page and release kit only; the simulation and the pinned table are untouched.

- Played in the browser on itch.io, the game sends its developer a play log unless the player turns that off. A card before the first game says logs are on, lists what a log holds, and has two buttons of one weight: play with logs on, or turn them off and play. Nothing is sent before that card is answered. The same switch is in Settings on the start card and in the menu.
- A log is what the claude.ai build already filed: one line of figures a year, the choices made, the save code and any page error. No name, no account, and no id kept on the device, so two games are not tied to one player. At most one log a minute.
- The downloaded file and every other copy send nothing, as before. "Copy my play log" stays.
- The receiver is one Cloudflare Worker with a D1 table, in `tools/playlog-worker`. `node tools/playlog-read.js --remote` reads the logs with the read key.
- `release/itch/package.sh` now allows that one call out and no other. The store page's Privacy section is rewritten to match (`release/itch/PAGE.md`): paste it into the itch page when this build goes up.
- Tests: `tools/page/itchlog.js`, `tools/playlog-worker/test.js`.

## 0.150.0

Fixes from Raven's long play (516-524, 530) and a map that shows what the engine moved (531,
532). Page only: the simulation and the pinned table are untouched. These reach itch.io with
the Wuliuan Update.

Raven, 17 Dec, after a long play: "the main problems i noticed were how tooltips didn't always show up or were not helpful or were not in ux style. or how the game mechanisms can fail to update on non 3-speed settings like 4 or 5 or 1 or 2. there should be a loading banner when the game is loading especially on startup. war borders could look cooler. war conclusions go by in a flash, sometimes leaving me confused how it even concluded." Later the same hour: "mapmode tooltips don't explain the map modes hovered over, dynamic with the map viewer mode", "it would be best if many map modes swapped the country titles for blob titles of whatever map mode blobs form", "make the about update changelog in game chronological", and, on gathering play data from itch, "oh absolutely" to an opt-in button.

- **516 The same game at every speed.** Three faults, all in the page, none in the engine. (a) At speeds 4 and 5 no tooltip in a pane ever opened: the pane is drawn again inside a tip's quarter-second wait, the browser reports the pointer as newly arrived on the redrawn word, and the wait started over, for ever. The wait now survives a redraw and ends on the word under the pointer. Measured by hovering words in the Realm pane with the clock running: none opened at speed 4 or 5 before; after, every probe that still had its word under the pointer opened (5 of 5 at speed 4, 3 of 3 at speed 5). (b) News was told by comparing the world before and after each run of days, but the world is also read between beats (the front every fifth day of a war, speeds 1 to 3 only), and whatever such a read saw first, a letter from the other camp, a reign's end, was never told. What has been told is now kept apart from the frame, so every speed tells the same news. (c) A pause mid-month held figures up to a week old; a pause now reads the day's world. Also: the menu, About, Theme, View, Sound, Save and consent cards left the clock running under them; they stop it.
- **517 How a war ended.** Every war of yours that ends stops the clock on a card: won, lost or no land changed hands; how it ended (whose will gave out, who signed, a front that turned, a realm that is no more, a new hand on the seat); the front, each side's will, the months, the dead, the land that changed hands, the war's road, the terms, and the run-up. Before, only a side whose will gave out stopped the clock, and only if no war had stopped it in five years; a signed peace was one line in the chronicle. With pauses off it comes as a letter that opens the card.
- **518 Every explanation in the one window.** Some fifty controls still used the browser's own `title` box. Any `title` under the pointer is now taken into the game's tip window as it is met: same border, lockable, figures in the ledger face. Focus that follows a press no longer opens a tip (the map-view menu opened one over itself).
- **519 The map's views explain themselves.** The view button, and each row of its menu, open a tip that says how to read that view (twelve new glossary entries, `view-*`). The pointer's box on the map leads with the view in force: the view's name, the region's figure and its band ("Hunger 32% · Hungry"), or a realm's strength in arms and its rank. In a ground view the tile card puts that view's row first, lit.
- **520 Lands lettered by the view.** In Mode of production, Unrest, Hunger, Strain, Principal contradiction, Hegemony and Cultures, regions that touch and read alike are one land, lettered once in its colour with its figure averaged by people ("ANGRY 33%", "CAPITALIST", a culture's name). Realm names stay in Your realm, Polities, Strength, Causes, Trade and the ground views.
- **521 The update list in order.** About lists what the build holds, then every version newest first (the file had 0.2 beside 0.131).
- **522 A loading plate.** In the page's shell, so it is up before any script runs; names the step under way (the engine, then history run to the year of arrival); also covers a save being replayed. Still, no spinner (rule 388).
- **523 War fronts.** Each camp's line runs along its own side of the border in its own ink (yours in bone) on a dark casing; the ground either side is scorched to a stipple that deepens with the war's age. The trench, its teeth, the graves and the arrows stay.
- **524 Copy my play log.** Menu button. Packs the run's log (the same lines the claude.ai build files, with the save code) into a `STRATALOG1.` code on the player's clipboard. Nothing is sent; the itch copy still makes no network call. `node tools/playlog-read.js <code>` prints it.
- New page part `26-views.js`. Test `tools/page/longplay.js` (21 checks). Page only: no engine change.

**530 Best on desktop, said at phone width.**

A site check found the game too small to play at phone width. Phones are not a target (standing rule: desktop only), so a window narrower than 760 px gets one closable line, "Best on desktop. Strata is drawn for a wide screen and a mouse." A desk never sees it. The same check found the frame grey for about 15 seconds with no word: the loading plate (522) is in the page's own markup, so it stands from the first paint, before the engine is read.

The play-log card names two places for a code: a comment on the itch.io page, or the studio address (Raven, 17 Dec: "you can print my studio email").

Raven, 17 Dec 2026, on the war fronts and the map views: they "still don't really move or visually
indicate gameplay or trends of systems. its just fuzzy smoke."

**531 Which way each land is going.**

In the views of a figure (unrest, hunger, strain) the page keeps each region's figure month by
month. A region whose figure moved over the past year carries one to three chevrons at its seat,
up in the alarm ink or down in the calm one, by how far it moved. Each land's lettering carries
its change ("STARVING 71% ▲38"), and so does the pointer's box. A region that held steady
carries no mark.

**532 The line that moves.**

The smoke that rose along every front for the whole war is gone: it moved all the time and was
tied to nothing. Smoke is left to the month and place of a battle. The line now stands where the
engine has it: the ground the stronger side has crossed (up to six cells into the other's land at
a full push) is hatched in the taker's ink, with both camps' lines on its far edge, and it steps
with the month. Ground that changes hands flares once in the colour of whoever took it.

Page only. Test: `tools/page/moves.js`.

## 0.149.1

Launch fixes before the page goes public on itch.io (code review, 17 Dec). Page and release kit
only; the simulation and the pinned table are untouched.

- The page starts in a browser that refuses storage (all cookies and site data blocked). The
  sound settings read the device's storage at start outside a guard, and the refusal stopped the
  whole page before the start card.
- A save code that names a choice this build does not know (one made on a newer build) is refused
  before the game on screen is touched, and a replay that fails part way puts the game you had
  back. Before, the half-replayed world could be autosaved over your own game at the month's end.
- When the device will not keep the month-end autosave (no room left), the game says so once and
  points to the save code, where it kept quiet before.
- "Copy this world's link" and the reign's text link to the public copy on GitHub Pages when the
  game runs from a downloaded file or inside itch.io's frame. Before, the link was the file's path
  on the player's own disk, or a frame address that changes with every upload.
- The page carries its own type. Cinzel, Spectral, DotGothic16 and Atkinson Hyperlegible Mono
  are embedded in the page (Latin and Latin Extended, plus the few DotGothic16 shapes the game
  draws, about 260 KB), where before the page fetched them from Google Fonts at every start. The
  page now makes no network call at all, so the store page's privacy line holds, and the offline
  copy looks the same with no connection. The fonts are under the SIL Open Font License
  (`crates/cli/assets/fonts/OFL.txt`).
- `release/itch/package.sh` refuses a page that asks the network for anything by `href`,
  `@import` or `url()`, and its version check matches `VERSION = "x.y.z"` exactly.

## 0.149.0

Icons for resources and figures (513): thirteen pixel marks in the top row, the start card and
the era cards, each opening its figure's tooltip. Page only; the simulation and the pinned table
are untouched.

Raven, 16 Dec: "a major visual issue we are missing is icons to represent entire resources or stats. much like vic3 or ck3", "it would free up a lot of visual space, and a tooltip mouseover could explain an ambiguous icon".

- Thirteen pixel marks drawn for Strata on an 11 by 11 grid, one ink each, in the manner of the counted figures: treasury (coin), the ruling line (rising bars), food in store (ear of grain), product (crate), people (the capped figure), tools (hammer), hunger (empty bowl), unrest (raised fist), strain (the triangle), regions (land in its border), war (crossed blades), causes (banner), trade (sail).
- The top row shows each figure's mark in place of its word, beside the figure. The row is 60px high where it was 79.
- Hovering or tabbing to a mark opens the figure's tooltip as the word did; the tooltip's heading shows the mark beside the name. A screen reader hears the name.
- The seat's figures on the start card, and the hunger and war figures on the era cards, lead with marks; each says what it counts in its title.
- A mark has no hue of its own. Where its figure is coloured by meaning (hunger, unrest) the mark takes that colour.
- New page part `25-icons.js` (`ICONS`, `icon(key, name)`, `iconTT`). Test `tools/page/icons.js`.

## 0.148.0

The second round of first-impression fixes on the start screen, tooltips and map modes
(499-509), and the release kit for itch.io: a butler upload workflow, store screenshots by one
command, and CI that spends fewer minutes with the same four checks runnable locally (496-498).
The simulation (crates/sim) and the pinned table are untouched.

- The first screen, after a second outside first-impressions review (16 Dec). Tooltips: the line on how to work one shows on the first three and then no more, and never inside another tip; a tip opened from a word in another stands beside it, not over it; a tip opens in the window's thin line with a bone heading and turns gold only when it locks (Raven's card). The start card: it is set in two faces, the screen face for headings and era names and the book face for the rest (Raven's card); the seat's figures have a point between them and "tools among the best" reads as a figure; each lever says where it stands; the limit is said once over the contradictions, where "of its limit" broke over three lines; what scrolls under the pinned seat fades out, where a line was cut in half; Begin is the one filled button. The story so far: a realm that held out for the old order is said to have held out, and a realm that changed its order is named by the kind of change, where both were marked "Broke away"; a seat first founded under another realm's name says "Seat founded". The map: its modes open as a menu of our own in two columns, each mode with its swatch and a line on what it shows, in place of the browser's list (Raven's card); before a game, seen from far off, the realm picked has a heavier outline and the seat and border marks stand back (Raven's card: keep Pigment, clear the speckle). Test `tools/page/firstlook2.js`. (499-509)
- Builds go to itch.io from GitHub: the "itch" workflow (Actions tab, run by hand) packages the released page and pushes it with butler as two uploads, the browser game and the one-file download, each stamped with the version. Nothing reaches itch on a merge. (496)
- Store screenshots by one command: `node tools/promo/shots.js` shoots a seeded world at fixed moments (start card, first dilemma, map, treasury window, globe). The itch page copy names 0.147.0 features and its Play line matches pay what you want. (497)
- CI spends less: the check workflow runs on pull requests only (not again on the merge to main), a new push cancels the run it replaces, and changes to notes, the release kit, promo tools or docs run nothing. `sh tools/gate.sh` runs the same four checks locally; while Actions is out of minutes, releases are uploaded to itch by hand (release/README.md). (498)

## 0.147.0 "Fortunian"

The first public build, on itch.io from 16 Dec 2026 (named releases: docs/PROCESS.md).


Ledger windows behind food, product and treasury (491), named geography on the map (492), a
start-map comparison with your pick (493), the legends as a chronicle (355), choices for a
neighbour in arms (274), and a random-press soak test with the two crashes it found (494). The
simulation (crates/sim) and the pinned table are untouched.

- Item 274 (the window on a neighbour in arms offers little): the window now holds the two
  choices the engine already has for a neighbour. Declare war opens the goal card (or the button
  says what forbids it: a truce, a tie of subjection), and the border with that realm can be shut
  or set back to follow policy in place, read back from the engine. A question that is gathering
  is unchanged: it has no choice until it is asked. Test: tools/page/neighbour.js.
- Item 355 (Legends read as a chronicle), the layout half: in Legends a year is written once in
  the margin, at the first line under it, with a rule above; a year in which one of your reigns
  began is headed with the order that took the seat. The Record's voice waits for the language
  pass (M9); a reign copied out as text shipped with item 223. Test: tools/page/history.js.
- Item 491, windows behind food, product and the treasury (C3 of the outside first-impressions
  review of 16 Dec, kept then for after launch). Page only: the engine and the pinned table are
  byte-identical; the frame carries one more figure per region (what it makes).
  
  - 491: a tap on Food in store, Product or Treasury in the top row opens a window, as Hunger and
    Unrest do. Food: what fills and empties the store in a month, where people go hungry, the price
    of grain and your hand on it, and buttons to send grain, build farms, the Market and the Hunger
    window. Product: the eight goods by what is made of each, the regions by their share and what
    they make a thousand people, strikes, sites going up and goods short, and buttons to Build,
    the Market and each lever. Treasury: the largest lines of the books, what is promised for the
    year ahead, debt, credit and a war's draw, and buttons to the Books, levies and aid, and each
    lever. The clock stops while a window is open and runs again when it shuts. Test:
    tools/page/ledger.js.
- Item 492, named geography (C4 of the outside first-impressions review of 16 Dec: "ranges,
  rivers and seas lettered on the map as an atlas does"). Every world of the looping generators
  now carries up to six seas, six ranges, six great rivers and three lakes, found from the ground
  as it stands (the points of salt water farthest from any shore, the highest land in runs that
  touch, the longest stem to each river mouth, the largest lakes) and named in the tongue of the
  nearest region, from dice of their own seeded by the world: the same world always carries the
  same names, no two features share one, and none takes a region's. The map letters them in its
  quiet ink only where nothing else stands: seas at every zoom, ranges and lakes a step in,
  rivers a step further. View has "Names on the map" to put them away. No engine change: the
  generator, the world's checksum and the pinned table are untouched (crates/web/src/geo.rs
  reads the finished world). Tests: a unit test in geo.rs, tools/page/geo.js.
- Item 493, a neighbour weighed against your pick (C2 of the outside first-impressions review of
  16 Dec: "inspect a neighbour without losing your pick"). Before a game, the map's hover over
  another realm sets it beside the realm picked: regions, people, tools a head, hunger and
  unrest, the better of each pair marked. Over the picked realm, and once play begins, the hover
  is as it was. Test: tools/page/beside.js.
- Item 494, a random-press soak, and the two crashes it found. `tools/page/soak.js` presses
  whatever stands on the screen with seeded dice (buttons, links, the top row, the map, the wheel,
  Escape) between runs of months, and fails on any script error; sixteen worlds across the four
  eras were run on 16 Dec. Fixed: pressing "Decide" (or a window's "Open it") for a question that
  had lapsed since the button was drawn threw and left the card empty; it now does nothing and
  the button goes. Fixed: a word pressed inside a tooltip that had already left the stack put its
  tip a level too deep, and the next close threw, leaving tips stuck open; the stack no longer
  takes a gap.

## 0.146.0

The first screen after an outside first-impressions review (items 478 to 490), the play map in the
projection picked in View (428), and migration counted in figures (459). Page only: the engine
and the pinned table are byte-identical.

- Item 428 (view options), Raven's note of 12 Dec: the play map itself takes the projection picked
  in the View window (the play map's own, a globe, a plain rectangle or a Mercator), not a preview
  beside it. The plane's layers are drawn as before over a box large enough for the part of the
  world the screen shows; a shader then finds each screen pixel's place on the plane by running the
  generator's unfolding backwards (checked against the engine's own tile points), and keeps those
  places until the view moves. Names, towns, carts and every other mark set upright are drawn
  through the inverse of the projection's local bend, so they stand upright at their own size.
  Taps, the tooltip, the drag, the wheel, the keys and the whole-map button follow the projection.
  The choice is kept on this device; an old save's flat map keeps its own. Needs WebGL 2; without it
  the window says so. Test: tools/page/view.js.

- Item 459 (counted figures), lane 2's share: the region card's migration row counts who came and
  who went in counted figures on one unit, each row ending in its exact number and the reasons most
  of them had; the walkers on the roads are the same bare-headed figure, in the ink of why they left.

Items 478 to 490, the first screen, after an outside first-impressions review of 0.145.0 (16 Dec
2026; triage https://claude.ai/artifact/4Zq6HYG9f9kCPtmGuCSr7G). Page only: no engine change.

- 478: the play log is a choice. Nothing is sent until the player answers one card before their
  first game: what a log holds, two buttons of one weight. The answer is kept on the device and
  can be changed in Settings on the start screen or in the menu. A copy with no store (a file,
  itch.io) says it sends nothing. Players of earlier builds are asked once; until then their log
  is off.
- 479: before a game the top row is headed with the realm picked. Food is "Food in store" in
  months, and says "thin" under one; product says "a month".
- 480: the seat's rating shows its food store beside hunger, unrest and strain, and a realm with
  under a month in store is no longer called a calm seat.
- 481: tributary, capitalist, communal and collapsed have glossary entries (who takes the surplus,
  what the ruling line counts, what the order turns into); the Directorate's entry says how it
  forms and falls. The chips on the start card and the map's key open them.
- 482: the seat's contradictions are a list, one row each, with a bar and the share of its limit.
- 483: a change of order in a realm's story is named by its kind (Burghers' revolution, Peasant
  rising, Workers' revolution, Directorate formed, General rising, Liberal charter, Cadre takeover,
  Market restoration, Warlord's tribute, Commune founded, Collapse, Remade from above, Order
  imposed by war, Front turned) in the colour of the order that came of it. "Overturned" is gone.
- 484: each era card says in a sentence why it is milder or harder, its name is set in the
  inscription face, and the band says every era is one world run forward by the engine.
- 485: names on the map keep more room and are checked against the next copy of a looping map.
- 486: the realm picked is washed heavier than the rest and is always named, in the selection ink.
- 487: settings fold at the foot of the card in two groups, This world and Options, each with a
  line on what it does. View joins the start screen.
- 488: nothing on the first screen is under 12px at 1280 by 720.
- 489 (Raven's card, 15 Dec: "Colour wash over terrain"): before a game the map is the ground
  itself with each order's colour laid flat over its land. The dither chart stays for the
  overlays in play.
- 490 (Raven's card, 15 Dec: "Pinned seat, one ordered page"): the realm picked and its rating
  stay pinned at the top of the start card; under them, when you arrive, who rules here, the
  story so far, settings.
- Test: tools/page/firstlook.js.

## 0.145.0

The lanes' work for early access, folded into one release: the look (art slices 1, 2, 6 to 9 and
items 428, 450, 455), counted figures and woodcuts (459, 460), sharing (223) and small fixes (207,
233, 266), and the war's dead as counted figures. Engine untouched: the pinned table is
byte-identical.

- **The unrest tooltip names what was done** (item 207). The engine keeps one mood figure a region, so the page keeps its own book of what the player did that bears on it (acts, decisions, answers to causes, levers turned), with the points the engine said each moves where it says so. The tooltip lists the latest four under "anger at what has been done". Kept in the save.
- **Something to share** (item 223). The world travels in the link: its number, era, map maker and seat after the `#`, so nothing reaches a server. A link opened lands on the start card of that world with that realm picked. "Copy link" on the start card, and a Share box on the Save card: "Copy this world's link" and "Copy your reign as text" (the reign's figures, the chronicle's lines for the realm in those years, and the link), also under each reign's summary when a reign ends. Where the browser refuses the clipboard the text is offered in a box to copy by hand. Page test `tools/page/share.js`.
- Item 233: the Buildings page's line on empty room no longer says the unwaged "are being taken on"
  when they are growing. It now reads: room stands empty for X of the people; they are hired as the
  wage cycle allows, and in a downturn layoffs run ahead of hiring, so the unwaged can grow beside
  empty room. (Wording from lane 3.)
- **The Overview opens whole** (item 266, Raven 30 Nov: the bars "abruptly pop into screen as their data populates"). What is already brewing when a game begins is read before the first frame, so the Overview no longer grows a 300-pixel block on the first day.
- Item 428 (view options): a View window in the menu. The play map keeps its AuthaGraph projection
  and its day and night as defaults; the same world can be looked at as a globe you turn by
  dragging, a plain rectangle or a Mercator, drawn from each tile's place on the sphere. The night
  can be softer (half the dark). The interface takes four text sizes, a dense layout and a calm mode
  with less motion. Kept on this device.
  The other projections steer the play map: the regions' borders are drawn on them, the region under
  the pointer is named, a tap takes the play map there and opens the region, and a ring shows where
  the play map is looking. The play map itself stays on the generator's grid (towns, roads, borders
  and clicks are placed on it); drawing all of that through a second projection waits for after
  early access. Test: tools/page/view.js.
- Item 450 (map icons, finished): the works' signs on the map (granary, road, port, workshop,
  school, fort, waterworks) are small iso blocks with the towns' hard ink edge, not flat squares on
  a dark plate. A works going up shows its standing courses solid and the rest as scaffold.
- Item 455 (finished): the lit sea steps down through three bands of depth, dithered at their
  edges, so deep water reads darker than the shelf. The light comes from where the sun stands over
  the middle of the view (east in the morning, high at noon, west at evening, lower in winter); with
  day and night off it leans a few degrees back and forth as the clock runs. Paused, it holds.
- Item 456 (art slice 1, discipline): the chrome loses its hues. Brand, year, clock, tabs, hovers,
  pressed buttons and window titles are bone and cut lines; a colour stands only where an engine
  figure stands behind it. Chips and badges are plain words in their ink, not boxes. No tracked
  capitals anywhere. The top bar reads as one status strip, labels in the book face. Gains read in
  the growth ink, losses in the loss ink (madder in the press packs).
  Not yet: the top bar rebuilt as a status window with the realm's name plate and counted people
  needs page/16-region.js (lane 3) and counted figures (459).
- Item 457 (art slice 2): Pigment is the default theme. Carbon ground, bone type, the order inks as
  earth pigments (ochre tributary, Prussian blue capital, vermilion councils, manganese Directorate,
  cinder wastes), madder for hunger and losses, verdigris for growth; the class ramp in bone tones;
  corners cut in line2, no gold. A saved choice of another pack is kept.
- **Counted figures** (item 459, art slice 4; Raven's card, 8 Dec: "everywhere people are counted"). People are counted as rows of small pixel figures, Isotype's method: one figure always stands for the same number of people on a page, more people means more figures, the last figure is cut to its fraction, and every row ends with the exact number. A figure wears its class's mark (the owner's hat, the worker's cap, the bare head of the middle and the unwaged) and its class's tone; people below subsistence take hunger's colour. On the realm's Classes page, the region's Classes page, born and dead, Hegemony (bright figures consent, faded ones withhold it), each movement's support, and the People figure's tooltip. New `page/22-figures.js` (`cfRow`, `cfRows`, `cfUnit`, `cfClass`) for the other lanes: migration flows and war's dead.
- The top bar counts its people in figures (item 459, with 456): the classes side by side under the number, in their tones and marks. Shortages, losses and war in the top bar take the pack's hunger, loss and conflict colours instead of plain red.
- **Woodcuts** (item 460, art slice 5; Raven's card, 8 Dec: three scenes before 1.0). Event cards open on a pixel woodcut cut from code: two inks and one pigment from the theme pack, every shape from the event's figures, seeded by the event so a replayed save cuts the same block. A strike or rising (its window and the rising card): a head for every so many out, the works' chimneys by its largest level, lit windows for the hands still at work, smoke when it has risen. The harvest (the Hunger window): a stook for each month of grain in store, bare furrows for the share going hungry, a head for every so many with nothing to bring in. An overturning (its crisis card): the crowd at the seat, the statue down, the new order's banner in its colour. A caption under each says what the shapes count. New `page/23-woodcut.js`.
- Item 461 (art slice 6): the corner logo is drawn, not typed. STRATA cut across the five layers the
  map reads by, lightest at the top as a core sample is, with a cut line between each layer and the
  contradiction triangle as the counter of each A. Drawn dot by dot in the pack's bone and cut
  tones, so every pack repaints it. The VT323 font is no longer loaded. Promo shots of the lane's
  slices are in /mnt/project-files/strata/promo/lane2/.
- Item 464 (art slice 7, last part): the works (granary, road, port, workshop quarter, school, fort,
  waterworks) are raised from a shop. A list on the left shows each work's block and its price a
  month, with the triangle on the one picked; beside it the picked work in full: its block, price,
  months and your treasury, what it does, one Raise button for the region with least of it (or
  "Short N in the treasury"), and every region's row with its own Build. A work you cannot pay for
  dims and stays on the list. Projects keep their place under it.
- Item 465 (art slice 8): carts, trains and ships are low iso blocks drawn the way the buildings are
  (same ink edge, the pack's colours), side on along a way across the screen and end on along one up
  or down it; a load is its good's ink mixed halfway to the cut line. Every picture in a town stands
  on one cell of a 2:1 lattice and the town is drawn back to front, so nothing overlaps. A town's
  works of one kind are one block, a course taller for each more mark (three at most). Zoomed out a
  town shows only its biggest works, or one house.
  A cart passing behind a town goes behind it: after the carts, each town picture whose foot stands
  in front of a cart it overlaps is drawn again over that cart.
- Item 466 (art slice 9): ten theme packs on two shelves. Press: Pigment, Cyanotype, Risograph,
  Woodblock, Bookcloth, Signal (Okabe-Ito inks, safe for colour blindness), Mimeograph. Terminal:
  Gruvbox, Phosphor, Situation room. Each press pack has its own stuff under the grain: paper tooth,
  a riso's ink a hair off register on titles and figures, wood rows, cloth weave; Signal none.
- **The war's dead are counted figures** (W1 with item 459): the war window's dead by class are rows of bare-headed figures in the darkest class tone, one figure for the same number of the dead on both sides, the exact number at each row's end. `tools/page/warlook.js` tries up to four worlds so the window is always tested, and checks the figures are drawn.

## 0.144.1

Fixes (items 272, 222, 342).
- **A realm takes its name from its seat at once** (272): a seat taken in a province of another
  order than the old capital's (a councils' province of a Directorate) named the realm for the
  old order ("Directorate Suya") until the year turned. Test `tests/names.rs`.
- **If the engine faults, the page says so** (222): the clock stops and a card says the engine
  stopped and that reloading goes back to the last autosave, instead of a page that looks alive
  and does nothing. Every call into the engine is guarded. The data files are built into the
  engine, so a bad line in them fails the tests by file and key before a build ships; moving
  player text out of Rust's format strings stays with item 408. Page test `tools/page/fault.js`.
- **The Archive** (342) measured again: it bites at 22% (unrest) and its own channel, the files,
  now moves clarity 12% (5% when logged). Letting the files keep counting past plenty made it
  worse (13%), so nothing changes.

## 0.144.0

Item 444 (ground rent, second slice): **improvement rent**, Marx's differential rent II.
- Where capital raises a farm, a fuel works or a mine on ground the estates hold, the levels it
  adds are kept in a ledger. When the region's lease runs out, every nineteen years (leases run
  out in different years in different places), the ledger passes into rent: a fiftieth of the
  land's yield for each level raised a level standing, at most 6% of the yield. Capital's
  investment on the estates' ground pays less than on its own, for as long as the estates hold it.
- The leak halves under a Land value tax and stops under Land to the nation.
- Kept small: at a tenth a level (2-4% of the land's yield by year 120) it moved the world
  enough to put eight other options under the bite gate's bar. Votes for all raises the
  organisation of the ruled by 0.21 (was 0.19; 9.95% on the gate with the lease ends in).
  Votes for property stirs the seat's streets by 0.1 (was 0.08; 9% on unrest); a deeper wage
  cut instead moved every realm that passes it and put two buildings under the bar.
  `STRATA_LAND=old` restores 0.142 (no land laws, no lease ends). Tests in `tests/rent.rs`.

## 0.143.0

Item 443 (ground rent's politics, the five-systems design part 3): **who takes the rent.**
- **The land**, a new law group under capital. The estates' title stays the custom: rent is
  theirs, as since 0.39. A **Land value tax** owes half of every rent to the treasury: capital
  pays what it paid, the landlords keep half, and their class shrinks with its take. **Land to
  the nation** makes all the ground the nation's: every farm, pit and mine pays rent to the
  treasury, capital's own as well as the estates', the estates' works pass to the realm a tenth
  a year, and the landlords fade to a name. Capital still rules and still takes its profit;
  the bloc of capital and the estates loses some of its unity over it.
- **The landlords take sides on trade.** A tariff raises the home price of grain, and so the
  rent: the landlords back Protectionism, Mercantilism and Isolationism more, and Free trade
  less, than their creed alone says (the corn-law fight; the League's repeal of 1846).
- Measured on the bite gate: Land value tax 19% (the army a treasury can keep), Land to the
  nation 15% (tools); every trade law still bites. `STRATA_LAND=old` restores 0.142.
  Tests `tests/rent.rs`: rent is conserved between the estates and the treasury; Land to the
  nation leaves the estates no land works after ten years; the landlords' corn-law side.

## 0.142.0

Item 468 (war slice W1): **the look of a war.** Page only: the engine and every save are as at
0.141.0.
- **Graves on the line.** Each hundred dead on a line leave an ash cross on it (a single pixel
  zoomed out), placed by the battle so a replay digs the same graves, fading over twenty years.
- **Battles burst once** in ash smoke and bone crackle where the lines meet. Every war colour now
  reads from the theme pack: no gunfire in ochre (the tributary order's ink), no blood in madder
  (hunger's).
- **Push arrows.** A line that has moved carries an arrow the way it is being pushed, longer the
  further it has gone.
- **The war's road**, on the War page, after Minard: a band month by month, higher as the front
  goes your way, as thick as your side's will to fight, with each month's dead of yours under
  it in ash. Drawn from the months the page has seen.
- **The dead by class**, both sides, under the wills: counted figures where lane 3's figures are in
  the page, one figure for the same number on both sides; plain numbers until then.
- Page test `tools/page/warlook.js`.

## 0.141.0

Item 473 (war slice W6): **the war comes home.**
- **The front turns.** When the will to fight of the class a realm exploits is at 10 or under,
  its soldiers are 2 in 100 of the realm's people or more and its clarity is 40 or more, the
  front may turn: one chance in ten a year, twice that when the war is being lost. You are asked:
  Peace at any price (the enemy gets what it asks; your rulers' unity falls), Shoot the
  ringleaders (the odds are shown: the armed force at your capital against how organised the
  soldiers' class is; if it fails, the regiments turn), Give them a voice (weariness shed, your
  rulers' unity falls, the soldiers' class organises), or Let it run: the regiments march on
  your capital, it passes to the order of those who were sent (a commune's soldiers make a
  Directorate) and the new power gives the war up.
- Rulers nobody plays answer by their order: the lords and the Directorate shoot, capital and
  the councils give a voice.
- **Veterans.** Two years after any peace the soldiers come home, the class that died most at
  their head, asking for land (peasants), pay (workers) or a voice (commoners). Where it is
  already theirs they add to their class's organisation; where it is not they found a
  Veterans' League, a cause like any other.
- Measured (8 worlds, 300 years): fronts turned 35 times and made 6 changes of order, in 4 of 8
  worlds (the design's thresholds made 33, in all 8). Table: 3 figures out of band. The question
  is left out of the bite gate: it is asked only in a war whose front has turned.
  `STRATA_TURN=old` restores 0.140. Test `tests/turn.rs`.

- **The front turning rolls its own dice.** A mutiny is rolled on each day a front is ready to
  turn, and those rolls shared the world's stream of chance, so two copies of a world that
  differed by one law drifted apart on things the law never touched; the bite gate read eight
  peacetime options (Fuel works, Concede reforms, two strike dilemmas, Votes for all, Press
  licensing, Established church, the Party) at 7-9%. With a stream of its own they read 10% or more again.
- The Mine costs 4.5 to raise (was 5): with fronts that can turn it read 7% on tools in the
  bite gate, under the pits' 7.5%; now 9%.
- **Measured again once fronts can turn.** The War bulletin is now tried in a war both copies
  are in (it came due at a seat at war in one fork in a hundred); it moves clarity by 23%. Buy
  the war fights at ×1.7 (was 1.5; 9% -> 12%) and Shock and terror at battles ×1.6 with its
  advance ×1.4 (was 1.3 and 1.25; 6% -> 15%).
- Tests read only what they ask about: the subsidy test reads a subsidy paid in the books as
  well as in the stalls; the peace tests skip a seat already owed by an earlier peace or holding
  a subject; the inherited-remaking test skips a seat that also paid for works.

## 0.140.0

Item 472 (war slice W5): **the crisis before a war.**
- **A declaration opens six months of crisis.** Both sides call up and pay their soldiers as at
  war; nobody fights, nobody tires of it yet; allies may be called and leagues may join. The War
  page counts the months down.
- **Either side may back down.** The side declared on gives what was named and is humbled; the
  side that declared is humbled and keeps the infamy it paid. No shot is fired.
- **Rulers nobody plays back down** when the crisis runs out with their side, allies counted,
  under a quarter of the other's strength (the side declared on) or under about three quarters
  (the side that declared). Your call-up counts: a realm called up to General in the crisis
  can send a declarer home.
- Measured (8 worlds, 300 years): 29 declarations in 100 end in a back-down (the design asks one
  in five to one in three; the design's half-strength rule gave 65); provinces changing hands in
  war 33 a century a world. `STRATA_CRISIS=old` restores 0.139. Page test `tools/page/crisis.js`.
- **The plans, retuned for fewer wars.** With a third of declarations ending in a back-down,
  People's war and Shock and terror fell under a tenth in the bite gate. In a People's war the
  enemy now fights at 0.7; Shock and terror advances ×1.25 on a win. Profits tax buys arms at ×1.3 (was
  1.2; it read 8% on the army with fewer wars).
- **The levers are judged in the fighting.** The bite gate now starts the shooting in the copies
  it compares, since a declaration's six months of crisis took half of the year it reads and
  left the plans at 8-9%. All 16 war levers bite (Raid and burn 11%, Attrition 21% once fronts
  can turn, in 0.141.0).
- Tests read only what they ask about: the remake test skips a seat that also paid for works or
  a war in the year (one week of the remaking went unpaid in a thin treasury).

## 0.139.0

Item 471 (war slice W4): **the three levers of a war: who is sent, who pays, and the plan.**
- **Call-up**, five steps on the War page: Stand down (0.9 in 100 hands under arms, the army at
  0.55, weariness at half the pace), Garrison, Partial (3 in 100, where every realm stands),
  General (4.8 in 100, ×1.25) and Total (7.2 in 100, ×1.45, weariness ×1.8). The soldiers still
  come out of their classes' work by the levy. General replaces the reserves: that answer now
  moves the lever. The setting holds in peace, so a realm stood down looks weaker.
- **Who pays**, five steps while a war lasts: Requisition (peasants and commoners live on 8 in
  100 less), Wage stop (workers on a tenth less, owners on a tenth more), Borrow (the treasury,
  as before), Profits tax (owners, landlords and traders on a tenth less, investment a tenth
  less, the army ×1.2 in arms bought) and Expropriate (the arms works to the state, army ×1.3,
  owners and landlords on a fifth less). Every step but Borrow feeds the soldiers off the
  treasury's books, so they are never unpaid; the class the bill falls on loses 15 will to fight
  (40 for the owners expropriated), shown as a cause.
- **War plan**, one for each side of a war: Hold the line, Offensive and Attrition, and one for
  each order: the lords Raid and burn (no land held, plunder, the raided regions at four fifths),
  capital Buys the war (army ×1.5 for twice the pay), the councils wage a People's war in
  defence (the enemy at 0.8, advancing at half the pace, taking nothing from what it holds), the
  Directorate Shock and terror (battles ×1.3, infamy a year). A change costs three months at nine
  tenths. Rulers nobody plays set all three by the odds and their treasuries.
- **Bite gate:** every step and plan moves an outcome by a tenth (12 of 16 at first; Profits
  tax, Expropriate, Buy the war and People's war were strengthened). War levers are also judged
  by months at war, land held and the war score, as the war design measures them.
- **Held in the bite gate as the world moved.** Wars settled sooner and some options slipped
  under a tenth: Fuel works costs 2.5 (was 4; 6% -> 11%), a port draws arrivals at 3.5 in 100 a
  year while there is room (was 3; 9% -> 12%), Right to combine raises the commoners'
  organisation +0.24 (was +0.22) and Established church takes clarity −0.13 (was −0.12), both
  11%. Recognising the union raises wages +0.14 (was +0.11; 9% -> 11%). Attrition fights ×0.35 the battles, leaves the enemy's army at ×0.9 and tires it twice as
  fast (was ×0.5, ×0.965, half again). Raising what armies burn in coal instead moved seven other
  options, so it stayed at 0.06.
- Measured (8 worlds, 300 years): provinces changing hands in war 32 a century a world (27 at
  0.138), wars standing 2.1. Table: 2 figures out of band (3 before). `STRATA_LEVERS=old`
  restores 0.138. Page test `tools/page/levers.js`.

## 0.138.0

Item 470 (war slice W3): **the levy and the will to fight, by class.**
- **Each order draws its army by its own table.** The lords' realms call up the peasants first
  and the lords ride at half their weight; capital's realms call up the unwaged and the workers,
  the petty owners at six in ten and the owners at a fifth; the communes call commoners and cadre
  alike; the Directorate calls the workers and spares capital. The army is still three in a
  hundred of the hands, but it comes out of its own classes' work: a peasant levy cuts the grain,
  a workers' levy the mills.
- **The dead are counted by class.** Each battle's dead are shared among the classes by the levy,
  and the class that gives the officers (the lords, capital and the landlords, the cadre) loses
  them at four tenths the rate.
- **The will to fight is each class's, weighed by its say.** A class loses will for its own dead
  (400 points for all its people) and for its own hands under arms (250); the side's will is the
  classes' wills weighed by their numbers, their organisation and, for the ruling class, double.
  The War page shows each class's will, its say and its dead. The causes "the dead, by the
  classes that bury them" and "hands under arms, by the classes that give them" replace the old
  flat ones.
- Measured (8 worlds, 300 years): provinces changing hands in war 26 a century a world; wars
  standing at once 2.5 against 3.0. The table holds 3 figures out of band as before (changes of
  ruling order in the first 80 years 41, band to 40). `STRATA_LEVY=old` restores 0.137's levy.
- Holding land gathers infamy only in a war for land (a fix to 0.137.0).

## 0.137.0

Item 469 (war slice W2): **fronts, occupation and battles.**
- **A line for each pair of enemy realms that touch**, from −100 to +100, moved by battles about
  once a month. Each side's strength goes to its lines by the people living on each; the stronger
  side wins more battles, and each moves the line a step and kills on both sides, the loser three
  of every four dead. The yearly move expected is the old drift.
- **Occupation:** at either end of a line the side pushing occupies a region across it, or frees
  one of its own. Occupied land turns out half, and the army that holds it takes a tenth of what it
  pays its own realm. Land held is not land owned: **no border moves until the peace**, which signs
  over every region the winner's armies hold (never the loser's last), and a province nobody holds
  only from a war score of +50.
- **Holding land is feared:** a realm gathers a tenth of a point of infamy a year for each region
  its armies hold in a war for land (never in a war for reparations or a humbling), so a conqueror is ringed by leagues as before (with one province a peace, leagues
  had all but stopped forming).
- **The war score** is six parts the people each side's army holds of the other's and four parts
  where the lines stand.
- **Coal and ore go to war:** an army in the field buys fuel and ore in its realm's markets (6 and
  4 in a hundred of what its regions turn out), and fights up to three tenths weaker short of fuel
  and a fifth short of ore. The pits still read 6-16% on the bite gate at random across five
  settings of the burn, so they stay judged at 7.5% (Raven's card, 0.135, "until war") until the
  war slices are done.
- **On the map**, held land carries sparse diagonal ticks in the occupier's colour, and each line is
  a bone trench on the side being pushed back, its teeth toward the enemy, deeper as the line moves.
  **The War page** shows each line and the last battles.
- Measured on 8 worlds over 300 years: provinces changing hands in war 25-26 a century a world
  (33 before); realms ended outright by a breakthrough 1.5 a century (18.8 before), as land now
  passes only by treaty. Table re-pinned: 3 figures out of band, as before.
- `STRATA_FRONTS=old` (native) restores the war of 0.136. Page test `tools/page/fronts.js`.

From the other lanes:
- **Pacing is tested on the built page (item 220).** `tools/page/pacing.js` plays three eras for 40 years at speed 5, answers each card with its first choice and holds the clock's stops a decade between 0.4 and 4 (`tools/page/pacing-budget.json`; 0.92 at 0.136.0). CI gains a fourth job, `page`, that builds the page and runs the smoke and pacing tests on it. Engine untouched.
- **Sound is one press away (item 437).** A Sound button beside Dyslexic in the top bar, and the M key, turn all sound off and on; the Sound card's box and the button agree. A player whose system asks for reduced motion starts at a lower volume with no hover ticks, until they set the sound themselves. Page test `tools/page/mute.js`. Engine untouched.
- **A promo recorder (item 447).** `node tools/promo/record.js [seed] [era] [seconds]` records one uncut take of a seeded world at speed 5, every card answered with its first choice, to `out/promo/` as .webm and .mp4.

## 0.136.0

Item 477 (trades and their tempers, slice T4) with item 464 (art slice 7, the works yard).
- **The works yard:** the realm's Build page draws a tile for each building as the map draws it,
  taller the more levels of it the realm has, with ten marks for its good under it (hollow, in
  hunger's colour, for the share short). Pick a tile and the building opens in the section below:
  its hands as counted figures (lit for those housed, dim for those at home) with the exact
  number, its goods marked, its price read against its worth, its owners, and each region's row
  with − + +5 as before.
- **Sites rise:** a site in the queue is its building drawn course by course from the ground as
  the months are worked, under a faint outline of the whole, in place of the yellow bar.
- **The forecast:** hover or focus a build or method button and the box under the section shows
  the region ten years on: hands won or lost by trade, the exploited class's organisation and
  clarity, the tempers, unrest, hunger and the skilled drift. Two copies of the game run on the
  same dice, one with the order and one without; the game itself is not touched, and the answer
  fills its own box only (rule 388). `forecast_works` in the web crate.
- **The workforce strip:** a region's Buildings page opens with its trades as counted figures, one
  group a trade, so a pit town and a clerk town look different at a glance.
- Engine untouched: the pinned table is byte-identical. Page test `tools/page/works.js`.

## 0.135.0

**The pits are judged at 7.5% on the bite gate until war (W2)**, on Raven's card ("Let pits sit at 8-10% until war"): with trades acting, what a Fuel works or a Mine digs and what its town costs in strikes and deaths nearly cancel, and both read 7-13% across world sets whatever the lever (`bite::PIT_EXEMPT`, `PIT_BITE`). Every other option is still held to 10%.

Item 476 (trades and their tempers, slice T3): **skill.** A trade's skill now acts.
- **Staffing:** a trade asking more skill than the region's schools give is worked one method
  lower. A region staffs skill 0.65 with no school and 0.15 more per level of school, so
  machinists need one level and engineers two. The Buildings page says how many a trade needs.
- **The premium:** skill past the order's usual bargains for the wage as a union does, and the
  premium comes out of profit.
- **The skilled drift:** one creed per class becomes a mix. A share of the working class, in
  proportion to the realm's skill past the usual, takes the creed of whoever pays the premium:
  the Open Ledger under capital and the lords, the Doctrine of Order under the councils and the
  Directorate. That share's stance on every bill and its consent are that creed's. The Hegemony
  card shows the share.
The Mine costs 6 to raise and the Peace of the realm loosens the lords' grip a little more, so each still
changes something that matters. `STRATA_TRADES=off` runs 0.134's engine without trades. The premium is paid only past the usual skill, never
taken off below it: a discount cut the wage of every region given a Fuel works or a Weaving mill
(their hands need little skill), and both read 7-9% on the bite gate. Votes for all organises the
exploited a little more (+0.19). Table re-pinned: 3 figures out (capital unrest ceilings at 10%
and 14%, early capital hunger 0.04).

## 0.134.0

Item 475 (trades and their tempers, slice T2): **what is built now shapes how its workers
fight.** Three of a trade's tempers act, each by how far the region's housed trades stand from
what its order usually works by, so a region that works as usual runs as before:
- **Gather:** the organising rate reads how many work together in the trades under a roof, not
  only how many have a roof. Powered pits and mills organise faster than workshops.
- **Danger:** dangerous work kills among those who do it (up to one in a hundred a year past the
  usual) and teaches them who rules them, at half the weight of want.
- **Hold:** where stopping a trade stops the rest (tools, fuel), those who work weigh more in the
  realm's politics and their strikes reach further.
**A pit level holds half again the hands** (`PIT` 1.5: 150 to a level of the Fuel works or
the Mine, where other works hold 100): coal and ore were dug by many hands with little machinery.
Without it the pits' new politics outweighed what they dig, and both buildings read 7-11% on the
bite gate whatever their price; with it 16-17%. The Fuel works and the Mine cost 4 and 5 to raise,
a strike in a held trade reaches half as far again as its hold (`HOLD_STRIKE` 0.5), the Guild
charter's tribute is +0.1, and a powered method turns out 1.85 times what a hand does (from
1.75). Skill follows in slice T3. `STRATA_TRADES=off` runs 0.133's engine. The table is
re-pinned: 3 figures out (early capital hunger 0.04; capital unrest ceilings 10% and 15%).

## 0.133.0

Item 474 (trades and their tempers, slice T1): **every building names the trade it hires.** A
mine worked with tools hires miners, a powered mill mill hands, a powered toolworks engineers:
24 trades, one for each good and method, in `trades.txt`. Each carries how many work together
(gather), what the work does to the body (danger) and the years it takes to learn (skill); a
fourth, hold, is read from how much of the region's other work draws on the trade's good. The
Buildings page names the trade on each building, its tempers one hover away, and leads "who works
how" with the region's four tempers. Nothing in the engine reads them yet: slices T2 and T3 will
make them move organisation, clarity, deaths, wages and creeds.

## 0.132.0

Item 433 (superstructure slice 5): **owners, civil society and drives.** Apparatuses now have
owners. Under capital, capital raises presses of its own and the church temples of its own, each
with its own staff and its own line: the state's line reaches only what the state owns, and the
Hegemony card shows every other owner's apparatus beside the state's with the creed it preaches.
Two new law groups decide who may own. **The press:** Press licensing (capital may keep one press
a region under the state's licence), Freedom of the press (capital and the movement
print freely), State press (every press but the state's is shut). **Faith and the state:**
Established church (only the state keeps temples, and the ruled give working time to its tithe), Toleration (the
church raises its own, kept by a tithe on the faithful), Separation of church and state (the
temples pass to the church, one to a region, and the state keeps none). The Right to combine lets
the movement of the ruled raise its own halls as it organises; the Combination act shuts them.
**Drives**: literacy, revival, rectification and the war bulletin, one-off campaigns that hold
intellectuals for their years and work through the apparatus they need. Under the councils the
**Party** can be raised. Each new option passes the bite check (rule 295) on both world sets.

Also: the class breakdown names each lean by order and class, so capital's leaders are no longer
called vanguard (item 462); the bionic-text button is hidden for now, its code kept for an
accessibility pass after 1.0 (item 463); open sea at the map's four fold points, so continents
rarely meet their own turned copy in a bowtie (item 467); the fold seas are generator 5, so
older maps stay as they were. The press and faith laws bring the treasury nothing: a yearly fee
paid in every realm let the realms that did not build catch up with those that did. Charter of
the commons, Guild charter and Rectification act a little harder, so each still changes
something that matters. A realm born in the middle of a year can run a drive without crashing.
Five more options act a little harder so that each still changes something that matters: the
Waterworks, the Fuel works (cheaper to raise), Courts, the War bulletin and two answers to
Arrivals at the gates. Table re-pinned: 4 figures out (capital and Directorate unrest ceilings
at 10% to 14%, early capital hunger 0.04).

## 0.131.0

Item 432 (superstructure slice 4): **doctrine and congresses.** The ruling creed can now be
amended. Every five years (or at once in an organic crisis, or after a change of order) a
congress may move the creed's stance on up to two laws by a half or a whole step. The ruled
read a creed by the laws in force, so a creed widened toward them wins their consent; each step
away from what the ruling class believes costs that class's approval (0.3 a half step, fading
over ten years, at most 0.6). Each creed has a core law that cannot be amended against its order
(the assemblies' rotation, laissez-faire, the right of the sword, the binding plan). Past two
whole steps of drift the faithful split away under the old name (the Old Ledger, the True
Covenant...): the realm keeps its amended creed, but its own ruling class reads the laws by the
creed as it was. Realms nobody plays hold congresses too, one step toward the strongest class
outside their rulers' creed, when their consent has failed. Congresses change stances only
(rule 289). The Doctrine card sits under the realm's hegemony on the seat's page.

Measured by the consent it wins (Raven's ruling, 9 Dec): under the stances-only design a
congress moved unrest and output under 8%, so its bite is the ruled class's consent. With the
design's quarter steps that read 9.95%, under the gate, so a step is now a half (an amendment a
half or a whole) and the schism line is doubled to match: 23% and 16% on the two world sets.
Realms nobody plays still amend by a quarter, so the world's history holds where it was. Table re-pinned: one figure out, as before. `STRATA_SUPER=off` is
unchanged.

The bite gate held in the new world: calling up the reserves sends more to the front (+0.18,
militia +0.34), a works council without powers quiets the workers more (-0.05), votes for all
organises them more (+0.17), free trade in labour cuts wages more and deepens plant more
(-0.22, tools +0.16), and a mine costs less to keep (draw 0.007). The building-pace test now
holds the usual pace to the people counted before the year's arrivals, as the levels already
were: a sixth of a province can arrive in one year.

## 0.130.0

Item 441 (the five 1.0 systems, part 2): **births and deaths by class.** Each class now grows or
shrinks by its own income and its own share starving, on the single rate's old curve: a class
below the bread line loses people while the one living on its labour gains them, and a region
grows by the sum. What a child is to the household weighs the births: peasants 1.15 (hands on
the land), workers, the unwaged and the commoners 1, petty owners and traders 0.85, owners,
lords, landlords and cadre 0.7 (property passes whole). Shares stay set by the order and its
plant, so more workers' children are more hands for the order to place, not more proletarians
by birth (Capital I, ch. 25: the surplus population is made by accumulation, not by births).
`STRATA_BIRTHS=off` gives the single rate back, bit for bit.

- The first draft (births falling with tools squared, against a fixed death floor) left 297
  thousand people at year 300 where the single rate left 937 thousand; it was set aside. This
  one leaves 855 thousand (881 thousand in 0.128).
- Table re-pinned: 1 figure out (late capital hunger ceiling 15%), one fewer than 0.128. Era
  badges re-measured.


Bite gate held with births on: six options had slipped under 10% in the new world. Taking the
blacklisted men back organises them more (+0.095) and the right to combine more (+0.22, wages
+0.05). The rival
shrine also organises the lords (info -0.13, rulers' organisation +0.05), writing off stock
costs more plant (tools -0.07), the guild charter takes more tribute (+0.065), and a mine is
sunk in 2.25 months, not 2.5. Table re-pinned (one figure out, as before); the eras' usual
starts re-read.

## 0.129.0

Raven's QA notes of 6 December, the rest (items 450, 454, 455):

- **Map pictures stand as blocks** (450): every building, house and seat's mark on the map is
  drawn in the pixel artist's isometric (two across for one down), its picture on the near face,
  its depth in shade on the right and in light on top, with a hard one-pixel edge of ink. The
  soft, half-clear dark edge round each picture is gone; so are the half-clear edges round the
  banners and works.
- **A level for each sound** (454): the sound card has its own slider for the bassline, the slow
  pad, the ambience, the hover ticks and the event and news sounds, beside the overall volume
  and the music's. Each level is set before its echo and hall, so they follow it. Kept on this
  device.
- **The sea and the land, lit** (455): the wave squiggles give way to a light pass drawn on the
  graphics card over the ground, reckoned in blocks of screen pixels and stepped through a few
  levels with an ordered dither: swells that run with the wind, sun glints on their faces, deep
  water darker, foam on the surf line, and on land the sun coming and going under drifting
  cloud. It is dimmed by night, moves only while the clock runs and holds when paused. Without
  WebGL the ground is drawn as before. Within the frame budget (p95 16.8 ms playing).
- The living-map page test zooms out to the whole map before it checks that nothing is drawn
  there, since a seat taken now opens on the whole realm (451).

## 0.128.0

Item 288 (closes superstructure slice 3, item 431): the old direct pushes on unrest and on the
ruled's clarity in laws, decisions and dilemmas are rewritten as material effects, as rule 289
asks of new ones. 136 effect lines changed.

- **Clarity became information.** A push on the ruled's clarity is now `info`: what they can
  learn of their conditions (`Region::info_base`), which consciousness reads. It is set once and
  stays; it is not repeated each year a law stands, and a repeal takes part of it back.
- **Unrest became what people have.** Under the lords a push on unrest is now tribute (a quarter
  of the push), under capital the wage share (a quarter, the other way), under the Directorate
  and the councils the price of bread (`hunger`, half). Answers to dilemmas and decisions carry
  1.6 times the laws' rate, since they act once. A law's bread prices now hold each year it
  stands, as its push on unrest did.
- **Hand-tuned where that was not enough** (the bite gate's 20 short options, then 4): the
  Ten-hour day now drives mechanisation (tools +0.2, as the factory acts did), Votes for all
  grows the unions, One-man management and Four-day week work through tools, the Thaw loosens
  the party's hold, and several answers organise or disorganise the ruled. Hunger pushes on six
  laws that burden the ruled (five of them the Directorate's) were taken out: carried by every
  realm, they put four hunger ceilings out of their bands.
- **Two holdouts.** Votes for property and the Closed list keep their old push on unrest beside
  new material effects (a militia, a weaker vote for the ruled): nothing material moved their
  realms past 10%. Logged on item 288.
- Realms nobody plays now feel these laws too, since they apply a law's material effects: the
  lords hold 15% of the map at year 80 (32% in 0.127). Table re-pinned: 2 figures out (late
  capital hunger ceiling 15%, late Directorate 10%). Era badges re-measured.

Raven's QA notes of 6 December (items 451 to 453):

- **Taking a seat shows the whole realm** (451): the map frames the realm's own squares, with a
  margin, zoomed as close as the whole realm allows; on a looping world the realm is measured
  the short way round the seam. Loading a save does the same.
- **The line leaves the Overview** (452): its graph, its aims and the legacy now open from the
  line in the top row, and hovering anywhere on a figure of the top row opens its panel. Every
  figure there that has a history (treasury, line, food, product, people, tools, hunger,
  unrest, regions) shows a graph of it with its change since a year ago, above what pushes it
  up and down where the engine keeps that (the treasury's books, the terms of hunger and
  unrest, food made, eaten and brought in).
- **A graph being watched moves** (453): the page keeps each figure month by month from the
  moment play begins, its newest point moving with each week's beat, and an open panel redraws
  as it changes. The engine's years fill in before that. The line is read as it stands today
  (`Sim::line_now`, the year's reckoning on today's figures), so it moves through the year
  instead of once at its turn; the reckoning itself is unchanged. This narrows rule 388 for
  graphs being watched; pages of prose still hold still.

## 0.127.0

The superstructure, slice 3: the cost of rule (backlog item 431; design approved by Raven on 5
December, slice S3). Hegemony now acts, and only on material things. `STRATA_SUPER=off` runs the
engine bit for bit as 0.125.0.

- **Collection.** Of the tribute, tax and levies owed, a region hands over 0.85 + 0.15 x its
  hegemony. Under the lords the tribute withheld stays in the villages; under the other orders
  the treasury's take falls.
- **The cost of force.** The same pay for soldiers and police buys 1 / (1.6 - hegemony) of the
  force: dearer where nobody consents, cheaper where everyone does. (Thesis, the design: the
  upkeep rises. Counter, measured: charged as upkeep it came off the table, and three hunger
  ceilings left their bands, the Directorate's at 10 to 13%. Synthesis: the price is paid in
  force, not in bread; a Security setting buys less repression and a smaller army.)
- **Compliance.** What a law does to the ruled (wages, tribute, hunger, the bound, and the old
  pushes on unrest and clarity until item 288 rewrites them) works at its compliance where it
  stands, when it passes and each year it stays; its bind on your own levers holds in full.
- **Courts** can be raised in every order. Each level takes a quarter of the gap to full
  compliance, full collection and the cost of force at full consent.
- **Measured.** 260 options on the bite gate. Three fell short and were given material routes:
  Courts (13 and 11%, after they were made to cheapen force), Free trade under the lords (tools
  +0.08, 24 and 45%), Levelled pay (its push on unrest became the cadre's organisation -0.12, 11
  and 11%).
- Table re-pinned: 1 figure out (late capital hunger ceiling, 12%). Era badges re-measured.
- Page: the Hegemony page shows what a region collects and what its force costs, and each law's
  compliance with the courts counted. Glossary: hegemony and compliance say what they now do.
- Births and deaths by class (441), drafted to share this re-pin, wait for their own release:
  as drafted they shrank the median world at year 300 from 0.94 to 0.30 million, since births
  fall with the square of tools while deaths keep a floor.

## 0.126.0

The superstructure, slice 2: intellectuals and apparatuses (backlog item 430; design approved by
Raven on 5 December, https://claude.ai/artifact/PPP4cVvbiA5RpS4StwMdXL, slice S2).
`STRATA_SUPER=off` runs the engine bit for bit as 0.125.0.

- **Apparatuses in data** (`data/apparatus.txt`): Temple, Press, Hall and Festival, raised a level
  at a time (to 3) in a region of your realm for 30 times the level. Courts and the party are in
  the data but are raised from slices 3 and 4, when they set how far laws are obeyed and hold the
  congresses. The school is the School work, as before.
- **Intellectuals**: a realm's stratum, one post for each level standing, kept at 3 a post a
  year out of the treasury. It can feed at most as many as half its income pays for, grows a
  tenth a year (at least one), and loses a sixth in a year its keep goes unpaid. Each holds a
  creed: those of an older order teach its creed until they retire, a twenty-fifth a year. An
  apparatus understaffed works at its staffed share.
- **What they do**, only through the inputs of consciousness and scaled by the hour: the temple and
  the press add to the ruling creed's propaganda (as far as the stratum holds that creed), the
  press adds information, the hall organises the ruled, and the festival gives working days to rest
  and preaches. **The state's line** (Censored, Guided, Customary, Lenient, Open) multiplies the
  propaganda of the order and of its apparatuses (3, 2, 1, a half, none) and their information.
  **Propaganda fails on the hungry**: its pull on a class is multiplied by one minus its want.
- **Measured.** Every new option bites on both sets of sixteen worlds: temple 26 and 28%, press 21
  and 22%, festival 20 and 19%, hall 13 and 13% (thin, judged on 32 worlds), Censored 25 and 28%,
  Open 18 and 20%. The first draft's numbers moved clarity 1 to 4%, so the effects are several
  times the draft's; a line on its own, with nothing raised, barely moves anything, so it is
  tried where the seat has a temple. Realms nobody plays raise no apparatuses yet (their
  congresses and drives come with slices 4 and 5); a temple at every seat measured too strong on
  top of each order's own voice (two of the table's revolution bands fell out).
- Table re-pinned: 1 figure out (late capital hunger ceiling, 13%), down from 2. Era badges
  re-measured.
- Page: the Hegemony page gains intellectuals badges (held of the most the income can feed,
  staffed, unpaid, their creeds, the line), the line's five settings at your seat, and a row per
  apparatus with its level and a Raise button. Glossary: intellectuals, apparatus.

## 0.125.0

The superstructure, slice 1: hegemony read (backlog item 429; design approved by Raven on
6 December, https://claude.ai/artifact/PPP4cVvbiA5RpS4StwMdXL, slice S1). Computed and shown;
nothing acts yet, and every world runs bit for bit as in 0.124.0 (the sums agree).

- **Consent by class** (`superstructure.rs`). A class reads its world through the ruling creed
  for 1 - own, and through its own creed for own = 0.5 + 0.5 x clarity; consent is the first
  part plus the second as far as the two creeds agree on the laws in force (1 - the mean stance
  gap / 2, a half where no law in force names a creed). A class of the ruling creed consents in
  full. **Hegemony** is consent by people over everyone outside the ruling class.
- **The hour**: 0.5 + 1.5 x the larger of layer 2's fetter and the crisis risk past halfway,
  settled under 0.9, stirring to 1.5, open above. Measured on eight worlds
  (`examples/hegemony.rs`): read whole, the risk called four regions in five open in every
  century, so it counts only past halfway to breaking (`RISK_FROM`).
- **Fit and compliance** of each law in force: fit = 0.5 + 0.5 x clout-weighted stances, as a
  bill is backed; compliance = 0.3 + 0.7 x (half fit, half hegemony).
- **Organic crisis**: hegemony under 0.35 with no rival creed holding half the ruled's reading.
- **On the page**: a Hegemony page on the Realm and Region tabs, badges first (hegemony, the
  hour and what raised it, an organic crisis, the rival creed's hold), one bar a class (read
  through the ruling creed, own creed agreeing, own creed against) with the laws they stand
  apart on, and the laws' fit and compliance. A Hegemony view on the map stains each seat in the
  colour of the order its ruled read toward, stronger as they withhold consent, red in an organic
  crisis. Glossary: hegemony, consent, the hour, compliance. Page test `tools/page/hegemony.js`.

## 0.124.0

Skills that travel (backlog item 440; design approved by Raven on 6 December:
https://claude.ai/artifact/NtXi1JCGerr34mu4BJf7ou, section 4). Know-how leaks; machines cost.

- **Know-how leaks along the lanes and over the borders** (`skills.rs`). Each year a region's
  investment in tools buys 1 + 0.4 x gap x reach as much, where the gap is how far its land
  neighbours' and trade partners' tools stand above its own (in log terms, at most 1), and reach
  rises from 0.3 with no school to 1 with three. Partners count by the goods that crossed;
  one behind a tariff or mercantilism counts at half, an enemy at war not at all. A region that
  leads learns nothing, and one that does not invest gains nothing: catching up still takes
  accumulation. No new figure is kept.
- **Skill in the migrants' hands.** Wage workers and small owners who arrive from a region
  with better tools raise the tools where they settle (0.5 x their share of the people x the gap).
- **Hire foreign engineers** (Buy the foreign plant under the Directorate), a decision for 140:
  for five years the region learns from its best partner's plant at twice its reach, and the
  first works go up at once (tools +12%). Bites 22% to 28%.
- On the region card, a know-how badge row: what investment buys here, and the engineers' years
  left, with a glossary entry, Know-how.
- Measured on eight worlds (`examples/skills.rs`): regions behind their partners at year 60
  close 14% of the gap by year 110, against 7% without it. The leak was drafted at 0.8; at that
  strength late capital's tools rose 40% and the Weaving mill (7%) and the Mine (10%) stopped
  biting, so it was halved (rule 295 decides). `STRATA_SKILLS=off` is the engine as before, bit
  for bit.
- Balance table re-pinned: 2 figures out, as before (late capital and Directorate hunger
  ceilings, 15% and 10%); people at year 300 871,457.

## 0.123.0

Enclosure and the flight from the land (backlog item 439; design approved by Raven on 6
December: https://claude.ai/artifact/NtXi1JCGerr34mu4BJf7ou, section 1). The first of the five
1.0 systems.

- **The lords' land is hedged into farms** (`enclosure.rs`). Each lords' region carries a new
  figure, enclosed (0 to 0.6): the share of its commons and open strips taken into consolidated
  farms. Each year it grows by 0.002 x the towns' drive (1 + 2 x the traders' growth over their
  base share) x the law: 5 under an Enclosure act, 1 under custom, -2 under the Charter of the
  commons, which gives the commons back. Its outputs are people without land and rent: the
  lords' unwaged are 5% + 35% of the landless share (a quarter of the region at 0.6), the lords'
  tribute rises by 0.1 x enclosed, and the harvest only by 15% x enclosed. The evicted need no
  new code to leave: the unwaged already walk to the towns where hands are wanted.
- **Brenner's English road.** Past 0.3 enclosed, a lords' crisis that would have the lords give
  ground turns them into landlords instead, and capital follows.
- **The Enclosure act**, a third answer in the lords' Land and labour group beside the Charter
  and the Corvee law. Lords and traders back it; the villages and the levellers oppose it.
- **The hedges come down**, a question when the hedges went up fast last year (as fast as 0.05
  in five years) and the villages' organisation is above 0.3 (Kett's rising, 1549; the Midland
  Revolt, 1607): hang the levellers (the villages bound tighter), give back a tenth of the
  enclosed land, buy out the tenants (they keep a farm, so fewer go unwaged), or let the hedges
  stand.
- On the region card, a badge row for the enclosed share, whether the hedges are going up or
  coming down, and the tenancies bought out, with a glossary entry, Enclosure.
- Measured on eight worlds over 50 years (`examples/enclosure.rs`): custom encloses 11% of the
  lords' land, an Enclosure act everywhere 46%; the lords' unwaged rise from 9% to 21%, and the
  flight from lords' regions to capital's grows from 0.5% to 3.9% of capital's people. All four
  new options bite (rule 295): the act moves unrest 53%, the question's answers move
  organisation 28% to 82%. Tests `tests/enclosure.rs`. `STRATA_ENCLOSURE=off` is the engine as
  before, bit for bit.
- **The police's files keep counting past plenty** (`Region::known`, `plant::KNOWN_MAX` 2):
  what data takes from organising (`FILES_ORG`, back to 0.05) now grows until data is twice as
  plentiful, where it stood still at plenty. With enclosure, data was plentiful nearly
  everywhere and another Archive changed nothing (9% on the bite check); it now reads 16%.
- Balance table re-pinned: the same two figures out as before (the late capital and Directorate
  hunger ceilings, 19% and 10%); the lords hold fewer regions in the middle centuries and
  capital more; people at year 300 849,773.

## 0.122.0

People move between regions, release 3 of 3 (backlog item 418): the move made visible. Item
418 is done.

- **People on the road.** Last year's moves walk the roads of the living map, from the seat of
  the region they left to the seat of the one they reached (straight over where no road runs):
  a walker for every 40 people, 4 a flow at most, none for fewer than 10. Those who fled a war
  wear war's red; the rest the colour of the order they left, yours where they left your realm.
  They walk on the caravans' clock, so only while the game runs (rule 388), only as near as the
  roads are drawn, and they peel with the Relations stratum. The engine hands them over as
  `moves_json` (from, to, people, why, the class most were).
- **Who came and went.** The map's tooltip says how many came to a region last year and how
  many went, with their two main reasons; the region's card has a badge row (came, went, the
  reason most had), with a new glossary entry, Migration.
- **The year's largest flow joins the legends**, one line a year at most (the world's largest
  flow from one region to another, where it took at least 1% of the region it left and 50
  people, and was not told in the last ten years): "340 people fled the fighting in X for Y, over
  the border." About one year in two has one (`examples/flows.rs`). It has its own title on the
  legend banners, People on the road, and its own sound, Arrivals. A record only: nothing in the
  engine reads it.
- Page test `tools/page/migration.js`: the walkers follow the flows in number, are drawn only
  near, hold still when paused, walk while the clock runs and go with Relations.

## 0.121.0

People move between regions, release 2 of 3 (backlog item 418; design approved by Raven on 5
December: https://claude.ai/artifact/1FXBrEhGdvRfSgzNjJ9H6h). The player's levers over who moves.

- **A new law group, Movement of people**, copied from Victoria 3's migration laws under the
  standing rule, for every order (`border =` in laws.txt, `migration::border_sides`). Free
  movement opens the realm's exits and entries to all. Papers halve the exits and let in only
  those who come to fill open hands. Closed borders let no one cross either way: refugees are
  turned back and stay home. Residence papers (councils and the Directorate) are papers at the
  border and hold peasants and commoners in their own regions inside the realm too, refugees
  excepted. With no law, custom keeps each side half shut, as in 0.119. A crossing passes what
  the home realm lets out times what the other lets in. Capital's creed backs free movement, the
  lords' closed borders, and the levellers split.
- **What each costs and brings** (rule 289, on material things; rule 295, each moves its realm
  by 12% to 34% on the bite check over two world sets): free movement squeezes less tribute
  from villages that can leave, lowers wages with a wider reserve army, and brings trades with
  the hands (tribute -0.08, wages -0.06, tools +0.2). Papers keep a register and match hands to
  the works but keep half the strangers' crafts out (rulers' unity +0.16, hands at work +0.07,
  tools -0.14). Closed borders man the posts and shut out every craft from abroad (rulers'
  unity +0.12, tools -0.2). Residence papers keep every household on the plan's books (cadre
  privilege +0.18, rulers' unity +0.1, tools -0.18).
- **Settle the new lands**, a decision for the lords and the councils: settlers go from a fuller
  region of the realm to its emptiest, no further than leaves the two as full as each other
  (`Sim::send_settlers`), and break new ground there (land +0.15, tools +0.08).
- **Arrivals at the gates**, a question when newcomers pass a fiftieth of a region's people in a
  year (`came` in dilemmas.txt): house them (the granary feeds them and they build their
  housing), set them to work (hands at work up, wages down), turn them back (eight in ten of
  those who came from abroad that year sent home, `Sim::turn_back`), or let them find their
  own way.
- **Old laws gain a say:** under the Corvee law the villages bound to the lords' works hold half
  the peasants who would leave (`migration::CORVEE_HOLD`); under the Charter of the commons a
  crowded village feels its want of land half as much (`CHARTER_LAND`). Enclosure's push off
  the land waits for item 439.
- **Sound starts as Raven set it** (6 Dec: "these should be the default sound settings for new
  players"): sound, bassline, slow pad, ambience and hover ticks all on, volume 75%, music 95%,
  the 16-bit mix. A player's own saved settings still win.
- The page words the new effects ("hands at work", settlers, turned back). The bite example
  takes several filters split by `|`.
- **Tests** (`tests/migration.rs`): closed borders let no one cross; free movement moves more
  across borders than custom; residence papers hold the villages.
- **The balance table is re-pinned** (`tools/table-pinned.txt`): 2 figures outside their bands,
  late hunger ceilings of capital (15%, was 8%) and the Directorate (11%, as before). The capital
  figure moved with the border mechanics alone (the laws without their effects gave 15% too)
  and reads 11% to 15% as single laws are taken out, so it is the eight worlds' chaos around a
  figure already at its edge: for the balance pass. People at year 300: 890,944. Era badges
  re-measured (`examples/eras.rs`): at year 80 capital holds 62% of the map and the lords 27%.
- **The Archive's files bear harder on organising** (`plant::FILES_ORG` 0.05 to 0.07): with the
  border laws the Archive read 9.7% on the bite check over 32 worlds, under the 10% bar; it now
  reads 13% and 17% on the two world sets.

## 0.120.0

Sound (backlog items 434, 435 and 438, first slice; the sound bench Raven approved on 6 December).
Page only: the engine and the sim are untouched, and the 52 same-engine checksums match 0.119's.

- **Every sound is made as it plays**, from data in `20-sound.js`: no recordings. One tonal
  context pitches everything (item 438): a pentatonic key, major or minor as the player's own
  realm stands (growth, hunger, wages, unrest and strain, war), with a dead band so it does not
  flicker. At each year's end the tonic moves a semitone up after a better year and down after a
  worse one, wrapping within an octave. No era progression: the key follows the realm, never the
  calendar.
- **Each order has its own voice**: the lords plucked and slow over a sub, capital in bright
  squares with a machine echo, the councils three-fold and swelling, the Directorate narrow as a
  radio channel. A short bassline in the order's own rhythm sits under everything.
- **A few events heard** (item 435): a revolution, a war, a peace, a rising, a crash, a famine, a
  crackdown, a strike, a law, a works opening, only in the player's own realm, and never two
  stings within a breath. The year's end closes in the order's own way, with a layer for the kind
  of year it was. Dilemmas and event cards open with their own sounds; buttons, tabs and backs
  click. Hover ticks only if asked.
- **A Sound card** on the start card and in the menu: sound on or off, volume, music, bassline,
  a slow pad, ambience, hover ticks, and how coarse the mix is. Kept on this device. Nothing is
  told by sound alone (item 437): every sound answers something already on the page.
- Built in the sound thread (PR 3); hooks wrap `pull`, `yearCard`, `dilemmaCard` and
  `eventCard`, so no other part of the page changed for it. Test: `tools/page/sound.js`.
## 0.119.1

- **A question can always be answered.** A dilemma holds the clock until it is answered, but
  every answer was greyed out when the realm's treasury was in debt, the free one too, because
  "free" was read as "costs no more than the treasury holds", and a treasury below zero holds
  less than nothing (Raven, 6 Dec: "Ringed by enemies" at year 169 in a council realm, a soft
  lock). Now an answer that is free, or pays, can always be given (`dilemmas::can_pay`), for
  the card, the answer itself and standing answers alike. Test: `tests/seat.rs`,
  `every_question_can_be_answered_from_debt`. A save stuck on such a card loads and plays on:
  saves replay the game, and the card comes back with its free answer open.

## 0.119.0

People move between regions (backlog item 418, the first of three releases; design approved by
Raven on 5 December: https://claude.ai/artifact/1FXBrEhGdvRfSgzNjJ9H6h). Engine only: the laws
and the decision come in the second release, the trails on the map in the third.

- **A yearly movement of people** (`migration.rs`), once the year is reckoned. Hunger, lost work,
  land too full and war push people out; a better real income, open hands at the plant and room
  pull them to the region's land and sea neighbours. A border between realms halves the pull and
  a war shuts it; another culture halves it too, until regions can hold several.
- **Open hands are room past the local unwaged.** A plant's spare places draw hands from next
  door only once the region's own unwaged are taken on: the reserve army at the gate is hired
  before anyone walks in (`open_hands`).
- **Class by class.** Wage workers follow wages even when nothing drives them (free in the double
  sense); peasants move unless their villages are bound; commoners half as freely, petty owners
  and traders a little. Lords, landlords, capital and the cadre never move: owners move capital,
  not bodies.
- **The order sorts the newcomers.** Under capital and the Directorate they arrive as hands
  looking for work, and employment falls by the head count, so wages are pressed down where they
  land and up where they left. In the lords' land a peasant family is taken in, but a wage
  worker finds no strip and labours by the day.
- **The lords answer flight**: the bound villages rise with the share of peasants who left, as
  far as the lords are organised, and bound villages hold their peasants at home.
- **Refugees** leave the front, 4% of a front region's working people a year, for neighbours not
  at war and not already going hungry.
- **Smelting at the pithead** (Raven's cards of 5 December). Once people could move, a Mine's
  jobs were matched by neighbours moving in and its ore sold to the world, so it moved its own
  region by only 4 to 8%. Smelting as a yearly rate, as forges grow tools, moved it 4% and tripled
  late tools a head, so it was dropped. Now housed shafts hold their iron at home as a level: up
  to a quarter more tools a head where housed miners are a tenth of the hands, lost again when the
  shafts empty (`plant::SMELT`). The Mine now moves its region's hunger by 16%.
- Measured on 8 worlds over 300 years (`cargo run --release --example migration`): in peace
  0.2% of the world's people move a year in the first decade, 0.8% by year 100, 1.1% by year 160
  and 1.3% from year 240; refugees 0.3% to 0.6%. No region loses more than 3% of a class in a
  peaceful year. Capital's regions at the hunger ceiling are 3.3% of its region-years after year
  80, and they send people away (1% of their people a year, net) instead of drawing them in.
- **The table is re-pinned** (`tools/table-pinned.txt`): 1 figure out of band, where 0.118 had 2,
  the Directorate's hunger ceiling in years 240 to 300 (11%, against a tenth). People at year 300,
  median world: 851,546 (765,832). `STRATA_MIGRATION=off` turns off the movement of people and
  the pithead's smelting with it, and the 52 checksums then match 0.118's (the two retunes below
  apply either way).
- Tests: `crates/sim/tests/migration.rs` (people conserved, owners stay, no class loses more than
  3% in peace, refugees only from the front and never into an enemy realm, bound villages hold,
  the lords bind tighter, the same world moves the same people).
- The start card's era badges are measured again with people moving (`examples/eras.rs`): in year
  80 capital holds 77% of the map in most worlds (60% before) and hunger is 23% (29%).
- **Two options that slipped under the bar, put back by material routes.** With people moving and
  the pithead's iron kept, data was plentiful nearly everywhere and the Archive read 10%: the state's
  files now weigh more on the ruled, `FILES` 5/3 to 2.5 and `FILES_ORG` 0.03 to 0.05. The councils'
  choice to work by hand read 10%: working with tools now turns out 1.4 times what hands alone do
  (`METHOD_YIELD`, was 1.3). Both bite again, and so does the Mine.
- A building test assumed nobody arrives between the plant's count and the year's end; it now
  holds the usual pace to the people it counted (`tests/plant.rs`).

## 0.118.0

A history that opens (backlog item 424). The outside reviewer asked to click a line of the
realm's history and see the conditions that produced it.

- **Every line of the legends opens**, by pointer or by key, and so does every line of the story
  on the start card. It opens in place, onto a small ledger of its region: hunger, unrest,
  strain, tools a head, the exploited's clarity and organisation, and people, the year before
  and the year it was written, with the world's hunger, unrest and tools beside them.
- **Who rose and who fell.** Where the region changed order or realm, the open line says from
  whom to whom.
- The figures are kept beside the engine as the world runs, from the first year after the
  Severance on, and a game loaded from its save code opens the same lines onto the same figures.
- An open line stays open as the months turn.
- Test: `tools/page/history.js`.

## 0.117.0

More lines that read the world (backlog item 426). The outside reviewer's favourite line was the
one under "What the owners drew", which says what the figures mean together; they asked for more.

- **The contradictions box reads itself.** Under the meters, one sentence naming the relation that
  weighs most this year: the line rising while hunger rises, the exploited seeing more than they
  are organised to act on (or the other way round), hunger that has not yet turned to anger, anger
  that is not about bread, or where strain stands nearest its limit and what feeds it.
- **The start card reads the seat.** Its nearest limit and the danger next door, from the same
  figures the story's warnings use. It sets no task.
- **A region is set against the realm.** Your own regions against the rest of your realm (the
  better-tooled one that goes hungry, the back country, the showplace); a foreign one against
  yours, by its tools and its bread.
- Every reading is chosen from the figures alone, so it holds still while paused.
- Test: `tools/page/reading.js`.

## 0.116.0

Which way the figures have gone, from the same outside report (backlog item 425). The reviewer
read every figure as a level and asked whether it was rising or falling.

- **Ten years beside each figure.** In the top bar, people, tools a head, hunger and unrest (and
  the treasury and the line once you have held the seat a few years) carry a small line of the
  last ten years; so do hunger, unrest, strain and the exploited's clarity and organisation in the
  contradictions box. Green when it moves the way the realm would want, red when it does not, faint
  when it has hardly moved. Hover one to read it in words.
- **The record is kept from before you arrive.** A start in year 160 already shows years 150 to
  160, and a game loaded from its save code shows the same lines, since loading replays the years.
- The record lives in the page's half of the engine (`crates/web`), outside the simulation, so the
  same world runs the same in the browser and natively.
- Test: `tools/page/trends.js`.

## 0.115.0

The start card, after an outside first-impression report Raven shared on 5 December (backlog
items 421, 422, 423 and 427). The reviewer asked what the terms mean, what the eras differ in and
what kind of rule each seat is; on seeing the play screen they withdrew their ask for a scripted
first objective, which the no-tutorial rule rules out in any case.

- **Every term explains itself.** New hover entries for the seat, capital as an order, the
  exploited, rupture risk and wage pressure, and "aims", "means of production" and "tools a head"
  now open the entries they belong to. "Capital" and "seat" also mean a realm's chief region and a
  place in a bloc, so those two open only where the order or the seat is meant.
- **Each era says what it starts from.** Under each era button, as badges: how hard a start it
  usually is, how much of the map the leading orders hold, hunger and wars under way, the median of
  sixteen worlds read at that year (`cargo run --release --example eras`). The world actually made
  still shows its own figures under the buttons.
- **Each seat says what kind of rule it is.** The order's own levers and the contradictions it
  feeds, as the engine hands them over, each coloured by how near its limit it stands in this
  realm. The paragraph on how the order plays stays folded below.
- **The start card in three bands:** who you play, when you arrive, and the story so far.
- Test: `tools/page/startcard.js`.
- **GitHub checks run in three jobs side by side.** From 5 December nearly every run was cut off
  at its thirty minutes, the "does it bite" gate alone taking about that long. The gate now has its
  own job and an hour, beside the other tests and the browser-against-native check
  (`.github/workflows/check.yml`).

## 0.114.1

Raven's QA note, 5 December 6:36 PM PT: "clicking a playable realm at new game causes a loading
freeze for about 10 seconds. Loading is fine, but it's happening in an ugly way. a player on new
game doesnt want to wait 10s to read and compare different realm starts on their generated world."

- **Choosing a realm is immediate.** Each pick on the start card, by the arrows or on the map, made
  the world and ran its history again. The history up to your arrival does not depend on who sits
  where, so the engine now keeps the world as it stood before any seat was taken and only the seat
  changes: about a tenth of a second where it was several seconds (`reseat` in the wasm). The game
  that results is the same one, bit for bit, and its save code replays as before.
- **Waits say what they are.** Another era, a new world and the way back to the start still run
  history from the Severance, which takes seconds. The card now says so first ("Arriving in year
  160", "Making a new world") and holds still while it runs, instead of freezing on the old card.
  Begin needs no wait at all: the world you were reading is the one you play.
- Test: `tools/page/reseat.js`.

## 0.114.0

The figure rule (backlog item 419, at Raven's word: "a consistent distinction between flavor
text and its embedded modular deterministic stats or influenced phrases, perhaps by color coding
or bolding").

- **Figures stand out**: inside every sentence the game builds, each figure from the engine (a
  number, signed, with its % or pt, and an effect's bare + or −) is bold, in the ledger face, in a
  warm figure ink. Where a figure already carries a colour of meaning (good, bad, a rung) that
  colour stays.
- **So do the world's names**: every region, realm, law on your books and named person in a
  sentence is in a cool name ink. The prose around them keeps the book face and the body's colour,
  and glossary terms keep their dotted rule.
- One place does it for the whole game, the function every sentence passes through, so legends,
  the news line, tooltips, movement cards, story threads and the panes all follow it.

## 0.113.0

Figures thrown up from the map (backlog item 375, M3), like damage numbers.

- **A month's big changes leap off the map**: when a region's unrest or hunger moves 3 points or
  more in a month, or its people 2%, the change rises beside its seat in the colour of what it
  means (worse in red and orange, better in green and aqua), its largest two at most. It rises
  only while the clock runs, then settles there as a mark that keeps its number until the next
  month's.
- **Only what matters**: most months move nothing past the line. The year's turn moves nearly
  every region at once, so beyond your own realm only the six regions hit hardest or relieved
  most are thrown up; all of yours are. Your own show from the realm's zoom, others' only once
  you are near enough to see towns. They peel with the Events stratum. At the top speed, where
  a month passes in a few frames, none are thrown.

## 0.112.0

A creed's own words (backlog item 358, M3).

- **Movements speak**: every movement card (realm-wide movements, local causes and causes across
  your borders) opens with one line in its creed's own words, quoted, with the creed's name
  after it: "No lords and no owners: those who do the work decide." the Levellers' creed.
- **On the map**: hovering a region names what its strongest two movements say, each after its
  rung (petition, strike or rising) in that rung's colour.
- The words come from the creeds' data file, so a creed an expansion adds speaks too.

## 0.111.0

Save slots (backlog item 113, M3): more than one kept game on a device.

- **Games kept by name**: the Save card keeps up to twelve games on this device, newest first,
  each led by badges for its realm (in its order's colour) and its date, then its name and when
  it was kept. Save as new (named after your realm and year unless you name it), save over one,
  load one, or delete one (the button asks once more before it deletes). A save from an earlier
  build carries its version as a badge.
- **Load a game** on the start screen opens the same list, with the save code box below it.
- When all twelve places are taken, or the device has no room left, the card says so and keeps
  the games it had. The month-end autosave behind "Continue last game" is unchanged.

## 0.110.0

More moving map features (backlog item 63, M3), the second and last slice.

- **The harvest sweep**: the fields follow the year as the engine's grain calendar does: green
  while the crop grows (April to June), gold as it ripens (July), reaped from the towns outward
  through August, September and October as fast as those months bring the grain in (about 30%
  by September, 90% by late October), stubble in November and December, bare earth in winter.
  South of the equator all of it six months later. As much of a region's fields as the weather
  has cost its year's harvest stands blighted, grey-brown, from the far end in.
- **Debates at the seat**: while a bill is on a realm's table, a house of nine benches sits over
  its seat, as many for the bill (in aqua) as it has come of its road from defeat to law, a sixth
  a bench, the rest against it (in red). The side the year's backing favours stands and shouts
  while the clock runs; nobody stands where the bill has stalled; a bill the ruler pushes has a
  speaker in gold at the front. Hovering the seat names the bill and how it stands. It peels
  with the superstructure.
- Migration trails, the last of the item, need the engine to move people between regions, which
  it does not yet do. Logged as item 418, for an engine design.

## 0.109.0

Map modes as presets of the five strata (backlog item 364, M3), from the look concept's "the
screen is a cross-section".

- **The strata column**: at the map's bottom left, read like a borehole: Events (war, causes,
  strikes), Superstructure (borders, names, seats, armies), Relations (roads, caravans, trade lanes,
  whose example a cause followed), Base (people, fields, works, a chart's stains) and Ground
  (terrain, sea, weather, day and night). Click one to peel it away, again to lay it back.
- **Each view is a preset**: your realm, terrain and causes show all five; a figure's chart (orders,
  hunger, unrest...) keeps the ground, its stains and the borders; the trade chart adds relations;
  the ground's own views keep the ground and the borders. Choosing a view brings its preset back.

## 0.108.0

More moving map features, each standing for a real number (backlog item 63, M3), first slice.

- **Picket lines**: where a strike or a rising has people out of work, a line of figures stands
  at one of the region's towns, one for every twentieth of its hands out (the share the engine
  empties its buildings by), ten at most: placards in a strike's orange, flags in a rising's red.
  The placards rise and fall in turn while the clock runs and hold still when paused.
- **Famine thins the lights**: at night a region in want keeps fewer of its lights, as many going
  dark as its hunger is deep, half again over (at 0.4 it keeps 40% of them, at 0.6 a tenth).
- **Works rise**: a work going up rises out of its scaffold on the map, a row of its sign for every
  fifth of its months done. The frame now carries each work's progress and each region's share
  of hands out.

## 0.107.0

The overlay style rule (backlog item 133, M3; Raven, 29 November: "this is the style i'd like most
overlays to take").

- **The realms' views are charts**: orders of production, polities, unrest, hunger, strain,
  strength in arms, principal contradictions and cultures are now drawn as the causes and trade
  charts are: the terrain faint beneath, a dithered stain at each seat driven by the view's own
  figure, and the borders as sharp rays between nodes. In the views of a figure (unrest, hunger,
  strain, strength, contradictions) the rays take each region's order's colour, so the figure is
  read against who holds what. "Your realm" stays the living map, with its towns, roads, fields
  and caravans.
- A paused page test for the caravans now reads where each is drawn, not the canvas a war's
  sparks share with them.

## 0.106.0

Goods on the map (backlog item 91, M3): "caravans carry the good actually traded; a map view for
prices and shortages".

- **Caravans and ships**: zoomed in as far as the roads show, carts go along the roads between seats
  and ships sail between coasts, each carrying a good its lane actually carried at the last week's
  market, the way it went, its load in that good's colour. A cart stands for 50 goods a month (at
  their price where they were bought) and a ship for 100, three on a lane at most; a lane carrying
  under 8 sends none. Where both regions have railways a train goes instead. They move only while
  the clock runs, at a calm pace whatever the speed, and hold still when paused.
- **The Trade chart** (map overlay "Trade"): one good at a time, picked in the key. Each region's
  stain says how its price stands against the world's middle price of that good (dear orange, cheap
  green, red where people go short), drawn in the chart style the causes view uses; the lanes that
  carried the good are rays between the seats, wider as more went, a head pointing the way it went,
  dashed by sea. Over a region, the tooltip gives its price, the world's middle price, any shortage,
  and what it brought in or sent out a month.
- The engine now keeps what each lane carried at its last market (`Sim::carried`); nothing it
  decides reads it, and every pinned history comes out the same.

## 0.105.1

Raven's QA note, 5 December 3:50 PM PT: "the placement of certain buidings in the environment
doesnt always make sense. ports not being on coasts or rivers is confusing. Also the ocean used to
be prettier, pixel art waves on the surface. i liked that. kinda a final fantasy vibe."

- **Works stand where such things are built**: a port on the shore nearest the seat (a river where a
  region has no shore), a workshop quarter or a school in the seat's town, a granary among the best
  fields near it, a road out along the low ground, a fort on the border on the highest ground there.
  Until now each stood on any cell of its region. Four worlds at year 160: all 137 ports on a
  shore, 150 of 152 forts on a border (the other two hold islands), no two works on one cell
  (`examples/workspots.rs`). Only the picture moves: nothing in the engine reads where a work
  stands.
- **Waves on the sea**: small pixel-art crests at one size on the screen whatever the zoom, more over
  deep water, none on the surf line. Each lives a few steps, drifting east a pixel a step; they step
  only while the clock runs, and hold when paused.

## 0.105.0

Raven's notes on the start card, 5 December 3:44 PM PT: "shouldn't the new game menu give the
player a brief on the selected realm's generated history? instead of a prescriptive era fluff
text", and "the new game menu could use some badging behind some text to make it more easy to
approach in a prioritized manner. players hate reading for no reason" ("unrewarding reading").

- **The story so far**: the realm's own history from the chronicle, at most five lines (how it came
  to be as it is now, land won and lost, risings, famines, wars and peaces), one sentence each
  under a year badge and a kind badge, and a row of counts for the rest (wars declared, regions won
  and lost, risings, famines, bad harvests, strikes). It replaces the paragraph each starting year
  had on what the world is like by then.
- **Badges**: the seat's hunger, unrest and strain (in the colour of how bad each is), its causes,
  any war, its regions, people and tools; the world's realms, orders and mood under the starting
  years. How the seat plays folds away under its heading; the aim stays in one line.
- The chronicle's line for a sect that fades now reads "was abandoned: its followers drifted away"
  (it read "was its followers drifted away").

## 0.104.1

- The Mimeograph theme's paper grain is fainter (0.055 to 0.03, still coarse): it read as noise
  over the words. Raven, 5 December 3:42 PM PT: "it probably just needs to be made more subtle,
  not removed."

## 0.104.0

Generator 4: a world two thirds larger, on chunkier continents. Raven asked for both on 5 December
(2:03 and 2:04 PM PT) and chose the size on a card: 60 regions, from 36. The table is pinned again.

- **60 regions on a larger sphere**: the map is 660 tiles across, not 512, and the sphere grows with
  it, so a tile and a region are as large as before and the world is larger, not finer. About 32
  realms stand at the usual start where 22 did. Plates (23), peoples (seven to ten) and the
  weather's storms, droughts and floods scale with the surface, so each region meets as much
  weather as before.
- **Chunkier continents**: each world grows from four to seven old continental cores of uneven
  size, stretched and warped, instead of taking its coasts from the plates' straight edges. A plate's
  edge now crosses a continent as often as it runs along a coast: ranges rise inland, and a rift is
  a valley with lakes, not a straight seaway. A fifth of the coast lies near a plate's edge, where
  a third did.
- Region figures read in the same units as before (fertility, minerals and old works corrected);
  coasts are left as they fall, so a region has fewer coast tiles and sea links: more of the world
  lies inland.
- **The table, pinned again**: 2 figures out where there were 4, both the Directorate's hunger
  ceilings already left for gate B; late capital's hunger is back in band. Changes of ruling order
  are read per 24 regions, the world their bands were set on.
- A new game takes longer to start: 5.8 to 7.5 s on a desktop where it took about 3.8 (the history
  before it is longer for a larger world). Frames hold at 16.8 ms. The desktop budget is rebased
  over the worst of six runs. Saves keep their generator: a game begun on 0.99 to 0.103 replays on
  its own map.
- Four engine tests that leaned on one world's history are restated (two war tests now seat a realm
  with a land border; the landlords' test reads capital from abroad on the closing day; the
  building queue fills with cloth works).

## 0.103.0

M8 slice 4, step 4 of the living map: item 75 (weather as engine events) is done, within gate A's
approved design. The engine changes, and the table is pinned again.

- **Weather in the engine** (`weather.rs`): cyclones off warm seas, fronts in the westerlies,
  storm cells in the wet tropics, dust off the deserts and blizzards over cold land form where the
  climate allows and ride the generator's own winds, day by day. Each is made from the world's
  seed and the week, so a save replays it exactly. They cost the harvests of the regions they
  cross (a cyclone or dust ruins the standing crop for the season; a bad front rots the grain at
  the reaping), spoil what is in store, and shut roads (read at the seat) and sea lanes (along the
  shore). Droughts and floods build over a season in each half of the world and cost grain; a
  flood washes out roads. They replace the old roll (one year in forty, 28% of everything a region
  made), which a world without a ground keeps.
- On average the weather costs a region 1.7% of a year's harvest; one year in 80 loses a fifth or
  more, the worst about half. The chronicle records a cause that has cost a region a twentieth of
  its year's harvest (a new event kind, 22).
- **Weather on the map**: each system drawn where the engine has it and moving as the clock runs
  (a cyclone's arms, a front's band, patches of rain, dust and snow), droughts paling the ground,
  floods widening the rivers. It holds on pause; at the two fast speeds only the droughts and
  floods show. A menu setting hides it.
- **A region's page** says what the weather has cost its harvest this year, and its roads or sea
  lanes this week.
- **The table, pinned again**: 4 figures out of their bands where there were 3: the three hunger
  ceilings already left for gate B, and late capital's median hunger (0.48 against 0.45) on the
  eight pinned worlds. Sixteen other worlds read it at 0.39 with the weather and 0.35 without, both
  in band, and the same three ceilings out; it goes to gate B with them. With
  `STRATA_WEATHER=off` the table is the old one, bit for bit. Saves from 0.102 load; their
  history replays differently (a save made on generator 1's flat map replays as before).
- **Bite check**: 226 of 226. The weather left the lords' Charter of the commons at just under a
  tenth (9.7%, unrest), since the lords' creed blocked it in most games: it stood in 119 of 1,830
  fork-years. Their creed now resists it at -0.6, not -0.8 (as the Shock brigades were eased at
  0.90), and it reads 25%; a lower ceiling on the tribute (0.10), a dearer cost to the lords and a
  floor under relief each moved it less than a point. The table is unchanged by it.

## 0.102.0

M8 slice 4, step 3 of the living map: item 229 (buildings on the map and on the Buildings page)
and item 400 (each order's look) are done, and with them item 398 (detail as the map is zoomed).

- **Fields**: zoomed in, every farm level is three tiles of field, laid outward from the region's
  towns over land fertile enough to plough, in its order's pattern: the lords' open strips,
  capital's hedged enclosures, the councils' small plots, the Directorate's one great field, a
  ruin's fallow. A region that builds farms spreads its fields; one that loses them lets them go.
- **Roads**: every town has a way to its seat and every seat to the seats beside it, round the
  lakes and the steep ground. They are dotted tracks until the region builds a road (the works
  the engine already counts), then made roads, and railways once its tools a head reach 12. A
  seat on an island has no road over the water.
- **Buildings**: mines stand on the region's richest metal and iron, fuel works on its coal and
  timber, one mark for every 3 levels; weaving mills, forges, arsenals, ateliers and archives
  stand beside the towns, the seat's first, one for every 4. Each has its own small picture, in
  its order's roofs, lit at night.
- **The Buildings page** shows each building's picture beside its name, as the map draws it.
- Fields and roads lie in the ground, so the night falls on them; nothing new shows on the whole
  map. Region names move below the seat's town once it is drawn.
- The frame gains `lv`, each region's whole levels of each building. The engine is unchanged.

## 0.101.0

M8 slice 4, step 2 of the living map: items 398 (detail as the map is zoomed) and 399 (armies
shown, never ordered) are done.

- **Towns**: zoomed in, each region shows a town for every 3,000 of its people, on its
  best-placed land (fertile soil, a river, the coast, spaced about 330 km apart), the first its
  seat and each one smaller than the one before. A region that grows gains towns; one that
  starves loses them. Nearer still, a town is a few houses under its order's roofs, and the seat's
  own town shows its order's mark: the lords' keep, capital's mill and stack, the councils' hall,
  the Directorate's tower. By night the walls darken and the windows light.
- **Armies**: each realm's strength in arms stands as a banner in its order's colour, at its seat
  in peace and at its fronts in war, split among them (yours with a gilt finial). Near, a pip
  under the flag for every 5,000 of its strength. Banners are shown, never ordered: they move
  only when the engine's wars move them (Raven, 29 Nov: players declare war and make peace but do
  not manage units).
- Nothing new shows on the whole map: towns and banners come in as it is zoomed, so the borders
  and names stay clear when the world is seen at once.
- **The night up close**: zoomed in, the dark falls evenly on each tile; the dither that gives the
  whole map its stipple read as a chequerboard of tiles near.
- The frame gains `pseat`, each realm's seat. The engine is unchanged.

## 0.100.0

M8 slice 4 begins: the living map. Item 397 (day and night on the play clock) is done. After
0.99 comes 0.100 (the version rule).

- **Day and night**: on a world of the Ground the sun circles the globe while the clock runs and
  holds still on pause, a day every 4 minutes of play whatever the speed (Raven, 4 Dec: "daynight
  cycles when game play is pressed, and paused on pause"). The night side darkens in dithered
  steps, never to black, with a warm band at dusk and dawn; the sun stands as high as the month
  puts it, so a pole has its long summer days and its winter dark. A game begins at noon over its
  seat.
- **Lights where people live**: on the dark side a share of each region's land is lit, as its
  people are many on it and more on fertile ground; each seat shows a brighter light, as bright as
  its tools a head. They move with the engine's figures, nothing else.
- **A setting**: the menu's "day and night" picks a day in 2, 4 or 8 minutes, or off, for anyone
  who finds the dark side hard to read. Kept on this device.
- Old flat maps (generator 1) have no globe to light and keep their look.
- Engine: `ground_layer(9)` gives each tile's place on the sphere. New page part
  `page/19-living.js`; new page test `tools/page/night.js`.

## 0.99.0

M8 slice 3: the ground feeds the economy. Items 396 (arable land and deposit slots, water in
yields, growing seasons) and 410 (generator 2's rain spread) are done, with item 88's open half
(goods tuned by the ground). This is the slice's one deliberate re-pin: the tests, the bite check
and the balance table move from generator 1 to generator 3.

- **Room in the ground** (Victoria 3's arable land and resource slots, the standing rule): arable
  land and the fish off a coast hold so many farm levels, metals and iron so many mines, coal,
  timber and ruins so many fuel works. Past that room a trade's hands work at home at the
  cottage's yield, so a land-poor region feeds itself worse and buys grain. The Buildings pages
  show "×4 of 12", say what the ground lacks, and keep the + button off once a region is full;
  rulers, owners and capital abroad pass a full region by.
- **Harvests and hearths**: rivers, fresh lakes and good wells raise what a farm hand reaps,
  brackish water and salt nearby lower it, and the growing months (above 6 °C) set the rest.
  The cold raises the fuel a home burns, and so the cost of living. Both average 1 over the
  world, so they move goods between regions, not the world's total. Nothing here touches a
  mood (rule 289).
- **The other half of the year**: south of the equator the harvest comes six months later.
- **Generator 3**: generator 2 with the rain brought near a planet's (median land rain about
  620 mm, the wettest tenth from about 1,800 mm, none at the old 5,200 mm ceiling); temperate
  rainforest is rarer and temperate forest commoner. New games start on it. Games saved on
  generator 2 keep their map and gain the ground's economy, so their history replays
  differently.
- **The region's ground**: a region's overview has a box with its room for farms, fuel works and
  mines, its harvest and heating against the mean, its growing months and coldest month
  (checked by `tools/page/ground.js`).
- **The re-pin**: on generator 3 with the ground, the table has three figures out of band, all
  hunger ceilings: the Directorate's at 160-240 (11%) and 240-300 (12%), capital's at 240-300
  (just over a tenth). Generator 1 had one at 0.92.1 (the Directorate's late ceiling). The
  Directorate's two were there on generator 3 before the ground; capital's comes with it
  (cold regions pay more for fuel, and a few run out of room for farms). Left for the balance
  work at design gate B, with items 204 and 405.
- **Item 88's open half, measured** (`examples/tradeshare.rs`, against `STRATA_LAND=off`):
  grain's price spread between regions 0.19 (0.13 without the ground), grain's hands now lean
  to good land (+0.06, was -0.08), labour specialisation 0.270 (0.254). What is left (a realm's
  output is one figure, so specialising raises prices, not what it makes) goes to gate B.
- **Bite check**: 226 of 226 options bite. It now orders a building only where the ground has
  room for it, as the Build page does: the Mine read 8% when it was sent to full ground, 18%
  now. Each order is measured on its own thread (one thread took 23 minutes on generator 3).
- Tests: three changed for the bigger map and the ground's room (the pinned generator's own
  region count; a side spent at home before the war is skipped; levels the ground refused are
  counted, `Region::refused`).
- Engine: `land.rs`; `Sim::world` is shared between a game and its forks, which made the bite
  check on the bigger map fast enough to run.

## 0.98.0

M8 slice 2: the ground on the map. Items 134 (geology), 393 (plates, continents, islands), 394
(water) and 395 (climate) are done; the ground still feeds no balance figure (slice 3).

- **Nine ground modes**: the map's picker has a second group, "The ground": terrain, height,
  warmth, rain, water, fertility, rock, deposits and plates, each with its own key. Plates show
  their edges by what the plates do there: meet, part or slide. Each mode's name in the key
  opens a line of help on what it shows and why it matters.
- **The tile card**: in a ground mode the tooltip says what the ground knows about the tile
  under the pointer: where it is, height or depth, the ground and any river, the coldest and
  warmest month, rain against what the sun could take, water and wells, rock, plate, fertility
  out of 100 and deposits. Over the sea it gives the depth and leaves rain out. In a realm mode
  the realm's tooltip gains one line of its ground.
- **The map holds still when the mode changes**: the key beside the picker keeps two lines
  whatever it shows; before, a longer key pushed the map up a line (rule 388).
- New page test `tools/page/ground.js`; engine exports `ground_layer` and `tile_json`.
- Known: generator 2's rain is too spread out (about one land tile in six at the 5,200 mm
  ceiling). Logged as item 410 for slice 3, which changes the maps once on purpose.

## 0.97.1

Raven's note (5 Dec, 9:50 AM PT): "sometimes the map pan jumps or stutters".

- **The jump**: panning west past the looping map's seam snapped the view back to the middle
  of the map. The view's centre used -1 to mean "not set yet", which on a map that loops is a
  real place. It is now NaN until the first world is shown. A new page test,
  `tools/page/pan.js`, drags across the seam both ways, over both poles, diagonally and zoomed
  in, and fails if any step moves the view by more than the drag (it fails on 0.97.0).
- **The stutters while panning**: the map is drawn once a frame however many moves arrive;
  marks more than a little off the box are skipped on every copy of the world; the works' signs
  are drawn once as small pictures instead of square by square; theme colours and the box's
  size are kept instead of read from the page each frame; the map's key is written only when it
  changes. With the clock stopped, a drawing of the map costs about 2.6 ms where it cost 6.7 ms
  (1920 by 1080, the whole world in view).
- **Gaps when zooming**: a zoom step needs new ground squares, and those not yet made were left
  as background for a frame or two. The whole world is now kept at one pixel a tile and laid
  under any square still to come. Squares are made within 6 ms a frame, not 12, and a tile's
  marks are worked out per sub-square instead of per pixel (the same pixels as before).
- **Stutters while the clock runs at top speed**: a month passes every 60 ms there, and every
  pane was laid out again each month. The date and the map still follow every month; the panes
  at most five times a second, and once more when the months stop. The map's print, which every
  month's autosave asked for and which costs milliseconds on a generator 2 world, is now taken
  once when the game starts. Region borders and realm names no longer walk every tile after
  each conquest: the sides between regions and each region's sums are found once.

## 0.97.0

M8 The Ground, slice 1: **the looping map, from generator 2** (items 390, 391, 392; design gate A
passed 5 December). New games are played on it.

- **Generator 2** (`crates/sim/src/ground.rs`, `world::GEN = 2`). The world is a sphere laid on
  a tetrahedron and unfolded into one rectangle, 512 by 222 tiles (generator 1: 128 by 80),
  every tile near the same share of the sphere. It is built from plates up: 14 plates, uplift
  where they meet, hotspots, sea level at 31% land, winds and rain, five erosion passes, lakes
  fresh or salt by their water balance, rivers, rock, 21 biomes, fertility and nine kinds of
  deposit, then **36 regions** (Raven's choice) seated on the larger land masses. A world that
  fails its checks tries the seed again. About half a second a world, natively and in the
  browser, and the browser makes the same map (`same-engine` now also compares map prints).
- **The map loops** (`crates/cli/assets/page/18-ground.js`). Pan east or west without end; over
  the top or bottom edge the land comes back turned round, as if you had walked over a pole
  (Raven's choice: the true tiling). The ground is drawn in cached squares; borders, seats and
  names are drawn for every copy in view, the names upright. Taps and frontier lines know the
  seams. Zoom goes to 16 times. Saves made on generator 1 still open on their flat map.
- **The balance does not move.** Until slice 3 a region reads in generator 1's units: each tile
  counts by its true area, so a region's means match generator 1's within 0.3%. Tests, tools and
  the pinned table stay on generator 1 (`world::PINNED = 1`) until slice 3 re-pins them on
  purpose. `TABLE_GEN=2` runs the table on generator 2 for information: 2 figures out of band
  there (late capitalist and Directorate hunger ceilings, 12% each), against generator 1's one
  known figure. Generator 2 is frozen by `tests/generator.rs`, as generator 1 is.
- **Phones are not a target** (Raven, 5 December: "honestly, I don't care if this game runs on
  phones"). Only the desktop budget gates a release; `PERF_PHONE=1` still measures a slowed
  phone, for information. The 16:9 frame stays. The budget was set again for the larger map:
  start card 5 s (3.7 s measured), frames p95 25 ms (16.8 ms playing and panning), engine 32 MB
  (the design's own target; 26 MB measured), page 40 MB, frame 32 KB.
- **Faster and leaner, to the same bits**: the opening history runs about an eighth faster
  (yields, lanes and sorts reworked; the outcome print is unchanged), and a new game frees the
  old one first and drops the generator's scratch layers as it goes.
- Tools: `examples/groundcal.rs` (generator 2's region figures against generator 1's),
  `examples/regsize.rs` (smallest region and tries a seed), `examples/histperf.rs` (the opening
  history's cost and outcome print).

## 0.96.1

Raven's QA note (4 Dec, 11:08 PM PT): the Theme card's palette previews were squashed into a
thin sliver. The general colour chip style (`.sw`, a small square) was overriding the card's
palette strip; the strip now undoes it and runs each pack's full width. The smoke page test checks
that the strips span their packs.

## 0.96.0

Foundation slice, last piece: **the map's performance budget** (item 401). The slice is done.

- `tools/page/perf.js` measures the page on a desktop window and on a phone-sized window with
  the processor slowed fourfold: time to the start card, the engine's and the page's memory, the
  size of a frame, and frame times while playing and while panning the map. It fails a release
  that goes over `tools/page/perf-budget.json` (limits a third above today's figures) and runs
  with the other page tests. `examples/genperf.rs` times the generator and warm start natively.
- What it found: on the slowed phone the start card takes about 7 s, most of it the 160 years
  of history before you sit down, and panning the map drops to about 20 frames a second with the
  clock stopped. The map's drawing is the phone's bottleneck, not the engine. The targets M8 must
  meet are in HOW-IT-WORKS.
- The page keeps bench figures only when opened with `?bench`.
- PROCESS lists the page tests among the gates before every push.

## 0.95.0

Foundation slice, fourth piece: **the page's words as data** (item 345).

- The glossary (98 terms), the standing help beside headings (9), the goods (8), what playing
  each order is like (5) and the About card's lines (107, the "New in" lines among them) moved
  from the page's code to `crates/cli/assets/text/*.txt`. Each entry carries the flavour guide's
  voice. The build reads, checks and sets them in as one object; `strata text` prints it.
- Every moved word was checked against the old page: all of it is the same. No change to how the
  game plays or reads.
- The game-name check (rule 387) now reads the text files too.
- Left in code, for a later pass with placeholders: words composed from the world as it stands
  (era descriptions, toasts, figure windows, event cards).

## 0.94.0

Foundation slice, second and third pieces: **the page in parts** and **page tests in the
repository**; with them, **rule 387** is met.

- The page's source is now a shell (`crates/cli/assets/game.html`) and eighteen parts in
  `crates/cli/assets/page/`: `style.css` and seventeen scripts, from `01-core.js` to
  `17-cards.js`. The build sets each into the shell at its `/*PART name*/` line and refuses to
  build if a part is missing or unlisted. The scripts still run as one script in one scope, and
  the built page was byte for byte the same as before the split.
- Page tests in `tools/page/`, run with `sh tools/page/run.sh`: save codes (seven checks), a
  smoke run in landscape and portrait (start, run, open all 17 pages and sub-pages, open the
  menu, no script error), and a check that no player text names another game.
- Rule 387: the 31 tooltips, help texts and "New in" lines that named another game now say what
  the rule does. The new check keeps it so.

## 0.93.0

Foundation slice, first piece: **versioned saves** (item 285).

- A save code now carries its format, the generator that made its map, and a fingerprint of the
  map beside the history checksum. Older codes are lifted one format at a time by steps that are
  written once and never edited (`SAVE_STEPS`); every code before this one loads as format 1.
- The engine keeps every map generator that has shipped (`world::GEN`, `generate_gen`, new
  exports `gen`, `map_print`, `new_game_gen`). Generator 1 is frozen by `tests/generator.rs`,
  so when the Ground (M8) brings generator 2, a saved game still opens on its own map.
- Loading says what came back the same: the map, the history, both or neither. A code from a
  newer version is refused with the version to open it on, instead of half loading.
- The first page test in the repository: `tools/page/save.js` (Chromium), seven checks on save
  codes. No change to how the game plays: the same engine, 48 checksums agree.

## 0.92.1

**M4 close ends with the table re-pinned, once, on purpose** (`tools/table-pinned.txt`, last
pinned at 0.78.0). No change to the engine; the page only shows the new number. What M4 close moved, against the 0.78
pin (eight worlds, 300 years):

- Out of band: one figure, from three. Capital's early hunger is back in band (0.06, was 0.03);
  the changes of ruling order in years 0 to 80 are 32 a century (45; band 40). Still out: the
  Directorate's hunger ceiling in years 240 to 300 (11% of its regions, against a tenth).
- Years 0 to 80: the lords hold 63% of the map (42%), capital 30% (37%), the councils 3% (16%),
  the Directorate 2% (4%). Hunger under the lords 0.34 (0.43).
- Years 240 to 300: the Directorate 61% (55%), capital 29% (36%), the councils 9% (8%).
- People at year 300, median world: 293,021 (222,351). Realms at year 300: 14 (12), the largest
  holding 3 of 24 provinces (5).

Left from M4 for the engine design gate B (Engine II), under the engine rule: how a crash
spreads (204); the Directorate taking whole worlds, about one in 40 (405), with its hunger
ceiling; and 73, 106, 288, 293, 341, 342. Goods specialisation (88) moved to M8's third slice.
War balance (310) waits for Raven's big playtest. Item 295 stays open as a standing rule, with
six options between 10% and 15%. Next: the foundation slice.

## 0.92.0

M4 close: item 295 (every option matters by 15%), item 231 measured, item 310 held for the big
playtest.

- **Four thin options brought to 15% by what they do to tools and land**, each checked on
  three sets of worlds (the gate's and seeds 33 and 65 on):
  - Clear new fields (the lords' decision): new land +0.1 and tools +0.08 (were +0.08 and
    +0.05). 10% before; now 17%, 20%, 17%. The richer villages of 0.90 had thinned it.
  - A fat year, clear new fields with the surplus: the same (+0.08 and +0.06 before). 12%
    before; now 17% in all three.
  - Mining freedom: tools +0.2 (+0.15). 14% before; now 19%, 33%, 23%.
  - Co-operative act: tools +0.25 (+0.15; +0.2 read 13% to 16%). 12% before; now 20%, 17%, 18%.
- Staple right read 17% to 34% at tools -0.2, but that tipped the world test's seed 6 into a
  world the Directorate holds whole. Over 40 worlds one in 40 ends held by one order with the
  change and one in 40 without (`examples/endmodes.rs`): the change is not the cause, but the
  gate's eight seeds caught it, so Staple right stays at -0.15 (13%). The swallowed world is
  logged as item 405 for the end of M4 close.
- The hand-on-goods test skips a province that changed hands when the year closed: it carries
  its old ruler's push from the last market (seen at 0.92).
- Still under 15%, above the 10% gate: Staple right (13%), the lords' Protectionism (11%), Votes for property and
  One-man management (13%; both act on unrest and organisation by decree, so a material route
  is a design question, item 288), and the councils' working day at its longest and working
  by hand (10%; levers and methods, not laws). On item 295's list.
- Item 231 (a seat that orders nothing sees its classes drift) is gone: `examples/drift.rs`
  reads an idle seat against the same realm under its own rulers over ten years, and they
  drift alike (capital's petty owners 13.3% to 13.5% idle, 13.2% under its rulers).
- Item 310 (war balance) waits for Raven's big playtest, as its own note asks for her play notes
  and her rule of 3 Dec keeps playtests for when most of the game is in.
- Gates: tests, 48 checksums, playtest, bite 226 of 226. The table is as at 0.91 (one figure out on eight worlds, two on 24):
  the unplayed world never takes the four choices changed.

## 0.91.0

M4 close: item 194, and item 204 measured and moved.

- **Markets move every week** (item 194), on days 0, 7, 14 and 21 of the month, the days
  building sites are worked; they were reckoned once a month, on the 15th. A price the player
  moves now answers within the week. Every monthly rate is taken to its weekly root, so four
  weeks move as one month did: `goods::TICKS` 4, `goods::CALLS` 48 a year, `DT` 1/48; the
  investment the market sees smooths at 0.97 a month taken weekly; a site's draw, reckoned as a
  month's, is a quarter a week; stores cap at 48 weeks of demand; Send grain's two months, its
  relief and the warm start's stores are counted in weeks. The page still shows flows a month
  and stores in months. The food store's help no longer says grain is counted on the 16th.
  New test `tests/weekly.rs`; the subsidy test reads the first week, not the first month.
- **Item 204 (a crash should spread through a realm in one season) is measured and moved to
  the engine design gate.** `examples/crashes.rs` reads it: 24% of a realm's crisis years now
  follow another within three years (half to two thirds on 30 Nov). Spreading a crash to every
  province of the realm rebuilt four years took that to 1% and crisis years to 8.7 a century,
  inside Marx's 7 to 13; but capital then held 60% of the late map (26%), its tools a head fell
  from 39 to 14, and the councils fell to 4% in years 160 to 240, because one province's
  political roll stood for the realm's. Spreading only to strained provinces moved little. How a
  crisis spreads decides how orders end, so it waits for design gate B under the engine rule.
  Kept: `Region::crash`, one place for a crash's effects (no change to the engine).
- Gates: tests, 48 checksums, playtest, bite 226 of 226. The table: one figure out on eight
  worlds (the Directorate's hunger ceiling in 240 to 300, 11%), two on 24 (the same in 160 to 240
  at 10%, by a hair).

## 0.90.0

M4 close, second and third items: the lords' year-one famine, and the changes of ruling order
in the first eighty years.

- **The lords' villages no longer start in famine.** Under the lords the peasants' mean income
  sat on the bread line itself (1.10 against 1.10 in year one, 192 provinces over eight
  worlds), so half of every village was in want in an ordinary year: 57% in year one, and 68%
  in the first year of Raven's seat (seed 13). Famines came in runs of bad harvests; between
  them a village lived by more than its strips (commons, gleaning, a cow, spinning and carting
  in the slack months). A lords' village now turns out 1.15 times what its land and tools give
  (`history::VILLAGE`). In want: 28% in year one, 19% in year five, 43% by year twenty as the
  lords' take climbs. Seed 13's seat: 29% in its first year. Capital still turns out far more
  a head, by its tools. Tool: `examples/y1peasants.rs`.
- **The changes of ruling order in years 0 to 80 fall back into their band** with it (29 a
  century against a band of 40; 48 at 0.89): fewer lords' realms break in hunger. The lords
  hold 65% of the map in those years (45% at 0.89), capital 30% (35%), and the councils only
  2% (12%): with less hunger, fewer villages rise. The later eras change less (years 240 to
  300: Directorate 67% against 59%, capital 26% against 31%, councils 6% against 9%). Worlds
  with a commune beside an owning realm at year 160: 8 of 12, from 5.
- The richer villages left the lords' Mercantilism and Protectionism at 9% on the bite check.
  A sheltered market's works turn out 20% more, not 15% (`goods::favoured_yield`): 11% to 12%
  in three sets of worlds, 28% to 34% under capital. Both stay on item 295's list.
- The landlords' test reads a class of landlords from the year after it forms, as it reads a
  new order (seed 3, year 91: their share went from 0.0002 to 0.0036 in the year).
- Gates: tests, 48 checksums, playtest, bite 226 of 226. The table moves, on purpose: one figure out of band, from five (the
  Directorate's hunger ceiling in years 240 to 300, 11% against a tenth), on 8 worlds and on 24.
  Capital's early hunger is back in band (0.07). The re-pin waits for the end of M4 close.

## 0.89.0

M4 close, first item: what remaking a province costs (item 377).

- **A remaking costs half of what the treasury takes in**, in every realm, and never less than
  0.1 a week. It was a flat 5 a week, 240 a year, while a new seat takes in 14 to 74 a year
  (`examples/remakes.rs seat`). A seat that inherited a remaking emptied its treasury of 100 in
  five months and stalled; one that started its own could not keep it going. A seat pays the
  floor (0.4 a month) until its first year's books close, since it has taken nothing in yet.
  On the page, a lords' seat at year 80 (seed 6) that takes in 16 a year set to remaking a
  council province: it paid 0.4 a month, then 0.7, and its treasury grew from 99 to 120 in three
  years while the remaking went 41% of the way. One remaking never drains a treasury that takes
  anything in; two take all of it, and the drain warning of 0.80.1 still says so.
- **It goes a little slower: four to eight years**, by how well the old rulers are organised
  (`PACE` 0.3 to 0.25). Rulers nobody plays used to pay the flat cost out of hoards or stall
  half the weeks, so poverty set their pace. Paid every week now, they take a median of 7.2
  years over 48 worlds, against 8.2 before. Each order holds about the share of the map it held
  (24 worlds, years 240 to 300: capital 29% as before, the councils 9% against 7, the
  Directorate 61% against 62). At a pace of 0.2 they took about as long as before, but a
  remaking under capital then lost the race to lords' land going over by itself, and moved
  nothing on the bite check (8%).
- The remaking button and its help say what it costs now. The glossary entry no longer names
  another game (item 387: 31 places left).
- Item 384: the councils' law "The plan is law" read "formed a league to see the The plan is
  law made law" in the ticker, and the same in seven other lines about laws. It is now the
  Binding plan, a noun as the other laws are. Its passing still reads "The plan was given the
  force of law". (Laws named for a doctrine still take "the": "the Mercantilism was repealed".
  That waits for the language pass, item 269.)
- The alarm test skips a world whose commune falls in the forked year, as it skipped one whose
  neighbour changed order: at 0.89 one world's commune collapsed that year and alarmed nobody.
- The new world flipped two thin options under the bite gate: the lords' Mercantilism (10%) and
  Protectionism (9%). A customs house a law keeps now shelters the works at home by 15%, not
  12% (`goods::favoured_yield`): they read 12% and 11%, and 22% under capital. Both stay on
  item 295's list of options to bring to 15%.
- The alarm test also lets pass the one world its count already allowed, where the rulers buy
  arms to their limit (two fifths of their table) alarmed or calm, and so eat the same either
  way: a one-province capitalist realm at 0.89.
- The Mine fell to 7% to 9% on the bite check, in three sets of worlds (10% at 0.88). A
  larger pump helped only in one set, since it helps only powered work. Now a shaft matters
  more than other buildings do: hands in a mine's shafts dig 1.85 against the old average of
  1, and hands in pits 0.15 (`plant::DEEP` 0.45, as fine goods have had since 0.33). At the
  usual half housed a region digs what it did. It reads 15%, 23% and 21% in the three sets.
- That moved the Archive to 9% on the gate's worlds (18%, 16% and 9% in three other sets). The
  clerks' office now gains from many hands under one roof as fine goods do (`plant::FINE`,
  after Babbage's division of mental labour): 17% to 21% in all four sets.
- Staple right then fell to 10%. It costs the workshops more (tools -0.15, was -0.1), as its
  text says ("the workshops starve for buyers"): it reads 16%.
- **A fix to the wars of realms nobody plays:** a realm losing a war could call in a friend of
  its own order that was already fighting a war of its own against the same enemy. The peace of
  the one war then set a truce over the other while it still ran (seed 3, year 141, caught by
  the war test in the changed world). A realm at war now stays out, as in every other way of
  coming into a war.
- Gates: tests, 48 checksums, playtest, bite 226 of 226. The table moves, on purpose (M4 close
  re-pins it once, at the end). On the eight worlds five figures are out, against three:
  capital's early hunger; changes of order in years 0 to 80 (49 a century, against 45); and
  the hunger ceiling (a tenth of regions at most) for the Directorate in 160 to 240 (10%, by a
  hair) and 240 to 300 (11%), and for capital in 240 to 300 (10%). Over 24 worlds four are out (as at 0.88), the same kinds.
  All are hunger ceilings and the change count, the next items of M4 close.

## 0.88.1

Three of Raven's notes on 0.88.0 (4 Dec, 3:38 to 3:47 PM PT).

- An open page holds still (item 388; "I as a player dislike that the menu i have open jumps
  around as time moves or as i interact with it, like the build menu in particular"). Each
  redraw now notes the block under the pointer (or, once you have scrolled, the first block in
  view) and scrolls the page so that it stands where it stood. Measured on the Build page at
  seed 13: a row had moved 13 to 48 px in some months and about 100 px at each order; now 0.
  The alarm bar keeps one line's height with or without alarms, so the tabs and the page below
  never move when one arrives or clears. Changing tab or page still starts at the top, and the
  Legends page, left at its top, still takes new lines there.
- The year's end card holds while the mouse is on it ("the year end card popup doesnt persist
  if moused over"). A year that closes meanwhile waits behind it and shows when the mouse
  leaves, with at least two seconds left on the clock. Banners hold the same way. A touch never
  holds: a tap dismisses.
- The classes bars follow the window rules ("the contents of the classes bars kinda don't match
  the ui aesthetic rules now either"). Class composition has colours of its own at last (memo
  section 7): a ramp of the pack's own ground tones, from the class that rules (lightest) to
  the unwaged (darkest), so no class borrows the hue of an order, a mood or a result. The two
  Classes pages had disagreed: the region's strips drew a ruling class orange and the
  commoners aqua, while the realm's cards drew them violet and orange. The region's strips now
  sit in sunk wells, their hundred columns on whole pixels with a lit top, and a cell below
  subsistence in hunger's colour (it was the vanguard's red). The lean band is a gauge like
  the others, in one set of colours on both pages ("aware" was blue on one and aqua on the
  other). On a realm's class card, "lives on", "goes short of" and "hands over" read as a
  status block, label left and figure right, instead of wrapping word by word. Portraits sit at
  whole multiples of their 20 by 24 pixels, in an ink frame.
- Backlogged for a QA pass (item 387): 32 places in the game's text name other games.

## 0.88.0

Panels, colour and texture, through every menu (item 385; Raven, 4 Dec 3:04 PM PT: "I'd just
recommend a panel color and texture quality pass, through all the menus", then "keeping theme
variance in mind!"). An audit of every painted box on 27 screens in all four packs found 122
recipes. The year card, the tooltips, the map's hover card and the toasts each drew their own kind
of window. Boxes inside windows came flat, sunk, outlined or bare. The darkest lines were one
fixed black in every pack, and the textures were gradients that drew their diagonals and dots soft.

- One block at the end of the stylesheet hands out every surface by what it is: ink (the outer
  line of every frame), well (a field sunk into a window), ground, bar, window and control. Each
  is mixed from the pack's own palette.
- One window everywhere: the year card, toasts, tooltips and the map's hover card share the slate
  face, inked frame and bevel of the big windows. The small ones float with the same hard shadow
  and leave out the corner brackets.
- Toasts keep their colour as a rail down the left instead of a bright frame all round.
- Boxes inside windows (class cards, works, causes, law rows, aims, clocks, the chart, the seed
  and save-code fields) are wells: a step darker, with a sunken bevel. A rail that means
  something stays: a class's order, a cause's rung, the next aim, the seat's order.
- Textures are drawn texel by texel for the screen they are on, so their lines fall on whole
  pixels at any density. The orders' five weaves are sharp now (tributary lattice, capital's
  grid, the communes' stripe, the Directorate's ruled lines, the wastes' rubble), and evened out.
- Each pack has its own material: a grain under every surface (fine in Gruvbox and Phosphor,
  coarser paper in Mimeograph, faint in Situation room), its own light on a window's top edge,
  and its own metal for corners and plates (bronze in Gruvbox, amber in Phosphor, violet ink in
  Mimeograph, steel in Situation room). Frames, the letterbox and the dimmed backdrop behind a
  window take the pack's own darkest colour.
- Scrollbars match the pack: a sunken track and a raised thumb. On Windows the browser had drawn
  pale grey bars on every scrolling window. Firefox gets the two colours it allows.
- Buttons drop the order's weave and keep the grain: the window carries the order, and a button is
  a plate.

## 0.87.1

The corner logo is rigid again (Raven, 4 Dec 3:12 PM PT: "the strata logo for the corner used to
be rigid not staggered like it is now", 3:13 PM: "i want the corner logo rigid btw").

- STRATA in the top corner is set in VT323, the blocky terminal face it wore until 0.76, instead
  of the pixel face's stair-stepped diagonals. It is sized at a whole multiple of the face's grid
  (50 px at full size), so every stem is square and even, and it sits on the year's line.
- The mark is a logotype, so the type rule leaves it its own face; only its six letters are
  fetched.

## 0.87.0

The visual update, slice 5 of 5: formations side by side (memo section 6, as Raven corrected it:
"Let political, economic, and institutional information determine contextual presentation",
"Allow different historical formations to coexist visually on the same map", and "A feudal
protectorate in year 280 should remain visually recognizable as a feudal polity").

- A window wears the order of what it shows, not of who is looking. The Region tab takes the
  selected region's order: its colour on the region's name, tabs and links, its weave in every
  box. A lord's province inside a Combine keeps the lords' gold and hatch.
- A neighbour's war window takes that realm's order: its weave, and its name in the order's
  colour, as the atlas names it on the map. Other event windows keep their orange titles.
- The seat picker takes the seat's order as you turn through the realms.
- The frame (top bar, tabs, the side's rail) keeps your own order. Nothing follows the calendar:
  a formation's look comes from its own data, never from the year.
- The atlas colours a realm's name by its ruling order (its seat's), not by whichever of its
  regions the scan met first.
- Under the hood: the five weaves are tokens (`--weave-0` to `--weave-4`); `polMode` reads a
  realm's order from its name, which the engine keeps to its seat's order (tests/realms.rs).

## 0.86.0

The visual update, slice 4 of 5: the map as an atlas (memo section 3: "Distinct territorial
boundaries", "Subtle cartographic texture", "Clear political and economic map legends", "The map
should feel like an instrument of historical analysis").

- Realm names on the map, as a political atlas sets them: spaced pixel capitals at the heart of
  each realm's land, in the colour of its order (yours in ivory). The order's word (Combine,
  Directorate...) is left to the colour. Your realm and the larger realms are named first; a
  name that would land on another, or on a seat's mark, moves just below or above, else is left
  out. On the choosing map too.
- Zoomed in (2.2 times and more), region names join them under each seat.
- Frontiers and coasts are a bright line on a dark casing; lines between regions of one realm
  are dashed, as province lines are drawn under a frontier.
- A faint dotted graticule (every 8 cells across, 5 down: near square) over land and sea.
- The legend names the seat mark (◆); the map's hover card gives the region's name in the
  pixel face, by the 0.85 rule.

## 0.85.0

Lettering under one rule (Raven, 4 Dec 1:54 to 1:58 PM PT: "i miss the jrpg font's pixellation",
"the sans that isnt pixellated or mono looks weird too", and "they seem kinda inconsistently
applied by any ethos or philosophy"). An audit of every piece of text on every page (about 3,000)
found five faces handed out by about ninety separate rules: sentences split between Lexend and
Spectral, names between three faces, the outer tabs in a different face from the inner ones.

- One block at the end of the stylesheet now hands out every face, by what the words are:
  - Screen, the pixel face (DotGothic16): titles, headings, tabs, every button's label, a name
    standing on its own, and the counters (top bar, region figures, meters, the year card's
    results), as a JRPG shows HP. Sized 16, 24 and 32 px at full size so the dots stay square.
  - Ledger (Atkinson Hyperlegible Mono): labels on figures, units, rows and tables, dates, and the
    small print on buttons (cost and odds).
  - Book (Spectral): every sentence. It is the default, so nothing falls back to a fourth face.
  - Inscription (Cinzel): an era's name, and an event's or a story's name (the event window and
    the list of stories).
- Lexend is gone.
- Section headings are pixel again, on a bronze plate with a hard shadow. Glow means heat: only
  the title of the contradictions you are feeding glows, in the colour of the worst wound.
- Bionic reading is off by default; the button keeps it one tap away (older saved settings count
  as off until the button is pressed). When on, it only thickens book words, never changes their
  colour, skips little words (a, the, of, and the like) and no longer splits an escaped "&".
- Toasts lose the corner brackets of 0.84.0, which ran over their first letters.
- docs/PROCESS.md: version numbers (Raven, 4 Dec 2:05 PM PT): after 0.99 comes 0.100; 1.0 only
  when the 1.0 goals are met.

## 0.84.0

The visual update, slice 3 of 5: JRPG window composition (memo section 4: "Rectangular
information windows. Nested panels. Carefully delineated sections. Strong selection states ...
Subtle ornamental separators"; section 5: ornament restrained).

- Windows sit on a slate surface (`--slate`, `--surface`) with a lit top edge, under the theme's
  dither, with four bronze corner brackets (`--bronze`, `--corners`).
- Nested panels: class, work and cause boxes inside a window sit a step darker, so the nesting
  reads without more borders.
- Start and event cards take the bronze inset in place of orange.
- Selection: pressed buttons and queued decisions carry an ivory ring (`--sel`), the same colour
  as the map's selection.
- Fix: the five mode dithers were written `var(--yellow)0b`, which is not a colour; inside the
  right pane every window background was being thrown away. They are `color-mix` now, so each
  order's texture shows for the first time since the themes came in.

## 0.83.0

The visual update, slice 2 of 5: colour meanings kept apart (memo section 7: "Political
ownership. Mode of production. Class composition. Economic performance. Military conflict.
Social instability. These are different information categories and should not be visually
conflated").

- Before: yellow meant both the lords' order and hunger, your realm and the selection; red both
  the councils and unrest and war; purple both the Directorate and caste, unsold goods and arms.
- Mode of production keeps the pack's five colours, now only for orders (`--mode-*`).
- Ownership and selection are ivory (`--own`, `--sel`): your realm on the map, the selected
  region's outline and capital mark.
- Social instability is a warm family set off the mode hues (`--instab-*`): hunger amber, unrest
  vermilion, strain orange, caste rose, unsold goods clay, reeling pale orange. Meters, the top
  bar and the map overlays use them.
- Military conflict is rust (`--conflict`): encirclement, the strength-in-arms overlay, the War
  page frame.
- Consciousness of the exploited stays aqua (`--consc`); performance stays green and red, on
  changes only.
- `S(name)` gives canvas code a token's colour in the current theme.

## 0.82.0

The visual update, slice 1 of 5: type roles and theme tokens (Raven's memo of 4 Dec 1:38 PM PT,
now docs/VISUAL-IDENTITY.md: "Establish four distinct typographic roles ... Do not use four fonts
indiscriminately. Each must have a defined purpose"; 1:39 PM PT: "please implement the visual
update").

- A display: DotGothic16 for the year, realm and window names, major headings (unchanged).
- B data: every figure on the top bar, the meters, the stats, the line, rupture risk and the
  year card is now Atkinson Hyperlegible Mono, semi-bold, with tabular numerals.
- C editorial: Spectral, a restrained book serif, for history and events: the start card's era
  and seat text, How this seat plays, region and realm descriptions, dilemmas and event windows,
  the Legends list, the news line, legend toasts and the year card's Record line. Cinzel stays
  as its titling cut for section titles only.
- D admin: Lexend for tabs, labels, buttons and tooltips (unchanged).
- With the Dyslexic font on, C and D both use OpenDyslexic.
- Tokens: the four roles are `--font-display`, `--font-data`, `--font-editorial`,
  `--font-admin` (the old names are aliases). Fixed Gruvbox colours left in the stylesheet now
  follow the theme pack, so every surface changes with it.

## 0.81.0

Particles and titles (Raven, 4 Dec 1:25 PM PT: "make that particle dither beneath the bars a
dynamic juice, so the spread they're at now represents a rare maximum that only occurs in
particle flashes ... particles look like they come from their bars zero point and head towards
their present point and/or their maximum bar point"; 1:28 PM PT: "if any of these juiced bars
are also shown as stats on the main hud topline bar, juice that bar visually similarly"; item 381).

- Each figure in the contradictions box throws pixel particles from its bar's zero point. They
  rise and travel toward the figure's present point. While the figure has risen over the year, a
  share flies on toward the bar's end; while it has fallen, they fall short.
- How many fly is the figure itself; red sparks only in wounds past six tenths.
- The old stain is now a flash: only when the month's figure jumps three points or crosses a
  tenth upward, a burst fills that spread and fades.
- Determinism: the dice are seeded by the world, the month and the figure, so one moment of one
  world throws the same particles. While paused they trickle at a third of the pace.
- Hunger and unrest on the top bar get a thin bar with the same colour, flow and particles.
- Reduced motion: no particles; the static stain stays.
- Titles: Cinzel, an inscriptional serif after 2000s JRPG and Dark Souls menus, with a back
  glow and a plate fading to the right over one solid rule (the dotted line is gone). With the
  Dyslexic font on, titles use the reading font instead.

## 0.80.3

The contradictions box, second pass (Raven, 4 Dec 12:19 PM PT: "on some themes it's a little
harder to read. the text should probably be colored in bright dynamic colors? and there should be
some sort of leftward or rightward motion to the juice animation for the bars"; 12:21 PM PT: "i
agree that uninteresting things shouldn't draw attention to themselves").

- Each figure's name and number take its own colour, brighter the higher the figure (dim near
  nothing), with a dark edge that lifts them off the stain on every theme.
- Motion is the trend: the bar's grain and the stain's grains flow right while the figure has
  risen over the last twelve months, left while it has fallen, faster the bigger the change
  (a twelve-point change is the fastest). A figure that moved less than a point stands still.
- The page redraws often; each flow keeps its phase across redraws, so it never jumps.
  Reduced motion turns the flow off.
- Bars everywhere keep their bevel (the inline colour no longer wipes it).

## 0.80.2

Juice for the contradictions box (Raven, 4 Dec 12:12 PM PT: "could prolly throw a splotch of
visual juice in this box, maybe throw theme color into it too?").

- Each figure spills a dithered pixel stain from where its bar ends, in its own colour, thinning
  upward so the words stay clear. It grows with the figure; past six tenths, red grains break
  through. The exploited's clarity and organisation get no red grains.
- The box's frame, wash and title take the colour of the worst wound (hunger, unrest, strain,
  encirclement, caste, unsold goods, reeling), in the current theme's hue for it.
- Nothing moves: the stain changes only when the number does. Each stain is a 60 by 18 image
  made once per colour, tenth and theme.

## 0.80.1

Remaking a province warns before it drains the treasury (Raven's test B, 4 Dec; item 377).
Tested on the page: a lords' realm at year 80 (world 13) took in about 13 a year, and remaking
costs 20 a month. The treasury went from 100 to 0 in six months; the remaking then stalled at
10% for years, and the only word was on the province's own page.

- The remake button now says how long the treasury pays for it: from last year's books, or
  from the treasury alone before a full year is in.
- An orange alert while a remaking costs more than the treasury takes in; a red one when it
  has stalled for want of money.
- A stalled remaking no longer shows years to go.
- The books call that line "decisions, laws, causes and remaking": that is where it was entered.
- No engine change. The cost itself (a flat 20 a month whatever the realm takes in) is still
  item 377: making it cheaper moved history in 0.75, because every ruler remakes by the rule.

## 0.80.0

Map pan and zoom, as in Victoria 3 and Crusader Kings 3 (Raven, 4 Dec 10:55 AM PT: "I
instinctively started trying to use wasd and my scroll wheel to zoom and pan the map"; item 380).

- The scroll wheel zooms about the pointer, up to six times the whole map.
- A drag pans; a drag is never taken as a click. WASD and the arrow keys pan while held.
  Arrows still scroll a panel that has focus, and typing in a field never pans.
- On a phone, two fingers pinch to zoom and one finger pans once zoomed in.
- Buttons in the map's corner zoom in, out, and back to the whole map.
- The land never leaves the box: the view is held at its edges.
- The causes chart's splotches are made once at the whole-map size and stretched, so zooming
  rebuilds nothing.

## 0.79.2

Raven's playtest of 0.79 (4 Dec 10:55 AM PT).

- Tooltips: the lock bar now fills over 1.6 s, as in Victoria 3 ("the timer animation takes
  like 1.5-3seconds, and mousing away while its animating auto closes the tooltip"). Every
  pointer move is checked against the word, the tooltip and its children; leaving them closes
  an unlocked tooltip at once, unless the pointer is travelling toward it.
- The year's end card shows at speed 5 too (it was skipped there), for 4 s at speed 5 and 6 s
  at speed 4.
- Play log: returning to the main menu ends the run, so the menu's background world no longer
  writes a stray year into the last game's log.

## 0.79.1

Tooltips, after Crusader Kings 3 (Raven, 4 Dec 9:52 AM PT: "tooltips lock themselves even if
you mouse off"; item 378).

- Timer lock: a tooltip locks after 0.7 s only if the pointer is still on its word or inside
  it; otherwise it closes. A locked tooltip has a solid border, twice as thick.
- Action lock: the middle mouse button on a word or an open tooltip locks it at once.
- Mouse tendency: while the pointer is travelling toward the newest tooltip, the close waits,
  so a nested tooltip is not shut on the way into it.
- The play log notes each player once at `playlogs/<id>`, so the runs can be listed.

## 0.79.0

Play logs (Raven, 4 Dec 9:46 AM PT: "token efficient output playtest logs automatically every
time the game is played ... screenshots from the user are too token heavy").

- Thesis: a screenshot shows one moment and costs a reader about a thousand words. Counter: a
  log needs somewhere to go, and the game is built never to need a server. Synthesis: where the
  page runs as the playable build on claude.ai it writes its log to that artifact's own store
  (the `db` capability), where Claude reads it; anywhere else (a downloaded file, GitHub Pages)
  nothing is sent.
- One document a game: version, engine, seed, era, realm and order, then one line a year (speed,
  real seconds the year took, the ruling class's line, treasury, product, tools, hunger,
  unrest and regions as last year > this year, the engine calls made, the year's legend), a line
  when a reign ends or the seat falls, page errors, and the save code, so any game can be
  replayed exactly. About 250 characters a year.
- Each player writes only their own games (`playlogs/<id>/runs/<game>`); only the owner and
  editors read them. Only people who may change the artifact's data (Contributor or above) can
  write: view-only visitors and outside visitors send nothing. No name is stored.
- The start card says when the log is on; one box in the menu turns it off, kept on the device.

## 0.78.0

The crown's ground (item 275, third slice), after Victoria 3's laws that permit a building.

- Under the lords a mine is the ruler's to raise (`plant::CROWN_ONLY`). Thesis: who sinks a
  shaft is a question of profit, as for any trade. Counter: under the lords it was a question
  of right; the ore was the prince's regale (the Bergregal). Synthesis: the ruler builds mines
  as before; the lords may neither raise nor buy one, nor may capital from abroad, until a law
  opens the ground. The same in every realm (rule 291).
- New lords' law group, "The crown's ground":
  - Mining freedom (the Bergfreiheit of the German mining towns): `opens = Mine`, tools +0.15.
    Bite 22% (causes risen). Without the tools it read 2%: lords' realms are rarely short of
    ore, so the opening alone moves little.
  - Forest law (the royal forests of Norman England): `crown = Fuel works`, tribute +0.05 (the
    villages pay for wood they once took). Bite 15% (unrest); 9% with no tribute, 13% at +0.03.
- Guild charter: tribute +0.05 (the masters pay the lords for their charters, and the villages
  pay the masters). With the mines closed it read 6%, and its tools effect has been tuned once
  already; this is a route of its own. Bite 20% (hunger). Tried and dropped: barring the
  atelier too (6%), a one-time fall in hunger (6%).
- Balance table re-pinned, 3 figures out: early capital hunger (0.03), late Directorate hunger
  ceiling (10%), and changes of ruling order in years 0 to 80 (45 a century, band 40). The last
  is the charter's: realms nobody plays pass it, and a heavier take breaks lords' realms
  sooner (49 at tribute +0.04). Logged for M4's closing balance pass.
- Tests that read one world's history were checked against the new history: tests/owners.rs
  (rent) and tests/seat.rs (a spent side gives in) failed in the history between and pass now.
- tests/crown.rs.

## 0.77.0

The year's end as a level-up card (item 374), from the look concept, pulled forward with the
other decided prototypes at Raven's word (4 Dec, 12:52 AM PT). Page only.

- When a year closes, a JRPG window rises over the map's corner: "Year N closes", then the
  ruling class's line, the treasury, product, tools a head, hunger and unrest, each last year
  against this year with the change. Regions are added when they changed. Colour follows the
  seat's interest, as in Victoria 3: a rise in hunger is red. The corners take the seat's order
  colour. The change is taken between the figures as shown (761 to 760 reads ▼1).
- One Record line under the figures: the year's weightiest legend in the realm (a conquest or
  a change of order over a war, a war over a crisis, a crisis over a cause).
- Thesis: the year's turn deserves a ritual. Counter: Raven's clock stops only for a question
  or an ending, and a card each year at speed 5 is noise. Synthesis: it never stops the clock,
  leaves by itself after ten seconds (six at speed 4), is not shown at speed 5, hides while a
  card is open, closes on a tap, and is off with one box in the menu (kept on the device).

## 0.76.0

The look concept's decided prototypes, brought forward from M3 at Raven's word (4 Dec,
12:52 AM PT): items 376 and 362, the tooltip half of 369, and a first theme menu (371).

- Type (376, look gate 4): titles in DotGothic16, figures in Atkinson Hyperlegible Mono, prose
  in Lexend. OpenDyslexic is one tap away on the Dyslexic button, off by default, kept on the
  device under its own key, so an old preference for it does not carry over silently.
- Levers (362, look gate 3): the five steps of a lever rise like bars, the rest step dashed,
  the two far steps tipped red, the step in force lit. Each step names itself on hover and to a
  screen reader. Five buttons still, as in Victoria 3: no slider.
- Tooltips (369, after Crusader Kings 3): a tooltip that is held still for 0.7 s locks open, a
  bar filling along its top while it does. A locked tooltip stays while the pointer goes into
  it, so an underlined word inside opens the next one beside it; moving away closes only the
  loose ones. A tap or keyboard focus opens one locked at once.
- Themes (371, rudimentary): a Theme card from the main menu and the in-game menu, with the
  look concept's four packs: Gruvbox (default), Phosphor, Mimeograph, Situation room. A pack
  sets the page's colours and the map's order colours together and is kept on the device.
  Every pack is light on dark. Thesis: Gruvbox is the game's face. Counter: a long session on
  one palette tires the eye, and Raven asked for a menu (4 Dec, 12:53 AM PT). Synthesis: one
  card of packs that only change colour; frames and lettering stay the game's own.
- Measurement: the bite check no longer counts a method left where it already stood (the
  realm's tools cap which methods are open; ordering one past the cap is the same order) as an
  option tried. tests/plant.rs reads what a building houses after a change of order at the old
  order's hands a level, since capital's levels take fewer hands where tools run ahead.
- Not shipped: a cheaper remaking (5 a week to 0.75). It fixed a seat that inherits a remaking
  going broke, but unplayed conquerors then paid every week and remade the councils out of
  most worlds (alarm tests: 2 worlds with a commune beside an owning realm). Logged for M4's
  balance pass; it wants a route that does not change who conquers, not a smaller number.

## 0.74.0

Laws that bar a building (item 275, second slice), after Victoria 3's laws that outlaw one.

- A law can name buildings it bars (`bars =` in laws.txt). Thesis: a building menu open to
  every order alike makes law a matter of moods and pulls. Counter: what may be built was
  law; the guilds fought looms gathered under one roof (the English Weavers' Act of 1555 capped
  the looms a country clothier could keep; Capital I ch. 14 sec. 5). Synthesis: while such a
  law stands, nobody orders a new level of the building in the realm's regions of the law's
  order: not the ruler, not the owners, not capital from abroad (rule 291). Orders already
  placed on it are struck within the week. Levels already raised stand and work.
- The Guild charter bars the weaving mill. Bite: 15% (causes risen), as at 0.73.
- The page: a barred building's order buttons are off, its row says "barred by law" (the
  law's glossary entry on hover), and the realm list orders only where no law bars it.
- Test hook `__strata.enact(l)`; tests/bars.rs (the seat cannot order a mill under the
  charter and her order on one is struck; no ruler under it raises one in thirty years).
- Table re-pinned: three figures outside their bands, as at 0.73 (late capital's hunger
  ceiling 10%, was 11%).
- docs/PROCESS.md: new or edited player-facing text follows the flavor guide's WIP brief
  (Raven approved it 3 Dec); rewriting existing text still waits for M9. Backlog 361 to 363.

## 0.73.0

Freedom of the crafts (item 275, first slice), after Victoria 3's laws that open what may be
built and worked.

- A new lords' law, Freedom of the crafts (`crafts = free`). Thesis: under the lords custom
  rules who works at what, and the guilds fix how many hands a master may set to work, which
  is why 0.69 gave them no economy of scale. Counter: those limits were law, and were broken by
  law (Capital I ch. 14 sec. 5, ch. 28), by a class that did not need lords. Synthesis: where
  the law stands, hands follow what an hour sells for at the plan's pull (`goods::FREE_PULL`
  1.2, the lords' custom is 0.3), a trade gathered past the usual pace gains its scale, and the
  workshops gather tools (+0.2 once). The ledger creed backs it, the order and covenant creeds
  resist. Every realm may pass it by the same clout.
- Its rival, the Guild charter (`crafts = bound`): every law question needs two answers, and
  the lords' other answer to free crafts was to seal the guilds. No hand leaves its craft for
  work that pays more (`goods::BOUND_PULL` 0), the lords' grip tightens (+0.06 organisation),
  and the workshops' tools slip (-0.05 once), since closed guilds held back new tools. The
  order and covenant creeds back it, the ledger creed resists.
- Bite check: Freedom of the crafts 19% (tools), Guild charter 15% (causes risen). The charter
  without its tools moved 6%, short of the gate, so the tools stay.
- Glossary: "freedom of the crafts", "guild charter"; "economy of scale" says a law can lift
  the guilds.
- Shock brigades: tools +0.25 (was +0.22). History moved under it and it read 9.9% on the
  32 worlds, a hair under the 10% gate; now 18%.
- Table re-pinned. Lords' realms nobody plays now seal their guilds, and history moves. Three
  figures outside their bands (were two): early capital's median hunger is 0.04, under its
  0.05 floor, and late capital and the late Directorate each have 11% of regions at the
  hunger ceiling (were 12% and 11%). For the balance pass that closes M4.
- Test: the tribute test holds the subject's politics still in both worlds it compares; a
  bill pushed in one and not the other, by a hair of treasury, outweighed a year's tribute.

## 0.72.1

- The start card's words for each era follow what is on this world's map. Raven, 3 Dec: the
  High Strain spoke of encircled councils in a world that had none. Each order is named only
  where it holds a region (`ERAS[era].text(counts)`): no councils reads "no council holds out
  anywhere", one surviving order "has outlasted every other new order". No engine change.

## 0.72.0

Remaking a province (item 167), after Crusader Kings' conversion.

- A province under a realm's flag that keeps another order (taken in war, or one that rose)
  can be set to remaking (`remake.rs`). Thesis (to 0.71): she could only wait for such a
  province to join or rise, while a ruler nobody plays imposed its order on a conquest at a
  stroke three times in ten. Counter: conquest moves a border, not the relations under it, and
  neither "never" nor "a stroke" is how a new order takes hold (Grundrisse, introduction).
  Synthesis: remaking costs the treasury 20 a month while it goes on and goes as slowly as the
  old rulers there are organised (`PACE` 0.3 / (1 + their organisation): four to seven years);
  an unpaid week goes nowhere; then `set_mode` puts the province under the realm's order and it
  is governed. Stopped, it is lost. Every ruler remakes by this rule (rule 291), and one nobody
  plays sets to it on every province it conquers. `STRATA_REMAKE=off` (native) keeps the
  stroke. Material effects only (rule 289): it moves nobody's mood.
- The page: the province's header offers "Remake it after your order" with what it will cost
  and how long it will take, then shows its progress and a button to stop. Glossary: "remaking".
- A subject nobody plays throws off its overlord only with a year of its soldiers' pay in hand,
  as every other ruler declares (a throw-off is a war).
- `works::SCHOOL_TOOLS` 0.003 to 0.006: tools a head grow 0.6% faster a year for each school.
- The bite check judges an option under 15% on thirty-two worlds instead of sixteen
  (`bite::THIN`). Measured: the Mine read 9%, 19% and 13% on three sets of sixteen worlds, and
  13%, 12% and 8% with remaking switched off; sixteen worlds could not tell such an option
  from the line, so every release flipped one or two (item 295). `BITE_FROM=n` measures sixteen
  worlds from seed n alone.
- Bite check: 222 of 222 bite. Remaking: 50% (lords), 28% (capital), 59% (councils), 33%
  (Directorate). Mine 13%, Archive 13%, School 13%, by hand (councils) 11%.
- Table re-pinned: 2 out of band, both late hunger ceilings (capital 12%, Directorate 11%);
  on two other sets of eight worlds capital reads 9% with or without remaking, and the
  Directorate figure is the accepted one. Changes of ruling order rise to 24 to 32 a century
  (remakings count).
- Tests: a new remake.rs; books.rs (a subsidy test seat with nothing coming in from outside,
  and thirty-two worlds for the councils' levy), owners.rs (realms holding capital abroad left
  out of the landlords' identity, six worlds).

## 0.71.0

Where a level is worth most (item 242).

- `Region::level_worth(g)`: the good's price times what a hand of the trade turns out from
  that ground. Thesis (0.69): order a building where its good is dearest. Counter: ore is
  dearest where the ground has none, so a Mine sunk there dug little (11% on the bite check),
  though its card says it is "rich only where the ground is". Synthesis: a level is worth the
  price times the ground's yield, as Victoria 3 shows a building's productivity before it is
  built. (A rule that counted nothing where the trade is housed read 14%: room draws hands, and
  there is scale.)
- The Build page: a building's name orders a level where it is worth most (it was where the
  trade had least room), and that region is marked "worth most" with a tip saying why.
- Bite check: buildings are ordered by the same rule. Farm 66%, Atelier 39, Fuel works 36,
  Weaving mill 36, Forge 33, Arsenal 33, Mine 24, Archive 14. The Archive's own channel
  (clarity, 5%) runs through consciousness, which is the engine's: left for the engine rule.
- No engine change: the table and the same-engine checksums are as at 0.70.0.

## 0.70.0

Every ruler's war goals, and investment rights at the peace table (item 311, rule 291).

- Investment rights are a term of the peace table and a war goal (`Deal.rights`, weight
  `W_RIGHTS` 30, half an infamy when named). Won, the winner's capital may build in the loser's
  land as a granted right allows. Open where the winner's capital looks abroad, the grant is not
  held already, and the loser's order suffers foreign capital (`Sim::rights_open`). Like a
  humbling or reparations it needs no breakthrough. The page shows it on the declare card and
  both rows of the peace table.
- Rulers nobody plays go to war for what their order lives on (`goal_toward`). Thesis (to 0.69):
  every one went to war for a province, so the whole peace table was the player's alone.
  Counter: an order wants of its neighbours what its ruling class lives on (Victoria 3 gives
  each ruler its war goals by its interests). Synthesis: capital whose capital looks abroad
  fights for investment rights and a humbling (land costs soldiers to hold, a market abroad
  pays: Lenin, Imperialism ch. 4); lords and a Directorate twice as strong make the neighbour a
  subject, which pays tribute and keeps its rulers (the tributary relation itself); otherwise a
  province. A one-region realm is still annexed, and an alarming commune still has its order put
  down. A letter that hands the declaring side its victory settles what it declared for.
  `STRATA_ORDER_GOALS=off` (native) keeps the old goals.
- Measured (`examples/goals.rs`, 8 worlds x 300 years): of 459 wars, 48 for a subject and 15
  for rights, where there were none before; a world ends with 2.4 subjects (0 before), 7 grants
  of rights (3), and 13.8 realms standing (11.5).
- Bite check: 218 of 218 options bite; the Mine reads 11%.
- Tests: a new goals test (rights named, won and granted); the decree test in seat.rs finds a
  capitalist seat whose reign outlasts its six years.
- Table re-pinned: 1 figure out of band, the accepted one (late Directorate regions at the
  hunger ceiling, 12%; other world sets read 11% with or without this change).

## 0.69.0

Economy of scale (item 228, last slice), after Victoria 3. Item 228 is done.

- Each level of a building past the usual pace (room for half the trade's hands) adds 2% to
  what a housed hand of that trade turns out, up to 20% (`plant::SCALE`, `SCALE_MAX`,
  `Region::scale`). Thesis: Victoria 3's throughput bonus per level. Counter: here the usual pace
  already builds in proportion to the people, so a bonus on every level would pay a region for
  being crowded (why slice 1 dropped it). Synthesis: scale is what is gathered past the people's
  own numbers, a specialty (Capital I, chapters 11 and 12). Under capital's law it is already
  in `prod` and is not paid twice. Under the lords there is none: the guilds fix how many hands
  a master may set to work, which held manufacture back until capital broke them (chapter 14).
  So it is the councils' and the Directorate's, in every realm of those orders, the player's
  and the rest. `STRATA_SCALE=off` (native) leaves it out. (Under the lords it had halved the
  bite of Mercantilism and Protectionism, to 9%; they read 13% without it.)
- The Buildings card shows a trade's scale where it has any.
- Bite check: a building is now ordered where its good is dearest in the realm (the seat where
  prices are alike), as the Build page's "helps here" points a player. All eight buildings bite
  13 to 50%; the Mine reads 13% and the Archive 14%.
- Tests: a war test declares on the first neighbour that may be declared on; the subsidy test sits in a realm at peace that owes no reparations.
- Table re-pinned: 0 figures out of band.

## 0.68.0

The councils' shorter day (item 228) and who hands over the take (item 276), both built with
the engine thread.

- Under the councils, half of what a better production method gains is taken as a shorter day
  (Capital III, chapter 48: the realm of freedom begins where necessity ends). The working day
  is the method's lift to the power -0.5 (`triangles::councils_day`, `Region::hours`). It lowers
  intensity and adds to free time, which counts in the councils' line. The council window says
  how much of the assemblies' day is worked. `STRATA_DAY=off` keeps the old day.
- Each class card says what share of the realm's take that class hands over, on Victoria 3's
  model of who pays (`Region::take_by`): the lords under the lords; capital by what it owns, and
  cooperatives by theirs; workers out of wages and the cadre out of the plan under the
  Directorate; everyone under the councils. The realm's own buildings pay themselves, so the
  shares can sum to less than the whole.
- The Mine gets the steam pump: powered work adds a further 0.35 to a Mine's yield
  (`plant::PUMP`; Newcomen's engine was built to pump mines dry). The shorter day had left it at
  10%; it reads 12%, and The plan is law 12%.
- Tests: a law's tools are checked when it is tabled, not while it waits (a councils' realm can
  thin its tools under a bill). Under the councils a levy on comforts no longer stirs unrest on
  average: with enough social (0.66) a plain cadre narrows the gap people measure want by.
- Table re-pinned, one figure out: the Directorate's late share at the hunger ceiling (11%).

## 0.67.0

Decisions opened by the forces of production (item 25, last slice; item 25 is done). One in,
one deepened.

- A decision can need tools a head before it can be taken (`tools =` in decisions.txt), as laws
  and production methods do. Buying the newsfeeds needs powered work (5 tools a head: the
  steam press, the wire and the broadcast are what make news a thing to buy). Ploughing the
  virgin lands needs it too (tractor columns). Enclosing and draining the wetlands needs work
  with tools (1.2: ditches, sluices and windmills).
- New for the councils, once their realm works powered: Electrify the countryside (220, rests
  12 years): tools a head +12% and land +5% across the realm. Lenin's "Soviet power plus the
  electrification of the whole country".
- A locked decision shows on the page with what it needs and what the realm has.
- Bite where open: the newsfeeds 39% (capital) and 31% (Directorate), enclosure 21%, the virgin
  lands 15%, electrification 24%. The unplayed table is byte for byte the same (decisions are
  the player's own).

## 0.66.0

Enough with Marx's social element, switched on by Raven's card of 2 December ("Turn it on as
measured"), built by the engine thread; and a war fix found by the tests it moved.

- Outside capital, what counts as enough for the producers is no longer only seven tenths of what
  the realm turns out a head. It is lifted by how far the realm's income a head has pulled ahead
  of the producers' own since their custom formed, a generation back (Wage Labour and Capital:
  "let there arise next to the little house a palace, and the little house shrinks to a hut").
  Feasting lords, a caste's own shops and a cadre's skim are now felt as want, even where nobody
  eats less than before. Growth shared evenly opens no gap. Capital keeps its own measure (custom
  and the wage cycle). `STRATA_SOCIAL=off` (native) reads enough as before.
- A war belongs to the realm that declared it and the realm it was declared on. Where either is
  gone, the war ends with it, even if allies still stand, as Crusader Kings 3 ends a war whose
  claimant is gone. Until now a side lived on in its allies, so a realm could give in to one
  already taken whole, and the peace humbled nobody.
- Gates: the table is re-pinned with one figure out of band, the Directorate's late share of
  regions at the hunger ceiling (10%), the figure Raven saw and accepted on her card; the
  Directorate is reworked in the expansions.

## 0.65.0

Export of capital (item 40, Raven's "Build it as drafted" of 2 December), built with the engine
thread, and laws opened by the forces of production (item 25, second slice). The unplayed table
moves a long way and is re-pinned (0 figures out of band).

- Capital that finds no placement at home at the going rate of profit goes abroad: half of the
  year's unplaced surplus, instead of onto the overhang. It asks a neighbour for investment
  rights once a year (a subject grants them unasked) and builds there, of whatever a region is
  shortest of and where profit runs high; what its levels draw is paid home, four fifths to
  profit and a fifth into next year's wages (the labour aristocracy). Every realm asks and
  grants by one rule, the player's too: as buttons, asking, granting and seizing measured 0 to
  7% on the bite check (rule 295), so capital decides it, as it decides its methods.
- Under the lords foreign capital stands as a concession. Councils, a Directorate or no order
  take it the year they come; a ruler nobody plays seizes it once one realm holds more than a
  third of its buildings and it is the stronger. The realm it belonged to remembers for twenty
  years and is twice as ready to declare war on the one that took it.
- The old flow that put capital into the host that never left home is retired. Without it
  capital's plant stalled, and the engine thread found the missing half of its general law: a
  hand on deepened plant now turns out more (`PROD_YIELD` 0.15), and that gain is relative
  surplus value: the real wage holds at custom and the extra product is the owners'. Late
  capitalism is poorer and leaner than before: tools a head 7 to 12 where it was 22 to 64,
  hunger about 0.25 where it was 0.16, crises about nine years apart.
- Market page: Capital abroad says what your capital has waiting and has raised abroad, and for
  each realm whether capital goes either way and what it holds. A region's Buildings card says
  what share of capital's levels there is held from abroad.
- The Ten-hour day, the Right to combine and the Four-day week need 5 tools a head (powered
  work) before they can be put to the realm, by anyone; movements do not ask for them before.
  The Laws page says what a locked law needs. Bite: 17%, 20%, 30%.
- Bite repairs after the retune (rule 295): a class in the bloc gives its own organisation to
  the state (`BLOC_TAME`), a middle class in the bloc tells the rulers' story to the ruled
  (`BLOC_VOICE`), and plentiful data lets a state keep files on organisers (`FILES_ORG`).
  The blocs read 14 to 45%, the Archive 12%, the Mine 11% (thin). The levellers oppose the
  Charter for the planners at -0.3, not -0.5: it had stopped passing in any commune.

## 0.64.0

Forces of production open the production methods (item 25, first slice), as Victoria 3 opens
them by technology. The unplayed table moves and is re-pinned (0 figures out of band).

- A method opens only once the realm has the tools a head for it: with tools at 1.2, powered
  at 5 (the realm's tools, weighted by its people). Below that its works run at the highest
  open method, whatever was ordered, in every realm alike; other rulers' habits are held the
  same way. Under capital the method still follows its own accumulation.
- Build page: a locked method's button is greyed and says what it needs and what the realm has.
- Bite: methods move lords' realms 67%, the councils' 14 and 16%, the Directorate's 18 and 34%.
- The councils' Equality at its lowest fell to 10%: below 0.5 the cadre's premium now climbs
  faster (0.6 more a point), and it reads 17%. Councils nobody plays stand at 0.5: unchanged.
- Diplomacy, item 40: defensive pacts were built and measured, and are not shipped. They cut
  the wars declared on a seat by 14% (157 to 135 over 317 seats and 60 years), but wars on a
  realm are rare (about 3 war-years in 60), so they moved its people 1 to 5%. Kept on branch
  `parked/pacts-40` for the Cold War expansion. Export of capital is shaped with the engine
  thread and waits on Raven's word.

## 0.63.0

Trade policy is a law, as in Victoria 3 (item 253, Raven's choice of 2 December over duties on
single goods). The unplayed table moves and is re-pinned (0 figures out of band).

- Four laws in a new group, Trade policy: Free trade, Mercantilism (exports free, imports cut to
  a quarter and taxed), Protectionism (a tariff both ways), Isolationism. Fought over by the
  creeds like any bill; other realms pass them too.
- Only a trade law keeps a customs house: the 15% toll to the treasury and the shelter for the
  works (+12%), in every realm alike (until now the player's alone). The stalls pay the toll on
  what still comes from abroad, in full once a quarter of the basket is imported.
- A law's tariff lets a quarter through; custom's tolls let half through (both were a third).
- The lords may pass all four. Under capital free trade is the custom: mercantilism and
  protectionism can be passed, and repealing them opens the doors again. The councils and the
  Directorate keep their plan's custom until their expansions (every trade law moved them under
  9%), and their Open Gates and Home Goods movements stand down meanwhile.
- The Open Gates and Home Goods movements ask for their law; conceding tables it (under capital
  the Open Gates table the repeal of the tariff law).
- Market page: the trade policy in force, each law with what it does and a link to its card,
  and border by border only follow-policy or embargo. The stance buttons are gone.
- Bite: free trade 77%, mercantilism 19% and 18%, protectionism 19% and 20%, isolationism 225%;
  capital's blocs 14% and 15% (`BLOC_GRIP` 0.02 to 0.03).

## 0.62.0

New land in every order (item 23). The unplayed table is byte-identical.

- Capital: Enclose and drain the wetlands (220, every 12 years): the region's land feeds 15%
  more, and the investment it takes leaves 2% fewer tools.
- The Directorate: Plough the virgin lands (200, every 12 years): 40% more land, 5% fewer tools.
- The lords already cleared fields and the councils built commons.

## 0.61.0

Class cards say what each class goes short of (item 276, first slice). Page only: the
unplayed table is byte-identical.

- A row on every class card on the Classes page: the share of its grain, fuel and cloth a head
  of that class goes without, from what its incomes can buy at the stalls' prices (its poorest
  first) and what the stalls lack.
- `goods::short_of` does the reckoning, buying needs in the households' order.

## 0.60.0

Production methods (item 228, first slice), after Victoria 3. The unplayed table moves and is
re-pinned (0 figures out of band).

- Every building works by hand, with tools, or powered. A higher method makes a housed hand
  turn out 30% or 75% more, and the works draw tools, and when powered fuel too, for what they
  make. Short of those, they gain less and draw less.
- The Build page has one lever for the method of all the realm's works. Other rulers keep their
  order's habit: the lords by hand, the councils and capital's realms with tools, the Directorate
  powered, a step lower while short of tools or fuel.
- Under capital there is no lever: capital's works go by hand, with tools, or powered as its
  accumulation deepens the plant, and draw that method's inputs.
- From the engine thread (d8f485b): a shortage of tools or fuel holds back how fast capital
  mechanises, so the input bill of its methods bites.
- A closed border now shelters your works and makes bread dearer as a tariff does (it read 10%
  on the bite check, now 15%). Taking a class into a capitalist bloc steadies the rulers more
  (`BLOC_GRIP` 0.011 to 0.02; those two options read 10 and 11%, still thin).
- `examples/methods.rs`; `examples/table.rs` takes `TABLE_FROM` and `TABLE_N` to read other worlds.

## 0.59.0

Trade that follows prices (item 88, first slice). The unplayed table moves and is re-pinned
(0 figures out of band).

- Merchants carry each good from the region where it is cheap to the one where it is dear,
  over the same roads, sea lanes and open borders as before, on top of surplus moving to
  shortage. Wars, blockades, tariffs and embargoes stop it as they stop the rest.
- Hands follow what an hour fetches as well as what is needed at home, as far as the order
  lets them: under capital furthest, then the Directorate, the councils, and the lords hardly
  at all. A subsidy paid on a good, or a levy taken from it, counts in what the hour fetches.
- Before: 2 to 4 in 100 of any good crossed a region line and regions put the most hands
  where their land was worst. Now 4 to 16 in 100 cross a region line and 2 to 11 in 100 a
  border, prices differ about half as much between regions, and under capital a region makes
  most of what its land makes well (grain apart: every region still feeds itself first).
- Duties on single goods (253) were built on top and measured again: 0 to 5% on every outcome.
  Not shipped; the choice of trade laws instead is put to Raven.
- `examples/tradeshare.rs` measures it; `STRATA_VALUE=off` and `STRATA_ARB=off` restore 0.58.

## 0.58.0

Creeds in data (item 338). No engine change: the unplayed table is byte-identical, and saves
from 0.57 replay the same.

- The four creeds (the Levellers' creed, the Open Ledger, the Old Covenant, the Doctrine of
  Order) are read from `data/creeds.txt`: name, the order each wants, its words, and the classes
  whose zealots hold it. Laws give their stances by key (`creeds = levellers 0.9, ledger 0.2`),
  a creed not named standing at 0. The page names creeds from the world it is sent.
- So the expansions' tendencies arrive as data, without code: the room the expansions thread
  asked for when 305 was planned.

## 0.57.0

The ownership balance pass (item 304): co-operatives, the owners' memory, capital's aims.
Engine change: the unplayed table is re-pinned (0 out of band). Saves from 0.56 load; their
history replays differently.

- **Co-operatives** (with the engine thread, acef2f5): what those who work a building own
  draws for the wage earners, not for capital's table or its pool. The **Co-operative act**,
  under capital in the group "Who may own" (after Victoria 3's cooperative ownership), hands
  what the realm's treasury builds to those who work it (bite 17%). A law that lets an owner
  hold works protects them from being taken; a change of order still takes by its own rule.
- **The owners remember a buy-out** for five years in their approval of the ruler: a little
  when paid in full, three times as much when paid half under the Public enterprise act.
- **Capital's aims reset** by their rule over 144 worlds, to 1.35, 1.7 and 5.9 times what a
  reign was handed (were 1.4, 5.0 and 11.5): an idle line reaches the first in half of worlds,
  a builder the second in 62 in 100 and the third in a quarter.
- Measured: bots that repeal the laws a seat inherits reign shorter under capital (steward 57
  to 51 years), so the inherited laws are a real cost; the bots keep them.
- Bots otherwise within noise of 0.56.

## 0.56.0

Debt and default (item 303, second part: 303 is done). Engine change: the unplayed table is
re-pinned (0 out of band). Saves from 0.55 load; their history replays differently.

- **A treasury can borrow** (after Victoria 3), as far as a year of its income, and pays 6 in a
  hundred a year on what it owes. The lenders are a class: where capital may own, the interest
  goes into capital's pool and builds for capital; elsewhere it leaves the realm. Every price
  and running cost now reads what may be spent, the treasury and its credit.
- **Default:** a realm that owes more than a year of its income defaults. Its creditors take
  its own buildings at their written-down worth (to capital, or on the land to the estates)
  until the debt is met; the rest is repudiated, and its credit is shut for ten years. A
  forced privatisation, with no mood penalty from nowhere.
- Same rules in every realm: over 16 worlds and 300 years, 47 defaults among about 700 realms.
  A ruler nobody plays still declares war only with a year of its soldiers' pay in cash.
- Page: the treasury's tooltip shows what is owed and what may still be borrowed; a Debt entry
  in the glossary; the books have a line for interest and default.
- Deepened: the Staple right (tools -0.1), whose bite had slipped to 10% (now 22%).
- Tests restated where they hung on one world's history: the war tests take the first seat
  that lasts thirty years; the councils' offices test reads five worlds; the rule on a
  ruler's hand at a declaration is read on the day it declares.
- Bots within noise of 0.55.

## 0.55.0

Privatise and nationalise, first part (item 303). Engine change: the unplayed table is
re-pinned (0 out of band). Saves from 0.54 load; their history replays differently.

- **Sell and Buy out** on each building of the player's, on the Build page (after Victoria 3).
  Selling puts the realm's levels in the hands of the owner whose pool can pay, at what the
  books say they are worth: cash now, against the realm's dividend for ever and a stronger
  class of owners. Buying out pays the private owners from the treasury into their pool.
- **Laws on who may own** (group "Who may own", under capital): Laissez-faire (the realm may
  hold no works, sells a building a year, and may buy out nobody; tools +0.2) and the Public
  enterprise act (buy-outs at half the price; tools +0.2, wages +0.09). Laws name owners in
  data (`owns = realm -`), so an expansion can add owner kinds and laws without code.
- **Same rules in every realm:** a ruler nobody plays sells a building a year when its
  treasury is under its reserve, and buys one out when the Public enterprise act lets it buy
  cheap and its treasury is full. Over 16 worlds capital's rulers pass Laissez-faire in most
  realms by year 160, fewer later; the realm holds 2 to 10 in a hundred of capital's levels.
- Bite: Laissez-faire 20%, Public enterprise act 16%. Bots: capital a little easier (Builder's
  first reign 55 to 63 years, Patron 66 to 72); others within noise.
- Still to come in 303: debt, and a default that forces a sale.

## 0.54.0

Other realms pass laws (item 305 slice 4, with items 275 and 291). Engine change: the unplayed
table is unchanged (only the history behind it differs where a law is carried abroad). Saves
from 0.53 load; their history replays differently.

- **Every realm keeps a statute book** (after Victoria 3, where every country's AI tables what
  its ruling interest groups want). A ruler nobody plays tables the law its ruling class wants
  most, or one the street presses for as hard as a strike, if it could carry it; pays to table
  and push it from its treasury; and carries it by the clout and creeds of its own regions.
  A defeated bill holds it back five years. Measured over 16 worlds: capital's rulers carry
  about four laws each by year 160; by year 300 one capitalist realm in fourteen has conceded
  the ten-hour day. Under the councils the delegates carry their own laws against the
  commoners in about half the communes.
- **Bug fixed:** a cause abroad was answered by the player's laws. Every cause now reads the
  law of its own realm.
- **A seat inherits the laws in force**, as a Victoria 3 campaign starts with the laws of its
  date. They bind her levers at once and she may repeal them; what they do year on year is
  their material part only, eased in with the hidden training wheels.
- **Labelled differences** still the player's alone: the bloc, promises, movements over laws,
  a repeal tabled on purpose, schools begun by a law, and a law's direct push on the mood
  (abroad those pinned capital's clarity at 0.99; item 288 reworks them).
- A foreign region's building readout names its realm's laws and the bill it is pushing.
- Bots: capital is harder again (first reigns: Builder 76 to 55 years, Steward 68 to 52,
  Patron 81 to 66), mostly because the inherited laws limit levers and bots never repeal
  (with the limits lifted, Builder 70). A Directorate's Idle and Conqueror lose about 12.
  Lords and councils are unchanged. Item 304 weighs it with capital's aims.

## 0.53.0

Owners build, and Marx's general law of accumulation (item 302 with the engine thread's law,
approved by Raven on 2 December). Engine change: the unplayed table is re-pinned (0 out of
band). Saves from 0.52 load; their history replays differently.

- **The owners' pools** (after Victoria 3's investment pool): a quarter of what is ploughed
  back goes into a pool of the owners' own and raises buildings that are theirs, of whatever
  the realm is short of or pays dear for. Capital's under capital; the estates' under the
  lords, on the land only. One level on order at a time per kind, at most `SITES`; a pool holds
  five years of a year's putting-in and the rest is eaten. In every realm, the player's too:
  the Build page has a new section, "The owners' building", with what they hold and have on
  order (not hers to order or strike).
- **The general law** (Capital I ch. 25, built by the engine thread): under capital,
  deepening the plant raises productivity (`Region::prod`) by half the growth of tools a head,
  harder when real wages run above custom, at most 8% a year; a building then needs
  `HANDS / prod` hands. The hands shed are the reserve army. The Goodwin rotor's productivity
  growth is this growth. `STRATA_LAW=off`, `STRATA_POOLS=off` (native) give the old rules.
- **Room for the expansions**: owner kinds are open beyond four (every table is sized by
  `N_OWNERS`); a pool is credited to its home realm, the seam foreign investment will use.
- Tests restated for the law: buildings in tests are sized by the hands a deepened level
  needs; the owners' own levels are counted beside the rulers'; the paired forks on housing
  keep the owners' pools out. Under the law the reserve army's want organises it faster than
  gathering does (0.637 against 0.594 over eight years), so the housing test now checks the
  gathering itself.
- Table: capital's median hunger by era 0.29, 0.15, 0.14, 0.19 (was 0.14, 0.08, 0.06, 0.08);
  crises keep their bands.
- Bite: two councils laws had thinned in the changed world. Charter for the planners now gives
  tools +0.3 (was +0.2): 15%. Shock brigades: the Levellers' stance -0.35 (was -0.6), since
  the commoners now governing blocked it in all but a few worlds: 13%.
- Bots (144 worlds, mean first reign, 0.52 to 0.53): capital is harder. Idle 50 to 40, Steward
  79 to 68, Builder 80 to 76, Conqueror 61 to 54; a steward reaches capital's second aim in 13%
  of worlds (was 35%). The aims were set before the law: retuning them is item 304. Other orders
  within a few years (lords' Conqueror 75 to 81, councils' Steward 84 to 92).

## 0.52.0

The governing bloc, approval and promises (item 305, slice 3 of 4; item 245 folded in).
Engine: only the player's realm has a bloc, so the unplayed table is unchanged. Saves from 0.51
load; their history replays differently.

- **The bloc** (`Sim::set_bloc`, after Victoria 3's government): the order's ruling class
  always governs; up to two more classes can be taken in, once every two years, and no
  marginal class (under 5% clout). A class in the bloc weighs half again on every bill. Its
  causes press through the bloc, not the street: they come out only as strong as a rising
  would need. The allies put their organisation behind the state: the ruling class gains
  1.1 organisation a month for each root of the clout they bring. An ally whose approval
  falls to -50 walks out, and the rulers lose 5 organisation.
- **Under the councils** the commoners govern beside the cadre from the first day (they are
  the councils; the cadre alone held 6% of the clout, and every push carried 62%). Like the
  ruling class they are neither taken in nor let go, and bring no grip.
- **Legitimacy**: the bloc's share of the realm's clout. Under half, a year's push carries a
  bill that much less far (0.5 + legitimacy).
- **Approval** (`Sim::approval`, -1 to +1): half the mean stance on the laws in force, less
  the share of the class below subsistence (times 0.6), less a quarter of its own movement's
  strength while it has no bill, less 0.3 for a broken promise, plus 0.2 for a seat in the
  bloc. A class outside the bloc that disapproves organises faster, by up to 0.3 a month
  (anger is organised, not felt: rule 289).
- **Promises** (item 245, after Crusader Kings 3): a law a movement wants can be promised for
  free. Its chapters wait five years as if the bill were on the table. Not on the table by
  then: each chapter gains 15 strength, its class 3 organisation, and the class holds it
  against the realm for five years (no new promise to it).
- **The page**: the Laws page opens with the governing bloc (legitimacy, each class's
  approval with its parts, take in or let go); a movement's card has "Promise it for later".
  New glossary entries: bloc, legitimacy, approval.
- Does it bite: taking the peasants in 33%, the proletariat 18% (capital) and 28%
  (Directorate), the commoners 20%, the petty owners 14%; promising a cause its law 24%.
  The traders under the lords hold about 3% of the clout everywhere: marginal, never offered.
  "Learning at the bench" (councils) fell to
  7% once a push reached only as far as legitimacy allows; it now gives tools +0.32 at passing
  (was +0.16) and 1.2% a year (was 1%): 14%.
- Bots (144 worlds, mean first reign, 0.51 to 0.52): an idle lord 60 to 52 and an idle
  capitalist 56 to 50 (the ruled they ignore now organise in anger); stewards, builders and
  the rest within a few years of 0.51.

## 0.51.0

Classes found movements over laws (item 305, slice 2 of 4). Engine: only the player's realm
passes laws, so the unplayed table is unchanged. Saves from 0.50 load; their history replays
differently.

Until now every movement came from below, out of a grievance, and owners only weighed a bill.
In Victoria 3 every interest group backs movements for and against named laws.

- **The rule** (`laws::League`, `Sim::leagues_month`): each month, every class with clout
  (5% or more) and organisation (0.35 or more) presses for the one law its creed wants most
  (stance 0.6 or more) that is not law, and closes ranks behind each law it backs (0.4 or more)
  that a bill on the table would strike: its repeal, or a rival on the same question. A
  movement grows by a quarter of its class's clout times organisation a month (twice that to
  keep a law), and fades by a tenth a month once won, lost or no longer wanted. A law a cause
  from below already wants is not doubled.
- **What it does**: a movement at full strength moves a bill by 15 a year, for or against;
  all of them together by no more than 40. Ignoring one costs nothing yet: that comes with
  approval and the bloc (slice 3).
- **The page**: the Laws list names the movement for or against each law; a law's window and
  the bill on the table list the movements with their strength; the event log says when one
  forms.
- Measured (`examples/leagues.rs`, 71 seats): after twelve idle years under capital, capital
  and petty owners press for the Combination act, landlords for Votes for property, workers
  for the Right to combine; the cadre for Emergency powers and workers for Plant
  self-management under a Directorate; the lords for Corvee; the commoners for the Four-day
  week. Peasants under the lords are rarely organised enough to found one. When a repeal was
  tabled, the law's backers closed ranks within a month in every seat (69 of 69).
- Bots, 144 worlds: unchanged within a point (the bots table few laws, and a movement acts
  only on a bill). All gates pass (tests, the bite check, same engine, the pinned table
  unchanged, save replay).

## 0.50.0

A bill is fought by clout (item 305, slice 1 of 4: movements, ideologies and laws after
Victoria 3; plan: https://claude.ai/artifact/LXhAiMRfw5krW7E9sFBqVJ). Engine: only the player's
realm passes laws, so the unplayed table is unchanged. Saves from 0.49 load; their history
replays differently.

Raven, 1 Dec: "all the factions and movements need rework to adhere to vic3's movement and
ideology and laws system better." Until now a bill was weighed by three fixed sides in the
capital (the rulers' organisation, the ruled's organisation and clarity, a middle at a fifth),
and each law named one stance for each side.

- **Clout** (`Sim::clout`, after Victoria 3's interest groups): every class of the realm, in
  every region, weighs in by three material sources, each a share of the realm's whole:
  property (its share of the buildings and land, weighed by output; what the realm itself
  holds is commanded by the order's ruling class), means (its share of what the people have
  above bread), and numbers (its share of the people, at its organisation and clarity).
  Property and means are spent through organisation. A class under 5% is marginal and not
  counted. Measured (`examples/clout.rs`, 64 seats): under capital, capital and landlords
  about 59% between them and the workers 28%; under the lords, lords 74%, peasants 21%;
  under a Directorate, the cadre 59%; under the councils, the commoners 92%.
- **Creeds** (`laws.txt` `creeds`): each law has a stance for each of the four creeds. A
  class reads a law through its own creed at least half, more as it sees who rules it, and
  through the creed of the order it lives under for the rest. So workers who do not yet see
  clearly can stand with their masters, and the Old Covenant backs the Ten-hour day against
  the Open Ledger, as the paternalists did.
- **The bill** moves each year by 0.3 times the clout-weighted stance of every class that
  counts, plus causes that want it and the push, as before. The ruling and ruled classes
  react to the fight by their own stance; a defeated bill names the class that sank it.
- **The page**: the Laws window lists every class with its stance and clout, marginal ones
  dimmed; each class card shows its clout, its creeds and the laws it backs and fights. New
  glossary entry: clout.
- Levers still meet the old weights in the capital (`class_weights`) until the bloc (slice 3).
- Bots, 144 worlds: laws carried a reign about the same in every order (capital's
  Conqueror 1.7 to 1.5). Reigns: capital Builder 77 to 81, Levier 33 to 37, Conqueror 64 to
  70; Directorate Patron 92 to 86; the rest within a point or two. All gates pass (tests,
  the bite check, same engine, the pinned table unchanged, save replay).

## 0.49.0

A strike is spent after a year (item 298). Engine: the unplayed table moved and is re-pinned
(0 figures out of band). Saves from 0.48 load; their history replays differently.

Found on 1 Dec, measured now (`examples/strikes.rs`, the largest realm of each order seated
at year 80 and 160 in sixteen worlds and left alone fifteen years): four strikes stood in a
four-region realm every year, and under the councils none ever ended. A realm permanently
on strike reads as noise, the pacing Raven named on 29 Nov.

- **The rule** (`causes::STRIKE_MONTHS` 12, `REGROUP` 24): as a rising is spent after a
  year, so is a strike: no wage comes in while people are out, and a strike fund runs dry.
  The strikers go back with nothing won: the cause's strength falls by 0.2, its class's
  organisation rises by 0.02, and it is a petition again, resting two years before it can
  come out again. In every realm.
- **What it does:** strikes now come in waves. Standing strikes in an idle seat of about
  four regions, a year: capital 4.2 to 1.8, a Directorate 4.0 to 2.0, the councils 4.0 to 1.0.
- **Bots, 144 worlds a seat:** a seat that answers nothing lasts longer, because no building
  stands empty for good (capital Idle 43 to 56, Directorate Idle 59 to 69, lords Idle 53 to
  60); the councils' Idle 19 to 16. Builders: capital 84 to 77, Directorate 94 to 95. The
  table's unrest under capital fell from 0.25 to 0.20, inside its band.
- Page: the strike readout and a cause's next step say a strike is spent after a year.

## 0.48.0

The councils' window (item 122; Raven's second gate, answer 9: "build the councils' version
only for now"). Page only; the engine is unchanged.

- Under the councils the ruler chip at the top opens a window on what only the councils
  have, after Victoria 3's government window, in the order her council troubles run (want
  first, then a cadre that becomes a caste, then the ring):
  - **The balance of the councils:** the assemblies, the caste and the market's party as
    three bars, and how a crisis would end if it broke now (the risk box's reading).
  - **The plan:** the line, hunger across the realm, and the Plan investment and Working
    hours levers.
  - **The cadre:** caste where it is worst, and the Equality lever.
  - **The ring:** the ring of owning realms, with ways on to the War and Classes pages.
- Each section says what its lever does and what it does not. The levers also stay on the
  pages they lived on. Under any other order the chip opens the Overview, as before.

## 0.47.0

Two of Raven's second-gate answers (1 Dec): a commune's legacy counts the people it feeds and
frees (item 206), and the balance table measures each kind of change of order on its own
(item 218). The engine is unchanged; the unplayed table gains a section and is re-pinned.

- **Legacy under the councils** (`Reign::standing`, `LEGACY_FED`): in place of 8 for each
  region gained, 1.6 for every thousand more people fed than the reign was handed (its people
  less those in want, `start` against `end`) and for every thousand put under the councils
  abroad by a won war to change an order (`Reign.freed`, counted in `settle`). Her words:
  "conquered land does not count in a commune's legacy; count the people it feeds and frees".
  A province taken counts only by the people in it who are fed. Measured, 131 worlds a bot:
  first-reign legacy, Builder +89 to +97, Patron +84 to +96, Steward +24 to +33, Levier -111
  to -82, Conqueror -4 to +6, Idle -8 to -7. Order unchanged; reign lengths unchanged.
- **Changes of order by kind** (`examples/table.rs`, `KINDS`): the table now lists changes a
  century by kind, from and to, mean of eight worlds, and judges the eight roads history
  knows each in its own band (about a third to two and a half times what was read: lords to
  capital 6.4, capital to a Directorate 4.9, the councils to a Directorate 3.4, the councils
  back to capital 2.7, capital to the councils 2.5, a Directorate to the councils 2.5, lords
  to the councils 1.4, out of a collapse to lords 1.0). 0 out of band.

## 0.46.0

Under capital, what the realm's own buildings draw is paid to its ruler's treasury (item
326, ownership slice 3, first half). Engine: the unplayed table moved and is re-pinned (0
figures out of band). Saves from 0.45 load; a history under capital replays differently.

Since 0.35 every level a treasury pays for is the realm's, and since 0.39 the realm's share
of the profit drawn was entered on its own line, "kept by capital, not yet paid to the
treasury". After Victoria 3's government-owned buildings:

- **Paid to the ruler.** Of the profit drawn (not ploughed back) in a region under capital,
  the realm's share by levels held (`Region::owned()[STATE]`) is paid to the ruler: the
  player's by the same road as the take (reckoned in `earned`, paid by the day at last
  year's pace, `Sim::seat_dividend`), a ruler nobody plays into its purse. Capital's table
  eats only its own plant's share. `owners::realm_paid()`, `STRATA_DIV=off` to compare.
- **Books:** a new heading, "dividends of the realm's own buildings" (`B_DIV`), under
  Coming in. "What the owners drew" says which line is the treasury's.
- **Only under capital.** A Directorate holds every building, but its surplus is the cadre's
  cut of the state, as before; nothing is paid twice.
- **What it does, measured (144 worlds a seat):** a capital Builder's peak line 9,070 to
  11,146, a Patron's 5,681 to 6,457, a Levier's 1,515 to 1,925; first reigns barely move
  (Builder 85 to 84, Steward 74 to 73). Unplayed capital treasuries take in about 1.5 to 3
  times as much late (year 240 to 300) and build further past the usual. Late map: capital
  30% (was 23%), the Directorate 57% (58%), the councils 12% (18%). A Conqueror under capital
  loses its realm in 29 worlds (was 25). A commune Patron's first reign is 98 (was 94): the
  threat 0.45 built thins as the councils' share of the late map does (item 310 a).

## 0.45.0

A war can be declared to change the other realm's order (item 335), and wars on a commune
are fought to put it down. Engine: the unplayed table moved and is re-pinned (0 figures out
of band). Saves from 0.44 load; a history with a war in it replays differently.

Raven's rule, 30 Nov: "success should breed its own threats". On 0.44 a commune that fed
its people well had every owning neighbour at full alarm for decades and held its first
reign 98 years in 100 (item 334).

- **Change their order** (`Deal.regime`, weight 80), after Victoria 3's regime change: named
  only against a realm of another order, with a humbling or reparations beside it and
  nothing else; 1 infamy when named; signed only with the front at +50. Won, every region of
  the loser is put under the winner's order at once; it keeps its borders. If it is her
  realm, her reign ends with her order.
- **Interventions:** an owning realm alarmed by a commune goes to war to put its order down,
  and every other alarmed owner on the commune's border that is not worn from its last war
  comes in on the first day. While they have the front and the will, they take nothing in
  its place: no tribute, land, oath or humbling buys them off.
- **The player can name it too**, against any realm of another order: a commune can carry its
  order abroad by the same rule. Declare window: "Change their order"; peace table: "Change
  their order" to ask, "Take their order" to offer. Glossary: "change of order".
- **War, item 310:** a ruler nobody plays no longer declares, and an alarmed realm no longer
  comes in, while still worn from its last war (it used to be spent the day it declared);
  in a war that names no land a broken front leaves the land behind it overrun, which the
  loser counts as a province lost, and the front holds at +50; the side that declared,
  holding the front at +50, is not sent home by its will or the eight years alone.
- Merged from the engine thread (16631b6): a commune's arms count with the caste only while
  it is at war; in peace they are the armed people. Late map: Directorate 58% (70%).
- **Measured.** Commune seats, 144 worlds, mean first reign: Patron 94 (98), Builder 91 (74),
  Steward 85 (69). A ruler who only makes war loses its realm in 16 to 41 worlds (15 to 33).
- Tests: two for the change of order; `a_wartime_decree_outlives_its_war_until_it_is_lifted`
  tries up to three worlds.

## 0.44.0

The councils on the contradiction engine (item 328), from the engine design thread. Engine:
the unplayed table moved and is re-pinned (0 figures out of band). Saves from 0.43 load; a
history with a commune in it replays differently.

- **A council crisis comes from the commune's own triangles** (`STRATA_TRIANGLES` now
  `capital,lords,councils` by default), as capital's and the lords' already did. Only the
  Directorate is still on strain.
- **Who wins it is the balance of the councils** (`Sim::councils_parts`, `councils_end`):
  the assemblies (the commoners' organisation times their clarity, less those under arms)
  against two rivals, the caste (the cadre's organisation as far as it has grown apart,
  with the standing army of a ringed commune) and the market's party (stronger the tighter
  the ring). While the assemblies outweigh both the councils hold, and with twice a
  rival's weight they recall a cadre grown into a caste. A caste takes command (a
  Directorate) only where there is want or a ring past a half; the market returns
  (capital) only where there is want.
- **The risk box says it from year one:** how a crisis would end today, the three weights,
  and what a rival that outweighs the assemblies still lacks. Glossary: "balance of the
  councils".
- **Measured.** Commune seats, 144 worlds, mean first reign: Idle 20 (43 before), Steward
  69 (67), Builder 74 (78), Patron 98 (88), Levier 100 (45), its legacy -106 from a toll
  of 290. The late map leans to the Directorate (70% of regions at years 240 to 300,
  against 43%), capital less (13%, against 34%).
- Test `a_cause_outlives_its_leader` reads up to twelve worlds, not four.
- Test `a_war_that_names_no_land_takes_none…` counts only land that passed to the player:
  a realm that gave in to her can lose a province to someone else's war in the same years.

## 0.43.0

Hidden training wheels in place of the five quiet years. Engine: the unplayed table is
unchanged and equals its pin. Saves from 0.42 load; a played history replays differently.

Raven, 1 Dec: "I don't like the concept of the five quiet years being announced to the
player, and I don't want it to be a hard block on difficulty, it should be a gradient, that
gradually allows more undampened historical engine consequences as time goes on. a hidden
training wheels period, where good players can capitalize, and new players can learn".

- **Exposure** (`Sim::exposure`, `exposed`, `WHEEL_YEARS` 10): the share of what the
  realm's own history would do to a new hand that is let through, the square of how far
  through ten years the seat is. 0.0025 in year one, 0.2 in year five, 0.9 in year ten,
  then all of it. Never nothing, never a jump of more than a fifth in a year.
- **Every switch of 0.11 is now a factor of it:** a crisis that would break and a staged
  event that would begin are let through by dice at that chance; a cause at a strike waits
  six months over it before it can climb; the wage cycle turns at a quarter speed plus the
  rest by it; unsold stock piles by it; the trouble budget is a quarter plus the rest by
  it; a neighbour's chance to declare on her, a subject's to throw her off, the caste
  quarrel, the ring's rise and her neighbours' alarm are all multiplied by it.
- **Nothing announces it.** Gone from the page: the "quiet years are over" toast, the "new
  hand" readouts and glossary entry, the seat screen's promise of five quiet years, and
  the `grace` field of the frame.
- What the player does herself acts at full strength from the first day.
- **Measured.** 24 seats, paired forks, blows landing on her (an order overturned, a
  province lost, a crisis, a war declared on her): eased in, 2 in years one to five and 6
  in years six to ten; with no easing at all, 7 and 13. Every one of the 24 reigns passes
  year five. Bots, 144 worlds a seat and six styles: mean first reigns within 5 years of
  0.42 under every order. The wall is gone from the figures: under capital, a Directorate
  and the councils the shortest first reign in 0.42 was 6 years for nearly every style (the
  year the grace ran out); now it is 3 to 12, spread by style and seat.
- Tests: `a_new_hand_is_eased_in_with_no_wall_and_no_day_it_ends` (tests/seat.rs).

## 0.42.0

War goals named at the declaration (item 311 c), and the first of war balance (item 310).
Engine: the unplayed table moved and is re-pinned (0 figures out of band). Saves from 0.41
load; a history with a war in it replays differently.

- **A war is declared for something** (`War.goal`, `Sim::declare_for`, `goal_cost`): the
  side that declares names its goal, a set of the peace table's concessions. A ruler nobody
  plays goes to war for a province, or for the realm itself where it holds one region
  (`default_goal`).
- **Infamy is counted when the goal is named**, won or lost: 1 for a province, 1 for a
  subject, 1 a region for a realm annexed; a humbling and reparations cost none. What was
  named is not counted again when it is taken (`War.prepaid`). Land never named (a
  breakthrough, or taken by the side declared on) is counted when it changes hands.
- **The side that declared asks for no more than it named**, by weight (`deal_open`).
- **An attacker with the front and the will takes nothing lighter than it came for.** In
  0.41 a ruler who offered to be humbled once the front was -30 lost nothing by being
  attacked. Now a gesture is refused until the attacker has lost the front by 15, its will
  is 50 or under, or eight years have passed.
- **Giving in gives what was named**, and a humbling: a realm declared on that runs out
  of will loses the goal, not always a province. The side that declared and gives in is
  humbled and loses a province, as before.
- **A war that names no land takes none**: a breakthrough hands over a province only in a
  war declared for a province or a realm.
- **A commune humbled loses its assemblies, not its cadre** (the engine thread's reading
  of defeat under the councils): the commoners' organisation falls by `HUMBLED_ORG`.
- **The page:** Declare war opens a window: the goals as toggles with their weight, the
  infamy named today and what it does to the league, what you can ask and what giving in
  will mean. Each war on the War page says who declared it and for what; the lines under
  each side's will say what giving in would cost by the goal; the peace table says when a
  demand is past what you named, or an offer short of what they came for. Glossary: "war
  goal"; "infamy" rewritten.
- **Measured** (144 worlds a seat, against 0.41). A ruler who only makes war gains fewer
  regions in a first reign under every order (lords 6.9 to 4.3, capital 7.1 to 6.5, a
  Directorate 8.9 to 6.4, councils 7.2 to 4.7), reigns 6 to 8 years shorter in the mean,
  and loses the realm to war twice as often (10 to 27, 11 to 21, 6 to 13, 12 to 22 of
  144). The five styles that make no war keep their reign lengths within 7 years.
- `STRATA_GOALS=old` (native only): a goal named binds nothing at the table.
- **Not yet:** rulers nobody plays name only land; rights to invest; what a war costs the
  realm that fights it beyond the call-up (the rest of item 310).

## 0.41.0

The peace table, second slice: subject realms and annexation (item 311), and a war
declared on the player is no longer signed away the same day. Engine: the unplayed table
is unchanged and still equals its pin (no ruler nobody plays uses the new terms yet).
Saves from 0.40 load; a played history replays differently wherever a neighbour declared.

Raven, 1 Dec: "a player should be able to make war end concessions as a peace deal menu,
investment rights, annexation, vassalize etc."

- **Subject realm** (`Deal.subject`, weight `W_SUBJECT` 70, `Purse.overlord`): the loser
  keeps its rulers and borders and becomes the winner's subject. It pays `SUBJECT_TRIBUTE`
  (a fifth) of what its treasury takes in, by the day; declares no wars; is called into its
  overlord's wars, and its overlord into any war on it (`declare_war`). Neither declares on
  the other. Asked only with the front at +50 (`LAND_FRONT`), as a province is.
- **Throwing an overlord off** (`Sim::throw_off`, `break_free`): free at once and at war
  with the realm it was sworn to. A subject nobody plays does it once its arms are
  `SUBJECT_BREAK` (four fifths) of its overlord's, one year in ten (measured: 7 of 12 within
  a century). The player can swear herself to a winner in place of losing land, and throw
  them off from the War page.
- **Annexation** (`Deal.annex`, weight `W_ANNEX` 90): a realm of `ANNEX_MOST` (2) regions or
  fewer is taken whole, one infamy a region, and nothing else is asked with it.
- **The page:** three new toggles at the peace table with what each does and costs; the
  verdict now comes from the engine (`deal_open`), so the page cannot disagree with it; a
  line on the War page naming your subjects or your overlord, with the button to throw
  them off; the declare button says why a subject or an overlord cannot be declared on.
- **White peace** (`WHITE_WILL`, found from the engine thread's report that no war ever
  seemed to reach a played commune): a realm nobody plays that declared on the player signed
  a white peace the day it declared, because anyone "not winning" signed one. Over 48 worlds
  neighbours declared on played communes 644 times and almost none of it was ever fought.
  Now the side that declared signs a white peace only once the front has turned against it
  by 15, its will to fight is 50 or under, or the war has dragged eight years. The side
  that was declared on signs as before. The peace table says which of the three is missing.
- **Measured** (144 worlds, six styles, every order; old rule, new rule, new rule with a
  ruler who sues for the cheapest peace once the front is −30). A ruler who never answers
  a war now loses the realm to it in 8 to 76 of 144 worlds (lords: Idle 39, Levier 76;
  councils: Patron 27, Builder 17; before: 0 to 2), and first reigns shorten by 0 to 9
  years. A ruler who sues when losing keeps the old reign lengths within 2 years and falls
  in 0 to 3 worlds. So: a war ignored is lethal, a war answered costs a humbling. Whether a
  humbling is too cheap an exit is item 310 (war balance), not settled here.
- The bots (`examples/playtest.rs`) sue for peace when losing; `SUE=0` makes them fight to
  the end, `STRATA_WHITE=old` (native only) restores the old white peace for paired runs.
- **Not yet:** rulers nobody plays do not ask for subjects or annexation in their letters;
  goals named at declaration; rights to invest.

## 0.40.0

Alarm: encirclement that grows with a commune's success (item 325). Engine: the unplayed
table moved and is re-pinned. Saves from 0.39 load, but their history replays differently.

Raven's third trouble for council realms is encirclement, and "success should breed its
own threats". Until now the ring fell away as a commune grew strong.

- **Alarm** (`Region.alarm`, `Sim::alarm_toward`): a realm of lords, capital or a
  Directorate beside a commune is alarmed as far as the commune's working people live
  better than its own, fully at half again as well.
- **The alarmed arm** out of their rulers' table (profit, the cadre's cut, the lords'
  keep), up to a twentieth of what they make; **trade less** with the commune, up to seven
  tenths; are up to three times as **ready to declare** on it and count each other as
  beside them; and **come into each other's wars** against it.
- **The ring is all of them**: the strongest owning neighbour in full and each of the
  others by its alarm.
- A realm the player rules is never alarmed for her. Toward a commune under a new hand
  alarm does not rise.
- War page (council realms): an Alarm line. A neighbour's pane says how far it is alarmed
  by you. Glossary: alarm; encirclement rewritten.
- Measured over 144 worlds: a well-run commune is ringed past a half in 61% of seats
  thirty years in (43% before) and 21% at the century (7%); a patron's in 72% and 49% (49%
  and 28%). Reign lengths on main do not move. The table reads 0 out of band; unplayed
  communes stay ringed late (0.54, was 0.25) and hold 17% of the late map (26%).
- Fixed: a neighbour could declare war on a new hand on the last day of her fifth quiet
  year (the years of grace were counted down before the year's wars were weighed). Found
  by the seat test when history shifted.
- Tests: `tests/alarm.rs`.

## 0.39.0

Landlords and rent: the second slice of ownership (item 301). Engine: the unplayed table
moved and is re-pinned. Saves from 0.38 load, but their history replays differently.

Raven, 1 Dec: "there's no landlords and rent mechanics? not even in capitalist states?"

- **Ground rent** (the engine design thread's rule, `triangles::ground_rent`): under
  capital the estates of the old order are paid for the farms, fuel works and mines they
  still hold: differential rent on land better than the poorest in use, and a twentieth of
  the yield as absolute rent. It comes off capital's surplus, so it is never ploughed back.
- **A class of landlords** under capital (`ClassKind::Landlords`). The trinity formula:
  rent to the landowner, profit to capital. Of the two in a hundred who own, as many are
  landlords as rent was of all the owners drew last year, at most two fifths. Under two in
  a hundred of the owners' table they are no class and are not shown.
- **Books page: "What the owners drew"**: capital's profit not ploughed back, the estates'
  rent, and what the realm's own buildings earned (kept by capital for now: item 326), each
  against all that was made. Classes page: a Landlords card. Glossary: ground rent,
  landlords, what the owners drew.
- **The balance table's band for the lords' unrest** starts at 0.04 on purpose (item 299,
  closed as explained). The table reads 0 figures out of band.
- Three tests that hung on a single world's history read several worlds.
- Measured: capital's seats play as before (Idle 44 to 45 years, Steward 74 to 75 over 144
  worlds). Unplayed capital holds fewer tools a head late (21 to 17 at years 160 to 240):
  what the landlords eat is not built.

## 0.38.0

The peace table: the first slice of war goals and a peace-deal menu (item 311). Engine:
the unplayed table moved and is re-pinned. Saves from 0.37 load, but their history
replays differently.

Raven, 1 Dec: "it seems I can defeat enemies without taking any war goal? not ideal. at
the bare minimum it should humiliate, but better yet a player should be able to make war
end concessions as a peace deal menu, investment rights, annexation, vassalize etc."

- **A peace is a set of concessions** (`war::Deal`), each with a weight: a realm humbled
  (25), reparations (35), the province the terms name (50). They can be asked together.
- **A side can ask what its position commands** (`Sim::position`): a hundred times the
  front as it stands for that side, and a point for every point the other side's will to
  fight has fallen under 60. A province besides needs the front itself half won
  (`LAND_FRONT`), as before: exhaustion buys a humbling and reparations, it does not move
  a border. Measured over 48 worlds: with land weighed against exhaustion too, a seat
  that only makes war gained 19 regions in a first reign, against 8 with this rule.
- **A losing side has something to offer short of land**: to be humbled, to pay, or both.
  It is taken when it weighs what the front has won the other side, less 15. A province
  offered is always taken, as before.
- **Humbled**: the loser's ruling class loses 0.10 of its organisation in every region it
  rules, and the truce holds ten years. A ruling class that cannot hold together is how a
  lost war becomes a change of order.
- **Reparations**: the loser pays the winner twice its own soldiers' pay each year the
  truce holds, by the day, out of its treasury as far as it goes (`Sim::dues`).
- **A side that gives in is always humbled**, besides the province it gives up, and pays
  as well when the winner's position commands all three.
- **The War page has a peace table** in place of the three terms buttons: pick what you
  ask or what you offer, and one button says whether they will sign and everything the
  deal does. Reparations owed either way are listed on the War page.
- **Fixed: the Build page could stop the game.** When a seat ruled no region for a moment
  (between reigns, or after a rising took the last one), the Buildings list threw an
  error, and an error inside a redraw stops the clock. In the game since 0.36.0; found by
  the replay check.
- Kept different, labelled: rulers nobody plays still write to each other and to the
  player only about provinces and white peaces. A subject realm, annexation as a term,
  goals named at the declaration and rights to invest are the next slices of item 311.
- One figure of the table is out of its band, the lords' unrest (0.08 in years 80 to 160):
  item 299, with the engine thread.

## 0.37.1

A war's years are counted by the day. Engine: the unplayed table moved and is re-pinned.

- **Fixed: war exhaustion counted a part of a year as a year.** A war's length was the
  calendar year less the year it was declared in, so a war declared in December was a
  year old on the first of January: its side's will to fight paid six points for a year
  not fought, the Peace League counted it, and "the war has dragged" came up to a year
  early. Raven, 1 Dec: "war exhaustion is counting something smaller than a year as a
  year of war exhaustion". `War.age` is now counted by the day and everything reads it.
- The War page shows a war's length in years and months. The will to fight lists "years at
  war" (this war) apart from "earlier wars not yet slept off".
- A peace is recorded with its length in words ("after 7 months of war").
- Two figures of the table are out of their bands, both the lords' unrest (0.07 in years
  80 to 160, 0.06 in 160 to 240): item 299, as in 0.36 and 0.37. The band is not widened.

## 0.37.0

War costs by its own dynamics, and fixes from Raven's play of 0.36 (1 Dec). Engine: the
unplayed table moved and is re-pinned. Saves from 0.36 load, but their history replays
differently.

- **Declaring war costs nothing**, for the player or any ruler (it cost 80). Raven:
  "declaring war shouldn't cost treasury. war itself should be economically costly by its
  own dynamics." A ruler nobody plays still declares only with a year of soldiers' pay in
  hand.
- **A realm at war is called up.** Over half a year `Region.mobilised` rises to 1 in every
  region of a realm at war, and falls back over a year of peace. At full call-up 3 of every
  hundred working hands are under arms and make nothing (`MOBIL_HANDS`), and the army buys
  arms worth 2 in a hundred of what the region makes (`MOBIL_ARMS`), which raises the price
  of arms and pulls hands to the arsenals. Soldiers' pay is as before.
- **Declare war from the other realm.** Select any region of another realm: its header
  carries Declare war (or says there is no border, a truce holds, or that you are at war
  with it). The War page's buttons are the same button. Declaring lands on the War page.
- **The +1 month button is gone.** Pause and five speeds do what it did.
- **Presses are no longer lost while the clock runs.** The panels are rebuilt when a beat
  brings new figures, and a button replaced between press and release never heard its
  click: at speed 4 nearly every press was lost (7 of 20 heard across speeds 3 and 4; 19 of
  20 now). A redraw waits while a pointer is down.
- **A name that cannot act says why when pressed**, in a note, where it was a dead button.
- **The construction queue says why a site is not moving**: the treasury cannot pay the
  week's bill, or the region is short of tools or ore and the site works at the pace shown.
- **A strike's readout says what it does**: the hands out make nothing in the buildings
  they left. It does not stop building sites.
- **A Bread League names its hunger.** Where most of the hunger is people earning less
  than a living costs and the grain stalls are full, its grievance says so, where it said
  "empty grain stalls" whatever the cause.
- **Terms that name a province always hand one over.** A capital was never named while
  its realm held anything else, so a war fought across a capital's border had no prize:
  a side could give in, or sign "cede a province", and nothing changed hands. Where the
  front is nothing but capitals the capital is now the prize, and its realm moves its
  seat. Terms that name a province are open only while there is one to name.
- Measured over 144 worlds a seat, first reign of a bot that only makes war (Conqueror):
  17 to 19 wars and 7.5 to 9.2 regions gained (5.5 to 8.3 with the price in 0.33). The
  call-up as tuned does not hold a conqueror back; war's pace and balance is item 310.
- **"Call up the reserves"** (the answer when the front gives way) is a second levy: the
  call-up doubles for as long as the war lasts, 6 of every hundred hands under arms and
  the army a quarter stronger (`RESERVES`). It cost unrest by decree and had slipped to
  9% on the bite check; it moves 20% now and by material things only (item 289).
- **Charter of the market towns**: tools +24% (was +14%). It had slipped to the 10% line;
  it moves 16% (the rule of 1 Dec: an option retuned is brought to 15%).
- One figure of the table is out of its band, the lords' unrest (0.06 in years 160 to 240,
  on 6% of the map): item 299, as in 0.36. The band is not widened.

## 0.36.0

The lords' order runs on the contradiction engine (the engine design thread's work,
released here; Raven's choice of 1 Dec: the balance of class power decides). Engine: the
unplayed table moved and is re-pinned. Saves from 0.35 load, but their history replays
differently.

- **When a lords' crisis comes** is decided by the order's contradictions, as capital's
  has been since 0.27: tools the tribute leaves idle, villages in want, or the organised
  villages against the lords and their men, standing at its limit two years running. Not
  by summed strain any more.
- **How it ends is decided by the balance of class power**, after Brenner: the villages'
  organisation and the towns', against the lords' organisation and their armed men.
  - Lords twice as strong **tighten their grip**: tribute up by a twelfth, the villages'
    organisation cut by a quarter, the villages bound closer to the soil, a twentieth of
    the tools let run down. The second serfdom. Bound villages take up fewer new tools,
    so it fetters the forces of production and brings the next crisis nearer.
  - Near even, the lords **give ground**: the tribute is lowered by 15 in 100. And where
    the tools the tribute leaves idle are what stands at its limit, the lords **turn
    landlords** and the order passes to capital: the English road.
  - Where the villages and towns outweigh the lords and are also in want, or the crisis
    condenses, **the order gives way**. So does a tightening on a failing harvest.
- **Rupture risk says which it would be**, with the balance as a figure and how far the
  villages are bound. "The balance of class power" and "bound to the soil" explain
  themselves on hover or tap. The old line of odds is gone for lords: it no longer
  decided anything.
- **What it does to a seat under lords** (the engine thread's bots, 144 worlds, mean
  first reign, old rule in brackets): Steward 98 (88), Conqueror 90, Reform 72 (92),
  Rescue 65 (92), Patron 64 (53), Squeeze 58 (37), Warlord 59 (29), Idle 54 (68), Builder
  46 (53), Sumptuary 33 (49), Levier 11 (30). Crushing now lasts about 58 years and then
  the English road takes it. A seat that levies every good to the hilt starves its
  villages into rising at year 11.
- **The lords' aims are reset to the new pace.** An idle lords' reign now runs 25 years at
  the median (82 before), so the first aim asks for 4.75 times the line you were handed
  (5.75 before) and the second for 7.6 times (8.0). Measured over 144 worlds: an idle
  seat reaches the first aim in 49 of 100 (27 at the old figure, 51 before the change),
  a builder the second in 51 of 100 (14 at the old figure, 38 before).
- **A building's name is the button** (Raven, 1 Dec: "the buttons to build buildings
  shouldn't be hidden ... the name of the building itself should be clickable to assign
  it to construction queue, and the costs can be on tooltip too"). On the Build page,
  click a building's name to queue one level where that trade has least room; hover for
  the cost and where it will go; a note confirms the order and its cost. Works the same
  way, and on a region's own Buildings and Works pages. Opening the row still gives each
  region with +, +5 and −.
- **Works show in the Construction box** (her note: "buildings especially works don't
  show up in queue properly"). Works do not wait in the realm's queue: each region
  raises its own. They were begun from the Build page and then nowhere to be seen. Now
  every work rising in the realm is listed under the building sites with its progress
  and a Halt button, the header counts them, and the box says what was finished last.
- **The world nobody plays**: lords hold 62% of the map in years 0 to 80 (74% before),
  capital 20% (15%), and a Directorate appears before year 80. Orders last 59 years on
  average. One figure is outside its band and is pinned so on purpose: lords' unrest in
  years 80 to 160 reads 0.07 against a floor of 0.10 (item 299, the calm villages, the
  engine thread's to answer). The band was not widened.
- `STRATA_TRIANGLES=capital` (native runs) puts the lords back on strain.

## 0.35.0

Every building has an owner (item 300, the first of five slices of ownership, rent and
landlords). Engine: a record only. Nothing reads it yet, the unplayed table is unchanged
byte for byte, and saves from 0.34 load and replay the same.

Raven: "there's no landlords and rent mechanics? not even in capitalist states? ... we can
just copy victoria there ... when polities pay for buildings they're usually nationalized
buildings, not privatized, yet."

- **Four kinds of owner**, after Victoria 3: the realm, capital, the estates, and those
  who work it. Every level of every building in every region is held by them in shares.
- **An order founds ownership in its own image.** What the usual pace of building puts up
  is the estates' under lords, capital's under capital, the state's under a Directorate,
  the workers' under the councils (and where no order holds).
- **What a treasury pays for is the realm's**: yours, and every other ruler's.
- **A change of order takes only from owners the new order does not suffer.** Councils
  take from capital and the estates; a Directorate takes everything; lords take from
  capital and from those who work. Capital takes nothing from the estates, so capital
  that rises under lords finds the land already owned. Those are the landlords.
- **Old plant wears out of private hands, and new plant is the founding owner's.** As
  trades rise and fall the estates' share under capital shrinks without anyone taking
  anything. Measured over 6 worlds nobody plays, in capitalist regions, the realm /
  capital / the estates hold: 2 / 34 / 64 in year 80, 4 / 54 / 42 in 160, 22 / 58 / 20 in
  240, 43 / 44 / 13 in 300. The realm's large share late on is plant a Directorate had
  taken and capital found standing: nobody sells yet (that is slice four).
- **On the page.** The Build page shows who holds each building across your realm, and a
  region's Buildings page shows it for the region and for each building, yours or
  anyone's. "Held by" explains itself on hover or tap.

## 0.34.0

No cause asks for what you cannot do (item 306), and a new seat's rulers open settled
(item 307). Engine: the unplayed table is unchanged, byte for byte. Saves from 0.33 load.

- **The Lamp Societies want schooling made law.** A lamp society used to ask for a school
  in its region, and the Build page had no schools (works could only be ordered from a
  region's own page). Now, as Victoria 3's education movements do, the lamp societies of
  your realm are one movement that wants a law: the **Common schools act** under capital,
  the **Schools decree** under the Directorate, the **Schools of the commune** under the
  councils. Conceding tables its bill. The law, once carried, begins a school in every
  region of yours that has none and keeps it so, new regions too, each paid month by
  month like any school. Building the school in a chapter's own region still answers
  that chapter. Under the lords nobody asks: there is no law to ask for. In realms nobody
  plays a lamp society is still a local body that wants a school built.
- **Works on the Build page.** "Works of your realm" lists granary, road, port, workshop
  quarter, school and fort, each with its regions under it and a Build button for each.
  A region's own page keeps the same list. Every demand a cause can make was checked
  against what the menus offer: bread, ease, free trade, protection and peace answer to
  the goods rows, the levers and the War page; roads and schools to the Build page;
  charter, hours, rotation and schooling to the Laws page.
- **A rival answer for each order**, after Victoria 3's private schools, because every
  question of law has more than one answer: the **Fee schools act** under capital,
  **Technical institutes** under the Directorate, **Learning at the bench** under the
  councils. No school is built. The trade is taught to those the rulers choose: tools
  rise 16% when it passes and grow 10 in a thousand faster every year it stands, paid
  out of the hands' share (capital, Directorate) or by a stronger cadre (councils). One
  law to a question: passing either strikes the other, and the Lamp Societies are
  answered only by schools.
- **All six laws matter.** By the does-it-bite check: Common schools act 62%, Schools of
  the commune 78%, Schools decree 38% (causes risen); Fee schools act 19%, Technical
  institutes 23%, Learning at the bench 21% (tools).
- **A new seat's ruling class opens settled.** When you take a seat, the ruling class of
  each of your regions opens at the organisation an order of its kind settles at after
  twenty-five years (lords 0.80, capital 0.72, Directorate 0.72, councils 0.89; the
  engine design thread's medians over 16 worlds), unless it is already higher. The world
  is in media res: rulers who have ruled for generations are not caught unorganised in
  year one. Nearly neutral today (144 worlds: lords' Squeeze 38 to 43 years, Rescue 92
  to 87, all else within noise); it matters under the lords' new engine, where a first
  crisis otherwise unseats lords who open at 0.1 to 0.4.

## 0.33.0

Every ruler fights wars by the player's rule (item 28, the fourth slice of every realm
running the player's rules). Engine: the unplayed table moved and is re-pinned (0 figures
outside their bands). Saves from 0.32 load, but their history replays differently.

- **No more conquest at a stroke.** A ruler nobody plays used to take a neighbour's
  province in one roll. Now it declares war with the price of it in hand (80), pays its
  soldiers each year from its own treasury (12, and 6 for each further region), fights a
  quarter weaker when the money runs out, carries its weariness, writes and reads letters,
  gives a province up when its will is spent, and keeps a truce of five years. One war at a
  time of its own making. Rulers weigh war every year now, not once in five, so the
  world's wars no longer all begin in the same year.
- **Their wars are on the map and on the War page.** Sparks fly on every contested border,
  and "Wars elsewhere" lists who is fighting whom and who is ahead. A neighbour at war says
  so under its name.
- **Fronts move about three times faster** (`war::DRIFT` 0.16 to 0.5), for you as for
  them. A side twice as strong reaches a breakthrough in about three years, not nine.
  Found by measurement: at the old pace two rulers wore each other out before any front
  moved, and the world stayed 23 realms of one region for three hundred years.
- **Infamy, after Victoria 3.** A realm gathers one for every province it takes by war and
  sheds one in twenty years. At 2, in each year it is at war, a neighbour at peace may
  join whoever it is fighting: 40 chances in 100, and 40 more for each point above. It is
  the same for you and for everyone. The War page shows yours, what a treaty would add to
  it, and which neighbours are feared. Found by measurement: with faster fronts and no
  league a conquering bot took 18 of 24 regions; with it, 5 to 9 (4 to 5 before this build).
- **A seat taken in the middle of a war starts at peace.** The war the last ruler was
  fighting ends that day with nothing changing hands and a truce of five years, and the
  truces he had signed are yours. His infamy is yours too.
- A ruler nobody plays who is half way to a breakthrough names its price and gets it, as
  you do; one that is ahead takes a white peace only once its own will is at half or the
  war has dragged eight years.
- **The Atelier matters more.** Fine goods gain most from one roof: a craftsman at home
  turns out half what he did, one in an atelier a fifth more (`plant::FINE`). In the
  changed world the Atelier had slipped to 9% on the "does it bite" check; it reads 17%.
- **Kept different, and labelled:** peace is popular only in your realm (unrest -6), and
  only you pay in unrest for sending a good offer back (older direct effects, item 288). A
  conqueror nobody plays remakes what it takes after itself three times in ten; you cannot
  (item 167). Nobody declares on a new hand in her quiet years. Nobody joins a war for
  you: you call them in.
- `STRATA_WARS=old` (native only) restores conquest at a stroke; `STRATA_DRIFT` and
  `STRATA_WARX` are tuning switches.

## 0.32.0

Every ruler lays the player's hand on goods (item 238, the third slice of every realm
running the player's rules). Engine: the unplayed table moved once, for the founding
treasury, and is re-pinned (0 figures outside their bands). Saves from 0.31 load, but
their history replays differently.

- **The favoured good is a subsidy, paid for.** What an order has always pushed (arms
  under the lords, tools under a Directorate, grain where people go short) used to be free
  for every ruler but you. It is now the first step of the same hand you hold, at your
  price, out of that realm's own treasury. An empty treasury pushes nothing.
- **A ruler short of money levies.** With under a season's income in hand a ruler drops
  the subsidy and levies whatever the realm has most of, never bread.
- A realm is founded with 100 in its treasury, as a new hand on a seat is.
- A region you do not rule says what its rulers subsidise or levy.
- **What it changes today: nothing you will see happen on its own.** With the hand and with
  the old free favour the unplayed world is the same to the byte, and in six worlds of 300
  years no ruler was ever short enough to levy. Their treasuries still pay for no army,
  pension or act. The rule is in place for when they do.
- `STRATA_HANDS=off` (native only) restores the free favour.

## 0.31.0

Movements are one body in the engine, in every realm (item 261). Engine: the unplayed table
moved and is re-pinned (0 figures outside their bands). Saves from 0.30 load, but their
history replays differently.

- **Any region of the realm can join a movement.** A cause that wants something only the
  whole realm can give (an easier take, open or shut borders, peace, a law) founds chapters
  in any region of its realm where the same grievance waits, next door or not, from the day
  it has a quarter strength. Before, it spread only to a neighbouring region and only from
  a strike.
- **One ladder.** The strongest chapter steps up as a lone cause would (35 to strike, 70 to
  rise). The rung it reaches is the movement's, and every other chapter then comes out at
  half that strength, a rung at a time. A chapter that has been bought or spent, or whose
  law is before the realm, sits out. So a strike one province began is the realm's within
  the year wherever the grievance is shared, and a chapter you break while the rest are
  out is pulled back out.
- **A ruler's reach thins.** A realm nobody plays answers one strike in two while one or
  two places are out, and about one a year past that. A movement out across a realm cannot
  be put down province by province.
- The Movements page marks each chapter that is "coming out" or "sitting out", and the
  glossary gives the rule. When several chapters step together the record has one line for
  the movement.
- Local wants (bread, a school, a road) are as they were.
- In the unplayed world the largest realm holds 7 to 9 of 24 regions from year 160 (10
  before): a wide realm is harder to hold.
- Bots over 144 worlds keep their odds (an idle hand reaches the first aim in 47 to 59% of
  worlds; a Builder the second in 62 to 71% and the third in 24 to 33% outside the lords).
  Mean first reigns, Idle / Steward / Builder: lords 68 / 87 / 53, capital 39 / 67 / 81,
  Directorate 58 / 92 / 94, councils 44 / 66 / 79. The councils' Steward is down from 78:
  a hand that answers nothing now meets its movements realm-wide.
- 191 of 191 options bite. The Atelier reads 10%, on the line (item 295).

## 0.30.2

Year one is no longer a famine in every world (item 217). Engine: the unplayed table moved
and is re-pinned (0 figures outside their bands). Saves from 0.30.1 load, but their history
replays differently.

- **The world opens with a year behind it.** A new world started with no output reckoned
  and markets that had never traded, so the first year's stalls were stocked out of nothing
  by a division of labour nobody had tried: every seed read hunger 0.55 to 1.0 in year one,
  0.39 of it from empty stalls alone. Now a scratch copy of the world lives one year of work
  and trade before the count begins, and the world keeps what a year leaves standing: what
  was turned out, prices, who works at what, what is in store. The market's part of
  year-one hunger is 0.03 to 0.04.
- What is left is the lords' own leanness, which is history: at the largest quiet seat the
  ruled go about half hungry through the first seven years, with a famine in a bad year.
  The seat screen's words for a seat at the Severance no longer promise a worse first year.
- `STRATA_COLD_START=1` (native only) opens the world as before.
- The lords' bots over 144 worlds are unchanged (Idle 67 years, Steward 89, Builder 51), and
  their aims keep their odds.
- **Cheap luxuries and cheap data act a little sooner and harder.** In the changed world the
  Archive read 9% on the bite check. A good now counts as plentiful when a coin buys a
  seventh more than at par (a quarter more in 0.30.1), and plentiful data adds 1.67 to the
  rulers' propaganda (1.0), which is 0.05 a year off the clarity of the ruled, what the
  state's favour for data takes. Options this thin flip with any
  change to the world; item 295 is the place that is tracked.
- **A forge short of ore or fuel stands nearer to idle.** With a year of trade behind every
  world, ore was seldom short enough for a Mine to change anything (9% on the bite check).
  A forge or arsenal now loses 0.85 of its output for each point it is short of ore or
  fuel, down to 0.15 (0.6 and 0.3 before): it cannot make iron out of what it has not got.
  Buildings on the bite check: Farm 71%, Fuel works 32%, Forge 27%, Weaving mill 20%,
  Arsenal 19%, Archive 16%, Mine 14%, Atelier 13%.

## 0.30.1

A fix against the standing rule that choices act on material things (item 289). Engine: the
unplayed table moved and is re-pinned (0 figures outside their bands). Saves from 0.30.0
load, but their history replays differently.

- **The Atelier and the Archive act through goods actually bought.** In 0.29.0 and 0.30.0 a
  luxury trade housed past the usual gathered the rulers' unity, and a housed data trade
  took from the clarity of the ruled, straight from the buildings standing. That is a push
  on cohesion and clarity with nothing material in between, which the rule forbids. Now the
  route is consumption. The comfortable spend a budget on luxuries and the state a budget
  on data, so where either is cheap more of it is bought and used: plentiful fine goods (a
  coin buying a quarter more than at par) gather the rulers' unity by up to 0.16 a year,
  not under the councils; plentiful data adds up to 1.0 to the rulers' propaganda, which is
  what wears at the clarity of the ruled. An atelier or an archive does this by making its
  good cheap, and so does trade, or a subsidy, in any realm.
- Both still bite thinly (Atelier 11%, Archive 12%): item 295 stays open.
- **"Call up the reserves" calls up more.** Under the lords, when the front is giving way,
  the call-up now adds 0.30 to the levy (0.12) and takes 2% of the people from their work
  (1%). Read over sixteen worlds it had moved the army by only 9%.

## 0.30.0

The ruled organise as they are gathered. Milestone M4, item 296 (from the rotors audit).
Engine: the unplayed balance table moved on purpose and is re-pinned (0 figures outside
their bands). Saves from 0.29 load, but their history replays differently.

- **Organisation reads how many are gathered in works.** Until now how fast the ruled could
  organise was a constant of the order. Now the order sets the base and the share of working
  hands with room in a building scales it: half housed (the usual pace) is the old rate
  exactly, every trade housed a quarter faster, none housed a quarter slower. It holds in
  every realm, for whoever built. The Who works how panel already said so; before this only
  a union made it true.
- **What unions, sects and councils add tapers as organisation fills**, like every other
  gain. The flat bonus had pinned the commoners under the councils at the ceiling (0.99 in
  every era of the table); they now stand near 0.80, and capital's workers at 0.45 to 0.57
  where they stood at 0.46 to 0.63.
- **What it does to the world, said plainly.** With the commoners no longer at the ceiling,
  a cadre turning the councils into a Directorate is a live danger (its weight among the
  ways a crisis can end rises about twentyfold). In the unplayed world the councils hold 21
  to 22% of the map after year 160 (26 to 27%) and the Directorate 39 to 49% (36 to 42%).
  At twice the strength of gathering one realm came to hold more than half the map by year
  300, which is why it is a quarter and not a half.
- **The Archive no longer takes from the organisation of the ruled** (it did for one build,
  0.29.0). Fully built, that outweighed what gathering adds six to one: a ruler who built
  everything faced a less organised class, and a builder under capital outlasted a steward
  by twelve years. An archive still dims what the ruled see (clarity, 0.05 a year).
- Bots, 144 worlds, mean first reign: capital Idle 45, Steward 71, Builder 76; councils 44,
  78, 71; Directorate 61, 90, 96. The Directorate's second and third aims moved to 2.55 and
  3.35 by the usual odds rule; the others keep their odds.
- Capital's crises come 9.1 years apart.
- Tests: the hiring test asks the first year over several seats; the test that buildings
  outlast their order tries more seats.

## 0.29.0

Investment follows sales, from the engine design thread. Engine core: the unplayed balance
table moved on purpose and is re-pinned (0 figures outside their bands). Saves from 0.28
load, but their history replays differently.

- **Capital's owners plough back only the profit they sold goods for.** Goods made and left
  in the warehouses are surplus not realised (Marx, Capital II ch. 21); they pile up toward
  an overproduction crash. Capital now has two roads to crisis, rising wages squeezing
  profit and goods nobody can buy, and the gaps between crashes vary with what was built.
  `STRATA_SALES=off` (native only) restores the old rule for comparison.
- Measured by the engine thread: a capital crisis every 9.6 years; of the crises counted,
  2,884 broke on the profit squeeze, 397 on class power and 339 on overproduction (9 before);
  gaps between crashes run 7, 8 and 15 years at the 10th, 50th and 90th percentile. The
  warning in Rupture risk comes three years ahead and 83% of warnings come true within four.
- **The Atelier and the Archive do what their cards say.** With unsold luxuries no longer
  ploughed back, more ateliers changed no outcome by a tenth (9.5%); a lower price and the
  warehouses were tried and moved nothing, because only the comfortable buy fine goods and
  they buy only so much. Now a luxury trade housed past the usual gathers the rulers' unity
  as the state's favour for luxuries does (the same 0.16 a year; not under the councils), and
  a data trade housed past the usual takes from the clarity and organisation of the ruled as
  the state's favour for data does (0.05 and 0.02 a year). Both act through buildings that
  stand, in every realm.
- Bots, capital, 144 worlds, mean first reign against 0.28.0 (engine thread, before the two
  buildings changed): Idle 37 (40), Steward 63 (68), Builder 66 (74).
- **The "every option bites" check samples sixteen worlds, not eight.** With capital's idle
  games shorter it was down to 16 forks under capital, and buildings read anywhere from 8 to
  28% between one build and the next. Over sixteen worlds (36 forks) every building passes:
  Farm 61%, Fuel works 25, Mine 12, Weaving mill 16, Forge 21, Arsenal 29, Atelier 17,
  Archive 14. The test takes about five minutes.
- Tests: the test that building-born causes arise in other realms asks six worlds over three
  centuries.

## 0.28.0

Every ruler keeps a treasury, and building has a price that matters. Milestone M4, item 291
(second half, first slice) and item 297. Engine: the unplayed balance table moved on purpose
and is re-pinned (0 figures outside their bands). Saves from 0.27 load, but their history
replays differently.

- **Every realm has a treasury**, in the same units as yours, fed by the same take, leaking
  above the same reserve. Until now yours was the only one in the world.
- **Other rulers pay for their works** out of it, and **order buildings**: about one look a
  year, for whatever the realm is shortest of or pays most for, leaning toward what their
  order has always wanted and toward bread where people go hungry. Their sites are paid by
  the month and raised by the same rule yours are.
- **A stand-in, said plainly:** other rulers build out of about a thirtieth of what they
  take in. They have no army, pension or act to pay for yet, so without that their
  treasuries would build out the whole map in two generations. It goes when they carry
  those costs.
- **A level of building costs three times what it did**, for you and for everyone. A level
  used to cost 2 to 9 in all against an income of 30 to 170 a year, so money never limited
  a builder. At ten times, building under capital stopped paying; at three times every
  building option still changes an outcome by a tenth or more (191 of 191).
- **Taking a seat** hands you whatever the realm's ruler already had on order.
- **The page:** a region you do not rule shows what its rulers' treasury holds and what
  they have on order there.
- **Aims** moved by the usual odds rule, now read over 144 worlds: capital's first to 1.4;
  the Directorate's to 1.2, 2.25, 3.0; the councils' to 1.06, 1.65, 2.3.
- Seen and left for later slices: lords almost never build (they are seldom short of what a
  building makes) and their treasuries pile up; other rulers have no levers, levies, laws or
  war chest yet.
- Tests: the count of levels past the usual equals what rulers ordered; the grace test asks
  whose a province was when the year opened; the hiring test asks of the unwaged.

## 0.27.1

A warning before capital's crashes. Page and a reading added to the engine; the world does
not move (the unplayed table is byte for byte the 0.27.0 one), and saves from 0.27.0 play on.

- **Rupture risk now says when capital's profit squeeze is on its way.** In 0.27.0 the
  squeeze went from nothing to its limit inside a year, so the box gave one year's notice.
  The engine now reads hiring and wages forward two years (from the engine design thread),
  and the box says "heading for its limit" and turns Tense about three years before a
  crash. Nine such warnings in ten come true within four years.
- Only that one forecast is shown. The other contradictions have no model of where they are
  going yet, only this year's reading, and the box does not pretend otherwise.
- A slump your order rides out still does not stop the clock: it comes as a letter.

## 0.27.0

The contradiction engine's first layer switches in, from the engine design thread. Engine
core: the unplayed balance table moved on purpose and is re-pinned (0 figures outside their
bands). Saves from 0.26 load, but their history replays differently.

- **Capital's crises now come from its contradictions**, not from summed strain. A crisis
  breaks when one of capital's antagonisms has stood at its limit for two years: goods
  unsold and hands the plant will not hire; profit too thin to replace worn plant, or
  workers below the bread line; or the organised, clear-sighted class against the owners
  and the state. The chronicle names which. How a crisis ends is unchanged, and capital
  keeps its seven years to rebuild between crashes.
- **Rupture risk under capital shows what decides.** The box used to list what fed strain
  (debt, squeezed profit, unsold goods, anger). It now lists how near each of the three
  contradictions stands to its limit, and says when one is standing there. Debt alone no
  longer brings a crash. The glossary on strain and on unsold goods says the same.
- **A patient builder meets capital's own crises** (item 294, closed). Mean first reign over
  48 worlds: Builder 63 years (was 92), Steward 64 (75), Sumptuary 60 (93), Patron 59 (95),
  Idle 38 (43). The builder now stands where the steward does, and a builder's line peaks at
  a third to a half of what it did.
- **Capital's aims moved to keep their odds**: 1.5, 5 and 11.5 times the starting line (were
  2, 5 and 28), about where they stood before 0.25.
- The world this makes: capital crashes about every ten and a half years (Marx's decennial
  cycle; it was fourteen). Under capital the median region is calmer and better fed between
  crashes (unrest 0.17 to 0.25, hunger 0.06 to 0.17) and holds half the tools a head, because
  each crash wrecks plant. The median world ends with 204,000 people (153,000).
- To watch: a ruler under capital who levies hard now falls in 32 years on average (67).
- `STRATA_TRIANGLES=none` restores the strain rule for comparison (native runs only).
- Still on the old rule, and labelled so: lords, councils and the Directorate break from
  summed strain as before. They switch one at a time, lords next. The flat organisation
  bonus from unions and councils is not yet tapered (item 296): it needs organisation to
  read how many are gathered in works first.
- Gates: tests, 48 checksums, the table in band, every option bites, four saves replay.

## 0.26.0

Milestone M4 "The world's economy", first piece (item 291): one set of rules for your realm
and everyone else's. Engine core: the unplayed balance table moved on purpose and is
re-pinned (0 figures outside their bands). Saves from 0.25 load, but their history replays
differently.

- **Every realm's buildings are counted**, level by level, from year one. Since 0.12 only the
  player's were: the rest of the world was taken as half housed, and nothing built there
  could be struck, taken or lost.
- **A strike empties buildings everywhere.** It used to cost output only in your realm. In a
  world nobody plays, the buildings now turn out one to four parts in a hundred less.
- **The usual pace follows its trade down as well as up.** Until now a trade kept the most the
  usual pace had ever given it, so as hands moved between trades the room piled up for
  nothing. This was the hidden reason a counted realm was richer: with every region on the
  old rule, there was room for 68 hands in 100 after twenty years and for more people than
  there were after 160, capital held 80% of the map where it should hold half, and hunger
  under it fell to 3%. Your own realm had been getting that bonus without ordering a thing.
- **What a ruler orders stands whatever the trade does**, through a change of order and
  through a conquest. A region you take keeps what was ordered there; a region you lose
  takes your buildings with it. (Before, a region was counted afresh when it came to you.)
- **Capital's rulers pay the same pension you do** when they buy a cause's leader: no leader
  for a year, no climbing for a year and a half. They had been on the old eight months.
- **The Directorate's aims moved to keep their odds** (1.15, 2.0 and 3.3 times the starting
  line; were 1.25, 2.2, 3.4). Its line had gained most from room piling up unordered, and
  now climbs half as fast for a ruler who does nothing.
- The world this makes, against 0.25: capital holds on longer late (38% of the map in years
  160 to 240 where it held 31%, 27% after 240 where it held 18%), more realms survive to year
  160 (15 where there were 10), and the median world ends with 153,000 people (144,000).
- For the bots, first reigns hold within a few years under capital and the councils. Under
  the lords a ruler who levies hard now falls much sooner (29 years where it was 48) and one
  who rescues lasts longer (90 where it was 70).
- Still a stand-in, and labelled so on the page: **only you order buildings, lay levies, pass
  laws and pay for works from a treasury.** Other rulers keep to the usual pace, favour one
  good, and answer causes by a fixed habit of their order. Giving them the same verbs is the
  second half of item 291.
- `STRATA_SEAT_ONLY=1` brings back the old rule for comparison (native runs only). With it
  the table is byte for byte the one pinned at 0.25.0.
- Four tests asked what happened in one world's history and broke when history moved. They
  now ask the rule itself, over several worlds.
- Gates: tests, 48 checksums, the table in band, every option bites, four saves replay.

## 0.25.0

Capital's base, from the contradiction-engine thread. Engine core: the unplayed balance
table moved on purpose and is re-pinned (0 figures outside their bands). Saves from 0.24
load, but their history replays differently.

- **Capital now runs on Marx's accounts.** Owners invest out of surplus as profit allows,
  and plant per head raises the capital-output ratio, so the rate of profit falls as plant
  grows. Surplus that is neither ploughed back nor eaten piles up as unsold goods.
- **"Enough" under capital is the working class's own custom**: what it has lived on over a
  generation, at today's prices. Below 0.85 of that a household is in want. Labour power has
  a value only where it is sold, so the other orders keep their old line.
- **A crisis writes capital down** on the owners' books until what survives pays again, and
  the books recover as new plant replaces old.
- **A pension buys more time** (retuned so it still bites on the new base): a cause whose
  leader takes one has no leader for a year and cannot climb for a year and a half. Before,
  it was eight months without a leader, and under capital that had come to move risings 4%.
- **Capital's aims moved to keep their odds.** A builder's line under capital now rises about
  twentyfold in a reign where it rose sixfold, so the first aim is twice the starting line
  (was 1.5 times) and the third 28 times (was 12). The second stays at five.
- `STRATA_KEEN=1` brings back the old rules for comparison (native runs only). With it the
  table is byte for byte the old one.
- Known and not yet answered: a patient ruler under capital is now very safe. The bots that
  build, favour the towns or tax luxuries last 90 to 94 of 100 years on average (66 to 80
  before), while the ones that squeeze or drift fare as badly as ever. Success there does not
  yet breed its own threats (item 294). Five options under capital bite by only 10 to 12%
  (item 295).
- Still a stand-in: the five contradiction triangles are read each year and act on nothing.
  Crises come from summed strain, as before.
- Gates: tests, 48 checksums, the table in band, every option bites, four saves replay.
  The pinned table now lives in the repository (`tools/table-pinned.txt`): an unplayed
  change must leave `cargo run --release --example table` byte for byte equal to it.

## 0.24.1

Item 292, settled by the standing rule "when in doubt, copy Victoria 3".

- **A realm that gives in with one region left is annexed**, yours included. In 0.24.0 such a
  realm fought on until the front decided. Letters are as they were: none names a last region.
- **The clock stops to warn you** when your will to fight is at 20 or less and your last
  region is at stake. The War page says under each will what zero would cost that side.

## 0.24.0

The balance pass that closes milestone M2 "Windows and events" (Raven's choice, 1 Dec:
"Balance pass, then I play"). Engine and page; a game saved in a war on 0.23 may play on
differently.

- **A side whose will to fight reaches zero gives in** (item 277), after Victoria 3's
  capitulation. The province the terms name passes to the other side and the war ends,
  without anyone being asked. This holds for your realm as for the enemy's. If both reach
  zero together, both armies go home. A side down to its last region has nothing to give in
  with and fights until the front decides, so a realm still dies only at the front.
- **No letter names a side's last region.** In 0.21 an exhausted realm of one region would
  offer itself up with the front at +20. That is what had made conquest easier: the bot that
  takes every prize is back to what it took in 0.20 (lords 4.4 regions against 4.5, capital
  4.3 against 3.7, the Directorate 5.9 against 6.4, councils 5.6 against 5.2). The bot that
  never makes peace now loses provinces to its own spent will.
- **The War page says what zero means** under each side's will, and warns once, as a notice,
  when yours is at 20 or less and a province is at stake.
- **A side giving in stops the clock** with a card of its own ("Your realm gives in", "The
  enemy gives in", "Both armies go home") that tells that war's story. The card for a war
  that begins now tells the story of the right neighbour when two are in the news at once.
- **Upkeep is spelled out** (item 278): 12 a year, and 6 for each further region under your
  flag. Regions that fly your flag but keep another order raise soldiers too, so they count
  here though the Regions figure leaves them out.
- Gates: tests, 48 checksums, the unplayed table byte-identical, every option bites.

What M2 serves of the design goals: controls and questions now live in windows where the
thing is (event windows from the brewing boxes, a window for each law, class, movement and
war); buttons say what they cost and how likely they are to work; choices added since 1 Dec
act on material things only. What it does not serve yet, and where that waits: movements are
one cause to a region in the engine (item 261, M4); other realms still run older rules than
yours (item 291, first piece of M4); choices shipped before the rule still push mood directly
(item 288, M4); crises still come from summed strain, not from the contradiction triangles
(the engine design thread). Open in M2 and not done: the ruler's window (item 122, needs a
design call), more choices that can fail (287), items 256, 274, and 200 (waits for M3).

## 0.23.0

Milestone M2 "Windows and events", slice 6: movements (item 261, the page half). Page only:
no rule of the engine changed.

- **The Causes page is the Movements page**, after Victoria 3. A cause whose demand is on
  the whole realm (an easier take, open or shut borders, peace, a law) is shown as one
  movement: its support as a share of everyone you rule, how many chapters stand at each
  rung, the classes behind it, what it wants, and a row for each chapter.
- **One answer for the whole movement.** Conceding was already an act of the whole realm and
  is now offered once. Pensions and soldiers go to every chapter at a press, each chapter
  with its own odds, and the outcome is told in one line and written into each chapter's
  story. A chapter still opens its own window to be dealt with alone.
- **A cause that wants a local thing stays local**: grain, a school, a road.
- Not yet true, and moved to the world economy milestone: in the engine a chapter is still a
  cause in one region. It spreads only to a neighbouring region where the same grievance
  waits, and each chapter climbs on its own. Changing that changes every realm, so it goes
  with the work that puts every realm on the same rules.

## 0.22.1

Raven ruled on 1 Dec (1:00 AM PT) that choices act on material things and add no new
direct mood effects. 0.22.0 went out the same minute with two, so they are taken back out.

- **A failed repression no longer adds unrest, clarity or organisation by itself.** The
  cause gains 10 strength and climbs a rung, as before, and a fifth of the arms kept in the
  region are lost. The mood follows from the strike or rising that results.
- **A refused pension no longer adds clarity.** The cause gains 5 strength and the two-year
  wait stands.
- Effects that were in the game before the ruling are untouched (a repression that works
  still adds unrest +4 and clarity; a peace sent back by a weary realm still adds unrest +3).
  They are listed as item 288 to be redone on material ground.

## 0.22.0

Milestone M2 "Windows and events", slice 5: choices that can fail (item 273). Raven chose
what a risky choice rolls against: "the realm's own figures". The engine changed, so games
saved before 0.22 may not load.

- **Repressing a cause can fail.** The chance is the armed force kept in that region (the
  armed-men lever, a militia) against the crowd (the cause's strength and how organised its
  class is), less for a strike, less again for a rising, and less when soldiers are unpaid.
  When it fails the soldiers give way: the cause gains 10 strength and climbs a rung, and
  the unrest of blood spilt comes either way.
- **A pension can be refused.** A leader with a strong cause behind him, among people who see
  clearly who rules, may read the offer out in the hall. Then nothing is spent, the cause
  gains 5 strength and nobody there will hear of a pension for two years. An adventurer
  always takes the money. A zealot never does, as before.
- **Each button shows its odds and both outcomes** ("about 62 in 100: ..." in green, "about
  38 in 100: ..." in red), and a "?" beside the answers says what moves them. The outcome
  is told at once and written into the cause's story.
- Conceding is unchanged: it always does what it says.
- Measured over 72 worlds: repression works about 53 times in 100 (36 to 74 for most
  causes), a pension for a movement's leader about 62 (52 to 87).
- The bite check caught the first cut: with a pension refused half the time and never
  offered again, "always buy off" moved risings by 5% (it was 32% when certain). A refusal
  is now a two-year wait and the odds are a little better: it moves them 15%.
- `ONLY=<text> cargo run --release --example bite` tries only the options whose name holds
  that text; `cargo run --release --example odds` prints how the odds spread.

## 0.21.0

Milestone M2 "Windows and events", slice 4: the War page (items 265 and 34). The engine
changed, so games saved before 0.21 may not load.

- **Each side has a will to fight**, 0 to 100, after Victoria 3's war support. It starts at
  100 and loses 6 for every year of war carried, up to 30 for a front going badly, 15 for each
  province lost, up to 40 for unrest at home and 20 when soldiers go unpaid. The War page
  shows both sides side by side with every cause and its points, and the dead at the front.
- **Every term names its province.** "Peace, and take Mati Reach", "Sue for peace, cede
  Linir", with the people who would change hands. A term that is closed says what would open
  it: where the front must stand, or the year a white peace will be signed.
- **The other side writes when it runs low** (item 34). At a will of 50 or less it offers a
  peace with nothing changing hands; at 25 or less, with the front against it, it offers a
  province before the line has broken. A side that is breaking your front names its price.
  A letter stops the clock, opens the war's window and stands for a year.
- **Sending a peace back has a price.** A realm that has carried two years of war or more
  takes unrest +3 when it refuses, or lets lapse, an offer of a white peace or a province.
  A demand refused costs nothing more. After any answer they wait three years to write again.
- **A war's event window is the war.** The front, both wills, the letter and the terms are
  all there, and peace can be made from it.
- The ticker's war cost is the real upkeep (it read 12 whatever the realm's size).
- Bots that make war now take what an exhausted enemy offers. Over 48 seeds the conquering
  bots end a run with about one more region than before; every other bot is unchanged.

## 0.20.0

Milestone M2 "Windows and events", slice 3. Page only: no rule of the engine changed.

- **The Classes page shows a card for each class** (item 263), after Victoria 3's population
  panel, uppermost first. Each card has a face for the class, how many they are and their
  share of the realm, what a head of them lives on set against the realm's mean, clarity and
  organisation, a bar for how the class leans, and its weight on a bill.
- **Each card names the laws that class is for and against.** A law opens its window from the
  card, and a dot marks one in force.
- **Each card names the causes that class has afoot**, with the rung each has reached. A cause
  opens its event window from the card.

## 0.19.0

Milestone M2 "Windows and events", slice 2: laws (item 264). The engine changed, so games
saved before 0.19 may not load.

- **Laws answer standing questions, one law to a question.** As in Victoria 3, every order
  has a few questions it answers one way or another: for the lords, land and labour, towns and
  trade, arms and justice; under capital, the working day, association, the vote; for a
  Directorate, courts and police, the plant, the cadre's share; for the councils, delegates,
  the working week, the plan. Where no law is in force custom rules and nothing binds your
  hand. Carry a rival and the law in force on that question is struck the same day, with all
  that a repeal undoes.
- **Eleven new laws**, so every question has rival answers: Staple right, Peace of the realm
  and Right of the sword for the lords; Right to combine and Votes for property under capital;
  One-man management, Closed list and Levelled pay for a Directorate; Shock brigades, Open
  books and The plan is law for the councils. Each holds a lever of yours for as long as it
  stands. All eleven pass the "does it bite" check (191 of 191 options now).
- **The Laws page lists the questions**, each with what is in force and its rival answers in a
  row: the kind of law, what it would hold, and whether it would pass without a push.
- **A law opens as a window**: what it holds while it stands, what it does again each year,
  what it does the day it passes, which law it would strike, who is for it and with what
  weight, and the other answers to the same question. The bill is tabled, pushed and
  withdrawn from the window.
- The bill on the table keeps its place at the top of the page, and says which law it would
  strike.

## 0.18.0

Milestone M2 "Windows and events", slice 1. Page only: no rule of the engine changed.

- **A box under What is brewing opens as an event window** (items 257 and 211), as an event
  does in Crusader Kings. It names the trouble and the place, shows the face behind it, a
  line for how long you have (a cause's next rung, a province's yearly chance of breaking, a
  neighbour's strength against yours), the story so far with its years, and what you can do.
  The clock stops while it is open and goes on when you close it. The place is selected on
  the map.
- **What you can do is only what bears on that trouble**, and every choice shows its price,
  its rest time and both of its edges in colour. A cause's window holds its three answers. A
  strained province offers hearing petitions, a garrison, grain if it is hungry, and the
  levers that feed the strain. A neighbour in arms leads to the arsenal, the armed men and
  the War tab. What you do in a window is written into its story.
- **The Rupture risk box has a button**, "What can be done", that opens the capital's window.
  Before, it told you the danger and offered nothing.
- **A letter about something coming opens its window** when you press it.
- **There is no Decisions tab** (item 260). Decisions are offered in the window of the
  trouble they bear on, and all of them in the hunger and unrest windows, which are always
  one press away in the top bar. Works that add land or tools are on the Build page, as
  Projects.
- Not in this slice: choices that can fail, with their odds shown (item 257's "not even
  always guaranteed to work out", and item 258). That needs a rule in the engine and an
  answer on how rolls and leaders fit; it is the next thing asked.

## 0.17.1

- Every page of the Region tab is headed by the region's name, its ruling order and who holds
  it (item 201), so a neighbour's keep no longer reads as your own.
- Not shipped, and why: duties on single goods (item 253) were built in the engine and
  measured before any buttons were drawn. All 32 settings moved every outcome by 0 to 1%,
  against the 10% every option must reach. Foreign trade is too small a share of any good for
  a duty on one to matter yet. The rule is out again; it returns with the goods tuning in
  milestone M4.

## 0.17.0

Milestone M1, slice 2. Page only: no rule of the engine changed.

- **There is no Levers tab** (item 251). Each lever sits on the page of the thing it moves:
  investment with Build, the take with Books, hours, quotas, wages and shares with Classes,
  armed men with Causes. Alerts and windows that sent you to the Levers tab now name the
  lever and take you to it.
- **Every contradiction on the Overview leads to its control** (item 259): hunger and unrest
  open their windows, strain and unsold goods go to the lever that feeds them, caste to
  Equality, encirclement to War, clarity and organisation to Classes and Causes.
- **The strip under a lever is a forecast** (item 252): each setting is coloured by what it
  is forecast to do against leaving the lever as it is. Green is a better line with no more
  unrest, red is worse on both or the order falling, yellow is a trade of one for the other.

## 0.16.0

Milestone M1, "Controls in context", slice 1. From here work is named by milestone and item
number (see docs/PROCESS.md); storms are retired. Page only: no rule of the engine changed.

- **The Build page is a buildings list** (item 250). One row for each building with every
  level of it in the realm; open a row for its regions, each with − (strike the newest
  order), + and +5. The wide table of numbers with a scroll bar under it is gone.
- **Levy and aid are set on each good's own row** in the realm's Market (items 255, 253 in
  part). The last column shows the state's hand on that good; press it for the five settings,
  what each brings in or costs a year, and what the good is for. The separate list under the
  table is gone.
- **Every answer to a cause shows its price and what follows** (item 262), in green and red.
  What is listed is what the engine does: none of it is a roll.
- **Standing paragraphs are folded into a ? beside each heading** (item 249): hover or tap
  for the words. Good and bad are green and red.
- **Borders**: the "as above" button is gone (item 254). Each border shows open, tariff and
  closed; one set the same as the general stance follows it again. What each stance does is
  under its button.
- **No promise of safe years** (item 267). The quiet years are unchanged; the page no longer
  counts them down or says nothing can break.
- Fixed: the glossary said a tariff halves trade. It lets about a third through.

## 0.15.1

Storm 3b, balance and polish pass.

- **A lord counts what he built.** The lords' line was their treasury alone, so every mill
  and road was a loss on the day it was paid for and the reign that did nothing scored
  best. Their line is now their estate: what the halls hold in store, and what stands of
  the buildings and works raised from it (stone wears at 3% a year, grain rots at 5%). The
  lords' aims are reset to 5.75, 8 and 12 times.
- **Under capital a levy on luxuries is no longer free.** Owners taxed at the table plough
  less back into new plant: the levy still calms the streets and loosens the owners' grip,
  and now costs up to a third of investment.
- The bot playtest can run past a hundred years (`YEARS=200`).

## 0.15.0

Storm 3b "Buildings and jobs", slice 4: politics that follow what you built. Old saves do
not load.

- **Success breeds its own threats.** Build a region past the usual half and the people you
  gathered organise around a law. Under the lords the grown towns want their Charter. Under
  capital the hands under your roofs want the Ten-hour day (the Thaw under a Directorate).
  Under the councils a grown planning office meets a league that wants the Rotation of
  delegates.
- **They want a law, not a favour.** Conceding to one of these puts its bill on the table.
  While the bill stands the cause waits and pushes it along; once the law is in force the
  grievance is gone for good.
- **A strike empties buildings.** A strike over bread, the take, a war or one of these laws
  takes up to 20% of the hands out of your buildings, and a rising up to 45%. The region's
  Buildings page says so.
- **The classes you swell count for more.** When a bill is weighed, the middle counts by
  its size: doubled towns or small owners count double.
- The councils' second and third aims are now 2.0 and 2.6 times the line (were 1.8 and 2.3).
- The forecast under each law on the Laws page now counts the causes behind it.

## 0.14.0

Storm 3b "Buildings and jobs", slice 3: the books. Old saves do not load.

- **A Books page.** Your realm has a page for its treasury: what came in and what went out,
  heading by heading, last year and this year so far, and what is already promised (the
  buildings on order, and a year of your levies and subsidies at today's prices).
- **The state's hand on each good.** On the Market page every good has five settings, from
  a hard levy through leaving it alone to a heavy subsidy. A subsidy is paid from the
  treasury and draws hands to the trade: the realm gets what that good is for (grain feeds,
  cloth calms, tools and ore raise what the works turn out, arms close the rulers' ranks,
  luxuries tighten their grip, data watches the ruled). A levy takes a share of what is
  made out of your own stalls and sells it: money for the treasury, and the opposite for
  the realm.
- **This replaces the priority good.** One free favoured good is gone; you can now push
  several goods at once, and pay for it, or squeeze several, and live with it.
- **Under the councils** comforts are everyone's: a levy on luxuries keeps the cadre from
  hardening into a caste, and everyone feels the austerity.
- A subsidy the treasury cannot pay is not paid.

## 0.13.0

Storm 3b "Buildings and jobs", slice 2: jobs by class. Old saves do not load.

- **What you build decides who your people are.** Half of every trade housed is the usual
  world; build past it and the classes shift. Under capital, those working on their own
  account become wage hands (down to a quarter of their usual number, fully built). Under
  the lords, built-up trades other than farming are towns, and towns are traders: more of
  them, taking more. Under the councils and the Directorate, plant needs offices, and the
  cadre grows by up to half.
- **Empty room hires.** Buildings standing short of hands take on the unwaged.
- **A roof organises.** People gathered in buildings organise faster than people scattered
  in cottages. What a ruler builds also builds the people who will one day answer her.
- **On the page.** The Buildings page has a "Who works how" part: how many hands in a
  hundred have room, each class against its usual size, and how many buildings stand short
  of hands. Each building says how many work in it and under what relation, and how many
  still work the trade outside.
- **Fixed: buildings vanished when the order changed.** A coup or a revolution at your seat
  threw away every level you had ordered. Buildings now outlast the order that raised them.
- **Aims.** With offices and towns to feed, a line climbs about a tenth slower when you
  build. The Directorate's third aim is now 3.4 times the line it was handed (was 4), the
  councils' second 1.8 (was 1.5, which nine builders in ten reached).

## 0.12.0

Storm 3b "Buildings and jobs", slice 1: buildings. Old saves do not load.

- **Buildings.** Every good has a building: farm, fuel works, mine, weaving mill, forge,
  arsenal, atelier, archive. A level gives room to 100 hands, and hands with room in a
  building turn out more than twice what they do working at home. Copied from Victoria 3.
- **A construction queue.** Order levels from a region's new Buildings page; they join your
  realm's queue on the new Build page, where builders work two sites at a time. A site is
  paid for by the week and eats tools, ore and fuel. Orders can be moved to the front or
  struck.
- **What you build decides what your realm makes.** People move toward buildings with room,
  past what the market alone would ask for. Arsenals arm the army better, forges speed up
  the growth of tools, farms answer hunger (the hunger window now has a button for it).
- **Nothing is taken from a seat that does not build.** Your people keep half of every
  trade housed by themselves, as they do everywhere else. What you order goes beyond that.
- **Aims reset.** With buildings a line can rise half again as fast, so the second and
  third aims of a reign are higher: capital 5 and 12 times the line it was handed, the
  Directorate 2.2 and 4, the councils 1.5 and 2.3. The lords' are unchanged: their
  building is paid out of the hoard that is their line.
- Buildings are counted only in the realm you rule. Other realms build at the usual pace
  and no faster; that waits for the storm's balance pass.

## 0.11.0

Raven's first notes on 0.10.1: room to learn at the start, and a tap on a figure that lands
on that figure.

- **A new hand on the seat.** The first five years after you take a seat are quiet. Every
  cause in the realm stands down to a petition and none rises, nothing that would break in
  your realm breaks, no purge or march begins, no neighbour declares war on you or tightens
  its ring, and questions come at a quarter of their usual
  rate. Under capital the wage cycle turns at a quarter speed, so the lean stretch that used
  to arrive in year three or four arrives after the quiet years, seen coming. Strain keeps building underneath, and when the years are up it all resumes, with a
  notice. An order overturned later gets no such grace. The Realm overview counts the years
  down.
- **How hard a seat is, said where you choose it.** The seat screen now puts the reading
  right under the realm's name: a calm seat (a good place to learn), a tense seat, or a seat
  on the edge (a hard campaign), measured over the whole realm with its causes and wars. The
  realm offered first is a calm one where the world has one. A seat at the Severance is
  called untried, since nothing has been lived there yet to read.
- **A window on hunger and on unrest.** A tap or click anywhere on either figure in the top
  row opens a window: what makes the figure, in points; where it is worst; what is going on
  that bears on it (causes, a question waiting, a province near rising, a bill, grain in
  store); and what you can do, with buttons that send grain, hear petitions or garrison the
  worst region, or take you to the levers, causes, laws, market or region. The clock stops
  while it is open and goes on when you close it. On the other figures a tap on the number
  now opens the same tooltip as a tap on the label.
- The bot readout (`AIMS=1`) also prints what the line gained for each year of the reign.
- Old saves load with the usual notice that the engine has changed.

## 0.10.1

The balance and polish pass that closes the Consequence storm.

- **A decree is not a law carried.** Measured over 192 worlds, the wartime ban on strikes
  was giving capital at war nine more years of rule, which made war nearly free. A law in
  force keeps working every year; a law that came by decree now does its work the day it is
  signed and binds the levers, but year on year it only teaches and angers the ruled. War
  costs capital about thirteen years of a first reign again, and the Directorate about
  fifteen. The Laws page marks such a law "in force by decree" and says so.
- **Strikes the ban cannot reach.** A long war under the ban brings a strike nobody called,
  and a new question about it. Lifting the ban after the war gives the unions back their
  footing. A decree no longer counts as a law enacted in a reign's record.
- **The Directorate's Security lever** was measured over 48 worlds and left as it is: the
  top setting buys about twelve more years of rule and doubles hunger, and unrest shown
  rises by fifteen points because the hungry outnumber the frightened. Its help text now
  says so, and the unrest tooltip shows both terms.
- The hunger tooltip also shows shortage or relief since the year turned.
- `cargo run --release --example sweep <mode> <lever> [worlds]` runs one lever through its
  five settings across worlds.

## 0.10.0

Third slice of the Consequence storm: a reason to play a reign, and figures that say what
moves them.

- **Aims.** Each reign has three aims, each a multiple of the line it was handed: a good
  reign, a great reign, an age of its own. They sit under the line's chart with how far there
  is to go, and the next one is drawn on the chart when it is within reach. Reaching one is
  written into the chronicle. The levels are set from the bots: doing nothing reaches the
  first in about half of worlds, a steward the second in about half.
- **Legacy.** History keeps a ledger with two sides. The rulers' account: years ruled, aims
  reached, works finished, laws enacted, regions gained. The toll on the ruled: every year's
  hunger and unrest, and every blow. A reign's legacy is one less the other, and it can fall
  below nothing. It is shown under the aims, in each reign's summary, when a reign ends and
  when the realm is conquered.
- **A fall ends a reign, not the game.** This was already how the game played; the legacy now
  runs across reigns and the card that ends a reign says so.
- **What makes unrest, what makes hunger.** The tooltips for unrest and hunger list what the
  figure is made of right now, in points: the vanguard among the ruled, those who go without,
  famine, what forts and granaries damp, what fear holds down, and the mood left by what has
  been done. Under that, where it is worst.
- Old saves load with the usual notice that the engine has changed.

## 0.9.0

Second slice of the Consequence storm: wars, laws, scriptlets and the ruler's own past answers
now raise questions of their own.

- **Questions can read the other systems.** A dilemma's `when` line can now test `war`,
  `weary`, `losing`, `bill`, `law:<id>` (a law in force), `chunk:<id>` (a scriptlet under way
  in the region) and `after:<dilemma>/<n>` (years since that answer was given).
- **Answers can act on the other systems.** An option can move the war's front, ease war
  weariness, move the bill on the table, or put a law in force by decree (`enact:<law>`) or
  strike it off (`repeal:<law>`).
- **Twenty-four new questions** (there were seventeen). War: weariness, a peace party, the
  front giving way, an empty war chest, the assemblies asking for a say. A wartime decree
  (Emergency powers, or a ban on strikes) that the realm asks about again once the war is
  over. A bill that has split the capital. Laws in force being tested: the Ten-hour day, the
  Charter of the commons, the thaw, rotation. A general strike, a march on the granary, a
  purge and a congress each ask their own question while they are under way. Follow-ups to
  earlier answers: the union you recognised, the organisers you blacklisted, the march you
  rode down, the tribute you remitted, the report you falsified, the plan you opened.
- **Urgent questions.** A question about something already under way is asked as soon as its
  tests hold, without the three years between questions and without the dice.
- **A budget for trouble, in the world and shown.** The realm keeps how far it is reeling from
  what has landed on it (a crisis, a revolt, a massacre, an overturning, a province lost) and
  its years of calm. A reeling realm is asked new questions less often and its causes gather
  more slowly; after six years of calm, more often and faster. Both show on the Realm
  overview. It does not hold back crises: measured over 24 worlds, how often a second blow
  follows within three years did not change, because crises are structural and are not
  rolled. Spreading a crash through a realm in one season is noted for the economy storm.
- All 147 choices pass the "does it bite" check. The unplayed balance table is unchanged.

## 0.8.0

First slice of the Consequence storm: what the ruler does takes hold over time and leaves a
mark that stays. Saves from 0.7 load with the usual notice that history may differ.

- **Levers turn, they do not switch.** An order is taken at once. What is in force moves toward
  it day by day: about a season for one step when nobody stands in the way. A turn that bears
  on the ruled is dragged by how organised and clear they are; a turn that eases them is
  dragged by how organised the rulers are. At full strength either makes it take three times
  as long. The Levers page shows what is in force, what was ordered, how long is left and who
  is dragging.
- **A law in force binds the ruler's own hand.** Each law sets a floor or a ceiling on a lever
  (`bind` in `data/laws.txt`): the Ten-hour day bars the two hardest settings of wage
  pressure, Emergency powers bar the two lightest settings of security, and so on for all
  fifteen laws. Barred settings are struck through and name the law that bars them.
- **Repeal.** A law leaves the books the way it came: by a bill, with the sides turned round.
  When it passes, its hold on the levers ends, the yearly echo stops, and half of what its
  passing did to the mood and to each side is undone. What it built or broke stays.
- **Orders are carried out the next day.** An answer to a question and a decision ordered used
  to wait for the year to turn. A question left unanswered is still settled at the year's end.
- **A bill moves every month**, a twelfth of the year's movement each time, and a push is paid
  for twelve months from the day it is bought.

## 0.7.3

- **The map sits whole on the seat screen of a phone.** In portrait the row of map tools was
  widening the map box past the screen, so the map was drawn off to the right and cut off, and
  the seat card covered its lower edge. The map is now centred and the card starts exactly
  where the map ends.

## 0.7.2

- **The speeds are laid out around a neutral middle.** Speed 3 is the comfortable, passive
  pace: half a second a day (it was speed 1 in 0.7.1). Speeds 1 and 2 are slower still, 3 and
  1.2 seconds a day. Speeds 4 and 5 jump tenfold and more for hard simulation: a month in a
  second and a half, then a year in under a second.

## 0.7.1

From a phone test: "time going by so fast", and pause that would not land.

- **Time runs much slower.** A month takes 15, 6, 2.5, 0.8 or 0.15 seconds at speeds 1 to 5
  (it was 1.3, 0.65, 0.32, 0.15 and 0.055). At speed 1 a day lasts half a second and can be
  watched; speed 5 still runs a year in about two seconds.
- **Pause and the speed buttons answer at once.** The clock now runs on the real time that
  has passed and never queues ticks behind one another, and the moving weather on the map
  takes at most about a quarter of a slow device's time (it was taking all of it on a phone,
  so taps waited). On a processor slowed four times, pause was heard after 10 to 20
  thousandths of a second; before, 240 to 350, and worse at speed.

## 0.7.0

The Rhythm storm closes: balance and polish.

- **A question left open is never silent.** If the year turns on a question you did not
  answer, a letter says so and says how it was settled without you, and it is written into
  the run-up of whatever comes next.
- **Lever forecasts are lighter on a phone.** They are worked out one roll at a time with a
  pause between, so the page keeps answering taps while they fill in.
- **A granary steadies more** (unrest falls 13% a granary, was 10%) and **a road yields more**
  (15% a road, was 12%), so that each plainly earns its price.
- Balance: the table of unplayed worlds is inside its bands. An order holding under a fifth
  of the map may sit a little calmer than the rest before it counts as too quiet: what is
  left of an order is its calm realms, the angry ones having already fallen.

## 0.6.2

From a phone test.

- **The map gives the panels room on a phone.** It takes under a third of the screen instead
  of over a third, and a Map button beside the map views folds it away and brings it back.
  The alert chips and the sub-tabs each keep to one row that scrolls sideways.
- **The date holds still.** Each digit and the month have a fixed slot, so the clock and
  speed buttons beside the date no longer shift when the day goes from 9 to 10.
- A change of a thousand or more on the top row is shortened on a phone instead of cut off.
- **Saves keep the story.** What is brewing, the run-ups, and what the storyteller has
  already stopped the clock for are stored in the save, so a loaded game picks up where it
  was instead of starting with nothing brewing.
- **Storming the quotas has a price.** A Directorate that runs its shifts above the norm
  still gets the output at once, but its plant wears out year by year and the worn-out
  organise. Before, storming for decades cost almost nothing.

## 0.6.1

- **The map answers a mouse.** Point at a region to see who holds it, its people, hunger and
  unrest, and the name of any work under the pointer. On a phone, tap the region as before.
- Food in store turns red on the top row when less than a month is left.

## 0.6.0

Rhythm, third part: reading the page.

- **Food and product on the top row.** Food is the months your realm could eat from the grain
  it has in store. Product is everything the realm turns out in a month.
- **Figures explain themselves.** Hover or tap a figure on the top row and its tooltip adds a
  "right now" list: the treasury's book for the year, hunger and unrest region by region with
  the worst first, what is made of each good, what is eaten and brought in.
- **Works on the map.** Every granary, road, port, workshop quarter, school and fort is drawn
  on the spot where it stands, each with its own sign: light when finished, dotted yellow
  while it is going up, grey in other realms.
- On a phone the top row is two rows of five, so nothing hides off the edge, and tooltips now
  open above the news letters.

## 0.5.0

Rhythm, second part: the day clock.

- **The clock ticks in days**, thirty to a month. The date shows on the top bar. The five
  speeds take the same real time for a year as before.
- **Each thing keeps its own beat.** The war front and the treasury move every day. Building
  sites are paid and worked every week. Causes are reckoned on the 9th of the month and
  markets on the 16th. The slow things, the mood, crisis and the questions put to you, come
  when the year closes.
- The +1 button runs to the end of the month.
- **Saves**: a save from an earlier version still loads and your choices are replayed in the
  same months, but history comes out differently, and the game says so.

## 0.4.1

- The warning about a warlike neighbour gave its odds as yearly. Wars are reckoned every fifth
  year, and the letter now says so.

## 0.4.0

Rhythm, first part: trouble is seen coming, has a face, and is looked back on.

- **Letters marked Coming.** A strike close to becoming a rising, strain gathering in a region,
  a warlike neighbour growing stronger than you, a great question taking shape: each is
  announced ahead, where the engine can honestly see it. At most one such letter in two years.
- **How it came to this.** When the clock stops, the card shows the dated run-up: the petition
  nobody answered, the strike, the warning. The Realm overview lists what is brewing.
- **A face on every stop.** A dilemma is brought to you by a named person of that region, a
  war names its commander, a rising its leader. The card shows their trade, their age and what
  they are already known for. Your answer is remembered against their name, and the same
  people come back.
- **Looking back.** Three years after a stop, a letter tells you what became of unrest and
  hunger there since.

## 0.3.0

Nothing important out of sight, and far fewer interruptions.

- **A storyteller** now decides what may stop the clock. Only a question that needs your answer,
  or an ending, stops it. A crisis your order rode out, hunger, anger in the streets and full
  warehouses arrive as notices and stay on the alerts strip. After every stop you are owed five
  quiet years (eight after a reign ends), and the same trouble in the same region does not stop
  the clock twice in twenty years. A war declared on you still breaks a rest. In test play the
  clock stopped about six times a decade before; it now stops about twice.
- **A rising that burns out leaves its cause spent** for five years before it can climb again,
  so one league no longer fills the streets every other year.
- **Alerts** above the tabs, wherever you are looking: a crisis that can break, provinces near
  rising, strikes and risings, a bill that can be pushed, a war going badly, peace on offer,
  unpaid soldiers, a good running short. Each one jumps to its page.
- **Classes** on the Realm tab: every class in your realm with its numbers, income, clarity and
  organisation, where it stands, the causes it has afoot and the works it wants.
- **A reign summed up** when it ends and on the overview: what changed in regions, people, tools,
  hunger and unrest, what was built, enacted and fought, what it cost, and a name for it.
- **Map views** for hunger, strain and strength in arms.
- The lords' granary rot is now entered in the treasury's book.
- Rebalanced so every choice still matters with quieter causes: workshops add 12% to output and
  ports 10% (roads stay at 12%), ports draw more people, giving ore priority adds 18%, and the
  laws on free trade in labour, the planners' charter and the four-day week do more, for good
  and ill.

## 0.2.0

Reading your realm. The game now says how close the break is and what a choice would do.

- **Rupture risk** on the Realm overview: calm, tense or breaking, how far the capital is from a
  crisis, what feeds it most, and the odds your order would survive one. It is the engine's own
  reckoning, read without rolling the dice.
- **Lever forecast**: under each of a lever's five settings, where your line and unrest could
  stand five years on, against leaving it as it is. Each is played out on a copy of the game
  with its own dice, so it is a forecast and not the future.
- **The treasury's book** on the Levers page: what came in and what went out, by heading, last
  year and this year so far.
- A deep hoard now leaks faster than a shallow one, so a realm of many provinces can no longer
  bank two or three thousand and buy its way out of politics.
- Two more tests: feed a hungry district and its bread cause is gone within the year (75 of 75
  cases, against 33 where it is left hungry); an adventurer only takes up a cause where order is
  breaking down, and can be bought.

## 0.1.0

The first release.

### The world
- A generated island: elevation, temperature, rain, rivers, biomes, minerals, regions and cultures
  with their own sounds for names.
- History simulated class by class, and already under way when you sit down. Four moments to
  arrive at: year 0, 80, 160 and 240.
- Four ruling orders that rise out of one another: lords who take tribute, capital, the councils,
  and the Directorate. Realms that fail collapse and are eaten by their neighbours.
- Legends: the history of the world in words, with the people who led it.

### The seat
- You play a realm's ruling order from its capital. Each order has its own line to push up: the
  treasury for lords, capital for capital, output for the Directorate, free time and things of use
  for the councils.
- Three levers per order, each a row of five settings.
- Works to build in each region (granary, road, port, workshop quarter, school, fort), and acts to
  take this month (send grain, garrison, hear petitions, sell the stores).
- Laws to propose and push through, which keep working for as long as they stand.
- Decisions and dilemmas raised by the state of your realm, as pop-ups that stop the clock.
- Causes: petitions, strikes and risings from below, with names, leaders and demands. A rising has
  to be answered.
- When your order is overthrown you carry on as what replaced it.

### The economy
- Eight goods made, stocked, bought and traded between neighbours, with prices in each region.
- Hunger measured against what a realm produces. Unsold goods that pile up under a wage squeeze
  and end in a crash.
- Treasuries that leak when hoarded.

### The councils' troubles
- Scarcity: what goes into new plant comes off the table.
- The cadre hardening into a caste, and the assemblies quarrelling with it in the open.
- Encirclement: owning realms next door force an arms levy and a blockade.

### War
- Declare war, sue for peace, take a region at a time. Fronts move on the map.
- War costs upkeep by the regions you hold, wears on your people the longer it runs, and ends in a
  truce.

### The page
- One HTML file with the engine inside, playable offline, in a frame that turns between landscape
  and portrait.
- Every term explained in place: hover or tap an underlined word.
- Gruvbox dark, a dyslexia font and bionic reading, each with a switch.
- Saves kept in the browser every month, and as a code you can copy anywhere.
- An About card with the version and how the game was made.

### Under it
- The browser engine and the native engine are checked to tell the same history, to the bit.
- Every choice the player can make is tested to change what happens ("does it bite").
