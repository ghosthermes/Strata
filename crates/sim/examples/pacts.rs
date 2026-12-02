//! Item 40: what defensive pacts do to the wars on a seat that offers one to every neighbour who would sign. `cargo run --release --example pacts`
use strata_sim::{history::Sim, world::generate, society::Mode};
fn main() {
    let (mut warw, mut warwo, mut regw, mut regwo, mut n, mut pacts, mut decl_w, mut decl_wo) = (0.0, 0.0, 0.0, 0.0, 0, 0.0, 0, 0);
    for seed in 1..=16u64 {
        let mut base = Sim::new(generate(seed, 24), seed);
        for y in 1..=100 { base.step(y); }
        for p in 0..base.polities.len() {
            if !base.polities[p].alive { continue; }
            let cap = base.polities[p].capital_region;
            if base.regions[cap].mode == Mode::Collapsed { continue; }
            for with in [true, false] {
                let mut sim = base.clone();
                sim.take_seat(cap, 101);
                let me = p;
                let (mut wy, mut d) = (0.0, 0);
                for y in 101..=160 {
                    if with { for q in sim.neighbours_of(me) { if let Some(s) = sim.seat.as_mut() { s.treasury += 40.0; } if !sim.propose_pact(q, y) { if let Some(s) = sim.seat.as_mut() { s.treasury -= 40.0; } } } }
                    let before = sim.wars_on.iter().filter(|w| w.b.contains(&me)).count();
                    sim.step(y);
                    if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) { break; }
                    if sim.wars_on.iter().any(|w| w.a.contains(&me) || w.b.contains(&me)) { wy += 1.0; }
                    let after = sim.wars_on.iter().filter(|w| w.b.contains(&me)).count();
                    if after > before { d += 1; }
                    if with { pacts += sim.pact_partners(me).len() as f64; }
                }
                let held = sim.regions.iter().filter(|r| r.polity == me).count() as f64;
                if with { warw += wy; regw += held; decl_w += d; n += 1; } else { warwo += wy; regwo += held; decl_wo += d; }
            }
        }
    }
    println!("seats {n}: war-years with {:.1} without {:.1} | regions held with {:.2} without {:.2} | wars on her with {decl_w} without {decl_wo} | pact-years a seat {:.1}", warw / n as f64, warwo / n as f64, regw / n as f64, regwo / n as f64, pacts / n as f64);
}
