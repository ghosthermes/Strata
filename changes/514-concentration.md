- Item 514, the concentration of capital, slice 1: the figure (M7 Capital; not for the 29 Dec
  build; Raven's approval of 16 Dec). Every region under capital carries a figure from 0 to 1
  for how much of its plant a few houses hold. A crash closes 12 in 100 of the gap to complete
  concentration and a bank run that lets the houses fail closes 20; the works' debt raises it
  each year, twice as fast where every works may be owned by shares; a building raised out of
  capital's pool undoes a tenth of it, free banking wears 2 in 100 off a year, and trades still
  worked on own account up to 3. Nothing reads it yet but the page: the Product window names
  the region where a few houses hold half the plant or more, and a region's Classes page says
  the figure. Measured on eight worlds, years 60 to 200: mean 0.38, under 0.3 in 26 capitalist
  region-years in 100, 0.6 or more in 6 (a cartel sits in 96 today and never ends). The world
  is unchanged. Tests `conc_tests` in `triangles.rs`; `cargo run --release --example monopoly`.
- Item 514, slice 2: the cartel follows concentration, and what monopoly does. A cartel now
  forms where a few houses hold half the plant, is as strong as capital there is concentrated,
  and dissolves where they hold under three tenths (it used to form after three years of
  falling profit and never end). While it stands the cost of living is up to 15 in 100 dearer
  (in place of the old flat cut to wage growth), owners plough back up to a fifth less at
  home, and up to three petty owners in ten are driven out. A cartel still makes its rulers
  the kind that start wars. Measured on eight worlds, years 60 to 200: a cartel stands in 45
  capitalist region-years in 100 (was 96) at a mean age of 33 years (was 60); crises 7.1 a
  century (7.2), tools a head 25.5 (28.9), capitalist region-years 41,287 (39,476).
  `STRATA_TRUST=off` is the old cartel. Tests `trust_tests` in `triangles.rs`.
- Item 514, slice 3: the trusts, a law question under capital with two answers beside custom
  (`trusts = break|compel` in `laws.txt`, `Sim::trusts_here`). Anti-trust act: concentration
  is held to a quarter of the plant and falls toward it by three tenths of the excess a year,
  which is below where a cartel can stand, so the cartels in being dissolve. Compulsory
  cartels: concentration closes 15 in 100 of the way to complete each year, state capacity
  rises, the one body of each trade re-equips its plant, and Wage pressure cannot be ordered
  past Hard. Counted in each region
  the law reaches. Bite on 32 worlds: Anti-trust act 13 in 100, Compulsory cartels 18. Test
  `the_anti_trust_act_caps_concentration_and_compulsory_cartels_raise_it`.
- Item 514, slice 4: the dilemma "A trust corners the market" (`dilemmas.txt`, trust_corner),
  asked under capital where a few houses hold over six tenths of the plant and over a fifth of
  the people go short. Buy the trust out for the treasury (90: concentration to six tenths
  of what it was, bread cheaper, state capacity up), break it up by order (20: concentration
  to four tenths and under where a cartel stands, more plant, the owners weakened) or let it
  stand (it takes 15 in 100 more of the trade and bread is dearer). A ruler nobody plays
  answers it in `concentration_year`, at most once in twelve years: the trust stands, and is
  broken once four in ten go short. Bite on 32 worlds: buying 22 in 100, breaking 29. After
  slices 3 and 4, on eight worlds: a cartel in 39 capitalist region-years in 100, mean age 26.
  Test `a_trust_that_corners_the_market_is_answered`.
- Item 514: what the treasury pays for a trust's stock (90) now goes to the owners. Where
  capital may hold works it is money in capital's pool, which raises plant with it; a trust
  broken by order is paid nothing.
- Item 514: two glossary entries, so the new lines explain themselves on hover: "a few houses"
  (the concentration of capital: what raises and lowers it, and where a cartel forms and ends)
  and "cartel" (what it does while it stands, and the two laws that end it or make it the law).

Laws page (21 Dec): a question the glossary knows (The banks, The trusts, Trade policy) explains itself on hover where it is asked.

Map view (22 Dec): Concentration of capital joins the map's views. Each region is stained by how much of its plant a few houses hold; lands that touch and read alike are lettered Gathering, A few houses or Cartel ground with the figure, and chevrons mark where it moved over the year. Lands with no capital gathered go unlettered. Glossary entry view-concentration. Test tools/page/concview.js.
- The trust's question reaches players. Its test was concentration past 60% with bread short, which held in 0.6 capitalist region-years in 100, and seven played seats over 300 years never met it. It is asked of a standing cartel with bread short now (8.4 in 100): played for 45 years on 75 capitalist seats, the card came to 25. Its text names the cartel ("The great houses of {region} sell as one."), and buying the trust out says when that ends the cartel. Answers bite 19% and 29%.
- The trust's question, loosened again after the rebalance moved the world: by a standing cartel one played capitalist seat in 14 met it in 80 years, because capital is rarely concentrated enough for a cartel (half of regions sit near 25%; one forms at 50%). It is asked now where concentration is past 40% and bread is short, and asked the year that holds: a corner in flour is under way and does not wait its turn. 18 of 42 capitalist seats meet it in 45 years. The card says whether an answer ends a cartel, heads one off ("no cartel forms") or lets one form. Answers bite 22% and 31%; the unplayed table does not move.
- From the playtest's reading of the trust card: its answers say the change in concentration comes "at once" (the year's own course can carry it back: of 17 played seats that let the trust stand, 13 ended the year where the card said and 4 lower). Buying the trust out no longer costs the rulers' unity, since the owners are paid in full, and brings more bread (bread prices −16, was −10): at 90 against 20 it had lost to breaking the trust up on every count but unity. Answers bite 24% and 31%.
- The concentration view's page test waits for the map's lettering itself, not for a fixed 900 ms: on a loaded machine its two lettering checks failed together while the view was right (item 514).
