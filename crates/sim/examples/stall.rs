//! Probe: why capital's tools a head stall (item 40): late capital regions' figures.
use strata_sim::society::Mode;
fn main() {
    let mut n = 0.0;
    let mut acc = [0.0f64; 9];
    for seed in 1..=12u64 {
        strata_sim::simulate_with(seed, 240, |sim, y| {
            for r in sim
                .regions
                .iter()
                .filter(|r| r.mode == Mode::Capitalist && y - r.mode_since >= 50)
            {
                n += 1.0;
                let v = [
                    r.tools,
                    r.profit_share,
                    r.w,
                    r.v,
                    r.pressure.overhang,
                    r.prod,
                    r.owned()[0],
                    r.book,
                    r.output / r.pop.max(1.0),
                ];
                for k in 0..9 {
                    acc[k] += v[k];
                }
            }
        });
    }
    let names = [
        "tools",
        "pi",
        "w",
        "v",
        "overhang",
        "prod",
        "state owns",
        "book",
        "y a head",
    ];
    for k in 0..9 {
        println!("{:<11} {:.3}", names[k], acc[k] / n);
    }
    println!("region-years {n}");
}
