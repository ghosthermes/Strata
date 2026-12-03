//! Why capital's surplus triangle stands at its limit: the profit squeeze, or want?
//! STRATA_MARX=1 cargo run --release --example squeeze [worlds]
use std::cell::RefCell;
use strata_sim::society::Mode;
use strata_sim::triangles::{capital_output_of, profit_easy, profit_floor};

fn main() {
    let worlds: u64 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(24);
    // counts: years, at limit, by squeeze, by want, both; and want's parts
    let c = RefCell::new([0usize; 8]);
    let fert = RefCell::new(vec![]);
    let phys = RefCell::new(vec![]);
    let wants = RefCell::new(vec![]);
    for seed in 1..=worlds {
        strata_sim::simulate_with(seed, 300, |sim, _| {
            let mut c = c.borrow_mut();
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist) {
                let nu = capital_output_of(r);
                let sq = (profit_easy(nu) - r.profit_share) / (profit_easy(nu) - profit_floor(nu));
                let want = r.deprivation / 0.40;
                c[0] += 1;
                if r.famine {
                    c[5] += 1;
                }
                fert.borrow_mut().push(r.fert);
                let e = r.exploited().unwrap();
                let u = r
                    .class(strata_sim::society::ClassKind::Unwaged)
                    .map(|k| r.classes[k].below(0.72))
                    .unwrap_or(0.0);
                phys.borrow_mut()
                    .push((r.classes[e].below(0.72), r.market.want, u, r.famine));
                if r.pop > r.capacity {
                    c[6] += 1;
                }
                if sq.max(want) >= 1.0 {
                    c[1] += 1;
                }
                if sq >= 1.0 {
                    c[2] += 1;
                }
                if want >= 1.0 {
                    c[3] += 1;
                }
                if sq >= 1.0 && want >= 1.0 {
                    c[4] += 1;
                }
                if want >= 1.0 {
                    let e = r.exploited().unwrap();
                    let inc = r.classes[e].income / r.market.living_cost.max(0.05);
                    wants.borrow_mut().push((
                        inc / r.custom.max(0.01),
                        r.v,
                        r.market.shortage[0],
                        r.famine,
                    ));
                }
            }
        });
    }
    let c = c.into_inner();
    let f = |k: usize| c[k] as f64 / c[0] as f64;
    println!(
        "capital years {}: at limit {:.2}; squeeze {:.2}; want {:.2}; both {:.2}",
        c[0],
        f(1),
        f(2),
        f(3),
        f(4)
    );
    let mut fe = fert.into_inner();
    fe.sort_by(|a, b| a.partial_cmp(b).unwrap());
    println!(
        "famine years {:.2}; over capacity {:.2}; fertility p10 {:.2} p50 {:.2}",
        f(5),
        f(6),
        fe[fe.len() / 10],
        fe[fe.len() / 2]
    );
    let p = phys.into_inner();
    let qq = |mut v: Vec<f64>| {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let n = v.len();
        (v[n / 2], v[n * 9 / 10], v[n * 99 / 100])
    };
    println!(
        "employed starving {:?}; market want {:?}; unwaged starving {:?}",
        qq(p.iter().map(|x| x.0).collect()),
        qq(p.iter().map(|x| x.1).collect()),
        qq(p.iter().map(|x| x.2).collect())
    );
    let fam: Vec<_> = p.iter().filter(|x| x.3).collect();
    println!(
        "in famine years: employed starving > 0.12 {:.2}; market want > 0.1 {:.2}",
        fam.iter().filter(|x| x.0 > 0.12).count() as f64 / fam.len() as f64,
        fam.iter().filter(|x| x.1 > 0.1).count() as f64 / fam.len() as f64
    );
    let mut w = wants.into_inner();
    let n = w.len() as f64;
    let mut ratio: Vec<f64> = w.iter().map(|x| x.0).collect();
    ratio.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let mut emp: Vec<f64> = w.iter().map(|x| x.1).collect();
    emp.sort_by(|a, b| a.partial_cmp(b).unwrap());
    println!(
        "in want years: real wage / custom p10 {:.2} p50 {:.2} p90 {:.2}",
        ratio[(n * 0.1) as usize],
        ratio[(n * 0.5) as usize],
        ratio[(n * 0.9) as usize]
    );
    println!(
        "  employment p10 {:.2} p50 {:.2}; grain short over 0.2: {:.2}; famine: {:.2}",
        emp[(n * 0.1) as usize],
        emp[(n * 0.5) as usize],
        w.iter().filter(|x| x.2 > 0.2).count() as f64 / n,
        w.iter().filter(|x| x.3).count() as f64 / n
    );
    w.clear();
}
