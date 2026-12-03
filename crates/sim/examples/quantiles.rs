//! Quantiles of resonance and strain across regions and years (diagnostic for readout thresholds).
use std::cell::RefCell;
fn main() {
    let res = RefCell::new(vec![]);
    let ten = RefCell::new(vec![]);
    for seed in 1..=4 {
        strata_sim::simulate_with(seed, 300, |sim, _| {
            for r in &sim.regions {
                res.borrow_mut().push(r.resonance);
                ten.borrow_mut().push(r.tension);
            }
        });
    }
    for (n, v) in [
        ("resonance", res.into_inner()),
        ("strain", ten.into_inner()),
    ] {
        let mut v = v;
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let q = |p: f64| v[((v.len() - 1) as f64 * p) as usize];
        println!(
            "{n}: p10 {:.2} p25 {:.2} p50 {:.2} p75 {:.2} p90 {:.2} p97 {:.2}",
            q(0.1),
            q(0.25),
            q(0.5),
            q(0.75),
            q(0.9),
            q(0.97)
        );
    }
}
