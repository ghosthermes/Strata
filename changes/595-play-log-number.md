### Who comes back (item 595)

- A play log from itch.io now carries a random number kept in the player's browser, the same for each of their games, so return visits can be counted. It is made in the browser, holds nothing about the player, and is deleted when logs are turned off. Resting the mouse on "send play logs" in the menu shows it, for a player who wants their logs removed.
- The card before the first game names the number. A player who said yes to the earlier card, which promised no such number, is shown the card once more before a number is made or sent. A player who said no is not asked again.
- Nothing older breaks. The number is kept outside saves and settings, so every save loads as before. The receiver takes logs with or without it, so builds 0.151 to 0.154 keep reporting, and their games are counted apart as carrying no number.
- Receiver: a `pid` column (`tools/playlog-worker/migrate-2.sql`), `GET /players`, `DELETE /player/<number>`. `node tools/playlog-read.js --remote --players` prints who came back. The receiver must be migrated and redeployed to store the number; until then the old one drops it and keeps the log.
- The store page's Privacy section changes again (`release/itch/PAGE.md`): paste it into the itch page when this build goes up.
- Tests: `tools/page/itchlog.js`, `tools/playlog-worker/test.js`.

For the release thread: an about.txt line, for example "New in 0.155: on itch.io a play log carries a random number kept in your browser, so the developer can count who comes back. The card names it, and asks once more if you agreed before it existed. Turning logs off deletes it."
