//! How long ruling orders last: mean age at their end, by order, over 16 worlds of 300 years.
use std::collections::BTreeMap;
use strata_sim::society::Mode;
fn main() {
    let mut ends: BTreeMap<String, Vec<f64>> = BTreeMap::new();
    for seed in 1..=16 {
        let mut last: Vec<(Mode, i32)> = vec![];
        strata_sim::simulate_with(seed, 300, |sim, _year| {
            if last.len() < sim.regions.len() {
                last.resize(sim.regions.len(), (Mode::Collapsed, i32::MIN));
            }
            for (i, r) in sim.regions.iter().enumerate() {
                if last[i].1 != i32::MIN && r.mode_since != last[i].1 {
                    ends.entry(format!("{:?}", last[i].0))
                        .or_default()
                        .push((r.mode_since - last[i].1) as f64);
                }
                last[i] = (r.mode, r.mode_since);
            }
        });
    }
    let all: Vec<f64> = ends.values().flatten().copied().collect();
    for (k, v) in ends
        .iter()
        .chain(std::iter::once((&"all".to_string(), &all)))
    {
        println!(
            "{k:12} ends {:4} mean age {:.0}",
            v.len(),
            v.iter().sum::<f64>() / v.len().max(1) as f64
        );
    }
}
