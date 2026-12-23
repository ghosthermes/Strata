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
