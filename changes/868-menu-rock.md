# 868: the title menu stands on rock, one bed for each Update

Raven, 23 Dec, on a fossil for each named Update: "if all total updates could stack small in the
corner of the main menu like badges, that also inform the player what version they're playing at a
glance", then "Better idea", "Its the main menu background", "layers", "dark like the current
background, hued to the ui theme selected too, but parallaxed lightly, with the mouse torch glow
against it", "maybe a simple bump map or specularity to the fossils or sediment so the torch
reacts to".

- **The menu's ground is a cut through rock.** One bed for each Update that has shipped, the
  newest on top, plain basement under them. Each bed holds the fossil whose first appearance
  begins its stage: burrows of *Treptichnus pedum* in the Fortunian, the trilobite
  *Oryctocephalus indicus* in the Wuliuan.
- **The version at a glance.** The top bed's label reads the Update and the version played
  (**Wuliuan 0.200.0**); a patch keeps its Update's bed and shows its own number. The older beds
  carry their own name and first version, dimmer. A label's tip says what the fossil is.
- **Dark until the torch finds it.** Raven on the first stills: "id just reauest that the total be
  darker and subtler. there's a lot of mystique in the main menu just being the bass of the theme
  song and the plain centered ui on a dark bg. we can keep both ideas". At rest the rock is a few
  parts in a hundred off the old background and there is no torch until the pointer is on the
  page; the torch itself is held back. Each bed is hatched its own way in pixel lines ("i love how pixel cross
  hatching can look often times"), a fossil left bare of it, and the torch's light gives out in
  hatching too. The pointer
  carries a torch: every pixel has a height, so slopes that face the torch brighten in five
  hatched steps, and fossils and flecks in the sediment glint.
- **Light parallax.** Each bed slides sideways against the pointer (Raven, on the moving menu:
  "could you invert the mouse parallax in the menu?"), the top bed most (30 px at the
  screen's edge at 1280 wide), the deepest least. Calm motion and the system's reduced-motion
  setting hold the beds in place; with the map's lantern off there is no torch.
- **The theme's inks.** Each bed takes one of the pack's inks mixed into its ground, so the cut
  changes with the theme. It stays, dimmed, behind the cards the menu opens.
- **Cost.** Painted on a 2D canvas at a third of the screen (a quarter at 1080p), only when the
  pointer moves, the menu opens, the theme changes or the window is resized: about 3 ms a
  painting here. Nothing runs while the page is still, and nothing once a world is made.
- **Next Update:** one entry at the end of `UPDATES` in `page/33-rock.js` (name, first version,
  fossil, what it is, drawing). The step is in the Update ship checklist in `docs/PROCESS.md`.
- The fossils are drawn from written descriptions; no reference picture could be fetched.

Page only. Test: `node tools/page/rock.js` (24 checks). Hook: `window.strataRock`
(`updates`, `all`, `state`, `as(version)`).

## 888: the Update labels' tips open

Raven, 23 Dec: "we get a question cursor on the main menu major Update titles, but clicking or
mouseover both do nothing". The tip was opening, under the title menu's own ground, where every tip
on that menu had been since item 559. Tips on the title menu now stand over it: an Update's label
says its fossil, what begins its stage, and what the Update brought, and it locks as
any tip does. An `UPDATES` entry takes a few words for that (`brought`).
