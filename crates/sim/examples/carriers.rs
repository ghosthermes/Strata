//! What merchants make carrying goods between realms, by order, and who carries (item 719).
//! `cargo run --release --example carriers [worlds] [years]`
use strata_sim::carriers::{monopoly, split};
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let arg = |k: usize, d: i32| std::env::args().nth(k).and_then(|x| x.parse().ok()).unwrap_or(d);
    let (worlds, years) = (arg(1, 4), arg(2, 300));
    let modes = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate];
    let one = |seed: u64| {
        let mut sim = Sim::new(generate(seed, 24), seed);
        // by order: earned, lost, output, region-years, the worst loss; lanes by who has the berths
        let (mut t, mut lanes) = ([[0.0f64; 6]; 4], [0.0f64; 3]);
        for y in 1..=years {
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate() {
                let (Some(m), Some(x)) = (modes.iter().position(|m| *m == r.mode), sim.haul.last.get(i)) else { continue };
                t[m][0] += x.carried;
                t[m][1] += x.lost;
                t[m][5] += x.asked.iter().sum::<f64>();
                t[m][2] += r.output;
                t[m][3] += 1.0;
                t[m][4] = t[m][4].max(x.lost / r.output.max(1.0));
            }
            for (&(a, b, sea), x) in &sim.haul.lanes {
                for (i, got) in [(a, x[0]), (b, x[1])] {
                    if monopoly(sim.regions[i].mode) {
                        let m = modes.iter().position(|m| *m == sim.regions[i].mode).unwrap();
                        t[m][0] += got;
                    }
                }
                let s = split(sim.berths(a, sea), sim.berths(b, sea));
                lanes[if s == 0.5 { 0 } else if s == 0.0 || s == 1.0 { 2 } else { 1 }] += x[0] + x[1];
            }
        }
        (t, lanes)
    };
    let all: Vec<_> = std::thread::scope(|s| (1..=worlds as u64).map(|w| s.spawn(move || one(w))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
    for (k, m) in modes.iter().enumerate() {
        let c = |j: usize| all.iter().map(|x| x.0[k][j]).sum::<f64>();
        println!("{:<12} carried {:>5.2}% of what is made, asked {:>5.2}%, lost {:>5.2}%, worst year {:>5.2}%, {} region-years", m.name(), 100.0 * c(0) / c(2), 100.0 * c(5) / c(2), 100.0 * c(1) / c(2), 100.0 * all.iter().map(|x| x.0[k][4]).fold(0.0, f64::max), c(3));
    }
    let l: Vec<f64> = (0..3).map(|j| all.iter().map(|x| x.1[j]).sum()).collect();
    let sum: f64 = l.iter().sum();
    println!("of the gain, carried evenly {:.0}%, split {:.0}%, by one end alone {:.0}%", 100.0 * l[0] / sum, 100.0 * l[1] / sum, 100.0 * l[2] / sum);
}
