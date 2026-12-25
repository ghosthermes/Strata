### Questions with memory, first batch (item 822)

Approved by Ghosthermes on 23 Dec (the reign arc design). Data and a text hook. Not for Wuliuan.

Before: a question that came back was asked in the same words. "A union drive at the works" was asked 21 years after the union was recognised and seated on the board, as if nothing had been answered.

- **A returning question is asked in words written for its last answer.** A question may carry an `again` text for each of its answers (`dilemmas.txt`); when it returns under the same reign, the card uses the text for the answer it was last given. Recognise the union, and the next drive is about the shops the first agreement left out. Blacklist the organisers, and the names are new.
- **The 14 questions asked most often have them**, 40 texts in all: A fat year, The lord's mill, The townsmen ask for a market, The works are out, A union drive at the works, The plan was missed, Pamphlets in the hostels, The delegates want better flats, Shortages at the commons, The assemblies want the plan, The lists have reached your desk, The congress asks you to the floor, The union wants a seat on the board, The banks call in their loans. Chosen by count over 24 bot worlds for each order (`cargo run --release --example questions 24`).
- **Nothing an answer does has changed.** Only the text differs, so the bite gate and the pinned table read as before. `crates/sim/tests/again.rs` holds each text to its answer.
- Every text passed `docs/voice-scan.py --strict` and a second read against the flavour guide's Never list; two lines were rewritten on that read for reaching after wit.
- Known limit: the memory is the realm's, not the region's. A walkout in a second province is told as "out again".
- Next batches: new chained questions for each order, until a 50-year reign meets no repeat.

### Questions with memory, second batch (item 822)

- **Eight new questions, two for each order, each following an answer that had nothing come of it.** The lords: Who holds the new fields (after clearing fields in a fat year), The millstones are cracked (after binding the villages to the mill). Capital: The next works want the same raise (after conceding one), The strike fund has a treasurer (after waiting a walkout out). The Directorate: The other plants have heard (after lowering a quota quietly), The meetings have gone quiet (after answering pamphlets with a campaign). The councils: The lottery is called unfair (after sharing flats by lottery), The extra shift is still on the board (after adding a shift for a season).
- **Every answer bites by 15% or more** against leaving the question alone (`ONLY="<title>" cargo run --release --example bite`): from 15% (build more flats from the plan reserve, on hunger) to 56% (fine the villages for the broken mill). Five answers first read 7 to 14% and were given a real margin.
- Who holds the new fields carries its own `again` texts. Text through the voice scan and a second read; one line rewritten.
- 66 questions now, 16 of them chained. A 50-year reign can still meet a repeat: more batches are owed.

### A thin law given a real margin (found by the bite gate on this work)

- **Toleration** (capital's law on faith and the state) read 8% in the bite gate once the new questions shifted the worlds it is measured in; 10% is the line. What it mostly moves is consent (37%), which the gate counts only for a congress. It now also draws the faithful out of the unions (`ex.org -0.09`): a tolerated church keeps congregations of its own. It reads 13% on organisation. Rule that decided: every option must bite, and thin ones get a real margin (item 575). The unplayed table is unchanged.

### Questions with memory, third batch (item 822)

- **Twelve more questions return in words written for their last answer**, 38 texts: Arrivals at the gates (the commonest repeat without them, item 1004's count), Investors want more, A sheet from over the border, The rulers ask for arms against the example, The thaw is running ahead of you, A brigade asks for the banner, The scissors open, A trading house asks for a quay, The bill has split the capital, The other plants have heard, A trust corners the market, A preacher says the land was stolen.
- **Ten new questions, each following an answer that had nothing come of it.** The lords: The barns are counted light (after raising the tribute in a fat year), The town keeps runaways (after granting the market freely). Capital: The new works run at half (after building for the investors), The investors expect it every year (after paying a dividend), Two rates at one bench (after setting newcomers to work). The Directorate: The new managers sign nothing (after a purge), The copyists come home (after raiding the hostels), The desks the lists emptied (after signing the lists as they stood). The councils: Ration cards change hands (after rationing evenly), The benches cannot hold the norm (after making the record the norm).
- **The chained questions have woodcuts**: seventeen of the eighteen from the second and third batches take the scene whose figure they turn on.
- `cargo run --release --example questions` now runs on every core and ends on how often a question had already been asked in the same reign, and how often it came back in its first words. `SPREAD=1` gives each answer in turn, so the chains are met. Over 24 worlds an order, 80 years each, before the last two of those twelve were written: a question that had been asked before came back in its first words 3 times in 100 under the lords, 6 under capital, 5 under the Directorate and the councils. Most of what is left is A province rises against you, which names the province's own aim each time.
- **Every new answer bites**, 11% to 66% on the first read; the four under 15% were given a real margin and read again.

### A game saved before the arc loads as it was (items 820 to 822)

- The last act and the new questions would have changed a saved game on its replay. They now stand on two figures of the balance sheet, `reign_arc` and `toleration_org`; a save from before them carries neither, and replays with no last act, none of the eighteen chained questions, Toleration as it was, and line aims that do not ask for calm. Questions that came with the arc are marked `arc = yes` in `dilemmas.txt`: a later batch does the same, or takes a figure of its own once the arc has shipped.
- Checked with three games of 46 to 110 years played on the main of 24 December, one of them through a fall: their saves load in this build with no card saying the game came back changed.
