# 896. Map sharpness, and why the flat map keeps its canvases

The speed design's second phase, last step, built in part. For the reader of the changelog: the View
card has Map sharpness: By itself, Full or Half. Half draws the light, the sea and the globe in larger
dots, for slow machines; by itself the game goes to half after eight slow seconds of play.

- **Measured before building** (no graphics card, year 80, speed 3). The design moves the flat map to the
  drawing the globe has and takes its canvases away. In a window of 1920 by 1080 the flat map ran at 29
  frames a second in play, and the globe and the plain rectangle at 3 to 4; at 1280 by 720, 46 against 8 to 10.
  New players start on the flat map, some of them with no card, and for them the move would be a loss of
  most of their frames. The flat map sends the card nothing today, so there is little to win back.
- **So the flat map is not moved,** and `?oldmap` stays, since a machine that cannot make the new drawing
  falls back to the old one.
- **The setting** (`page/39-sharpness.js`): the light's shader and the projected maps' picture take one
  dot where there were four. In a window of 1920 by 1080, in play: the flat map 28 to 46 frames a second, the
  globe 3 to 8. At 1280 by 720: 45 to 52, and 8 to 19. Full is the same picture to the bit as before.
- **By itself** draws full until play runs under 27 frames a second for eight seconds on end, then half
  until the page is opened again or a choice is made. The frame meter's report says when it is at half.
- **Tests.** `tools/page/sharp.js`.
- **Globe's drawing: New or Old**, a row on the View card, for a graphics card that the new drawing (items 890 to 894) does not suit. No machine here has a card, so the old one stays within reach for this Update.
