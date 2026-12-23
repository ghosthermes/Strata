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
  'corvee_capacity:0.1',
  'corvee_tools:0.05',
  'combination_org:-0.25',
  'emergency_org:-0.25',
  'short_week_tools:-0.12',
  'staple_tools:-0.15',
  'kings_peace_unity:-0.16',
  'one_man_tools:0.15',
  'papers_tools:-0.14',
  'state_press_clarity:-0.06',
  'established_church_clarity:-0.17',
  'plan_reserve_bread:-0.16',
  'extra_shift_tools:0.08',
  'glut_wage_cut_bread:0.15',
  'glut_write_off_tools:-0.07',
  'engineers_struck_tools:0.05',
  'lower_quota_tools:-0.08',
  'board_seat_org:0.06',
  'virgin_lands_capacity:0.4',
  'new_commons_tools:0.07',
].join(',');
