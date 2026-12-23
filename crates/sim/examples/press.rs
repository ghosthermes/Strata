//! What the rulers nobody plays do with the pace of work and wage pressure (item 512, slice 3),
//! over eight worlds, years 60 to 200. Run with `STRATA_PRESS=on` for the world with it; without, the rulers stay at rest.
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let (mut n, mut pace, mut sq, mut pressing, mut pi, mut v, mut hungry, mut crises, mut tools, mut squeeze) = (0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    let mut all = 0.0;
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
            if y < 60 {
                continue;
            }
            all += sim.regions.len() as f64;
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist) {
                n += 1.0;
                pace += r.pace;
                sq += r.squeeze;
                if r.pace > 1.0 + 1e-9 || r.squeeze > 1e-9 { pressing += 1.0; }
                pi += r.profit_share;
                v += r.v;
                hungry += r.deprivation;
                tools += r.tools;
                squeeze += strata_sim::triangles::profit_squeeze(r);
                if r.pressure.last_crisis == y { crises += 1.0; }
            }
        }
    }
    println!(
        "capitalist region-years {n:.0} ({:.0}% of all) | pace {:.3} wage pressure {:.3} pressing {:.0}% | profit share {:.3} squeeze {:.2} | employed {:.3} | deprivation {:.3} | tools {:.1} | crises a century {:.1}",
        100.0 * n / all, pace / n, sq / n, 100.0 * pressing / n, pi / n, squeeze / n, v / n, hungry / n, tools / n, 100.0 * crises / n
    );
}
