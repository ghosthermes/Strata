//! Item 231: a seat that orders nothing, and how its classes drift over ten years against the
//! same realm left to its own rulers. `cargo run --release --example drift`.
use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, Mode};
use strata_sim::world::generate;

fn shares(sim: &Sim, p: usize) -> Vec<(ClassKind, f64)> {
    let rs: Vec<_> = sim.regions.iter().filter(|r| r.polity == p).collect();
    let pop: f64 = rs.iter().map(|r| r.pop).sum::<f64>().max(1.0);
    let mut out: Vec<(ClassKind, f64)> = vec![];
    for r in &rs {
        for c in &r.classes {
            match out.iter_mut().find(|x| x.0 == c.kind) {
                Some(x) => x.1 += c.share * r.pop / pop,
                None => out.push((c.kind, c.share * r.pop / pop)),
            }
        }
    }
    out
}

fn main() {
    for mode in [Mode::Capitalist, Mode::Tributary, Mode::Directorate, Mode::Communal] {
        let (mut n, mut acc) = (0, std::collections::BTreeMap::<String, (f64, f64, f64)>::new());
        for seed in 1..=12u64 {
            let start = if mode == Mode::Tributary { 0 } else { 120 };
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=start { sim.step(y); }
            let Some(home) = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|a, b| sim.regions[*a].pop.partial_cmp(&sim.regions[*b].pop).unwrap()) else { continue };
            let p = sim.regions[home].polity;
            let before = shares(&sim, p);
            let mut bot = sim.clone();
            sim.take_seat(home, start + 1);
            for y in start + 1..=start + 10 { sim.step(y); bot.step(y); }
            if sim.polity_mode(p) != mode || bot.polity_mode(p) != mode { continue; }
            n += 1;
            let (seat, botv) = (shares(&sim, p), shares(&bot, p));
            for (k, b0) in before {
                let s = seat.iter().find(|x| x.0 == k).map(|x| x.1).unwrap_or(0.0);
                let o = botv.iter().find(|x| x.0 == k).map(|x| x.1).unwrap_or(0.0);
                let e = acc.entry(format!("{k:?}")).or_default();
                e.0 += b0; e.1 += s; e.2 += o;
            }
        }
        println!("{:?}: {n} seats, class shares at the start / idle seat after 10 years / its own rulers after 10 years", mode);
        for (k, (a, b, c)) in acc { let n = n.max(1) as f64; println!("  {k:<12} {:6.2}% {:6.2}% {:6.2}%", 100.0 * a / n, 100.0 * b / n, 100.0 * c / n); }
    }
}
