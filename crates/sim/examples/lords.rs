//! Probe: which triangle breaks the lords' order, and what the lords' regions look like then.
use std::cell::RefCell;
use strata_sim::society::Mode;
fn main() {
    let c = RefCell::new(([0usize; 5], 0usize, vec![], vec![], vec![]));
    for seed in 1..=16 {
        strata_sim::simulate_with(seed, 300, |sim, _| {
            let mut c = c.borrow_mut();
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Tributary) {
                c.1 += 1;
                if let Some(k) = strata_sim::triangles::breaking(&r.tri) {
                    if r.tri.at_limit[k] == strata_sim::triangles::HOLD_YEARS {
                        c.0[k] += 1;
                        c.2.push(r.unrest);
                        c.3.push(r.tri.idle);
                        c.4.push(r.deprivation);
                    }
                }
            }
        });
    }
    let (layers, years, mut u, mut idle, mut dep) = c.into_inner();
    let med = |v: &mut Vec<f64>| { v.sort_by(|a, b| a.partial_cmp(b).unwrap()); if v.is_empty() { 0.0 } else { v[v.len() / 2] } };
    println!("lords' region-years {years}; breaks by layer {:?}; per region-century {:.2}", layers, layers.iter().sum::<usize>() as f64 * 100.0 / years as f64);
    println!("at the break: unrest {:.2} idle forces {:.2} want {:.2}", med(&mut u), med(&mut idle), med(&mut dep));
}
