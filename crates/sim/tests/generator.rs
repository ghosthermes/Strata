//! Item 285: a generator that has shipped is frozen, so an old save can rebuild its own map.
//! If this test fails, the generator changed. Do not re-pin it: put the change in a new
//! generator under the next number (world::GEN), and keep the old one callable.

use strata_sim::world::{fingerprint, generate, generate_gen, GEN};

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
    assert_eq!(fingerprint(&generate(5, 24)), fingerprint(&generate_gen(5, 24, GEN).unwrap()));
}
