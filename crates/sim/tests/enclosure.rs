//! Enclosure (item 439): the yearly step keeps its promises. Enclosed never leaves 0 to `MAX`;
//! only lords' land is enclosed further; the Enclosure act races it and the Charter of the
//! commons turns it back; the evicted are counted among the unwaged and every class share still
//! sums to the whole; and past `LANDLORD_ROAD` a lords' crisis that would end with the lords
//! giving ground turns them into landlords.
use strata_sim::enclosure::{LANDLORD_ROAD, MAX, UNWAGED_BASE, UNWAGED_PER};
use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, EventKind, Mode};
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn world(seed: u64) -> Sim {
    Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed)
}

fn decree_everywhere(sim: &mut Sim, id: &str) {
    let all = strata_sim::laws::laws();
    let l = all.iter().position(|x| x.id == id).unwrap();
    let group = all[l].group.clone();
    for p in sim.polities.iter_mut() {
        p.purse.enacted.retain(|&k| all[k].group != group);
        p.purse.enacted.push(l);
    }
}

/// The lords' land enclosed in a world after `years`, with `law` decreed every year (or custom).
fn enclosed_after(seed: u64, years: i32, law: Option<&str>) -> (f64, usize) {
    let mut sim = world(seed);
    // (counted over every lords' region-year: under an act, the most enclosed regions take the
    // landlords' road and leave the lords' count, so the survivors alone would read low)
    let (mut sum, mut n) = (0.0, 0usize);
    for y in 1..=years {
        if let Some(l) = law {
            decree_everywhere(&mut sim, l);
        }
        let was: Vec<(Mode, f64)> = sim.regions.iter().map(|r| (r.mode, r.enclosed)).collect();
        sim.step(y);
        for (i, r) in sim.regions.iter().enumerate() {
            assert!((0.0..=MAX).contains(&r.enclosed), "seed {seed} year {y}: region {i} enclosed {}", r.enclosed);
            assert!(r.tenants <= r.enclosed + 1e-12);
            // only the lords enclose: under any other order the figure never rises (read where the
            // order stood all year: a collapsed region can be remade by its lords, enclosed that
            // harvest and lost to capital before the year is out, seen in seed 2 at year 55; a region can
            // also pass to the lords and back inside one year and end it under the order it began
            // with, seen in seed 1 at year 49: the year's record of a change of order tells of that)
            let turned = sim.events.iter().rev().take_while(|e| e.year == y).any(|e| e.region == Some(i) && e.kind == EventKind::Transition);
            if was[i].0 != Mode::Tributary && r.mode == was[i].0 && !turned {
                assert!(r.enclosed <= was[i].1 + 1e-12, "seed {seed} year {y}: region {i} enclosed under {:?}", r.mode);
            }
            if r.mode == Mode::Tributary && was[i].0 == Mode::Tributary {
                let sum: f64 = r.classes.iter().map(|c| c.share).sum();
                assert!((sum - 1.0).abs() < 1e-6, "seed {seed} year {y}: region {i}'s shares sum to {sum}");
                let u = r.class(ClassKind::Unwaged).map(|c| r.classes[c].share).unwrap_or(0.0);
                let want = UNWAGED_BASE + UNWAGED_PER * (r.enclosed - r.tenants).max(0.0);
                assert!((u - want).abs() < 1e-9, "seed {seed} year {y}: region {i}'s unwaged {u}, enclosure makes {want}");
            }
        }
        for r in sim.regions.iter().filter(|r| r.mode == Mode::Tributary) {
            sum += r.enclosed;
            n += 1;
        }
    }
    (sum / n.max(1) as f64, n)
}

#[test]
fn the_act_races_and_the_charter_turns_it_back() {
    for seed in 1..=2u64 {
        let (custom, n) = enclosed_after(seed, 60, None);
        let (act, _) = enclosed_after(seed, 60, Some("enclosure_act"));
        let (charter, _) = enclosed_after(seed, 60, Some("commons_charter"));
        assert!(n > 0, "seed {seed}: no lords left");
        assert!(act > 2.0 * custom && act > 0.1, "seed {seed}: under the act {act}, under custom {custom}");
        assert!(charter < custom && charter < 0.01, "seed {seed}: under the charter {charter}, under custom {custom}");
    }
}

#[test]
fn enclosed_land_turns_the_lords_landlords() {
    // a lords' region whose balance would have them give ground: enclosed past the road, its
    // crisis ends in landlords and capital
    let mut seen = 0;
    for seed in 1..=4u64 {
        let mut sim = world(seed);
        for y in 1..=40 {
            sim.step(y);
        }
        for i in 0..sim.regions.len() {
            if sim.regions[i].mode != Mode::Tributary {
                continue;
            }
            let (b, end) = sim.lords_end(i, 40);
            if end.is_some() || b < strata_sim::triangles::LORDS_TIGHTEN {
                continue;
            }
            sim.regions[i].enclosed = LANDLORD_ROAD;
            assert_eq!(sim.lords_end(i, 40).1, Some(Some(Mode::Capitalist)), "seed {seed}: region {i}");
            seen += 1;
        }
    }
    assert!(seen > 0, "no lords' region gave ground in four worlds");
}
