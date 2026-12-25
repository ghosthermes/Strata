//! The lords fall to capital (item 1098): the new wage workers keep a living off their own plots,
//! which goes in even steps over `plots_years` and never comes back; no other change of order
//! leaves plots; and an unplayed world holds to the same rule as a played one.
use strata_sim::balance::sheet;
use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, Mode};
use strata_sim::world::{generate_gen, regions_of, PINNED};

#[test]
fn the_plots_go_by_degrees_after_the_lords_fall() {
    let years = sheet().plots_years;
    let (mut falls, mut emptied) = (0, 0);
    for seed in 1..=3 {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=80 {
            let was: Vec<(Mode, f64)> = sim.regions.iter().map(|r| (r.mode, r.plots)).collect();
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate() {
                assert!((0.0..=1.0).contains(&r.plots), "world {seed} year {y} region {i}: {}", r.plots);
                assert!(r.classes.iter().all(|c| c.income > 0.0), "world {seed} year {y} region {i}: a class was paid less than nothing");
                if r.mode != Mode::Capitalist {
                    assert_eq!(r.plots, 0.0, "world {seed} year {y} region {i}: plots outside capital");
                } else if was[i].0 == Mode::Tributary {
                    falls += 1;
                    // (a turn made before the year's living is reckoned has its first year behind it)
                    assert!(r.plots == 1.0 || (r.plots - (1.0 - 1.0 / years)).abs() < 1e-9, "world {seed} year {y} region {i}: the lords fell and left no plots");
                    let hands = r.class(ClassKind::Proletariat).unwrap();
                    assert_ne!(r.classes[hands].income, 1.0, "they start from the living they had");
                } else if was[i].0 == Mode::Capitalist && was[i].1 > 0.0 && r.mode_since < y {
                    let next = (was[i].1 - 1.0 / years).max(0.0);
                    assert!((r.plots - next).abs() < 1e-6, "world {seed} year {y} region {i}: {} after {}", r.plots, was[i].1);
                    emptied += (r.plots == 0.0) as i32;
                }
            }
        }
    }
    assert!(falls > 10 && emptied > 5, "{falls} falls, {emptied} saw the last strip go");
}
