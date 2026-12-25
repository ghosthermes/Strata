//! Politics that follow what was built: success breeds its own threats.
use strata_sim::causes::{law_wanted, Kind};
use strata_sim::goods::{GRAIN, N};
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn seated_as(mode: Mode, start: i32) -> (Sim, i32) {
    seated_from(mode, start, 1).map(|(sim, start, _)| (sim, start)).unwrap_or_else(|| panic!("no seat under {mode:?} at year {start}"))
}

/// The first world from `first` on with a seat under `mode` at year `start`, and its seed.
fn seated_from(mode: Mode, start: i32, first: u64) -> Option<(Sim, i32, u64)> {
    for seed in first..=10 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            sim.step(y);
        }
        let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap());
        if let Some(home) = home {
            sim.take_seat(home, start + 1);
            return Some((sim, start, seed));
        }
    }
    None
}

fn house_all(sim: &mut Sim, home: usize, skip: Option<usize>) {
    for g in (0..N).filter(|g| Some(*g) != skip) {
        let need = sim.regions[home].hands(g) / sim.regions[home].hands_per();
        sim.regions[home].plant[g] = sim.regions[home].plant[g].max(need * 1.02);
    }
}

fn born_of_buildings(k: Kind) -> bool {
    matches!(k, Kind::Charter | Kind::Hours | Kind::Rotation)
}

/// Play a fully built seat until a cause of `kind` stands in its home region. One world's
/// history may not come to it in twelve years (a seat that falls, a war, a cause of another
/// kind that takes the room), so the test reads the first of ten worlds that does.
fn until_cause(mode: Mode, start: i32, kind: Kind, skip: Option<usize>) -> (Sim, i32, u32) {
    let mut first = 1;
    while let Some((mut sim, start, seed)) = seated_from(mode, start, first) {
        let home = sim.seat.as_ref().unwrap().region;
        for y in start + 1..=start + 12 {
            if sim.regions[home].mode == mode {
                house_all(&mut sim, home, skip);
            }
            sim.step(y);
            if let Some(c) = sim.causes.iter().find(|c| c.region == home && c.kind == kind) {
                return (sim.clone(), y, c.id);
            }
        }
        first = seed + 1;
    }
    panic!("twelve years of a fully built seat under {mode:?} in every world tried and no {kind:?} cause");
}

#[test]
fn no_cause_is_born_of_buildings_nobody_ordered() {
    // (since 0.26 every realm's buildings are counted and a strike empties them everywhere;
    // since 0.28 other rulers order buildings, so causes born of what was built arise in
    // their realms too, and only where something stands past the usual pace)
    let (mut struck, mut born) = (0, 0);
    // (six worlds over three centuries: rulers build little, and one world's history may
    // never bring a built-up region and its grievance together)
    for seed in [2, 5, 7, 9, 11, 13] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seen = std::collections::BTreeSet::new();
        for y in 1..=300 {
            let before: Vec<f64> = sim.regions.iter().map(|r| r.built_over(None).max(r.built_over(Some(strata_sim::goods::GRAIN)))).collect();
            sim.step(y);
            for c in sim.causes.iter().filter(|c| born_of_buildings(c.kind)) {
                if seen.insert(c.id) {
                    born += 1;
                    let r = &sim.regions[c.region];
                    let over = before[c.region].max(r.built_over(None)).max(r.built_over(Some(strata_sim::goods::GRAIN)));
                    assert!(over > 0.0, "seed {seed} year {y}: the {} was born of buildings where nothing stands past the usual", c.name);
                }
            }
            assert!(sim.regions.iter().all(|r| (0.0..=0.6).contains(&r.struck)));
            struck += sim.regions.iter().filter(|r| r.struck > 0.0).count();
        }
    }
    assert!(struck > 0, "no strike ever emptied a building in a realm nobody plays");
    assert!(born > 0, "rulers built for three centuries in six worlds and no cause was ever born of it");
}

#[test]
fn hands_gathered_under_one_roof_ask_for_a_law() {
    let (sim, _, id) = until_cause(Mode::Capitalist, 120, Kind::Hours, None);
    let c = sim.causes.iter().find(|c| c.id == id).unwrap();
    assert!(c.grievance >= c.kind.line(), "born at grievance {:.2}", c.grievance);
    assert_eq!(c.class, strata_sim::society::ClassKind::Proletariat);
    let l = law_wanted(Kind::Hours, Mode::Capitalist).expect("the Ten-hour day");
    assert_eq!(strata_sim::laws::laws()[l].id, "ten_hours");
    // an idle seat has no such league
    let (mut idle, start) = seated_as(Mode::Capitalist, 120);
    let home = idle.seat.as_ref().unwrap().region;
    for y in start + 1..=start + 8 {
        idle.step(y);
        // (read while nothing stands past the usual: a seat that builds nothing can still find
        // itself over-built when its people die or leave, and then the league is the rule's to
        // found, seen at 0.139 in a year of hunger, built over the usual from −0.27 to +0.42
        // with the plant unchanged)
        if idle.regions[home].built_over(None) > 0.0 {
            break;
        }
        assert!(!idle.causes.iter().any(|c| c.region == home && c.kind == Kind::Hours), "year {y}: nothing was built and the shop floor leagued all the same");
    }
}

#[test]
fn towns_under_the_lords_want_a_charter_and_weigh_more_for_it() {
    let (sim, _, id) = until_cause(Mode::Tributary, 60, Kind::Charter, Some(GRAIN));
    let c = sim.causes.iter().find(|c| c.id == id).unwrap();
    assert_eq!(c.class, strata_sim::society::ClassKind::Traders);
    // the middle counts for more on a bill where towns have swollen it
    // (a seat is taken as history left it, and by year 60 the towns have often grown past their usual
    // six in a hundred: 0.253 in the first world once the tiers of government were paid for. So the
    // towns are weighed at the seat, of ten worlds', where they stand nearest to it)
    let off = |s: &Sim| {
        let r = &s.regions[s.seat.as_ref().unwrap().region];
        r.class(strata_sim::society::ClassKind::Traders).map_or(1.0, |c| (r.classes[c].share / 0.06 - 1.0).abs())
    };
    let (mut first, mut near) = (1, None::<Sim>);
    while let Some((s, _, seed)) = seated_from(Mode::Tributary, 60, first) {
        if near.as_ref().map_or(true, |n| off(&s) < off(n)) {
            near = Some(s);
        }
        first = seed + 1;
    }
    let idle = near.expect("a seat under the lords");
    assert!((idle.class_weights()[2] - 0.2).abs() < 0.05, "at its usual size the middle counts a fifth: {:.3}", idle.class_weights()[2]);
    assert!(sim.class_weights()[2] > 0.28, "built-up towns count {:.3}", sim.class_weights()[2]);
    assert!(sim.class_weights()[2] > idle.class_weights()[2] + 0.03, "built-up towns count {:.3}, towns of the usual size {:.3}", sim.class_weights()[2], idle.class_weights()[2]);
}

#[test]
fn under_the_councils_a_grown_office_meets_a_recall_league() {
    let (sim, _, id) = until_cause(Mode::Communal, 160, Kind::Rotation, None);
    let c = sim.causes.iter().find(|c| c.id == id).unwrap();
    assert_eq!(c.class, strata_sim::society::ClassKind::Commoners);
    assert_eq!(strata_sim::laws::laws()[law_wanted(Kind::Rotation, Mode::Communal).unwrap()].id, "rotation");
}

#[test]
fn conceding_tables_the_bill_and_the_cause_waits_and_pushes() {
    let (mut sim, y0, id) = until_cause(Mode::Capitalist, 120, Kind::Hours, None);
    let home = sim.seat.as_ref().unwrap().region;
    let l = law_wanted(Kind::Hours, Mode::Capitalist).unwrap();
    sim.seat.as_mut().unwrap().treasury = 500.0;
    sim.seat.as_mut().unwrap().bill = None;
    assert!(sim.answer_cause(id, 0, y0 + 1, (y0 + 1) * 12), "conceding to the league puts its bill on the table");
    let bill = sim.seat.as_ref().unwrap().bill.clone().expect("a bill");
    assert_eq!((bill.law, bill.repeal), (l, false));
    assert!(sim.causes_behind(l) > 0.0, "the league is behind its own bill");
    // while the bill is before the realm the league does not climb
    let rung = sim.causes.iter().find(|c| c.id == id).unwrap().rung;
    for y in y0 + 1..=y0 + 12 {
        if sim.regions[home].mode != Mode::Capitalist || sim.seat.as_ref().unwrap().over {
            return;
        }
        house_all(&mut sim, home, None);
        sim.step(y);
        let tabled = sim.seat.as_ref().unwrap().bill.as_ref().map(|b| b.law == l).unwrap_or(false);
        let enacted = sim.seat.as_ref().unwrap().enacted.contains(&l);
        match sim.causes.iter().find(|c| c.id == id) {
            Some(c) if tabled => assert!(c.rung <= rung, "year {y}: the bill is on the table and the league went from rung {rung} to {}", c.rung),
            _ => {}
        }
        if enacted {
            // (a cause is judged won when the year's causes are reckoned: give it that year)
            sim.step(y + 1);
            // (a league whose demand is met may take up another under the same banner: it is the
            // ten-hour demand that must be gone)
            if let Some(c) = sim.causes.iter().find(|c| c.id == id && c.kind == Kind::Hours) {
                if sim.seat.as_ref().unwrap().enacted.contains(&l) {
                    panic!("year {}: the Ten-hour day has been law a year and the {} is still out (kind {:?}, region {}, home {}, rung {})", y + 1, c.name, c.kind, c.region, home, c.rung);
                }
            }
            // and with the law in force the grievance is gone for good
            let modes: Vec<Mode> = (0..sim.polities.len()).map(|p| sim.polity_mode(p)).collect();
            if sim.seat.as_ref().unwrap().enacted.contains(&l) {
                assert_eq!(sim.grievance(Kind::Hours, home, y + 1, &modes), 0.0);
            }
            return;
        }
    }
}

#[test]
fn a_strike_leaves_buildings_standing_empty() {
    let (mut sim, y0, id) = until_cause(Mode::Capitalist, 120, Kind::Hours, None);
    let home = sim.seat.as_ref().unwrap().region;
    assert!(Kind::Hours.stops_work() && !Kind::School.stops_work());
    // out and at full strength for half a year
    {
        let c = sim.causes.iter_mut().find(|c| c.id == id).unwrap();
        c.rung = 1;
        c.on_rung = 0;
        c.strength = 1.0;
    }
    // (measured against the same month with nobody out, not against the month before: at
    // 0.78 a world where the month's own growth hid half of a fifth of the hands out)
    let mut idle = sim.clone();
    idle.causes.clear();
    idle.month(y0 + 1, 0);
    let without = idle.regions[home].plant_mean();
    sim.month(y0 + 1, 0);
    let r = &sim.regions[home];
    if sim.causes.iter().any(|c| c.id == id && c.rung >= 1) {
        assert!(r.struck > 0.15, "a league at full strength is out and {:.2} of the housed hands are", r.struck);
        assert!(r.plant_mean() < (1.0 - 0.5 * r.struck) * without, "the buildings turn out {:.2} against {:.2} with nobody out, struck {:.3}", r.plant_mean(), without, r.struck);
    }
    // and nobody is out where nobody is on strike
    let mut calm = sim.clone();
    calm.causes.clear();
    calm.month(y0 + 1, 1);
    assert_eq!(calm.regions[home].struck, 0.0);
}

/// Item 261, the engine half. A cause that wants something of the whole realm is one movement
/// across that realm: any region of it can join, not only the one next door, and its chapters
/// stand on one ladder, each coming out once the movement is out and it has half the numbers.
#[test]
fn a_movement_is_one_body_across_its_realm() {
    let (mut joined_far, mut joined, mut checked, mut behind, mut several_out) = (0, 0, 0, 0, 0);
    for seed in [2, 5, 7, 9, 11, 13] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            sim.step(y);
            for (k, c) in sim.causes.iter().enumerate() {
                if !c.kind.wide() {
                    continue;
                }
                let p = sim.regions[c.region].polity;
                if let Some(f) = c.from.filter(|_| c.born == y) {
                    if sim.regions[f].polity == p {
                        joined += 1;
                        if !sim.world.regions[c.region].neighbours.contains(&f) {
                            joined_far += 1;
                        }
                    }
                }
                let body = sim.body(p, c.kind);
                if body.len() >= 2 && sim.body_rung(k) >= 1 {
                    checked += 1;
                    if body.iter().filter(|&&j| sim.causes[j].rung >= 1).count() >= 2 {
                        several_out += 1;
                    }
                    // (two months of slack: a chapter follows the month after its movement steps up)
                    if sim.follows(k) && c.on_rung >= 8 {
                        behind += 1;
                    }
                }
            }
        }
    }
    assert!(joined >= 12, "chapters seldom join a movement inside its own realm: {joined} in six worlds");
    assert!(joined_far >= 3, "a movement is still joined only from next door: {joined_far} of {joined} joined from a region that does not touch them");
    assert!(checked >= 100, "movements with several chapters seldom come out: {checked} chapter-years");
    assert!(several_out * 4 >= checked, "a movement that is out is out in one place only: {several_out} of {checked} chapter-years had a second chapter out");
    assert!(behind * 50 <= checked, "chapters with the numbers stay behind their movement: {behind} of {checked} chapter-years");
}

/// Item 306 (Raven, 2026-12-01: "the lamp society should be more concerned with education
/// law, like vic3"). Under capital, a Directorate and the councils a lamp society wants a
/// schooling law that is on the Laws page; in her realm it is a chapter of a movement; the
/// law in force begins a school wherever she governs and has none, and ends the grievance.
/// No cause asks for what no menu offers: under the lords no lamp society forms at all.
#[test]
fn the_lamp_societies_want_schooling_made_law() {
    use strata_sim::works::SCHOOL;
    assert!(law_wanted(Kind::School, Mode::Tributary).is_none());
    let mut seats = 0;
    for mode in [Mode::Capitalist, Mode::Directorate, Mode::Communal] {
        let l = law_wanted(Kind::School, mode).expect("a schooling law for this order");
        let (mut sim, y0) = seated_as(mode, 160);
        let home = sim.seat.as_ref().unwrap().region;
        if sim.regions[home].mode != mode {
            continue;
        }
        seats += 1;
        assert!(sim.open_laws().iter().any(|&(i, done)| i == l && !done), "{mode:?}: the schooling law is on the Laws page");
        let mine: Vec<usize> = sim.realm().into_iter().filter(|&j| sim.ruled(j)).collect();
        for &j in &mine {
            sim.regions[j].works.retain(|w| w.kind != SCHOOL);
        }
        // a movement where a statute book is kept, a local cause where none is
        assert!(sim.wide_at(Kind::School, home));
        if let Some(far) = (0..sim.regions.len()).find(|&i| !sim.realm().contains(&i)) {
            assert!(!sim.wide_at(Kind::School, far), "{mode:?}: a lamp society abroad stays local");
        }
        let modes: Vec<Mode> = (0..sim.polities.len()).map(|p| sim.polity_mode(p)).collect();
        // the law is put in force (as a bill carried would): a school rises in every district she governs
        {
            let s = sim.seat.as_mut().unwrap();
            s.treasury = 2000.0;
            s.enacted.push(l);
        }
        assert_eq!(sim.grievance(Kind::School, home, y0 + 1, &modes), 0.0, "{mode:?}: with the law in force there is nothing left to ask");
        sim.step(y0 + 1);
        if sim.seat.as_ref().unwrap().over {
            continue;
        }
        for &j in &mine {
            if sim.ruled(j) {
                assert!(sim.regions[j].works.iter().any(|w| w.kind == SCHOOL) || sim.work_blocked(SCHOOL, j).is_some(), "{mode:?}: no school rising in {}", sim.regions[j].name);
            }
        }
    }
    assert!(seats >= 2);
}

/// Item 1007: a council seat found under a Binding plan went from 39% want to 77% within three
/// years, because the law's floor dragged the plan's lever up to a share the realm had never set aside.
#[test]
fn an_inherited_floor_holds_a_lever_and_does_not_drag_it() {
    let law = |key: &str| strata_sim::laws::laws().iter().position(|l| l.id == key).unwrap();
    let mut sim = Sim::new(generate(1, 24), 1);
    for y in 1..=160 {
        sim.step(y);
    }
    let home = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Communal && sim.polities[sim.regions[i].polity].capital_region == i).expect("a council realm at year 160");
    let enacted = &mut sim.polities[sim.regions[home].polity].purse.enacted;
    enacted.clear();
    enacted.push(law("plan_first"));
    sim.take_seat(home, 161);
    let k = strata_sim::player::levers(Mode::Communal).iter().position(|d| d.name == "Plan investment").unwrap();
    let stood = sim.seat.as_ref().unwrap().levers[k];
    assert!(stood < 0.245, "the plan's lever rests under the law's floor");
    sim.step(161);
    assert_eq!(sim.seat.as_ref().unwrap().levers[k], stood, "nobody ordered it, so it stands");
    // the law still bites: it cannot be ordered lower, and what is raised stays raised up to the floor
    sim.set_lever(k, 0.0);
    sim.step(162);
    assert_eq!(sim.seat.as_ref().unwrap().levers[k], stood, "the law keeps it from going lower");
    for b in sim.lever_bounds(k).iter() {
        assert_eq!((b.0, b.2), (stood, Some(law("plan_first"))));
    }
    sim.seat.as_mut().unwrap().levers[k] = 0.3;
    assert_eq!(sim.lever_bounds(k).unwrap().0, 0.245, "above the law's floor, the floor is the law's");
}
