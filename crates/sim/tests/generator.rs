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

/// Generator 4 (0.104.0): the world two thirds larger (Raven's card, 5 December: 60 regions),
/// on a sphere grown with it, and continents grown from old cores rather than cut along plates.
const PINNED_4: [(u64, u64); 4] = [(1, 15430288510615353651), (2, 8305435080304239344), (3, 895605404653286832), (13, 16653306735015463661)];

#[test]
fn generator_4_is_frozen() {
    let got: Vec<(u64, u64)> = PINNED_4.iter().map(|&(s, _)| (s, fingerprint(&generate_gen(s, regions_of(4), 4).unwrap()))).collect();
    for (&(s, want), &(_, have)) in PINNED_4.iter().zip(got.iter()) {
        assert_eq!(have, want, "generator 4 made a different map for seed {s} (all now: {got:?})");
    }
}

#[test]
fn generator_4_keeps_its_promises() {
    for seed in [4u64, 9] {
        let w = generate_gen(seed, regions_of(4), 4).unwrap();
        assert_eq!((w.w, w.h), (660, strata_sim::ground::rows(660)));
        assert!(w.loops());
        assert_eq!(w.regions.len(), 60, "seed {seed}");
        for g in &w.regions {
            assert!(g.tiles > 0, "seed {seed}: region {} is empty", g.id);
            assert_eq!(w.region[g.capital.1 * w.w + g.capital.0], g.id as i32, "seed {seed}: seat of {} outside it", g.id);
        }
        for i in 0..w.w * w.h {
            let land = w.elev[i] > 0.0 && w.ground.as_ref().unwrap().lake[i] < 0;
            assert_eq!(land, w.region[i] >= 0, "seed {seed}: tile {i}");
        }
    }
    // a tile is as many km across as on generator 3's sphere
    assert!((strata_sim::ground::r_km(4) / 660.0 - strata_sim::ground::r_km(3) / 512.0).abs() < 1e-9);
}

/// The share of a world's sea coast within two tiles of a plate's edge. Generators 2 and 3 set
/// the crust by the plate, so the coasts ran along the plates' straight edges and the land came
/// out in slabs and wedges (Raven, 5 December: "the continents right now are very spindly").
fn coast_on_plate_edges(gen: u32, seed: u64) -> f64 {
    let w = generate_gen(seed, regions_of(gen), gen).unwrap();
    let g = w.ground.as_ref().unwrap();
    let nb = strata_sim::ground::neighbours(w.w, w.h);
    let sea = |j: usize| w.elev[j] <= w.sea && g.lake[j] < 0;
    let (mut coast, mut on_edge) = (0usize, 0usize);
    for i in 0..w.w * w.h {
        if sea(i) || g.lake[i] >= 0 || !(0..4).any(|d| sea(nb[8 * i + d] as usize)) {
            continue;
        }
        coast += 1;
        let near = (0..8).any(|d| {
            let j = nb[8 * i + d] as usize;
            g.plate[j] != g.plate[i] || (0..8).any(|e| g.plate[nb[8 * j + e] as usize] != g.plate[i])
        });
        on_edge += near as usize;
    }
    on_edge as f64 / coast.max(1) as f64
}

/// Measured on seeds 1 to 8: generator 3's coasts 24% to 51% on a plate's edge (mean 35%),
/// generator 4's 17% to 24% (mean 21%), though it has more plates and so more edges.
#[test]
fn generator_4_continents_do_not_follow_the_plates() {
    let (mut three, mut four) = (0.0, 0.0);
    for seed in 1..=4u64 {
        let f = coast_on_plate_edges(4, seed);
        assert!(f < 0.28, "seed {seed}: {:.0}% of generator 4's coast lies on a plate's edge", f * 100.0);
        four += f / 4.0;
        three += coast_on_plate_edges(3, seed) / 4.0;
    }
    assert!(four < 0.25 && three > 0.3, "coast on a plate's edge: generator 3 {:.0}%, generator 4 {:.0}%", three * 100.0, four * 100.0);
}

/// Generator 5 (0.132.0, item 467): generator 4 with open sea at the map's four fold points.
const PINNED_5: [(u64, u64); 4] = [(1, 14316499596854218155), (2, 3953649159480878141), (3, 5893611394836419377), (13, 5543885351843777344)];

#[test]
fn generator_5_is_frozen() {
    let got: Vec<(u64, u64)> = PINNED_5.iter().map(|&(s, _)| (s, fingerprint(&generate_gen(s, regions_of(5), 5).unwrap()))).collect();
    for (&(s, want), &(_, have)) in PINNED_5.iter().zip(got.iter()) {
        assert_eq!(have, want, "generator 5 made a different map for seed {s} (all now: {got:?})");
    }
}

/// Generator 6 (item 768, Raven's approval of 22 December): the ground reshaped. Ranges stand in
/// massifs off the plates' edges, the continents are welded, bent, torn and frayed in passes, and
/// the land keeps off the map's four fold points.
#[test]
fn generator_6_keeps_its_promises() {
    let ht = 3f64.sqrt() / 2.0;
    let folds: Vec<[f64; 3]> = [(0.0, 0.0), (1.0, 0.0), (0.5, ht), (1.5, ht)].iter().map(|&(u, v)| strata_sim::ground::to_sphere(u, v)).collect();
    // one-tile spikes in the high ground: a tile that stands over, or under, both its neighbours
    // on one axis by 350 m. Generator 5's combed ranges made 2 to 4% of its high ground such.
    let spikes = |gen: u32, seed: u64| {
        let w = generate_gen(seed, regions_of(gen), gen).unwrap();
        let nb = strata_sim::ground::neighbours(w.w, w.h);
        let (mut high, mut spike) = (0usize, 0usize);
        for i in 0..w.w * w.h {
            let e = w.elev[i] - w.sea;
            if e < 0.15 || w.region[i] < 0 {
                continue;
            }
            high += 1;
            let v = |d: usize| w.elev[nb[8 * i + d] as usize] - w.sea;
            let over = |a: usize, b: usize| (e - v(a) > 0.07 && e - v(b) > 0.07) || (v(a) - e > 0.07 && v(b) - e > 0.07);
            spike += (over(1, 3) || over(0, 2)) as usize;
        }
        spike as f64 / high.max(1) as f64
    };
    for seed in [4u64, 9] {
        let w = generate_gen(seed, regions_of(6), 6).unwrap();
        let g = w.ground.as_ref().unwrap();
        assert_eq!((w.w, w.h), (660, strata_sim::ground::rows(660)));
        assert_eq!(w.regions.len(), 60, "seed {seed}");
        for r in &w.regions {
            assert!(r.tiles > 0, "seed {seed}: region {} is empty", r.id);
            assert_eq!(w.region[r.capital.1 * w.w + r.capital.0], r.id as i32, "seed {seed}: seat of {} outside it", r.id);
        }
        let (mut near, mut near_land) = (0usize, 0usize);
        for i in 0..w.w * w.h {
            let land = w.elev[i] > 0.0 && g.lake[i] < 0;
            assert_eq!(land, w.region[i] >= 0, "seed {seed}: tile {i}");
            let p = strata_sim::ground::tile_point(w.w, w.h, i % w.w, i / w.w);
            if folds.iter().any(|f| ((p[0] - f[0]).powi(2) + (p[1] - f[1]).powi(2) + (p[2] - f[2]).powi(2)).sqrt() < 0.3) {
                near += 1;
                near_land += land as usize;
            }
        }
        assert!((near_land as f64) < 0.01 * near as f64, "seed {seed}: {near_land} of {near} tiles by the folds are land");
        assert!(g.lake_salt.len() >= 20, "seed {seed}: {} lakes", g.lake_salt.len());
        let (six, five) = (spikes(6, seed), spikes(5, seed));
        assert!(six < 0.012 && six < 0.5 * five, "seed {seed}: spikes in the high ground, generator 6 {:.1}%, generator 5 {:.1}%", six * 100.0, five * 100.0);
        let f = coast_on_plate_edges(6, seed);
        assert!(f < 0.28, "seed {seed}: {:.0}% of generator 6's coast lies on a plate's edge", f * 100.0);
    }
}

/// Generator 6 (item 768): frozen from the day it ships, like the five before it.
const PINNED_6: [(u64, u64); 4] = [(1, 3507294809442212045), (2, 16629236755172782068), (3, 14650270732731439834), (13, 266333103738253406)];

#[test]
fn generator_6_is_frozen() {
    let got: Vec<(u64, u64)> = PINNED_6.iter().map(|&(s, _)| (s, fingerprint(&generate_gen(s, regions_of(6), 6).unwrap()))).collect();
    for (&(s, want), &(_, have)) in PINNED_6.iter().zip(got.iter()) {
        assert_eq!(have, want, "generator 6 moved for seed {s}. Shipped generators are frozen: add a new one instead. All: {got:?}");
    }
}
