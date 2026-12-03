//! Item 305 slice 1: who has clout in each order, and how each law's backing moved from the
//! old three fixed sides in the capital to clout and creeds across the realm. Seats the
//! largest realm of each order at years 80 and 160 in sixteen worlds and looks at once and
//! after ten idle years. `cargo run --release --example clout`
use std::collections::BTreeMap;
use strata_sim::{history::Sim, laws::laws, society::Mode, world::generate};

fn main() {
    // mode -> class -> clouts ; mode -> law -> (old, new)
    let mut cl: BTreeMap<String, BTreeMap<String, Vec<f64>>> = Default::default();
    let mut raw: BTreeMap<String, BTreeMap<String, Vec<[f64; 5]>>> = Default::default();
    let mut lw: BTreeMap<String, BTreeMap<usize, (Vec<f64>, Vec<f64>)>> = Default::default();
    for start in [80, 160] {
        if std::env::var("QUICK").is_ok() && start == 160 {
            continue;
        }
        for seed in 1..=(if std::env::var("QUICK").is_ok() {
            6
        } else {
            16
        }) as u64
        {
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
                for k in 0..=10 {
                    if k > 0 {
                        sim.step(start + k);
                    }
                    if k % 10 != 0 || sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                        continue;
                    }
                    let m = format!("{:?}", sim.seat.as_ref().unwrap().mode());
                    for j in sim.realm() {
                        let r = &sim.regions[j];
                        for c in &r.classes {
                            raw.entry(m.clone())
                                .or_default()
                                .entry(c.kind.name().to_string())
                                .or_default()
                                .push([c.share, c.income, c.org, c.clarity, r.state_share]);
                        }
                    }
                    for c in sim.clout() {
                        cl.entry(m.clone())
                            .or_default()
                            .entry(format!("{} (clarity {:.2})", c.0.name(), c.2))
                            .or_default();
                        cl.get_mut(&m)
                            .unwrap()
                            .entry(c.0.name().to_string())
                            .or_default()
                            .push(c.1);
                    }
                    let w = sim.class_weights();
                    for (l, _) in sim.open_laws() {
                        let st = laws()[l].stance;
                        let old = 0.3 * (st[0] * w[0] + st[1] * w[1] + st[2] * w[2]);
                        let e = lw.entry(m.clone()).or_default().entry(l).or_default();
                        e.0.push(old);
                        e.1.push(sim.bill_backing(l));
                    }
                }
            }
        }
    }
    let mean = |v: &Vec<f64>| v.iter().sum::<f64>() / v.len().max(1) as f64;
    for (m, cs) in &raw {
        for (k, v) in cs {
            let n = v.len() as f64;
            let a = |i: usize| v.iter().map(|x| x[i]).sum::<f64>() / n;
            println!(
                "{m:12} {k:14} share {:.3} income {:.2} org {:.2} clarity {:.2} state share {:.3}",
                a(0),
                a(1),
                a(2),
                a(3),
                a(4)
            );
        }
    }
    for (m, cs) in &cl {
        let s: Vec<String> = cs
            .iter()
            .filter(|(k, _)| !k.contains("clarity"))
            .map(|(k, v)| format!("{k} {:.2}", mean(v)))
            .collect();
        println!("{m:12} clout: {}", s.join(", "));
        let mut ao = 0.0;
        let mut an = 0.0;
        for (l, (o, n)) in &lw[m] {
            ao += mean(o).abs();
            an += mean(n).abs();
            let yrs = |b: f64| {
                if b > 0.001 && 1.0 / b <= 40.0 {
                    format!("{:.0}y", (1.0 / b).ceil())
                } else {
                    "never".into()
                }
            };
            let pos = n.iter().filter(|x| **x > 0.0).count() as f64 / n.len() as f64;
            println!(
                "   {:28} old {:+.3} ({:>5})  new {:+.3} ({:>5})  new > 0 in {:.0}%",
                laws()[*l].label,
                mean(o),
                yrs(mean(o)),
                mean(n),
                yrs(mean(n)),
                pos * 100.0
            );
        }
        println!(
            "   mean |backing| old {:.3} new {:.3}",
            ao / lw[m].len() as f64,
            an / lw[m].len() as f64
        );
    }
}
