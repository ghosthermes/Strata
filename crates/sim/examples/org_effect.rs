//! How much do organisations change history? Compare worlds with and without a union
//! in every region, run by the default policy.
use strata_sim::org::OrgKind;
use strata_sim::society::{EventKind, Mode};
use strata_sim::{simulate, simulate_with};

fn main() {
    let kind = match std::env::args().nth(1).as_deref() {
        Some("sect") => OrgKind::Sect,
        Some("corp") => OrgKind::Corp,
        _ => OrgKind::Union,
    };
    let (mut a, mut b) = ([0usize; 4], [0usize; 4]);
    for seed in 1..=8u64 {
        let base = simulate(seed, 300);
        let played = simulate_with(seed, 300, |sim, y| {
            if y == 1 {
                for r in 0..sim.regions.len() {
                    sim.found_org(&format!("Org {}", r), kind, r, y, false);
                }
            }
        });
        for (acc, ch) in [(&mut a, &base), (&mut b, &played)] {
            let ev = &ch.sim.events;
            acc[0] += ev
                .iter()
                .filter(|e| matches!(e.kind, EventKind::StrikeWon))
                .count();
            acc[1] += ev
                .iter()
                .filter(|e| e.kind == EventKind::Transition && e.text.contains("to communal"))
                .count();
            acc[2] += ch
                .sim
                .decades
                .iter()
                .flat_map(|d| d.regions.iter())
                .filter(|r| r.mode == Mode::Communal)
                .count();
            acc[3] += ev
                .iter()
                .filter(|e| e.kind == EventKind::Transition && e.text.contains("to directorate"))
                .count();
        }
    }
    println!(
        "{:?}: strikes won, to communal, communal region-decades, to directorate",
        kind
    );
    println!("without orgs: {:?}", a);
    println!("with orgs:    {:?}", b);
}
