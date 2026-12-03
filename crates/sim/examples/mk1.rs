use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    let mut sim = Sim::new(generate(1, 24), 1);
    for y in 1..=170 {
        sim.step(y);
        if y > 158 {
            let r = &sim.regions[3];
            let m = &r.market;
            println!("y{y} {:?} tools p {:.2} s {:.0} d {:.0} imp {:.0} short {:.2} alloc {:.2} | t {:.2} prev {:.2} y {:.0}", r.mode, m.price[4], m.supply[4], m.demand[4], m.imports[4], m.shortage[4], m.alloc[4], r.tools, r.tools_prev, r.output);
        }
    }
}
