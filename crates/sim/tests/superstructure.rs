//! The hegemony read (item 429, superstructure slice 1): read only, in range, by its formula.
use strata_sim::history::Sim;
use strata_sim::superstructure::band;
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn world(seed: u64) -> Sim {
    Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed)
}

/// Thesis: slice 1 shows, it does not act. Counter: a read that touched a cache or a random
/// draw would change history quietly. Synthesis: a world read every year runs bit for bit as
/// one never read.
#[test]
fn reading_changes_nothing() {
    let (mut a, mut b) = (world(3), world(3));
    for y in 1..=90 {
        a.step(y);
        b.step(y);
        for i in 0..b.regions.len() {
            let _ = b.hegemony(i, y + 1);
        }
    }
    for (x, z) in a.regions.iter().zip(&b.regions) {
        assert_eq!(x.pop.to_bits(), z.pop.to_bits());
        assert_eq!(x.tools.to_bits(), z.tools.to_bits());
        assert_eq!(x.unrest.to_bits(), z.unrest.to_bits());
    }
}

#[test]
fn the_read_follows_its_formula() {
    let mut sim = world(5);
    for y in 1..=140 {
        sim.step(y);
    }
    for i in 0..sim.regions.len() {
        let h = sim.hegemony(i, 141);
        assert!((0.0..=1.0).contains(&h.hegemony), "region {i}: hegemony {}", h.hegemony);
        assert!((0.5..=2.0).contains(&h.hour));
        assert!(band(h.hour) <= 2);
        let rc = sim.regions[i].ruling().map(|c| sim.regions[i].classes[c].kind);
        let mut people = 0.0;
        let mut sum = 0.0;
        for c in &h.classes {
            assert!(Some(c.kind) != rc, "the ruling class is not asked its consent");
            let want = if Some(c.creed) == h.ruling { 1.0 } else if h.ruling.is_some() { (1.0 - c.own) + c.own * c.agree } else { 0.0 };
            let r = &sim.regions[i];
            match (sim.drift_of(r.polity, r.mode, c.kind), h.ruling) {
                // (the skilled drift, item 476: that share reads through the payer's creed, whose
                // consent lies between the unread part and full)
                (Some((d, _)), Some(_)) => {
                    let (lo, hi) = ((1.0 - d) * want + d * (1.0 - c.own), (1.0 - d) * want + d);
                    assert!(c.consent >= lo - 1e-9 && c.consent <= hi + 1e-9, "region {i}: consent {} outside {lo}..{hi}", c.consent);
                }
                _ => assert!((c.consent - want).abs() < 1e-9),
            }
            people += c.share;
            sum += c.share * c.consent;
        }
        if people > 0.0 {
            assert!((sum / people - h.hegemony).abs() < 1e-9);
        }
        if h.organic {
            assert!(h.hegemony < strata_sim::superstructure::ORGANIC && h.rival < 0.5);
        }
    }
}

/// Slice 2 (item 430): a stratum is held for what stands, within what the realm's income can
/// feed; the player raises a level for its price and sets the line.
#[test]
fn apparatuses_are_inherited_staffed_and_raised() {
    use strata_sim::superstructure::{self as ss, COURTS, PARTY, PRESS, RAISE};
    if !ss::on() {
        return;
    }
    let mut sim = world(7);
    for y in 1..=100 {
        sim.step(y);
    }
    for (p, pol) in sim.polities.iter().enumerate().filter(|(_, p)| p.alive) {
        let cap = &sim.regions[pol.capital_region];
        assert!(cap.polity != p || cap.app[COURTS] + cap.app[PARTY] <= 6);
        // (a realm born since the year turned has no stratum yet)
        let Some(st) = sim.intel.get(p) else { continue };
        assert!(st.n >= 0.0 && st.n <= sim.posts(p).max(sim.ceiling(p)) + 1.0, "realm {p}: {} held, {} posts, ceiling {}", st.n, sim.posts(p), sim.ceiling(p));
        let tot: f64 = st.creeds.iter().sum();
        assert!(tot == 0.0 || (tot - 1.0).abs() < 1e-9);
    }
    // the player: a press at a capitalist seat, for its price
    let Some(seat) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == strata_sim::society::Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i) else { return };
    sim.take_seat(seat, 101);
    sim.seat.as_mut().unwrap().treasury = 500.0;
    let lv = sim.regions[seat].app[PRESS];
    assert!(sim.raise_apparatus(seat, PRESS));
    assert_eq!(sim.regions[seat].app[PRESS], lv + 1);
    assert!((sim.seat.as_ref().unwrap().treasury - (500.0 - RAISE * (lv + 1) as f64)).abs() < 1e-9);
    assert!(sim.set_line(-2));
    let p = sim.regions[seat].polity;
    assert_eq!(sim.intel[p].line, -2);
    assert!(!sim.set_line(3), "a line has five settings");
}

#[test]
fn hegemony_sets_collection_force_and_compliance() {
    use strata_sim::superstructure::{self as ss, COLLECT_FLOOR, COURTS, FORCE_TOP};
    if !ss::on() {
        return;
    }
    let mut sim = world(7);
    for y in 1..=100 {
        sim.step(y);
    }
    for i in 0..sim.regions.len() {
        let h = sim.hegemony(i, 100).hegemony;
        let c = sim.collection(i);
        let f = sim.force_cost(i);
        assert!((COLLECT_FLOOR..=1.0).contains(&c), "region {i}: collects {c}");
        assert!((FORCE_TOP - 1.0..=FORCE_TOP).contains(&f), "region {i}: force costs {f}");
        // (more consent collects more and buys force cheaper; last year's read is what acts)
        assert!(h >= 0.0 && h <= 1.0);
    }
    // a court brings a law toward full compliance, and never past it
    let Some(seat) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == strata_sim::society::Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i) else { return };
    let Some(&l) = sim.laws_here(seat).first() else { return };
    sim.take_seat(seat, 101);
    sim.seat.as_mut().unwrap().treasury = 500.0;
    let before = sim.compliance_at(seat, l);
    assert!(sim.can_raise(seat, COURTS), "courts are raised from slice 3");
    assert!(sim.raise_apparatus(seat, COURTS));
    sim.step(101);
    let after = sim.compliance_at(seat, l);
    assert!(after <= 1.0 && after > 0.0);
    assert!(after + 0.05 >= before, "a court does not lower compliance: {before} to {after}");
}

/// Item 441: births and deaths by class. A class living below the hunger line shrinks while one
/// living well grows, and a region whose classes all live alike grows by the single rate's curve.
#[test]
fn births_and_deaths_go_by_class() {
    use strata_sim::births;
    let sim = world(7);
    let r = &sim.regions[0];
    let n = r.classes.len();
    let starving = vec![[0.6, 0.9]; n];
    let fed = vec![[0.0, 0.0]; n];
    let s = births::by_class(r, &starving);
    let f = births::by_class(r, &fed);
    assert!(s.iter().zip(&f).all(|(a, b)| a < b), "a starving class grows slower than a fed one: {s:?} vs {f:?}");
    assert!(s.iter().all(|&x| x < 0.0), "a class with three in five starving shrinks: {s:?}");
    let g = births::curve(1.15, 1.0, 0.0);
    assert!(g.abs() < 1e-12, "at the old break-even income nobody is added: {g}");
}

/// Slice 4 (item 432). Thesis: a creed amended at congresses goes where its rulers push it.
/// Counter: a creed is held by a class, and past what that class will bear it splits. So: one
/// congress every five years, the core law locked against its order, each step away from the
/// creed counted against the class that holds it, and past a whole step the faithful split away.
#[test]
fn a_schism_is_born_past_drift() {
    use strata_sim::doctrine::{held, EVERY, SCHISM};
    let mut sim = world(4);
    for y in 1..=60 {
        sim.step(y);
    }
    // (the first realm alive whose creed has something left to amend toward its ruled: which
    // realm that is moves with every re-pin of the world)
    let base = sim.clone();
    let home = (0..base.polities.len())
        .filter(|&q| base.polities[q].alive)
        .map(|q| base.polities[q].capital_region)
        .find(|&r| {
            let mut t = base.clone();
            t.take_seat(r, 61);
            let (Some(q), Some(c)) = (t.player_polity(), t.regions[r].exploited()) else { return false };
            let kind = t.regions[r].classes[c].kind;
            // (and whose creed has not yet drifted: a realm nobody played amends by quarters,
            // and one already near the line splits at its first congress)
            t.doctrine(q).map(|d| d.drift.abs() < 1e-9).unwrap_or(false) && !t.congress_toward(q, kind, 2, 2.0 * strata_sim::doctrine::STEP).is_empty()
        })
        .expect("no realm has an unamended creed to amend");
    sim.take_seat(home, 61);
    let p = sim.player_polity().unwrap();
    let mode = sim.regions[home].mode;
    let h = held(mode).unwrap();
    let core = strata_sim::laws::laws().iter().position(|l| l.id == strata_sim::causes::creeds()[h].core);
    if let Some(c) = core.filter(|&c| strata_sim::laws::laws()[c].modes.contains(&mode)) {
        let against = -strata_sim::laws::laws()[c].creeds[h].signum() * 0.5;
        assert!(sim.amend_to(p, c, against).is_none(), "the core law moved against its order");
    }
    let kind = sim.regions[home].exploited().map(|c| sim.regions[home].classes[c].kind).unwrap();
    let mut year = 61;
    let mut sat = 0;
    while sim.doctrine(p).map(|d| d.split.is_none()).unwrap_or(false) && sat < 6 {
        let a: Vec<(usize, i32)> = sim.congress_toward(p, kind, 2, 2.0 * strata_sim::doctrine::STEP).into_iter().map(|a| (a.0, (a.1 / strata_sim::doctrine::STEP).round() as i32)).collect();
        assert!(!a.is_empty(), "nothing left to amend");
        assert!(sim.call_congress(&a, year));
        assert!(!sim.call_congress(&a, year + 1) || sim.congress_open(p, year + 1), "a second congress inside {EVERY} years");
        year += EVERY;
        sat += 1;
    }
    let d = sim.doctrine(p).unwrap();
    assert!(d.split.is_some() && d.schisms == 1, "no schism after {sat} congresses (drift {})", d.drift);
    assert!(sat >= 2, "split after one congress: drift past {SCHISM} needs more than one congress's two whole steps");
}

/// Slice 5 (item 433): capital's own press follows capital's line, not the state's. A
/// capitalist seat under Freedom of the press finds capital raising presses; the state's line
/// moves nothing they say; a State press shuts them.
#[test]
fn owners_set_the_line() {
    use strata_sim::laws::laws;
    use strata_sim::society::Mode;
    use strata_sim::superstructure::{app_key, O_CAPITAL};
    let press = app_key("press").unwrap();
    let free = laws().iter().position(|l| l.id == "press_free").unwrap();
    let state = laws().iter().position(|l| l.id == "press_state").unwrap();
    let mut seen = 0;
    for seed in 1..=8u64 {
        let mut sim = world(seed);
        for y in 1..=100 {
            sim.step(y);
        }
        let Some(home) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i) else { continue };
        sim.take_seat(home, 101);
        if let Some(s) = sim.seat.as_mut() {
            s.enacted.retain(|&l| laws()[l].press.is_none());
            s.enacted.push(free);
        }
        for y in 101..=109 {
            for m in 0..12 {
                sim.month(y, m);
            }
        }
        if sim.seat.as_ref().map(|s| s.over || s.mode() != Mode::Capitalist).unwrap_or(true) {
            continue;
        }
        let Some(i) = sim.realm().into_iter().find(|&i| sim.regions[i].held[O_CAPITAL][press] > 0) else { continue };
        seen += 1;
        // only what capital holds speaks: the state's own apparatuses and drives set aside
        let mut a = sim.clone();
        a.regions[i].app = [0; strata_sim::superstructure::N_APP];
        let mut b = a.clone();
        assert!(a.set_line(-2) && b.set_line(2));
        let (pa, pb) = (a.apparatus_inputs(i)[1], b.apparatus_inputs(i)[1]);
        assert!(pa > 0.0 && (pa - pb).abs() < 1e-12, "seed {seed}: capital's press speaks {pa} under Censored and {pb} under Open");
        // a State press shuts it at the turn of the year
        if let Some(s) = sim.seat.as_mut() {
            s.enacted.retain(|&l| l != free);
            s.enacted.push(state);
        }
        sim.step(110);
        assert_eq!(sim.regions[i].held[O_CAPITAL][press], 0, "seed {seed}: a State press leaves capital's presses standing");
    }
    assert!(seen >= 2, "capital raised presses under Freedom of the press on only {seen} of 8 worlds");
}
