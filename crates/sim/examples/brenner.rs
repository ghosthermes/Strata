//! Probe: how the lords' crises end under Brenner's rule (STRATA_TRIANGLES=capital,lords):
//! the balance at each crisis, and how many tighten, give ground or give way.
use strata_sim::society::Mode;
fn main() {
    let mut to = std::collections::BTreeMap::new();
    let (mut endb, mut ages): (Vec<f64>, Vec<f64>) = (vec![], vec![]);
    let mut parts: Vec<[f64; 7]> = vec![];
    let (mut tight, mut ground, mut way, mut bal, mut epochs, mut years) =
        (0, 0, 0, vec![], vec![], 0usize);
    for seed in 1..=16 {
        let mut last: Vec<(Mode, i32)> = vec![];
        let mut lc: Vec<i32> = vec![];
        let mut pb: Vec<(f64, i32)> = vec![];
        strata_sim::simulate_with(seed, 300, |sim, year| {
            if last.len() < sim.regions.len() {
                last.resize(sim.regions.len(), (Mode::Collapsed, -1));
                lc.resize(sim.regions.len(), i32::MIN);
                pb.resize(sim.regions.len(), (0.0, 0));
            }
            for (i, r) in sim.regions.iter().enumerate() {
                if r.mode == Mode::Tributary {
                    years += 1;
                }
                if last[i].0 == Mode::Tributary && r.mode != Mode::Tributary {
                    epochs.push((year - r.mode_since.min(year)) as f64);
                }
                if r.mode == Mode::Tributary && r.pressure.last_crisis != lc[i] && lc[i] != i32::MIN
                {
                    let b = strata_sim::triangles::lords_balance(r, year);
                    bal.push(b);
                    let e = r
                        .exploited()
                        .map(|e| (r.classes[e].org, r.classes[e].clarity))
                        .unwrap_or((0.0, 0.0));
                    let ro = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.0);
                    parts.push([
                        e.0,
                        e.1,
                        r.vanguard(),
                        ro,
                        r.repression(),
                        r.tri.rising,
                        r.unrest,
                    ]);
                    if b < strata_sim::triangles::LORDS_TIGHTEN {
                        tight += 1
                    } else {
                        ground += 1
                    }
                }
                if last[i].0 == Mode::Tributary && r.mode != Mode::Tributary && last[i].1 >= 0 {
                    way += 1;
                    *to.entry(format!(
                        "{:?} at {}",
                        r.mode,
                        if pb[i].1 < 25 { "<25" } else { "25+" }
                    ))
                    .or_insert(0) += 1;
                    endb.push(pb[i].0);
                    ages.push(pb[i].1 as f64);
                }
                last[i] = (r.mode, year);
                pb[i] = (
                    strata_sim::triangles::lords_balance(r, year),
                    year - r.mode_since,
                );
                lc[i] = r.pressure.last_crisis;
            }
        });
    }
    bal.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let q = |p: f64| {
        if bal.is_empty() {
            0.0
        } else {
            bal[((bal.len() - 1) as f64 * p) as usize]
        }
    };
    println!(
        "lords' region-years {years}; tightened {tight}, gave ground {ground}, orders ended {way}"
    );
    for (k, n) in [
        "peasant org",
        "clarity",
        "vanguard",
        "lords' org",
        "repression",
        "rising",
        "unrest",
    ]
    .iter()
    .enumerate()
    {
        let mut v: Vec<f64> = parts.iter().map(|p| p[k]).collect();
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        if !v.is_empty() {
            println!(
                "  {n}: p10 {:.2} p50 {:.2} p90 {:.2}",
                v[v.len() / 10],
                v[v.len() / 2],
                v[v.len() * 9 / 10]
            );
        }
    }
    for (n, v) in [
        ("balance a year before the end", &mut endb),
        ("age of the order at its end", &mut ages),
    ] {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        if !v.is_empty() {
            println!(
                "{n}: p10 {:.2} p50 {:.2} p90 {:.2}",
                v[v.len() / 10],
                v[v.len() / 2],
                v[v.len() * 9 / 10]
            );
        }
    }
    println!("{:?}", to);
    println!(
        "balance at the crises the lords rode: p10 {:.2} p50 {:.2} p90 {:.2}",
        q(0.1),
        q(0.5),
        q(0.9)
    );
}
