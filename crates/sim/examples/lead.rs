//! Probe: what capital's triangles read in the years before a triangle crisis.
//! cargo run --release --example lead [worlds]
use std::cell::RefCell;
use strata_sim::society::Mode;

fn main() {
    let worlds: u64 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(16);
    // per region-year snapshot: surplus tension, profit share, employment, wage share, starving term, overhang, crisis
    #[derive(Clone, Default)]
    struct S {
        o2: f64,
        t2: f64,
        pi: f64,
        v: f64,
        w: f64,
        over: f64,
        cap: bool,
        crisis: i32,
        layer: usize,
    }
    let mut acc = vec![[0.0f64; 6]; 6];
    let mut n = [0usize; 6];
    let mut layers = [0usize; 5];
    let mut gaps = vec![];
    let (mut alarms, mut kept) = (0usize, 0usize);
    for seed in 1..=worlds {
        let log: RefCell<Vec<Vec<S>>> = RefCell::new(vec![]);
        strata_sim::simulate_with(seed, 300, |sim, _| {
            let row = sim
                .regions
                .iter()
                .map(|r| {
                    let crisis = r.pressure.last_crisis;
                    S {
                        o2: r.tri.outlook[2],
                        t2: r.tri.tension[2],
                        pi: r.profit_share,
                        v: r.v,
                        w: r.w,
                        over: r.pressure.overhang,
                        cap: r.mode == Mode::Capitalist,
                        crisis,
                        layer: strata_sim::triangles::breaking(&r.tri).unwrap_or(0),
                    }
                })
                .collect();
            log.borrow_mut().push(row);
        });
        let log = log.into_inner();
        for i in 0..log[0].len() {
            for y in 6..log.len().saturating_sub(4) {
                let s = &log[y][i];
                if s.cap && s.o2 >= 1.0 && s.t2 < 1.0 {
                    alarms += 1;
                    if (y + 1..=y + 4).any(|z| log[z][i].crisis != log[z - 1][i].crisis) {
                        kept += 1;
                    }
                }
            }
            let mut last = None;
            for y in 6..log.len() {
                let s = &log[y][i];
                if !(s.cap && s.crisis != log[y - 1][i].crisis) {
                    continue;
                }
                layers[s.layer] += 1;
                if let Some(l) = last {
                    gaps.push(y - l);
                }
                last = Some(y);
                for back in 0..6 {
                    let p = &log[y - back][i];
                    if !p.cap {
                        continue;
                    }
                    acc[back][0] += p.t2;
                    acc[back][1] += p.pi;
                    acc[back][2] += p.v;
                    acc[back][3] += p.w;
                    acc[back][4] += p.over;
                    acc[back][5] += p.o2;
                    n[back] += 1;
                }
            }
        }
    }
    println!("years before a capital crisis: surplus tension, profit share, employment, wage share, unsold pile");
    for back in (0..6).rev() {
        let k = n[back].max(1) as f64;
        println!(
            "  -{back}: tension {:.2} outlook {:.2} | {:.3} {:.3} {:.3} {:.2}",
            acc[back][0] / k,
            acc[back][5] / k,
            acc[back][1] / k,
            acc[back][2] / k,
            acc[back][3] / k,
            acc[back][4] / k
        );
    }
    println!("breaking layer at crisis (0 = none/strain): {:?}", layers);
    println!("warnings (outlook at the limit before the tension is): {alarms}, followed by a crisis within 4 years: {:.0}%", 100.0 * kept as f64 / alarms.max(1) as f64);
    // false alarms: capital years with outlook at the limit and no crisis within 4 years
    gaps.sort();
    if !gaps.is_empty() {
        println!(
            "gap between crises in a region: p10 {} p50 {} p90 {}",
            gaps[gaps.len() / 10],
            gaps[gaps.len() / 2],
            gaps[gaps.len() * 9 / 10]
        );
    }
}
