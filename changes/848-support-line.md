# 848: a support line at the foot of the title menu

Raven, 23 Dec: "I'd like the game to offer a fundraising link in its main menu too. but like, super
subtle text and placement", then "make it a generic support statement, since it'll be on steam
someday and some players already paid".

- The title menu ends on two words, **Support Strata**, bottom right, under every row and outside
  them: the smallest and dimmest text on the menu. It lights under the pointer or the keys.
- It opens the game's own page in a new tab. The words name no shop and no price, so they hold
  when the game is sold on Steam and for a player who has already paid.
- The address is one constant, `SUPPORT_URL` in `page/17-cards.js` (today the pay-what-you-want
  page on itch.io). The game sends nothing; the link is a plain link.
- A first visit with no game kept goes straight to the start card and does not see it.

Page only. Test: `node tools/page/continue.js` (three new checks).
