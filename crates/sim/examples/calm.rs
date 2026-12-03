//! Item 299: why lords' realms that last past year 80 are calm. Splits lords' region-years in
//! 80-160 by whether the villages are bound (the lords have tightened), and reads unrest,
//! want, the villages' organisation, clarity and armed force.
use strata_sim::society::Mode;
fn main() {
    let mut rows: Vec<(bool, [f64; 6])> = vec![];
    for seed in 1..=8 {
        strata_sim::simulate_with(seed, 160, |sim, year| {
            if year < 80 {
                return;
            }
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Tributary) {
                let e = r
                    .exploited()
                    .map(|e| {
                        (
                            r.classes[e].org,
                            r.classes[e].clarity,
                            r.classes[e].below(r.enough()),
                        )
                    })
                    .unwrap_or((0.0, 0.0, 0.0));
                rows.push((
                    r.tri.bound > 0.05,
                    [r.unrest, e.2, e.0, e.1, r.repression(), r.tribute],
                ));
            }
        });
    }
    for b in [false, true] {
        let sel: Vec<&[f64; 6]> = rows.iter().filter(|x| x.0 == b).map(|x| &x.1).collect();
        let med = |k: usize| {
            let mut v: Vec<f64> = sel.iter().map(|x| x[k]).collect();
            v.sort_by(|a, c| a.partial_cmp(c).unwrap());
            if v.is_empty() {
                0.0
            } else {
                v[v.len() / 2]
            }
        };
        println!("bound {b:5}: region-years {:5}  unrest {:.2}  want {:.2}  villages' org {:.2}  clarity {:.2}  armed force {:.2}  tribute {:.3}", sel.len(), med(0), med(1), med(2), med(3), med(4), med(5));
    }
}
