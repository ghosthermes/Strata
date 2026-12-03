//! Item 305 slice 2: which classes found movements over laws, for what, and how fast a
//! movement to keep a law forms when its repeal is tabled. Seats the largest realm of each
//! order at year 80 and 160 in sixteen worlds: twelve years idle, then the law the realm
//! backs most is carried (pushed), then its repeal is tabled.
//! `cargo run --release --example leagues`
use std::collections::BTreeMap;
use strata_sim::{history::Sim, laws::laws, society::Mode, world::generate};

fn main() {
    let mut press: BTreeMap<String, usize> = Default::default();
    let mut keep: BTreeMap<String, (usize, usize, Vec<i32>)> = Default::default();
    let mut shown = 0;
    let mut seats = 0;
    for start in [80, 160] {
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
                    if n >= 2 && best.map(|b| n > b.1).unwrap_or(true) {
                        best = Some((p, n));
                    }
                }
                let Some((p, _)) = best else { continue };
                sim.take_seat(sim.polities[p].capital_region, start + 1);
                seats += 1;
                let m = format!("{mode:?}");
                let mut y = start + 1;
                for _ in 0..12 {
                    sim.step(y);
                    y += 1;
                }
                if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                    continue;
                }
                for g in &sim.seat.as_ref().unwrap().leagues {
                    if !g.keep && g.strength >= 0.2 {
                        *press
                            .entry(format!(
                                "{m:12} {:13} for {}",
                                g.class.name(),
                                laws()[g.law].label
                            ))
                            .or_default() += 1;
                    }
                }
                shown += sim
                    .events
                    .iter()
                    .filter(|e| {
                        e.text.contains("formed a league") || e.text.contains("closed ranks")
                    })
                    .count();
                // carry the law the realm backs most, then table its repeal
                let Some(l) = sim
                    .open_laws()
                    .into_iter()
                    .filter(|x| !x.1)
                    .map(|x| x.0)
                    .max_by(|a, b| {
                        sim.bill_backing(*a)
                            .partial_cmp(&sim.bill_backing(*b))
                            .unwrap()
                    })
                else {
                    continue;
                };
                sim.propose(l, y);
                for _ in 0..10 {
                    if sim
                        .seat
                        .as_ref()
                        .map(|s| s.over || s.enacted.contains(&l))
                        .unwrap_or(true)
                    {
                        break;
                    }
                    sim.seat.as_mut().unwrap().treasury += 100.0;
                    sim.push_bill();
                    sim.step(y);
                    y += 1;
                }
                if !sim
                    .seat
                    .as_ref()
                    .map(|s| !s.over && s.enacted.contains(&l))
                    .unwrap_or(false)
                {
                    continue;
                }
                sim.seat.as_mut().unwrap().treasury += 100.0;
                sim.propose_repeal(l, y);
                let e = keep
                    .entry(format!("{m:12} repeal of {}", laws()[l].label))
                    .or_default();
                e.0 += 1;
                for k in 0..24 {
                    sim.month(y + k / 12, (k % 12) as usize);
                    let s = sim.seat.as_ref().unwrap();
                    if s.over {
                        break;
                    }
                    if s.leagues
                        .iter()
                        .any(|g| g.keep && g.law == l && g.strength >= 0.2)
                    {
                        e.1 += 1;
                        e.2.push(k);
                        break;
                    }
                    if s.bill.is_none() {
                        break;
                    }
                }
            }
        }
    }
    println!("{seats} seats; {shown} league notices in the first twelve years");
    println!("movements pressing for a law after twelve idle years (seats):");
    let mut v: Vec<_> = press.into_iter().collect();
    v.sort_by(|a, b| b.1.cmp(&a.1));
    for (k, n) in v {
        println!("  {n:3}  {k}");
    }
    println!("a repeal tabled: did the law's backers close ranks within two years?");
    for (k, (n, got, when)) in keep {
        let mut w = when.clone();
        w.sort();
        println!(
            "  {k:50} {got}/{n}, median month {}",
            w.get(w.len() / 2)
                .map(|x| x.to_string())
                .unwrap_or("-".into())
        );
    }
}
