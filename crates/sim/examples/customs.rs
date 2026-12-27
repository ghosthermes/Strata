//! What crosses borders, and what the customs houses do to it (item 715).
//! `cargo run --release --example customs`, and again with `STRATA_TARIFFS=off`.
//! For each era: the value that crossed foreign borders as a share of what every realm made, the
//! usual size of a realm's trade balance against what it trades, and the trade laws in force.
use strata_sim::goods::{CALLS, N, NAMES};
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn main() {
    // crossed, made, |balance|, traded, realms, then realms by trade law (free, protection, closed, mercantile) for lords and capital
    let read = |seed: u64| {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        let mut out = vec![([0.0f64; 5], [[0u32; 5]; 2], [0u32; N], 0u32, 0u32); 4];
        for y in 1..=300 {
            sim.step(y);
            if y % 10 != 0 {
                continue;
            }
            let modes: Vec<Mode> = (0..sim.polities.len()).map(|p| if sim.polities[p].alive { sim.polity_mode(p) } else { Mode::Collapsed }).collect();
            let e = &mut out[((y - 1) / 80).min(3) as usize];
            for p in (0..sim.polities.len()).filter(|&p| sim.polities[p].alive) {
                let x = &sim.polities[p].purse;
                let (came, went): (f64, f64) = (x.came.iter().sum(), x.went.iter().sum());
                let made: f64 = sim.regions.iter().filter(|r| r.polity == p).map(|r| (0..N).map(|g| r.market.supply[g] * r.market.price[g]).sum::<f64>() * CALLS as f64).sum();
                e.0[0] += came;
                e.0[1] += made;
                e.0[2] += (came - went).abs();
                e.0[3] += came + went;
                e.0[4] += 1.0;
                if let Some(k) = [Mode::Tributary, Mode::Capitalist].iter().position(|m| *m == modes[p]) {
                    e.1[k][sim.trade_policy(p, &modes).map_or(4, |t| t as usize)] += 1;
                }
                e.3 += sim.accords.iter().filter(|x| x.a == p).count() as u32;
                e.4 += sim.accords.iter().filter(|x| x.a == p && x.forced).count() as u32;
                for g in (0..N).filter(|&g| x.customs[g] > 0) {
                    e.2[g] += 1;
                }
            }
        }
        out
    };
    let worlds: Vec<_> = std::thread::scope(|s| (1..=8u64).map(|w| s.spawn(move || read(w))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
    for (k, era) in ["1-80", "81-160", "161-240", "241-300"].iter().enumerate() {
        let mut f = [0.0; 5];
        let (mut laws, mut goods) = ([[0u32; 5]; 2], [0u32; N]);
        for w in &worlds {
            (0..5).for_each(|i| f[i] += w[k].0[i]);
            (0..5).for_each(|i| (0..2).for_each(|m| laws[m][i] += w[k].1[m][i]));
            (0..N).for_each(|g| goods[g] += w[k].2[g]);
        }
        println!("{era:<8} crosses {:>5.2}% of what is made, balance {:>5.1}% of trade", 100.0 * f[0] / f[1], 100.0 * f[2] / f[3]);
        for (m, name) in ["lords", "capital"].iter().enumerate() {
            println!("         {name:<8} free {:>4}  protection {:>4}  closed {:>4}  mercantile {:>4}  custom {:>4}", laws[m][0], laws[m][1], laws[m][2], laws[m][3], laws[m][4]);
        }
        let (signed, forced) = worlds.iter().fold((0, 0), |x, w| (x.0 + w[k].3, x.1 + w[k].4));
        println!("         agreements a realm {:.2}, of them forced {:.2}", signed as f64 / f[4], forced as f64 / f[4]);
        println!("         duties on {}", (0..N).filter(|&g| goods[g] > 0).map(|g| format!("{} {}", NAMES[g], goods[g])).collect::<Vec<_>>().join(", "));
    }
}
