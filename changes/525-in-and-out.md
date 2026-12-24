### 525, 529 In and out: where every good comes from and where it goes

Asked for in the first comment on the itch page: "clearer in terms of showing inputs and outputs of the products", and "inflows or outflows given through summarized reports".

- **One window, two doors.** "In and out, good by good" on the Market page, and "In and out" in the Product window. The clock stops while it is open.
- **The summary (529).** One line a good, a month's worth: made and brought in; gone to homes, works, the state and its army, building, and abroad; what went into store or came out of it; how much was short.
- **The good (525).** Press a line and it opens under the table: where it came from, what was used to make it, where it went, and which trades the works' share went to. It opens on the good that is shortest. The window is the same height for every good, so the table stays where it was.
- The Books keep the treasury's own ins and outs, and a button leads there.
- Read only. `flows_json` in `crates/web` reads the market's own rule again and scales it to the demand the market kept, so in and out come to the same sum. The engine is untouched. A unit test fails if the reading drifts 5% from what the market asked; it was within 3% in the two worlds tried.

Tests: `tools/page/flows.js`, `a_goods_uses_come_to_what_the_market_asked`.
