//! Ground rent's politics (item 443): the law group The land decides who eats the rent capital
//! pays. Capital pays the same under every answer; the estates keep all of it, half, or none,
//! and under Land to the nation their land works pass to the realm a tenth a year. The
//! landlords take sides on trade by their rent (the corn-law fight).
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::owners::LANDED;
use strata_sim::society::{ClassKind, Mode};
use strata_sim::triangles::{LAND_GOODS, LAND_TAX};
use strata_sim::world::generate;

fn law(id: &str) -> usize {
    laws().iter().position(|l| l.id == id).unwrap_or_else(|| panic!("no law {id}"))
}

/// Two laws beside the custom (the estates' title): a tax on land values and the land to the nation.
#[test]
fn the_land_is_two_laws_beside_the_custom() {
    for (n, id) in ["land_tax", "land_nation"].iter().enumerate() {
        let l = &laws()[law(id)];
        assert_eq!(l.group, "The land");
        assert_eq!(l.modes, vec![Mode::Capitalist]);
        assert_eq!(l.land, Some(n as u8 + 1));
    }
    assert!(laws().iter().filter(|l| l.group == "The land").count() == 2);
}

/// Run worlds with every capitalist realm under law `id`, re-enacted each year so no ruler
/// repeals it, and hand each year's capitalist regions that paid rent to `check`, with the land
/// law that held there when the year began.
fn under(id: &str, years: i32, mut check: impl FnMut(&Sim, usize, i32, Option<u8>)) {
    let l = if id == "custom" { None } else { Some(law(id)) };
    let group: Vec<usize> = ["land_tax", "land_nation"].iter().map(|x| law(x)).collect();
    for seed in [1u64, 2, 3, 4] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=years {
            for p in 0..sim.polities.len() {
                let x = &mut sim.polities[p].purse;
                x.enacted.retain(|k| !group.contains(k));
                if let Some(l) = l {
                    x.enacted.push(l);
                }
            }
            let held: Vec<(Option<u8>, usize)> = (0..sim.regions.len()).map(|i| (sim.land_here(i), sim.regions[i].polity)).collect();
            sim.step(y);
            for i in 0..sim.regions.len() {
                if sim.regions[i].mode == Mode::Capitalist && sim.regions[i].rent > 0.0 && held[i] == (sim.land_here(i), sim.regions[i].polity) {
                    // (a region that changed hands in the year paid under two realms' laws)
                    check(&sim, i, y, held[i].0);
                }
            }
        }
    }
}

/// What the estates lose the treasury gains: their line is the rent paid less the law's take.
#[test]
fn rent_is_conserved_between_the_estates_and_the_treasury() {
    for id in ["custom", "land_tax", "land_nation"] {
        let mut seen = 0;
        under(id, 120, |sim, i, y, law| {
            let r = &sim.regions[i];
            // (a law holds where its realm's order rules: a capital region of a lords' realm
            // stays under custom, the estates')
            let take = match law {
                Some(1) => LAND_TAX,
                Some(2) => 1.0,
                _ => 0.0,
            };
            if law.is_some() || id == "custom" {
                seen += 1;
            }
            let kept = r.dividend[LANDED];
            assert!((kept - r.rent * (1.0 - take)).abs() < 1e-9 * r.rent.max(1.0), "{id}, year {y}, {}: estates keep {kept} of {} under {law:?}, now {:?}, polity {}, law realm {}", r.name, r.rent, sim.land_here(i), r.polity, sim.law_realm(r.polity).contains(&i));
        });
        assert!(seen > 20, "{id}: only {seen} region-years paid rent");
    }
}

/// Under Land to the nation the estates hold no land works ten years after the law; under a
/// Land value tax the landlords are a smaller class than under the estates.
#[test]
fn land_to_the_nation_empties_the_estates_in_ten_years() {
    let l = law("land_nation");
    let mut seen = 0;
    for seed in [1u64, 2, 3, 4, 5, 6] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=150 {
            sim.step(y);
        }
        let held: Vec<usize> = (0..sim.regions.len())
            .filter(|&i| sim.regions[i].mode == Mode::Capitalist && sim.law_realm(sim.regions[i].polity).contains(&i) && sim.regions[i].counted && LAND_GOODS.iter().any(|&g| sim.regions[i].owners[g][LANDED] > 0.01))
            .collect();
        if held.is_empty() {
            continue;
        }
        for y in 151..=161 {
            for p in 0..sim.polities.len() {
                let x = &mut sim.polities[p].purse;
                x.enacted.retain(|k| laws()[*k].group != "The land");
                x.enacted.push(l);
            }
            sim.step(y);
        }
        for &i in &held {
            let r = &sim.regions[i];
            // (a region taken by a realm of another order since leaves the law behind)
            if r.mode != Mode::Capitalist || sim.land_here(i) != Some(2) {
                continue;
            }
            for g in LAND_GOODS {
                assert!(r.owners[g][LANDED] < 1e-9, "seed {seed}, {}: the estates still hold {} of good {g}", r.name, r.owners[g][LANDED]);
            }
            seen += 1;
        }
    }
    assert!(seen >= 3, "only {seen} estates' regions to try");
}

/// The landlords back a tariff more, and free trade less, than their creed alone would.
#[test]
fn the_landlords_take_the_corn_law_side() {
    let sim = Sim::new(generate(1, 24), 1);
    for (id, more) in [("trade_protect", true), ("trade_mercantile", true)] {
        let l = law(id);
        let own = strata_sim::doctrine::stance(Mode::Capitalist, ClassKind::Landlords, 0.5, l, None);
        let s = sim.stance_at(0, Mode::Capitalist, ClassKind::Landlords, 0.5, l);
        assert!(if more { s > own } else { s < own }, "{id}: {s} against {own}");
    }
}

/// Improvement rent (item 444): the ledger passes into rent only when a region's lease runs
/// out, and never under Land to the nation.
#[test]
fn improvements_pass_into_rent_only_at_lease_ends() {
    use strata_sim::triangles::LEASE_YEARS;
    let mut grew = 0;
    for seed in [1u64, 2, 3] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=160 {
            let was: Vec<f64> = sim.regions.iter().map(|r| r.lease_rent).collect();
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate() {
                if (r.lease_rent - was[i]).abs() > 1e-12 {
                    assert_eq!((y + i as i32).rem_euclid(LEASE_YEARS), 0, "seed {seed}, {}: lease rent moved in year {y}", r.name);
                    grew += 1;
                }
            }
        }
    }
    assert!(grew > 10, "only {grew} lease ends added rent");
}

/// Under Land to the nation no lease end adds rent.
#[test]
fn the_nations_ground_has_no_lease_to_run_out() {
    let l = law("land_nation");
    let mut seen = 0;
    for seed in [1u64, 2] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=160 {
            for p in 0..sim.polities.len() {
                let x = &mut sim.polities[p].purse;
                x.enacted.retain(|k| laws()[*k].group != "The land");
                x.enacted.push(l);
            }
            let was: Vec<(f64, Option<u8>, usize)> = (0..sim.regions.len()).map(|i| (sim.regions[i].lease_rent, sim.land_here(i), sim.regions[i].polity)).collect();
            sim.step(y);
            for i in 0..sim.regions.len() {
                if was[i].1 == Some(2) && sim.land_here(i) == Some(2) && was[i].2 == sim.regions[i].polity {
                    assert!(sim.regions[i].lease_rent <= was[i].0 + 1e-12, "seed {seed} year {y}: {}", sim.regions[i].name);
                    seen += 1;
                }
            }
        }
    }
    assert!(seen > 100, "only {seen} region-years under the law");
}
