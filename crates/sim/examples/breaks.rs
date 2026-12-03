//! Probe: for one order (arg: tributary|capitalist|communal|directorate), which triangle breaks
//! it, how often, and where its ends go, over 16 worlds of 300 years.
use std::collections::BTreeMap;
use strata_sim::society::Mode;
fn main() {
    let want = std::env::args().nth(1).unwrap_or("communal".into());
    let m = match want.as_str() {
        "tributary" => Mode::Tributary,
        "capitalist" => Mode::Capitalist,
        "directorate" => Mode::Directorate,
        _ => Mode::Communal,
    };
    let (mut layers, mut years, mut ends) = ([0usize; 5], 0usize, BTreeMap::new());
    let mut ages = vec![];
    for seed in 1..=16 {
        let mut last: Vec<(Mode, i32)> = vec![];
        strata_sim::simulate_with(seed, 300, |sim, _| {
            if last.len() < sim.regions.len() {
                last.resize(sim.regions.len(), (Mode::Collapsed, i32::MIN));
            }
            for (i, r) in sim.regions.iter().enumerate() {
                if r.mode == m {
                    years += 1;
                    if let Some(k) = strata_sim::triangles::breaking(&r.tri) {
                        if (r.tri.at_limit[k] - strata_sim::triangles::HOLD_YEARS) % 7 == 0 {
                            layers[k] += 1;
                        }
                    }
                }
                if last[i].0 == m && last[i].1 != i32::MIN && r.mode_since != last[i].1 {
                    *ends.entry(format!("{:?}", r.mode)).or_insert(0usize) += 1;
                    ages.push((r.mode_since - last[i].1) as f64);
                }
                last[i] = (r.mode, r.mode_since);
            }
        });
    }
    ages.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let q = |p: f64| {
        if ages.is_empty() {
            0.0
        } else {
            ages[((ages.len() - 1) as f64 * p) as usize]
        }
    };
    println!(
        "{want}: region-years {years}; breaks by layer [metab, forces, surplus, class, consc] {:?}",
        layers
    );
    println!(
        "ends {:?}; age at end p10 {:.0} p50 {:.0} p90 {:.0}",
        ends,
        q(0.1),
        q(0.5),
        q(0.9)
    );
}
