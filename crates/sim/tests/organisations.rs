//! The player hook: organisations must matter, must be material, and must not be able
//! to dictate history.

use strata_sim::org::{OrgKind, Verb};
use strata_sim::society::{EventKind, Mode};
use strata_sim::{simulate, simulate_with};

fn biggest_region(sim: &strata_sim::history::Sim) -> usize {
    (0..sim.regions.len())
        .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
        .unwrap()
}

#[test]
fn no_orgs_means_no_change() {
    let a = simulate(5, 120);
    let b = simulate_with(5, 120, |_, _| {});
    let ta: Vec<_> = a.sim.events.iter().map(|e| &e.text).collect();
    let tb: Vec<_> = b.sim.events.iter().map(|e| &e.text).collect();
    assert_eq!(ta, tb);
}

#[test]
fn agitation_raises_clarity() {
    let mut raised = 0;
    for seed in 1..=6u64 {
        let base = simulate(seed, 12);
        let home = biggest_region(&base.sim);
        let played = simulate_with(seed, 12, |sim, y| {
            if y == 1 {
                sim.found_org("Test Union", OrgKind::Union, home, y, true);
            }
            sim.order(0, Verb::Agitate);
        });
        let (rb, rp) = (&base.sim.regions[home], &played.sim.regions[home]);
        if rb.mode != rp.mode {
            continue;
        }
        let (eb, ep) = (rb.exploited().unwrap(), rp.exploited().unwrap());
        if rp.classes[ep].clarity > rb.classes[eb].clarity {
            raised += 1;
        }
    }
    assert!(
        raised >= 5,
        "agitation raised clarity in only {raised} of 6 worlds"
    );
}

#[test]
fn organisations_are_material() {
    // An org that never recruits or works lives off its founding funds, then dissolves.
    let ch = simulate_with(2, 60, |sim, y| {
        if y == 1 {
            let home = biggest_region(sim);
            sim.found_org("Idle Club", OrgKind::Coop, home, y, true);
        }
        sim.order(0, Verb::LieLow);
    });
    let d = ch.sim.orgs[0].dissolved;
    assert!(
        d.is_some() && d.unwrap() < 40,
        "idle org survived: {:?}",
        ch.sim.orgs[0]
    );
}

#[test]
fn repression_finds_the_visible() {
    let mut arrests = 0;
    for seed in 1..=3u64 {
        let ch = simulate_with(seed, 80, |sim, y| {
            if y == 1 {
                for r in 0..sim.regions.len() {
                    let name = format!("Union {}", r);
                    sim.found_org(&name, OrgKind::Union, r, y, false);
                }
            }
        });
        arrests += ch
            .sim
            .events
            .iter()
            .filter(|e| e.kind == EventKind::Organisation && e.text.contains("arrested"))
            .count();
    }
    assert!(arrests > 0);
}

#[test]
fn no_organisation_can_dictate_history() {
    // Unions everywhere, agitating every year, for 150 years: the world still does not
    // simply turn communal. Conditions decide; organisation only shifts the odds.
    for seed in 1..=3u64 {
        let ch = simulate_with(seed, 150, |sim, y| {
            if y == 1 {
                for r in 0..sim.regions.len() {
                    let name = format!("Union {}", r);
                    sim.found_org(&name, OrgKind::Union, r, y, true);
                }
            }
            for o in 0..sim.orgs.len() {
                let v = sim.policy(o);
                sim.order(o, v);
            }
        });
        let communal = ch
            .sim
            .regions
            .iter()
            .filter(|r| r.mode == Mode::Communal)
            .count();
        assert!(
            communal < ch.sim.regions.len(),
            "seed {seed}: organisation alone made every region communal"
        );
    }
}
