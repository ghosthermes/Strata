- Item 494, a random-press soak, and the two crashes it found. `tools/page/soak.js` presses
  whatever stands on the screen with seeded dice (buttons, links, the top row, the map, the wheel,
  Escape) between runs of months, and fails on any script error; sixteen worlds across the four
  eras were run on 16 Dec. Fixed: pressing "Decide" (or a window's "Open it") for a question that
  had lapsed since the button was drawn threw and left the card empty; it now does nothing and
  the button goes. Fixed: a word pressed inside a tooltip that had already left the stack put its
  tip a level too deep, and the next close threw, leaving tips stuck open; the stack no longer
  takes a gap.
