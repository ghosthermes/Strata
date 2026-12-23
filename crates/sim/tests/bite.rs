//! The push gate: every option the player is offered has to change something.
//!
//! Each lever position, stance, hand on a good, act, public work, decision, dilemma answer and cause
//! answer is tried against not using it, over sixteen worlds (thirty-two for an option under 15%), and has to move some
//! outcome by a tenth or more. An option that fails here is decoration: give it consequences
//! or cut it. See `strata_sim::bite` for how each kind is measured.
//!
//! Slow (about a minute optimised), so it only runs under `cargo test --release`.
//!
//! `BITE_SHARD=k/n` tries every nth option, from the kth (item 652: the check plays the gate in
//! parts on runners side by side). An option's forks are its own: what it reads does not depend
//! on which others are tried with it, so parts 1/n to n/n together are the whole gate.
use strata_sim::bite::{options, report, report_of, BITE, OUTCOMES, PIT_BITE, PIT_EXEMPT};

#[test]
#[cfg_attr(debug_assertions, ignore = "slow: run with cargo test --release")]
fn every_option_bites() {
    let rows = match std::env::var("BITE_SHARD") {
        Err(_) => report(),
        Ok(shard) => {
            let (k, n) = shard.split_once('/').and_then(|(k, n)| Some((k.parse::<usize>().ok()?, n.parse::<usize>().ok()?))).filter(|&(k, n)| k >= 1 && k <= n).unwrap_or_else(|| panic!("BITE_SHARD is k/n with k from 1 to n, not {shard:?}"));
            let names: Vec<String> = options().into_iter().map(|o| o.0).collect();
            assert!(names.len() >= 80, "only {} options are listed: the list of options has gone missing", names.len());
            let mine: Vec<&String> = names.iter().enumerate().filter(|(i, _)| i % n == k - 1).map(|(_, name)| name).collect();
            let rows = report_of(|name| mine.iter().any(|m| m.as_str() == name));
            // every option of this part has to come back judged: none may fall between the parts
            for name in &mine {
                assert!(rows.iter().any(|r| &r.name == *name), "{name} was to be tried in part {shard} and was not");
            }
            rows
        }
    };
    assert!(std::env::var("BITE_SHARD").is_ok() || rows.len() >= 80, "only {} options were tried: the list of options has gone missing", rows.len());
    let failed: Vec<String> = rows
        .iter()
        .filter(|r| !r.bites)
        .map(|r| {
            if r.uses == 0 {
                format!("  {}: never came up in eight worlds, so nobody knows what it does", r.name)
            } else {
                format!("  {}: tried in {} forks, moved {} by {:.0}% (needs {:.0}%)", r.name, r.forks, OUTCOMES[r.best], r.moved * 100.0, if PIT_EXEMPT.contains(&r.name.as_str()) { PIT_BITE } else { BITE } * 100.0)
            }
        })
        .collect();
    assert!(failed.is_empty(), "{} of {} options change nothing that matters:\n{}", failed.len(), rows.len(), failed.join("\n"));
}
