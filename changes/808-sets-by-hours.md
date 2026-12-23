### The sets of instruments stand in order of the hours players give them (item 808)

Raven, 23 Dec: "public analytics for most popular instrument sets, auto organizing the order by popularity/playtime".

- Nothing new is gathered or asked. The play log a player has already said yes to (item 533) now also carries, for each set of instruments, the seconds it was heard in that game, and how many of them were on a set the player picked by hand or kept with the lock. The consent card and the copy card list it: "How long each set of instruments played."
- The receiver (`tools/playlog-worker`) has one new address, `GET /sets`, which needs no key and gives only sums over every logged game: seconds, chosen seconds and games for each set. It gives none until ten games carry any, and one game counts four hours at most. A game removed with the key leaves the sums.
- The copy on itch reads those sums once a day, only while its logs are on and only after the card is answered. The Soundtrack card and the Sound card's list then show the sets in that order, an hour chosen weighing three hours drawn by lot, with each set's share on its button.
- With logs off, off itch, off the network, or before ten games, the sets keep the order they were written in. The downloaded file still asks the network for nothing.
- The receiver must be updated once by hand for any of this to show: `migrate-3.sql`, then `wrangler deploy` (see the folder's README). Until then the old receiver drops the seconds and the game keeps its own order.
- Page and receiver only, no engine change. Tests `tools/playlog-worker/test.js`, `tools/page/itchlog.js`, `tools/page/music.js`.
