//! Probe (item 216): what pins late capital regions at the ceiling of hunger. Late capital
//! region-years split by deprivation >= 0.9 against the rest.
use strata_sim::society::{ClassKind, Mode};
fn main() {
    let names = [
        "deprivation",
        "v (employed)",
        "w",
        "unwaged share",
        "unwaged inc",
        "prole inc",
        "enough",
        "famine",
        "short grain",
        "short fuel",
        "y a head",
        "overhang",
        "years in order",
        "region pop",
        "tools", "prod", "land", "struck", "plant mean", "enough/y"];
    let mut acc = [[0.0f64; 20]; 2];
    let mut n = [0.0f64; 2];
    let mut runs: Vec<u32> = vec![];
    let from: u64 = std::env::var("FROM")
        .ok()
        .and_then(|x| x.parse().ok())
        .unwrap_or(1);
    for seed in from..from + 16 {
        let mut streak = std::collections::HashMap::<usize, u32>::new();
        strata_sim::simulate_with(seed, 300, |sim, y| {
            if y < 160 {
                return;
            }
            for (i, r) in sim.regions.iter().enumerate() {
                if r.mode != Mode::Capitalist || r.pop < 1.0 {
                    continue;
                }
                let k = if r.deprivation >= 0.9 { 1 } else { 0 };
                let e = streak.entry(i).or_insert(0);
                if k == 1 {
                    *e += 1
                } else if *e > 0 {
                    runs.push(*e);
                    *e = 0
                }
                n[k] += 1.0;
                let inc = |c: ClassKind| r.class(c).map(|x| r.classes[x].income).unwrap_or(0.0);
                let sh = |c: ClassKind| r.class(c).map(|x| r.classes[x].share).unwrap_or(0.0);
                let v = [
                    r.deprivation,
                    r.v,
                    r.w,
                    sh(ClassKind::Unwaged),
                    inc(ClassKind::Unwaged),
                    inc(ClassKind::Proletariat),
                    r.enough(),
                    if r.famine { 1.0 } else { 0.0 },
                    r.market.shortage[strata_sim::goods::GRAIN],
                    r.market.shortage[strata_sim::goods::FUEL],
                    r.output / r.pop.max(1.0),
                    r.pressure.overhang,
                    (y - r.mode_since) as f64,
                    r.pop,
                    r.tools, r.prod, (r.capacity * r.fert / r.pop.max(1.0)), r.struck, r.plant_mean(), r.enough() / (r.output / r.pop.max(1.0)),
                ];
                for j in 0..20 {
                    acc[k][j] += v[j];
                }
            }
        });
    }
    println!("{:<15} {:>9} {:>9}", "", "rest", "pinned");
    for j in 0..20 {
        println!(
            "{:<15} {:>9.3} {:>9.3}",
            names[j],
            acc[0][j] / n[0].max(1.0),
            acc[1][j] / n[1].max(1.0)
        );
    }
    println!(
        "region-years {} / {} ({:.1}% pinned)",
        n[0],
        n[1],
        100.0 * n[1] / (n[0] + n[1])
    );
    runs.sort();
    if !runs.is_empty() {
        println!(
            "pinned stretches: {} , median {} years, longest {}",
            runs.len(),
            runs[runs.len() / 2],
            runs[runs.len() - 1]
        );
    }
}
