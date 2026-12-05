//! The order of every province after 300 years, by seed (`S=1,2,3` for some): how often one
//! order swallows a world (item 405). `cargo run --release --example endmodes`.
fn main() {
    for s in std::env::var("S").ok().map(|v| v.split(",").map(|x| x.parse().unwrap()).collect::<Vec<u64>>()).unwrap_or((1..=8).collect()) {
        let ch = strata_sim::history::simulate(s, 300);
        let mut c = std::collections::BTreeMap::new();
        for r in &ch.sim.regions { *c.entry(r.mode.name()).or_insert(0) += 1; }
        println!("seed {s}: {c:?}");
    }
}
