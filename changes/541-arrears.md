# 541 Arrears under shut credit are not a second default

From the first games strangers sent from itch.io: both players defaulted, one "twice in four
years while its credit read as shut for ten".

Cause: while a realm's credit was shut, any sum owed at the year's end, however small, was a
default, and each default took works and started the ten years again. Unplayed realms spend only
what they have, so in eight unplayed worlds over 300 years none of 116 defaults was of this kind
(`cargo run --release --example redefault`). Only a played seat met it, through costs that fall
due whatever the treasury holds.

Now: shut credit stops new borrowing and nothing else. What falls due unpaid is owed at interest
like any debt, and is a second default only past the same limit as the first. Which rule
decided: "when in doubt copy Victoria 3", where a state in default stays in default and does not
default afresh each year.

The unplayed balance table is unchanged. Unit test
`arrears_under_shut_credit_are_not_a_second_default`. The glossary's Debt entry says so.

The page side (22 Dec). The Build page called what a realm may spend, its credit included, its
"treasury", so an order placed over an empty treasury looked paid for. Now: the works ledger
shows the treasury itself with the room to borrow beside it, and says how much of a work would
be borrowed; the Construction box sets what the orders on the books still cost against the
treasury and names the part that falls on credit. Test tools/page/works.js.
