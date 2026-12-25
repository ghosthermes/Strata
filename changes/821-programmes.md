### Programmes (item 821)

Approved by Ghosthermes on 23 Dec, twice on cards: the reign arc design, then its fuller draft ("Approve as drafted"). Engine and page. Not for Wuliuan.

Before: a reign was scored on three thresholds of one figure, its line, and they showed only in a tooltip. In play the fastest way to all three was to squeeze until the order fell.

- **Three programmes at every accession**, as Crusader Kings 3 offers a lifestyle. One builds the order's line, one settles with the ruled, one holds or extends the realm. The lords: The granary, The charter, The sword. Capital: The works, The settlement, The flag. The Directorate: The plan, The thaw, The bureaus. The councils: The commons, The assemblies, The International, which face scarcity, the caste and encirclement.
- **A programme sets the reign's three aims.** Six kinds, all figures a reign already kept: the line, laws enacted, quiet years (want under 15%, unrest under 25%), regions gained, people, years with no blow; and under the councils, people fed or freed. Aims are worth what they were in the ledger (15, 30, 60).
- **It eases one thing and holds one lever.** Works and building cost 20% less, or bills move 25% faster, or two crises in five pass the realm by; and one lever cannot pass, or cannot go under, its usual step.
- **A line aim does not count in a year that closes with unrest at a half or over.** Squeezing to collapse no longer scores.
- **Taken in the reign's first two years**, from the agenda's first row or the card that seats a new order. No aim was ever counted before the second year turned, so nothing is lost by waiting. It is kept in saves.
- **A reign that takes none plays as before**: scored on its line, nothing eased, nothing held. So bots, old saves and every gate that seats a ruler read as they did, and the unplayed table is byte for byte the same.
- **Which rule decided.** One in, one deepened: the hidden thresholds are now the first programme of each order, shown. Each easing moves its figure by 15% or more (the second gate, `crates/sim/tests/programmes.rs`): works cost a fifth less, a bill moves 19% further in three years over 40 worlds, and 26% fewer crises land in a year of the reign. Figures on the balance sheet as `prog_*`. Leaders are faces only: the programme is the ruling class's.
- **Two places where the build differs from the draft's wording**, both to keep what the draft promised. The draft said an unanswered accession takes the first programme and also that bots and old saves would play as before; the first programme eases works and holds a lever, so an unanswered accession takes none and is scored on the same line aims. And "a crisis lands 25% softer" is built as crises passing the realm by, since a crisis the order rides out had nothing but its event to soften outside capital; at one in four that was 12% fewer crises a year over 40 worlds, under the gate, so it is two in five.
- **The marks are set from 144 worlds an order**, each programme in the hands of the ruler who would take it: the builder its line, the reformer its settlement, the conqueror its hold. The rule is the line's own: the first aim within reach of most, the third of about a quarter. What the read found and what changed:

| Programme | Before (reached) | Now | Reached now |
|---|---|---|---|
| The granary | line x4.75, x7.6, x12 (100, 92, 0) | third at x8.7 | 100, 90, 24 |
| The charter | 30 quiet years, 2 laws, people x1.25 (100, 100, 74) | 3 laws, people x1.45 | about 97, 65, 27 |
| The sword | 1, 2, 3 regions (97, 83, 59) | 1, 3, 8 regions | 98, 60, 24 |
| The works | line x1.35, x1.7, x5.9 (21, 12, 1) | x1.05, x1.2, x1.5 | about 45, 30, 17 |
| The settlement | 5 quiet years, 2 laws, 15 quiet years (64, 97, 39) | 2 laws, 5 and 20 quiet years | about 97, 64, 28 |
| The flag | 1 region, people x1.15, 3 regions (82, 85, 31) | as it was | 82, 85, 31 |
| The plan | line x1.2, x2.55, x3.35 (85, 12, 6) | x1.2, x1.6, x2.05 | 85, 49, 25 |
| The thaw | 2 laws, 4 laws, 5 quiet years (100, 60, 12) | third at 4 quiet years | about 100, 60, 17 |
| The bureaus | 20 years with no blow, 1 region, 45 years with no blow (93, 13, 78 at peace; 31, 79, 6 at war) | third at 60 years | about 93, 13, 55 at peace; 31, 79, 2 at war |
| The commons | line x1.06, x1.65, x2.3 (94, 51, 27) | as it was | 94, 51, 27 |
| The assemblies | 2 laws, 15 and 40 quiet years (88, 90, 58) | 25 and 70 quiet years | 87, 66, 27 |
| The International | 3,000, 8,000, 20,000 fed or freed (60, 43, 31) | as it was | 60, 43, 31 |

  "About" is read off the counts of the same worlds; the rest were played with the new marks. The bureaus pulls two ways on purpose: land is won by war, and war brings blows. Capital's line is the one that falls short of the rule: a builder's median there is only 1.03 times what the reign was handed, and an aim of three in a hundred is no aim.
- **The line's marks moved for the lords, capital and the Directorate**, whether or not a programme is taken. A game saved before the arc keeps the marks it was played for (`reign_arc`).
- In that read the reformer tables the law with the most behind it, as the card shows a player. Taking the first law on the list, capital's reformer passed nothing in a hundred years, in 144 worlds.
