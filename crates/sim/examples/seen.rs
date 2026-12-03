//! Item 243: can a cause reach a rising in the player's realm before she has seen its petition?
//! Seats the largest realm of each order at year 80 and 160 in sixteen worlds, answers
//! nothing for twenty years, looks at the realm every month, and for every rising there
//! reports how long it stood as a petition and as a strike while the realm held it, and
//! whether its movement had a petition on show first.
//! `cargo run --release --example seen`
use std::collections::BTreeMap;
use strata_sim::{history::Sim, society::Mode, world::generate};

#[derive(Default, Clone)]
struct Seen {
    pet: i32,
    strike: i32,
    first: Option<(i32, usize)>,
}

fn main() {
    for start in [80, 160] {
        // per order: (risings, of them with no petition month seen, petition months, strike months, months since seat)
        let mut by: BTreeMap<String, (usize, usize, Vec<i32>, Vec<i32>, Vec<i32>, usize)> =
            Default::default();
        let mut worst: Vec<String> = vec![];
        for seed in 1..=16u64 {
            for mode in [
                Mode::Tributary,
                Mode::Capitalist,
                Mode::Communal,
                Mode::Directorate,
            ] {
                let mut sim = Sim::new(generate(seed, 24), seed);
                for y in 1..=start {
                    sim.step(y);
                }
                let mut best: Option<(usize, usize)> = None;
                for p in 0..sim.polities.len() {
                    if !sim.polities[p].alive
                        || sim.regions[sim.polities[p].capital_region].mode != mode
                    {
                        continue;
                    }
                    let n = sim
                        .regions
                        .iter()
                        .filter(|r| r.polity == p && r.mode == mode)
                        .count();
                    if n >= 3 && best.map(|b| n > b.1).unwrap_or(true) {
                        best = Some((p, n));
                    }
                }
                let Some((p, _)) = best else { continue };
                sim.take_seat(sim.polities[p].capital_region, start + 1);
                let mut seen: BTreeMap<u32, Seen> = Default::default();
                let mut last: BTreeMap<u32, usize> = Default::default();
                // movements (kind) with a petition on show in the realm, month first seen
                let mut body_pet: BTreeMap<String, i32> = Default::default();
                let e = by.entry(format!("{:?}", mode)).or_default();
                e.5 += 1;
                'run: for k in 0..20 {
                    let y = start + 1 + k;
                    for m in 0..strata_sim::goods::MONTHS {
                        sim.month(y, m);
                        if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                            break 'run;
                        }
                        let t = k * 12 + m as i32;
                        let realm = sim.realm();
                        for c in sim.causes.iter().filter(|c| realm.contains(&c.region)) {
                            let s = seen.entry(c.id).or_default();
                            if s.first.is_none() {
                                s.first = Some((t, c.rung));
                            }
                            let was = last.insert(c.id, c.rung).unwrap_or(c.rung);
                            if c.rung == 0 {
                                body_pet.entry(format!("{:?}", c.kind)).or_insert(t);
                            }
                            if c.rung < was {
                                s.pet = 0;
                                s.strike = 0;
                            }
                            match c.rung {
                                0 => s.pet += 1,
                                1 => s.strike += 1,
                                _ => {}
                            }
                            if c.rung == 2 && was < 2 {
                                e.0 += 1;
                                let body = body_pet
                                    .get(&format!("{:?}", c.kind))
                                    .map(|&b| t - b)
                                    .unwrap_or(-1);
                                if s.pet == 0 {
                                    e.1 += 1;
                                }
                                e.2.push(s.pet);
                                e.3.push(s.strike);
                                e.4.push(t);
                                if s.pet < 3 || s.strike < 6 {
                                    worst.push(format!("seed {seed} {mode:?} month {t}: {} rose after {} months a petition, {} a strike here (first seen month {} at rung {}; its movement's first petition {} months before)", c.name, s.pet, s.strike, s.first.unwrap().0, s.first.unwrap().1, body));
                                }
                            }
                        }
                    }
                }
            }
        }
        for (m, (n, none, pet, strike, at, seats)) in by {
            let med = |v: &Vec<i32>| {
                let mut v = v.clone();
                v.sort();
                v.get(v.len() / 2).copied().unwrap_or(-1)
            };
            let min = |v: &Vec<i32>| v.iter().min().copied().unwrap_or(-1);
            println!("start {start} {m:12} seats {seats:2} | risings {n:3}, {none} with no petition month seen | months a petition median {} min {} | a strike median {} min {} | first rising after month {}",
                med(&pet), min(&pet), med(&strike), min(&strike), min(&at));
        }
        for w in worst.iter().take(12) {
            println!("  {w}");
        }
        println!(
            "  ({} risings with under 3 months a petition or under 6 a strike)",
            worst.len()
        );
    }
}
