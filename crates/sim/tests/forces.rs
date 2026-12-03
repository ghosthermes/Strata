//! Forces of production open laws (item 25, slice 2): a law that needs more tools a head than
//! the realm has cannot be put to it, by the player or by any other ruler.
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::society::Mode;
use strata_sim::world::generate;

#[test]
fn a_law_waits_for_the_tools_it_needs() {
    let gated: Vec<usize> = (0..laws().len())
        .filter(|&l| laws()[l].tools > 0.0)
        .collect();
    assert!(
        gated.len() >= 3,
        "some laws wait on the forces of production"
    );
    let (mut shut, mut open) = (0, 0);
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seated = false;
        for y in 1..=240 {
            sim.step(y);
            // no realm nobody plays has passed a law its tools a head do not open... when it passed
            for p in 0..sim.polities.len() {
                if let Some(b) = sim.polities[p].purse.bill.as_ref() {
                    assert!(
                        sim.law_open(p, b.law) || sim.tools_a_head(p) >= 0.8 * laws()[b.law].tools,
                        "seed {seed} year {y}: realm {p} tabled a law its tools do not open"
                    );
                }
            }
            if seated {
                continue;
            }
            // sit in the first capitalist or communal realm and try each law of its order
            let Some(p) = (0..sim.polities.len()).find(|&p| {
                sim.polities[p].alive
                    && matches!(sim.polity_mode(p), Mode::Capitalist | Mode::Communal)
            }) else {
                continue;
            };
            seated = true;
            let mut s2 = sim.clone();
            s2.take_seat(s2.polities[p].capital_region, y + 1);
            let mode = s2.polity_mode(p);
            for &l in gated.iter().filter(|&&l| laws()[l].modes.contains(&mode)) {
                let mut t = s2.clone();
                if let Some(s) = t.seat.as_mut() {
                    s.treasury += 1000.0;
                }
                let ok = t.propose(l, y + 1);
                let has = t.tools_a_head(p) >= laws()[l].tools;
                if has {
                    open += 1
                } else {
                    shut += 1
                }
                assert!(
                    !ok || has,
                    "seed {seed}: {} put to a realm with {:.1} tools a head",
                    laws()[l].label,
                    t.tools_a_head(p)
                );
                // and the same realm with the tools for it may
                let mut u = s2.clone();
                if let Some(s) = u.seat.as_mut() {
                    s.treasury += 1000.0;
                }
                for r in u.regions.iter_mut().filter(|r| r.polity == p) {
                    r.tools = r.tools.max(laws()[l].tools + 0.5);
                }
                let done = u
                    .seat
                    .as_ref()
                    .map_or(true, |s| s.enacted.contains(&l) || s.bill.is_some());
                assert!(
                    done || u.propose(l, y + 1),
                    "seed {seed}: {} refused with the tools for it",
                    laws()[l].label
                );
            }
        }
    }
    eprintln!("gated laws tried: {shut} shut, {open} open");
}
