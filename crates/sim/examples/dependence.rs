//! Who leans on whom, and what comes of it (item 718).
//! `cargo run --release --example dependence`, and again with `STRATA_LEANS=off`.
//! For each era, over eight worlds: the realms that lean on another, the demands made and how
//! many gave way, wars, how the hours of work balance, and who holds the map.
use strata_sim::goods::NAMES;
use strata_sim::history::Sim;
use strata_sim::society::{EventKind, Mode};
use strata_sim::world::{generate_gen, regions_of, PINNED};

#[derive(Default, Clone)]
struct Era {
    realms: u32,
    leaning: u32,
    goods: [u32; 8],
    over_half: u32,
    demands: u32,
    refused: u32,
    embargoes: u32,
    wars: u32,
    hours: Vec<f64>,
    drained: u32,
    fed: u32,
    shelter: u32,
    regions: [u32; 5],
}

fn main() {
    let read = |seed: u64| {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        let mut out = vec![Era::default(); 4];
        let mut seen = 0;
        for y in 1..=300 {
            sim.step(y);
            let e = &mut out[((y - 1) / 80).min(3) as usize];
            for ev in &sim.events[seen..] {
                e.wars += (ev.kind == EventKind::War && ev.text.contains("declared war")) as u32;
                e.demands += (ev.text.contains(": Pressed over") || ev.text.contains("lets nothing cross")) as u32;
                e.refused += ev.text.contains("lets nothing cross") as u32;
            }
            seen = sim.events.len();
            e.embargoes += sim.ties.embargoes.len() as u32;
            if y % 10 != 0 {
                continue;
            }
            for p in (0..sim.polities.len()).filter(|&p| sim.polities[p].alive) {
                e.realms += 1;
                e.leaning += sim.ties.leans.iter().any(|l| l.p == p) as u32;
                if let Some(h) = sim.ties.hours.get(p).filter(|h| **h > 0.0) {
                    e.hours.push(*h);
                    e.drained += (sim.ties.years[p] <= -10) as u32;
                    e.fed += (sim.ties.years[p] >= 10) as u32;
                }
            }
            for l in &sim.ties.leans {
                e.goods[l.g] += 1;
                e.over_half += (l.share >= 0.5) as u32;
            }
            e.shelter += sim.causes.iter().filter(|c| c.kind == strata_sim::causes::Kind::Protection).count() as u32;
            for r in &sim.regions {
                let k = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate].iter().position(|m| *m == r.mode).unwrap_or(4);
                e.regions[k] += 1;
            }
        }
        out
    };
    let mut worlds = vec![];
    for four in [1u64, 5] {
        worlds.extend(std::thread::scope(|s| (four..four + 4).map(|w| s.spawn(move || read(w))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect::<Vec<_>>()));
    }
    for (k, era) in ["1-80", "81-160", "161-240", "241-300"].iter().enumerate() {
        let mut t = Era::default();
        for w in &worlds {
            let e = &w[k];
            t.realms += e.realms;
            t.leaning += e.leaning;
            (0..8).for_each(|g| t.goods[g] += e.goods[g]);
            t.over_half += e.over_half;
            t.demands += e.demands;
            t.refused += e.refused;
            t.embargoes += e.embargoes;
            t.wars += e.wars;
            t.hours.extend(&e.hours);
            t.drained += e.drained;
            t.fed += e.fed;
            t.shelter += e.shelter;
            (0..5).for_each(|m| t.regions[m] += e.regions[m]);
        }
        t.hours.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let q = |x: f64| t.hours.get((x * t.hours.len() as f64) as usize).copied().unwrap_or(0.0);
        let of = |x: u32| 100.0 * x as f64 / t.realms.max(1) as f64;
        let all: u32 = t.regions.iter().sum();
        println!("{era:<8} leaning {:.0}% of realms ({}; {} over half), {} demands ({} refused), {} embargo years, {} wars", of(t.leaning), (0..8).filter(|&g| t.goods[g] > 0).map(|g| format!("{} {}", NAMES[g], t.goods[g])).collect::<Vec<_>>().join(", "), t.over_half, t.demands, t.refused, t.embargoes, t.wars);
        println!("         hours back per 100: a tenth under {:.0}, a quarter {:.0}, half {:.0}, three quarters {:.0}, nine tenths {:.0}; drained ten years {:.0}%, fed {:.0}%; shelter causes {}", q(0.1), q(0.25), q(0.5), q(0.75), q(0.9), of(t.drained), of(t.fed), t.shelter);
        println!("         map: lords {:.0}% capital {:.0}% councils {:.0}% directorate {:.0}% none {:.0}%", 100.0 * t.regions[0] as f64 / all as f64, 100.0 * t.regions[1] as f64 / all as f64, 100.0 * t.regions[2] as f64 / all as f64, 100.0 * t.regions[3] as f64 / all as f64, 100.0 * t.regions[4] as f64 / all as f64);
    }
}
