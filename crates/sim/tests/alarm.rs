//! Alarm (0.40, item 325): encirclement that grows with a commune's success.
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::war::LEAD_FULL;
use strata_sim::world::generate;

fn owning(m: Mode) -> bool {
    matches!(m, Mode::Tributary | Mode::Capitalist | Mode::Directorate)
}

/// Worlds at year `at` with a commune `p` that has an owning realm `q` on its border.
fn bordered(at: i32) -> Vec<(Sim, usize, usize)> {
    let mut found = Vec::new();
    for seed in 1..=12u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=at {
            sim.step(y);
        }
        let pair = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive && sim.polity_mode(p) == Mode::Communal).find_map(|p| sim.neighbours_of(p).into_iter().find(|&q| owning(sim.polity_mode(q)) && sim.living_of(q) > 0.0).map(|q| (p, q)));
        if let Some((p, q)) = pair {
            found.push((sim, p, q));
        }
    }
    found
}

/// Set what the working people of realm `p` live on to `x` times what those of `q` do.
fn set_lead(sim: &mut Sim, p: usize, q: usize, x: f64) {
    let (mine, theirs) = (sim.living_of(p), sim.living_of(q));
    for r in sim.regions.iter_mut().filter(|r| r.polity == p) {
        if let Some(e) = r.exploited() {
            r.classes[e].income *= x * theirs / mine;
        }
    }
}

#[test]
fn an_owning_realm_is_alarmed_as_far_as_the_commune_out_lives_it() {
    let worlds = bordered(160);
    assert!(worlds.len() >= 4, "only {} worlds with a commune beside an owning realm", worlds.len());
    for (sim, p, q) in worlds {
        let felt = |x: f64| {
            let mut s = sim.clone();
            for r in s.regions.iter_mut().filter(|r| r.polity == q) {
                r.alarm = 1.0;
            }
            set_lead(&mut s, p, q, x);
            s.alarm_toward(q, p)
        };
        assert_eq!(felt(0.8), 0.0, "a commune that lives worse alarms nobody");
        assert!(felt(1.0) < 1e-9);
        assert!((felt(1.0 + LEAD_FULL / 2.0) - 0.5).abs() < 1e-6, "half the lead, half the alarm: {}", felt(1.0 + LEAD_FULL / 2.0));
        assert!((felt(1.0 + LEAD_FULL) - 1.0).abs() < 1e-6 && (felt(3.0) - 1.0).abs() < 1e-6, "full at half again as well, and no more than full");
        // and a commune alarms nobody who is not alarmed at all
        let mut calm = sim.clone();
        for r in calm.regions.iter_mut() {
            r.alarm = 0.0;
        }
        set_lead(&mut calm, p, q, 3.0);
        assert_eq!(calm.alarm_toward(q, p), 0.0);
    }
}

/// Paired forks of one year: the same world and the same commune out-living its neighbour,
/// the neighbour's rulers already alarmed in the one and not yet in the other. The alarmed
/// buy more arms, and pay for them out of their own table.
#[test]
fn the_alarmed_arm_out_of_their_rulers_table() {
    let (mut seen, mut more, mut ate_less) = (0, 0, 0);
    for (sim, p, q) in bordered(160) {
        let (mut alarmed, mut calm) = (sim.clone(), sim.clone());
        for (s, a) in [(&mut alarmed, 1.0), (&mut calm, 0.0)] {
            set_lead(s, p, q, 2.5);
            for r in s.regions.iter_mut().filter(|r| r.polity == q) {
                r.alarm = a;
            }
            s.step(161);
        }
        // (a fork read only while both realms keep their order through the year: a commune that
        // falls in it alarms nobody, seen at 0.89 when a world's commune collapsed that year)
        if [p, q].iter().any(|&x| alarmed.polity_mode(x) != sim.polity_mode(x) || calm.polity_mode(x) != sim.polity_mode(x)) {
            continue;
        }
        // (nor while the alarmed realm keeps the same land: a region it takes at a peace in the
        // year brings the alarm it had under its old masters, seen at 0.32 in the calm fork
        // once war plans let raids and seizures settle within a year, 0.139)
        let land = |s: &Sim| s.regions.iter().map(|r| r.polity == q).collect::<Vec<_>>();
        if land(&alarmed) != land(&sim) || land(&calm) != land(&sim) {
            continue;
        }
        seen += 1;
        let of = |s: &Sim| {
            let rs: Vec<_> = s.regions.iter().filter(|r| r.polity == q && owning(r.mode)).collect();
            let n = rs.len().max(1) as f64;
            (rs.iter().map(|r| r.alarm).sum::<f64>() / n, rs.iter().map(|r| r.arms).sum::<f64>() / n, rs.iter().filter_map(|r| r.ruling().map(|k| r.classes[k].income)).sum::<f64>() / n)
        };
        let ((a1, arms1, inc1), (a0, arms0, inc0)) = (of(&alarmed), of(&calm));
        // (alarm takes hold by thirds: the calm fork is a third alarmed after its first year)
        // (the alarmed fork stays well ahead, though not always whole: its rulers' arms are bought
        // out of their own table in the year, and in a world in ten that alone narrows the lead
        // it fears, seen at 0.68)
        assert!(a1 > a0 + 0.4 && (a0 - 0.3).abs() < 0.01, "alarm {a1:.2} and {a0:.2}");
        // (how much more depends on what the rulers have: no more than two fifths of their table,
        // so rulers with a thin table are at that bound alarmed by a third or wholly: seen since
        // 0.54, when a realm nobody plays carries its owners' laws and some tables thinned)
        assert!(arms1 + 1e-3 >= arms0 && arms0 > 0.0, "the alarmed buy arms: {arms1:.3} against {arms0:.3}");
        more += (arms1 > arms0 + 1e-3) as usize;
        // (rulers at the two-fifths bound in both forks buy the same and eat the same: the one
        // world the count above allows, seen at 0.89 in a one-province capitalist realm)
        let bound = arms1 <= arms0 + 1e-3;
        // (W2, 0.137: one world may go the other way. The alarmed realm trades with the commune
        // less and with its other neighbours more, and a neighbour at war now buys coal and ore
        // for its army at war prices: seen once in ten worlds, an alarmed realm at peace whose
        // trade grew 4% and whose rulers ate 9% more for it)
        ate_less += (inc1 < inc0 || (bound && inc1 <= inc0 + 1e-6)) as usize;
        assert!(inc1 < inc0 * 1.15, "their rulers eat no more than trade can explain: {inc1:.2} against {inc0:.2}");
    }
    assert!(seen >= 3, "{seen} worlds read");
    assert!(ate_less + 1 >= seen, "the alarmed rulers ate less in only {ate_less} of {seen} worlds");
    assert!(more + 1 >= seen, "the alarmed bought more in only {more} of {seen} worlds");
}

/// A realm the player rules is never alarmed for her: her arms and her border are hers to set.
#[test]
fn the_players_own_realm_is_never_alarmed_for_her() {
    let mut tried = 0;
    for (mut sim, p, q) in bordered(160) {
        let seat = sim.polities[q].capital_region;
        sim.take_seat(seat, 161);
        if sim.player_polity() != Some(q) {
            continue;
        }
        for y in 161..=166 {
            set_lead(&mut sim, p, q, 3.0);
            sim.step(y);
        }
        let Some(me) = sim.player_polity() else { continue };
        tried += 1;
        assert!(sim.regions.iter().filter(|r| r.polity == me).all(|r| r.alarm == 0.0 && r.arms == 0.0 || r.mode == Mode::Communal), "the player's realm was armed for her");
    }
    assert!(tried >= 3, "only {tried} seats to try");
}
