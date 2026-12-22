// The balance figures (crates/sim/data/balance.txt, item 570) that the recorded games in this
// folder were played on, as the page reads them from its address. A test that replays a
// recording, or that waits for one world's particular war, adds this to its link, so a rebalance
// changes the game and leaves the recording's history as it was. When a figure on the sheet
// changes, add its old value here; a figure never changed needs no entry.
module.exports = '&balance=' + [
  'custom_years_down:25',
  'strike_leaves_org:0.02',
  'rising_leaves_org:0.03',
  'rising_leaves_sway:0.06',
].join(',');
