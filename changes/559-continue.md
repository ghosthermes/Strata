### A returning player continues their game (item 559)

Raven, 22 Dec: "players trying to return to their last played saves will instead be greeted with a wastefully generated world when they boot their game." Until now the page made a new world and ran its history before it showed anything, and Continue last game sat at the foot of the start card; pressing it made the saved world a second time.

- **A title menu, Continue first.** With a game kept on the device the page opens on a menu, as Victoria 3's does: Continue, New game, Load game, About. No world is made to show it: on the test machine the menu is up in a third of a second, where the start card took five and a half.
- **Continue names its game.** The realm in its order's colour, the date, and when it was kept. The month-end autosave now leaves that line beside itself (`strata-save-meta`); an autosave from before this build shows its year counted from the days in it. Continue takes the newest of the autosave and the named saves.
- **Main menu makes no world either.** From a game, Main menu goes to the same title menu; a world is made only on New game.
- **A first visit is as it was.** With nothing to continue the page opens straight on the start card. A link to some other world opens that world; the start card there still carries Continue last game.
- Page only, no engine change. Test `tools/page/continue.js`.
