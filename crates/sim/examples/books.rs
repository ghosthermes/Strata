//! The books: the treasury's year by heading for an idle seat under each order.
//! `START=120 YEARS=8 SEEDS=3 cargo run --release --example books`. `HAND=-2` lays that hand
//! on every good; `HAND=2 GOOD=0` on one.
use strata_sim::history::Sim;
use strata_sim::player::BOOK;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let env = |k: &str, d: i32| {
        std::env::var(k)
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(d)
    };
    let (years, seeds) = (env("YEARS", 8), env("SEEDS", 2) as u64);
    for (mode, start) in [
        (Mode::Tributary, 60),
        (Mode::Capitalist, 120),
        (Mode::Directorate, 160),
        (Mode::Communal, 160),
    ] {
        let start = std::env::var("START")
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(start);
        let mut done = 0;
        for seed in 1..=20u64 {
            if done >= seeds {
                break;
            }
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=start {
                sim.step(y);
            }
            let home = (0..sim.regions.len())
                .filter(|&i| {
                    sim.regions[i].mode == mode
                        && sim.polities[sim.regions[i].polity].capital_region == i
                })
                .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap());
            let Some(home) = home else { continue };
            sim.take_seat(home, start + 1);
            done += 1;
            if let Ok(h) = std::env::var("HAND") {
                let level: i32 = h.parse().unwrap_or(0);
                for g in 0..strata_sim::goods::N {
                    if std::env::var("GOOD")
                        .ok()
                        .and_then(|x| x.parse::<usize>().ok())
                        .map(|x| x == g)
                        .unwrap_or(true)
                    {
                        sim.set_hand(g, level);
                    }
                }
            }
            println!(
                "{mode:?} seed {seed} from year {start}: {} regions",
                sim.realm().len()
            );
            println!(
                "  year  treasury | {}",
                BOOK.iter()
                    .map(|b| format!("{:>10}", &b[..b.len().min(10)]))
                    .collect::<Vec<_>>()
                    .join(" ")
            );
            for y in start + 1..=start + years {
                sim.step(y);
                let Some(s) = sim.seat.as_ref() else { break };
                if s.over {
                    break;
                }
                println!(
                    "  {y:>4} {:>9.1} | {}",
                    s.treasury,
                    s.booked
                        .iter()
                        .map(|x| format!("{x:>10.1}"))
                        .collect::<Vec<_>>()
                        .join(" ")
                );
            }
        }
    }
}
