//! The switch that turns item 28 off (`STRATA_WARS=old`, native only) gives back conquest at a
//! stroke between rulers nobody plays. It stands alone in this file because the switch is read
//! once for the whole process.

use strata_sim::history::Sim;
use strata_sim::world::generate;

#[test]
fn the_old_switch_brings_back_conquest_at_a_stroke() {
    std::env::set_var("STRATA_WARS", "old");
    let mut sim = Sim::new(generate(1, 24), 1);
    for y in 1..=200 {
        sim.step(y);
        assert!(
            sim.wars_on.is_empty(),
            "no war stands between rulers nobody plays"
        );
    }
    assert!(sim.events.iter().any(|e| e.text.contains(" conquered ")));
    assert!(sim
        .polities
        .iter()
        .all(|p| p.purse.weary == 0.0 && p.purse.truce.is_empty()));
}
