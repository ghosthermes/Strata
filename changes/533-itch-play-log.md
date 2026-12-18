### Play logs from itch.io (item 533)

- Played in the browser on itch.io, the game sends its developer a play log unless the player turns that off. A card before the first game says logs are on, lists what a log holds, and has two buttons of one weight: play with logs on, or turn them off and play. Nothing is sent before that card is answered. The same switch is in Settings on the start card and in the menu.
- A log is what the claude.ai build already filed: one line of figures a year, the choices made, the save code and any page error. No name, no account, and no id kept on the device, so two games are not tied to one player. At most one log a minute.
- The downloaded file and every other copy send nothing, as before. "Copy my play log" stays.
- The receiver is one Cloudflare Worker with a D1 table, in `tools/playlog-worker`. `node tools/playlog-read.js --remote` reads the logs with the read key.
- `release/itch/package.sh` now allows that one call out and no other. The store page's Privacy section is rewritten to match (`release/itch/PAGE.md`): paste it into the itch page when this build goes up.
- Tests: `tools/page/itchlog.js`, `tools/playlog-worker/test.js`.

For the release thread: about.txt wants a "New in" line, for example "New in 0.151: played on itch.io, the game sends the developer a play log unless you turn that off. A card says so before your first game. The downloaded file sends nothing."
