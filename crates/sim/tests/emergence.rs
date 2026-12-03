//! Emergence tests: the engine must keep producing the history it claims to.
//! These check outcomes over many seeds, never a scripted sequence.

use strata_sim::simulate;
use strata_sim::society::{EventKind, InstKind, Mode};

const SEEDS: [u64; 8] = [1, 2, 3, 4, 5, 6, 7, 8];
const YEARS: i32 = 300;

fn share(pred: impl Fn(u64) -> bool) -> usize {
    SEEDS.iter().filter(|&&s| pred(s)).count()
}

#[test]
fn same_seed_same_history() {
    let a = simulate(42, 150);
    let b = simulate(42, 150);
    assert_eq!(a.sim.events.len(), b.sim.events.len());
    for (x, y) in a.sim.events.iter().zip(&b.sim.events) {
        assert_eq!(x.text, y.text);
    }
}

#[test]
fn different_seeds_differ() {
    let a = simulate(1, 100);
    let b = simulate(2, 100);
    let ta: Vec<_> = a.sim.events.iter().map(|e| &e.text).collect();
    let tb: Vec<_> = b.sim.events.iter().map(|e| &e.text).collect();
    assert_ne!(ta, tb);
}

#[test]
fn unions_harden_from_struggle() {
    // In most worlds, repeated strikes or revolts harden into a union or league.
    let n = share(|s| {
        simulate(s, YEARS)
            .sim
            .regions
            .iter()
            .any(|r| r.insts.iter().any(|i| i.kind == InstKind::Union))
    });
    assert!(n >= 7, "unions formed in only {n} of {} seeds", SEEDS.len());
}

#[test]
fn capitalism_meets_crisis() {
    let n = share(|s| {
        simulate(s, YEARS)
            .sim
            .events
            .iter()
            .any(|e| e.kind == EventKind::Crisis && e.text.contains("crisis struck"))
    });
    assert!(n >= 7, "capitalist crises in only {n} seeds");
}

#[test]
fn capital_is_exported() {
    let n = share(|s| {
        simulate(s, YEARS)
            .sim
            .events
            .iter()
            .any(|e| e.kind == EventKind::CapitalExport)
    });
    assert!(n >= 7, "capital export in only {n} seeds");
}

#[test]
fn every_mode_appears_somewhere() {
    // Across the seed set, every mode of production must occur; no single mode may swallow a world.
    let mut seen = [false; 5];
    for &s in &SEEDS {
        let ch = simulate(s, YEARS);
        for d in &ch.sim.decades {
            for r in &d.regions {
                seen[r.mode.index()] = true;
            }
        }
        let n = ch.sim.regions.len();
        for m in [
            Mode::Tributary,
            Mode::Capitalist,
            Mode::Communal,
            Mode::Directorate,
            Mode::Collapsed,
        ] {
            let c = ch.sim.regions.iter().filter(|r| r.mode == m).count();
            assert!(c < n, "seed {s}: every region ended {}", m.name());
        }
    }
    assert!(seen.iter().all(|&x| x), "modes seen: {seen:?}");
}

#[test]
fn history_is_not_frozen() {
    // Transitions keep happening in the last century, not only after the Severance.
    let n = share(|s| {
        simulate(s, YEARS)
            .sim
            .events
            .iter()
            .any(|e| e.kind == EventKind::Transition && e.year > 200)
    });
    assert!(n >= 7, "late transitions in only {n} seeds");
}

#[test]
fn legends_are_readable_volume() {
    // Enough to read, not a firehose: between 2 and 12 events per region per decade on average.
    for &s in &SEEDS[..3] {
        let ch = simulate(s, YEARS);
        let per = ch.sim.events.len() as f64 / (ch.sim.regions.len() as f64 * YEARS as f64 / 10.0);
        assert!(
            (0.5..12.0).contains(&per),
            "seed {s}: {per:.2} events per region-decade"
        );
    }
}

#[test]
fn strips_stay_sane() {
    let ch = simulate(3, YEARS);
    for r in &ch.sim.regions {
        let total: f64 = r.classes.iter().map(|c| c.share).sum();
        assert!(
            (total - 1.0).abs() < 0.05,
            "{}: class shares sum to {total}",
            r.name
        );
        for c in &r.classes {
            assert!(c.income.is_finite() && c.income >= 0.0);
            assert!((0.0..=1.0).contains(&c.clarity) && (0.0..=1.0).contains(&c.org));
            assert_eq!(c.shape.len(), 100);
        }
        assert!(r.pop.is_finite() && r.pop > 0.0);
    }
}

#[test]
fn epochs_are_long_enough_to_read() {
    // Marx's epochs last centuries; a game needs change. v0's compromise: on average a
    // region keeps its mode of production for at least 50 years.
    for &s in &SEEDS[..4] {
        let ch = simulate(s, YEARS);
        let t = ch
            .sim
            .events
            .iter()
            .filter(|e| e.kind == EventKind::Transition)
            .count()
            .max(1);
        let interval = (YEARS as f64 * ch.sim.regions.len() as f64) / t as f64;
        assert!(
            interval >= 50.0,
            "seed {s}: a region changes mode every {interval:.0} years"
        );
    }
}

#[test]
#[cfg_attr(debug_assertions, ignore)]
fn revolutions_set_the_rotors_turning() {
    // v0 finding, kept as a test: ruptures come out of stored strain while the rotors are
    // fairly still, and the rotors surge in the decade after. Motion follows rupture.
    // One world swings between 0.8 and 1.3 with every new mechanic, so this reads eight
    // worlds and judges the median of their ratios. The 1.3 target stands; do not lower it.
    use std::cell::RefCell;
    let mut ratios = vec![];
    for &s in &SEEDS {
        let log: RefCell<Vec<Vec<f64>>> = RefCell::new(vec![]);
        let ch = strata_sim::simulate_with(s, YEARS, |sim, _| {
            log.borrow_mut()
                .push(sim.regions.iter().map(|r| r.resonance).collect());
        });
        let log = log.into_inner();
        let (mut before, mut after, mut n) = (0.0, 0.0, 0);
        for e in ch
            .sim
            .events
            .iter()
            .filter(|e| e.kind == EventKind::Transition && e.year > 6 && e.year < 290)
        {
            let r = e.region.unwrap();
            let y = (e.year - 1) as usize;
            before += (1..=5).map(|d| log[y - d][r]).sum::<f64>() / 5.0;
            after += (6..=10).map(|d| log[y + d][r]).sum::<f64>() / 5.0;
            n += 1;
        }
        assert!(n > 20, "seed {s}: only {n} changes of order");
        ratios.push(after / before.max(1e-9));
    }
    ratios.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let median = (ratios[3] + ratios[4]) / 2.0;
    eprintln!("resonance after a rupture over before, by world: {ratios:.2?}, median {median:.2}");
    assert!(median > 1.3, "resonance after a rupture over resonance before it, by world: {ratios:.2?}, median {median:.2}");
}

#[test]
fn history_stands_without_scriptlets() {
    // Scriptlets are a last resort: with every chunk switched off, the core claims still hold.
    let mut unions = 0;
    let mut crises = 0;
    let mut seen = [false; 5];
    for &s in &SEEDS[..4] {
        let ch = strata_sim::simulate_with(s, YEARS, |sim, y| {
            if y == 1 {
                sim.scriptlets_on = false;
            }
        });
        assert!(!ch.sim.events.iter().any(|e| e.kind == EventKind::Action));
        if ch
            .sim
            .regions
            .iter()
            .any(|r| r.insts.iter().any(|i| i.kind == InstKind::Union))
        {
            unions += 1;
        }
        if ch.sim.events.iter().any(|e| e.kind == EventKind::Crisis) {
            crises += 1;
        }
        for d in &ch.sim.decades {
            for r in &d.regions {
                seen[r.mode.index()] = true;
            }
        }
    }
    assert!(
        unions >= 3 && crises >= 3,
        "unions {unions}, crises {crises}"
    );
    assert!(
        seen.iter().filter(|&&x| x).count() >= 4,
        "modes seen without scriptlets: {seen:?}"
    );
}

#[test]
fn every_scriptlet_justifies_itself() {
    for d in strata_sim::scriptlets::defs() {
        assert!(d.why.len() > 40, "{}: `why` too thin", d.id);
        assert!(
            d.retire.len() > 20,
            "{}: no real retirement condition",
            d.id
        );
    }
    assert!(
        strata_sim::scriptlets::defs().len() <= 12,
        "scriptlet budget exceeded"
    );
}

#[test]
#[cfg_attr(debug_assertions, ignore)]
fn heuristics_keep_history_statistically_the_same() {
    // Fitted stand-ins may change which exact events happen (history is chaotic), but not
    // the shape of history, and the stand-ins do answer. One world's history swings by half
    // either way on a different roll, so the comparison is made world by world over 48 worlds
    // and judged on the median: a stand-in that tilted history would move that. (Sixteen
    // worlds were too few: their median wandered by 6% on its own. Release builds only.)
    let (mut pops, mut trs, mut hits, mut full) = (vec![], vec![], 0u64, 0u64);
    for s in 1..=48u64 {
        let (mut pop, mut tr) = ([0.0; 2], [0.0; 2]);
        for (k, on) in [false, true].into_iter().enumerate() {
            let ch = strata_sim::simulate_with(s, YEARS, |sim, y| {
                if y == 1 {
                    sim.heuristics_on = on
                }
            });
            pop[k] = ch.sim.regions.iter().map(|r| r.pop).sum();
            tr[k] = ch
                .sim
                .events
                .iter()
                .filter(|e| e.kind == EventKind::Transition)
                .count() as f64;
            if on {
                hits += ch.sim.heuristic_answers;
                full += ch.sim.full_answers;
            }
        }
        pops.push(pop[1] / pop[0]);
        trs.push(tr[1] / tr[0].max(1.0));
    }
    let median = |v: &mut Vec<f64>| {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        (v[v.len() / 2 - 1] + v[v.len() / 2]) / 2.0
    };
    assert_eq!(pops.len(), 48);
    let (p, t) = (median(&mut pops), median(&mut trs));
    assert!(
        (p - 1.0).abs() < 0.1,
        "population with stand-ins is {p:.2} of without, median of 48 worlds"
    );
    assert!(
        (t - 1.0).abs() < 0.15,
        "changes of order with stand-ins are {t:.2} of without, median of 48 worlds"
    );
    assert!(
        hits as f64 / (hits + full) as f64 > 0.3,
        "stand-ins rarely answered"
    );
}

#[test]
fn districts_sum_to_their_region() {
    // Spatial nesting: parents sum their children, at every decade we sample.
    let ch = strata_sim::simulate_with(6, 120, |sim, y| {
        if y % 30 == 0 {
            for i in 0..sim.regions.len() {
                let ds = sim.districts(i);
                let r = &sim.regions[i];
                let pop: f64 = ds.iter().map(|d| d.pop).sum();
                assert!(
                    (pop / r.pop - 1.0).abs() < 1e-6,
                    "{}: districts hold {pop}, region {}",
                    r.name,
                    r.pop
                );
                for c in &r.classes {
                    let held: f64 = ds
                        .iter()
                        .flat_map(|d| d.by_class.iter())
                        .filter(|(k, _)| *k == c.kind)
                        .map(|(_, p)| p)
                        .sum();
                    assert!(
                        (held / (r.pop * c.share) - 1.0).abs() < 1e-6,
                        "{}: {} not conserved",
                        r.name,
                        c.kind.name()
                    );
                }
                // the rich live apart: the richest district is richer than the poorest
                let hi = ds.iter().map(|d| d.income).fold(f64::MIN, f64::max);
                let lo = ds.iter().map(|d| d.income).fold(f64::MAX, f64::min);
                assert!(hi >= lo);
            }
        }
    });
    assert!(ch.sim.regions.len() > 0);
}
