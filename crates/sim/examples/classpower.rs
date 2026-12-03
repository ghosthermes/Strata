//! Probe: the class-power triangle read materially, organised and conscious ruled against the
//! rulers' organisation and the state's force. cargo run --release --example classpower [worlds]
use std::cell::RefCell;
use strata_sim::society::Mode;

fn q(v: &mut Vec<f64>, p: f64) -> f64 {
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
    let d: RefCell<Vec<Vec<Vec<f64>>>> = RefCell::new(vec![vec![vec![]; 5]; 4]);
    for seed in 1..=worlds {
        strata_sim::simulate_with(seed, 300, |sim, y| {
            let mut d = d.borrow_mut();
            for (i, r) in sim.regions.iter().enumerate() {
                let Some(m) = modes.iter().position(|&m| m == r.mode) else {
                    continue;
                };
                let (ruled, ruling) = if r.mode == Mode::Communal {
                    // under the councils the order is held by the organised, clear producers and
                    // threatened by those who want the market back and by the cadre turned caste
                    (r.reaction() + r.caste(), r.vanguard())
                } else {
                    (
                        r.vanguard(),
                        r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3)
                            * (0.5 + 0.5 * r.repression()),
                    )
                };
                d[m][0].push(ruled);
                d[m][1].push(ruling);
                d[m][2].push(ruled / ruling.max(0.01));
                d[m][3].push(sim.risk(i, y as i32).fall);
                d[m][4].push(r.repression());
            }
        });
    }
    let mut d = d.into_inner();
    let names = ["ruled c*o", "rulers", "ratio", "fall", "repression"];
    for (m, mode) in modes.iter().enumerate() {
        println!("{:?}", mode);
        for k in 0..5 {
            let v = &mut d[m][k];
            println!(
                "  {:<10} p10 {:.2} p50 {:.2} p90 {:.2}",
                names[k],
                q(v, 0.1),
                q(v, 0.5),
                q(v, 0.9)
            );
        }
    }
}
