### Victoria 3's frame: a rail, a page that shuts, one top bar (items 550, 551, 552; closes 95, answers 368 and 526)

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
