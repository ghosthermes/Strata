Item 428 (view options), Raven's note of 12 Dec: the play map itself takes the projection picked
in the View window (the play map's own, a globe, a plain rectangle or a Mercator), not a preview
beside it. The plane's layers are drawn as before over a box large enough for the part of the
world the screen shows; a shader then finds each screen pixel's place on the plane by running the
generator's unfolding backwards (checked against the engine's own tile points), and keeps those
places until the view moves. Names, towns, carts and every other mark set upright are drawn
through the inverse of the projection's local bend, so they stand upright at their own size.
Taps, the tooltip, the drag, the wheel, the keys and the whole-map button follow the projection.
The choice is kept on this device; an old save's flat map keeps its own. Needs WebGL 2; without it
the window says so. Test: tools/page/view.js.
