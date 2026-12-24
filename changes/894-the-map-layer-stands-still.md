# 894. The map's own layer is drawn and sent only when it changes

The speed design's second phase, fifth step. For the reader of the changelog: on the globe and the
other projected maps the borders, fronts and marks are drawn again only when one of them has changed.

- **Counted first.** With the light, the movers and the ground on the card (items 890, 892 and 893),
  all that was still sent in steady play was this layer, five times a second. Nearly half of those
  times it was the picture the card already held.
- **The layer stands still.** Its drawings run against a stand-in that writes their calls down and
  sums them. Where the sum is the last one's, nothing is drawn and nothing is sent. Otherwise the
  calls are played onto the canvas in order, so the picture is the same.

Files: `page/38-maplayer.js` (new), `page/10-map.js`, `page/19-living.js`.
