//! Slice 5 (item 433): who may print and preach. A capitalist seat taken at year 100 on sixteen
//! worlds, its press and faith laws cleared, then each law put in its books; the ruled's clarity,
//! organisation and the realm's unrest fifteen years on, against custom.
//! `cargo run --release --example press`.
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::society::Mode;
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    let keys = ["press_licensed", "press_free", "press_state", "faith_established", "faith_tolerated", "faith_separated"];
    let ids: Vec<usize> = keys.iter().map(|k| laws().iter().position(|l| l.id == *k).unwrap()).collect();
    let mut sum = vec![[0.0f64; 3]; keys.len() + 1];
    let mut n = 0;
    for seed in 1..=16u64 {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=100 { sim.step(y); }
        let Some(home) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i) else { continue };
        sim.take_seat(home, 101);
        if let Some(s) = sim.seat.as_mut() { s.enacted.retain(|l| !ids.contains(l)); }
        n += 1;
        for (v, law) in std::iter::once(None).chain(ids.iter().map(Some)).enumerate() {
            let mut f = sim.clone();
            if let (Some(&l), Some(s)) = (law, f.seat.as_mut()) { s.enacted.push(l); }
            for y in 101..116 { for m in 0..12 { f.month(y, m); } }
            let r = &f.regions[home];
            let e = r.exploited().map(|c| (r.classes[c].clarity, r.classes[c].org)).unwrap_or((0.0, 0.0));
            sum[v][0] += e.0; sum[v][1] += e.1; sum[v][2] += r.unrest;
        }
    }
    let n = n.max(1) as f64;
    for (v, s) in sum.iter().enumerate() {
        let name = if v == 0 { "custom" } else { keys[v - 1] };
        println!("{:18} clarity {:.3} org {:.3} unrest {:.3}", name, s[0] / n, s[1] / n, s[2] / n);
    }
}
