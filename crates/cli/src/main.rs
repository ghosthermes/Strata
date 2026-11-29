use strata_sim::simulate;
fn main() {
    let seed: u64 = std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(1);
    let years: i32 = std::env::args().nth(2).and_then(|s| s.parse().ok()).unwrap_or(300);
    let ch = simulate(seed, years);
    for e in &ch.sim.events { println!("{}", e.text); }
    println!("--- events {}, figures {}", ch.sim.events.len(), ch.sim.figures.len());
    for r in &ch.sim.regions { println!("{:<18} {:<11} pop {:>7.0} tools {:.2} w {:.2} v {:.2} d {:.2} unrest {:.2} insts {}", r.name, r.mode.name(), r.pop, r.tools, r.w, r.v, r.d, r.unrest, r.insts.iter().filter(|i| i.dissolved.is_none()).map(|i| i.name.clone()).collect::<Vec<_>>().join("; ")); }
}
