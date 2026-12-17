### 510 Icons for resources and figures

Raven, 16 Dec: "a major visual issue we are missing is icons to represent entire resources or stats. much like vic3 or ck3", "it would free up a lot of visual space, and a tooltip mouseover could explain an ambiguous icon".

- Thirteen pixel marks drawn for Strata on an 11 by 11 grid, one ink each, in the manner of the counted figures: treasury (coin), the ruling line (rising bars), food in store (ear of grain), product (crate), people (the capped figure), tools (hammer), hunger (empty bowl), unrest (raised fist), strain (the triangle), regions (land in its border), war (crossed blades), causes (banner), trade (sail).
- The top row shows each figure's mark in place of its word, beside the figure. The row is 60px high where it was 79.
- Hovering or tabbing to a mark opens the figure's tooltip as the word did; the tooltip's heading shows the mark beside the name. A screen reader hears the name.
- The seat's figures on the start card, and the hunger and war figures on the era cards, lead with marks; each says what it counts in its title.
- A mark has no hue of its own. Where its figure is coloured by meaning (hunger, unrest) the mark takes that colour.
- New page part `25-icons.js` (`ICONS`, `icon(key, name)`, `iconTT`). Test `tools/page/icons.js`.
