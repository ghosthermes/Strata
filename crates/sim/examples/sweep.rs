//! One lever, each of its five settings, across worlds: what it does to unrest, hunger and the
//! line after five years, and how long the first reign then lasts (capped at 60).
//! `cargo run --release --example sweep <mode> <lever 0..2> [worlds]`. Everything else is left alone.
use strata_sim::history::Sim;
use strata_sim::player::levers;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (mode, start) = match a.get(1).map(|s| s.as_str()).unwrap_or("directorate") {
        "tributary" => (Mode::Tributary, 0),
        "capitalist" => (Mode::Capitalist, 120),
        "communal" => (Mode::Communal, 160),
        _ => (Mode::Directorate, 160),
    };
    let k: usize = a.get(2).and_then(|s| s.parse().ok()).unwrap_or(1);
    let worlds: u64 = a.get(3).and_then(|s| s.parse().ok()).unwrap_or(48);
    let d = &levers(mode)[k];
    let vals = [
        d.lo,
        (d.lo + d.default) / 2.0,
        d.default,
        (d.default + d.hi) / 2.0,
        d.hi,
    ];
    let mut sums = [[0.0f64; 7]; 5];
    let mut n = 0.0;
    for seed in 1..=worlds {
        let mut base = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            base.step(y);
        }
        let Some(home) = (0..base.regions.len())
            .filter(|&i| {
                base.regions[i].mode == mode
                    && base.polities[base.regions[i].polity].capital_region == i
            })
            .max_by(|&x, &y| {
                base.regions[x]
                    .pop
                    .partial_cmp(&base.regions[y].pop)
                    .unwrap()
            })
        else {
            continue;
        };
        base.take_seat(home, start + 1);
        n += 1.0;
        for (j, &v) in vals.iter().enumerate() {
            let mut sim = base.clone();
            sim.set_lever(k, v);
            let mut reign = 60;
            for t in 1..=60 {
                let s = sim.seat.as_ref().unwrap();
                if s.over || s.reigns.len() > 1 {
                    reign = t - 1;
                    break;
                }
                sim.step(start + t);
                if t == 2 || t == 5 {
                    let realm = sim.realm();
                    let pop: f64 = realm
                        .iter()
                        .map(|&i| sim.regions[i].pop)
                        .sum::<f64>()
                        .max(1.0);
                    let avg = |f: &dyn Fn(&strata_sim::history::Region) -> f64| {
                        realm
                            .iter()
                            .map(|&i| f(&sim.regions[i]) * sim.regions[i].pop)
                            .sum::<f64>()
                            / pop
                    };
                    let o = if t == 2 { 0 } else { 3 };
                    sums[j][o] += avg(&|r| r.unrest);
                    sums[j][o + 1] += avg(&|r| r.deprivation);
                    sums[j][o + 2] += sim
                        .seat
                        .as_ref()
                        .unwrap()
                        .line
                        .last()
                        .map(|p| p.1)
                        .unwrap_or(0.0);
                }
            }
            sums[j][6] += reign as f64;
        }
    }
    println!("{} · {} · {} worlds", mode.name(), d.name, n);
    println!("{:>8} | after 2 years: unrest hunger   line | after 5 years: unrest hunger   line | first reign", "setting");
    for (j, v) in vals.iter().enumerate() {
        let s = sums[j];
        println!(
            "{:>8.3} | {:>20.0}% {:>5.0}% {:>6.0} | {:>20.0}% {:>5.0}% {:>6.0} | {:>5.0}",
            v,
            s[0] / n * 100.0,
            s[1] / n * 100.0,
            s[2] / n,
            s[3] / n * 100.0,
            s[4] / n * 100.0,
            s[5] / n,
            s[6] / n
        );
    }
}
