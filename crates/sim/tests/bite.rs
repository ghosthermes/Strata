//! The push gate: every option the player is offered has to change something.
//!
//! Each lever position, stance, hand on a good, act, public work, decision, dilemma answer and cause
//! answer is tried against not using it, over eight worlds and sixty years, and has to move some
//! outcome by a tenth or more. An option that fails here is decoration: give it consequences
//! or cut it. See `strata_sim::bite` for how each kind is measured.
//!
//! Slow (about a minute optimised), so it only runs under `cargo test --release`.
use strata_sim::bite::{report, BITE, OUTCOMES};

#[test]
#[cfg_attr(debug_assertions, ignore = "slow: run with cargo test --release")]
fn every_option_bites() {
    let rows = report();
    assert!(
        rows.len() >= 80,
        "only {} options were tried: the list of options has gone missing",
        rows.len()
    );
    let failed: Vec<String> = rows
        .iter()
        .filter(|r| !r.bites)
        .map(|r| {
            if r.uses == 0 {
                format!(
                    "  {}: never came up in eight worlds, so nobody knows what it does",
                    r.name
                )
            } else {
                format!(
                    "  {}: tried in {} forks, moved {} by {:.0}% (needs {:.0}%)",
                    r.name,
                    r.forks,
                    OUTCOMES[r.best],
                    r.moved * 100.0,
                    BITE * 100.0
                )
            }
        })
        .collect();
    assert!(
        failed.is_empty(),
        "{} of {} options change nothing that matters:\n{}",
        failed.len(),
        rows.len(),
        failed.join("\n")
    );
}
