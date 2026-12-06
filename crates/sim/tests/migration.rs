//! People moving between regions (item 418, 0.115.0): the yearly step keeps its promises.
//! People are conserved; owners and the cadre never move; no class loses more than `CAP` of its
//! people in a year outside war; refugees come only from the front, and nobody crosses into a
//! realm at war with their own; bound villages hold their peasants; the lords bind tighter when
//! peasants flee; and the same world moves the same people.
use strata_sim::history::Sim;
use strata_sim::migration::{Why, BIND_ON_FLIGHT, CAP};
use strata_sim::society::{ClassKind, Mode};
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn world(seed: u64) -> Sim {
    Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed)
}

fn owning(k: ClassKind) -> bool {
    matches!(k, ClassKind::Lords | ClassKind::Landlords | ClassKind::Capital | ClassKind::Cadre)
}

#[test]
fn people_are_conserved_and_owners_stay() {
    let mut moved = 0.0;
    for seed in 1..=3u64 {
        let mut sim = world(seed);
        for y in 1..=120 {
            sim.step(y);
            let went: f64 = sim.regions.iter().map(|r| r.went).sum();
            let came: f64 = sim.regions.iter().map(|r| r.came).sum();
            let flows: f64 = sim.moves.iter().map(|m| m.n).sum();
            assert!((went - came).abs() < 1e-6 * went.max(1.0), "seed {seed} year {y}: {went} left, {came} arrived");
            assert!((went - flows).abs() < 1e-6 * went.max(1.0));
            assert!(sim.moves.iter().all(|m| !owning(m.class) && m.n > 0.0 && m.from != m.to), "seed {seed} year {y}: an owner moved");
            moved += flows;
        }
    }
    assert!(moved > 0.0, "nobody moved in three worlds");
}

#[test]
fn no_class_empties_in_peace() {
    for seed in 4..=6u64 {
        let mut sim = world(seed);
        for y in 1..=150 {
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate() {
                // (the step moves people and leaves the order's class shares as they stood, so the
                // heads it read are this year's shares of the people before anyone moved)
                let people = r.pop + r.went - r.came;
                for c in &r.classes {
                    let heads = c.share * people;
                    let left: f64 = sim.moves.iter().filter(|m| m.from == i && m.class == c.kind && m.why != Why::War).map(|m| m.n).sum();
                    assert!(left <= CAP * heads * (1.0 + 1e-9) + 1e-9, "seed {seed} year {y}: {left} of {heads} {:?} left region {i}", c.kind);
                }
            }
        }
    }
}

#[test]
fn refugees_come_from_the_front_and_no_one_crosses_to_the_enemy() {
    let mut fled = 0.0;
    for seed in 1..=6u64 {
        let mut sim = world(seed);
        for y in 1..=150 {
            sim.step(y);
            let mut front = vec![false; sim.regions.len()];
            for w in &sim.wars_on {
                for (a, b) in sim.fronts(w) {
                    front[a] = true;
                    front[b] = true;
                }
            }
            for m in &sim.moves {
                let (p, q) = (sim.regions[m.from].polity, sim.regions[m.to].polity);
                assert!(!sim.at_war(p, q), "seed {seed} year {y}: people crossed from realm {p} to realm {q}, at war");
                if m.why == Why::War {
                    assert!(front[m.from] && !front[m.to], "seed {seed} year {y}: refugees from {} to {}", m.from, m.to);
                    fled += m.n;
                }
            }
        }
    }
    assert!(fled > 0.0, "no refugees in six worlds");
}

/// Bound villages hold their peasants: the same year with every lords' region fully bound sends
/// no peasant away but refugees, and with none bound some leave.
#[test]
fn bound_villages_hold_their_peasants() {
    let (mut free, mut held) = (0.0, 0.0);
    for seed in 1..=4u64 {
        let mut sim = world(seed);
        for y in 1..=30 {
            sim.step(y);
        }
        let (mut a, mut b) = (sim.clone(), sim.clone());
        for r in a.regions.iter_mut().filter(|r| r.mode == Mode::Tributary) {
            r.tri.bound = 0.0;
        }
        // (the year's reading fades the bound villages by a thirtieth before people move, and a
        // crisis the lords lose halves them: held above 1 either way)
        for r in b.regions.iter_mut().filter(|r| r.mode == Mode::Tributary) {
            r.tri.bound = 4.0;
        }
        a.step(31);
        b.step(31);
        let peasants = |s: &Sim| s.moves.iter().filter(|m| m.class == ClassKind::Peasants && m.why != Why::War && s.regions[m.from].mode == Mode::Tributary).map(|m| m.n).sum::<f64>();
        free += peasants(&a);
        held += peasants(&b);
    }
    assert!(free > 0.0, "no peasant left unbound villages");
    assert_eq!(held, 0.0, "peasants left bound villages");
}

/// The lords answer flight: where peasants left lords' land this year, the bound villages stand
/// higher than the year's fading alone would leave them, by `BIND_ON_FLIGHT` times the share
/// that fled times the lords' organisation.
#[test]
fn the_lords_bind_tighter_when_villages_empty() {
    let (mut seen, mut held) = (0, 0);
    for seed in 1..=4u64 {
        let mut sim = world(seed);
        for y in 1..=60 {
            let before: Vec<f64> = sim.regions.iter().map(|r| r.tri.bound).collect();
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate().filter(|(_, r)| r.mode == Mode::Tributary) {
                let fled: f64 = sim.moves.iter().filter(|m| m.from == i && m.class == ClassKind::Peasants).map(|m| m.n).sum();
                let (Some(p), Some(l)) = (r.class(ClassKind::Peasants), r.class(ClassKind::Lords)) else { continue };
                // (read against the people after the year: within a few per cent of the step's own reading)
                let rise = BIND_ON_FLIGHT * fled / (r.classes[p].share * (r.pop + r.went - r.came)) * r.classes[l].org;
                if fled <= 0.0 || rise < 1e-4 || before[i] * 0.967 + rise >= 1.0 {
                    continue;
                }
                seen += 1;
                // (a crisis may also tighten by a quarter or give ground by half: those years are not this test's)
                if (r.tri.bound - (before[i] * 0.967 + rise)).abs() < 0.05 * rise + 1e-6 {
                    held += 1;
                }
            }
        }
    }
    assert!(seen >= 20, "only {seen} lords' regions lost peasants");
    assert!(held as f64 >= 0.9 * seen as f64, "the bound villages rose by the flight in {held} of {seen}");
}

#[test]
fn the_same_world_moves_the_same_people() {
    let (mut a, mut b) = (world(9), world(9));
    for y in 1..=80 {
        a.step(y);
        b.step(y);
        assert_eq!(a.moves.len(), b.moves.len());
        for (x, z) in a.moves.iter().zip(&b.moves) {
            assert!(x.from == z.from && x.to == z.to && x.class == z.class && x.why == z.why && x.n.to_bits() == z.n.to_bits());
        }
    }
}

/// Put law `id` on every realm's books (and keep it there against the rulers' own bills).
fn decree_everywhere(sim: &mut Sim, id: &str) {
    let all = strata_sim::laws::laws();
    let l = all.iter().position(|x| x.id == id).unwrap();
    let group = all[l].group.clone();
    for p in sim.polities.iter_mut() {
        p.purse.enacted.retain(|&k| all[k].group != group);
        p.purse.enacted.push(l);
    }
}

/// Does law `id` still stand on polity `p`'s books (a ruler's own bill may strike it in the year)?
fn stands(sim: &Sim, p: usize, id: &str) -> bool {
    let all = strata_sim::laws::laws();
    sim.polities.get(p).map(|x| x.purse.enacted.iter().any(|&k| all[k].id == id)).unwrap_or(false)
}

/// Release 2: closed borders let no one cross between realms, refugees included; they stay home.
#[test]
fn closed_borders_let_no_one_cross() {
    let mut inside = 0.0;
    for seed in 1..=3u64 {
        let mut sim = world(seed);
        for y in 1..=80 {
            decree_everywhere(&mut sim, "border_closed");
            sim.step(y);
            for m in sim.moves.iter().filter(|m| stands(&sim, sim.regions[m.from].polity, "border_closed") && stands(&sim, sim.regions[m.to].polity, "border_closed")) {
                assert_eq!(sim.regions[m.from].polity, sim.regions[m.to].polity, "seed {seed} year {y}: {:?} crossed a closed border", m.class);
                inside += m.n;
            }
        }
    }
    assert!(inside > 0.0, "with every border closed nobody moved even within a realm");
}

/// Release 2: free movement lets more cross between realms than custom does.
#[test]
fn free_movement_opens_the_borders() {
    let crossed = |free: bool| -> f64 {
        let mut n = 0.0;
        for seed in 1..=3u64 {
            let mut sim = world(seed);
            for y in 1..=60 {
                if free {
                    decree_everywhere(&mut sim, "free_movement");
                }
                sim.step(y);
                n += sim.moves.iter().filter(|m| sim.regions[m.from].polity != sim.regions[m.to].polity).map(|m| m.n).sum::<f64>();
            }
        }
        n
    };
    let (custom, free) = (crossed(false), crossed(true));
    assert!(free > custom, "free movement moved {free:.0} across borders, custom {custom:.0}");
}

/// Release 2: residence papers hold peasants and commoners in their own regions inside the realm
/// (not those fleeing a front: no register holds people under fire).
#[test]
fn residence_papers_hold_the_villages() {
    for seed in 1..=3u64 {
        let mut sim = world(seed);
        for y in 1..=80 {
            decree_everywhere(&mut sim, "residence_papers");
            sim.step(y);
            for m in &sim.moves {
                if matches!(m.class, ClassKind::Peasants | ClassKind::Commoners) && m.why != Why::War && stands(&sim, sim.regions[m.from].polity, "residence_papers") {
                    assert_ne!(sim.regions[m.from].polity, sim.regions[m.to].polity, "seed {seed} year {y}: {:?} moved inside a realm with residence papers ({:?})", m.class, m.why);
                }
            }
        }
    }
}
