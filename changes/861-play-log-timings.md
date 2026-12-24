### How the game ran, in the play log (item 861)

- With play logs on, the game now notes how smoothly it ran. One line joins the log after the first half minute of play and then every five minutes of play: frames a second, the middle frame length, the length 19 in 20 frames stayed under, the worst, how often a frame ran over 34 ms, with the year, speed, view, window and map size, and the graphics card's name. Example: `PERF Y102 30s sp5 globe 1378x897@1 map 2862x3180 | 18 fps mid 18 p95 250 worst 350 slow 5.9/s | ANGLE (NVIDIA, ...)`.
- The cost is one bare frame callback that adds to a counter, only while the clock runs and logs are on. It wraps no drawing code and is separate from the frame meter of item 853, which stays off unless turned on.
- The play-log card, the start card's small print and the store page's Privacy section now say that timings and the graphics card's name are sent. A player who said yes before this keeps sending what they agreed to, without timings, and is shown the card once more; timings go only after a yes to it.
- The line is an ordinary log line, so the receiver as deployed takes it. No receiver change.
- `release/itch/PAGE.md` Privacy changes: paste it into the itch page when this build goes up.
- Tests: `tools/page/itchlog.js`.

For the release thread: an about.txt line, for example "New in 0.156: with play logs on, a log also says how smoothly the game ran, with the name of your graphics card. The card says so, and asks once more if you agreed before."
