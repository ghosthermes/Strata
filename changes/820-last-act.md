### The last act (item 820)

Approved by Ghosthermes on 23 Dec ("Approve all three as drafted", the reign arc design). Engine and data. Not for Wuliuan.

Before: when the order of your own seat broke, the dice chose what followed and the reign ended between two letters. In play a reign of 48 years ended with "Your reign has ended" and nothing asked for seven years before it.

- **The fall waits a year on one question.** When a crisis would overturn the order at your seat, the engine still decides that it breaks and who stands ready to follow. The fall itself is held for one question that stops the clock, one for each order: The lords at bay, The owners at bay, The councils at bay, The Directorate at bay. A lesser question already waiting is settled as if left alone.
- **Fight for the order** (costs 120). A throw against the capital's own figures, shown on the card: rulers who pull together and the force they keep, against the anger in the streets, never under 5 in 100 or over 75. If it holds, the order stands, the organisation of the ruled is cut by 30%, and the order cannot be put in question for 6 years. If it is lost, the order falls harder: tools down 10% and the next order starts with 40 in the treasury where it would have had 100.
- **Bargain the handover** (costs 60). The seat passes on terms: the next order inherits half of what is left in the treasury on top of its 100 (at most 300 more), unrest falls 15%, and the blow of the overturning lands at 40 in 100.
- **Step aside** (free, and what happens if the year closes unanswered). The seat passes in peace: unrest falls 30%, the blow lands at 70 in 100.
- **Which rule decided the figures.** Each answer moves the outcome by 15% or more (the second gate): in 40 seated worlds a fight held 21 times against mean odds shown of 46 in 100, a bargain handed on at least 15% more treasury and at least 15% less of the blow than stepping aside, and a lost fight at least 15% less. Risky answers roll against the realm's own figures with the odds shown (item 273). Every figure is on the balance sheet (`last_*` in `data/balance.txt`).
- **An unplayed world is untouched.** With no seat nothing is raised; the pinned table is byte for byte the same.
- The card is headed "The last act", and its run-up is the reign's own acts and the strain at the seat. The bite gate does not fork these answers (as with the front turning, they decide whether an order falls); `crates/sim/tests/last_act.rs` measures them, and `tools/page/reign.js` plays the card in the page.
