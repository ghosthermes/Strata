//! Item 418: how many people move, why, and where, against the design's targets
//! (https://claude.ai/artifact/1FXBrEhGdvRfSgzNjJ9H6h, "Numbers to calibrate against"):
//! 0.5% to 2% of the world's people a year in peacetime; capital's regions gain people from
//! hungry lords' land beside them over a century; 5% to 10% of a region fought over leaves;
//! outside war no region loses more than 3% of a class in a year.
//! `cargo run --release --example migration` (`MIG_FROM=1 MIG_N=8 MIG_YEARS=300`).
use strata_sim::history::Sim;
use strata_sim::migration::Why;
use strata_sim::society::Mode;
use strata_sim::world::{generate_gen, regions_of, PINNED};

const WHYS: [Why; 5] = [Why::Hunger, Why::Work, Why::Land, Why::Wages, Why::War];
const MODES: [Mode; 5] = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate, Mode::Collapsed];

fn main() {
    let env = |k: &str, d: u64| std::env::var(k).ok().and_then(|x| x.parse().ok()).unwrap_or(d);
    let (from, count, years) = (env("MIG_FROM", 1), env("MIG_N", 8), env("MIG_YEARS", 300) as i32);
    let rows: Vec<_> = std::thread::scope(|s| {
        let hs: Vec<_> = (from..from + count)
            .map(|seed| {
                s.spawn(move || {
                    let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
                    // per decade: people, moved in peace, moved in war, by why; mode-to-mode flows
                    let decades = (years as usize + 9) / 10;
                    let mut d = vec![(0.0f64, 0.0f64, 0.0f64, [0.0f64; 5]); decades];
                    let mut flows = [[0.0f64; 5]; 5];
                    let mut worst = 0.0f64;
                    // capital's regions at the hunger ceiling (the table's 0.9): region-years, net
                    // arrivals over people, and the same for capital's regions below it
                    let mut ceil = [(0.0f64, 0.0f64); 2];
                    let mut ceil_why = [0.0f64; 5];
                    for y in 1..=years {
                        sim.step(y);
                        let k = (y as usize - 1) / 10;
                        let pop: f64 = sim.regions.iter().map(|r| r.pop).sum();
                        d[k].0 += pop / 10.0;
                        for m in &sim.moves {
                            if m.why == Why::War { d[k].2 += m.n } else { d[k].1 += m.n }
                            d[k].3[WHYS.iter().position(|&w| w == m.why).unwrap()] += m.n;
                            let a = MODES.iter().position(|&x| x == sim.regions[m.from].mode).unwrap();
                            let b = MODES.iter().position(|&x| x == sim.regions[m.to].mode).unwrap();
                            flows[a][b] += m.n;
                        }
                        for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist && y > 80) {
                            let c = &mut ceil[if r.deprivation >= 0.9 { 0 } else { 1 }];
                            c.0 += 1.0;
                            c.1 += (r.came - r.went) / r.pop.max(1.0);
                        }
                        for m in sim.moves.iter().filter(|m| y > 80 && sim.regions[m.to].mode == Mode::Capitalist && sim.regions[m.to].deprivation >= 0.9) {
                            ceil_why[WHYS.iter().position(|&w| w == m.why).unwrap()] += m.n / sim.regions[m.to].pop.max(1.0);
                        }
                        for (i, r) in sim.regions.iter().enumerate() {
                            let peace: f64 = sim.moves.iter().filter(|m| m.from == i && m.why != Why::War).map(|m| m.n).sum();
                            if r.pop > 0.0 { worst = worst.max(peace / (r.pop + r.went - r.came).max(1.0)); }
                        }
                    }
                    (seed, d, flows, worst, ceil, ceil_why)
                })
            })
            .collect();
        hs.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let decades = rows[0].1.len();
    println!("share of the world's people moving a year (mean of {} worlds): peace / war; by why (hunger work land wages war)", rows.len());
    for k in 0..decades {
        let (mut peace, mut war, mut why) = (0.0, 0.0, [0.0; 5]);
        for r in &rows {
            let (pop, p, w, ws) = r.1[k];
            peace += p / 10.0 / pop / rows.len() as f64;
            war += w / 10.0 / pop / rows.len() as f64;
            for j in 0..5 { why[j] += ws[j] / 10.0 / pop / rows.len() as f64; }
        }
        if k % 3 == 0 || k + 1 == decades {
            println!("  years {:>3}-{:<3} {:5.2}% {:5.2}%   {}", k * 10 + 1, k * 10 + 10, 100.0 * peace, 100.0 * war, why.iter().map(|x| format!("{:5.2}%", 100.0 * x)).collect::<Vec<_>>().join(" "));
        }
    }
    println!("flows between orders, all years, share of all who moved (row: from, column: to; T C K D X)");
    let mut f = [[0.0; 5]; 5];
    for r in &rows { for a in 0..5 { for b in 0..5 { f[a][b] += r.2[a][b]; } } }
    let all: f64 = f.iter().flatten().sum::<f64>().max(1.0);
    for a in 0..5 {
        println!("  {:<12} {}", format!("{:?}", MODES[a]), (0..5).map(|b| format!("{:6.1}%", 100.0 * f[a][b] / all)).collect::<Vec<_>>().join(" "));
    }
    let mut c = [(0.0, 0.0); 2];
    for r in &rows { for j in 0..2 { c[j].0 += r.4[j].0; c[j].1 += r.4[j].1; } }
    println!("capital's region-years after year 80 at the hunger ceiling: {:.1}%, net arrivals a year {:+.2}% (below it: {:+.2}%)", 100.0 * c[0].0 / (c[0].0 + c[1].0).max(1.0), 100.0 * c[0].1 / c[0].0.max(1.0), 100.0 * c[1].1 / c[1].0.max(1.0));
    let mut cw = [0.0; 5];
    for r in &rows { for j in 0..5 { cw[j] += r.5[j]; } }
    println!("  arrivals there by why (hunger work land wages war), a year: {}", cw.iter().map(|x| format!("{:.2}%", 100.0 * x / c[0].0.max(1.0))).collect::<Vec<_>>().join(" "));
    println!("worst year's peacetime leaving from one region, per world: {}", rows.iter().map(|r| format!("{:.1}%", 100.0 * r.3)).collect::<Vec<_>>().join(" "));
}
