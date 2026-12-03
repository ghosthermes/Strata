//! Ground rent under capital: rent as a share of output and of surplus, by era, over 16 worlds.
use strata_sim::society::Mode;
fn main() {
    let mut rows: Vec<(usize, f64, f64, f64)> = vec![];
    for seed in 1..=16 {
        strata_sim::simulate_with(seed, 300, |sim, year| {
            for r in sim
                .regions
                .iter()
                .filter(|r| r.mode == Mode::Capitalist && r.output > 0.0)
            {
                let rs = r.rent / r.output;
                let landed = r.owned()[strata_sim::owners::LANDED];
                rows.push((
                    (year as usize / 80).min(3),
                    rs,
                    rs / (rs + r.profit_share).max(1e-6),
                    landed,
                ));
            }
        });
    }
    for era in 0..4 {
        let mut a: Vec<f64> = rows.iter().filter(|x| x.0 == era).map(|x| x.1).collect();
        let mut b: Vec<f64> = rows.iter().filter(|x| x.0 == era).map(|x| x.2).collect();
        let mut c: Vec<f64> = rows.iter().filter(|x| x.0 == era).map(|x| x.3).collect();
        for v in [&mut a, &mut b, &mut c] {
            v.sort_by(|x, y| x.partial_cmp(y).unwrap());
        }
        let q = |v: &Vec<f64>, p: f64| {
            if v.is_empty() {
                0.0
            } else {
                v[((v.len() - 1) as f64 * p) as usize]
            }
        };
        println!("era {era}: n {:6}  rent/output p50 {:.3} p90 {:.3}  rent/surplus p50 {:.2} p90 {:.2}  estates' share of plant p50 {:.2}", a.len(), q(&a, 0.5), q(&a, 0.9), q(&b, 0.5), q(&b, 0.9), q(&c, 0.5));
    }
}
