# 870: the page's calls into the engine are counted

Nothing a player sees. Ghosthermes, 23 Dec: "multi core?", and of the planned Updates, "should we
prepare the infrastructure?" She approved the design the same day
(https://claude.ai/artifact/Q1MGXzuWn65C3MeyDFp5T1): several whole engines side by side, never
threads inside one, so every result stays the same to the last digit.

This is the design's second step and the first one built. The page called the engine directly in
116 places across 16 of its parts. `tools/page/boundary.js` pins each part's count
(`tools/page/boundary-budget.json`) and fails when one rises or a new part starts calling. New
work reads through a frame in `page/04-data.js` or sends an order. The counts are to fall as parts
are folded in, until the engine can move to a core of its own (item 221) behind one file.
`tools/gate.sh` runs it beside the names check.
