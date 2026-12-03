//! The first years of a fresh seat: what the seat screen would read, and what the realm then lives.
use strata_sim::history::{Region, Sim};
fn realm(sim: &Sim, i: usize) -> (f64, f64, f64) {
    let (p, m) = (sim.regions[i].polity, sim.regions[i].mode);
    let mine: Vec<&Region> = sim
        .regions
        .iter()
        .filter(|r| r.polity == p && r.mode == m)
        .collect();
    let pop: f64 = mine.iter().map(|r| r.pop).sum::<f64>().max(1.0);
    (
        mine.iter().map(|r| r.deprivation * r.pop).sum::<f64>() / pop,
        mine.iter().map(|r| r.unrest * r.pop).sum::<f64>() / pop,
        mine.iter().map(|r| r.tension).fold(0.0, f64::max),
    )
}
fn main() {
    let seat = std::env::var("SEAT").is_ok();
    for start in [0, 80, 160] {
        for seed in std::env::var("FROM")
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or(1u64)
            ..=std::env::var("SEEDS")
                .ok()
                .and_then(|s| s.parse().ok())
                .unwrap_or(6u64)
        {
            let mut sim = Sim::new(strata_sim::world::generate(seed, 24), seed);
            for y in 1..=start {
                sim.step(y);
            }
            let calm = |sim: &Sim, i: usize| {
                let (h, u, t) = realm(sim, i);
                sim.polities[sim.regions[i].polity].capital_region == i
                    && h <= 0.25
                    && u <= 0.2
                    && t <= 1.2
                    && std::env::var("MODE")
                        .map(|m| sim.regions[i].mode.name() == m)
                        .unwrap_or(true)
            };
            let home = (0..sim.regions.len())
                .filter(|&i| calm(&sim, i))
                .max_by(|a, b| {
                    sim.regions[*a]
                        .pop
                        .partial_cmp(&sim.regions[*b].pop)
                        .unwrap()
                });
            let Some(home) = home else {
                println!("start {start} seed {seed}: no calm seat");
                continue;
            };
            let mut line = format!("start {start} seed {seed} {:?}:", sim.regions[home].mode);
            let (h, u, t) = realm(&sim, home);
            line += &format!(" read h{:.2} u{:.2} t{:.2} |", h, u, t);
            if seat {
                sim.take_seat(home, start + 1);
            }
            for y in 1..=7 {
                sim.step(start + y);
                let (h, u, t) = realm(&sim, home);
                line += &format!(" h{:.2} u{:.2} t{:.1}", h, u, t);
                if std::env::var("WHY").is_ok() {
                    let r = &sim.regions[home];
                    line += &format!(
                        " {{siege {:.2} caste {:.2} why {:?}}}",
                        r.siege,
                        r.caste(),
                        r.why_unrest
                            .iter()
                            .map(|x| (x * 100.0).round() as i32)
                            .collect::<Vec<_>>()
                    );
                    line += &format!(
                        " [inc {:.2} want {:.2} w{:.2} v{:.2} enough {:.2} oh {:.2}]",
                        r.why_hunger[0],
                        r.why_hunger[1],
                        r.w,
                        r.v,
                        r.enough(),
                        r.pressure.overhang
                    );
                }
            }
            println!("{line}");
        }
    }
}
