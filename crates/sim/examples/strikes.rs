//! Item 298: how many strikes stand in a seat of several regions that answers nothing, year by
//! year, and how long each lasts. Seats the largest realm of each order at year 160 (and 80)
//! in sixteen worlds and leaves it alone for fifteen years.
//! `cargo run --release --example strikes`
use strata_sim::{history::Sim, society::Mode, world::generate};
fn main() {
    for start in [80, 160] {
        let mut by: std::collections::BTreeMap<String, (Vec<[f64; 15]>, Vec<f64>, Vec<f64>)> =
            Default::default();
        for seed in 1..=16u64 {
            for mode in [
                Mode::Tributary,
                Mode::Capitalist,
                Mode::Communal,
                Mode::Directorate,
            ] {
                let mut sim = Sim::new(generate(seed, 24), seed);
                for y in 1..=start {
                    sim.step(y);
                }
                // the largest realm of this order, of at least three regions
                let mut best: Option<(usize, usize)> = None;
                for p in 0..sim.polities.len() {
                    if !sim.polities[p].alive
                        || sim.regions[sim.polities[p].capital_region].mode != mode
                    {
                        continue;
                    }
                    let n = sim
                        .regions
                        .iter()
                        .filter(|r| r.polity == p && r.mode == mode)
                        .count();
                    if n >= 3 && best.map(|b| n > b.1).unwrap_or(true) {
                        best = Some((p, n));
                    }
                }
                let Some((p, n)) = best else { continue };
                sim.take_seat(sim.polities[p].capital_region, start + 1);
                let mut row = [0.0; 15];
                let mut began: std::collections::BTreeMap<u32, i32> = Default::default();
                let mut lasted = vec![];
                for k in 0..15 {
                    let y = start + 1 + k as i32;
                    sim.step(y);
                    if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                        break;
                    }
                    let realm = sim.realm();
                    let now: Vec<u32> = sim
                        .causes
                        .iter()
                        .filter(|c| c.rung >= 1 && realm.contains(&c.region))
                        .map(|c| c.id)
                        .collect();
                    row[k] = now.len() as f64;
                    for id in &now {
                        began.entry(*id).or_insert(y);
                    }
                    let ended: Vec<u32> = began
                        .keys()
                        .filter(|id| !now.contains(id))
                        .cloned()
                        .collect();
                    for id in ended {
                        lasted.push((y - began.remove(&id).unwrap()) as f64);
                    }
                }
                let e = by.entry(format!("{:?}", mode)).or_default();
                e.0.push(row);
                e.1.extend(lasted);
                e.2.push(n as f64);
            }
        }
        for (m, (rows, lasted, sizes)) in by {
            let n = rows.len() as f64;
            let mean = |k: usize| rows.iter().map(|r| r[k]).sum::<f64>() / n;
            let mut l = lasted.clone();
            l.sort_by(|a, b| a.partial_cmp(b).unwrap());
            println!(
                "start {start} {m:12} seats {:2} ({:.1} regions) | strikes standing, years 1-15: {} | ended strikes last a median {} years ({} ended)",
                rows.len(), sizes.iter().sum::<f64>() / n,
                (0..15).map(|k| format!("{:.1}", mean(k))).collect::<Vec<_>>().join(" "),
                l.get(l.len() / 2).map(|x| format!("{x:.0}")).unwrap_or("-".into()), l.len()
            );
        }
    }
}
