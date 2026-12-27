# How Strata works today

This page describes the game as built at version 0.96.0. It is the current spec: where it and the
older design notes disagree, this page and the code are right. Each section names the file that
holds the rule, so a claim here can be checked against the source.

## The premise

The player is not a person. The player is a realm's ruling order: its economy, its mood and its
leadership with the faces taken off. You act only through the realm you sit in, and when that
realm's order is overthrown you carry on as whatever replaced it.

The world is simulated the same way whether or not anyone is playing. Every number on screen is a
number the simulation uses. Nothing is scripted to happen at a date.

## The world (`world.rs`, `names.rs`)

A world is generated from a seed (by generator `world::GEN`, see Versioned saves) in the order Dwarf Fortress uses: elevation, temperature, rain,
rivers, biomes, minerals, then the regions and their cultures. Generator 1 makes a flat map of
128 by 80 tiles and 24 regions; generator 2 (`ground.rs`, since 0.97.0) makes a looping globe of
512 by 222 tiles and 36 regions, described under The Ground below; generator 3 (0.99.0) is
generator 2 with its rain spread mended; generator 4 (0.104.0) is a world two thirds larger, 660 by
284 tiles and 60 regions, on chunkier continents, and the one new games and the balance gates run on. Each culture has its own sound
inventory, so names in one place sound unlike names in another. History begins at year 0, "the
Severance", with warlord fiefs everywhere.

## Classes (`society.rs`)

Each region holds classes. A class is a share of the people, an income for each of 100
percentiles from poorest to richest, and two numbers for how it thinks and acts:

- **Clarity**: how closely what the class believes matches how it lives.
- **Organisation**: how well it can act together.

The class that works and is taken from is "the exploited class" in the interface. Its **hunger**
is the share of it living on less than counts as enough, and enough is a social measure: seven
tenths of what the realm turns out per head, lifted (outside capital, since 0.66) by a quarter of
how far the realm's income a head has pulled ahead of the producers' since their custom formed.
Under capital, enough is the workers' custom and the wage cycle. Its **unrest** is how angry it is this year. Unrest
is worked out fresh each year from conditions, so lasting effects go through a region's temper
(which fades) or its calm (which multiplies), never by adding to unrest directly.

## Ruling orders (`society.rs`, `history.rs`)

A region is under one of five modes of production:

| Mode | Who takes the surplus | The player's line |
|---|---|---|
| Tributary | lords, as tribute | the treasury (a granary) |
| Capitalist | owners, as profit | capital: tools owned per head |
| Communal | nobody; councils plan for use | use-value times free time |
| Directorate | a state bureaucracy, by quota | output |
| Collapsed | whoever is strongest | none |

A realm is the regions of one polity that share its capital's mode.

## Rotors, strain and crisis (`society.rs`, `history.rs`)

Every region has four **rotors**: accumulation, power, consciousness and metabolism. A rotor is
three numbers in cyclic tension. Its energy is how far it sits from its own slow average, and the
one turning hardest is the region's principal contradiction.

**Strain** is stored pressure, fed by different things under each order (debt and squeezed profit
under capital; unmet need, a caste and angry assemblies under the councils; and so on). When
strain is high and the exploited class is clear and organised, a crisis breaks, and the region
may pass to another mode. Which one depends on conditions at that moment: who is organised, how
strong the state is, what the neighbours are. A new order gets a few years' grace, because the
anger was against the old one.

**Resonance** is how hard the rotors are turning together. It follows a rupture and does not warn
of one.

**Rupture risk** (`Sim::risk` in `history.rs`) is the warning. It makes the same reckoning the
crisis rule makes, without rolling the dice: how near a region is to the point where a crisis can
break, each thing that feeds it as a share of the way there, the chance in a year once it can
break, and the weight of each outcome if it did. The Realm overview shows it for the capital as
calm, tense or breaking.

## Goods and trade (`goods.rs`)

Each region splits its labour over eight goods: grain, fuel, ore, cloth, tools, arms, luxuries
and data. Land decides what a sector yields. Classes buy needs from income, the state buys arms,
investment buys tools. A short good gets dearer and draws labour. Neighbours trade surplus for
shortage, according to each side's trade policy (a law, or custom where none stands), and never across a war, a blockade or an embargo. Unmet
basic needs become hunger and unrest.

Under capital, wages held down leave goods unsold. The pile grows with wage pressure, and at 100%
an overproduction crisis clears it at a cost scaled to the pile.

## Buildings (`plant.rs`)

Storm 3b, slice 1. Copied from Victoria 3 and bent to this engine.

Every good has a **building**: farm, fuel works, mine, weaving mill, forge, arsenal, atelier,
archive. Every trade can be worked two ways: at home (the strip, the hand loom, the pit dug
with a spade), where a pair of hands turns out 0.6 of the old average, or in a building,
where it turns out 1.4 (`COTTAGE`, `HOUSED`). A level gives room to 100 hands (`HANDS`), and a level of the Fuel works or the Mine to 150 (`PIT`).

- **Everywhere, since 0.26.0** (see "One set of rules" below; from 0.12 to 0.25 only the
  player's regions were counted and every other region was taken as half housed).
- **Every region's** buildings are counted level by level (`Region::plant`,
  `Region::counted`, set in `Sim::count_plant`). A region starts with the usual:
  room for half of each trade. Owners, lords and communes keep that pace up by themselves
  every year, so a seat that orders nothing is exactly as well off as before. What the ruler
  orders is what goes beyond it. (A first version left all building to the ruler: an idle
  seat under the lords fell in 26 years instead of 70.)
- **The queue.** An order is one more level of a building in a region
  (`Sim::order_building`). Orders wait in the realm's queue (`Seat::sites`, up to 30);
  builders work two sites at a time (`SITES`), each paid by the week out of the treasury and
  drawing tools, ore and fuel from the region's market, at half pace when those are short.
  Orders can be moved to the front or struck. Costs: 1.5 to 3 a month for 1.5 to 3 months.
- **What a building does.** The trade's supply and the region's output rise with the share
  of hands housed (`Region::plant_yield`, `plant_mean`). Hands move toward buildings with
  room, at twice the weight of what demand asks (`PULL`): what is built decides what the
  realm makes. Beyond that, an army armed from arsenals fights up to 40% better
  (`Region::arsenal`), and a realm that houses its toolmakers gains up to 1.2% more tools a
  head each year (`FORGE`).
- **Under the lords** building is paid out of the hoard that is their line, and the tools it
  brings are what ends their order: a building lord's people eat better and his reign is
  shorter (49 years against 74 over 48 worlds). Left as it is: it is the contradiction.

- **Buildings outlast the order that raised them.** A region stays counted while it is in
  the player's polity, through a coup or a revolution (fixed at 0.13.0: every level was lost
  when the order changed).

### Jobs by class (0.13.0)

Storm 3b, slice 2. Victoria 3 gives every building its own mix of professions. This world
has a handful of classes for each order, each a whole distribution and not a set of job
slots, so the building decides the relation people work under instead
(`Region::shape_jobs`, run before each year's production wherever buildings are counted).
`built_over` is how far the region stands from the usual half housed, from -1 to 1.

| Order | What building past the usual does | Constant |
|---|---|---|
| Capital | petty owners shrink from 12% toward 3% of the people; everyone else who is not an owner lives by a wage or waits for one (`wage_share_of_people`) | `OWN_ACCOUNT` 0.75 |
| Lords | traders grow from 6% toward 10.5% with every trade built up except farming, peasants give way, and the traders' take from the land grows with their number | `OWN_ACCOUNT` 0.75 |
| Councils | the cadre grows from 4% toward 6% | `OFFICES` 0.5 |
| Directorate | the cadre grows from 3% toward 4.5% | `OFFICES` 0.5 |

Two rules hold under every order. Buildings standing short of hands take on the unwaged
(`Region::vacancy`, `HIRING`: employment rises by 0.6 of the empty room a year). And people
gathered under one roof organise: the exploited class gains up to 0.6% organisation a year,
fully housed (`GATHERED`). Half housed is the old world exactly, so a realm whose rulers
order nothing is untouched.

Measured with the builder bots over 48 worlds, rules on against rules off: the line gains
about a tenth less a year (capital 10.6% against 12.5%, Directorate 2.3 against 2.6, councils
1.26 against 1.36, lords 2.9 against 3.5) and first reigns are within noise except under the
lords (42 years against 47). The politics that should follow (traders grown rich, a cadre
grown into a caste, a class of hands grown organised) are slice 4.

Not yet copied: economy of scale (tried; it made an idle seat better off than a region
nobody counts), production methods, ownership, and building by the rulers of other realms
beyond the usual pace (it will move the balance table, so it waits for the storm's balance
pass).

### The books (0.14.0)

Storm 3b, slice 3. The treasury's book (`Seat::book`, headings in `player::BOOK`) has a page
of its own: what came in and what went out, last year and this year so far, and what is
already promised (the sites on order, and a year of levies and subsidies at today's prices).

**The state's hand on each good** (`Seat::hand`, `Sim::set_hand`) replaces the single
favoured good the player used to name. Victoria 3 taxes what people buy and subsidises
buildings, good by good. This market has no money prices a tax could ride on, only labour
moving toward what is short, so both ends of the lever are material.

| Setting | What happens | Constants |
|---|---|---|
| Subsidy, heavy subsidy | the treasury pays 6% or 14% of the value of what is made; hands are drawn to the trade as to a favoured good, at strength 1 or 1.7; the realm gets what the good is for | `SUBSIDY`, `PUSH` |
| Left alone | the market as it is | |
| Levy, hard levy | 8% or 18% of what is made is taken out of the home market before trade and sold; the treasury sees half its value (a quarter under the lords, where most goods never meet a coin); the realm gets the opposite of what the good is for, at the same strength | `TAKE`, `LEVY_PAYS`, `LEVY_PAYS_LORDS` |

What each good is for, pushed past demand (a levy reverses the sign): grain, hunger falls;
fuel, hunger falls a little and output rises 6%; ore, output rises 18%; cloth, unrest cools;
tools, output rises 20%; arms, the rulers organise and the ruled are kept apart; luxuries,
the rulers' grip tightens and the streets resent it; data, the ruled see less clearly and
organise less. Three bends: a levy on data frees the ruled two and a half times as much as
a subsidy binds them (`BLIND`), a levy on arms disarms the rulers' own men first (`DISARM`),
and under the councils comforts are everyone's, so there a levy on luxuries is austerity for
all (unrest rises) while it keeps the cadre from hardening into a caste.

A fourth bend, since 0.15.1: under capital a levy on luxuries thins investment by a fifth for
each point of its strength (`goods::SPITE`), as Victoria 3's investment pool shrinks when the
owners are taxed. Before it, a builder who levied luxuries and data led capital's bots on both
length of reign and growth of the line (84 years and 11.9% a year against 66 and 8.8%); with
it the levy buys calm at the cost of the line (80 years, 6.4% a year).

A subsidy the treasury cannot pay is not paid and does not push. Other realms keep their one
favoured good (`rulers_priority`) by the old code path, so the unplayed table is unchanged.

Measured with three new bots over 48 worlds (`Levier`: a hard levy on everything;
`Sumptuary`: builds on hard levies on luxuries and data; `Patron`: builds, subsidises grain
and tools hard, levies luxuries). A hard levy on everything roughly doubles the take and
costs the reign: 28 years against 89 under the Directorate, 44 against 85 under the councils,
69 against 78 under capital with a third of the growth; under the lords, whose treasury is
their line, it is a second squeeze (49 years, the line at nine times). Levies on luxuries and
data are the cheap ones under capital and the councils and the dear ones under the
Directorate (67 years against 90).

## The clock (`history.rs`, `goods.rs`)

The smallest tick is a day: thirty to a month, twelve months to a year (`Sim::day`). Nothing in
the world moves at one rhythm, and each system keeps its own beat:

- **Every day**: the war front moves, the treasury is paid a three hundred and sixtieth of
  what last year brought in, the ruler's orders of the day before are carried out (an answer
  to a question, a decision), and each lever turns a little toward what was ordered.
- **Every week** (days 1, 8, 15 and 22): building sites are paid and worked, a quarter of the
  month's bill and progress each time.
- **Once a month, each on its own day**: the bill on the table moves on the 2nd, causes are
  reckoned on the 9th, markets, stocks and trade on the 16th.
- **When the year closes**, on its last day: production, hunger and the mood, consciousness,
  the rotors, crisis, the yearly echo of laws in force, the questions put to the ruler (and
  the settling of any left unanswered), and the settling of the treasury's books against what
  the year really earned.

Bots and tests step by the month (`Sim::month`, thirty days), so a month costs what it did. The
page runs the days that real time has earned at the chosen speed (a month takes 36, 15, 6, 1.5
or 0.15 seconds; a game starts at speed 3), never past the end of a month, and books its next tick only when the work of
this one is done, so a slow device runs late instead of piling ticks up. It reads the whole
world again only after a day on which something other than the daily beat ran.

## The seat (`player.rs`)

The player holds a seat in one realm. Each order has three **levers**, each with five settings.
A lever is a process, not a switch. The seat keeps what was ordered (`Seat::orders`) apart from
what is in force (`Seat::levers`), and every day what is in force moves toward the order
(`lever_day`). The whole range of a lever takes 360 days to cross unresisted (`TURN_DAYS`), so
one step takes about a season. Each lever says whom it presses (`LeverDef::press`). A turn that
bears on the ruled is dragged by their organisation and clarity, a turn that eases them by the
organisation of the rulers: the same weights a bill meets in the capital. Full drag triples the
time (`TURN_RESIST`). Only the player's seat works this way; other realms' rulers are not
modelled as giving orders.
The treasury takes its income by the day and pays for works by the week and wars by the day. Each year
it loses a share of anything above 300: a twelfth, rising with the depth of the hoard to a sixth
at 1,500 and never more than half (the lords' granary rots instead). Every gain and payment is
entered in a book by heading, and the Levers page shows last year's book and this year's so far.

Each reign keeps its own record (`Reign` in `player.rs`): where the realm stood at its first and
last turn of the year, the works finished, laws enacted and wars declared under it, and what the
treasury paid out. The page sums a reign up when it ends.

### A new hand on the seat: hidden training wheels (`Seat::grace`, `WHEEL_YEARS`, `Sim::exposure`)

- **Thesis (0.11):** the player arrives fresh and the world is already in motion, but in
  motion must not mean someone else's rising in year one. So a new ruler bought five quiet
  years: nothing broke, no cause rose, nobody declared war; then everything resumed at
  once, and a toast said so.
- **Counter (Raven, 1 Dec):** "I don't like the concept of the five quiet years being
  announced to the player, and I don't want it to be a hard block on difficulty, it should
  be a gradient, that gradually allows more undampened historical engine consequences as
  time goes on. a hidden training wheels period, where good players can capitalize, and new
  players can learn". A wall teaches that nothing matters for five years and then that
  everything does, and a wall the page announces is a rule of the game, not a world.
- **Synthesis (0.43): exposure.** `Sim::exposure()` is the share of what the realm's own
  history would do to the player's seat that is let through this year. It is the square of
  how far through `WHEEL_YEARS` (10) the seat is, read at mid-year: 0.0025 in the first
  year, 0.06 in the third, 0.2 in the fifth, 0.42 in the seventh, 0.9 in the tenth, and 1
  from then on. It is never nothing, it never jumps by more than a fifth in a year, and no
  day is the day it ends. `Sim::exposed(i)` is the same for a region she rules and 1
  anywhere else. Nothing in the frame carries it and nothing on the page names it.

What reads it, each where a switch stood in 0.11:

| What | Rule |
|---|---|
| A crisis that would break in a region she rules (`crisis`) | let through with chance `exposed` (`let_through`), else it waits; `Risk.chance` shows the eased chance, which is the true one |
| A staged event beginning (purge, march, congress: `step_scriptlets`) | the same dice |
| A commune's caste quarrel | its yearly chance times `exposed` |
| A cause that has come to a strike (`stands`, `climb_wait`) | waits six months over `exposed` before it can climb: ten years on the first day, a year by the seventh year, six months after |
| The wage and employment rotor under capital and a Directorate (`produce`) | turns at `GRACE_ROTOR` (a quarter) plus the rest by `exposed` |
| Unsold stock piling up | grows by `exposed`; clears in full |
| The trouble budget (`Sim::budget`) | `GRACE_BUDGET` (a quarter) plus the rest by `exposure` |
| A neighbour declaring war on her (`wars`, `war_threats`) | the yearly chance times `exposure` |
| A subject throwing her off | its yearly chance times `exposure` |
| The ring round her commune tightening (`encirclement`) | rises by `exposed` of what it would; loosens in full |
| Her neighbours' alarm at her commune | their fear times `exposure` |

Unchanged from 0.11: at `take_seat` every cause in the realm stands down to a petition at
six tenths of its strength, and a war the last ruler led ends in a white peace
(`new_hand_peace`). Strain is not reset. Only the first seat of a game gets the wheels; an
order overturned later gets none. Everything the player does herself (levers, buildings,
laws, wars she declares) acts at full strength from the first day: the squeeze bites at full
speed while the cycle turns slowly, which is where a player who knows the levers gets ahead.

The "does it bite" check sets `grace` to 0, because it asks whether a choice matters in
ordinary play. The seat screen still says how hard each seat is (calm, tense, on the edge)
over its whole realm, and the first seat offered is the most populous calm one; it no
longer promises quiet years. Older sections below that say "five quiet years", "years of
grace" or "`in_grace`" describe 0.11 to 0.42: read them as this gradient.

### Politics that follow what you built (0.15.0)

Storm 3b, slice 4. Thesis: the player builds, the line goes up, nothing answers. Counter-case:
bolt on a penalty for building and the storm's whole point is punished. Synthesis, as Victoria 3
does it with interest groups and movements: what you build makes people, the people it makes
want a law, and the way through is the game's own law track. It applies only where somebody
has built past the usual pace, which so far is the player's realm.

- **Three causes born of buildings** (`causes::Kind::Charter`, `Hours`, `Rotation`). The
  grievance is how far the region is built past the usual half (`Region::built_over`), times
  how organised the class concerned already is. Grown towns under the lords want the Charter
  of the market towns; hands gathered under roofs want the Ten-hour day under capital and the
  Thaw under a Directorate; under the councils a grown office meets a league of commoners
  that wants the Rotation of delegates. `causes::law_wanted` maps kind and order to the law.
  Where that law is in force the grievance is zero for good.
- **Conceding tables the bill.** Answering such a cause with the first option calls
  `Sim::propose` for its law: the same 40 from the treasury, the same one bill at a time.
  While its bill is on the table the cause does not climb, and it lends the bill its weight
  (`Sim::causes_behind`: 0.15 times strength times one plus its rung, summed, capped at 0.6
  a year; it resists a repeal by the same amount).
- **A strike empties buildings** (`Region::struck`, `plant::STRUCK`). A strike takes out 20%
  of the hands with room in a building, a rising 45%, times the cause's strength, thinning
  after the first year on the same rung. Only causes that are about work do this
  (`Kind::stops_work`: bread, the take, a war, and the three above). A strike for a school
  or a road does not.
- **The classes you swell weigh more on a bill** (`Sim::class_weights`). The middle counted
  a flat fifth; it now counts a fifth times its share against its usual share, between a
  quarter and double.
- **Towns organise, offices harden** (`TOWNS_ORGANISE`, `OFFICES_HARDEN`). Past the usual
  half, traders under the lords and the cadre under councils or a Directorate gain
  organisation at up to 1.2 points a year.

Measured over 48 worlds against 0.14.0. Bots that build now carry 0.8 to 1.0 laws a reign
(none before). Left unanswered, the new politics eat about a fifth of what a building gives:
the bite margins of the eight buildings went from 14 to 19% down to 12 to 15% (the Arsenal 29
to 25%). A strike was first sized at 30% and a rising at 60%; that ate a third and left the
Forge under the 10% line, so they are 20% and 45%. First reigns: the steward under capital,
who builds nothing, 78 years to 72 (his strikes over bread and the take now idle the buildings
his people keep by themselves); builders, capital 70 to 66, councils 87 to 84, Directorate 90
to 86, lords 42 to 46. The councils' second and third aims moved up to 2.0 and 2.6 times,
since a builder reached the old ones 83% and 40% of the time (now 60% and 19%).

### Aims and legacy (`Reign`, `aim_tiers`)

There is no victory screen and the world has no end. What says whether a reign went well is
the ruling class's own measure: its line, against what the reign was handed. Each reign has
three **aims**, each a multiple of the line at its first turn of the year (`Reign::first_line`):

| Order | A good reign | A great reign | An age of its own |
|---|---|---|---|
| Lords (from the 100 every seat is handed) | 5.75 | 8 | 12 |
| Capital | 1.4 | 5 | 11.5 |
| Directorate | 1.2 | 2.55 | 3.35 |
| Councils | 1.06 | 1.65 | 2.3 |

The multiples come from the bots (`AIMS=1 cargo run --release --example playtest all 48`): the
first is what a ruler who does nothing reaches in about half of worlds, the second what a
steward who also builds reaches in about two thirds, the third what a builder reaches in about
a quarter (reset at 0.12.0, when buildings let a line rise half again as fast, and touched
again at 0.13.0, when offices and towns began to take a tenth of that back). The lords'
line is their estate: the treasury, which a ruler may spend to nothing in the first year, and
what stands of the buildings and works raised from it (`Seat::estate`: every payment under the
works heading, less 3% a year, `ESTATE_WEAR`; grain rots at 5%). Theirs are counted from the
100 every seat starts with. Until 0.15.1 the line was the treasury alone, so every mill was a
loss on the day it was paid for: a lord who built reached the first aim in 2% of worlds and
one who did nothing in all of them. With the estate a builder's line stands at 6.9 times in
a 42-year reign against an idle lord's 5.7 times in 79, and the lords' aims were reset from
4, 6.5 and 10. An aim reached is written into the chronicle.

History keeps a ledger with two sides, and a reign's **legacy** is one less the other.
The rulers' account (`Reign::standing`): a point for every year ruled, 15, 30 and 60 for the
three aims, 3 for each work finished, 4 for each law enacted, 8 for each region gained.
The **toll on the ruled** (`Reign::toll`): every year adds twice the realm's hunger plus twice
its unrest (people-weighted, so a year with a quarter hungry and a quarter restless cancels
itself), and every blow adds 3, two a year at most. The page shows both sides and the sum over
every reign. A fall ends a reign, not the game: the seat goes on as whoever took power and the
ledger goes with it. Only conquest to the last region ends the seat, and the fall card then
shows the whole ledger.

Under each lever setting the page shows a **forecast** (`forecast` in `crates/web`). The game is
copied, the lever is moved in the copy, and the copy is run five years on with nothing else
changed. The copy rolls its own dice, the same for every setting asked about in one year, so the
settings compare fairly and the forecast is one way things could go, not what will happen.

On a machine with four cores or more the forecasts are run by **helper engines**
(`page/14-helpers.js`): two or three whole copies of the same engine, each on a core of its own
and each given a copy of the live engine's memory. A helper answers as the page's own engine
would, to the last digit, and nothing a forecast works out reaches the game. Continue uses one
too: the kept game's choices are played again beside the page, and the result is checked against
the save's checksum. Where a browser refuses workers, all of it runs on the page.

## What the player can do

| Thing | Where | Rule |
|---|---|---|
| Levers | `player.rs` | three per order, five settings each; an order turns into force over months, against drag; laws in force bar settings |
| Works | `works.rs` | granary, road, port, workshop quarter, school, fort; up to three of each per region; paid weekly and drawing tools, ore and fuel from the market |
| Acts | `acts.rs` | send grain, garrison, hear petitions, sell the stores; each rests before it can be used again in that region |
| Decisions | `data/decisions.txt` | one-off orders across the realm, paid from the treasury, carried out the day after they are ordered |
| Dilemmas | `data/dilemmas.txt`, `dilemmas.rs` | forty-two of them, raised by conditions in a region, by a war, a law, a scriptlet under way or an earlier answer; the answer is carried out the next day; unanswered at the year's end, the last option happens |
| Laws | `data/laws.txt`, `laws.rs` | a bill moves each month by the clout of the classes for and against (each reading the law through its creed), plus a quarter a year while the player pays to push. In force, a law sets a floor or a ceiling on a lever (`bind`), and a tenth of its effect on mood, organisation, clarity, wages and tribute repeats every year. It leaves the books only by a repeal: a bill with the sides turned round, which undoes half of what its passing did to the mood |
| Trade policy | `data/laws.txt`, `goods.rs` | since 0.63 a law (free trade, mercantilism, protectionism, isolationism), passed as any law is; with none, custom. One border can be embargoed at once |
| The state's hand on each good | `goods.rs`, `player.rs` | five settings for each of the eight goods, from a hard levy to a heavy subsidy (see The books) |
| Buildings | `plant.rs` | one more level of a building in a region, through the realm's construction queue |

Laws, decisions and dilemmas are plain text data. Each entry names its conditions and its effects
in a shared vocabulary of variables, so new ones can be added without touching the engine.

### How the systems answer each other (`dilemmas.rs`)

A dilemma is the place where the systems meet. Its `when` line reads the region (unrest, hunger,
clarity and the rest) and also what the other systems are doing: `war`, `weary` and `losing`
from the war; `bill` and `law:<id>` from the statute book; `chunk:<id>` for a scriptlet under
way in the region; `after:<dilemma>/<n>` for the years since the ruler gave that answer. Its
options can act back: `front`, `weary`, `bill`, and `enact:<law>` or `repeal:<law>`, which put
a law in force or strike it off at once, without a bill. So a Directorate at war with an angry
rear is asked to rule by decree; signing puts Emergency powers in force and bars the light
settings of the Security lever; and when the war ends the realm asks what becomes of the
decree. A law that came by decree (`Seat::decreed`) is not a law carried: it does its work
the day it is signed and binds the levers, but of its yearly echo (`standing_laws`) only what
teaches and angers the ruled goes on; what would keep breaking them or steadying the rulers
needs a bill carried. (Before this a wartime ban on strikes was worth nine years of rule to
capital at war, over 192 worlds, and war was nearly free.) A dilemma marked `urgent` is about
something already under way and is asked as soon as its tests hold. Every other question keeps three years from the last and comes by the dice.

### The budget for trouble (`Sim::budget`)

Thesis: pace trouble like a storyteller, easing off after a blow and pressing a realm that is
doing well. Counter: then the world is rigged, and a materialist history has no director.
Synthesis: both halves have material grounds, so they are kept in the world as figures, shown
to the player, and read by the dice like any other. `Seat::reeling` rises by two fifths for
each blow on the realm in a year (a crisis, revolt, massacre or overturning in one of its
provinces, or a province lost) and keeps 65% from year to year. `Seat::calm` counts the years
since the last blow. The chance of a new question (45% in a year when one is open) is
multiplied by `budget()`: down to a fifth while reeling, up to 1.64 after fourteen years of
calm. Causes in the player's realm gather at between half and 1.3 times their pace by the same
figure. Urgent questions, risings and crises are not touched. `Sim::budget_on` switches it
off, and `cargo run --release --example questions` counts which questions come up and how
blows are spaced, with it on or off (`BUDGET=off`). Measured over 24 worlds, the budget
changes how often the ruler is asked, not how often a second blow follows a first within
three years: crises come from the books, one province at a time.

## Causes (`causes.rs`)

A cause is people below the state organised around one demand: bread, ease, free trade,
protection, peace, a school, a road, and three that grow out of what the player builds and
want a law (see "Politics that follow what you built"). It needs a real grievance to be born and grows while the
grievance stays sharp. Unanswered it climbs from petition to strike to rising. The player can
concede, buy off the leader, or repress. A cause may be led by a zealot, who cannot be bought and
moves on to the next grievance, or picked up by an adventurer, who rides it to a rising and
leaves. A rising that burns out leaves its cause spent: for five years (`SPENT`) it cannot climb
past a petition again.

A **rising** is a province breaking toward a new order while the capital still holds. In the
player's realm it has to be answered, and it stops the clock even when the player is owed quiet.

## What troubles the councils (`history.rs`)

A council realm has three troubles of its own:

1. **Scarcity.** What goes into new plant comes off the table, so a commune that builds too fast
   goes short while it builds.
2. **The caste.** The cadre hardens as tools grow and as it pulls together, faster when it is paid
   more and when the realm is under siege. A caste is a grievance, and the assemblies quarrel with
   it in the open.
3. **Encirclement.** The more the strongest owning realm next door outweighs a commune, the
   tighter the ring. A ringed commune pays an arms levy of up to a tenth of what it makes, and
   past the halfway mark it is blockaded.

Since 0.44.0 who wins a council crisis is decided by the balance of the councils: see "The
councils on the contradiction engine (0.44.0)" below.

## War (`war.rs`)

The player decides the politics of war and does not move armies. Strength is people, tools, the
state's share of output, militia and arms. Since 0.137 (war slice W2) each pair of enemy realms
that touch has a line, moved by battles; at either end the side pushing occupies a region across
it, and only a peace moves a border (see "Fronts, occupation and battles" at the end). War costs upkeep that rises with the regions held. A realm
carries a year of weariness for each year at war and sleeps it off at half that pace. Peace
brings a five-year truce.

## Tiers of government (`tiers.rs`)

Every region under an order has a local body, and every region but the seat a provincial
government (`Sim::tiers`). An office belongs to the class strongest there by clout; a local body
counts property and means at half. Where the ruled have more than half its seats, it is theirs.

The offices keep a share of the region's take: 15% by law, plus 0.6 times the holders'
organisation less the centre's reach (half its rulers' organisation, half the consent here, 0.1 a
level of courts, less 0.15 for a people of another speech), between 2% and 50%. The share moves a
tenth of the way there each year (`Sim::tiers_year`). In a province the two offices pull alike.

What is kept leaves the treasury (`Sim::keep_home`, called where `produce` hands over the take)
and is spent in the region, so the two parts always make the whole. An owning class takes its
office's part as income; the ruled share theirs a head, those without work too. Either way the
holders gain organisation by the part's size against the region's output. Each office also has
half a say in three things:

- **Laws** (`carried`): a holder outside the ruling class leaves a law it opposes undone, up to 40%
  where both offices are wholly against it. The courts pull compliance back up afterwards.
- **Force** (`force_resisted`): costs up to 50% more where the ruled hold the offices.
- **Risings** (`holders_hold`): the rulers' offices add up to 8 points to the odds of holding a
  province, and another class's take as many away.

**Who runs the localities** (slice 3, laws.txt `local = centre` or `home`): two answers in each of the
four orders set the legal share, 5% held from the centre and 30% let go. Holding takes one
intellectual's post in every region (`appointed`, counted in `posts`), and works as far as they are
staffed. Offices another class than the rulers held lose `tier_held_org` of their holders'
organisation a year. The law's window gives what it would bring the treasury (`local_income`).
Realms nobody plays pass these laws too.

**Charters and the two powers** (slice 4). A province that rises and is granted a charter holds it for
good (`Sim::charters`, by the realm that gave it): its legal share is 30% whatever the realm's law. If
it leaves, it takes a year of what its offices kept into its own treasury and a guard
(`CHARTER_GUARD`) with it, and the charter ends. Where the ruled hold a local body with no charter,
the question `two_powers` is put to the player: recognise it (a charter), dissolve it (`Sim::shut`
closes it to the ruled for `SHUT_YEARS`), or wait. Realms nobody plays are asked nothing, so
unplayed worlds are not moved. With `tier_charter` at nought neither exists.

The figures are on the balance sheet (`tier_*`). At nought the old worlds come back bit for bit,
which is how a save from before slice 2 plays on; with `tier_law` at nought the law is never offered.
The spread by order: `cargo run --release --example tiers`.

## The page (`crates/web`, `crates/cli/assets/game.html` and `page/`)

Since 0.94.0 the page's source is a shell, `game.html`, and its parts in `crates/cli/assets/page/`:
`style.css` and seventeen scripts (`01-core.js` to `17-cards.js`), which the build sets into the
shell at their `/*PART name*/` lines (`PAGE_PARTS`, `game_source` in `crates/cli/src/main.rs`).
The scripts are joined into one script in one scope, as before, so the order of the list is the
order they run in, and the built page is byte for byte what one file made. Where an older section
below says `game.html`, the code is now in one of these parts.

The engine is compiled to WebAssembly and embedded in one HTML file with the font. The page calls
the engine through a small C interface, reads the world back as one JSON frame after each beat of the clock, and draws
everything itself on a canvas. A save is the seed, the seat and the list of the player's actions;
loading replays them. Beside them the save carries what the storyteller remembers (the live
threads, what has been announced, when the clock last stopped), since that lives in the page
and cannot be replayed.

### Versioned saves (0.93.0, item 285)

A save code also carries its format (`f`), the generator its map came from (`g`), a fingerprint
of that map (`m`, from `map_print`) and of the history (`k`, from `checksum`). On load, an older
format is lifted one step at a time by `SAVE_STEPS` in the page; a step that has shipped is never
edited, and the next change of format adds the next step. Codes made before 0.93 are format 1:
the step to format 2 marks them generator 1 and, for codes before 0.5, turns months into days. A
code of a newer format than the page reads is refused with the version to open it on.

The engine keeps every generator that has shipped (`world::GEN`, `generate_gen`). Generator 1 is
frozen: `tests/generator.rs` pins its maps bit for bit, and a change to the map belongs in
generator 2, with generator 1 left callable. So an old save rebuilds the map it was played on,
and only history runs under the new build's rules; the load message says which of the two came
out the same.

### The Ground: generator 2 and the looping map (0.97.0, M8 slice 1)

Thesis: a world map is a rectangle you can walk off. Counter: the world is a sphere, and a
rectangle laid on a sphere either tears it, with seams nobody can cross, or stretches it, with
poles the size of continents. Synthesis, after the AuthaGraph idea (design gate A, approved by
Raven 5 December): lay the sphere on a regular tetrahedron and unfold that into one rectangle,
two triangle sides wide and one triangle tall, whose copies tile the plane in every direction.
East and west wrap. Over the top or bottom edge the land comes back turned half round, as if you
had walked over a pole (Raven's choice: the true tiling). A table moves every point so each tile
holds near the same share of the sphere; the largest tile is under 1.4 times the smallest.

`ground::generate_2` builds the world from plates up: 14 plates, crust, uplift where plates meet,
hotspots, sea level at 31% land, climate (warmth, winds, rain swept upwind), five erosion passes,
climate again on the worn land, lakes (salt where evaporation beats inflow), rivers, rock, 21
biomes, fertility, nine kinds of deposit, then 36 regions grown from seats on the larger land
masses and spaced by the land's even share. A world must pass its checks (land between 22% and
36%, every region with its share of tiles and people, a river on every land mass of note, at
least one lake) or the seed tries again, up to twelve times; twenty seeds needed 21 tries. It
takes about half a second natively and in the browser. Like the rest of the engine it uses only
`+ - * /`, `sqrt` and `det`'s functions (its own arc tangent and arc sine among them), so
`same-engine` sees the browser make the same map. `tests/generator.rs` freezes it as it does
generator 1.

Until slice 3 the engine reads only each region's summary, filled in generator 1's units: a tile
counts by its true area as a fraction of an old tile (the `K_` constants), so a region's means
match generator 1's within 0.3% (`examples/groundcal.rs`). Islands give a region fewer land
neighbours, 3.3 against 4.2; sea links between coastal seats under 4,170 km make up the
difference. New games use generator 2 (`world::GEN = 2`). Tests, tools and the pinned balance
table stay on generator 1 (`world::PINNED = 1`) until slice 3 re-pins them on purpose;
`TABLE_GEN=2` runs the table on generator 2 for information.

The page (`page/18-ground.js`) draws the ground in cached squares of 256 tiles at a ladder of
scales, building at most 12 ms of them a frame, and draws borders, seats and names once for each
copy of the map in view, a turned copy through one flip of the canvas, with seats and names set
upright again. A tap, a pan and the frontier lines all know the seams. A looping map zooms to 16
times; the flat map of an old save is drawn as before.

Since 0.97.1 (Raven's note that the pan jumped and stuttered): the view's centre is NaN until set,
since on a looping map a negative x is a place; the map is drawn once a frame however many moves
arrive; each copy skips the marks it cannot show; the whole world kept at a pixel a tile fills
any ground square still being made; at the top speed the panes follow at most five times a
second while the date and the map follow every month. `tools/page/pan.js` drags across the seam
and over the poles and fails if a step moves the view by more than the drag.

### The ground's map modes and the tile card (0.98.0, M8 slice 2)

Thesis: the generator works out far more than the realms read, and a ground you cannot see is a
ground you cannot plan on. Counter: one picture holding all of it is mud, and figures without a
place are trivia. Synthesis: the map's picker gains a second group, "The ground", with one mode
per thing the ground knows (terrain, height, warmth, rain, water, fertility, rock, deposits,
plates), each with its own key, and in any ground mode the tooltip becomes the tile card: what
the generator knows about the tile under the pointer, over the sea as over the land.

Two engine exports feed them. `ground_layer(k)` hands the page one of the generator's fields as
bytes, once a game: plate, plate setting, rock, water, mean warmth in whole degrees, rain in mm
(two bytes), well water, the richest deposit and its richness. `tile_json(i)` gives one tile's
facts with their names: latitude and longitude (from the tile's point on the sphere), height or
depth in metres, ground and river, coldest, warmest and mean month, rain and what the sun could
take, water and wells, rock, plate setting and how much of the plate is land, fertility out of
100, and the deposits that lie there. Over the sea the card leaves rain out: there the generator
keeps the air's wetness, which falls only when it reaches land.

The modes draw through the same cached squares as the terrain, keyed by mode, with the light
from the upper left kept or softened per mode and the terrain's marks only in terrain. Plates
mark their edges by what the plates do there: meet (ranges, arcs and trenches), part (rifts and
ridges) or slide. In a realm mode the realm's tooltip keeps one line of its ground (ground,
height, months). The key beside the picker keeps two lines whatever the mode holds, so changing
mode never moves the map (rule 388). An old flat map has no ground: the ground group is hidden.

`tools/page/ground.js` switches every mode on a new game and checks that each draws something
other than the terrain, the map box holds still, every ground key fits, the tile card reads
right over land and sea (no rain at sea), and a realm mode's tooltip is the realm's again.

Known, for slice 3: generator 2's rain is too spread out. About one land tile in six sits at the
5,200 mm ceiling and the driest tenth gets under 30 mm, where the real Earth has under one in a
hundred above 5,000 mm (measured on seeds 1 to 4: 10% to 18% at the ceiling, median 620 mm). It changes no balance figure today (regions read generator 1's units
until slice 3), and correcting it changes generator 2's maps, so it waits for slice 3's one
deliberate change of maps (item 410).

### The ground feeds the economy (0.99.0, M8 slice 3)

Thesis (Victoria 3, the standing rule): a state's ground is a set of limits. Arable land says how
many farms it holds and each resource is so many slots, so a realm builds what its ground allows
and trades for the rest. Counter: Strata's regions are one market each with eight trades, not
Victoria's dozens of buildings, and people already live by their land (capacity from fertility,
ore from minerals), so limits laid on top could count the ground twice or bite nowhere.
Synthesis (`land.rs`): the ground limits what is housed, not what is worked. A level of a
building is room for a hundred hands, and only so much room fits the land:

- **Farms**: `FARMS_PER` levels a unit of arable land (a region's fertility in generator 1's
  units; about 90 in the middling region) plus `FISH_PER` a unit of fish off its coast or in a
  fresh lake beside it.
- **Mines**: `MINES_PER` levels a unit of metals and iron underground (each tile's area in old
  tiles, times its richness; a deposit that is not the tile's richest counts at 0.4).
- **Fuel works**: `FUEL_PER` levels a unit of coal and timber, plus `RUIN_FUEL` a unit of ruins
  (the world before is fuel too: cells and scrap).

Past that room the trade's hands work at home, as they always have, at the cottage's yield: a
land-poor city feeds itself worse and buys grain, a region without ore buys ore. Every way a
level is added keeps to the room: the usual pace fills what is left beside what was ordered;
the player cannot order past it (the Buildings page shows "×4 of 12" and says what the ground
lacks); rulers, owners' pools and capital abroad pass over a full region; a site that finishes
on ground another queue has just filled adds only what room is left. A region's overview has a
box, The ground, with its room for each, its harvest and heating against the mean, its growing
months and its coldest month.

Three more things the ground sets, each normalised to a mean of 1 over generator 3's worlds
(`examples/landcal.rs`), so it moves goods between regions without moving the world's total:

- **What a farm hand reaps**: water (rivers, fresh lakes beside the field, good wells; brackish
  water and salt nearby lower it) times the growing season (months above 6 °C, from the coldest
  and warmest month: nine or more is a full year, the tropics a little more, a short summer
  less). Most regions lie within 0.83 to 1.10.
- **What a home burns**: the fuel need rises 2% for each degree the coldest month falls below
  5 °C, between 0.7 and 1.5 of the usual. It is a need like bread: it enters the cost of
  living, and with it the line of what is enough (Marx, Capital I ch. 6: the natural wants of
  food, clothing, fuel and housing "vary according to the climatic and other physical
  conditions").
- **The year**: south of the equator the harvest comes six months later.

All of it acts on things (grain, fuel, room), never on moods (rule 289), and each figure is a
stock the M7 Ground expansion can draw down. A world without a ground (generator 1, which old
saves replay on) has none of it; a game saved on generator 2 (0.97, 0.98) keeps its map and
gains it, so its history replays differently. `STRATA_LAND=off` leaves it out and
`STRATA_LAND_SKIP=caps,grain,heat,south` leaves out parts, natively, to measure what it does.

The re-pin. The engine's tests, the bite check and the balance table moved from generator 1 to
generator 3 (`world::PINNED = 3`), once, on purpose. Generator 3 is generator 2 with the rain's
spread brought near the Earth's (item 410, found by the tile card): below the median, rain is
pulled in as the 0.75 power of its ratio to the median, above it as the 0.5 power and then bent
toward a ceiling, so the wettest tenth of land starts near 1,800 mm instead of at the
5,200 mm cap, and temperate rainforest needs 1,400 mm and rain 2.8 times what the sun takes
(from a sixth of the land to a twentieth). Its region figures carry their own corrections
(`K3_FERT`, `K3_RUINS`) so they still read in generator 1's units. A game's map is shared
between a game and its forks (`Sim::world` is an `Arc`): generator 3's world is megabytes and
the bite check forks thousands of times; it also measures each order on its own thread. The bite
check orders a building only where the ground has room for it, as the Build page does.

What the re-pin found: three hunger ceilings out of band (the Directorate's at 160-240 and
240-300, capital's at 240-300, just over a tenth), against one on generator 1. Gate B's balance
work takes them, with 204 and 405. Land now bites in trade (`examples/tradeshare.rs` against
`STRATA_LAND=off`): grain's price spread between regions 0.19 against 0.13, grain's hands lean
to good land (+0.06 against -0.08), labour specialisation 0.270 against 0.254. What is left of
item 88 (a realm's output is one figure, so specialising moves prices, not what it makes) goes
to gate B too.

Not in this slice, logged for later: height and roughness making war and roads dearer, great
rivers as inland trade routes (item 411); stone, clay and salt (item 412; oil waits for M7).

### Day and night (0.100.0, M8 slice 4)

Raven, 4 Dec: "a day/night cycle that default a much slower animation that isnt dependent on the
date and time. daynight cycles when game play is pressed, and paused on pause". Thesis: the sun
follows the calendar, a day a day. Counter: a day passes in a blink at any speed worth playing,
and a map that flickers dark and light draws the eye to nothing. Synthesis (`page/19-living.js`,
as the design gate approved): the sun circles the sphere only while the clock runs, a day every
2, 4 (the default) or 8 minutes of play whatever the speed, and holds on pause.

- **The sun**: round the pole (the sphere's first axis, `ground_layer(9)` gives each tile's place
  as three signed bytes), at the height the month gives it: 0.41 radians below the equator at the
  turn of the year, above it at midsummer. A game begins at noon over the middle of the view.
- **The dark**: each tile's light is the dot of its place and the sun; from 0.1 down to -0.12 the
  dark rises to 0.55 of a night blue, dithered to quarters on a 4 by 4 pattern, never black; a
  band either side of the edge is warmed. One pixel a tile, laid over the ground in each copy
  (`groundDraw`), built again every 0.4 s while the clock runs.
- **Lights**: on the dark side, a tile of region r is lit when its hash is under
  `min(0.2, 0.004 x people / land tiles) x (0.4 + 1.2 x fertility)`; each seat shows a larger
  light, as bright as `0.45 + tools a head / 25`. Drawn on the map under the borders, in tile units.
- **The setting**: `day` in the kept settings (0 for off). Old flat maps have no night.

`tools/page/night.js` checks that a game begins at noon over its seat and half a day later it is
night there (or a pole's summer), that three seconds of play move the sun 3/240 of a day, that
nothing moves or is drawn again on pause, and that the setting turns it off and is kept.

### Towns and armies (0.101.0, M8 slice 4, items 398 and 399)

Raven, 4 Dec: "more visual detail on zoom, visual representations of standing armies". Thesis:
draw what the engine counts where it stands. Counter: the engine keeps a region's people and a
realm's arms as numbers, not places, so towns and columns it does not hold would tell the player
something false, and marks at every zoom bury the borders. Synthesis (`page/19-living.js`, the
zoom table gate A approved): the places are the ground's, the counts are the engine's, and both
come in only as the map is zoomed.

- **Places**: once a world, each region's land tiles are scored `fertility + 0.15 x river size
  (to 2) + 0.25 if on the coast - 0.8 x height above 0.35 + 0.15 x a hash`; its seat comes first,
  then the best tiles at least 0.052 apart on the unit sphere (about 330 km), up to 10.
- **Towns**: a region shows `round(people / 3,000)` of them (at least its seat, at most its
  places). Town k holds `people / H(n) / k` (H the harmonic sum, so each is smaller than the
  last, as towns are) and draws `round(log2(1 + its people / 600))` houses, 1 to 6. Drawn from 4
  CSS pixels a tile as small blocks of houses in each order's roofs, at the scale of the works'
  signs; the seat's own town, with its order's mark, from 14 pixels a tile, when the seat's mark
  moves up over it. By night a town's walls darken to 0.42 and a window lights in each house.
- **Armies**: `mil` (the engine's strength in arms, `Sim::military`) for each realm that holds a
  region, at its seat (`pseat` in the frame: its capital if held, else its first region) in
  peace. At war, the realm's regions on a front (`fronts` of each war) take it in equal shares, at
  most 4, each at the region's place nearest the enemy region's seat. A banner from 3 pixels a
  tile; from 8, a pip under the flag for every 5,000 (up to 20, in rows of five). Your own banner
  has a gilt finial. Banners move only with the frame: paused, nothing moves.
- **The night up close**: from 6 pixels a tile the dark is shaded evenly a tile instead of
  dithered, since a dither of whole tiles reads as a chequerboard.

`tools/page/living.js` checks on a world eighty years on that every region has its seat's town and
a town for every 3,000 people, that every realm in arms has a banner at its seat or on its fronts
holding its whole strength, that the whole map draws none of them, that zoomed in the towns and
banners show and near the seat's own town, that the night up close is not dithered, and that
nothing moves on pause. `perf.js` now also pans zoomed in on the seat, where they are drawn.

### Fields, roads and buildings (0.102.0, M8 slice 4, items 229, 400 and 398)

Raven, 4 Dec: "visual representations of ... constructed buildings, and aesthetic flavor based on
the realm's qualities, like vic3". Thesis: draw every building where it works. Counter: the
engine counts a region's buildings as levels of a trade, not as sites, and forty farms and sixty
fuel works drawn mark by mark bury the towns. Synthesis (`page/19-living.js`): each kind goes
where the ground puts its work, in a number that follows its levels (`lv` in the frame).

- **Fields**: a farm level is 3 tiles of field, taken breadth first from the region's shown towns
  over its land with fertility of 40 (of 255) or more. Each order's pattern, four pixels a tile
  (the prototype gate A approved): strips for the lords (half the tiles turned), enclosures for
  capital, small plots for the councils, one great field for the Directorate, fallow for a ruin.
  Filled as one path a pattern, in the ground before the night, from 4 CSS pixels a tile.
- **Roads**: a cheapest way over land (8 neighbours; 1 a step, 1.41 diagonal, more by the rise
  and up high, 0.8 more across a great river, never over a lake) from each of a region's places
  to its seat, and from each seat to each neighbouring seat over the two regions' land; found
  once a world while the page is idle (about a tenth of a second). A region's grade: tracks,
  made roads where a road work is built, railways where one is built and tools a head are 12 or
  more; a way between seats takes the lower grade. From 5 CSS pixels a tile.
- **Buildings**: a mine mark for every 3 mine levels on the region's richest metal or iron (else
  its high ground), a fuel works mark for every 3 on its coal or timber (else its woods), at most
  6 each, 4 tiles apart and off the towns; a mark for every 4 levels of mills, forges, arsenals,
  ateliers and archives, at most 4 a kind, handed round the region's towns from the seat. Each is
  an 8 by 5 picture in the land's colours and its order's roofs, its windows lit by night. From 8
  CSS pixels a tile. The Buildings page shows the same pictures, the dark ones lifted.

`tools/page/living.js` now also checks that fields are at most 3 tiles a farm level, that most
regions have ways and the seats are joined, that a grade is made only where a road is built, that
the buildings have places and draw when near, and that the Buildings page shows all 8 pictures.
`perf.js` pans at zoom 9 on the seat, where all of it is drawn.

### Weather (0.103.0, M8 slice 4, item 75)

Raven, 4 Dec: "I want more dynamic weather events". Thesis (the ground prototype): clouds drifting
over the map, for atmosphere. Counter (her rule: motion follows change; "uninteresting things
shouldn't draw attention to themselves"): a cloud that does nothing is decoration, and the
engine's own weather was a dice roll (one year in forty a region's whole output fell by 28%,
"drought or blight") with no place, season or cause. Synthesis (gate A's design,
`crates/sim/src/weather.rs`): every system is an engine event, made from the world's seed and the
week, so a game replayed from its orders meets the same storms on the same days, and nothing of it
is saved. It forms where the climate allows and rides the generator's own winds, day by day.

| System | Forms | Moves | Lives | Reaches | Does |
|---|---|---|---|---|---|
| Cyclone | warm sea (over 24 °C) 7 to 22° from the equator, late summer and autumn | west and poleward in the trade winds, then curves east | 8 to 16 days | 550 km | flattens the coast's standing crop, spoils stores, shuts sea lanes |
| Front | 38 to 62°, all year, most in the cold half | east with the westerlies | 4 to 9 days | 1,500 km | rain in the growing months (a little more grain); about one in six is a bad week that rots the grain at the reaping or flattens it before; mud on the roads |
| Storm cells | wet tropics (rain over 1,400 mm) within 12° | hardly | 2 to 5 days | 260 km | brief, heavy rain: a little grain, the roads |
| Dust | hot and cold deserts, salt flats, the dry months | with the wind | 3 to 7 days | 480 km | buries grazing and the standing crop |
| Blizzard | cold land past 52° (coldest month under -12 °C), winter | with the wind | 3 to 7 days | 560 km | shuts the roads (the snow lies as long again), eats grain and fuel in store |

Droughts and floods build over a season and do not move: about one drought and one flood a year in
each half of the world, centred where the rain is enough to farm by but not to spare (droughts,
700 to 1,500 km across, cutting a quarter to three fifths of the grain at their worst) or on a great
river (floods, 300 to 800 km, a fifth to a half of the bottomlands' grain). A drought builds from
the spring and is worst through the reaping; a flood runs high in the thaw and the summer rains and
washes out the roads. They take the old roll's place; a world without a ground (generator 1) keeps
the roll. `STRATA_WEATHER=off` (native) gives back the engine without weather, bit for bit.

Each week (before the week's building and market) every region is read at 48 points of its land,
weighted by its fields: a system covers the share of those fields it lies over, for the days it lies
there. The harvest is read over the fields (the coast's for a cyclone, the rivers' for a flood), the
roads at the seat, the sea lanes along the shore. What a cyclone or dust ruins between the spring
and the reaping's end stays ruined for the season. The market reaps the week's grain times what the
weather leaves, opens each land lane as far as the worse of its two regions' roads and each sea lane
as far as their quays, and the stores lose what was spoiled. When one cause has cost a region a
twentieth of its year's harvest, the chronicle says so (a new kind of event, 22, Weather).

Measured over 8 worlds of 80 years (`cargo run --release --example weathercal`): a region loses 1.7%
of a year's harvest on average (the median year 0.4%); one year in eleven loses 5% or more, one in
22 a tenth, one in 80 a fifth, the worst half. Droughts are most of it (1%), then cyclones and dust
(0.2% each, at worst about a tenth of a coast's or a desert's harvest), fronts, floods. About three
chronicle lines a world-year. The weather costs about 90 ms a world in 80 years of history.

The map (`page/19-living.js`) asks for the week's weather only when the engine's week moves on
(`weather_at`, `weather_json`: each system's place at the start of each day of the week). It draws
each system where the engine has it, between the engine's days as far as the clock has run, a pixel
a tile under the night: a cyclone's arms about its eye, a front's long bent band, ragged patches of
rain, dust and snow, dithered far off and evenly shaded near. Droughts pale the ground, floods widen
the rivers. It is drawn again every 0.15 s while the clock runs and holds on pause; at speeds 4 and 5
the moving systems are left out (a storm would live a fraction of a second), the season's droughts
and floods stay. A region's page says what the weather has cost its harvest this year, and its roads
or sea lanes this week. The menu's "weather on the map" hides it all. `tools/page/weather.js` checks.

### A larger world on chunkier continents: generator 4 (0.104.0)

Raven, 5 Dec, 2:03 PM PT: "i think the game world could be enlarged, no? since we're not releasing
on mobile now?", and a minute later: "the continents right now are very spindly. i would like some
more earth like proportional continents being generated typically." She chose 60 regions on a card
(from 36: two thirds larger), against 48 and 72.

**Larger, not finer.** Thesis: more tiles over the same sphere make a larger map. Counter: that is
the same world cut finer, every tile and region smaller in km, so storms, mountain ranges and sea
crossings would reach over more of them than before. Synthesis: a region keeps its size, so the
tiles grow with the regions (512 times the root of 60/36 is 661; 660, since the bottom seam meets
itself half a world along and the width must be even), and the sphere grows with the width
(`ground::r_km`: 8,213 km, against 6,371), so a tile is as many km across as before. What is laid
down per area grows with the area: 23 plates for 14, seven to ten peoples for four to six, and the
weather's storms, droughts and floods form 1.66 times as often over the whole world, as often over
each region. Native, at the default start: the generator takes about 0.9 s, the 160 years of
history about 2.7 s against 1.5 s, and about 32 realms stand where 22 did.

**Chunkier continents.** Thesis (generators 2 and 3): a plate is continental or oceanic, and the
crust follows it, noise on top. Counter: the coasts then ran along the plates' edges, which the
plates' growth draws as long straight lines, so the land came out as slabs and wedges cut off
square, and thin strips where a continental plate was narrow. Earth's continents are not plates:
they are old cores (cratons) with younger crust welded round them, and a plate's edge runs through a
continent as often as along its coast (the Himalaya, the rift of East Africa). Synthesis
(`ground::cratons`): four to seven cores of uneven size (a uniform draw to the power 1.6, so most
are small and one or two large), each a cap on the sphere stretched up to 1.9 to 1 one way, its edge
wandering on a warp, lifted over the same fractal noise as before; the plate counts for a tenth of
what it did. Where a plate's edge crosses a continent it raises a range or opens a rift, and a rift
inland is now a valley with its lakes (a tenth of its old depth), not a straight seaway. The land
share is held as before. Measured on eight worlds (`examples/coastplates.rs`): 21% of the coast lies
within two tiles of a plate's edge (generator 3: 35%), though there are more plates;
`tests/generator.rs` holds it under 25%.

**Calibrated to the same units.** A region's figures read in generator 1's units, as before
(`examples/groundcal.rs`): generator 4's land lies higher and further from the sea, so its
fertility, minerals and ruins take their own corrections (`K4_*`). Its coasts are left as they
fall: a region has 9 coast tiles on average where it had 13, and 2.1 sea links where it had 2.7,
since a chunkier continent has more regions inland; that is the change asked for. The heating need
is 4% higher (inland winters are colder). The table is pinned again: 2 figures out, the Directorate's
two hunger ceilings already left for gate B (generator 3 had 4). Changes of ruling order are now
read per 24 regions, the world their bands were set on: a larger world has more of them for the
same history. Saves keep their generator, so a game begun on generator 3 replays on its own map.

**What it costs in the browser.** Frames hold at 16.8 ms, drawing a larger map as smoothly as the
smaller. The start card comes after 5.8 to 7.5 s where it came after about 3.8 (each new game is a
new world, and the 160 years before it run longer for some worlds than others), and the engine holds
41 or 57 MB where it held 26. The desktop budget (`tools/page/perf-budget.json`) is rebased over the
worst of six runs, as it was at 0.97.0 for the same reason: Raven chose the size.

**Tests restated.** Four tests leaned on one world's history and broke on the larger one; each now
reads what it means to test, as tests have since 0.39. Generator 4 has islands of one region, as
generator 3 had (0.6% of regions against 1.0%), and in seeds 4 and 12 the most peopled region is
one of them: the war tests now seat a realm with a land border to fight over. The landlords' test
looks at what capital from abroad holds on the closing day itself, since a level raised abroad in
spring can be paid its profit home at the close and seized after it. The building queue is filled
with cloth works, which the ground does not limit.

### The start card tells the realm's story (0.105.0)

Raven, 5 Dec, 3:44 PM PT: "shouldn't the new game menu give the player a brief on the selected
realm's generated history? instead of a prescriptive era fluff text", and badges "to make it more
easy to approach in a prioritized manner. players hate reading for no reason" (unrewarding reading).

Thesis: the chronicle already holds every realm's past, sent to the page at the start. Counter: a
hundred and sixty years of lines is a wall, and a paragraph per starting year says what most worlds
are like, not this one. Synthesis (`realmStory` in page/17-cards.js): the lines that made this realm
what it is, read from the events in its regions or naming it under any of its orders' words (a realm
keeps its own name through a change of order: the Fiefs Telair became the Combine Telair): its
founding, its breaking away or its seat's last change of order (always shown: its present form dates
from it), land won and lost (an annexation's winner is the realm named first), risings won and
crushed, famines, harvests the weather cut by a fifth or more, wars and peaces. Each is weighed
(founding and breaking away 9, the seat's change of order 8, land 6, risings and famines 5, war 4,
peace 3, a bad harvest 2, plus up to 3 for recency), at most two of a kind and none of a kind within
four years of another; five at most, in order of years, the first sentence of each under a year
badge and a kind badge. The rest are counted in badges. A `badge` is a short word on a tint of its
colour; the seat's figures, the world's and the story's kinds all use it. How the seat plays folds
away under its heading.

### Where works stand, and the sea's waves (0.105.1)

Raven, 5 Dec, 3:50 PM PT: "ports not being on coasts or rivers is confusing", and "the ocean used
to be prettier, pixel art waves on the surface". A work's cell (`Sim::work_cell`) was any cell of
its region by a hash, since the engine reads nothing of where a work stands; the map shows the cell,
and a port inland reads as a mistake. Each kind now ranks the region's cells: a port the shore cells
by nearness to the seat (river cells where there is no shore), a workshop quarter or school all cells
by nearness, a granary by fertility less 0.04 a tile of distance, a road the cells 2 to 8 tiles out
by lowness, a fort the border cells by height; it takes one of the four best not already holding a
work. The waves (`seaWaves` in page/19-living.js) are drawn into the ground under the night: anchors
on a grid of tiles spaced so they fall about 26 screen pixels apart (a power of two of tiles, so a
zoom does not shuffle them within a step), one crest at a hashed place in each anchor's square where
the sea is open on all four sides, kept with odds rising with depth. A crest is five wave pixels of
1.5 screen pixels each (two at least); it lives four steps of six, a pixel further east each step,
and the step advances every 0.7 s only while the clock runs, so a paused map holds still (rule 388).

### Goods on the map (0.106.0)

Backlog item 91: "caravans carry the good actually traded; a map view for prices and shortages".

Thesis: a caravan on the road carries the good the market actually moved, so the map shows trade
as it is. Counter: the engine trades by the week as sums between regions, not loads on a road, and
carts that move for nothing pull the eye off the land ("uninteresting things shouldn't draw
attention to themselves"). Synthesis: the weekly market keeps what crossed each open lane, both
passes, as `Sim::carried` (region, region, by sea, each good: above nothing from the first to the
second), handed to the page by `trade_json` with each region's prices and shortages, a month's
worth as the market page shows. On the page (`page/19-living.js`), each lane's goods are valued at
the price where they were bought; a lane worth CAR_MIN (8) a month or more sends a cart for every
CAR_LOAD (50), a ship for every SHIP_LOAD (100), CAR_MAX (3) at most (at year 80 a lane carries 15 a
month at the tenth, 47 at the middle, 130 at the ninetieth). Each caravan takes the good whose share
of the lane's worth its place falls in, the way that good went, its load in the good's colour; its
phase is its own, so a caravan added does not move the others. Carts take the way the roads take
between the two seats (a train once both regions have railways); ships take the cheapest way over
open sea between the seats, trimmed to the stretch from shore to shore. They are drawn on the sparks'
canvas a frame at a time, so the map beneath is not redrawn; their clock runs only while the game's
clock runs (rule 388), at a pace in tiles a second that rises only gently with the speed, and while
nothing else moves on that canvas a paused frame is not painted again.

The Trade chart follows the overlay style rule (item 133): the causes chart's dark ground, dithered
stains and rays. A region's stain is its price of the chosen good against the world's middle price
(log2 of the ratio: dear orange, cheap green), red where 5% or more of the demand went unmet; the
rays are the lanes that carried at least 6% of the busiest lane's flow of it, wider with the square
root of the flow, a head two thirds along pointing the way it went, dashed by sea. A lane whose seats
lie across the pole is not drawn. The key's badges pick the good.

### Every realms' view a chart (0.107.0)

Backlog item 133 (Raven, 29 Nov, on the causes chart: "this is the style i'd like most overlays to
take"). Thesis: the realms' views draw as the causes chart does: the terrain faint beneath, a
dithered stain at each seat driven by the real figure, the borders as sharp rays between nodes.
Counter: the home view is where the land itself is read (towns, roads, fields, caravans), and a
chart over it hides all of that. Synthesis (`CHARTS` in page/10-map.js): every realms' view but
"Your realm" is a chart. Each entry gives the stain's colour, its weight, the rays' colour and
whether unrest eats holes: orders, polities, principal contradictions and cultures weigh each
region by its people and tools, as the start screen's chart does; unrest, hunger, strain and
strength weigh it by that figure. In a figure's view the rays take each region's order's colour,
so the figure is read against the map of power. `drawWire` keeps its stains until a colour or a
weight changes (the key holds both), and a chart turns off the shader's tint, the living map's
ground and the caravans.

### Moving features that stand for numbers (0.108.0)

Backlog item 63: "strike pickets, harvest sweep, famine thinning the lights, migration trails,
building rising when land is cleared, bill debates at the capital. Each must stand for a real
number in the simulation." Thesis: the map moves where the world changes. Counter: motion that
stands for nothing is decoration, and draws the eye for nothing (Raven, 4 Dec). Synthesis, three of
the six, each tied to one figure the engine already holds:

- Picket lines (`livingPickets`, page/19-living.js): a region's share of hands out of work
  (`Region::struck`, the share a strike or rising empties its buildings by; the frame's 19th region
  figure), a figure for every 5%, ten at most, at its largest town but the seat's. A cause's
  strength (how many it could turn out) sits at its ceiling in most strikes, so it is not the
  count. Flags where the region has a rising, placards where it has a strike. Drawn on the
  sparks' canvas with the caravans; the placards alternate on the caravans' clock, which runs
  only while the game's does.
- Famine thinning the lights (`nightBuild`): a region's share of lit tiles is multiplied by
  1 - min(0.9, 1.5 x its deprivation).
- Works rising (`workMarks`, page/10-map.js): the frame's works carry the share of their months
  done; a work going up draws its finished sign over its scaffold from the ground up, a row for
  every fifth.

Left for a later slice: the harvest sweep, migration trails (the engine keeps no record of who
moved where yet) and bill debates at the seat. The first and last came in 0.110.0 (below);
migration trails wait on item 418, people moving between regions in the engine.

### The map's five strata (0.109.0)

Backlog item 364, from the look concept (Raven, 4 Dec: "im actually so impressed by the strata look
and feel demo"): map modes as presets of the five strata. Thesis: draw the map the way the engine
thinks, each layer peelable. Counter: five switches beside a menu of views is two controls for one
question. Synthesis (`STRATA`, `SL`, `strataPreset` in page/10-map.js): each view sets the five, as
the concept's presets did, and the column peels from there until the view changes. Every mark
belongs to one stratum: Ground is the terrain, the sea's waves, the weather and the night's shade;
Base the night's lights, fields, towns, works and a chart's stains; Relations the roads, caravans,
trade lanes and the causes chart's rays; Superstructure the borders (and a chart's rays and nodes),
the realm tint, names, seats and banners; Events war's sparks, cause marks and picket lines. The
selected region's outline belongs to none. `tools/page/strata.js` checks the presets and peels.

### Harvests and debates on the map (0.110.0)

The rest of item 63, page work over what the engine already holds.

- The harvest sweep (`fieldSeason`, page/19-living.js). Thesis: the fields show the year.
  Counter: a field's colour that follows the calendar and nothing else is a clock painted on the
  land. Synthesis: the engine's own grain calendar (`goods::HARVEST`, the share of the year's
  grain each month brings in, copied into the page) decides it. The months that bring in more
  than their share (August, September, October) are the reaping: through them a region's fields
  are reaped nearest its towns first, as many as the reaping's grain has come in (the months
  before summed, the current one by its day). Before it the crop is green (April to June), then
  gold (July); after it stubble (November, December), then bare earth (January to March). South
  of the equator (the seat's tile on the sphere, as `land.rs` decides by latitude) six months
  on. A region's fields stand blighted, from the far end, as the weather's record says its year
  has lost (`lost`, summed over causes), except over bare earth. Each field is one of 30 classes
  (six patterns by five stages), each its own path and its own pattern in the stage's ink.
- The debates (`livingDebates`). Thesis: a bill on a realm's table is fought over, and the map
  can show the house. Counter: a crowd at every seat is decoration, and one that waves whether
  or not anything moves is noise. Synthesis: the frame's `bl` lists each bill on any realm's
  table: [seat region, progress (-0.5 defeated to 1 enacted), pace (a year's backing plus the
  ruler's push, `laws::PUSH` x the reach), pushed, repeal, law]. Nine benches stand for the road
  from -0.5 to 1, a sixth each, those for it in aqua on the left and those against in red; the
  side the pace favours stands in turn on the caravans' clock (still under 0.02 a year, and
  still while paused); a pushed bill has a gold speaker. Drawn on the sparks' canvas over the
  seat's town (or its mark) from `TOWN_NEAR`; Superstructure peels it. `Sim::reach_in` is now
  public for the frame; nothing else in the engine changed.

`tools/page/living.js` checks the stages through the year in both hemispheres, the reaping
against the grain calendar, the benches against each bill's progress, and that a debate holds
still while paused and peels with the superstructure.

### Save slots (0.111.0)

Backlog item 113. Thesis (Victoria 3, Crusader Kings 3): a list of named saves on the device,
each showing its realm, its date and when it was kept; save over one, load one, delete one.
Counter: each save is a whole game's code (the seed and every choice, item 285), and a browser
keeps a few megabytes a site, so a list that grows without end fails one day in the middle of a
save. Synthesis (`slotsRead`, `slotSave`, `slotRow` in page/02-saves.js): up to `SLOTS_MAX` (12)
named saves in `localStorage["strata-slots"]` beside the month-end autosave (`strata-save`),
newest first, each {name, realm, mode, y, mo, d, at, v, code} with the same code the Save button
gives, so every slot loads through `loadCode` and is lifted like any code. A save the device has
no room for says so and keeps the list it had; a delete asks once, on its own button, never in a
browser dialog (a dialog would stop the page). `tools/page/save.js` checks the order, the badges,
loading each, saving over, the two-press delete and a full list.

### A creed's own words (0.112.0)

Backlog item 358. Thesis: a movement should speak, one line in its creed's own voice, so the
player hears what it wants the world to be before reading what it demands. Counter: a quote under
every card is more reading, and the same few lines repeated read as wallpaper. Synthesis
(`creedLine`, `causeWords` in page/12-politics.js): one line, the creed's `words` from
crates/sim/data/creeds.txt (the world's `creedw`, beside `creeds`), the creed's name small after
it, on every movement card; on the map's hover only the strongest two movements a region has,
each after its rung. The frame's `cz` gains each cause's creed (its place in the file) as a
seventh entry, and the seat's `abroad` causes a twelfth. `tools/page/creeds.js` checks both.

### Figures thrown up from the map (0.113.0)

Backlog item 375, with rule candidate 366 (no motion for its own sake; every flare settles into
a mark that keeps its number). Thesis: when a region's month goes badly or well, the number should
leap off the map where it happened, as damage numbers do. Counter: numbers flying off every
region every month are noise, and one that flies and vanishes leaves nothing to read. Synthesis
(`floatPull`, `floatChanges`, `livingFloats` in page/19-living.js): at each new month the page
compares each region's unrest, hunger and people with the month before (`FLOAT_STEP` 0.03, 0.03
and 2%), keeps a region's largest two, all of the player's regions and beyond them the
`FLOAT_REGIONS` (6) moved most, and draws them beside the seat on the sparks' canvas. They rise
over `FLOAT_RISE` on the caravans' clock (so only while the game runs; at once under reduced
motion), then stay, a little dimmer, until the next month. Measured at year 80 over eight years:
a month moves unrest past 0.03 in about 5% of regions and hunger in about 6%, mostly at the year's
turn, when nearly all move. Skipped at speed 5. `tools/page/living.js` checks the selection, that
they stand near and hold still while paused, and that from afar only the player's show.

### The figure rule (0.114.0)

Backlog item 419, Raven, 5 Dec 5:48 PM PT: "I'd like the ux to make a consistent distinction
between flavor text and its embedded modular deterministic stats or influenced phrases, perhaps by
color coding or bolding." Thesis: the words around a number are the game's voice and the number is
the engine's, so the eye should tell them apart at once, everywhere. Counter: marking by hand at
each of the hundreds of places a sentence is built misses some, and two surfaces that mark
differently teach nothing. Synthesis (`rich`, `insSplit`, `figs` in page/05-glossary.js): the one
function every sentence passes through marks them. First the world's names, found word by word
in a set of up to four-word runs (regions, realms in `F.pn`, the laws on the seat's books, every
named person the page has been sent; thousands late in a game, so not one long pattern), then
glossary terms, then figures (`FIG_RE`). `.fig` takes the ledger face from the type block, bold,
in `--fig-ink` (yellow toward the body colour); `.ins` takes `--ins-ink` (aqua toward it); both
mixed from the pack's palette, so every theme has them. A figure inside text that already has a
colour of meaning inherits it. Thread beats and movement cards' built lines now pass through
`rich` too. `tools/page/figures.js` checks the legends: every digit in a figure, every region and
realm named there marked, and three distinct inks.

### The start card says what it offers (0.115.0)

An outside first-impression report (5 December) found the start card evocative but unclear:
what the terms mean, what the eras differ in, what kind of rule a seat is. Thesis: answer each
in a paragraph. Counter: players hate unrewarding reading (the badge rule), and a paragraph can
promise what the engine does not do. Synthesis: badges read from the engine. Each era button
carries the median of sixteen worlds at its year (`examples/eras.rs`): a word for how hard it
is, the leading orders' share of the map, hunger and wars. Each seat lists its order's levers
and the contradictions of its order as the rupture-risk reading names them, coloured by how
near each stands to its limit. Terms missing from the glossary were added; "capital" and "seat"
open only where meant (`NOAUTO` in `05-glossary.js`), since both also name other things.

### Material effects only (0.128.0, item 288)

No law, decision or dilemma answer pushes `unrest` or `ex.clarity` any more (two laws excepted,
see `data/laws.txt`). The translation, done once with a script and then tuned by the bite gate:
`ex.clarity d` became `info d` (`chunk_apply` moves `Region::info_base`, clamped 0.05 to 1.5;
not standing, repealed at `REPEAL`); `unrest d` became tribute d/4 (lords), wage share -d/4
(capital) or hunger d/2 (Directorate, councils), times 1.6 for one-off answers, added to the same
effect where the option already had one. `hunger` joined the standing effects (`standing_parts`),
so a law's bread prices hold while it stands.

### The cost of rule (0.127.0, item 431, superstructure slice 3)

`superstructure.rs` keeps each region's hegemony from the year before (`Sim::hegs`, filled in
`super_year`). `collection(i)` = 0.85 + 0.15 H scales the lords' tribute at the source and other
orders' treasury inflow; `force_cost(i)` = 1.6 - H divides the force a Security or Retainers
setting buys (`state_share`, which is repression and the army). `compliance_at(i, l)` =
0.3 + 0.7 (0.5 fit + 0.5 H) scales the law's effects on the ruled (`RULED_VARS`) at passing
(`obeyed`) and each year (`standing_obeyed`, per law, fits computed once a realm). Courts
(`comply` 0.25 a level, times the realm's staffed share) take that share of the gap to full on
compliance and collection, and toward 0.6 on the cost of force.

### Intellectuals and apparatuses (0.126.0, item 430, superstructure slice 2)

`Region::app[k]` holds each apparatus kind's level (`data/apparatus.txt`, `superstructure::
apparatus()`); `Sim::intel[p]` each realm's `Stratum` (posts held `n`, the player's `target`,
creed shares, the state's `line` -2..2, `paid`). `Sim::super_year`, at the start of the year's
reckoning: `posts(p)` = levels standing; `ceiling(p)` = `CEILING_SHARE` 0.5 x income / `KEEP` 3;
the stratum is paid `n x KEEP` from the treasury (unpaid: x (1 - `SHRINK` 0.15)), then grows toward
min(target or posts, ceiling) by max(`GROW` 0.1 x n, 1) or is let go as fast; `RETIRE` 4% a year are
replaced under the ruling creed; each region's hour is kept in `hours`. `apparatus_inputs(i)` =
for each kind, level x `staffed(p)` x (hour x info x `LINE_INFO`, hour x propaganda x `LINE_PROP` x
the stratum's share of the ruling creed, hour x org_ruling, hour x org_ruled, holiday).
`consciousness` adds them to information, propaganda and the two classes' organisation, multiplies
the order's own propaganda by `LINE_PROP` and `info_base` by `LINE_BASE_INFO`, and the clarity loss
to propaganda by (1 - want). `produce` multiplies output by (1 - holiday). Orders: `raise_apparatus`
(30 x the new level), `set_line`, `set_intel_target`.

### Hegemony read (0.125.0, item 429, superstructure slice 1)

`Sim::hegemony(i, year)` reads, and writes nothing. The ruling creed is the one whose `toward` is
the region's order (none in collapse). For each class but the ruling one: own = 0.5 + 0.5 x
clarity; agree = 1 - mean |stance(ruling) - stance(own)| / 2 over `laws_here(i)` that name
creeds (0.5 if none); consent = (1 - own) + own x agree, 1 for a class of the ruling creed.
Hegemony = consent by share. The rival creed is the one with the most share x own among the
ruled; organic crisis = hegemony < `ORGANIC` (0.35) and that rival under a half. The hour =
0.5 + 1.5 x max(fetter, risk), fetter = `tri.tension[1]` (idle forces under the relations),
risk = (`risk().near` - `RISK_FROM` 0.5) / 0.5, both clamped 0 to 1; `band` names it.
`Sim::fit(p, l)` = 0.5 + 0.5 x sum of clout x `stance_in` over `law_realm(p)`;
`Sim::compliance(fit, h)` = 0.3 + 0.7 x (0.5 fit + 0.5 h). The web's `hegemony_json(i)` hands
one region's read, or every region's for the map (`21-hegemony.js`).

### Skills that travel (0.124.0, item 440)

`Sim::learn_year`, at the start of the year's reckoning, reads every region's `learning(i)`
before any is reckoned: 1 + `LEAK` (0.4) x gap x reach. `frontier(i)` is the weighted mean of
the tools of its land neighbours (1 each) and lane partners (`LANE` 2 x their share of the goods
that crossed last week), a partner behind a tariff, a closed border or mercantilism at `SHUT`
(0.5), none across a war. gap = min(1, ln(frontier / tools)), 0 where the region leads; reach =
`REACH0` (0.3) + 0.7 x school level / 3. `produce()` multiplies the investment line by it. While
`Region::engineers` (years) is above 0 the frontier is the best partner and reach doubles.
`carried_skill`, after the year's moves, raises a region's tools by `CARRY` (0.5) x the
proletarians and petty owners who came from a better-tooled region over its people x the gap.
`STRATA_SKILLS=off` turns it off.

### Enclosure (0.123.0, item 439)

`Sim::enclose_year`, in the year's reckoning after the harvest, for each lords' region:
`enclosed += PACE (0.002) x drive x law`, clamped to `MAX` (0.6), where drive is 1 + `DRIVE` (2)
x the traders' growth over their base share and law is `ACT` (5) under an Enclosure act, 1 under
custom and `CHARTER` (-2) under the Charter of the commons. `enclosure::shares` sets the lords'
unwaged to `UNWAGED_BASE` (0.05) + `UNWAGED_PER` (0.35) x (enclosed - tenants), peasants taking
the rest (also from `shape_jobs`). Capacity follows (1 + `YIELD` (0.15) x enclosed) and tribute
rises by `RENT` (0.1) x the change. In `lords_end`, enclosed at `LANDLORD_ROAD` (0.3) or more
opens the road to capital as fettered forces do. The question The hedges come down reads
`enclosing` (last year's change) and moves `enclosed`, `tenants` (tenancies bought out) or
`bound`. `STRATA_ENCLOSURE=off` turns it all off.

### People on the road (0.122.0, item 418 release 3)

The engine keeps last year's moves as a record (`Sim::moves`: from, to, class, people, why),
rebuilt every year and not saved. The page reads it once a year (`moves_json`, each flow's
classes summed by reason) and draws it three ways. On the living map, a walker for every
`WALK_LOAD` (40) people, `WALK_MAX` (4) a flow at most, none under `WALK_MIN` (10), walks from
seat to seat by the road where one runs and straight over where none does; refugees in war's
red, others in the colour of the order they left. They move on the caravans' clock and peel
with Relations. In the tooltip and on the region's card, who came and who went, with the reasons.
And `Sim::migration_legends` writes the year's largest flow into the legends (one line a year,
`LEGEND_SHARE` 1% of the region it left and `LEGEND_MIN` 50 people at least, not repeated within
`LEGEND_GAP` 10 years), as a new event kind, `Migration`. Nothing in the engine reads it.

### Who may cross (0.121.0, item 418 release 2)

`Sim::gate` (migration.rs) now asks each realm's border law (`Sim::border_law`, from
`laws::Law::border`). Between two realms at peace a mover passes `out × in`, the home realm's
exit times the other's entry (`border_sides`): free movement 1 and 1, papers 0.5 and 1 (but
only the open-hands term of the pull counts, and refugees enter only where there are open
hands), closed 0 and 0, and custom the square root of `OTHER_REALM` each, so that two realms
of custom still pass half. Residence papers act as papers at the border and shut the gate
inside the realm to peasants and commoners (not to refugees). The Corvee law multiplies the
peasants' mobility by `1 - CORVEE_HOLD`; the Charter of the commons multiplies the land push by
`CHARTER_LAND`. Two new effects: `settle` (a decision: a share of a region's farmers to the
realm's least crowded region of the same order, capped where the two loads meet) and `turn`
(an answer: a share of last year's arrivals from other realms sent back where they came from).
`v` moves employment in the wage pool directly. The question Arrivals at the gates reads
`came`, last year's newcomers over the region's people. Thesis: borders are lines on a map.
Counter: a border is a relation of force, and who crosses it is fought over by classes.
Synthesis: the law sets the gate, and each class's creed fights the bill as it fights any other.
### Sound (0.120.0, items 434, 435, 438)

Raven approved the sound bench on 6 Dec and asked for it in the game. Everything is synthesized
on the page with WebAudio from the tables at the top of `crates/cli/assets/page/20-sound.js`
(`MOP` voices per order, `INSTR` stings, `CFG` key rules): no recordings, and the sim never
waits on it. `sndFigures()` reads the frame the top bar reads (the player's realm only: hunger
`r[15]`, unrest `r[4]`, strain `r[13]`, the treasury's series for growth, wars from the story
threads) into six figures; their weighted sum picks major or minor past a dead band of 0.08, and
`closeYear()` moves the tonic a semitone with the year's direction, wrapped inside A3's octave.
The hooks wrap four page functions: `pull` (new legends; `SND_KIND` maps legend kinds to stings,
`SND_RANK` picks one a month, 1.5 s apart), `yearCard`, `dilemmaCard`, `eventCard`. Settings
live under `strata-sound` in local storage. Thesis: sound makes the realm's condition felt
without reading. Counter: sound that carries news alone shuts out anyone muted, and a noisy game
tires. Synthesis: every sting answers a line already on the page, and all of it is one card
from off. Migration raises no legend yet, so the `arrivals` sting waits for release 2.

### People moving between regions (0.119.0, item 418)

Raven, 5 Dec 5:49 PM PT: "I heard there's no migration pops mechanics yet, I'd definitely like to
add that before 1.0." Design approved as drafted on 5 Dec 6:08 PM PT:
https://claude.ai/artifact/1FXBrEhGdvRfSgzNjJ9H6h.

`Sim::migrate_year` (`crates/sim/src/migration.rs`) runs at the end of `year_end`, after the
wars, and reads every region before it writes any, so the order of regions changes nothing. It
rolls no dice.

- **Who can move** (`mobility`): proletariat, unwaged and peasants 1 (peasants times one less the
  bound villages), commoners 0.5, petty owners 0.3, traders 0.2, owners and cadre 0.
- **Push** (0 to 1): the class's share below what counts as enough here; under capital and the
  Directorate, the share out of work for wage workers; for peasants and commoners, people past
  the land's capacity; wage workers a standing 0.1.
- **Pull**, for each land or sea neighbour: the log of the real income the newcomer would have
  there over what they have here, less `ROAD` 0.1; the open hands there beyond here, for hands
  (`open_hands`: the plant's vacancies less the region's own unwaged, since the reserve army at
  the gate is hired first); how much emptier the land is there, for farmers. Times kin (another
  culture 0.5), distance (a sea link 0.5) and the gate (another realm 0.5, a realm at war 0).
- **Leavers** = people of the class times mobility times the smaller of `CAP` 3% and `RATE` 0.25
  times push times the best pull, split among targets by pull. A region on a front sends 4% of
  its working people as refugees to neighbours off the front, weighted away from hunger.
- **What the newcomers become** is the order's affair: class shares in this engine are the
  order's structure, so the step changes people, not shares. Under capital and the Directorate
  it moves employment by head count. Under the lords, peasants who fled raise the bound villages
  by 3 times their share times the lords' organisation.
- **The pithead** (`plant::SMELT` 0.25, `SMELT_REF` 0.1, in `works_year`): housed shafts hold
  their iron at home as a level, not a rate, scaled by how many of the region's hands are housed
  miners; it goes with migration, which it answers.
- **Records**: `Sim::moves` (from, to, class, people, why: hunger, work, land, wages or war) and
  `Region::came` and `went`, rebuilt each year and not saved (a save replays).

### A history that opens (0.118.0, item 424)

The outside report asked to click a line of history and inspect the conditions that produced
it. Thesis: the engine writes each legend line, so the engine should keep its figures with it.
Counter: the legends are the engine's own record, replayed by every save; a field added there is
engine state, and the figures are already in hand beside the engine as the world runs.
Synthesis: the web layer keeps them (`Past.notes` in `crates/web`): each region as the last year
closed, and for each legend line its region's figures the year before and as the line was
written, with the world's means. `legend_json(k)` hands one over; the page opens the line in place
(`legFig` in `16-region.js`), never in a window over the list, since the lines around it are the
history. Lines of the year of the Severance do not open: there is no year before them.

### Lines that read the world (0.117.0, item 426)

The outside report's favourite line said what figures mean together ("It is too little to keep a
class of landlords: it is eaten at capital's table"). Thesis: a sentence beside every figure.
Counter: the figures already say themselves, and a sentence that repeats one is the unrewarding
reading the badge rule forbids. Synthesis: one sentence a panel, and only ever a relation between
figures, the one that weighs most this year. `readFeeding()` in `15-realm.js` weighs the line
against hunger over the ten-year record, clarity against organisation, hunger against unrest, and
where strain stands; a strain reading weighs less than a relation, since its meter already shows
it. `readSeat()` gives the start card the nearest limit and the strongest neighbour in arms, from
the same readings as the story's warnings. `readRegion()` sets a region against the rest of the
realm, or a foreign one against yours. None of them sets a task. Test: `tools/page/reading.js`.

### Ten years beside each figure (0.116.0, item 425)

The outside report read every figure as a level. Thesis: keep a history in the simulation and
chart it. Counter: the simulation is the one thing two builds must run the same, and a history
inside it is state every save would have to carry. Synthesis: the page's half of the engine
(`crates/web`) keeps the last eleven year-ends of each realm (people, tools, unrest, the
exploited's clarity and organisation, strain, hunger, and the seat's treasury); loading a save
replays the years, so the record comes back by itself, and a start in year 160 keeps the years it
ran through. `trend_json()` hands it over; `spark()` in `16-region.js` draws ten years as a line
34 by 11, green or red by whether the realm wants it up or down, faint under a hundredth of a share
or two per cent of a count, so still figures do not draw the eye. Each line says itself in words
on hover and to a screen reader. Test: `tools/page/trends.js`.

### A graph in every figure of the top row (0.128.0, items 451 to 453)

Raven's QA note (6 December): the line's graph took the Overview's room, and graphs that moved
once a year showed nothing while watched. Thesis: rule 388, an open page holds still. Counter: a
graph is looked at for its motion. Synthesis: only a graph being watched moves. `histTick()` in
`16-region.js` keeps `realmTotals()` month by month from the moment play begins (the month's row
is replaced at each of the week's beats, so its newest point moves with them; 600 months at
most), and `trendPts()` puts the engine's years from `trend_json()` (or the seat's series, for
the line) before the first month. `openTip()` adds `trendHTML()` and `drawTrend()` for any key in
`TRENDS`, above the live rows, and `tipLive()` rebuilds both in every open tip at each beat. The
whole cell of a figure opens its tip. The line is read with `line_now()` (`Sim::line_now`, the
year's reckoning in `line_value()` on today's figures, the communes' months so far), so it moves
through the year; the reckoning at the turn of the year is the same function. Taking a seat or
loading a save calls `fitRealm()` in `10-map.js`: the realm's squares framed with a margin of
15%, measured the short way round the seam of a looping world, zoom held between 1 and the
map's most.

### Page tests (0.94.0)

`tools/page/run.sh` runs every page test on the built page: `save.js` (save codes, seven checks),
`smoke.js` (the game starts, the clock runs, every page and sub-page opens and the menu opens,
with no script error, in a landscape and a portrait window) and `no-game-names.js` (rule 387: no
player text in the page or the engine's data names another game; credits stay in comments).
Since then: `perf.js` (the desktop budget, 0.96.0), `pan.js` (the looping map pans by the drag,
0.97.1), `ground.js` (the ground's modes and the tile card, 0.98.0; a region's ground, 0.99.0),
`night.js` (day and night, 0.100.0), `living.js` (towns and armies, 0.101.0; fields, roads and buildings, 0.102.0) `weather.js` (the weather, 0.103.0), `trade.js` (goods on the map, 0.106.0) and `strata.js` (the five strata, 0.109.0).
They run before every release, beside the engine's gates.

### The page's words as data (0.95.0, item 345)

The page's standing words live in `crates/cli/assets/text/`: `glossary.txt` (every tooltip
term), `help.txt` (the "?" beside a heading), `goods.txt`, `seats.txt` (what playing each order
is like) and `about.txt` (what is in the build and what each version brought). Each entry is a
`[key]` with a `voice` (Seat, Engine or Record, from the flavour guide), an optional `title` and
one `text` line per paragraph. The build (`crates/cli/src/text.rs`) checks every file and sets
them into the page as one object, `TEXT`; `strata text` prints it. A slip in a file stops the
build with its file and line. Words the page composes from the world as it stands (the eras'
descriptions, toasts, figure windows, event cards) are still written in the page parts.

### The map's performance budget (0.96.0, item 401)

`tools/page/perf.js` opens the built page with `?bench` (which keeps a few figures in
`window.STRATA_BENCH`; without the flag nothing is kept) in a desktop window, 1280 by 720. It
measures the time to the start card, the new game behind it (160 years of history at the default
start), the size of the world and of one frame read from the engine, the engine's memory, the
page's memory, and the time between frames for five seconds of play and four seconds of panning
the map with the clock stopped (and, since 0.101.0, four more zoomed in on the seat, where towns,
banners, fields, roads and buildings are drawn). `perf-budget.json` holds the limits and the test fails a
release that goes over. At 0.96.0 the limits were a third above that day's figures; at 0.97.0,
with the larger map, they were set again: start card 5 s (measured 3.8 s), frames at p95 25 ms
(measured 16.8 playing and panning), the engine 32 MB (the design's own target; measured 26 MB),
the page 40 MB, one frame 32 KB. `cargo run --release --example genperf`
times the generator and the warm start natively; `--example histperf` times the opening history
and prints a fingerprint of its outcome, which a pure speed-up must leave unchanged.

Phones are not a target (Raven, 5 December), so no phone figure gates a release. `PERF_PHONE=1`
still measures a 390 by 844 window at density 2 with the processor slowed fourfold, for
information only. The game keeps its 16:9 frame.

At 0.96.0, desktop: start card in 2.1 to 2.4 s, frames at the screen's 60 a second throughout.
The engine held 5.6 MB; one frame was about 20 KB, the world 215 KB. At 0.97.0 the opening
history runs about an eighth faster, to the same bits, and a new game frees the old one before
it builds, and drops the generator's scratch layers as it goes, so the engine stays near 26 MB.

A Directorate's quota lever is a loan against the future: each point above the norm adds output
at once, wears out a tenth of that share of the plant each year (`STORM_WEAR`), and lets the
worn-out organise (`STORM_ORG`), as well as the anger and clarity it always cost.

### The look, first pieces (0.76.0)

Type (0.85.0): one block at the end of the stylesheet hands out every face, by what the words
are. Screen, `--font-display` DotGothic16: titles, headings, tabs, every button's label, a name
standing on its own (class `.nm` where markup needs it) and the counters, in whole dots
(`--px-s` 16, `--px-m` 24, `--px-l` 32 px at `--fs` 17). Ledger, `--font-data` Atkinson
Hyperlegible Mono: labels on figures, units, rows, tables, dates and a button's small print
(`--ld-s`). Book, `--font-editorial` Spectral (x-height matched with `font-size-adjust`): every
sentence; it is the default. Inscription, `--font-title` Cinzel: an era's name and an event's or
story's name. The corner mark is a logotype outside the rule: VT323 (subset to STRATA) at
`--fs` × 50/17, a whole multiple of its grid, at Raven's word (0.87.1). Glow only where something burns (the contradictions title). Dyslexia mode swaps
the book and inscription to OpenDyslexic. Bionic reading (off by default, `bionicPick` marks a
choice made with the button) only thickens book words and skips little words (`BN_SKIP`).
The thesis (0.82, after the memo) gave each of four roles a face, figures included; the
counter-case was Raven's at 0.84: the pixel figures were missed and the roles were handed out
by ninety scattered rules with no visible logic; the synthesis sorts by what the words are, and
keeps the big counters on the screen face as a JRPG keeps HP. The map as an atlas (0.86.0,
section 3): `atlasNames` sets each realm's name (its order's word dropped, `POL_WORD`) in spaced
16 px pixel capitals at the land cell nearest its centre, else just below or above, in its
mode's colour (yours `--own`); your realm first, then by size, skipping any that would overlap
another name or a seat's mark; at zoom 2.2 and over, region names under their seats. Frontiers
and coasts are one `Path2D` stroked as a dark casing and a bright line; lines between regions
of one realm are the middle half of each cell edge (dashes). A dotted graticule every 8 cells
across and 5 down. Formations side by side (0.87.0, section 6 as corrected): the five weaves
are tokens (`--weave-0` to `--weave-4`); the frame wears your order's accent and weave, and a
window wears the order of what it shows: the Region pane its region's (`data-mode` on the pane),
a neighbour's war window that realm's (`polMode`, read from the realm's name, which the engine
keeps to its seat's order), the seat picker the seat's. A protectorate under another order keeps
its own look inside your realm, and nothing in the look follows the calendar. Surfaces (0.88.0, item 385): one block at the end of
the stylesheet sorts every painted box by role, all mixed from the pack's palette: `--ink`
(deep pushed to black: every frame's outer line), `--well`/`--well-deep` (sunk fields and gauges,
with `--sunk`), ground (`--bg`), bar (`--panel`), window (`--surface`, lit by the pack's
`--lift`) and control (`--raised`); small windows (toasts, tooltips, the map card) float with
`--raise`. `paintTextures` draws `--grain` and the five `--weave-N` texel by texel at
max(1, round(devicePixelRatio)) device pixels a texel, per pack (`MAT`: grain, texel size, lift,
corner metal `--metal`), again whenever the density changes. Holding still (0.88.1, item 388): `render()` runs inside
`holdStill(pane, draw)`, which takes the block under the pointer (or, scrolled, the first in
view), redraws, finds it again by kind and steady words (`sigOf`: tag, class, data key, its
title or first words with figures masked) and scrolls by the difference; the alarm bar keeps
one line's height. `onClock(el, life, end, after)` gives the year card and banners their hold
under the mouse. Colour meanings (0.83.0, section 7):
`--mode-*` orders only, `--own`/`--sel` ivory, `--instab-*` warm family, `--conflict` rust,
`--consc` aqua, `--perf-up/down`, class composition `--class-0..3` (0.88.1: the pack's ground
tones, the ruling class lightest), how a class leans `--lean-0..3`; canvas code reads them through `S(name)`. Windows (0.84.0,
section 4): `--surface` slate gradient under `--dith` under `--corners` (bronze brackets,
`--bronze`); inner boxes (`.stratum`, `.work`, `.cause`) sit a step darker; pressed buttons and
queued decisions carry an ivory `--sel` ring. The mode `--dith` colours are `color-mix` values:
the old `var(--x)0b` form was invalid and dropped the whole background inside `.side`. Before 0.82:

Ported early from the look concept (milestone M3), at Raven's word. Lettering: `--display`
DotGothic16 for titles, `--mono` Atkinson Hyperlegible Mono for figures, `--read` Lexend for
prose; `body.dysfont` swaps prose to OpenDyslexic (the Dyslexic button, key `dysfont`). Lever
steps (`.steps button`) grow in height from the far left to the far right, with an inner bar;
`rest` marks the middle step, `edge` the two far ones. Tooltips (`openTip(el, lockNow)`) lock
when their bar has filled (`TIP_LOCK_MS` 1600, 0.79.2), at once on a tap, focus or the middle
button. `tipWatch` checks every pointer move: an unlocked tip whose word, own box and children
the pointer has left closes at once, unless the pointer travels toward it (`toward`, mouse
tendency); `closeLoose(level)` closes only unlocked
tips from a level up, so a chain of locked tips stays open while the pointer reads it.

Contradictions box (0.80.2): `meter()` inside `meterJuice` gives each figure a background from
`splot(col, v, calm)`, a dithered lump cached per theme, colour and tenth; `.feeding` takes
`--acc` from the largest non-aqua meter. `meterTrend` keeps a year of monthly values per meter;
the change sets `--dir` (sign, 0 under 0.01) and `--dur` for the `barflow` and `grainflow`
animations (0.80.3), phased by a negative delay from the clock; `--hot` brightens the text with
the value.

Particles (0.81.0): `juiceOf(key, v, col, calm)` gives a figure its attributes and a
`canvas.pfx`; `PFX` keeps per-figure state (`pfxState`: month, value, trend, `flash` when the
month's change is 3 points or a tenth is crossed upward, RNG `mulberry` seeded by world seed,
month and key). `pfxFrame` draws every `.juicy > canvas.pfx` at 3 CSS px a pixel: emission =
value x 45 a second running (14 paused); targets the present point, the maximum while rising,
short while falling. Used by the contradictions box and the top bar's hunger and unrest. Titles
(`h3`) use `--title` Cinzel.

Map view (0.80.0): `zoom` (1 to `ZOOM_MAX` 6) and the cell at the box's centre (`vx`, `vy`).
`view()` sets `cw`, `chh`, `ox`, `oy` from them, held so the land never leaves the box; every
layer (map, shade, sparks, wire chart, hit-testing in `cellAt`) draws through those four.
`zoomBy(f, px, py)` keeps the spot under the pointer; `panBy(dx, dy)`. Wheel, drag (a drag
suppresses the click for 250 ms), two-finger pinch, WASD and arrows held (`panLoop`), and the
`#mapzoom` buttons. The wire chart's splotch canvas is made at the whole-map size (`cw0`) and
stretched.

Themes: `PACKS` holds four palettes (Gruvbox, Phosphor, Mimeograph, Situation room) as values
for the `:root` colour variables. `applyTheme` sets them on the document; `recolour` refreshes
the arrays the map reads (`MODE_COL`, `ROT_COL`, `SUB_COL`) in place; the pack is saved with
the other preferences under `strata-game` and applied before those arrays are first read.
Biome colours stay fixed across packs.

The play log (0.79.0): where `window.claude.use("db")` and `use("user")` answer (the playable
build on claude.ai, declared with `db` rules `playlogs` read and write admin, `playlogs/{self}`
read and write interact, and `user`), `PL` keeps one document a game at
`playlogs/<user id>/runs/<game id>`: the run (`plogStart`, on Begin or a load), a line a year
(`plogYear`, beside the year's end card), a line at a fall or a reign's end (`plogNote`), page
errors, and `saveCode()`. Written at most every 20 seconds (`plogFlush`) and when the page is
hidden. Off with `plog: false` in the saved preferences (menu box `m-plog`).

The year's end card (0.77.0, item 374): `renderTicker` keeps last year's totals (`tickPrev`)
beside this year's; when the year changes it calls `yearCard(prev, now)`, which fills `#lvup`
(a `.win` window with a `.plate`). `legendBanners` keeps the year's weightiest legend in the
realm (`KIND_RANK`) as its Record line. Not shown at speed 5, while a card is open, or with
`lvup: false` in the saved preferences.

### Where the controls are (0.16.0)

Milestone M1. Thesis: every block of the page explained itself in a paragraph and every control
had a tab of its own. Counter-case (the player's, on 0.15): the paragraphs are read once and
then only take room, and a control kept apart from the thing it moves is not found. Synthesis,
as in Victoria 3: the words go one hover away and the control goes on the row of the thing.

- `qm(title, text)` turns a standing paragraph into a "?" beside its heading. It files the
  text in the glossary under `why:<title>` and uses the same tooltip as every other term, so it
  opens on hover with a mouse and on a tap on a phone.
- The Build page (`queueHTML`) is the queue and then one row for each building, summed over the
  realm; under a row, each region with − (strike the newest order there), + and +5.
- The realm's market table (`marketHTML` with a seat) carries the state's hand on each good in
  its last column. `handRow` opens the five settings under the good's own row, with what each
  brings in or costs a year. The region's table keeps the labour column instead.
- `causeAnswers` lists, on each of the three answers to a cause, the price and what follows.
  These are read from what `Sim::answer_cause` does, which is fixed: the page says so and
  shows no odds.
- Since 0.17.0 there is no Levers tab. `leverHTML` draws one lever and `LEVER_HOME` names the
  page each belongs to (investment with Build, the take with Books, hours, quotas, wages and
  shares with Classes, armed men with Causes); `withLevers` puts them under that page's heading.
  The strip under a lever (`foreTone`) colours each setting by its forecast against leaving the
  lever as it is: green a better line with no more unrest, red worse on both or the order
  falling, yellow a trade. Each contradiction on the Overview carries a link to the control
  that moves it (`goLever`, `leverFocus`), and hunger and unrest open their windows.
- Tried and left out (1 December): a duty on each good at the border, on imports or exports,
  two strengths each way. Measured with the bite check before any page was built for it: all 32
  settings moved every outcome by 0 to 1%. What crosses a border is too small a share of any
  good here for a duty on one good to matter, so the buttons would have been decoration. The
  general stance bites because of what it adds at home (sheltered works, dearer bread), not
  because of the flow. Duties wait for trade itself to matter (items 88 and 253, milestone M4).
- A border shows open, tariff and closed. A border set the same as the general stance is sent
  as "follow the general stance", so there is no fourth button.

### Event windows (0.18.0)

Milestone M2, slice 1. Thesis: the brewing boxes told the story of a trouble well and stopped
there; the decisions sat on a tab of their own, the same four buttons whatever was happening.
Counter-case (the player's, on 0.15): a box that warns and offers nothing "doesn't seem to do
anything", and a decision belongs where something is happening, "like a little quest".
Synthesis, from Crusader Kings' event window and Victoria 3's journal: a thread opens as a
window, and the choices in it are the ones that bear on that thread.

- `eventCard(key)` draws the window for a thread (`cause:`, `strain:`, `war:`, `dil:`). It
  shares the frame, the closing and the links of the hunger and unrest windows (`.figwin`),
  stops the clock while open, and selects the thread's region so the map shows it and the
  rest times of its acts are known.
- What it offers: for a cause, the cause itself with its three answers (`causeCard`,
  `causeAnswers`); for a strained province, the risk reading (`riskHTML(s, reg)`), region acts
  (`actBtns`: hear petitions, garrison, grain when hungry) and the levers; for a neighbour in
  arms, the arsenal, the armed-men lever and the War tab. Then the decisions whose effects
  match that kind of trouble (`EV_HELPS`, `decBtns`). Nothing that does not bear on it.
- Every act, answer or decision taken in a window is written into the thread as a beat, so
  the story so far includes what the player did.
- There is no Decisions tab. `isProject` sorts decisions by their effects: one that raises
  land or tools is a project and sits on the Build page; the rest are acts of rule and are
  listed whole in the unrest window (and those that feed people in the hunger window), so
  each stays reachable when nothing is brewing.
- Open question, not built: choices that can fail. Every effect shown is certain today,
  because the engine's decisions and answers are. Odds need an engine rule and the bite
  check, and an answer on what the roll is made against (item 258).

### Laws by question (0.19.0)

Milestone M2, slice 2. Thesis: each order had three laws, each its own switch. Counter-case
(the player's, on 0.15): three buttons read as a decisions tab; "laws are not mere decisions,
but until otherwise repealed or changed, reshape socioeconomic material reality". And Victoria
3's point: a realm never has no rule on who works how long; two answers to one question cannot
both stand. Synthesis: a law names the question it answers (`group` in `laws.txt`), and there
is one law to a question.

- `Sim::rival_in_force(l)` finds the law in force with the same group. `enact_law` strikes it
  (`strike_law`, with what a repeal undoes) before the new law takes effect, whether the new
  law came by a bill or by decree. A rival may be tabled while the law it answers stands; the
  bill moves by the sides' weight on the new law, as any bill does.
- With no law on a question, custom rules: nothing binds the levers. A repeal is still a bill
  of its own and returns the question to custom.
- Every order but the warband has three questions with at least two answers each (a test holds
  this). New laws go at the end of `laws.txt`, because saves name laws by their place in it.
- The page: `lawsHTML` lists the questions (`lawGroups`), `lawCard(i)` is the window for one
  law, `billHTML` the bill on the table. "Each year it stands" is a tenth of the law's effects
  on mood, organisation, clarity, unity, wages and tribute (`lawYearly`), which is what
  `standing_laws` applies.
- Not built: laws that change what can be built or who owns it, and other realms passing laws
  of their own. Both belong with the world's economy (M4).

### Classes as cards (0.20.0)

Milestone M2, slice 3. `classesHTML` draws a card for each class of the realm (`F.cls`), ordered
by its place (rules, middle, works, unwaged) and then by size. `classFace(k)` draws a face for
the class from the same part sets as named people. "Lives on" is the class's income a head,
where 1.00 is bare subsistence; its words compare it with the realm's mean, because what counts
as enough here is social, not a fixed multiple. A class is matched to a side on a bill by name
(`s.sides`), and the card lists the laws that side is for and against (stance beyond a quarter
either way) with links to their windows, and the class's own causes with links to theirs.
Not shown yet, because the engine does not keep them by class: what each class pays in the
take, and which goods it goes short of.

### The War page (0.21.0)

Milestone M2, slice 4 (items 265 and 34). Raven on the War tab of 0.15: "no clear idea of war
exhaustion, no clear idea of demands." The model is Victoria 3's peace screen and its war
support tooltip.

- Thesis: a war is a score on a front, and it ends when the front says so.
- Counter: wars end when one side can no longer make its people carry them. A front at +12
  says nothing about who gives in first.
- Synthesis: the front still decides what can be taken, and each side has a **will to fight**
  reckoned from what the war has cost it. The side that runs low writes to the other.

`Sim::war_support(wi, mine, year)` (`war.rs`) returns the figure and its causes: 100, less 6 a
year of war carried (to 60; the player's realm carries `seat.weary`, the other side the years
of this war), plus 15 times the score for the side ahead or less 30 times it for the side
behind, less 15 a province lost in this war, less 40 times the side's unrest (weighted by
people), less 20 for the player when the treasury is empty. It is read by `would_offer`
and, since 0.24.0, by the giving-in rule below.

`Sim::prizes(wi)` names the province each side would take, by the same pick a breakthrough
makes. `War` keeps `dead` (people lost in the front provinces, each side), `offer`,
`offer_left` and `offer_wait`.

**Letters.** Each day of a war with nothing on the table and no wait running, `would_offer`
is asked: their will at 25 or less and the front at +20 or better for the player: they offer
the province (terms 1), unless it is their last (`yields`, since 0.24.0). Their will at 50 or less and the front under +50: a white peace
(terms 0). Their will at 60 or more, the front at −50 or worse and the player holding more
than one region: they demand the province (terms 2). An offer stands a year (`OFFER_STANDS`);
then, or when refused, they wait three (`OFFER_WAIT`); none comes in a war's first year.
`answer_offer(wi, accept, year)` concludes the peace on those terms without asking
`peace_open` (that is the point: an exhausted enemy gives what the front has not won), or
refuses. A refusal or a lapse of terms 0 or 1 by a realm with two or more years of war carried
adds `REFUSAL_UNREST` (0.03) across the realm. No dice are thrown for any of it, so the
day-by-day history of a game with no war is untouched and the unplayed table is as pinned.

**The page.** `warCard(w, wi, s)` draws one war: the letter if there is one (Accept, Send it
back, each with its consequences), the front with the province at each end, both wills
(`willHTML`), what the war costs against the treasury, and the three terms the player can put
(`peace_open` is unchanged), each naming its province and, when closed, what would open it.
`warClick` serves the buttons from the War page and from the war's event window, which shows
the same card. A new letter is written into the war's thread and stops the clock
(`mayStop("offer", …)`), or comes as a letter banner when stops are off.

### The balance pass that closed M2 (0.24.0)

Raven chose "Balance pass, then I play" (1 Dec, 1:26 AM PT). Two findings from 0.21 were open.

**Giving in (item 277).** After Victoria 3's capitulation.

- Thesis: the will to fight is a reading. The player sees it; only the enemy's letters use it.
- Counter: then it is a label without a mechanism. A realm at zero that fights on as before
  has no limit on how long it can make its people carry a war, which is the one thing the
  figure claims to measure.
- Synthesis: at zero a side gives in. `Sim::give_in` (`war.rs`, from `step_wars`) concludes
  the peace with the province the terms name passing to the other side. Both at zero: nothing
  changes hands. `Sim::gives_up(wi, mine)` is the province a side gives up and whether it is
  its holder's last. Nothing is thrown, and no mood is pushed by the rule itself (the peace
  that follows is the old one, with its old relief: item 288).

**A realm of one region (item 292, 0.24.1).** 0.24.0 let a side with one region left fight on
until the front decided, as Claude's default, to leave a new player room. The coordinator
settled it by Raven's standing rule (when in doubt, copy Victoria 3): a realm that gives in
with one region left is annexed, the player's included. To keep the room, the page stops the
clock when her will is at 20 or less with her last region at stake (`dangerNow`, "spent").

`Sim::yields(wi, mine)` is the same province, but never a last one, and it binds the
letters: no side offers, and none is asked for, its last region.
Two in three realms of a mature world hold one region, and in 0.21 an exhausted one would
write itself out of existence with the front at +20. That, not the thresholds, was what made
conquest easier.

Measured over 48 worlds an order (regions taken in all reigns, the bot that makes war when
stronger and takes every prize): lords 4.5 at 0.20, 5.5 at 0.21, 4.4 now; capital 3.7, 4.6,
4.3; the Directorate 6.4, 6.5, 5.9; councils 5.2, 5.8, 5.6. The bot that never makes peace
took 4.4, 3.0, 3.4, 2.9 at 0.20 and takes 3.3, 2.2, 2.9, 2.0 now: war without end costs it
provinces. First reigns are inside the noise of the set. The thresholds of the letters
(25, 50, 60; +20) were left alone.

The page says what zero means under each side's figure, and warns once (a notice, not a
stop) when the player's own will is at 20 or less with a province to lose.

**Upkeep (item 278).** The engine was right and the page was vague. Soldiers are raised in
every region under the flag, whatever order it keeps (`military` counts them too), so upkeep
is 12 a year and 6 for each further region. The Regions figure counts only regions that keep
the player's order. The cost line now gives the sum, and the "?" beside it the difference.

**What M2 serves and what it does not** is recorded in the changelog for 0.24.0.

### Choices that can fail (0.22.0)

Milestone M2, slice 5 (item 273). Raven on event windows: options should be "usually double
edged, not obviously good, and not even always obviously guaranteed to work out", and every
button should say "how likely each consequence is". On a decision card (30 Nov) she chose
what a risky choice rolls against: "the realm's own figures", not a leader with stats.

- Thesis: an answer does what its button says, so a ruler can plan.
- Counter: then repression is a lever and not a gamble. Soldiers sent against a crowd have
  broken it and been broken by it; a leader offered a pension has taken it and has read it out.
- Synthesis: the two answers to a cause that use money or force can fail. The chance is
  reckoned from what the realm has in that place and is shown before the choice is made.

`Sim::answer_odds(k, what)` (`causes.rs`):
- Repression: 0.55 + 0.6 x the region's repression (`Region::repression`: three times the
  state's share, plus a fifth for a militia) - 0.5 x the crowd (the cause's strength times
  0.5 plus its class's organisation) - 0.1 a rung - 0.2 when the treasury is empty, held
  between 0.10 and 0.95.
- A pension: 1.05 - 0.45 x the cause's strength - 0.4 x its class's clarity, held between
  0.15 and 0.95, for a leader who is of the movement. An adventurer: 1. A zealot, or a cause
  that read an offer out in the last two years: 0 (the answer cannot be given).

The throw (`answer_roll`) is made from the cause's own state and the month, not from the
world's dice, so answering a cause changes nothing elsewhere and a saved game replays the
same. `Sim::last_try` keeps how the last try came out; the page's `answer_cause` call
returns 1 when it worked and 2 when it was tried and failed.

When repression fails: strength +0.1, a rung up, and a fifth of the region's stock of arms is
lost; the leader is not taken. When a pension is refused: nothing is spent, strength +0.05,
and the cause is `spurned` for 24 months (`SPURNED`): no pension can be offered there until
they pass. The first cut barred the leader for good and added 0.1 strength; the bite check
showed "always buy off" then moved risings by 5%, so it did not count as a choice.

Neither failure pushes unrest, clarity or organisation directly (0.22.1). Raven's rule of
1 Dec 2026: choices act on material things (grain, hours, wages, land, arms) and add no new
direct mood effects. Effects of that kind shipped before the rule are item 288.

Only these two answers roll so far. Region acts, acts of rule, laws and the answers to a
question are still certain (item 287).

The page (`causeAnswers`) writes both outcomes on the button with their odds and folds what
moves them into a "?". `answerCause` tells the outcome in a banner and in the cause's story.

### Movements (0.23.0)

Milestone M2, slice 6 (item 261, the page half). Raven: "I feel like causes shouldn't be
confined to a single area unless they're some small nationalist uproar or something, like
how movements work in victoria 3."

- Thesis: a cause is a class in one region with one grievance. That keeps it on the ground.
- Counter: a demand for a law, an easier take or peace is a demand on the realm. Five
  district leagues that each want their own answer are five quarrels, not a movement.
- Synthesis: the regional cause stays as the material base (no chapter without its own
  grievance in its own region) and becomes a chapter. Chapters that want the same thing of
  the realm are one movement, seen and answered as one.

What is built is on the page (`movements`, `moveCard`, `answerMove` in `game.html`):
kinds whose demand is on the realm (`WIDE`: the take, open borders, a tariff, peace, and the
three that want a law) are grouped by kind. Support is the people of each region with a
chapter, counted by that chapter's strength, over everyone the player rules. Conceding is
one act (it already was: a lever step, a stance, a bill, a peace). `answerMove` sends
pensions or soldiers to every chapter, calling `answer_cause` once for each, so each
chapter throws against its own region's figures.

The engine half came in 0.31.0: see "One body, one ladder" below. Until then the name was
ahead of the mechanism (a chapter spread only to a neighbouring region and climbed alone).

### Capital's base (0.25.0)

Built in the contradiction-engine thread and landed here; the pension retune is this
thread's. The first change to the engine core since the milestone process began, so the
pinned unplayed table moved, once and on purpose (0 figures outside their bands, as before).

- Thesis: capital ran on Keen's debt-led investment rule. It held the profit share near the
  floor at which worn plant can just be replaced: 59% of capital's years were under it.
- Counter: Marx's accumulation alone (invest out of surplus, a capital-output ratio that
  rises with plant) read most workers as in want, because "enough" was a fixed 0.7 of output
  a head, and output a head is exactly what accumulation raises.
- Synthesis: necessary labour is the class's own custom (Capital I ch. 6), and a crisis
  writes capital down until what survives pays again (Capital III ch. 15). Capital's years
  under the floor: 59% to 15% over sixteen worlds (`--example necessary`).

What runs, under capital only (`crates/sim/src/triangles.rs`, called from `produce` and
`crisis` in `history.rs`):

- **Accumulation out of surplus.** `invest_share(pi, nu)`: owners plough back surplus by how
  well capital pays (nothing under a 2% rate of profit, all they do not eat above 12%; they
  eat a quarter). `capital_output(tools)`: the capital-output ratio is 3 at four tools a head
  and rises with plant, so the rate of profit falls as plant grows. Surplus neither ploughed
  back nor eaten adds to the pile of unsold goods.
- **"Enough" as custom.** `Region::custom` carries the working class's real income forward
  over 25 years (`keep_custom`). `Region::necessary()` is 0.85 of it at today's prices, never
  under the bread line, and `Region::enough()` returns it under capital. Labour power has a
  value only where it is sold, so other orders keep the old line.
- **Crises write capital down.** `devalue(r)` sets `Region::book` (what the plant is worth on
  the owners' books, 1 when new) to what pays the rate at which accumulation keeps pace,
  never under 0.3. `renew_book` restores it as new plant replaces old.
- `STRATA_KEEN=1` brings back the old rules for comparison, in native runs only: with it the
  unplayed table is byte for byte the table pinned before 0.25.0 (checked).

Not built, and labelled as such: the five contradiction triangles are read every year into
`Region::tri` and act on nothing. Crises still come from summed strain. Moral depreciation
and plant by year of purchase sit behind their own switches, off.

**The pension, retuned.** On the new base a cause under capital regrows in months (mean
strength 0.91; half are led by zealots, who take no pension), and eight months without a
voice moved risings 4% where the gate asks 10%. A bought cause now has no leader for a year
(`BOUGHT_HEADLESS`) and cannot climb a rung for a year and a half (`BOUGHT_REST`): 20%. It
acts on the cause's organisation; the grievance is untouched and no mood is pushed.

**Capital's aims.** The tiers keep their rule (an idle ruler reaches the first in about half
of worlds, a steward who builds the second in about two thirds, a builder the third in about
a quarter). On the new base an idle line still ends near twice where it began, a steward's
passes five times in two thirds of worlds, and a builder's median is twenty times, so the
tiers are 2, 5 and 28 (were 1.5, 5 and 12).

**What the bots say, and what is not answered.** Over 48 worlds, mean first reign under
capital: idle 35 to 37, steward 72 to 74, builder 66 to 90, sumptuary 80 to 94, patron 73
to 94, conqueror 70 to 55, rescue 54 to 35, squeeze 18 to 22. Patient rule is now very safe
and reckless rule is as deadly as before. Raven's rule is that success should breed its own
threats; on this base it does not yet (item 294, for M4). Five options under capital bite at
10 to 12% (item 295).

**Two tests asked more than the rules promise** and had passed by the luck of one history.
The grace of a new hand covers the regions she rules, not a province under her flag that
keeps another order; a seat may come with an estate already standing. Both now ask the rule.

### One set of rules (0.26.0)

Milestone M4, item 291. The design audit at 0.20 found that since 0.12 the player's realm ran
rules the rest of the world did not: buildings counted, jobs shaped by them, strikes that
emptied them. Thesis: flip the flag and count every region. Counter-case, measured: with
every region counted on the old rule, capital held 80% of the map in years 80 to 160 (51%
pinned), hunger under it fell to 0.03, communes vanished from the first eighty years and the
median world ended with 233,000 people (144,000). A counted region was much richer than an
uncounted one, so the player had been running a richer economy than the world. Synthesis:
find the rule that made the difference and settle which side was right.

- **The cause was one line.** `count_plant` kept `plant = max(plant, usual)`: a trade kept
  the most the usual pace had ever given it. Hands move between trades every year, so room
  piled up for nothing: for 68 hands in 100 after twenty years, for more people than there
  were after 160, and output a tenth to a fifth higher, with nothing ordered.
- **The rule now.** `Region::usual_was` holds what the usual pace had put up at the last
  count. Each year `plant = usual + (plant - usual_was).max(0)`: the usual part follows its
  trade up and down, and only what a ruler ordered past it stands whatever the trade does.
  A realm nobody orders for is half housed exactly, as the uncounted world was.
- **Counted everywhere** (`plant::count_all`), from year one, and never uncounted: buildings
  outlast a change of order and a conquest. Building sites go with the ground they stand on.
- **What this turns on in every realm:** strikes empty buildings (`Region::struck`; in an
  unplayed world the mean yield of buildings runs 0.96 to 1.00), jobs follow buildings
  (`shape_jobs`), hands are pulled to open room, and the working share under capital and the
  Directorate comes from the classes present (`wage_share_of_people`).
- **Capital's rulers pay the player's pension** (`BOUGHT_HEADLESS`, `BOUGHT_REST`) when they
  buy a cause's leader in `causes_year`.
- **Still seat-only, and so still a stand-in:** ordering buildings, levers, the hand on each
  good (other rulers favour one good: `rulers_priority`), laws, works paid from a treasury,
  acts, odds on answers to causes (other rulers answer by their order's habit, once a year,
  on a coin), war upkeep and will. Causes born of buildings (`Charter`, `Hours`, `Rotation`)
  need building past the usual, so none arise where nobody orders. This is the second
  half of item 291, and it will move the table again: rulers who build change the world.
- `STRATA_SEAT_ONLY=1` (native runs only) restores the old rule; with it the unplayed table
  is byte for byte the table pinned at 0.25.0 (checked).

The table against 0.25: capital 51% of the map in years 80 to 160 (same), 38% in 160 to 240
(31%), 27% after 240 (18%); changes of ruling order a century 25, 32, 30, 32 (19, 29, 31, 28);
realms at year 160: 15 (10); people at year 300: 153,000 (144,000). 0 figures out of band.

Bots, 48 worlds, mean first reign against 0.25: capital Idle 43 (37), Steward 75 (74), Builder
92 (90); councils Idle 50 (48), Builder 83 (85); Directorate Idle 58 (50), Builder 89 (94);
lords Idle 65 (72), Steward 87 (75), Levier 29 (48), Rescue 90 (70). The Directorate's line
for an idle ruler gains 0.55% a year (1.16%), so its aims moved to 1.15, 2.0, 3.3 by the
usual rule. Item 294 (patient capital too safe) stands as it was and is the test of the
engine thread's next build.

### Capital's crises come from its contradictions (0.27.0)

The first layer of the contradiction engine to act (design: the engine thread's document;
code: `crates/sim/src/triangles.rs`). Until now the five triangles were read every year and
acted on nothing, and every order broke from hand-weighted strain sums. Thesis: switch every
order at once. Counter-case: each order's limits were measured separately and the lords'
and councils' shadows did not yet pass their bars. Synthesis: one order at a time, capital
first, each as its own build with its own test.

- **The rule.** `Triangles::read` gives each layer a tension, 1 at its limit. Three layers
  are antagonistic (`ANTAGONISTIC`): forces and relations (goods unsold and hands the plant
  will not hire, through the rising class), surplus (profit against what renews the plant,
  or the employed below the bread line), and class power (the organised and clear-sighted
  against the rulers' organisation backed by force). `Triangles::crisis` is true when one
  has stood at its limit `HOLD_YEARS` = 2 years in a settled order. For a switched order
  (`triangles::switched`, capital by default) `Sim::risk` returns that as the chance and
  `Sim::crisis` breaks on it, naming the layer (`crisis_label`). Capital keeps its seven
  years between crashes. `crisis_outcomes` (how a crisis ends) is unchanged.
- **What the page reads.** For a switched order `Sim::risk` gives the three tensions as its
  feeds (`antagonism_words`) and the highest as `near`, so Rupture risk shows what decides.
  The strain map and the strain meter still show summed strain, which under capital now
  decides nothing by itself; the glossary says so.
- **The warning (0.27.1).** `Triangles::outlook` is each layer's tension as it stands to be
  in two years. Only one entry is a projection: capital's surplus layer, which runs the
  engine's own wage law forward with employment on its trend (the reserve army dries up,
  wages outrun productivity, profit falls). Over 16 worlds it reaches the limit three years
  before a capital crisis where the tension itself gives one, and 89% of those warnings come
  true within four years. `Risk::ahead` carries it to the page, which says "heading for its
  limit" and turns Tense. The other entries are this year's tension plus twice last year's
  rise: a trend, not a model, and the page does not show them. Nothing in the engine reads
  `outlook`, so the table is byte for byte the 0.27.0 one.
- **Not switched:** lords, councils, the Directorate (`STRATA_TRIANGLES` takes `lords`,
  `councils`; `none` restores strain for capital). Item 296, the organisation taper, waits:
  with it "gathered in the works, they organise faster" was carried only by the flat union
  bonus, so density in `consciousness()` must first read how many are gathered in works.
- **Measured (48 worlds):** a capital crisis every 10.6 years (bar 7 to 13). Bots, mean first
  reign, 0.26 to 0.27: Builder 92 to 63, Steward 75 to 64, Idle 43 to 38, Sumptuary 93 to
  60, Patron 95 to 59, Levier 67 to 32, Reform 70 to 53, Squeeze 23 to 20. Item 294's test
  (a builder meets crises as an idler does and its first reign comes down to the
  steward's) is met. Capital's aims are 1.5, 5, 11.5 by the usual odds rule.

### Every ruler keeps a treasury (0.28.0)

Milestone M4, the second half of item 291 (first slice) and item 297. Until now only the
player kept a treasury. Every other realm built its works for nothing and ordered no building
past the usual pace. Thesis: give every ruler the player's purse and the player's price list
and let them build. Counter-case, measured: a level of building cost 2 to 9 in all and a realm
takes in 30 to 170 a year, so money limited nobody; with rulers free to order, every realm was
fully built by year 80 (output up two fifths, hunger under capital 0.02). At eight or twenty
times the price it was still built out by year 160, because those treasuries pay for no army,
no pension and no act and sit at 600 to 900. Synthesis: one price for everyone, set where
building is a real choice for the player, and a labelled stand-in for what other rulers may
spend on it until they carry the player's other costs.

- **The purse (`rulers.rs`, `Purse` on every `Polity`).** A treasury in the player's units
  (thousandths of the capital region's yearly output), fed by the same take through
  `purse_income`, paid in by the day at last year's pace and settled when the year closes
  (`purse_day`), leaking above the same 300 (not under lords, as for the player).
- **Works are paid for.** A realm nobody plays pays for its roads, schools and granaries
  from that treasury (`works.rs`).
- **Rulers order buildings (`rulers_year`).** Once a year, with fewer than two sites open, a
  ruler looks over the regions of its own order for the good that is shortest or dearest
  (shortage plus half of what the price stands above 1), leaning a tenth toward what its
  order has always pushed (`rulers_priority`) and toward grain where people go short. If
  that reaches `WANT` (0.12) it orders one level there, provided the building fund holds the
  whole price and the treasury holds what is already owed, the price and a season's income
  over. Sites are worked by the same `plant::work_sites` the player's are: paid by the
  month, drawing tools, raised when done. A site goes with the ground it stands on.
- **The stand-in, labelled.** The building fund takes `BUILD_SHARE` = 0.03 of a year's
  income and holds at most five years of it. That is a fixed budget, not a decision: these
  rulers have nothing else to spend on yet. It goes when they carry an army, pensions and
  acts (later slices of 291).
- **The price (item 297).** A level costs three times what it did, for everyone: a farm 4.5
  a month for a month and a half, a forge 9 for three. At the old price the builder bots'
  line under capital rose 28% a year and nothing was a choice; at ten times, building under
  capital paid no better than stewardship (5.2% a year against 5.0%), which the bite check
  also caught (Mine 9%, Archive 10%). At three times all 191 options bite.
- **Taking a seat** hands over what the realm's ruler had on order in the regions that
  become yours (`take_seat`).
- **The page.** A region you do not rule says what its rulers' treasury holds and marks what
  is on order there. The Buildings panel says other rulers build out of about a thirtieth of
  what they take in.
- **Switches (native only):** `STRATA_RULERS_IDLE` (no orders), `STRATA_WORKS_FREE` (works
  cost other realms nothing), `STRATA_PRICE` (a multiplier on the price; 0.333 is the old
  one), `STRATA_SHARE`. With the first two set the unplayed table is the 0.27.0 one, byte
  for byte. `cargo run --release --example purses` prints treasuries, income and building by era.
- **Measured.** Unplayed table re-pinned, 0 figures out of band; capital 15 / 52 / 29 / 24%
  of the map by era, 223,000 people at year 300 (204,000). Realms stand 0.05 built over the
  usual at year 160 and 0.09 to 0.20 at 300; capital's rulers have raised 2.5 levels by year
  160, the councils 5.8, the Directorate 5.2. Lords raise almost nothing: they are seldom
  short of what a building makes, and their treasuries pile up unspent (thousands). Bots,
  mean first reign over 144 worlds, rulers building against idle: capital Idle 40 (37),
  Steward 68 (63), Builder 74 (69). Over 48 worlds the same steward read 81 against 62:
  a mean first reign over 48 worlds wanders by ten years, so aims and item 294 are now read
  over 144. Aims by the usual odds rule: capital's first 1.4; the Directorate's 1.2, 2.25,
  3.0; the councils' 1.06, 1.65, 2.3 (a builder's line there climbs slower at the new price).
- **Still the player's alone:** levers, levies and aid on single goods, laws, acts, answers
  to causes with odds, war upkeep and the will to fight.

### Investment follows sales (0.29.0)

From the engine design thread (its block in `produce()`, `triangles::unsold`, `sales_on`).
Thesis (0.25): owners invest out of surplus as the rate of profit allows. Counter: surplus
value is only realised when the goods are sold; a year's output left in the warehouses is
profit on paper, and an engine in which it is ploughed back has one road to crisis (wages
squeezing profit), so every crash read "profit too thin" eight or nine years apart.
Synthesis (Capital II ch. 21, III ch. 15): `unsold(r)` reads the market's stock against a
year's demand (every good but grain); what was added to it this year is surplus not
realised, taken off the profit that sets accumulation and counted as unrealised.

- **Measured (engine thread):** a capital crisis every 9.6 years; breaking layer at crises
  surplus 2,884, class power 397, overproduction 339 (9 before); gaps p10 7, p50 8, p90 15.
  The outlook warns three years ahead and 83% come true within four. Bots, capital, 144
  worlds, mean first reign: Idle 40 to 37, Steward 68 to 63, Builder 74 to 66.
- **`STRATA_SALES=off`** (native only) restores the 0.28.0 rule.
- **What it did to the bite check, and the answer (build thread).** "building: Atelier" fell
  to 9.5% (output a head), under the bar. Tried and measured: the Atelier's price (at 0.6 to
  0.8 of it the bite stays 9 to 11%: housing saturates, since only the comfortable buy fine
  goods); counting goods unsold as an outcome (the Atelier moves them 6%); slowing the wear
  of the rulers' unity (2%). What bites is making the card true the way the Arsenal's is.
  `Region::atelier`: a luxury trade housed past the usual adds `ATELIER` (0.16, the
  coefficient of the state's favour for luxuries) times its share housed over to the yearly
  gathering of the rulers' unity, except under the councils. `Region::archive`: a data
  trade housed past the usual takes `ARCHIVE` (0.05 of clarity; at 0.29.0 also 0.02 of
  organisation, dropped at 0.30.0) times its share housed over from the primary ruled
  class each year. Both sit in `consciousness()`, act through standing buildings, and hold in every
  realm. They are still thin (Atelier 11% on the rulers' grip, Archive 14% on clarity over
  a ten-year window, because a trade fills its buildings slowly): item 295 stays open.

### Gathered, they organise (0.30.0)

Milestone M4, item 296, the rotors audit's first recommendation. Thesis (v0): how thickly the
ruled are gathered is a constant of the order (capital and the Directorate 1.0, the councils
0.9, lords 0.55), and unions, sects and councils add a flat bonus to the primary class's
organisation each year. Counter: since 0.12 buildings say where people work, so the constant
ignored the one thing the player and every ruler now decide; "gathered under one roof they
organise faster" was carried only by the union's flat bonus; and that bonus, the one gain
with no `(1 - org)` on it, pinned the commoners under the councils at 0.99 in every era.
Synthesis:

- **Density** in `Sim::consciousness` is the order's constant times
  `GATHER0 + 2 (1 - GATHER0) housed_all()` with `GATHER0` = 0.75: 1.0 at the usual pace,
  1.25 fully housed, 0.75 with nothing housed. Marx's point that the factory gathers the
  class, read off what was built.
- **The taper** (`triangles::taper_on`, on): the bonus 0.04 union + 0.03 sect + 0.05 council
  is multiplied by `1 - org`.
- **Switches (native only):** `STRATA_GATHER=0` and `STRATA_TAPER=0` restore each; with both
  the table is the 0.29.0 one byte for byte.
- **Measured.** Unplayed table re-pinned, 0 out of band. Organisation under the councils
  0.77 to 0.83 (0.99), under capital 0.45 to 0.57 (0.46 to 0.63). Councils 21 to 22% of the
  map after year 160 (26 to 27%), the Directorate 39 to 49% (36 to 42%), 218,000 people at
  year 300 (227,000), a capital crisis every 9.1 years. The road is `crisis_outcomes`: "the cadre turned the councils into a
  Directorate" weighs `cad (1 - com) 3`, which was near nothing at 0.99 and is about
  twenty times that at 0.78; and a gathered class under capital raises the threat that
  fuses owners and security contractors. At `GATHER0` = 0.5 (fully housed half again as
  fast) the largest realm at year 300 held 13 of 24 regions, outside the band, so the slope
  was halved. These shares wander by five points or so between one variant and the next:
  the Directorate's weight in the late world is a thing to watch, and the order is due a
  rework in the expansions.
- **The Archive** (0.29.0) took 0.02 a year from the organisation of the ruled as well as
  0.05 from their clarity. Fully built that outweighed gathering six to one and failed the
  test that those gathered under one roof organise faster; bots had capital's builder at 80
  years against the steward's 68. `ARCHIVE` is now the clarity figure alone.
- **Bots (144 worlds), mean first reign:** capital Idle 45, Steward 71, Builder 76 (aims
  reached 54%, 60%, 26%); councils 44, 78, 71 (53%, 62%, 20%); Directorate 61, 90, 96, its
  aims moved to 1.2, 2.55, 3.35.

- **Reworked at 0.30.1 (the gate rule, item 289).** `Region::atelier` and `Region::archive`
  pushed cohesion and clarity straight from a building standing. They are gone. The route
  is now consumption: `Region::plenty(g)` is how much more of a good a coin buys than at
  par (0 at par, 1 at `PLENTY` = a quarter more, cut by shortage; demand in `goods.rs` is a
  budget over the price, so this is the good actually bought). `Region::furnished` adds
  `ATELIER` (0.16) times the plenty of luxuries to the yearly gathering of the rulers'
  unity, except under the councils; `Region::on_file` adds `FILES` (1.0) times the plenty
  of data to `propaganda` in `consciousness()`. A building acts by making its good cheap,
  and so does trade or a subsidy, in every realm. Bite: Atelier 11% (causes risen; the
  rulers' grip 8%), Archive 12% (hunger; clarity 8%). Table re-pinned, 0 out of band:
  councils 22 to 25% of the map after year 160, the Directorate 34 to 45%.

### A world in motion (0.30.2)

Item 217. `Sim::new` ends with `warm_start`: a scratch clone runs `produce` for every region
and twelve `market` months, and the world takes from it only `output` and `market` for each
region. Before this the first year's markets ran on an output of nothing (floored at 1) and
the opening split of labour, and every seed read hunger 0.55 to 1.0 in year one (market
want 0.39). After it the market's want in year one is 0.03 to 0.04 and year one looks like
the years that follow (about 0.55 at the largest quiet seat under the lords, their own
leanness). The clone uses its own copy of the dice, so the world's are untouched.
`STRATA_COLD_START=1` restores the old opening.

### Weekly markets (0.91.0, item 194)

Markets are reckoned every week since 0.91.0, on days 0, 7, 14 and 21 of each month, the days
building sites are worked (`goods::TICKS` 4, `goods::CALLS` 48 a year). Thesis (0.8 to 0.90):
once a month, on the 15th. Counter: the clock ticks by the day and the player's orders land the
next day, so a price she moved waited up to a month to answer, and the page's prices sat still
for weeks. Synthesis, after Victoria 3, whose prices move weekly: a week, with every monthly rate
taken to its weekly root. Flows in `Sim::market` are per reckoning and rates are per year scaled
by `DT` (1/48); the one monthly smoothing (the investment the market sees, 0.97 a month) is taken
as its fourth root a week; a building site's draw, reckoned as a month's, is a quarter a week;
stores are capped at a year of demand (48 weeks); a granary act's grain and relief, and the warm
start's stores, are counted in weeks. The page shows flows a month and stores in months as
before (`market_json` multiplies by `TICKS`). The unplayed table barely moves (the lords' share
in years 0 to 80 63% against 65%; capital's late tools 32 against 39). `tests/weekly.rs`.

### The lords' villages (0.90.0, M4 close)

That leanness was the year-one famine Raven met in play (68% in want in her first year, seed
13). Under the lords the peasants' mean income sat on the bread line itself (1.10 against 1.10
in year one, over 192 provinces), so half of every village was in want in an ordinary year:
57% in year one, a median of 0.43 over the lords' first eighty years. Thesis (to 0.89): a
village turns out what its land and tools give, as any order does. Counter: that is a famine
every year, and it is not the record. Famines came in runs of bad harvests (1315 to 1317);
between them the village lived by more than its strips: the commons and the waste, gleaning,
a cow and a pig, spinning and carting in the slack months. The peasant held his own means of
production, which is what enclosure took away (Capital I, ch. 26 to 27). Synthesis: the
village turns out `history::VILLAGE` (1.15) times what its land and tools give. In want:
0.28 in year one (from 0.57), 0.19 in year five, 0.43 by year twenty as the lords' take
climbs; seed 13's seat 29% in its first year. Capital still turns out far more a head, by its
tools. In the unplayed table the lords hold 65% of the map in years 0 to 80 (from 45%) and
the councils 2% (from 12%: with less hunger, fewer villages rise); the changes of ruling order
in those years fall to 29 a century (48 before; the band is 8 to 40) and capital's early
hunger comes back into band: one figure out of band, from five. A sheltered market's works
turn out 20% more since the same version (15% before), for the lords' trade laws. Measured with
`examples/y1peasants.rs` and `examples/y1.rs`.

In the same build `PLENTY` went from 0.25 to 0.15 and `FILES` from 1.0 to 5/3 (the Archive
had fallen to 9% on the bite check in the changed world). The Mine then read 9%: with a
year of trade behind every world, ore is seldom so short that the old rule idled a forge by
much. `goods.rs`: a forge or arsenal short of ore or fuel now loses 0.85 of its output for
each point short, down to 0.15 (was 0.6, down to 0.3). Buildings on the bite check after
both: Farm 71%, Fuel works 32%, Forge 27%, Weaving mill 20%, Arsenal 19%, Archive 16%,
Mine 14%, Atelier 13%.

### One body, one ladder (0.31.0)

Item 261, the engine half, in every realm. `causes.rs`: `Kind::wide()` names the wants that
only a whole realm can give (the take, open borders, a tariff, peace, and the three that
want a law). The causes of one such kind in one realm are the chapters of one movement
(`Sim::body`). `Sim::causes` is still one cause to a region: a chapter keeps its own
grievance, strength, leader and people, which is its material base.

- **Any region of the realm can join.** A chapter with strength `JOIN` (0.25), on strike or
  not, founds a chapter every six months in the region of its own realm where the same
  grievance is sharpest (at 0.7 of its line, as for any spread), next door or not. Across a
  border a cause still spreads only from a strike that holds, and only to a neighbour.
- **One ladder, climbed from the front** (`bodies_month`). The movement's rung is the
  highest any chapter has reached (`body_rung`). A chapter at that rung steps up on the
  rule a lone cause follows (strength `CLIMB`: 0.35 to strike, 0.70 to rise; six months on
  its rung). A chapter behind the movement comes out at `FOLLOW` (half) of that bar, a rung
  at a time, six months after its last step (`follows`). A chapter whose people are spent
  or bought (`rest`), whose law is before the realm, or which sits under a new hand above a
  strike, sits out (`stands`). A movement with one chapter climbs exactly as before.
- Tried first and dropped: pooling. The movement stepped up when the strength of all its
  chapters, weighed by their people, passed the bar. Every region that joined then made
  the movement weaker, and a broad movement was slower than its hottest district.
- **A ruler's reach thins** (`causes_year`). A realm nobody plays answered every strike one
  year in two, however many there were. With chapters following each other out, the lords
  broke each while it was weak and their median unrest in years 80 to 160 fell under its
  band. Now the chance is 1 in 2 while one or two places in the realm are out and 1 in n
  for n places: about one answer a year. The player's own answers are not limited this
  way (her odds come from each region's figures); that is a difference, kept in sight
  under item 291.
- The page: each chapter row says "coming out" (behind its movement, with the numbers) or
  "sitting out". The glossary entry for movements gives the rule. One line is written to
  the record for the movement when several chapters step together, not one each.
- Not built: a movement has no leader, treasury or strength of its own; its support on the
  page is still the sum of its chapters. Local wants (bread, a school, a road) are
  untouched.

Measured in the unplayed world: the largest realm holds 7 to 9 of 24 regions from year 160
(10 before), 0 figures outside their bands. Test: `a_movement_is_one_body_across_its_realm`
(six worlds: 35 chapters founded inside a realm, 16 of them from a region that does not
touch; in 421 of 852 chapter-years of a movement that is out, a second chapter is out too;
no chapter with the numbers is left behind).

### Every ruler's hand on goods (0.32.0)

Item 238, the third slice of item 291. Until now a realm nobody plays named one favoured
good (`goods::rulers_priority`: arms under the lords, tools under a Directorate, grain where
people go short) and pushed it for nothing, while the player's first-step subsidy does
exactly as much and is paid by the month.

- `rulers.rs`: `Purse::hand`, set each month by `Sim::ruler_hand`. The good the order has
  always pushed is a subsidy at +1. A ruler with under `RESERVE_MONTHS` (3) of income in
  hand pays no subsidy and lays a levy (-1) on the cheapest good in the realm that is not
  grain. No ruler goes to +2 for being rich: until these treasuries carry an army, pensions
  and acts they would all sit there.
- `goods.rs`, `market`: one path for every realm. The levy is taken and the subsidy paid
  by the player's rule (`TAKE`, `SUBSIDY`, `LEVY_PAYS`), into and out of the realm's own
  treasury, and a treasury at nothing pays no subsidy (`hand_strength`). `Market::favoured`
  is no longer set (kept for `STRATA_HANDS=off`, native only, which restores the free favour).
- A realm is founded with `rulers::START` (100) in its treasury, what a player finds on
  taking a seat. Without it a new realm would push nothing in its first year.
- The page: a region the player does not rule says what its rulers subsidise or levy.

**What this does today, plainly.** Nothing moves in the unplayed world: with the hand on
and with the old free favour the balance table is the same to the byte. Other rulers'
treasuries (median 600 under capital, a Directorate and the councils; 1,400 under the
lords) are never short, so in six worlds of 300 years no ruler levied once. The rule is
the player's and it is in place; it will bite when those treasuries carry the player's
other costs (later slices of item 291). Test:
`other_rulers_pay_for_what_they_push_and_levy_when_short`.

### Every ruler's wars (0.33.0)

Item 28, the fourth slice of item 291. Until now `Sim::wars` rolled a conquest for rulers
nobody plays, once in five years: stronger by 1.3, six chances in a hundred, and the
province changed hands that day. Only wars with the player in them stood in `wars_on`.

- **One list, one loop.** `wars()` now declares (`declare_war`) where it used to conquer:
  the same edge, a treasury holding `DECLARE_COST`, no truce, and no war of its own already
  standing. Rulers weigh it every year at a fifth of the old chance, so the world's wars no
  longer all begin in the same year; declarations on the player follow the same clock. `step_wars` fights every war in `wars_on` by one rule: the
  front drifts, the dead are counted, every realm in it pays `upkeep_of` from its own
  treasury (`Purse` for rulers nobody plays, the seat for her), weariness is carried by
  every realm (`Purse::weary`, `Seat::weary`), truces are kept by pair (`Purse::truce`).
- **By side, not by "mine".** `side_support`, `side_offer`, `side_gives` and `settle` take
  the side that declared or the other; the player's `war_support`, `would_offer`,
  `gives_up` and `conclude` are wrappers. Her functions refuse a war she is not in, and
  `Sim::my_war` finds hers in the list.
- **Letters between two rulers nobody plays.** After `OFFER_WAIT`, each side in turn: a
  spent side that offers a province has it taken; a side half way to a breakthrough that
  names its price is paid (her `peace_open` rule); a white peace is taken by a reader whose
  own will is at 50 or under, or once the war has dragged `DRAGGED` (8) years. A will at
  zero gives in, as hers does.
- **The front's pace.** `DRIFT` 0.5 (0.16 before). Thesis: leave her wars as they were.
  Counter, measured over six worlds of 300 years: at 0.16 two rulers at 1.3 to 2 to one
  move the front 0.02 to 0.05 a year while their wills fall 6 a year, so 25 of 27 wars a
  century ended with nothing changing hands and the world stayed 23 realms, the largest
  holding 2 of 24 regions. Against that fragmented world a conquering player took 6 to 11
  regions. Synthesis: Victoria 3's tempo, a few years to a decision. At 0.5 about 13
  provinces change hands a century a world (13.8 under the old stroke), a war lasts five
  years in the mean, and the world gathers to 12 to 14 realms, the largest holding 7.
- **Infamy and the league.** Counter to the faster front: a conquering bot took 12 to 18
  of 24 regions. `Purse::infamy` (every realm's, hers too) gains 1 in `take_region` (since 0.42 when a
  goal is named: see "War goals" below) and
  sheds `FADES` (0.05) a year. In `step_wars`, for each side of each war, the most feared
  member's `league_odds` (nothing under `LEAGUE_AT` 2, then `LEAGUE_ODDS` 0.4 for each
  point from 1 above the mark, capped at 1) is the chance a year that the strongest
  neighbour of that side that is alive, at peace and not the player joins the other side.
  This is Victoria 3's infamy cut to one rule, and Raven's "success should breed its own
  threats". With it the same bot gains 5.5 (lords), 6.3 (capital), 8.3 (Directorate) and
  7.0 (councils) regions in a first reign, against 4.7, 3.8, 4.7 and 4.4 at 0.32, and its
  legacy stays under a builder's in every order.
- **Taking a seat.** A realm can now be at war on the day its seat is taken.
  `new_hand_peace` (from `take_seat`) settles every war it leads as a white peace with a
  truce, takes it out of any war it only joined, and hands the last ruler's truces to the
  seat. This is the new-hand rule of 0.11 (five quiet years), not a new one. Infamy is
  inherited: it is the realm's, not the ruler's.
- **The page.** `wars` in the frame lists every war with `mine` 0 for the others; the map
  draws all fronts; the War page adds the realm's infamy, what a treaty would add, feared
  and fighting neighbours, and "Wars elsewhere". `inf` and `league` carry the figures.
- **Fine goods.** `plant::FINE` 0.3 widens the gap between home and building for luxuries
  only (0.3 at home, 1.7 in an atelier, still exactly 1 at the usual half). A material
  route for the Atelier, which read 9% on the bite check in the changed world and reads
  17% now. Raven's rule of 2026-12-01: an option matters by 15% when made. Since 0.89.0 data too (the Archive had fallen to 9%; 17% to 21% after, in four sets of worlds).

**Kept different, on purpose and labelled in the code.** The "peace is popular" sway and
the unrest for refusing a good offer act only in her realm (direct effects on mood, item
288, to be reworked with the engine and not spread). (Until 0.72 a conqueror nobody plays
imposed its order on what it took three times in ten and she could not; since 0.72 both remake
by one rule, `remake.rs`.)
Declarations on her keep `in_grace`. Nobody joins a league beside her or against her
enemies on her behalf except by her call (`call_ally`).

**Figures at 0.33.0** (144 worlds, mean first reign, Idle / Steward / Builder / Conqueror):
lords 68 / 88 / 52 / 79, capital 41 / 75 / 82 / 66, Directorate 57 / 93 / 93 / 83, councils
48 / 73 / 89 / 65. Idle reaches the first aim in 44 to 53%. A Warlord falls in 46 to 59 of
144 worlds (30 to 40 before); a seat that makes no war falls in none or one. Table: 0 out of band; realms 18, 14, 12 and 14 at years 80,
160, 240 and 300, the largest holding 4, 5, 7 and 7 of 24 (14, 11, 10, 12 and 6, 7, 9, 7
under the old stroke); lords' unrest in 80 to 160 reads 0.15 (0.07 before, on the band's
floor). Tests: `tests/wars.rs`, `tests/wars_old.rs`. Tool:
`cargo run --release --example wars` counts what wars do in a century.

### Schooling by law, and a settled start (0.34.0)

Raven's rule: "no cause may ask for something the player cannot do", and "the lamp society
should be more concerned with education law, like vic3".

**Thesis.** A lamp society asks for a school; build it and they go home. **Counter-case.**
Works could be ordered only from a region's own page, so the Build page had "no schools";
and a school in one district answers one district, where the grievance (people who see
clearly with nowhere to learn) is the realm's. **Synthesis.** The demand is a law, the
school is still a building: the law orders the building everywhere, and the building is
paid for month by month as before. A choice that acts on material things only (item 289).

- `causes::law_wanted` maps `Kind::School` to `common_schools` (capital), `cadre_schools`
  (Directorate) and `open_schools` (councils) in `data/laws.txt`. All three carry the
  effect `school +1`, which `scriptlets::chunk_apply` ignores: it is a marker.
- `laws::schools_by_law` runs when a law is enacted and each year in `standing_laws`: if
  an enacted law carries `school`, every ruled region of the realm with no school and no
  school rising starts one (`works::start_school`), unless `work_blocked` says no.
- `causes::wide_at(kind, i)`: School is a realm-wide movement ("The Lamp Societies") only
  where `ruled(i)`. Elsewhere it stays the local body it was, so the unplayed table does
  not move (making it wide everywhere moved the Directorate's late unrest to 57%). This is
  a labelled difference between the player's realm and the rest, to close with item 305.
- The rival answers (`fee_schools`, `institutes`, `bench_schools`) carry `bench +0.01`:
  `standing_laws` multiplies tools by 1.01 in every ruled region each year the law stands
  (skill is added by teaching, as a standing school adds it), on top of `tools +0.16`
  the day it passes. One-off gains are the engine's old idiom for what a law builds; the
  check compares five years, where a yearly rate alone showed 3 to 6%. `bench` is a
  marker in `chunk_apply`, like `school`.
- A chapter is satisfied by a school in its region (the mark) or by the law enacted. Its
  grievance is zero where a school stands, under the lords, or once the law is in force.
- Conceding tables the bill (`propose`), as for hours, charter and rotation.
- The page: `build.works` in the frame is `[[region, works], …]` for the realm; the Build
  page draws "Works of your realm" from it (`data-build` with `data-at` for the region).

**A settled start.** `player::settled(mode)` gives the organisation a ruling class of
that order settles at (0.80, 0.72, 0.72, 0.89); `take_seat` raises the ruling class of each
of the seat's regions of that order to it. It is start code, not `consciousness()`: nothing
holds the figure there afterwards.

**Figures at 0.34.0** (144 worlds, mean first reign, Idle / Steward / Builder / Reform):
lords 68 / 88 / 52 / 93, capital 45 / 74 / 81 / 64, Directorate 55 / 88 / 92 / 85, councils
48 / 71 / 89 / 58. A Steward now carries about one law a reign (the schooling bill it
tables when it concedes). Test: `the_lamp_societies_want_schooling_made_law` in
`tests/politics.rs`.

### Who owns the buildings (0.35.0)

The first of five slices (items 300 to 304) of Raven's ask for landlords, rent and
ownership copied from Victoria 3. This slice keeps the record and shows it. Nothing reads
it: the table equals its pin.

**Thesis (Victoria 3).** Every level of a building is somebody's, who may hold what is a
matter of law, and what a level earns goes to its holder. **Counter-case.** A class here is
a relation, not a pop with a purse, and an order of society already says who holds the
means of production; a table of owners beside it would say nothing new. **Synthesis.** An
order founds ownership in its own image, and what was founded outlasts the order. That
remainder is the new thing: estates under capital are landlords, state plant under capital
is what a Directorate left behind.

- `owners.rs` (the build thread's): `N_OWNERS` 4, in the fixed order `STATE`, `CAPITAL`,
  `LANDED`, `WORKERS`. `Region.owners: [[f64; N_OWNERS]; goods::N]`, shares of each
  building's levels, each row summing to 1.
- `founder(mode)`: lords `LANDED`, capital `CAPITAL`, Directorate `STATE`, councils and
  collapse `WORKERS`. A region's buildings are all the founder's when first counted.
- `Region::own_change(g, k, before, after)`: growth is owner `k`'s; a loss falls on private
  owners in proportion and last on the realm. Called from `count_plant` (the usual pace:
  `k` is the founder of the order in force) and from `work_sites` (a finished order: `k`
  is `STATE`, for the player and for every other ruler).
- `may_own(mode, k)` and `Region::expropriate()`: lords suffer the estates and the crown;
  capital everything but worker-held; a Directorate the state alone; councils the workers
  and the realm; collapse the workers. Run at every count, so it acts in the year an order
  changes. It is the order standing in for laws on who may own until slice four (item 303).
- `Region::owned()`: the shares over all buildings of a region.
- The page: each building row of `plant_json` ends with its four shares, and the region's
  totals are the fifth entry. `ownersLine` in game.html draws the bar and the words.

**For the engine design thread:** `rent: f64` and `dividend: [f64; N_OWNERS]` on `Region`
are theirs to add and compute. A class's wealth is its shares times `r.book`.

**Not decided here:** who sells and who buys (slice four). Until then the realm keeps what
a Directorate took when capital returns, which is why the realm holds 43% of capitalist
regions' buildings by year 300.

Tool: `cargo run --release --example owners` (`SEEDS=n`). Tests: `tests/owners.rs`.

### The lords' order on the contradiction engine (0.36.0)

The engine design thread's rule (`triangles.rs`, and its block in `crisis()`), released by
the build thread. Raven chose the frame on 1 Dec: the balance of class power decides.

**Thesis (Dobb).** The feudal order breaks from within: lords squeeze, the villages are
exhausted. **Counter-case (Sweezy).** It was dissolved from without, by towns and trade.
**Synthesis (Brenner).** Crises come from within, and what comes after is decided by the
balance of class power, which is why the same crisis ended in a second serfdom east of
the Elbe, in peasant property in France and in landlords, tenants and wage hands in
England.

- `triangles::switched(Mode::Tributary)` is on by default: a crisis comes when an
  antagonistic triangle has stood at its limit `HOLD_YEARS` (`Triangles::crisis`).
- `triangles::lords_balance(r, year)`: below (the exploited's organisation plus the
  traders' organisation times their share times ten, both scaled by years the order has
  stood over 25) divided by above (the rulers' organisation times half plus half the
  repression).
- `Sim::lords_end(i, year)` (history.rs) returns the balance and the ending: the order
  gives way at `LORDS_GIVE_WAY` (1.0) if the villages are in want or the crisis condenses,
  or below `LORDS_TIGHTEN` (0.5) on a failing harvest; it passes to capital at 0.5 and
  over when layer 2 (the fettered forces) stands at its limit; otherwise it stands, and
  the lords tighten below 0.5 or give ground above it. `crisis()` and `risk()` both call
  it, so the page shows what decides.
- Tightening: tribute ×1.08 (to 0.3), the exploited's organisation ×0.75,
  `tri.bound` +0.25, tools ×0.95. Giving ground: tribute ×0.85, `tri.bound` halved.
  `tri.bound` fades 3.3% a year and cuts what the traders' market can absorb by up to 40%.
- `Risk.lords`: (balance, ending 1 to 4, bound). The risk box words it; glossary keys
  `balance of class power` and `bound villages`.

**Kept as it is, on purpose:** the player on a lords' seat does not choose between
tightening and giving ground. It is decided by figures she moves with her levers
(Retainers, the tribute, what she builds). A splash decision at the crisis is a
candidate for later (her rule on events), not built here.

**Aims under lords** (`player::aim_tiers`): 4.75, 7.6 and 12 times the line handed over
(5.75 and 8.0 before), reset so that an idle seat reaches the first in about half of 144
worlds and a builder the second in about half. Figures at 0.36.0 (144 worlds, mean first
reign, Idle / Steward / Builder / Squeeze): 54 / 98 / 46 / 58; a builder's reign ends
between years 32 and 61, by the English road.

**Build page (0.36.0).** `nameBtn` in game.html makes a name its own button with a
hover-only tip (class `tth`: opens on hover and keyboard focus, never swallows the click).
A building's name orders one level in the realm region where the trade is least housed;
a work's name begins one where it can be begun and there is least of it. `queueHTML` lists
works rising (`build.works`) under the sites; `data-halt` takes `data-at`.

**Table at 0.36.0:** 1 figure outside its band, pinned on purpose: lords' unrest 0.07 in
years 80 to 160 while lords hold 20% of the map (item 299). Tools:
`cargo run --release --example lords`, `brenner`, `epochs`, `settled`.

### War by its own cost (0.37.0)

Raven, 1 Dec, playing 0.36: "declaring war shouldn't cost treasury. war itself should be
economically costly by its own dynamics", and "i should be able to declare war via selecting
other polities as well as looking at my own war menu."

- **Thesis (0.15 to 0.36):** a declaration costs 80 (`DECLARE_COST`), so that war is not a
  free button.
- **Counter:** a fee at the door is no part of what a war costs a society. It is paid once,
  by the treasury alone, and says nothing of the hands taken from the fields or of what an
  army eats and breaks. A rich treasury wars for nothing, and a poor realm with every reason
  to fight cannot.
- **Synthesis (Victoria 3's):** declaring is free for everyone. What costs is the war while
  it lasts. `Region.mobilised` (0 to 1) rises over half a year in every region of a realm at
  war and falls over a year of peace (`step_wars`). In `goods.rs` every trade's supply is
  multiplied by `1 - MOBIL_HANDS * mobilised` (3 of every hundred hands under arms), and the
  demand for arms gains `MOBIL_ARMS * mobilised` of the region's output (2 in a hundred),
  which raises the price of arms and so draws labour to them and away from everything else.
  Soldiers' pay (`WAR_UPKEEP` a year for each war) and the will to fight are as in 0.33.
  The rule is one rule for every realm, the player's included (the gate of 1 Dec, item 291).
- A ruler nobody plays declares only when its treasury holds a year of soldiers' pay
  (`upkeep_of`), where it needed `DECLARE_COST`.
- **What it did not settle.** Over 144 worlds a seat the bot that only makes war fights 17
  to 19 wars in a first reign and gains 7.5 to 9.2 regions (5.5 to 8.3 in 0.33). At 3 and 2
  in a hundred the call-up is a weight on a realm at war, and not yet a reason to make
  peace. Raven of the same hour: "years at war ticks by too fast", the balance "is wack as
  hell". Both are item 310, for a pass of its own.

- **A prize is always named** (`pick_prize`). Raven, an hour on: "cede peace deals don't
  always seem to work? even if war ends", "I can defeat enemies without taking any war
  goal". Until now a capital was passed over while its realm held anything else, so a front
  that was nothing but capitals named no province, and a peace on terms ended the war with
  nothing changing hands. Now a capital is the prize where the front offers nothing else
  (`take_region` moves the loser's seat), and `peace_open` opens the terms that name a
  province only while `prizes` names one. War goals chosen at the declaration and a menu of
  concessions at the peace (her words: "investment rights, annexation, vassalize", and
  "at the bare minimum it should humiliate") are item 311.

- **The reserves.** `mobilised` can stand above 1: the answer "Call up the reserves" (effect
  `reserves +1`, `seat_effects`) sets it to 2 in every region of the realm. It stays there
  while the war lasts and falls within a year of the peace. `military()` counts
  `1 + RESERVES * (mobilised - 1)`, a quarter more army at a doubled call-up. The answer no
  longer adds unrest by decree.

On the page: `declareBtn(q)` is the one button for declaring on realm `q`, on the War page's
list of neighbours and in the header of any region of another realm (`foreignRow`). Its
tooltip is `callUp()`, which reads the figures from the frame's `mobil` entry. The War page
carries the share called up now.

Also in this build, from the same hour of play:

- **A press outlives a redraw.** `render()` rebuilds the open pane when a beat brings new
  figures. A button replaced between pointer down and pointer up never gets its click, and
  at the fast speeds that was most presses. `render()` now leaves the panes alone while a
  pointer is down (`pressing()`), marks the redraw due, and runs it when the click has
  landed. The check: a press
  held 250 ms on a building's name at speeds 3 and 4.
- **A name button that cannot act is not `disabled`.** It carries `aria-disabled`, and a
  press on it raises a note with the first sentence of its tooltip (a disabled button fires
  nothing, so it could not even show its tip on a phone).
- **The queue's sites say why they stand.** Each site in the frame's `build.sites` ends with
  its pace (what `work_sites` allows for the region's shortage of tools and ore) and whether
  the treasury can meet this week's bill.
- **`Sim::grievance_at`** gives a cause's grievance in words for its region: a Bread League
  where the poor's share of hunger (`why_hunger[0]`) is larger than the stalls' says "hunger
  beside full grain stalls".

### A war's age (0.37.1)

`War.age` is the war's length in years, advanced by the day in `step_wars`. `side_support`
(six points of will a year), `peace_open` and the rulers' letters (`DRAGGED`), the Peace
League (`war_years`), the end of a stale war and the record of a peace all read it. Before
0.37.1 they read `year - since`, which made a war declared late in a year a year old at the
year's turn. `since` is kept for the page's "since year N" and for tests. Weariness carried
from earlier wars (`Purse::weary`, `Seat::weary`) was already counted by the day; the War
page now lists it as its own cause.

### The peace table (0.38.0)

Raven, 1 Dec: "it seems I can defeat enemies without taking any war goal? not ideal. at the
bare minimum it should humiliate, but better yet a player should be able to make war end
concessions as a peace deal menu, investment rights, annexation, vassalize etc."

- **Thesis (0.15 to 0.37):** a peace is one of three things: nothing, their province, or
  yours.
- **Counter:** a province is the least of what wars are fought over. A war can be won and
  the map left as it was: a rival's rulers discredited before their own people, a rival
  made to pay for the war it lost. And a realm that is losing should have something to
  offer short of its land.
- **Synthesis (Victoria 3's peace deals):** a peace is a `Deal`, a set of concessions with
  weights (`W_HUMBLE` 25, `W_PAY` 35, `W_PROVINCE` 50), and a side can ask as much as its
  position commands. `Sim::position(wi, a, year)` is `100 * score` for that side plus
  `60 - the other side's will`, where that is above zero. `deal_open` says whether the
  other side signs what the player asks (weight within her position, and for a province
  the front itself at `LAND_FRONT`, 0.5: measured, a conqueror gained 19 regions a reign
  where exhaustion could buy land, 8 where it cannot) or offers (weight at
  least `-100 * score - 15`; a province always; anything once the war has `DRAGGED`).
  `propose_peace` signs it. `peace_open` and `make_peace` are the old three terms written
  as deals, kept for the bots and tests.
- **What the concessions do** (`settle`). Humbled: the ruling class of every region the
  losing side rules loses `HUMBLED_ORG` (0.10) of its organisation, and the truce is
  `HUMBLED_TRUCE` (10 years). This is not a push on mood: rulers' organisation is what the
  contradiction engine reads when it asks whether an order can hold, so a lost war weakens
  the order that lost it. Reparations: a `Due` in `Sim::dues`, `REPARATIONS` (2) times
  the loser's `upkeep_of` a year until the truce ends, moved by the day in `step_wars`
  from treasury to treasury and entered under war in the player's book.
- **Giving in** (`give_in`) settles with the province and the humbling always, and
  reparations too when the winner's position reaches all three weights (110).
- **Not yet:** letters between rulers nobody plays carry only the old terms. Goals named
  when war is declared and rights to invest (which needs ownership slices 301 to 303) are
  the rest of item 311. Subject realms and annexation came in 0.41.0, below.

On the page `peaceTable` draws two rows of toggles (what you ask, what you offer; choosing
in one row clears the other) and one button whose first line is the verdict. The frame's
war entry carries `pos`: what her position commands, what she must offer to be heard,
whether the war has dragged, and what reparations would come to each way.

### Landlords and rent (0.39.0)

The second of five slices of ownership (item 301). Raven, 1 Dec: "there's no landlords and
rent mechanics? not even in capitalist states?"

**The rent rule** (`triangles::ground_rent`, the engine design thread's; Capital III, part
VI). Under capital, the estates are paid for the farms, fuel works and mines they still
hold. Two parts: differential rent (land richer than the poorest land in use anywhere
yields more for the same labour, and the owner of the ground takes the difference) and
absolute rent (`ABS_RENT`, a twentieth of what the land yields, because it is owned and can
be withheld). Rent comes off capital's surplus before profit is counted
(`pi = 1 - w - rate*d - rent_share`), so it is never ploughed back. `Region.rent` holds the
year's rent. Probe: `cargo run --release --example rent`. `STRATA_RENT=off` (native only)
turns it off.

**Who draws what** (`Region.dividend`, in the order of `owners::NAMES`). The trinity
formula: the landowner's revenue is ground rent and the capitalist's is profit. So the
estates' line is the rent and nothing else; the profit that is not ploughed back is
capital's, on the estates' plant as on its own; what the realm's own buildings earn is
entered on the realm's line and stays at capital's table until the treasury is paid it
(item 326). Nothing is drawn for those who work a building under capital.

**The landlords** (`ClassKind::Landlords`, the last variant; ruling role; capital's layout
only). Thesis (Victoria 3): whoever holds a building's levels draws its dividends, so the
estates' heirs are as many as the plant they hold. Counter: an estate's buildings under
capital are let to those who run them; what the estate draws is rent, and the profit of
enterprise is the tenant's. Synthesis: of the two in a hundred who live by owning, as many
are landlords as last year's rent was of all the owners drew (`Region::rent_of_table`), at
most `plant::LANDLORDS` (two fifths, so that capital stays the larger and is what a change
of order carries over); the rest are capital. `shape_jobs` sets it at the turn of each
year. Under `plant::LANDED_CLASS` (two in a hundred of the owners' table) they are a class
in name only (`history::LANDLORDS_FLOOR`): `Region::has_landlords` is false, they eat at
capital's table, and no page lists them.

Where they are a class, the landlords eat the rent and capital eats the profit drawn, so a
head of each lives about as well as the other, and the landlords dwindle as the estates'
plant wears out and capital's replaces it. They count among the rich who buy luxuries.
They have no causes and back no law yet: laws on who may own are item 303.

**Who takes the rent (0.143.0, item 443).** The law group The land, under capital. Custom is
the estates' title. A Land value tax (`land = tax`) takes `triangles::LAND_TAX` (half) of the
rent into the treasury (`history.rs`, beside what the realm's own works draw); the estates'
line (`Region.dividend[LANDED]`) is what is left, and `rent_of_table` reads that line, so the
landlords shrink with it. Land to the nation (`land = nation`) charges rent on every land
work, capital's own too (`ground_rent(.., nation)`), takes all of it, forbids the estates new
works (`owns = estates -`) and passes their land works to the realm by `NATION_YEARLY` (a
tenth) a year (`owners_law_year`). The landlords' stance on a trade law moves by
`LANDLORDS_TRADE` (0.4) toward a tariff and away from free trade (`Sim::stance_at`).
`STRATA_LAND=old` restores 0.142.

**Improvement rent (0.144.0, item 444).** `triangles::lease_year`, each year under capital:
the land-work levels raised since the last look, times the estates' share of the region's land
works, go into `Region::improved`. When `(year + region) % LEASE_YEARS` (19) is 0 the lease runs
out: `lease_rent` rises by `IMPROVE_RENT` (0.02) x improved / levels standing x (1 - the land
law's take), at most `LEASE_MAX` (0.06), and the ledger empties. `ground_rent` adds
`lease_rent` beside the differential and absolute rent, except on the nation's ground.

**The page.** The Classes page shows a Landlords card where they are a class. The Books
page has a section "What the owners drew" under capital: capital's profit not ploughed
back, the estates' ground rent, what the realm's own buildings earned (and that capital
keeps it), each against all that was made, with the estates' share of the buildings in
words. The frame carries `owners: [[drawn by owner], rent, output, regions with landlords,
[share of buildings by owner]]`, summed over the capitalist regions of the realm. Glossary:
"ground rent", "landlords", "dividends".

**Measured** (144 worlds, mean first reign, capital's seat, 0.38 then 0.39): Idle 44 and
45, Steward 74 and 75. The unplayed table: 0 figures out of band; capital's tools a head at
years 160 to 240 fall from 21 to 17, which is the rent: what the landlords eat is not
built. Rent as a share of surplus, median: 0.06, 0.05, 0.02, 0.00 by era.

**The table's band for the lords** was moved on purpose in this release: median unrest
from 0.04 (item 299, closed as explained by the engine design thread: settled villages that
are fed and barely organised do not combine, the "sack of potatoes" of the Eighteenth
Brumaire). Every other order keeps its floor.

**Tests.** `tests/owners.rs` `under_capital_rent_keeps_a_class_of_landlords`. Three tests
that hung on one world's history now read several worlds (`tests/politics.rs`
`until_cause`, two in `tests/peace.rs`).

### Alarm: encirclement that grows with success (0.40.0)

Item 325. Raven's third trouble for council realms is encirclement, and her rule is that
success should breed its own threats. Until 0.39 it ran the other way: a commune was ringed
as far as the strongest owning realm on its border outweighed it in arms, so a commune that
did well grew strong and the ring fell away (the engine design thread measured a well-run
commune with no threat left: 96 years of 100).

**Thesis:** the ring is arms against arms. **Counter:** no owning order ever left alone a
neighbour whose working people lived visibly better than its own; the better the commune
did, the less it could be suffered. **Synthesis:** alarm.

**The rule** (`war.rs` constants, `Sim::encirclement`, `Sim::alarm_toward`).
- `Sim::living_of(p)`: what the working people of a realm live on a head (the income of the
  exploited class over its regions).
- An owning realm (lords, capital, a Directorate) is alarmed by a commune on its border as
  far as the commune's working people out-live its own: `lead = theirs / mine - 1`, full at
  `LEAD_FULL` 0.5. `Region.alarm` moves a third of the way a year. `alarm_toward(q, p)` is
  what q's rulers feel, and no more than commune p's own lead warrants.
- **Arms.** An alarmed realm buys arms worth `ARMS_LEVY x ALARM_ARMS x alarm` of what it
  makes (a twentieth at full alarm), out of its rulers' table and nobody else's: under
  capital out of profit before any is ploughed back, under a Directorate out of the cadre's
  cut, under lords out of what the lords keep; two fifths of that table at most. `r.arms`
  holds what was in fact bought, and counts in the army as a commune's levy does.
- **Embargo.** Trade across the border shrinks by `ALARM_EMBARGO x alarm` (seven tenths at
  most). The blockade at siege over a half is as before.
- **War.** An alarmed ruler is `1 + ALARM_ODDS x alarm` times as ready to declare on the
  commune, declares from alarm `ALARM_WAR` even if it is not otherwise warlike, and counts
  the other alarmed realms at peace as beside it when it weighs its strength
  (`Sim::alarmed_beside`). When an owning realm is at war with a commune, each alarmed
  owning neighbour at peace may come in against it (`ALARM_JOIN x alarm` a year).
- **The ring** is all of them: the strongest owning neighbour in full, each of the others
  weighted by its alarm. Siege is still read from arms against arms.

**Kept different, labelled.** A realm the player rules is never alarmed: her arms and her
border are hers to set, and nobody joins a war for her. Toward a commune under a new hand
alarm does not rise (the neighbours wait too).

**The page.** A council realm's War page has an Alarm line naming each alarmed neighbour,
how far, and what its people live on against yours; a neighbour's own pane says how far it
is alarmed by you; the region readout names who arms. Glossary: "alarm", "encirclement"
rewritten. Frame: `near` rows gain `[.., alarm toward the player, their living]`;
`living`, `alarmk`.

**Measured** (144 worlds, councils' seat, first reign; share of seats ringed past a half,
0.39 over 70 worlds then 0.40). Builder: at 10 years 57% and 72%, at 30 years 43% and 61%,
at 60 years 22% and 32%, at 99 years 7% and 21%. Patron: 70% and 83%, 49% and 72%, 32% and
52%, 28% and 49%. Neighbours' alarm at a Builder rises from 0.54 to 0.72 over the century;
at an idle seat it falls from 0.45 to 0.14. On main the length of a councils' reign does
not move (Builder 81 and 81, Steward 70 and 69): what a ring does to the councils' endings
is the engine design thread's switch. The unplayed table: 0 out of band; the median commune
is ringed 0.54 late (0.25 before: the ring no longer falls away), and communes hold 17% of
the map at years 240 to 300 (26% before). Other orders' seats are unmoved.

**Tools.** `SIEGE=1` on the playtest prints a commune seat's siege, its neighbours' alarm
and both livings. `STRATA_SIEGEX="lead,arms,odds,embargo,war"` or `off` (native only).
Tests: `tests/alarm.rs`.

### Subject realms, annexation, and who signs a white peace (0.41.0)

The second slice of the peace table (item 311): her "annexation, vassalize".

- **Thesis (0.38):** a war won moves a border, humbles a rival or makes it pay.
- **Counter:** the commonest thing a strong realm does to a weak one is none of these. It
  leaves the rulers in place and takes a share of what they collect, and their soldiers
  when it marches (tributary states, protectorates, dominions). And a realm of one valley
  is not partitioned province by province: it is absorbed.
- **Synthesis (Victoria 3's subjects, Crusader Kings' vassalize and its limit on what a
  single war can take):** two more concessions in `Deal`.

**Subject** (`W_SUBJECT` 70). `Purse.overlord` names the realm a realm is sworn to;
`Sim::overlord_of`, `subjects_of`. A subject keeps its order, rulers and borders. What it
gives is material: `SUBJECT_TRIBUTE` (0.2) of `income_of` (twelve times what its treasury
took in a month at last reckoning), moved by the day in `step_wars` from treasury to
treasury as far as the subject's goes, under war in the player's book. `declare_war` puts a
realm's subjects on its side and, when a subject is attacked, its overlord beside it; a
realm already at war stays where it is. A subject declares no wars (`wars()`,
`player_declare`), and neither declares on the other. A subject holds no subjects
(`make_subject` frees them). An overlord that ends frees its subjects.

**Throwing off.** `break_free` clears the oath and declares the war in one act. For a
realm nobody plays, `wars()` asks each year whether its arms pass `SUBJECT_BREAK` (0.8) of
its overlord's and neither is at war, and then it happens at `SUBJECT_BREAK_ODDS` (0.1);
not against a player in her years of grace. For the player it is `Sim::throw_off`, a
button on the War page. So tribute is a stream with a fuse: a subject left to grow is a
war postponed.

**Annex** (`W_ANNEX` 90). Only a realm of `ANNEX_MOST` (2) regions or fewer, only as a
demand, and alone on the table: there is nobody left to pay or be humbled. `settle` takes
every region by `take_region` (so one infamy each, and the national question in each, as
for any province) and the realm ends.

Both are given up only with the front at `LAND_FRONT`, like a province: exhaustion buys a
humbling and reparations, not a crown.

**Who signs a white peace.** Until 0.41 anyone "not winning" (the front no worse than −15
for the player) signed a white peace. A neighbour that declared on the player therefore
signed one the day it declared: the war cost her nothing and bound the attacker to a
truce. The engine thread found it from the other end: with the alarm of 0.40 raising
declarations on communes, no played commune was ever seen at war. Over 48 worlds
neighbours declared on played communes 644 times. The rule now (`deal_open`): the side
that declared signs a white peace once the front has turned against it by 15, or its will
to fight is at `WHITE_WILL` (50) or under, which is when it would write for one itself, or
the war has `DRAGGED`. The side declared on signs as before. Something offered is another
matter and unchanged: an offer is taken if it weighs what the front has won them less 15,
so a humbling still ends a war at an even front.

Measured over 144 worlds and six styles of play in every order: a ruler who never answers a
war declared on her now loses the realm to it in 8 to 76 worlds of 144 (it was 0 to 2); one
who sues for the cheapest peace once the front is −30 keeps her old reign lengths within two
years. That a humbling is so cheap an exit is a finding for item 310, not a rule settled.

**On the page.** `peaceTable` has the new toggles, each with what it does in figures (the
tribute a year comes in the war's `can` array). The verdict line asks the engine
(`deal_open`, a query export) so the page's words can only explain a verdict, never differ
from it. `subjectLines` on the War page names every oath the player is part of.
`declareBtn` explains a subject and an overlord. The frame carries `subj` (every oath in
the world) and `subjk` (the rule's figures).

**Not yet:** rulers nobody plays neither ask for nor offer these terms in their letters,
so every subject in the world today was made at the player's table. That is a rule the
player has and the world does not (her gate of 1 Dec, item 291): it is listed under 311.

### War goals (0.42.0)

Item 311 (c), and the first answer to item 310 ("the balance is wack as hell").

- **Thesis (to 0.41):** a war is declared for nothing in particular. What it was for is
  settled at the table by whoever is winning.
- **Counter:** then the neighbours cannot judge a war until it is over, so infamy can only
  follow land. An attacker has nothing it came for, so it can be sent home with a gesture:
  measured in 0.41, a ruler who offered to be humbled once the front stood at -30 kept her
  reign lengths as if nobody had declared on her. And a realm that gives in has no terms
  to give in to, so it always lost a province, whatever the war was about.
- **Synthesis (Victoria 3's war goals, Crusader Kings' casus belli):** the side that
  declares names its goal.

`War.goal` is a `Deal`. `Sim::goal_cost(pa, pb, goal)` says whether a war can be declared
for it and what it adds to the declarer's infamy: nothing can be named with annexation,
annexation needs `ANNEX_MOST` regions or fewer, a province needs a realm of more than one
region, a subject needs neither side sworn already, and an empty goal is no goal.
`declare_for` counts the infamy at once (1 a province, 1 a subject, 1 a region annexed;
0 for a humbling or reparations) and keeps it in `War.prepaid`, a pool that anything the
declarer takes in that war draws on before it is counted again (`named`, and the subject
branch of `settle`). `declare_war` is `declare_for` with `default_goal`: a province, or the
realm where it holds one region. Every ruler nobody plays declares that way; a subject that
throws off its overlord fights to humble it.

What the goal binds (`goal_rule`; `STRATA_GOALS=old` turns it off for paired runs):

1. **At the table** the side that declared can ask for any terms weighing no more than its
   goal (`deal_open`). The side declared on asks what its position commands.
2. **An offer to the side that declared** is heard only if it weighs what that side came
   for, while it is not `spent`: the front has not turned 15 against it, its will is above
   `WHITE_WILL`, and the war has not `DRAGGED`. Once spent, the old rule holds (an offer
   weighing what the front has won it, less 15).
3. **Giving in** (`give_in`): the side declared on gives the goal and is humbled;
   reparations too if they were named or the winner's position reaches 110. A goal of
   annexation against a realm that has grown past `ANNEX_MOST` falls back to a province.
   The side that declared and gives in is humbled and loses a province, as before 0.42.
4. **A breakthrough** (`step_wars`, the front at an end) takes a province only where the
   side breaking through is the side declared on, or declared for land. Otherwise the
   front holds at its end, where the position commands everything named.

**A commune humbled.** `settle` took `HUMBLED_ORG` off the ruling class, which under the
councils is the cadre: so a lost war thinned the caste and, on the councils' reading,
helped the commune. The engine thread's answer: defeat and a war economy concentrate
command, they do not disperse it; what a commune loses is the organised who went to the
front. In a Communal region the humbling now comes off the commoners' organisation.

**Measured** (144 worlds a seat, `examples/playtest.rs`, against 0.41 with the same bots):
the bot that only makes war gains 4.3 regions in a first reign as lords (6.9), 6.5 under
capital (7.1), 6.4 as a Directorate (8.9), 4.7 under the councils (7.2); its mean reign is
6 to 8 years shorter and it loses the realm to war in 13 to 27 worlds of 144 where it was 6
to 12. The league does this: infamy is now paid for every war of conquest declared, not
for every province won. Styles that make no war keep their reign lengths within 7 years.

**On the page.** `declareBtn` opens `declareCard`, a window after Victoria 3's: the goals
as toggles (`GOALS`), each with its weight and a tooltip that says what it takes and what
it adds to infamy (`RAW.goal_cost`, a query); one button that names the war and lists the
infamy today, what can be asked, what giving in will mean, and the call-up. `warCard`
says who declared and for what, `fold` words what each side would give at zero will from
the goal, and `peaceTable` explains a demand past the goal and an offer short of it. The
war entry in the frame carries `goal` (bits) and `pre` (infamy paid and not yet matched).

**Not yet:** rulers nobody plays name only land (no wars to humble, to be paid or for a
subject among them), so the world's wars are narrower than the player's. Listed under 311.

### The councils on the contradiction engine (0.44.0)

The engine design thread's rule (`triangles.rs`, `Sim::councils_parts`, `councils_end` and
its block in `crisis()`), released by the build thread as item 328. With it all three
orders the engine thread has drafted (capital, lords, councils) break from their own
contradictions; only the Directorate is still on strain.

**Thesis.** A commune is threatened by those who want the market back: the old classes and
the reformers. **Counter-case** (Rakovsky, Trotsky, Bettelheim): it is threatened from
within, by its own administrators grown into a caste. **Synthesis** (Engels, Lenin): both
are rivals of the same body, the organised producers in their assemblies, and which of
the two can win depends on material conditions, want to administer or a siege to command.

- `councils_parts(i, year)` returns three weights and the ending. **The assemblies:** the
  commoners' organisation times their clarity, less `MOBILISED` (0.4) of them for every
  full arms levy (those under arms are out of the assemblies). **The caste:** the cadre's
  organisation, as far as it has grown into a caste (`Region::caste`, cadre organisation
  over 0.75) plus `ARMY_CASTE` (3.0) times the arms levy (the standing army a ringed
  commune keeps counts with the cadre that commands it), full weight at 0.25. **The
  market:** the exploited's reactionary share, times one plus the ring.
- **Ending.** While the assemblies outweigh both rivals the crisis is argued out and the
  councils hold; with twice the stronger rival's weight and a caste begun (over 0.05)
  they recall the cadre, its organisation ×0.85. A caste that outweighs the assemblies
  and is at least the market's weight takes command (to a Directorate) only where the
  commune is in want (its third triangle at its limit, or the crisis has condensed) or
  ringed past a half. The market's party wins (to capital) only where the commune is in
  want. Otherwise the councils hold.
- `Risk.councils` (assemblies, caste, market, ending 0 to 3) reaches the page as the
  twelfth field of each risk row, with the ring added. The risk box says how a crisis
  would end today, gives the three weights, and says what is missing for a rival that
  outweighs the assemblies. Glossary key `balance of the councils`.
- `STRATA_TRIANGLES=capital,lords` puts the councils back on strain; `STRATA_ARMY=off`
  reads them without the army.

**Why the page warns from year one.** The engine thread found that an idle or crushing
council seat falls at about nine to twelve years. The risk box is that warning: a crisis
still comes from the triangles, but who wins it is readable before it comes.

**Kept as it is, on purpose:** the player does not choose the ending at the crisis. It is
decided by figures she moves (the cadre's pay, schooling and the assemblies' organisation,
bread, the arms levy and her wars).

**Table at 0.44.0:** 0 figures outside their bands. The Directorate holds more of the late
map (57% at years 160 to 240 and 70% at 240 to 300, against 34% and 43%), capital less
(25% and 13%, against 38% and 34%): communes that are ringed or in want now end in a
Directorate where strain used to hand many back to capital. A few collapsed regions show
in the first eighty years (2% of regions, not judged).

**Bots at 0.44.0** (144 worlds, commune seat, mean / median first reign, against 0.43;
122 worlds offer a council seat, against 141): Idle 20 / 14 (43 / 38), Steward 69 / 100
(67 / 71), Builder 74 / 100 (78 / 100), Levier 100 / 100 (45 / 37), Patron 98 / 100
(88 / 100), Conqueror 70 / 100 (57 / 54). The Levier, a levy on every good, now always
holds, and pays for it: its legacy is -106 (a toll of 290 against a standing of 184),
against +81 for the Builder and +93 for the Patron. War communism holds the councils at a
terrible cost to those it holds them for; that is the trade on offer, not a free win.
Lords, capital and the Directorate are within noise of 0.43.

### Changing an order by war (0.45.0)

Item 335, from Raven's rule "success should breed its own threats" (30 Nov; the decision
card of 2 Dec was closed on it). Item 334 had measured that it did not: a commune that fed
its people well had every owning neighbour at full alarm and the ring past a half for
decades, and held its first reign 98 years in 100.

**Thesis (0.40 to 0.44).** An owning realm alarmed by a commune next door arms, shuts its
border and goes to war, for a province. **Counter.** No owning order ever went to war with a
commune for a province: 1918 to 1920, Hungary and Bavaria in 1919 were wars to put the old
order back. And a province was all they came for, so a humbling or an oath bought them off.
**Synthesis, after Victoria 3's regime change.** A war can be declared to change the other
realm's order.

- `Deal.regime` (page bit 64), weight `W_REGIME` 80. Named only against a realm of another
  order (`Sim::orders_differ`, by capitals, neither collapsed), with nothing beside it but a
  humbling or reparations; 1 infamy when named (`goal_cost`). Asked at the table only with
  the front at +50, as a province.
- Won (`settle`), every region of the loser not already under the winner's order is put
  under it at once with `set_mode` (councils founded where it is the councils), its capital
  first. Not `transition`: a change from within splits a realm by how ripe each province is,
  one put in from outside does not ask. The loser keeps its borders and its name word. If it
  is the player's realm, her reign ends at the year's end like any change of order.
- **Who names it.** A ruler nobody plays that is alarmed by a commune past `ALARM_WAR`
  (`Sim::goal_toward`), in place of `default_goal`. The player, against any realm of another
  order: a commune can carry its order abroad by the same rule.
- **The intervention** (`Sim::intervene`): every owning realm on the commune's border at
  peace, alarmed past `ALARM_WAR` and not worn from its last war, comes in beside the
  declarer on the first day. Others may still come in later by `ALARM_JOIN`.
- **Nothing in its place** (`deal_open`): while the side that came to put her order down has
  the front and the will, it takes no tribute, land, oath or humbling instead.
- `STRATA_REGIME=off` (native only): alarmed realms name a province, as before.

**What else changed in war, and why** (measured while making the above bite):

- **No declaring while worn** (item 310 b, `Sim::fresh_will`): a ruler nobody plays does not
  declare, and an alarmed realm does not come in, while the will it would bring to a new war
  (100, less its earlier wars, unrest and an empty pay chest) is at `WHITE_WILL` or under.
  In 0.42 such a ruler was spent the day it declared, and its war ended in a white peace
  within weeks. `STRATA_WILL=off` restores the old rule.
- **Overrun** (items 310 a and c): in a war that names no land, a breakthrough by the side
  that declared no longer just holds the front at +1: the land behind it is overrun, the loser
  counts it as a province lost (`side_support`, cause "provinces lost or overrun"), and the
  front holds at +50 where it broke. No border moves. A commune beaten to -1 used to lose no
  will by it and wait out the eight years. `STRATA_OVERRUN=off`.
- **Holding the front** (`Sim::holds_front`): the side that declared, holding the front at
  +50 or better, is not sent home by its will or by the eight years alone, and does not write
  for a white peace. The side declared on signs as before, so a conqueror beaten back is not
  held to a war it has lost. `STRATA_HOLD=off`.
- **Tried and dropped:** letting a side's leader alone speak for its will (Victoria 3's war
  leader). It made every league against a conqueror tireless, and a ruler who only makes war
  lost its realm in 40 to 54 worlds of 144 against 15 to 33.

**Page.** The declare window has a "Change their order" chip (what it does in the tooltip,
greyed where the orders are the same); the peace table has "Change their order" to ask and
"Take their order" to offer, with what each does; the will-to-fight entry and the peace
table's refusal say what a held front means. Glossary key `change of order` (alias "regime
change"). The War JSON's `can` carries [.., orders differ, their order, hers] and `subjk`
the weight.

**Bots at 0.45.0** (144 worlds a seat, mean / lower quartile of the first reign, against
0.44; the councils' figures include the engine thread's army fix, which alone lifts a
Builder commune to 94 and a Steward to 88): commune Patron 94 / 100 (98 / 100; its shortest
reign 18 years, was 30), Builder 91 / 100 (74 / 38), Steward 85 / 100 (69 / 21), Levier 99,
Idle 22. A ruler who only makes war loses its realm to war in 41, 25, 17 and 16 worlds under
lords, capital, the Directorate and the councils (33, 15, 16, 16). Other styles within noise.
Traced over 48 commune seats run by the Patron bot: about two interventions a reign, two to
four realms in each, fronts broken and land overrun; a well-fed commune mostly outlasts them,
because the ring's own will wears as fast as hers. Whether it should outlast them more
rarely is left to her play: the next lever would be how fast a winning side's will wears
(item 310 a).

**Table at 0.45.0:** re-pinned, 0 figures outside their bands. Late map: Directorate 58% of
regions at 240 to 300 (70% at 0.44), capital 23% (13%), councils 18% (16%).

### The realm's dividends (0.46.0)

Item 326. **Thesis (0.39 to 0.45).** Under capital, what is drawn of profit is eaten at
capital's table; the realm's share of it is only a line on the Books page. **Counter.** Every
level a treasury pays for is the realm's (0.35), so a ruler who builds under capital paid
for plant whose profit went to somebody else: building paid nothing back, and a label said
one thing while the money did another. **Synthesis, after Victoria 3's government-owned
buildings.** The realm's share is paid to its ruler.

- In `produce`, under capital: `drawn = profits * (1 - reinvest)`; the realm's part is
  `drawn * owned[STATE]` (`r.dividend[STATE]`); capital eats `drawn - realm`, with the
  landlords' rent as before.
- The player's: `Sim::seat_dividend` adds it to `earned` in thousandths of the seat's
  output, as `seat_income` does the take, so it is paid by the day at last year's pace; at
  the year's close it is booked under `B_DIV` and the rest of `earned` under `B_TAKE`.
- Another ruler's: added to the inflow `purse_income` reckons into its purse.
- Under capital only (`!dir`): a Directorate holds every building, but its surplus is the
  cadre's cut of the state, so nothing is paid twice.
- It compounds where rulers build: a richer purse fills a larger building fund
  (`rulers::BUILD_SHARE` of income), which raises more levels the realm holds. Late
  unplayed capital realms take in 1.5 to 3 times what they did and build further past the
  usual. The hoard's leak (`HOARD`, `DEEP`) still trims what sits idle.
- `STRATA_DIV=off` (native only) keeps 0.45's rule, for paired runs.

### A commune's legacy, and changes of order by kind (0.47.0)

Raven's second gate, answers 7 and 8 (items 206 and 218).

**Thesis.** Every ruling class counts its reign partly in land: 8 a region gained.
**Counter.** A commune that counts provinces is a conquest with assemblies; her words,
"conquered land does not count in a commune's legacy; count the people it feeds and frees".
**Synthesis.** Under the councils `Reign::standing` counts people: `LEGACY_FED` (1.6) for
every thousand more fed than the reign was handed, fed being people less those in want
(`stand[1] * (1 - stand[3])`), and for every thousand put under the councils abroad by a won
war to change an order (`Reign.freed`, added in `settle` when the player's realm wins one).
A fifth of a region's worth per thousand, about what a region gained was worth. A province
taken counts only through the people in it who are fed, so a conqueror whose wars leave
people hungry gains nothing by them.

The balance table (`examples/table.rs`) counts each change of order by its kind, from the
region's order before the year to its order after, for the changes it already counted. A
total in band can hide one road taken every time and another never; `KINDS` gives the eight
roads history knows a band each, from about a third to about two and a half times what was
read when they were set.

### The councils' window (0.48.0)

Item 122, Raven's second gate (answer 9): a ruler window for the councils only, the other
orders waiting for their expansions. **Thesis:** the ruler chip opens the Overview, where
everything is. **Counter:** then nothing on the page belongs to the councils as such; what
undoes a commune is spread over four pages. **Synthesis (Victoria 3's government window):**
the chip opens `councilsCard()`, which reads only what the frame already carries (the risk
row's councils weights and ending, caste and the ring from the region rows, the line) and holds
the three councils' levers (`leverHTML`, the same controls as on their pages). Its sections
run in the order of her council troubles: the balance, the plan (want), the cadre (caste), the
ring. Nothing new in the engine.

### A strike is spent after a year (0.49.0)

Item 298. **Thesis (0.15 to 0.48):** a strike stands until it is answered or its grievance
passes. **Counter, measured:** an idle realm of four regions had four strikes standing
every year for fifteen years, and under the councils none ended; and strikers eat, so no
strike holds out for ever. **Synthesis:** as a rising is spent after twelve months, so is a
strike (`STRIKE_MONTHS`): it goes back to a petition, its strength falls by 0.2, its class's
organisation rises by 0.02 (they learned to stand together), and it rests `REGROUP` (24)
months before it can climb again. A movement's chapters came out together, so they go back
together, and strikes come in waves. `examples/strikes.rs` measures it.

### Clout and creeds: who fights a bill (0.50.0)

Item 305, slice 1. **Thesis (to 0.49):** a bill is weighed by three fixed sides in the capital,
each law naming its stance for the rulers, the ruled and the middle. **Counter (Victoria 3):**
a realm is many interest groups, each with clout and an ideology. **Counter to the counter,
measured:** counted by income, as Victoria 3 counts wealth, the workers of a grown capitalist
realm outweigh capital about six to one whether organised or not. **Synthesis** (`Sim::clout`):
every class of the realm weighs in by property (its share of the buildings and land, weighed
by output; the realm's own holdings count for the order's ruling class), means (its share of
what the people have above bread) and numbers (its share of the people times organisation
times clarity): `(1.0 property + 0.5 means)(0.25 + org) + 1.5 numbers`, as shares of the
whole. Under 5% a class is marginal and not counted. Each law has a stance per creed
(`creeds` in `laws.txt`); a class holds its own creed by `0.5 + 0.5 clarity` and the creed of
the order it lives under for the rest (`Sim::class_stance`). A bill moves by `0.3` times the
sum of clout times stance over the classes that count. `examples/clout.rs` measures clout
and every law's backing, old against new. Levers keep the old weights until the bloc.

### Movements over laws (0.51.0)

Item 305, slice 2. **Thesis (Victoria 3):** movements form around one law, for it or against
its repeal, and their support moves its chances. **Counter:** in this world every movement
came from below, out of a grievance; owners only weighed a bill as it passed. **Synthesis**
(`laws::League`, `Sim::leagues_month`, monthly before the bill moves): every class with clout
of 5% and organisation of 0.35 presses for the one law its creed wants most (stance 0.6, not
already a cause's demand), and closes ranks to keep each law it backs (0.4) that the bill on
the table would strike. Strength grows by `0.25 clout org` a month (doubled to keep), fades
0.1 a month once its reason is gone. `Sim::leagues_on` adds `0.15 strength` a year for each
movement behind the bill and takes it for each keeping a law the bill would strike, capped at
0.4 either way. Ignoring a movement costs nothing until approval and the bloc (slice 3).
`examples/leagues.rs` measures who founds what and how fast.

### The governing bloc, approval and promises (0.52.0)

Item 305, slice 3, with item 245. **Thesis (Victoria 3):** a government is formed of interest
groups; legitimacy is their share of clout; approval says how each stands. **Counter:** a seat
in government is a word on a panel unless it changes what the classes do. **Synthesis**
(`laws.rs`): the order's ruling class always governs, and up to `BLOC_MAX` (2) classes with
clout can be taken in, once every `BLOC_WAIT` (2) years. Under the councils the commoners govern
beside the cadre (`laws::founding`): counted in legitimacy and approval like the ruling class,
never taken in or let go, and bringing no grip. An ally weighs `BLOC_WEIGHT` (1.5)
on bills; its causes do not come out until as strong as a rising needs (`Sim::stands`); the
ruling class gains `BLOC_GRIP` (0.011) times the root of the allies' clout in organisation
each month. `Sim::approval` sums half the mean creed stance on the laws in force, -0.6 times
the share below subsistence, -0.25 times its unbilled movement's strength, -0.3 for a broken
promise, +0.2 in the bloc. Outside the bloc, disapproval organises (`ANGER_ORG` 0.003 a month
at -1); an ally at `BLOC_LEAVES` (-0.5) walks out and the rulers lose `WALKOUT_GRIP` (0.05).
A push carries `min(1, 0.5 + legitimacy)` of a year. `Sim::promise_law` holds the chapters of
causes wanting a law as a tabled bill does for `PROMISE_YEARS` (5); `promises_year` breaks an
unkept one (+0.15 strength, +0.03 organisation, remembered `BROKEN_YEARS`).

### The owners' pools and the general law of accumulation (0.53.0)

Item 302, with the engine thread's general law. **Thesis (Victoria 3):** owners put a share
of their dividends into an investment pool and raise buildings of their own beside what the
state builds. **Counter (Capital III, the trinity formula):** what capital ploughs back is
already new plant here (`reinvest`); a pool on top of it would count accumulation twice.
**Synthesis** (`owners::POOL` 0.25, `Sim::pools_year` in `rulers.rs`): a quarter of what is
ploughed back raises new buildings (widening) and the rest deepens the plant there is. Capital
pools under capital, the estates under the lords (on the land only: farms, fuel works, mines).
Each kind orders one level at a time, at most `SITES` on order, of what its realm is shortest
of or pays dearest for (`WANT` 0.12), paid for out of the pool when ordered; a pool holds at
most `FUND_YEARS` (5) of a year's putting-in, and the rest is eaten. In every realm, the
player's too; she sees it on the Build page and cannot order or strike it. A pool is credited
to its home realm (`Sim::pool_income`), the seam the expansions' foreign investment will use.

**The general law** (Capital I ch. 25; `triangles::accumulate_law`, approved by Raven on
2 December): under capital, deepening raises labour productivity `Region::prod` by `SIGMA`
(0.5) times the growth of tools a head, harder (`MECH` 2) when real wages run above custom, at
most 8% a year, and a building level then needs `HANDS / prod` hands (`Region::hands_per`).
The usual pace still builds for half the hands at the old rate, so the hands a deepened plant
sheds are the reserve army: they fall back on their own account or wait for a wage, and their
want organises them faster than the gathered (measured: 0.637 against 0.594 organisation over
eight years). The Goodwin rotor's productivity growth is this growth, not a constant.
`STRATA_LAW=off` and `STRATA_POOLS=off` (native) give the old rules.

### Other realms pass laws (0.54.0)

Item 305 slice 4, with item 275 and item 291. **Thesis (Victoria 3):** every country has laws,
and its AI tables what its ruling interest groups want. **Counter:** until 0.54 only the
player's realm had a statute book, so a movement abroad could never be answered, and her laws
answered movements abroad. **Synthesis** (`laws.rs`, `realm_laws_year`, `realm_bills_month`):
a realm nobody plays keeps `Purse::enacted` and one `Purse::bill`, fought by the same clout and
creeds over its own regions (`clout_in`, `stance_in`, `backing_in`) and the causes in its realm
that want the law (`causes_behind_in`). Its ruler tables the law its ruling class wants most
(stance `RULER_WANTS` 0.4) or the law the street presses for as hard as a strike (`CONCEDE`
0.3), if it would be carried; pays `PROPOSE_COST` and a year's `PUSH_COST` from its treasury
above its reserve; and pushes it as far as its legitimacy reaches (`reach_in`). A defeated bill
holds it back `BILL_WAIT` (5) years. `Sim::law_in_force` is how a cause anywhere reads the law of
its own realm. A seat taken finds its realm's laws on its books (`take_seat`, `Seat::inherited`), as a Victoria 3
campaign starts with the laws of its date: they bind her levers at once, she may repeal them,
and their standing echo (material parts only, as abroad) rises with the hidden exposure.
Measured: most of what capital lost for the bots is these limits (Builder's first reign 76
years at 0.53, 55 with them, 70 with the limits lifted), because bots never repeal; item 304
weighs it.

Labelled differences, still the player's alone: the bloc, promises, movements over laws, a
repeal tabled on purpose, schools begun by a schooling law, and the laws' old direct pushes on
the mood (`material`): spread over every realm they pinned capital's clarity at 0.99 and broke
nine bands, so abroad a law does only what it does to tools, wages, tribute, militias, unions,
skill and capacity until item 288 reworks those pushes. `STRATA_REALM_LAWS=off` (native) gives
0.53's world. Measured (`examples/realm_laws.rs`, 16 worlds): capital's rulers carry about four
laws each by year 160 (the combination act, free trade in labour, votes for property, fee
schools), a Directorate's four; by year 300 one capitalist realm in fourteen has conceded
the ten-hour day and one Directorate in six the thaw, because the street pressed for them. Under the councils the delegates carry their own
laws against the commoners in about half the communes: the caste is a road history takes.

### Selling and buying out (0.55.0)

Item 303, first part. **Thesis (Victoria 3):** a government nationalises a building by paying
its owners and privatises one by selling it to the investment pools, and its economic-system
law says whether it may hold anything (laissez-faire may not) and on what terms it takes.
**Counter:** a purchase changes nothing that matters here: the plant runs as before with the
same hands. **Synthesis** (`owners.rs`): what changes hands is what each owner draws. A level
the realm holds pays its dividend to the treasury (item 326) and gives capital no clout; a
level capital holds is capital's profit and its weight on a bill. So a sale is cash now against
a dividend for ever and a stronger class of owners; a buy-out is the reverse, and the owners'
compensation goes into their pool and builds elsewhere.

A level is worth what it would cost new on the owners' books (`level_worth`: price, cost and
months on its card, times `Region::book`). `sale(i, g)` sells the realm's levels to the owner
with the fullest pool that may hold them (the estates only on the land), as many as the pool can
pay for; `buyout(i, g)` prices the private levels, at half (`CHEAP`) under a law that lets the
realm buy cheap. Laws say who may own with `owns = <owner> +|-|cheap` in laws.txt, owners named
by `owners::KEYS`; `may_own_at(i, k)` is the order's rule as the laws in force there change it.
A change of order still expropriates by the order's rule alone. Two laws under capital, group
"Who may own": Laissez-faire (`owns = realm -`, tools +0.2: the realm may hold nothing, sells a
building a year and may buy out nobody) and the Public enterprise act (`owns = realm cheap`,
tools +0.2, w +0.09). Same rules in every realm (`owners_law_year`): a realm under laissez-faire
sells a building a year, the player's too; a ruler nobody plays also sells one when its treasury
is under its reserve, and buys one out when it may buy cheap and its treasury is over the hoard.
The Build page has Sell and Buy out on each building of hers. `STRATA_SALES=off` (native) turns
selling and buying out off. Measured (`examples/sales.rs`, 16 worlds): capital's rulers pass
laissez-faire in most realms by year 160 and fewer later; the realm holds 2 to 10 in a hundred of
capital's building levels (1.5 at year 80, 9.5 at year 300). Nobody passes the Public enterprise act unprompted: it waits for a street that presses for it.

### Debt and default (0.56.0)

Item 303, second part. **Thesis (Victoria 3):** a treasury that runs dry borrows up to a credit
limit set by what the country earns, pays interest, and past the limit defaults. **Counter:** in
Victoria 3 the lenders are nobody and a default is a mood penalty from nowhere, which rule 289
forbids. **Synthesis** (`debt.rs`): the lenders are a class. A treasury may run into debt as far
as `CREDIT_MONTHS` (12) months of its income (`Seat::funds`, `Purse::funds`: the treasury and
its credit; every price and running cost reads them). Each year it pays `INTEREST` (6%) on what
it owes, into capital's pool where capital may own, abroad elsewhere. A realm that owes more
than its credit defaults (`debt_year`, run on the books just closed): its own buildings pass to
capital (on the land, where only the estates may own, to them) at their written-down worth
(`triangles::devalue`) until the debt is met; what no creditor at home may take is repudiated;
its credit is shut `SHUT_YEARS` (10) and it spends only what it has. Booked as "interest and
default" (`B_DEBT`). Same rules in every realm. A ruler nobody plays declares war only with a
year of its soldiers' pay in hand (cash, not credit), and since 0.55 sells a building when under
its reserve. Measured (`examples/sales.rs`, 16 worlds x 300 years): 47 defaults among about 700
realms, none in debt at the end. `STRATA_DEBT=off` (native): a treasury stops at zero as before.
Deepened with it: the Staple right (tools -0.1, was -0.06: its bite had fallen to 10%).

### Co-operatives, the owners' memory, capital's aims (0.57.0)

Item 304, the ownership balance pass. **Co-operatives** (Victoria 3's cooperative ownership, in
the group "Who may own"): the Co-operative act (`owns = workers builds`, w +0.12, tools +0.15)
lets those who work a building own it, and hands what the realm's treasury builds to them
(`Sim::builds_for`, read when a site is ordered, by the player and every ruler). The engine
thread's half (`produce()`, acef2f5): a co-op's share of what is drawn goes to the wage earners'
income, not capital's table, and keeps no pool, since a co-operative factory is its own
capitalist (Capital III ch. 27) and ploughs back like any firm. A law that lets an owner hold
what the order does not suffer protects it from `expropriate` (`law_allows`); a change of order
still takes by the order's rule. **The owners' memory:** a buy-out is remembered five years
(`owners::REMEMBER`) in the approval of the class that held it (`owners::holder`): -0.1 paid in
full, -0.3 at the cheap price, at most -0.5 ("its works bought out"). Approval below zero
organises a class outside the bloc. **Repealing bots:** a steward that repeals any law holding a
lever off its default reigned shorter under capital (57 to 51 years; the patron 72 to 66): a law
struck takes its own good with it and the fight costs, so the inherited laws are a real cost and
the bots keep them (`REPEAL=1` in the playtest example tries it). **Capital's aims** reset by
their rule over 144 worlds: 1.35, 1.7, 5.9 (were 1.4, 5.0, 11.5).

### Creeds in data (0.58.0)

Item 338, room for the expansions. The creeds were four fixed slots in code and in each law's
`creeds` line. They are now read from `data/creeds.txt` (`causes::creeds()`): each has a key, a
name, the order it wants (`toward`), its words, and the classes whose zealots hold it; one is
the default for every class no creed names (`creed_of`). A law gives stances by key
(`creeds = levellers 0.9, ledger 0.2`), and a creed it does not name stands at 0. The page takes
the creeds' names from the world. So an expansion's tendency is a block in creeds.txt and its
stances in the laws, with no code. A pure refactor: the unplayed table is byte-identical.

### Trade that follows prices (0.59.0)

Item 88, first slice, in `goods.rs`. Measured first (`examples/tradeshare.rs`, eight worlds,
years 60 to 120): only 2 to 4 in 100 of any good crossed a region line, 1 to 3 in 100 a border,
and regions put the most hands where their land was worst (the correlation between what an
hour makes of a good and the hands at it was −0.5 to −0.85 for six goods of eight under
capital), because each region sized every trade to its own demand divided by what an hour
makes there.

- Labour follows what an hour fetches (`value_pull`, `VALUE_PULL`). Each region still starts
  from what its own demand needs; the target for each trade is then multiplied by the ratio of
  an hour's return there (price times what an hour makes, with a subsidy paid on it or a levy
  taken from it) to the average hour, raised to a power set by the order: capital 2.5, the
  Directorate 1.2, the councils 0.8, the lords 0.3, the broken lands 0. Thesis: under commodity
  production the law of value shares out labour. Counter: production for use does not ask what
  an hour fetches, and a region bound to what sells starves when the road is cut. Synthesis:
  every order asks what is needed first; how far it leans toward what pays is the order's.
- Merchants carry from cheap to dear (`arbitrage`, `ARBITRAGE` 2, `ARB_FRICTION` 0.03,
  `ARB_SHARE` 0.4). On top of surplus moving to shortage, on every road, sea lane and open
  border, each good flows from the cheaper side to the dearer by the relative price gap past
  the friction, times the goods on hand and the link's openness, at most 0.4 of what the cheap
  side has left. Wars, blockades, tariffs and embargoes stop it as they stop the other flow.
- `Market::abroad` keeps what crossed from another realm this week, apart from `imports`.
- Result: 4 to 16 in 100 of a good cross a region line, 2 to 11 in 100 a border; prices differ
  less between regions (coefficient of variation 0.11 to 0.43 before, 0.06 to 0.17 after); under
  capital the correlation is now +0.4 to +0.85 for fuel, ore, tools, luxuries and data. Grain stays
  negative (−0.33): every region still feeds itself first. Table re-pinned, 0 out of band.
- Switches (native only): `STRATA_VALUE=off` or five exponents, `STRATA_ARB=off` or a number.
- Duties on single goods (253) were built again on top of this and measured: all 32 settings
  moved every outcome by 0 to 5% (5% at four times this trade). Taken out again; whether trade
  policy becomes laws instead is put to Raven.

### Production methods (0.60.0)

Item 228, first slice, in `plant.rs`, shaped with the engine thread. Victoria 3 gives every
building its methods; under capital the method here is capital's technical composition, which
the owners raise as they accumulate (`triangles::accumulate_law`), and Raven ruled on 2 Dec that
players get no lever on mechanisation there for now. So there is one ladder, not two.

- Three methods (`METHODS`): by hand, with tools, powered. A housed hand turns out
  `METHOD_YIELD` 1, 1.4 or 1.85 times as much (`Region::method_gain`, inside `plant_yield`), and
  the trade draws `METHOD_IN` tools and fuel for each unit its housed hands make (none; 0.06
  tools; 0.08 tools and 0.12 fuel), added to the region's demand (`method_inputs`, `housed_part`).
  Short of an input, a works gains less and draws less, by `METHOD_STARVED` 0.85 for each point
  short: it falls back toward working by hand rather than outbidding households for heating.
- Who sets it. `Region::method` is set each month (top of `Sim::market`): the player's
  `Seat::method` in her realm, elsewhere `method_habit`: the lords by hand, the councils and
  capital's realms with tools, the Directorate powered, a step lower while any region of the
  realm is short of tools or fuel by a tenth. A new seat finds its order's habit in place.
- Under capital (with the engine's law on), capital's and the other owners' levels go by
  `method_of_prod(prod)`: by hand under 1.5, with tools to 3, powered above. They draw that
  method's inputs; their gain is already in `prod`. The realm's own levels follow
  `Seat::method` (with tools, the habit), but the page offers no lever under capital: the bite
  check is not run there, as the realm's own share is too small to move it. The page shows the
  method capital's own works have reached.
- One lever for every building at once. Set building by building, a method moved the realm by
  0 to 9% on the bite check (one good of eight); for all buildings at once it moves 17 to 63%.
  `Seat::method` stays per building, for a later slice.
- Not yet: the realm's own levels under capital shedding hands at the method's rate, and under
  the councils a higher method shortening the working day instead of raising output (both the
  engine thread's side). `examples/methods.rs` prints the method, gain and input shortages by order.
- The balance table moved and was re-pinned, 0 out of band. Capital's late share of regions
  pinned at the ceiling of hunger sits on its 10% band: at 0.59.0 it read 7 to 8% on the gate's
  eight worlds and 10 to 11% on 24 others (`TABLE_FROM`, `TABLE_N` in `examples/table.rs`).

### What a class goes short of (0.61.0)

Item 276, first slice: the class cards on the Classes page carry a row "goes short of": for
grain, fuel and cloth, the share a head of that class goes without. `goods::short_of(market,
income)` buys the needs in `NEED` order at the stalls' prices out of an income, as the
households do in `Sim::market`, and counts what the income cannot buy and what the stalls lack
for everyone. The page (`lib.rs`, the "cls" rows' eighth field) runs it over every cell of the
class's income strip and averages, so the poorest of a class go short first and two classes in
the same market read differently. Display only: the table is unchanged. Not yet: what each
class pays in the take (the engine does not book the take by class).

### New land in every order (0.62.0)

Item 23: until now only the lords (Clear new fields) and the councils (Build new commons) had
a decision that widens what the land can feed. `data/decisions.txt` adds one for capital,
Enclose and drain the wetlands (cost 220, rests 12 years, capacity +15%, tools −2%: the
investment it takes from plant), and one for the Directorate, Plough the virgin lands (cost 200,
rests 12 years, capacity +40%, tools −5%: machines spent in the field). Material effects only
(rule 289). Sized by the bite check: 18% (hunger) and 15% (output a head). The plan's realms are
seldom bound by land, so the campaign had to be large to matter; the campaign of the 1950s
added about two fifths to the sown area. Decisions are the player's, so the table is unchanged.

### Trade policy as laws (0.63.0)

Item 253, as Raven chose on 2 December: duties on single goods were measured at 0 to 5% and
dropped, and trade policy became laws, as in Victoria 3. Thesis: a stance button let the player
set the realm's trade by fiat, and every other realm by its order's custom. Counter: trade
policy is the most fought-over law there is (the Corn Laws, the tariff of 1879), and a button
that no class resists is not politics. Synthesis: four laws in a new group, Trade policy, with a
`trade =` key in `data/laws.txt`, fought over by the creeds like any bill:

- Free trade (stance 0): every border open. Ledger 0.9, levellers 0.2, covenant and order against.
- Mercantilism (3): exports cross freely, imports are cut to a quarter and taxed 15%. Order 0.6;
  ledger and covenant 0.3.
- Protectionism (1): the old tariff, both ways. Order 0.4, covenant and levellers 0.2.
- Isolationism (2): nothing crosses. Every creed but the covenant and the order against.

A customs house is enforced and tolls are porous: a tariff set by law lets a quarter through
(`TARIFF_OPEN` 0.25, also what a mercantile realm lets in), custom's tolls half (`TOLLS_OPEN`
0.5; both were 0.35 until now). With the two the same the lords' protectionism, which their
custom already matched in stance, moved their realms 14%. `BLOC_GRIP` rises from 0.02 to 0.03:
with capital's realms passing tariff laws, taking a class into a capitalist bloc read 9% again.

`Sim::trade_policy` reads the law in force (the player's books or the ruler's purse), and
`stance_toward` uses it, else `rulers_stance` (custom). Only a law keeps a customs house: the
15% toll goes to that realm's treasury and its works are sheltered (+12%), in every realm alike
(rule 291; until 0.62 both were the player's alone). The stalls pay the toll on what still comes
from abroad: hunger loses up to `SHELTER_DEAR` (0.08) of its relief, in full once a quarter of
the basket is imported. Laid flat on every realm, as the player's tariff had been, it pinned 13%
of late regions at the ceiling of hunger. The lords' covenant backs mercantilism at 0.3, under
the 0.4 a ruling class needs to carry a law alone: at 0.6 every lord sheltered behind it and
the changes of order before year 80 fell from 24 to 5 a century in some worlds.

Where it applies. Under capital free trade is the custom, so the law is not offered there; a
tariff law or mercantilism can be passed and repealing it opens the doors again (conceding to
the Open Gates tables that repeal). Isolationism under capital never passed (7 years in force
over 56 forks). The councils and the Directorate have no trade laws yet: on trial every one
moved their realms 3 to 8%, because the plan's realms trade little; they trade by custom until
the Marxism and Cold War expansions rework them, and their Open Gates and Home Goods movements
stand down meanwhile (no cause may ask for what no menu offers). The Open Gates and Home Goods
movements elsewhere ask for their law, and conceding puts it on the table.

Page: the Market page shows the trade policy in force, each law of the order with what it does
(a link to its card on the Laws page), and border by border only follow-policy or embargo. The
stance buttons are gone; `set_trade` stays as a no-op so old saves replay. The bite check's
stance options are replaced by the laws. Bite: see the CHANGELOG. The table is re-pinned.

### Forces of production open the methods (0.64.0)

Item 25, first slice. A reviewer asked for a tech tree; the answer then was no menu of
inventions, since tools a head already grows from investment, so let its level open things.
Victoria 3 opens production methods by technology; here they open by the forces of production.
Thesis (0.60): any realm could set any method from the first day. Counter: a powered mill in a
realm of hand tools has nothing to drive it. Synthesis: `plant::METHOD_TOOLS` (0, 1.2, 5) are
the tools a head (`Sim::tools_a_head`, the realm's regions weighted by their people) a realm
needs for each method, and `plant::method_open` gives the highest one open. In `Sim::market`
step 0 every realm's method is held to it: the player's order and other rulers' habits alike.
Capital's own levels still go by `method_of_prod`. The thresholds sit where lords' realms start
(about 1.2 tools a head) and where capital and the Directorate are by their first century.

Measured on the table, with 16 worlds a set, the share of late capitalist regions pinned at the
ceiling of hunger runs 8 to 14% before this change and 9 to 12% after: the figure sits on its
band's edge in any build (item 216). The pinned 8 worlds read in band.

On the Build page a locked method's button is disabled, its line says what it needs, and when
the order stands above what is open a line says what the works run at now.

Item 40's defensive pacts were built (`pacts.rs` on branch `parked/pacts-40`): one rule for
every realm, a partner's arms counted by whoever weighs a war (`shield_of`), partners called in
on a declaration. Measured with `examples/pacts.rs`: a seat that offers a pact to every
neighbour who would sign holds 1.1 pacts on average, and wars declared on it fall from 157 to
135 over 317 seats and 60 years, war-years from 3.1 to 2.9. On the bite check that is 1 to 5%.
Not shipped (rule 295); kept for the Cold War expansion's blocs.

### Capital abroad (0.65.0)

Item 40, export of capital, Raven's "Build it as drafted" of 2 December. The engine thread built
the source and the payout; this side built the table and the rights (`abroad.rs`).

Thesis (Victoria 3): foreign investment needs investment rights, a subject grants them to its
overlord without being asked, the buildings are the investor's and their dividends go home, and
nationalising them is an affront. Counter (Lenin, *Imperialism*, ch. 4): the export of capital
is what a ripe capitalism does with a surplus it cannot place at home; it builds where labour
and ore are cheap and holds what it built. Synthesis: why capital goes is the engine's; what it
holds is a share of the host's plant, kept level by level like any owner's.

- Source (engine): under capital, half the year's surplus that finds no placement at home
  (`triangles::EXPORT_SHARE` of the unrealised) goes abroad instead of onto the overhang, where
  the realm has rights or a neighbour that would grant them (`Sim::export_income` into
  `Purse::surplus_capital`). The v0 flow in `Sim::trade`, which put capital into the host that
  never left home, is retired (`STRATA_EXPORT=old` keeps it).
- Payout (engine): under capital each realm's `owned_abroad()` share draws its part of capital's
  line off the host's table; a concession under the lords sends a fifth of what its levels
  make. At home (`triangles::dividend_home`) four fifths go to superprofit and a fifth into
  `Region::aristocracy`, added to the home wages next year: the labour aristocracy.
- With the flow retired capital's plant stalled at home, and the engine thread found why: the
  general law shed hands from deepened plant but never let a hand on it make more. Now under
  capital output a head rises as `prod^PROD_YIELD` (0.15) and that gain is relative surplus
  value (Capital I ch. 12): it divides the wage share, so the real wage holds at custom and the
  extra product is the owners'. Induced mechanisation is capped at 1.6 (`MECH_CAP`).
- The table: `Region::abroad` holds, for each realm, the share of capital's levels of each
  building that are that realm's. `own_change` dilutes it when capital at home adds levels, and
  wear takes from every owner alike; a sale or a default to capital dilutes it too
  (`capital_grew`); a buy-out pays the foreign share into the exporter's fund. `owned()` still
  counts it as capital; `Sim::clout_in` leaves it out of any class's weight.
- Rights (`Sim::rights`): capital asks a neighbour once a year while its fund holds a level's
  price, and is granted when the host's order suffers foreign capital, its border is not shut
  to the asker, they are at peace and neither seized from the other in twenty years
  (`grants`). A subject counts as granting. Three grants at most (`RIGHTS_MAX`). The player's
  realm asks and grants by the same rule: as rights and seizure, the levers measured 0 to 7% on
  the bite check, under the 15% rule (295), so capital decides it as it decides its methods.
- Where it stands: under capital where the laws let capital own; under the lords as a
  concession (the capitulations), shielded from the yearly expropriation; under councils, a
  Directorate or no order it is taken in the year the order comes. A ruler nobody plays seizes
  it outright (`seize`: the levels become the realm's, nothing paid) once one realm's capital
  holds more than 35% of its levels and it is the stronger (`SEIZE_AT`). Either way the exporter
  remembers for twenty years and is twice as ready to declare war on the host, even if it is not
  warlike (`SEIZED_KEEN`).
- Each year (`abroad_year`) the surplus goes into the export fund (capped at five years of a
  running mean) and the fund orders up to two sites at a time abroad: the building a region is
  shortest of, weighed with its rate of profit (`PROFIT_PULL`). Sites are worked like the
  owners' own and credited to the exporter.

Measured on the table (8 worlds): late capital's tools a head 9.4 at 240-300 (63.6 with the
leak), its hunger 0.33 (0.16), crises about 9 years apart; every figure in band, re-pinned.
On the Market page, "Capital abroad" says what your capital has waiting and has raised abroad,
and for each realm whether capital goes each way and what it holds. A region's Buildings card
says what share of capital's levels there is held from abroad.

### The crown's ground (0.78.0)

Item 275, third slice: a law can open a building otherwise closed, after Victoria 3's laws that
permit one. `plant::CROWN_ONLY` lists buildings only the ruler may raise or hold under an order:
under the lords, the mine (the prince's regale below ground). `Sim::crown_at(i)` gives the bits
for a region: `CROWN_ONLY` for its order, plus any `crown =` building of a law in its realm's
books (`Sim::books(i)`) of that order, less any `opens =` building of one. On the crown's ground
the ruler builds as before; owners do not order (`pools_year`), capital from abroad does not
(`place_abroad`), the realm's levels are not sold (`Sim::sale`), and `sites_week` strikes such
orders already placed. The lords' group "The crown's ground" has two answers: Mining freedom
(`opens = Mine`, tools +0.15; bite 22%) and Forest law (`crown = Fuel works`, tribute +0.05;
bite 15%). The Guild charter, which fell to 6% when the mines closed, now also raises the
tribute by 0.05 (the masters pay for their charters; bite 20%). tests/crown.rs.

### Laws that bar a building (0.74.0)

Item 275, second slice, after Victoria 3's laws that outlaw a building. A law may name
buildings it bars (`bars = Weaving mill` in laws.txt, `Law::bars`, by `plant::DEFS` name).
`Sim::bars` gives each region a bit for each barred good: a law in its realm's books (the
player's by her seat, any other realm's by its purse) whose order is the region's (a lords' law
does not reach a province of another order under the same flag). `Sim::barred_by(g, i)` names
the law. While it stands nobody orders a level there: the player (`site_blocked`: "a law of the
realm forbids it"), rulers nobody plays (`rulers_year`), owners (`pools_year`) and capital from
abroad (`place_abroad`). Each week `sites_week` first strikes every order on a barred building,
whoever placed it. Levels already raised stand and work. The only law that bars anything is the
Guild charter, which bars the weaving mill. The page: plant rows carry the barring law's label
as their 11th entry; a barred building's buttons are off and its row says "barred by law".
`__strata.enact(l)` (test hook `test_enact`) puts a law in the seat's books unlogged.

### Freedom of the crafts (0.73.0)

Item 275, first slice: laws on what may be worked (`crafts = free | bound` in laws.txt,
`Law::crafts`: 1 free, -1 bound, 0 custom; `Sim::crafts_law`). In a lords' region the market
sets `Region::crafts` each month from the realm's law. Free: labour follows what an hour
fetches at `goods::FREE_PULL` (1.2, the plan's pull) instead of the lords' 0.3, and
`Region::scale` counts as under the councils; the law carries `tools +0.2` once. Bound (the
Guild charter): labour does not move toward what pays (`goods::BOUND_PULL` 0); the law carries
`ruling.org +0.06, tools -0.05` once. Group "The crafts"; every realm passes either by the same
clout, and lords' realms nobody plays do pass the charter.

### Remaking a province (0.72.0)

Item 167, after Crusader Kings' conversion (`remake.rs`). A region under a realm's flag whose
order is not the realm's (`polity_mode`) can be set to remaking (`start_remake`,
`player_remake`; `remake_open`). Each week it costs `remake_cost` out of the treasury (the
player's into the politics book) and goes `remake_pace` / 48 of the way, where `remake_pace` =
`PACE` (0.25) / (1 + the old ruling class's organisation): four to eight years. An unpaid week
goes nowhere. At the end `set_mode` puts it under the realm's order. It ends unfinished if the
province changes hands or comes over by itself; the player can stop it (`stop_remake`) and lose
what was done. A ruler nobody plays sets to remaking every province of another order it
conquers (`take_region`), in place of the three-in-ten stroke of before.
`STRATA_REMAKE=off` (native) keeps the stroke. The page: the province's header offers
"Remake it after your order" and then shows its progress (`remk` in the frame).

What it costs (item 377, 0.89.0). Thesis (0.72): a flat 5 a week, meant as half of what a realm
of three provinces puts by in a quiet year. Counter: a quiet year puts by 40 to 100, and a new
seat takes in 14 to 74, so the remaking cost 240 a year, three to seventeen years of a seat's
income. A seat that inherited one emptied its treasury of 100 in five months and stalled. Rulers
nobody plays paid it out of hoards or stalled, so poverty, not a choice, set how fast they
remade what they took; a smaller flat number (0.75, never shipped) let them all pay and remake
faster than history had them do. Synthesis: as Crusader Kings scales a ruler's costs to what
the ruler takes in, `remake_cost` is `SHARE` (half) of what the treasury takes in a week at
last year's pace (`rate`), and never less than `FLOOR` (0.1 a week). A seat whose books have
not closed once has taken nothing in, so it pays the floor in its first year. One remaking
never drains a treasury that takes anything in; two take all of it. Paid every week, the work
goes slower (`PACE` 0.3 to 0.25), so rulers nobody plays take a little less time than poverty
gave them: a median of 7.2 years over 48 worlds against 8.2, with each order holding about the
share of the map it held (`examples/remakes.rs`; `remakes seat` prints what seats take in
against what a remaking costs them). At 0.2 they took as long as before, but a remaking under
capital lost the race to the lords' land going over by itself and moved nothing on the bite
check (8%, against 21% at 0.25).

### Where a level is worth most (0.71.0)

`Region::level_worth(g)` = the good's price times what a hand of the trade turns out from that
ground (`goods::productivity`). The Build page's name button orders a level where it is highest
among the realm's regions and marks that region "worth most"; the bite check orders there too.
Until 0.70 the page ordered where the trade had least room and the bite check where the good was
dearest, which for ore is where the ground has none.

### Every ruler's war goals, and investment rights at the peace (0.70.0)

Item 311, rule 291. `Deal.rights` (bit 128 on the page, weight `W_RIGHTS` 30) is a term of the
peace table and a war goal: the winner's capital may build in the loser's land as a granted right
allows (`abroad::Right`, pushed by `settle`, since `grant_rights` refuses realms at war). It is
open where `Sim::rights_open(from, to)`: the asker's capital looks abroad (`exports_capital`),
the grant is not held already nor past `RIGHTS_MAX`, and the loser's order suffers foreign
capital in some region (`hosts_foreign`). It is never named with annexation or a change of order,
needs no breakthrough (as a humbling or reparations), and costs half an infamy when named.

`goal_toward` (rulers nobody plays): a commune that alarms an owning realm, change of order; a
realm of one region, annex; otherwise by the declarer's order: capital whose capital looks abroad
names rights and a humbling; lords and a Directorate with `SUBJECT_ODDS` (2) times the other's
arms name a subject; otherwise a province. A letter between two such rulers that hands the side
that declared its victory settles what it declared for. `STRATA_ORDER_GOALS=off` (native) keeps
the province-only goals. `examples/goals.rs` counts what wars are declared for.

### Economy of scale (0.69.0)

`Region::scale(g)` = 1 + min(`SCALE` 0.02 x levels over `usual(g)`, `SCALE_MAX` 0.2), multiplying
what a housed hand of trade `g` turns out in `plant_yield` and `housed_part`. It is 1 where
nobody counts, at or under the usual pace, under the lords (the guilds), and under capital's
law (where the concentration of capital is in `prod`). The bite check orders a building in the realm's region where its good
is dearest.

### The councils' shorter day and who hands over the take (0.68.0)

Under the councils a better production method lifts what the hands turn out
(`triangles::method_lift`), and half of that lift is taken as a shorter day:
`Region::hours = lift^-0.5` (`triangles::councils_day`; `STRATA_DAYK` weighs it,
`STRATA_DAY=off` keeps the old day). Intensity is multiplied by it, and the seat's free time is
1.1 less the working-hours lever times it. Every other order works the whole day.

`Region::take_by` books who handed over the year's take as shares (display only): the lords
1.0; under capital, capital by what it owns and the proletariat by cooperatives; under the
Directorate the proletariat by the wage share and the cadre the rest; under the councils
commoners and cadre by what they would have had; a warband's unwaged 1.0. The class cards weigh
each region's shares by its output.

A Mine worked powered gains `plant::PUMP` (0.35) beyond the usual powered yield. Since 0.89.0 hands in a mine's shafts dig `HOUSED + DEEP` and hands in pits `COTTAGE - DEEP` (`plant::DEEP` 0.45), as `FINE` does for fine goods: the Mine had fallen to 7% to 9% on the bite check.

### Decisions opened by the forces of production (0.67.0)

A decision can name the tools a head its realm needs (`tools =` in `data/decisions.txt`); until
the realm has them it is shown locked, with what it needs, and cannot be ordered
(`Sim::decision_open_here`; `open_decisions` gives it a wait of -1). Buy the newsfeeds and
Plough the virgin lands need 5 (powered work), Enclose and drain the wetlands 1.2 (with tools).
Electrify the countryside, the councils' at 5, adds 12% to tools a head and 5% to land. The bite
check measures a gated decision only where it is open.

### Laws opened by the forces of production (0.65.0)

Item 25, second slice. Victoria 3 opens laws by technology; here, as the production methods
since 0.64, by tools a head. A law in laws.txt may say `tools = 5`: below that, across the
realm's people (`Sim::tools_a_head`), it cannot be put to the realm (`Sim::law_open`). That holds
for the player's bills, for the classes' leagues, for other rulers' bills
(`realm_laws_year`), and for the movements born of what was built: a ten-hour movement does
not rise where the law it would ask for is not open yet (the rule that no cause asks for what
no menu offers).

Three laws wait on powered work (5 tools a head, `plant::METHOD_TOOLS`): the Ten-hour day and
the Right to combine under capital (a working day counted by law and unions in the open come
with hands gathered by the hundred under powered works) and the Four-day week under the councils
(a shorter week for everyone needs powered work to make it up). Measured with
`examples/tools_head.rs` over 12 worlds: half of capitalist realms younger than twenty years
and a quarter of young communes are below 5; lords' realms sit between 1 and 2, Directorates
far above. Gating the lords' Charter of the market towns at 1.2 was considered and left: it
would close it for most lords' realms for fifty years and hold back the road to capital.

On the Laws page a locked law says what it needs and what the realm has; its card's button is
disabled. Bite check: Ten-hour day 17%, Right to combine 20%, Four-day week 30%.

### Bite repairs after the retune (0.65.0)

Rule 295. Retiring the export leak moved the world under five thin options, which fell to 9 or
10% on the bite check. Each got more to act on by a material route:

- A class taken into the bloc gives its own organisation to the state, 0.6% a month
  (`laws::BLOC_TAME`): its organisers take office and its unions answer to the state (Gramsci's
  trasformismo). The workers in capital's or the Directorate's bloc read 23 to 24%.
- A middle class in the bloc wears the ruled's clarity, 0.4% a month (`BLOC_VOICE`): the
  shopkeeper and the clerk tell the rulers' story in the ruled's own streets. The petty owners
  in capital's bloc read 14%. (The grip alone could not lift them: rulers sit near its top.)
- Where data is plentiful and a state keeps a police, its files wear the ruled's organisation,
  up to 3% a year (`plant::FILES_ORG`, `Region::filed`). The Archive reads 12%.
- The Mine reads 11% with no change of its own (thin). Letting an ore shortage hold capital's
  deepening was tried and left out: it put early capital's hunger under its floor.
- The levellers oppose the Charter for the planners at -0.3, not -0.5. Many in the assemblies
  want the plan to deliver; at -0.5 it passed in no commune's seat.

### Wars end with their principals (0.66)

A war belongs to the realm that declared it and the realm it was declared on. Where either is no
more, the war ends with it that year ("ended, one side being no more"), though allies on either
side still stand. A realm taken whole in one war is not given in to, nor gives in, in another
that same year.

### Reading the page

The top row (`renderTicker`) carries the realm's standing figures: treasury, the ruling class's
line, food in store (months of grain, from the market's stock over demand), product (all goods
made in a month), people, tools a head, hunger, unrest and regions. On a phone it is two rows
of five. A term's tooltip explains the idea from the glossary; where the term is also a figure,
`LIVE` in `game.html` adds a "right now" list built from the current frame. For unrest and
hunger that list says what makes the figure, in points: the engine keeps the terms of each
year's sum for every region (`Region::why_unrest`: the vanguard, a cadre grown into a caste,
the aware who go without, the organised who go without, famine, what works damp, what fear
holds down; `Region::why_hunger`: the ruled below enough, goods the market could not supply),
the page averages them over the realm by people, and whatever unrest holds beyond its terms is
shown as the mood left by what has been done. A tap on hunger or unrest in the top row opens
a window (`figCard`) with those terms, the worst regions, what is going on that bears on the
figure and what can be done about it, each line a way on to the page or region it names. The
frame's `wk`
field lists every work in the world as `[cell, kind, built, region]`, and `workMarks` draws
each on its own cell with a five by five pixel sign. With a mouse, `mapTip` names the region
under the pointer, who holds it, its people, hunger and unrest, and any work on that spot.

### The storyteller

The engine makes trouble; the page decides how it is told. The rule is that only a question
that needs an answer, or an ending, may stop the clock. Everything else is a notice at the edge
and a mark on the alerts strip. Three numbers pace it (`REST`, `REST_AFTER_END`, `AGAIN` in
`game.html`):

- After any stop the player is owed five quiet years, and eight after a reign ends. A great
  dilemma that comes due inside a rest waits at the edge like a lesser one.
- The same trouble does not stop the clock twice in twenty years. A cause rising is keyed by its
  kind and region, so a league that dissolves and forms again counts as the same trouble.
- A province rising against the realm and a war declared on the player break a rest, though two
  wars inside five years stop the clock only once. A war being lost stops it at most once in
  twenty years, and not inside a rest. The end of a reign and the fall of the realm always stop
  it.

The storyteller lives in the page and changes nothing in the engine, so a saved game replays
the same whatever the player was shown.

### Threads, omens and looking back

Spacing the blows is half of pacing. The other half is that a blow should be seen coming and
remembered afterwards. The page keeps a **thread** for each strand of trouble: a cause in a
region, the strain in a region, a neighbour who makes war, a great question gathering. A thread
collects dated beats as it grows (`feedThreads` in `game.html`).

- An **omen** is a beat that says a stop may be coming. It arrives as a letter marked Coming.
  The engine supplies what can honestly be known ahead: a strike within a fifth of the strength
  it needs to rise; a region three quarters of the way to a crisis, and again when one can
  break; a warlike neighbour as strong as the player, and again when it is strong enough to
  declare (`Sim::war_threats`, the same test the yearly reckoning of wars makes); a great
  dilemma whose tests hold or are four fifths met (`Sim::brewing`, with the `omen` line of
  `dilemmas.txt`). At most one omen letter comes in two years, and one per thread in six; the
  rest are only written into the thread.
- When the clock stops, the card shows **how it came to this**: the last beats of the thread
  behind the stop. The Realm overview lists open threads under "What is brewing".
- Every stop has **a face**. A cause has its leader. A dilemma is brought by a named person of
  the region, of the class and stand its `voice` line names, and the answer is entered against
  their name, so the same person can come back with a record. A war names whoever commands
  for the side that declared it. The card shows their trade, age and what they are known for.
- **Looking back**: three years after a stop, a letter says what became of unrest and hunger
  in that region since.

Not built yet: a budget for trouble inside the engine, and careers for these people beyond the
record of what they did.

## How it is kept honest

- **Determinism.** The simulation uses its own `exp`, `ln` and `pow` (`det.rs`) and its own
  random numbers (`rng.rs`). Six older lines use a frozen copy of the browser's `log`, `exp` and
  `pow` (`libm.rs`), so that old saves keep their history; new code uses `det.rs`, and the test
  `own_maths` fails if the simulation calls the machine's functions.
  `tools/same-engine.sh` checks that the browser build and the native
  build reach the same checksums.
- **Does it bite** (`bite.rs`, `tests/bite.rs`). Every choice the player can make is run in
  paired worlds that differ only in that choice. Each must change some measured outcome by at
  least a tenth. A choice that fails blocks the push.
- **Emergence** (`tests/emergence.rs`). Unplayed worlds must still produce unions, crises, every
  ruling order, and a history that keeps moving.
- **Balance table** (`examples/table.rs`). Medians by era and ruling order across unplayed
  worlds, against bands for unrest, hunger, clarity and how often orders change.
- **Bot rulers** (`examples/playtest.rs`). Idle, steward, squeezing, reforming, rescuing and
  warlike bots play 48 worlds, to see how long a first reign lasts under each.

At 0.3.0 the median first reign, in years, idle / governed well / squeezing: lords 64 / 79 / 24,
capital 34 / 70 / 16, Directorate 52 / 100 / 43, councils 38 / 94 / 29. Capital is meant to be
the hardest seat.

## Not built yet

Moving armies, named characters you can deal with, diplomacy beyond war and peace, weather that
drives harvests, a native window, sound.

### Blocks, levels and light (0.129.0, items 450, 454, 455)

`isoPic(rows, col, p, D)` in `19-living.js` raises an 8-by-5 (or any) picture as an isometric
block: each column's top dot swept back D dots as the lit top, each row's last dot swept back as
the shaded side, the picture on the near face, then a one-pixel edge of ink (`INK`) round the
whole; kept as a canvas in `WAY.sprites`. `sprite()`, `housePic()` and `seatSign()` use it.
`20-sound.js` gives the bass and pad their own gain nodes (`EL`) after their buses, and the
ambience, event and interface sounds their own dry, hall and echo sends (`BUS`), chosen by `bus`
while a sound is built; `S.el` holds the levels and `applyVol()` sets them. The light pass
(`seaGL()` and friends at the end of `18-ground.js`) draws on a WebGL canvas over `#shade` at a
block of `seaP()` device pixels: `seaMat()` writes each tile's water depth, land height and ice
once a world; `seaLay()` lays it with the ground's copies and turns; the fragment shader returns
a coloured, half-clear light, never the ground itself. `seaTick()` advances its time only while
the clock runs (rule 388).

### Births and deaths by class (0.130.0, item 441)

`crates/sim/src/births.rs`. `metabolism()` hands each class's shares below the hunger line and
below enough (`below`) to `births::growth()`, which sums `by_class()` by share: each class takes
the single rate's curve (`curve()`: room 0.02 a unit of income over 1.15, held between -0.01
and 0.022, births falling as 1/(1+(tools/6)²) when there is room) on its own income, times its
household weight (`weight()`), less 0.12 for each share starving. Class shares are not moved by
births. `STRATA_BIRTHS=off` uses the region's mean income instead. Test:
`births_and_deaths_go_by_class` in `crates/sim/tests/superstructure.rs`.


### Doctrine and congresses (0.131.0, item 432)

A realm's ruling creed carries its own amendments (`doctrine.rs`): an offset per law on the
creed held by its order, reset when the order changes. Every class's stance (`doctrine::stance`,
which `laws::stance_in` is with no amendments) reads the held creed as amended, so a congress
reaches bills, a law's fit and compliance, and the ruled's agreement and so hegemony. A congress
sits every 5 years, or at once in an organic crisis or after a change of order, and passes up
to two amendments of 0.5 or 1.0; a creed's `core` law (creeds.txt) cannot move against its
order. Each half step away from the creed costs the classes that hold it 0.3 approval,
fading over 10 years, at most 0.6. Drift past 2.0 is a schism: the ruling class's own reading
returns to the unamended creed, approval -0.2 for 10 years. Unplayed realms in an organic crisis
amend one step toward the strongest class outside their rulers' creed. Bite: the ruled class's
consent (Raven, 9 Dec).


### Owners and civil society (0.132.0, item 433)

`Region.held[owner][kind]` holds the apparatus levels others own: capital, the church, the
movement of the ruled (`superstructure::OWNERS`). `Sim::owners_year` (in `super_year`) raises one
level every `OWN_EVERY` (4) years up to `own_ceiling`, which reads the laws in force: The press
(`press = licensed|free|state`: capital's press ceiling 1, 2, 0; the movement prints under free),
Faith and the state (`faith = established|tolerated|separated`: church temples 0, 2, 1; under
separation the state's temples pass to the church and `can_raise` refuses the state a temple), and
the Association laws (`halls = legal|closed`: the movement's halls rise with the ruled's
organisation at 0.3, 0.5, 0.7). What a law forbids is shut. Owned levels speak in
`apparatus_inputs` at their owner's line (`OWN_LINE`), with their own staff: capital's press
propaganda at `OWN_REACH` 0.15 where capital rules, the church's at `CHURCH_PROP` 0.1 with a
tithe of working time (`TITHE`), the movement's halls adding `MOVEMENT_ORG` to the ruled's
organisation. While a press or faith law stands `line_of` scales the order's own voice
(`PRESS_INFO`, `PRESS_PROP`, `FAITH_PROP`), read live so a law struck leaves nothing behind;
an established church's tithe (`STATE_TITHE`) is working time the ruled give up. Nothing goes to
the treasury: a yearly fee paid in every realm let the realms that did not build catch up.
Test `owners_set_the_line`; example `press`.


### Trades and their tempers (0.133.0, item 474)

`trades.rs` reads `trades.txt`: a trade for each good and method (`plant::METHODS`), with gather,
danger and skill from 0 to 1. `trade_here(r, g)` is the trade by the region's method for the good
(`Region::method`; capital's own levels under capital go by `method_of_prod`, read here as the
realm's). `hold(r, g)` is the share of the other goods' hands whose method draws the good (tools
for every method above the hand, fuel for powered; grain `GRAIN_HOLD` 0.5). `figures(r)` weights
them by hands, housed hands by their trade and the rest at `AT_HOME`. Read only in T1 (test
`every_region_reads_its_tempers`; page test `tools/page/trades.js`). Design:
https://claude.ai/artifact/PwKcCyuAnBTXJgxM4p3MB2.


### Gather, danger and hold (0.134.0, item 475)

`trades::tempers(r)` is the housed hands' tempers less the order's usual (`trades::MEAN`, by
`examples/tempers.rs`), times the share housed. Gather: `consciousness`'s density reads
`trades::gathered(r)` = share housed x housed gather / the order's usual (clamped 0..1) in place
of `housed_all`. Danger: the exploited class's clarity gain reads want + `DANGER_WANT` (0.5) x
the danger excess; `births::vital` adds `DANGER_DEATH` (0.01) x the excess to its deaths. Hold:
`clout_in` weighs the exploited class's organised numbers by 1 + `HOLD_CLOUT` x the hold excess;
a strike's `struck` share by 1 + `HOLD_STRIKE` x the same. Test `trades_gather_and_endanger`.

### Skill (0.135.0, item 476)

Staffing: `trades::staffed(r, g, m)` works trade `g` one method lower where its skill exceeds
`skill_stock(r)` = `SKILL0` (0.65) + `SKILL_SCHOOL` (0.15) x the region's School levels; read by
`trade_here` and by `Region::method_shares` for the realm's own method (capital's levels under its
law follow `prod`, and capital pays for skill in the wage). Premium: the accumulation step's
wage pull (`phi`) adds `PREMIUM` (0.2) x the skill excess of `tempers` where it is above zero (never a discount), beside a union's 0.02.
Drift: `Sim::drift_year` sets each realm's `Stratum::drift` = `DRIFT` (3) x its people-weighted
skill excess, clamped 0..`DRIFT_MAX` (0.5). `drift_of(p, mode, kind)` gives (share, payer creed)
for the exploited class of the realm's capital: `payer_creed` is the Open Ledger under capital and
the lords, the Doctrine of Order under the councils and the Directorate. `stance_at` and
`hegemony`'s consent mix that share at the payer creed's reading. Test `skill_staffs_and_drifts`.

### Fronts, occupation and battles (0.137.0, war slice W2, item 469)

`War::lines`: one `Line { p, q, x }` per pair of enemy realms that touch (`p` on the side that
declared), refreshed each day from `fronts()`; a new pair starts at 0. `fight_lines` shares each
side's strength among its lines by the people on each (`people_on`). Each line has a battle on a
day with chance `BATTLES_A_YEAR` (12) x dt; the side that declared wins with odds
`fa / (fa + fb)`, and the line moves `drift() / BATTLES_A_YEAR` toward the winner, so the yearly
move expected is the old drift. A battle kills `BATTLE_DEAD` (0.003 / 12) of the people on the
line, the loser three in four (replaces the flat 0.3% a year at the front). The last
`BATTLES_KEPT` (64) battles are kept for the page. At |x| = 1 `break_line` frees one of the
pusher's regions held by the other, or occupies the other's most peopled region next to land the
pusher controls (`Region::held_by`); the line returns to `LINE_AFTER` (0.35). Occupied regions
turn out `OCCUPIED_OUTPUT` (0.5) in `goods.rs`, and the occupier takes `REQUISITION` (0.1) of the
region's share by people of its realm's revenue (`requisitioned`). A hold lifts once holder and
owner are no longer at war. `war_score` = `SCORE_HELD` (0.6) x (people held of the other side
less people held of one's own, as shares) + `SCORE_LINES` (0.4) x mean line; it is `War::score`,
read by `position` and the peace rules as before. Breakthroughs no longer move borders;
`pick_prize` names the most peopled held region first, and one not held only from a war score of
`SCORE_PROVINCE` (0.5); `settle` then signs over every other held region, never the loser's last.
A holder gathers `HOLD_INFAMY` (0.1) infamy a year per region held while a war for land stands
between them (`Deal::land`), which keeps the leagues
(`tests/wars.rs`: feared realm-years 360 and leagues joined 84, against 574 and 128 at 0.136 and
18 and 4 without it). An army at war buys `MUNITIONS` (fuel 0.06, ore 0.04 of output) in its
markets, and `military` loses `MUNITIONS_SHORT` (0.3) x the fuel shortage and
`MUNITIONS_ORE_SHORT` (0.2) x the ore shortage (`STRATA_MUNX` tunes all four natively). The Fuel
works and the Mine read 6-16% on the bite gate at random across burns of 0.015 to 0.09, so
`bite::PIT_EXEMPT` stays until the war slices are done. `STRATA_FRONTS=old` restores 0.135's
war. Measured (`examples/wars.rs`, 8 worlds, 300 years): provinces changing hands in war 24-26 a
century a world (25-26) against 33; realms ended by a breakthrough 1.5 a century against 18.8. Page:
`warMarks` (10-map.js) draws held land and the trenches; `linesHTML` (13-war.js) the lines and
battles; frame fields `held_by`, `wars[].lines`, `wars[].battles`. Test `tools/page/fronts.js`.

### The levy and the will by class (0.138.0, war slice W3, item 470)

`levy_rule()` (`STRATA_LEVY=old` restores 0.137; needs `fronts_rule`). `levy_weight(mode, kind)`
weighs a head of each class in the levy (tributary: peasants 1, lords 0.5, others 0.3;
capitalist: unwaged 1.2, proletariat 1, petty owners 0.6, traders and landlords 0.3, capital 0.2;
communal: commoners and cadre 1; directorate: proletariat and unwaged 1, capital 0.1; others 0.5).
`levy_of(r)` gives each class's share of a region's soldiers; the total stays `MOBIL_HANDS`.
`levy_split(r)` turns it into (land, rest) factors, each at most 3, and `goods.rs` takes the
soldiers out of the grain by the first and out of every other good by the second. `fight_lines`
shares each region's dead among its classes by the levy, those that give the officers
(`officers`: lords; capital and landlords; cadre) at `OFFICERS_DIE` (0.4), into
`War::dead_by[side][kind]`. `side_support` gives each class k a will of its own: the side's
common causes plus `-WILL_DEAD` (400) x dead / people and `-WILL_HANDS` (250) x soldiers /
people; the side's will is the mean weighed by people x (0.5 + organisation) x (2 for the ruling
class), and the two class terms appear as power-weighted causes. `Support::classes` carries
(kind, will, weight) to the page: frame `wars[].sup[s][2]` = [kind, will, weight, dead];
`classWills` (13-war.js). Measured (`examples/wars.rs`): provinces changing hands in war 26.4 a
century a world, wars standing 2.5 (3.0 at 0.137). Test: `tools/page/fronts.js` (her war's
classes, says summing to one, dead by class), with the hook `__strata.declare(q)`.

### The three levers of a war (0.139.0, war slice W4, item 471)

`levers_rule()` (`STRATA_LEVERS=old` restores 0.138). `Purse::call` and `Purse::pays`, -2..2
(0 steady), are each realm's, the player's included; `War::plan[side]` and `plan_wait` each
side's (`NO_PLAN` 255 the officers' own). Call-up: `CALLUP_UNDER` sets the measure `mobilised`
moves toward at war (up within half a year, down within one); `call_strength` multiplies
`military` by `CALLUP_STRENGTH` (and while at war by `TAXED_ARMS` 1.3 under a profits tax (1.2 at 0.139),
`EXPROPRIATED_ARMS` 1.3 under expropriation); the weariness a year at war is multiplied by
`CALLUP_WEARY`. The reserves answer sets the call-up to General. Who pays: `bill_of(p)` is the
setting while at war; history.rs takes `BILL_TAKE` from the incomes it falls on (`bill_will`
lists them), a wage stop adds `WAGE_STOP_GAIN` to capital's, and a profits tax or expropriation
keeps `BILL_INVEST` of investment; any bill but Borrow pays the soldiers off the books (no
upkeep from the treasury, never unpaid). `side_support` takes `BILL_WILL` (15), or
`EXPROPRIATED_WILL` (40), from each class the bill falls on, as the cause "the war's bill".
Plans (`PLANS`, `plan_fx`): `PLAN_BATTLES` multiplies the battle rate (both sides' plans),
`PLAN_DEAD` the side's dead, `PLAN_ADVANCE` its step when it wins; Attrition costs the enemy
`ATTRITION_STRENGTH` and `ATTRITION_WEARY`; Raid and burn (lords) never occupies, marks the
regions facing it `Region::raided` (`RAIDED_OUTPUT` 0.8) and carries off `PLUNDER` of their
revenue, with `RAID_INFAMY` a year; Buy the war (capital) `BOUGHT_STRENGTH` 1.7 (1.5 to 0.140) at twice the
pay; People's war (councils, defending only) the occupier at `PEOPLES_STRENGTH`, advancing at
`PEOPLES_ADVANCE`, with no requisition, the defenders tiring at `PEOPLES_WEARY`; Shock and
terror (Directorate) battles ×1.6 and its advance ×1.4 (×1.3 and ×1.25 to 0.140), `TERROR_INFAMY` a year (0.140: with
fewer wars after the crisis, `PEOPLES_STRENGTH` went to 0.7, so it still moves an outcome by a
tenth; Attrition's retune is 0.139's). A change costs `PLAN_YEARS` at
`PLAN_CHANGE`. `rulers_levers` sets unplayed realms' levers daily: General when their lines
average under -0.4, the bill on the ruled when funds are under a quarter of a year's pay,
Offensive at 1.3 times the enemy's strength, Hold (People's war for councils defending) when
losing. Bite: `Opt::War`, measured in a war both copies are in, judged also on outcomes 12-14
(months at war, land held, the war score). Web: `set_call`, `set_pays`, `set_war_plan`;
frame `mobil[4..6]`, `wars[].plan`, `wars[].plans`. Test `tools/page/levers.js`.

### The crisis before a war (0.140.0, war slice W5, item 472)

`crisis_rule()` (`STRATA_CRISIS=old` restores 0.139). `War::crisis` starts at `CRISIS_YEARS`
(0.5) in `declare_war`. While it runs, `step_wars` pays the soldiers (unless the bill falls on a
class) and skips everything else for that war: no lines, no battles, no age, no weariness (the
weariness step counts only wars past their crisis); mobilisation runs as at war. When it runs
out, a side nobody plays backs down (`back_down`) if its strength with allies is under
`BACK_DOWN_B` (0.25) of the other's (side declared on) or `BACK_DOWN_A` (1/1.3) (declarer);
`STRATA_BACKX` tunes both natively. `back_down`: the declarer backing down is settled as a
humbling of it; the side declared on backing down is settled with the goal (score set to 1 so
`pick_prize` may name an unheld province) and a humbling. `player_back_down`; web `back_down`,
frame `wars[].crisis` (months). `examples/wars.rs` counts "backed down": 0.5 gave 65 in 100
declarations, 0.3 36, 0.2 22, 0.25 about 29. Test `tools/page/crisis.js`.

### The war comes home (0.141.0, war slice W6, item 473)

`turn_rule()` (`STRATA_TURN=old` restores 0.140). `war_comes_home`, daily at the end of
`step_wars`: `turn_ready(p)` holds for a realm leading a war past its crisis when its capital's
exploited class has a will (from `side_support`) at or under `TURN_WILL` (10), soldiers of that
class (levy shares of `MOBIL_HANDS` x `mobilised`) of at least `TURN_SOLDIERS` (0.02) of the
realm's people, and a people-weighted clarity of at least `TURN_CLARITY` (0.4); the front then
turns at `MUTINY_ODDS` (0.1) a year, doubled while losing (score past 0.2 against). The player:
`Seat::turned` raises the dilemma `front_turns` at the year's end (`when = turned > 0`); its
seat effect `turn` calls `answer_turn`: 1 `concede_war` (the deal a side that gives in pays),
2 a throw at `turn_odds` (0.45 + 0.6 x the capital's repression - 0.6 x its exploited class's
organisation, less 0.2 unpaid, within 0.1..0.9): `shot` (weariness -2, the class's clarity
+0.05) or `insurrection`; 3 weariness -1.5; 4 `insurrection`: the war conceded and the capital
`transition`ed to the councils (a commune's to a Directorate). Unplayed: tributary and
Directorate throw, others give a voice (ruling org -0.15, exploited org +0.05). Veterans:
`settle` records (realm, year + `VETERANS_YEARS`, the class with most `dead_by`) in
`Sim::veterans` for each realm of a war older than a quarter year; when due, `veterans_home`
founds a Veterans' League (Ease for peasants, Hours for workers, Rotation for commoners) in the
realm's most peopled region where that grievance stands, or else adds `VETERANS_ORG` to the
class. Web: `turn_words` gives the answers with the odds. `examples/wars.rs` counts turns and
changes of order by world: 0.3 and 15 turned 185, 33 changes in 8 of 8; 0.1 and 10 turn 35, 6
in 4 of 8. Test `tests/turn.rs`. The dilemma is left out of `bite::options`.
