### Programmes (item 821)

Approved by Ghosthermes on 23 Dec, twice on cards: the reign arc design, then its fuller draft ("Approve as drafted"). Engine and page. Not for Wuliuan.

Before: a reign was scored on three thresholds of one figure, its line, and they showed only in a tooltip. In play the fastest way to all three was to squeeze until the order fell.

- **Three programmes at every accession**, as Crusader Kings 3 offers a lifestyle. One builds the order's line, one settles with the ruled, one holds or extends the realm. The lords: The granary, The charter, The sword. Capital: The works, The settlement, The flag. The Directorate: The plan, The thaw, The bureaus. The councils: The commons, The assemblies, The International, which face scarcity, the caste and encirclement.
- **A programme sets the reign's three aims.** Six kinds, all figures a reign already kept: the line, laws enacted, quiet years (want under 15%, unrest under 25%), regions gained, people, years with no blow; and under the councils, people fed or freed. Aims are worth what they were in the ledger (15, 30, 60).
- **It eases one thing and holds one lever.** Works and building cost 20% less, or bills move 25% faster, or one crisis in four passes the realm by; and one lever cannot pass, or cannot go under, its usual step.
- **A line aim does not count in a year that closes with unrest at a half or over.** Squeezing to collapse no longer scores.
- **Taken in the reign's first two years**, from the agenda's first row or the card that seats a new order. No aim was ever counted before the second year turned, so nothing is lost by waiting. It is kept in saves.
- **A reign that takes none plays as before**: scored on its line, nothing eased, nothing held. So bots, old saves and every gate that seats a ruler read as they did, and the unplayed table is byte for byte the same.
- **Which rule decided.** One in, one deepened: the hidden thresholds are now the first programme of each order, shown. Each easing moves its figure by 15% or more (the second gate, `crates/sim/tests/programmes.rs`): works cost a fifth less, a bill moves 19% further in three years over 40 worlds, fewer crises land over sixty years. Figures on the balance sheet as `prog_*`. Leaders are faces only: the programme is the ruling class's.
- **Two places where the build differs from the draft's wording**, both to keep what the draft promised. The draft said an unanswered accession takes the first programme and also that bots and old saves would play as before; the first programme eases works and holds a lever, so an unanswered accession takes none and is scored on the same line aims. And "a crisis lands 25% softer" is built as one crisis in four passing by: a crisis the order rides out had nothing but its event to soften outside capital.
- Still to do: the aims' figures other than the line are first figures, to be read over 144 bot worlds for each programme as the draft says.
