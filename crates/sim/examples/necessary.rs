//! Probe: what "enough" is against the exploited class's income, the needs basket and output a head.
//! cargo run --release --example necessary [worlds]
use std::cell::RefCell;
use strata_sim::society::Mode;

fn q(v: &mut Vec<f64>, p: f64) -> f64 {
    if v.is_empty() {
        return 0.0;
    }
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    v[((v.len() - 1) as f64 * p) as usize]
}

fn main() {
    let worlds: u64 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(16);
    let modes = [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Directorate,
        Mode::Communal,
    ];
    // per mode: enough/ex income, ex income/living cost, output a head, living cost, dep, enough
    let data: RefCell<Vec<Vec<Vec<f64>>>> = RefCell::new(vec![vec![vec![]; 9]; 4]);
    for seed in 1..=worlds {
        strata_sim::simulate_with(seed, 300, |sim, _| {
            let mut d = data.borrow_mut();
            for r in sim.regions.iter() {
                let Some(m) = modes.iter().position(|&m| m == r.mode) else {
                    continue;
                };
                let Some(e) = r.exploited() else { continue };
                let inc = r.classes[e].income;
                let lc = r.market.living_cost.max(0.05);
                d[m][0].push(r.enough() / inc.max(0.01));
                d[m][1].push(inc / lc);
                d[m][2].push(r.output / r.pop.max(1.0));
                d[m][3].push(lc);
                d[m][4].push(r.deprivation);
                d[m][5].push(r.enough());
                d[m][6].push(r.necessary());
                let nu = if strata_sim::triangles::marx_accumulation() {
                    strata_sim::triangles::capital_output_of(r)
                } else {
                    3.0
                };
                d[m][7].push(r.profit_share);
                d[m][6].pop();
                d[m][6].push(r.book);
                d[m][8].push(
                    if r.profit_share < strata_sim::triangles::profit_floor(nu) {
                        1.0
                    } else {
                        0.0
                    },
                );
            }
        });
    }
    let mut d = data.into_inner();
    let means: Vec<f64> = (0..4)
        .map(|m| {
            let v = &d[m][8];
            v.iter().sum::<f64>() / v.len().max(1) as f64
        })
        .collect();
    {
        let v = &d[1][6];
        let n = v.iter().filter(|&&b| b < 0.999).count();
        let lo = v.iter().cloned().fold(1.0, f64::min);
        println!(
            "capital years with book written down: {:.3}, lowest {:.2}",
            n as f64 / v.len() as f64,
            lo
        );
    }
    println!("share of years below the replacement floor: {:?}", means);
    let names = [
        "enough/inc",
        "real inc",
        "out/head",
        "living",
        "dep",
        "enough",
        "book",
        "profit",
        "below floor",
    ];
    for (m, mode) in modes.iter().enumerate() {
        println!("{:?} (n={})", mode, d[m][0].len());
        for k in 0..9 {
            let v = &mut d[m][k];
            println!(
                "  {:<10} p10 {:.3}  p50 {:.3}  p90 {:.3}",
                names[k],
                q(v, 0.1),
                q(v, 0.5),
                q(v, 0.9)
            );
        }
    }
}
