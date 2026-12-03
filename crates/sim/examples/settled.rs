//! Ruling and ruled classes' organisation in settled orders (25+ years), by order; and changes
//! of order by kind (from -> to), over 16 worlds of 300 years.
use std::collections::BTreeMap;
use strata_sim::society::Mode;
fn main() {
    let mut org: BTreeMap<String, (Vec<f64>, Vec<f64>)> = BTreeMap::new();
    let mut kinds: BTreeMap<String, usize> = BTreeMap::new();
    for seed in 1..=16 {
        let mut last: Vec<(Mode, i32)> = vec![];
        strata_sim::simulate_with(seed, 300, |sim, year| {
            if last.len() < sim.regions.len() {
                last.resize(sim.regions.len(), (Mode::Collapsed, i32::MIN));
            }
            for (i, r) in sim.regions.iter().enumerate() {
                if year - r.mode_since >= 25 {
                    let e = org.entry(format!("{:?}", r.mode)).or_default();
                    if let Some(c) = r.ruling() {
                        e.0.push(r.classes[c].org);
                    }
                    if let Some(c) = r.exploited() {
                        e.1.push(r.classes[c].org);
                    }
                }
                if last[i].1 != i32::MIN && r.mode_since != last[i].1 {
                    *kinds
                        .entry(format!("{:?} -> {:?}", last[i].0, r.mode))
                        .or_insert(0) += 1;
                }
                last[i] = (r.mode, r.mode_since);
            }
        });
    }
    let med = |v: &mut Vec<f64>| {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        if v.is_empty() {
            0.0
        } else {
            v[v.len() / 2]
        }
    };
    for (k, (a, b)) in org.iter_mut() {
        println!(
            "{k:12} ruling org median {:.2}  ruled org median {:.2}",
            med(a),
            med(b)
        );
    }
    for (k, n) in &kinds {
        println!("{k:28} {n}");
    }
}
