//! Item 303: what the realms nobody plays sell and buy out, and what share of capital's
//! buildings the realm holds, across sixteen worlds. `cargo run --release --example sales`
use strata_sim::{history::Sim, laws::laws, owners::STATE, society::Mode, world::generate};

fn main() {
    let (mut sold, mut taken, mut realms, mut defaults, mut owing) = (0u32, 0u32, 0u32, 0u32, 0u32);
    let mut state_share = [(0.0, 0.0); 4];
    let mut lf = [0usize; 4];
    let mut pe = [0usize; 4];
    let ids = |id: &str| laws().iter().position(|l| l.id == id).unwrap();
    let (l_lf, l_pe) = (ids("laissez_faire"), ids("public_enterprise"));
    for seed in 1..=16u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            sim.step(y);
            if let Some(e) = [80, 160, 240, 300].iter().position(|&x| x == y) {
                for r in &sim.regions {
                    if r.mode == Mode::Capitalist && r.counted {
                        let all: f64 = (0..strata_sim::goods::N).map(|g| r.levels(g)).sum();
                        let st: f64 = (0..strata_sim::goods::N)
                            .map(|g| r.levels(g) * r.owners[g][STATE])
                            .sum();
                        state_share[e].0 += st;
                        state_share[e].1 += all;
                    }
                }
                for p in &sim.polities {
                    if p.alive && sim.regions[p.capital_region].mode == Mode::Capitalist {
                        lf[e] += p.purse.enacted.contains(&l_lf) as usize;
                        pe[e] += p.purse.enacted.contains(&l_pe) as usize;
                    }
                }
            }
        }
        for p in &sim.polities {
            defaults += p.purse.defaults;
            owing += (p.alive && p.purse.treasury < 0.0) as u32;
            sold += p.purse.sold;
            taken += p.purse.taken;
            realms += 1;
        }
    }
    println!("16 worlds x 300 years: {sold} buildings sold, {taken} bought out, over {realms} realms; {defaults} defaults; {owing} realms in debt at the end");
    for (e, y) in [80, 160, 240, 300].iter().enumerate() {
        println!("year {y:>3}: the realm holds {:.1}% of capital's building levels; laissez-faire in {} capitalist realms, public enterprise in {}", 100.0 * state_share[e].0 / state_share[e].1.max(1e-9), lf[e], pe[e]);
    }
}
