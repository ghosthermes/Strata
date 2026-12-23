# 768: generator 6, the ground reshaped

Raven asked why the terrain still looked wrong, saw the diagnosis and two rounds of pictures, and
approved generator 6 on 22 December. New worlds come from it. A saved game keeps the generator it
was made on, as always: generators 1 to 5 are frozen and still build their maps bit for bit.

What was wrong on generator 5, measured over six worlds:

- Ranges were ruled walls a tile wide along the plates' edges, often two side by side, with a
  combed stripe where the plates' meeting was read tile by tile off a stepped line.
- Between 38% and 83% of the land was one plain under a kilometre.
- Continents were one pass of blobs, and often read as a letter Z.
- Rivers ran in ruled diagonals over even slopes.
- Land ran over the map's four fold points and showed there as stars.

What generator 6 does:

- A range stands off the plate's edge on a bent line, three to six tiles wide, and its height
  swells and falls along its length. The plates' meeting is smoothed along the edge first.
- Plates grow over eight neighbours at an uneven pace, so their edges wander.
- Continents are made in passes: cores gathered in clusters and welded, bent by three warps of
  falling size, torn by rifts, given peninsulas (half of them broken into island chains) and
  frayed at the margin down to the tile.
- Old worn belts and broad swells stand in the interiors.
- Flat ground drains by a small jitter, so rivers on a plain no longer run in parallel.
- Land keeps off the four fold points.

Kept the same: 660 tiles wide, sixty regions, the climate, the biomes, the rocks and deposits.
The regions' fertility, minerals and ruins are held at generator 5's means (`K6_FERT`, `K6_MIN`,
`K6_RUINS`, measured over twenty worlds by `groundcal`), so the economy reads the new land in the
old units. A world has about 65 lakes, where generator 5 had about 120.

Cost: a world takes about 0.4 s longer to make natively (1.2 s to 1.6 s for one try).

Tests: `tests/generator.rs` freezes generator 6 by its print and holds it to its promises (sixty
regions, seats inside them, under 1% land by the folds, one-tile spikes in the high ground under
half of generator 5's, coasts off the plates' edges). `examples/terraindump.rs` writes a world's
height, biomes and plates as pictures, for the next look at the terrain.

Not changed: the projection's own stretch along the rays from a face's middle to its corners.
That is the map's shape, approved at gate A, and saves and shaders rest on it.

The balance table is re-pinned on generator 6 (`tools/table-pinned.txt`): 2 figures outside their
bands, where main had 1. The capitalists' hunger in the first eighty years was out before and
still is (0.01); new is the count of changes of ruling order in the first eighty years, 42 a
century per 24 regions against a band that ends at 40. One test written around a single world
(`tests/politics.rs`, the towns' weight on a bill) is restated.

The bite gate on the new worlds: two options fell just under their line, the Port (hunger moved
by 9%, needs 10%) and Toleration under capital (the army by 9%). A port now draws people 0.045 a
level where it drew 0.035 (`works.rs`), which reads 11% for the Port and, the histories having
moved with it, 13% for Toleration. Both margins are thin; giving such options real margins is
item 575. The table above was re-pinned after this change: still 2 figures out, the changes of
ruling order now 41.

Two more tests written around one world are restated after the port's change: a wide realm's
building sites are judged at the seat of the widest realm under capital (`tests/plant.rs`), and
the anti-trust act's cap is read with the figure measured on the new worlds (`triangles.rs`).
