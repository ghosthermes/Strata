// The balance figures (crates/sim/data/balance.txt, item 570) that the recorded games in this
// folder were played on, as the page reads them from its address. A test that replays a
// recording, or that waits for one world's particular war, adds this to its link, so a rebalance
// changes the game and leaves the recording's history as it was. When a figure on the sheet
// changes, add its old value here; a figure never changed needs no entry.
module.exports = '&balance=' + [
  'custom_years_down:25',
  'closed_borders_tools:-0.2',
  'repress_cost_base:0',
  'repress_cost_strength:0',
  'sites_per_region:0',
].join(',');
