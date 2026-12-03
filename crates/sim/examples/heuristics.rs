//! Fidelity and cost of the fitted metabolism stand-ins, on vs off.
use std::time::Instant;
use strata_sim::simulate_with;
use strata_sim::society::EventKind;
fn main() {
    let (mut t_off, mut t_on) = (0.0, 0.0);
    let (mut fam_off, mut fam_on, mut pop_off, mut pop_on, mut tr_off, mut tr_on) =
        (0, 0, 0.0, 0.0, 0, 0);
    let (mut hits, mut full) = (0, 0);
    for seed in 1..=8u64 {
        for on in [false, true] {
            let t = Instant::now();
            let ch = simulate_with(seed, 300, |sim, y| {
                if y == 1 {
                    sim.heuristics_on = on
                }
            });
            let dt = t.elapsed().as_secs_f64();
            let fam = ch
                .sim
                .events
                .iter()
                .filter(|e| e.kind == EventKind::Famine)
                .count();
            let pop: f64 = ch.sim.regions.iter().map(|r| r.pop).sum();
            let tr = ch
                .sim
                .events
                .iter()
                .filter(|e| e.kind == EventKind::Transition)
                .count();
            if on {
                t_on += dt;
                fam_on += fam;
                pop_on += pop;
                tr_on += tr;
                hits += ch.sim.heuristic_answers;
                full += ch.sim.full_answers;
            } else {
                t_off += dt;
                fam_off += fam;
                pop_off += pop;
                tr_off += tr;
            }
        }
    }
    println!("time off {:.2}s on {:.2}s", t_off, t_on);
    println!(
        "famine events off {} on {}; final population off {:.0} on {:.0}; transitions off {} on {}",
        fam_off, fam_on, pop_off, pop_on, tr_off, tr_on
    );
    println!(
        "stand-in answered {:.0}% of strip queries",
        100.0 * hits as f64 / (hits + full).max(1) as f64
    );
}
