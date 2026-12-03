//! Probe: goods held unsold, as a share of a year's demand (all goods but grain), by order.
use std::cell::RefCell;
use strata_sim::society::Mode;
fn main() {
    let d: RefCell<Vec<Vec<f64>>> = RefCell::new(vec![vec![]; 4]);
    let modes = [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Directorate,
        Mode::Communal,
    ];
    for seed in 1..=12 {
        strata_sim::simulate_with(seed, 300, |sim, _| {
            for r in &sim.regions {
                let Some(m) = modes.iter().position(|&x| x == r.mode) else {
                    continue;
                };
                d.borrow_mut()[m].push(strata_sim::triangles::unsold(r));
            }
        });
    }
    for (m, mut v) in d.into_inner().into_iter().enumerate() {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let n = v.len();
        println!(
            "{:?} p10 {:.3} p50 {:.3} p90 {:.3} p99 {:.3}",
            modes[m],
            v[n / 10],
            v[n / 2],
            v[n * 9 / 10],
            v[n * 99 / 100]
        );
    }
}
