//! The years after the lords fall to capital (item 1098, diagnostic).
//! `cargo run --release --example lordsfall [first world] [last world]`
//! A ruler who only answers questions takes the most peopled lords' seat in year 1. When the
//! realm turns capitalist, prints want in the seat for the year before and for the
//! sixteen years from the turn on (the last act turns a realm before that year's living is
//! earned, so the second figure is the first year under capital), then tools a head, unrest and whether capital still
//! holds. `STRATA_BALANCE=plots_yield=0` is the rule as it was.
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let a: Vec<u64> = std::env::args().skip(1).filter_map(|x| x.parse().ok()).collect();
    let (from, to) = (a.first().copied().unwrap_or(1), a.get(1).copied().unwrap_or(24));
    for seed in from..=to {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let lords = |i: &usize| sim.regions[*i].mode == Mode::Tributary && sim.polities[sim.regions[*i].polity].capital_region == *i;
        let Some(h) = (0..sim.regions.len()).filter(lords).max_by(|&a, &b| sim.regions[a].pop.total_cmp(&sim.regions[b].pop)) else { continue };
        sim.take_seat(h, 1);
        let (mut turn, mut want) = (None, vec![]);
        for y in 1..=90 {
            let before = sim.regions[h].deprivation;
            sim.answer(0);
            sim.step(y);
            let r = &sim.regions[h];
            match r.mode {
                Mode::Capitalist if turn.is_none() => {
                    turn = Some(y);
                    want.push(before);
                }
                Mode::Tributary => {}
                _ if turn.is_none() => break,
                _ => {}
            }
            if turn.is_some() {
                want.push(r.deprivation);
            }
            if want.len() == 17 {
                let line: Vec<String> = want.iter().map(|w| format!("{:.0}", w * 100.0)).collect();
                println!("fall {seed} {} | {:.2} {:.0} {} y{}", line.join(" "), r.tools, r.unrest * 100.0, (r.mode == Mode::Capitalist) as u8, turn.unwrap());
                break;
            }
        }
    }
}
