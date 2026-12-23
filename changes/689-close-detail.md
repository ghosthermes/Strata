# 689: fine detail at the closest zoom

Ghosthermes, 22 Dec 2026: "increase the fine detail on the zoomed in views. the shaders
especially. maybe little misc diverse nature elements, that would mainly only be visible on the
zoomed in max." And: "some pixel effects get too big on the zoomed in max".

What grew too big: a tile's marks were sixteen squares however large the tile was drawn, so at
the closest zoom the ground was a board of eight-pixel squares, and the sea was a few large soft
shapes. Close in, each of those squares is now split in four again: finer leaf shadow in the
woods, blades in the grass, and a finer ragged line where two kinds of land meet. The sea
carries a fine chop on its swell there, and the start map's brushwork shows its bristles.

At the two closest steps each land tile also carries a few small things of its kind of ground:
broad trees or firs in the woods, bushes, grass tufts and the odd flower on the grassland,
stones and scree on the heights, a thorn or a stone in the desert, reeds and standing water in
the marsh. Which and where come from the tile itself, so they never move, and their colours are
the tile's own, darker and lighter. They are drawn into the ground's kept squares, so a frame
costs what it did: a square took 1.4 ms to make before and 1.5 ms after, and a painting of the
light is unchanged inside its scatter.
