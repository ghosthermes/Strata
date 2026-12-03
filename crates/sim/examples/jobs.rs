//! Jobs by class: watch one seat for some years, with every trade housed and with nothing
//! ordered. `MODE=capitalist|tributary|communal|directorate START=120 YEARS=12 cargo run
//! --release --example jobs`.
use strata_sim::goods::N;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let env = |k: &str, d: i32| {
        std::env::var(k)
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(d)
    };
    let mode = match std::env::var("MODE").unwrap_or_default().as_str() {
        "tributary" => Mode::Tributary,
        "communal" => Mode::Communal,
        "directorate" => Mode::Directorate,
        _ => Mode::Capitalist,
    };
    let (start, years) = (env("START", 120), env("YEARS", 12));
    for seed in 1..=10u64 {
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
        println!("seed {seed}, seat in region {home}, {mode:?}, from year {start}");
        let (mut with, mut without) = (sim.clone(), sim);
        for y in start + 1..=start + years {
            for g in 0..N {
                let need = with.regions[home].hands(g) / with.regions[home].hands_per();
                with.regions[home].plant[g] = with.regions[home].plant[g].max(need * 1.02);
            }
            with.step(y);
            without.step(y);
            for (tag, s) in [("housed", &with), ("usual ", &without)] {
                let r = &s.regions[home];
                let classes: Vec<String> = r
                    .classes
                    .iter()
                    .map(|c| format!("{} {:.3} org {:.2}", c.kind.name(), c.share, c.org))
                    .collect();
                println!(
                    "  y{y} {tag} {:?} counted {} over {:+.2} vac {:.3} v {:.2} w {:.2} short {:.2} unrest {:.2} y/pc {:.2} | {}",
                    r.mode,
                    r.counted,
                    r.built_over(None),
                    r.vacancy(),
                    r.v,
                    r.w,
                    r.market.shortage[0],
                    r.unrest,
                    r.output / r.pop.max(1.0),
                    classes.join(", ")
                );
                for c in s.causes.iter().filter(|c| c.region == home) {
                    println!("       cause {} rung {} strength {:.2} grievance {:.2} | struck {:.2} | bill {:?} | enacted {:?}", c.name, c.rung, c.strength, c.grievance, r.struck, s.seat.as_ref().and_then(|x| x.bill.as_ref().map(|b| (b.law, (b.progress * 100.0).round() / 100.0))), s.seat.as_ref().map(|x| x.enacted.clone()));
                }
            }
        }
        return;
    }
}
