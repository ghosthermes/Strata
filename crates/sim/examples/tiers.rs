//! Tiers of government (item 930): the share kept at home and who holds the offices, by order,
//! over sixteen unplayed worlds read every ten years from 20 to 240.
//! `cargo run --release --example tiers`
use std::collections::BTreeMap;
use strata_sim::{history::Sim, tiers::Stand, world::generate};

#[derive(Default)]
struct Row {
    kept: Vec<f64>,
    provinces: Vec<f64>,
    moved: Vec<f64>,
    /// holders by stand (rulers, others, ruled): of the local bodies, of the provinces
    local: [usize; 3],
    province: [usize; 3],
}

fn main() {
    let next = std::sync::atomic::AtomicU64::new(1);
    let all = std::sync::Mutex::new(BTreeMap::<String, Row>::new());
    std::thread::scope(|s| {
        for _ in 0..std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4) {
            s.spawn(|| loop {
                let seed = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                if seed > 16 {
                    break;
                }
                let mut sim = Sim::new(generate(seed, 24), seed);
                let mut was = vec![0.0; sim.regions.len()];
                for y in 1..=240 {
                    sim.step(y);
                    if y < 20 || y % 10 != 0 {
                        continue;
                    }
                    let mut all = all.lock().unwrap();
                    for i in 0..sim.regions.len() {
                        let Some(t) = sim.tiers(i) else {
                            was[i] = 0.0;
                            continue;
                        };
                        let row = all.entry(format!("{:?}", sim.regions[i].mode)).or_default();
                        let place = |s: Stand| s as usize;
                        row.kept.push(t.kept);
                        row.local[place(t.local.stand)] += 1;
                        if let Some(p) = t.province {
                            row.provinces.push(t.kept);
                            row.province[place(p.stand)] += 1;
                        }
                        if was[i] > 0.0 {
                            row.moved.push((t.kept - was[i]).abs());
                        }
                        was[i] = t.kept;
                    }
                }
            });
        }
    });
    let spread = |v: &mut Vec<f64>| {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let at = |q: f64| v.get(((v.len() as f64 - 1.0) * q) as usize).copied().unwrap_or(0.0) * 100.0;
        format!("{:>5.0}{:>5.0}{:>5.0}", at(0.05), at(0.5), at(0.95))
    };
    println!("percent of the take kept (5th, median, 95th); holders in percent: rulers, others, ruled");
    println!("{:<12}{:>8}  {:<16}{:<16}{:<16}{:<16}{:<16}", "order", "read", "kept", "in provinces", "moved in ten y", "local bodies", "provinces");
    for (m, r) in all.into_inner().unwrap().iter_mut() {
        let n = r.kept.len();
        let of = |h: [usize; 3]| h.iter().map(|&x| format!("{:>5.1}", 100.0 * x as f64 / h.iter().sum::<usize>().max(1) as f64)).collect::<String>();
        println!("{m:<12}{n:>8}  {:<16}{:<16}{:<16}{:<16}{:<16}", spread(&mut r.kept), spread(&mut r.provinces), spread(&mut r.moved), of(r.local), of(r.province));
    }
}
