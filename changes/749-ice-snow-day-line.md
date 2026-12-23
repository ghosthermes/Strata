# 749: ice, snow and the day line on the far map

Four faults in how the far map was drawn, found by the terrain thread while it looked into the
terrain itself. They stand whichever way the terrain goes.

- Sea ice was one flat grey sheet with a hard rim, and read as a lens on the far map. Its edge
  now breaks into floes with dark leads of open water between them, thinning to open sea within
  two tiles, and the pack behind is drifted in bands, with pressure ridges and the odd lead.
- The ice sheet on land was one flat pale tone. It is drifted in long bands now, lighter on
  their crests and blue in their hollows, with a few crevasses.
- Far out, the warm band along the line between day and night read as a brown stain across the
  sea. It fades as the map is drawn small and is as it was close in.
- The season's snow lay by a hard line and showed as strips. It lies deeper on the faces turned
  from the sun and thinner on those toward it, and gives out in three ragged steps: cover,
  patches, a dusting.

Not changed: the pale band of the high ground along a range is the land's own colour there, not
snow, and is left for the terrain work.

Cost: the light pass at the furthest zoom, where sea and ice fill the view, went from about 17 ms
to about 19.5 ms a painting on a software renderer. The floes' edge is read from a distance kept
in the slope texture's spare channel, found once a world.
