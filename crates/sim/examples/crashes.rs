//! Item 204: how capital's crashes fall across a realm. Over unplayed worlds, every year a
//! capitalist province's crisis breaks (`pressure.last_crisis` moves) is read against the other
//! crises in the same realm: how many follow another in the realm one to three years before
//! (a string of provincial crises), how many fall in the same year as another (one slump), and
//! crisis years per realm-century. `cargo run --release --example crashes [worlds] [years]`.
use std::collections::BTreeMap;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let n: u64 = std::env::args().nth(1).and_then(|x| x.parse().ok()).unwrap_or(12);
    let end: i32 = std::env::args().nth(2).and_then(|x| x.parse().ok()).unwrap_or(300);
    let (mut crises, mut after, mut together, mut realm_years, mut slump_years) = (0usize, 0usize, 0usize, 0usize, 0usize);
    for seed in 1..=n {
        let mut sim = Sim::new(generate(seed, 24), seed);
        // polity -> years a crisis broke in one of its capitalist provinces (with how many)
        let mut by: BTreeMap<usize, BTreeMap<i32, usize>> = BTreeMap::new();
        for y in 1..=end {
            let before: Vec<i32> = sim.regions.iter().map(|r| r.pressure.last_crisis).collect();
            sim.step(y);
            let mut realms = std::collections::BTreeSet::new();
            for (i, r) in sim.regions.iter().enumerate() {
                if r.mode == Mode::Capitalist {
                    realms.insert(r.polity);
                    if r.pressure.last_crisis != before[i] && r.pressure.last_crisis == y {
                        *by.entry(r.polity).or_default().entry(y).or_default() += 1;
                    }
                }
            }
            realm_years += realms.len();
        }
        for years in by.values() {
            slump_years += years.len();
            for (&y, &k) in years {
                crises += k;
                together += k.saturating_sub(1);
                // the first crisis of a year that follows another of the realm's in 1 to 3 years
                if (1..=3).any(|d| years.contains_key(&(y - d))) {
                    after += 1;
                }
            }
        }
    }
    println!("capitalist provinces' crises {crises}; years with one or more, by realm: {slump_years}");
    println!("crisis years that follow another in the same realm within 3 years: {after} ({:.0}%)", 100.0 * after as f64 / slump_years.max(1) as f64);
    println!("crises that fell in the same year as another of the realm's: {together} ({:.0}%)", 100.0 * together as f64 / crises.max(1) as f64);
    println!("crisis years per realm-century under capital: {:.1}", 100.0 * slump_years as f64 / realm_years.max(1) as f64);
}
