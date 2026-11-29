//! Tributary line with default levers vs hard tribute (diagnostic).
fn main() {
    for t in [0.14, 0.35] {
        let mut sim = strata_sim::history::Sim::new(strata_sim::world::generate(2, 24), 2);
        let home = (0..sim.regions.len()).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()).unwrap();
        sim.take_seat(home, 1);
        sim.set_lever(0, t);
        let mut out = vec![];
        for y in 1..=60 { sim.step(y); if y % 10 == 0 { out.push(sim.seat.as_ref().unwrap().line.last().map(|p| p.1 as i64).unwrap_or(0)); } }
        println!("tribute {t}: {:?} reigns {}", out, sim.seat.as_ref().unwrap().reigns.len());
    }
}
