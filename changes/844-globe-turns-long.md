# 844: a long turn of the globe no longer flickers

Ghosthermes, 23 Dec, on the preview with 843 in it: "the globe still extreme flickers if you move
it for more than like a couple seconds with wasd. it flickers on mouse drag too". And: "it is
getting better however".

A long turn was run here frame by frame, on held keys and on a drag, and four faults were counted.

1. The box ran out far too often. 843 kept the flat map's box under the globe for as long as the
   screen's world lay inside it, with 15% to spare. On held keys that room lasted eight or nine
   frames close in and three frames far out: six or seven new boxes a second. At each one a frame
   stood still on the screen, and all four layers were drawn and sent again.
2. On a large window the ground never came whole. The ground is kept in squares, 120 of them. A
   globe's box at close zoom on a 2,560 by 1,440 window needs 180. Each drawing built a few,
   dropped others it needed, showed those coarse, and sent two full layers to the card, on every
   frame, turning or not.
3. A large sheet could stop building altogether. The ground builds new squares for six
   thousandths of a second a frame, counted from the start of the drawing. On a large sheet the
   squares it already had used all of that, so the ones it lacked stayed coarse.
4. The sea changed tone at each new box. The light on the swell is reckoned from the middle of the
   view, and on a projected map that was read as the middle of the box. With the clock stopped
   the light layer is drawn only when the box changes, so the whole sea jumped at once.

What changed:

- A turn cuts its box with far more room: `PJ_ROOMY`, 60% of the span on every side, or as much
  as `PJ_FREE` pixels hold where the map is small on the screen (far out, the whole world and
  more). The next box is cut before the screen reaches the edge (`PJ_LEAD`).
- The card goes on reading the old box until the new one is drawn whole, ground and all
  (`PJ.show`, `PJ.pend`, `pjReady`), then takes all four layers at once. No frame stands still and
  no half-drawn ground is shown. A box that will not come whole in `PJ_WAIT` is shown as it is.
- When the turning rests the box is cut close again, so a tick of the clock draws no more than
  it did before.
- The ground keeps as many squares as one drawing needs and a quarter more (`CHUNKS_MAX`, from 120
  up to 480). Its building time is counted over the building alone, and a new box's squares are
  built faster while it waits to be shown.
- The light's "middle of the view" is the tile under the middle of the screen. With the clock
  stopped it is held through a turn and reckoned again at rest. The swell, cloud and hatching are
  counted from one corner of the plane however far the box has gone round the world.

Counted here (software drawing, no graphics card). Held keys at close zoom, 70 frames: 7 new
boxes and 7 frames that stood still before; 3 new boxes in 60 frames and none standing now. Held
keys far out: a new box every 3 frames before, every 13 or 14 now. A drag of 90 steps of 34 pixels
at close zoom now cuts 4 boxes, each shown one step after it is cut. The sea's tone at a new box
jumped by up to 4.6 grey levels before the light was held, and by under 0.3 after.

Not measured here: frames a second on a real card, and a window above 1,280 by 720 at the device
scales Windows uses. A box with full room is up to 2.25 times the drawing it was, about once a
second. If a turn still catches, the next step is to draw the turn's box coarser.

Test: `node tools/page/view.js` (five new checks).
