fn main() {
    let mut sim = strata_sim::history::Sim::new(strata_sim::world::generate(1, 24), 1);
    for y in 0..3 { for r in sim.regions.iter().take(2) { println!("y{y} {}: {:?}", r.name, r.classes.iter().map(|c| format!("{:?} {:.2}", c.kind, c.income)).collect::<Vec<_>>()); } sim.step(y + 1); }
}
