### A demand on the peace table stopped the clock for good (item 994)

Found by pressing everything in long games: two of the first seven ended in it. The peace table's
demands and the Market page's openings are buttons marked the same way inside the page (`data-deal`),
so a demand pressed was also written down as a trade in a good that does not exist. The Market
page then failed to draw. With it the clock died: it still read "running", and no day passed again.
The false trade was kept on the device, so the same game failed after a reload as well.

- **Demands are no longer taken for trades**, and any already kept on a device are dropped when read.
- **A page that fails to draw no longer stops the clock.** The fault is still reported, and the next day still comes.
- Page only. Test `tools/page/dealbutton.js`.
