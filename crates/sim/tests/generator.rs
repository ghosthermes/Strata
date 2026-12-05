//! Item 285: a generator that has shipped is frozen, so an old save can rebuild its own map.
//! If this test fails, the generator changed. Do not re-pin it: put the change in a new
//! generator under the next number (world::GEN), and keep the old one callable.

use strata_sim::world::{fingerprint, generate, generate_gen, regions_of, GEN, PINNED};

const PINNED_1: [(u64, u64); 4] = [(1, 10314434509797841282), (2, 11804071308952307876), (3, 5185204244666124075), (13, 2115701641634132098)];

#[test]
fn generator_1_is_frozen() {
    let got: Vec<(u64, u64)> = PINNED_1.iter().map(|&(s, _)| (s, fingerprint(&generate_gen(s, 24, 1).unwrap()))).collect();
    for (&(s, want), &(_, have)) in PINNED_1.iter().zip(got.iter()) {
        assert_eq!(have, want, "generator 1 made a different map for seed {s} (all now: {got:?})");
    }
}

#[test]
fn the_current_generator_is_the_newest_and_old_ones_stay() {
    for g in 1..=GEN {
        assert!(generate_gen(5, 24, g).is_some(), "generator {g} is no longer callable");
    }
    assert!(generate_gen(5, 24, GEN + 1).is_none());
    assert!(PINNED <= GEN);
    // (the tests' worlds: a generator's own region count, whatever count the caller names)
    assert_eq!(fingerprint(&generate(5, 24)), fingerprint(&generate_gen(5, regions_of(PINNED), PINNED).unwrap()));
}

/// Generator 2 (the Ground, M8): frozen once shipped, as generator 1 is.
const PINNED_2: [(u64, u64); 4] = [(1, 13086933532319529118), (2, 312363808027821387), (3, 15163672286221157072), (13, 11733699992016772668)];

#[test]
fn generator_2_is_frozen() {
    let got: Vec<(u64, u64)> = PINNED_2.iter().map(|&(s, _)| (s, fingerprint(&generate_gen(s, regions_of(2), 2).unwrap()))).collect();
    for (&(s, want), &(_, have)) in PINNED_2.iter().zip(got.iter()) {
        assert_eq!(have, want, "generator 2 made a different map for seed {s} (all now: {got:?})");
    }
}

/// Generator 3 (0.99.0, item 410): generator 2 with the rain's spread brought near the Earth's.
const PINNED_3: [(u64, u64); 4] = [(1, 5724497728697979091), (2, 10065530233513449951), (3, 6625474177820223964), (13, 12952816940499728628)];

#[test]
fn generator_3_is_frozen() {
    let got: Vec<(u64, u64)> = PINNED_3.iter().map(|&(s, _)| (s, fingerprint(&generate_gen(s, regions_of(3), 3).unwrap()))).collect();
    for (&(s, want), &(_, have)) in PINNED_3.iter().zip(got.iter()) {
        assert_eq!(have, want, "generator 3 made a different map for seed {s} (all now: {got:?})");
    }
}

/// Generator 3's rain, measured on land: the median near 620 mm as before, under one tile in a
/// hundred at 5,000 mm or more (generator 2: one in six at its ceiling), the wettest tenth under
/// 2,500 mm, and deserts still there.
#[test]
fn generator_3_rains_like_a_planet() {
    for seed in [4u64, 9] {
        let w = generate_gen(seed, regions_of(3), 3).unwrap();
        let g = w.ground.as_ref().unwrap();
        let mut r: Vec<f32> = (0..g.rain_mm.len()).filter(|&i| w.elev[i] > 0.0).map(|i| g.rain_mm[i]).collect();
        r.sort_by(|a, b| a.total_cmp(b));
        let q = |f: f64| r[((r.len() - 1) as f64 * f) as usize];
        let wet = r.iter().filter(|&&x| x >= 5000.0).count() as f64 / r.len() as f64;
        assert!((500.0..760.0).contains(&q(0.5)), "seed {seed}: median {}", q(0.5));
        assert!(wet < 0.01, "seed {seed}: {:.1}% at 5,000 mm or more", 100.0 * wet);
        assert!(q(0.9) < 2500.0, "seed {seed}: wettest tenth from {}", q(0.9));
        assert!(q(0.1) < 120.0, "seed {seed}: driest tenth up to {}", q(0.1));
    }
}

/// What generator 2 promises the engine: the size, the regions asked for, every region with land
/// and a seat on it, every land tile in a region, and the seams joined.
#[test]
fn generator_2_keeps_its_promises() {
    for (seed, gen) in [(4u64, 2u32), (9, 2), (4, 3), (9, 3)] {
        let w = generate_gen(seed, regions_of(gen), gen).unwrap();
        assert_eq!((w.w, w.h), (512, 222));
        assert!(w.loops());
        assert_eq!(w.regions.len(), 36, "seed {seed}");
        for g in &w.regions {
            assert!(g.tiles > 0, "seed {seed}: region {} is empty", g.id);
            assert_eq!(w.region[g.capital.1 * w.w + g.capital.0], g.id as i32, "seed {seed}: seat of {} outside it", g.id);
        }
        for i in 0..w.w * w.h {
            let land = w.elev[i] > 0.0 && w.ground.as_ref().unwrap().lake[i] < 0;
            assert_eq!(land, w.region[i] >= 0, "seed {seed}: tile {i}");
        }
    }
}
