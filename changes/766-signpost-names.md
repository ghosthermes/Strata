# 766: names on the globe stand as flat signposts

Ghosthermes, 22 Dec: "theres odd map text distortion on globe mode. find a fix, perhaps making
the labels 2d signposts or something".

On a projected map (the globe, the plain rectangle, the Mercator) a name was lettered on the flat
plane and then bent by the projection with everything else. It was drawn through the inverse of
the bend at its middle, which holds for a mark a few pixels wide and not for a word: the ends of
a long name curled over the sphere, and names on the far rim smeared.

- Realm, land, sea, range, lake, river and region names are now lettered flat on the screen, over
  the projected map, each pinned to its own place on the world (`pjSign`, `pjSigns` in
  `page/24-projection.js`, canvas `#projsign`).
- On the globe no name shows from the far side, a name fades as it nears the rim, and one whose
  end would hang past the edge is left out.
- No name stands on another. The order is the play map's: your realm, the larger realms, the
  waters, the regions. Your own realm is always named.
- The play map's own projection is untouched.

Test: `node tools/page/view.js`. Pictures: names-before-globe.png and names-after-*.png.
