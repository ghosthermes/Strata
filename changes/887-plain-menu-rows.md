# 887: the main menu's rows are plain names

Raven, 23 Dec: "i like that About says the version on its button, but do the other main menu
buttons need subtitles?", then "and load showing total saves".

- **Load game** says how many games are kept by name on the device (**3 saves**), the ones its
  window lists, and nothing when there are none.
- **New game**, **Settings**, **Soundtrack** and **Your reigns** are a name alone;
  the panel closes up to fit. What their lines said is now each row's tip.
- **Continue** keeps its line (which realm, and when it was kept). **About** says the version and
  nothing else.
- The Load window already says how a save code is loaded.

Page only. Test: `node tools/page/continue.js` (four new checks).
