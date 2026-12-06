//! The intellectuals on the test worlds (item 430): realms' income, the posts their
//! apparatuses need, the stratum held, its ceiling, and how far it staffs them, at years 80,
//! 160 and 240 (medians over live realms of eight worlds). `cargo run --release --example intellectuals`.
use strata_sim::history::Sim;
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    for at in [80, 160, 240] {
        let (mut inc, mut posts, mut n, mut ceil, mut st, mut paid) = (vec![], vec![], vec![], vec![], vec![], 0usize);
        for seed in 1..=8u64 {
            let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
            for y in 1..=at { sim.step(y); }
            for p in 0..sim.polities.len() {
                if !sim.polities[p].alive || sim.intel.len() <= p { continue; }
                inc.push(sim.income_of(p)); posts.push(sim.posts(p)); n.push(sim.intel[p].n); ceil.push(sim.ceiling(p)); st.push(sim.staffed(p));
                paid += sim.intel[p].paid as usize;
            }
        }
        let med = |v: &mut Vec<f64>| { v.sort_by(f64::total_cmp); if v.is_empty() { 0.0 } else { v[v.len() / 2] } };
        let k = inc.len();
        println!("year {at}: {k} realms, income {:.0}, posts {:.0}, held {:.1}, ceiling {:.1}, staffed {:.0}%, paid {}%", med(&mut inc), med(&mut posts), med(&mut n), med(&mut ceil), 100.0 * med(&mut st), 100 * paid / k.max(1));
    }
}
