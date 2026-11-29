//! Bot playtests: play styles x starting modes x worlds, measured. `cargo run --release --example playtest`
//! Each bot is a crude policy. The point is to find where the game has no decision in it:
//! a style that always wins, a lever that never matters, a system nobody needs to touch.
use strata_sim::dilemmas::dilemmas;
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::player::levers;
use strata_sim::society::Mode;
use strata_sim::world::generate;

#[derive(Clone, Copy, PartialEq, Debug)]
enum Bot { Idle, Squeeze, Reform, Warlord, Rescue, Opt0, Opt1 }

struct Run { first_reign: i32, reigns: usize, peak: f64, dilemmas: u32, laws: usize, regions_delta: i32, wars: u32, opt: [u32; 3], end_mode: Mode }

fn seat_for(sim: &Sim, mode: Mode) -> Option<usize> {
    (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
        .or_else(|| (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()))
}

fn play(seed: u64, start: i32, mode: Mode, bot: Bot, years: i32) -> Option<Run> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=start { sim.step(y); }
    let home = seat_for(&sim, mode)?;
    sim.take_seat(home, start + 1);
    let me0 = sim.player_polity().unwrap();
    let regions0 = sim.regions.iter().filter(|r| r.polity == me0).count() as i32;
    let mut run = Run { first_reign: 0, reigns: 1, peak: 0.0, dilemmas: 0, laws: 0, regions_delta: 0, wars: 0, opt: [0; 3], end_mode: mode };
    let mut reign_mode = mode;
    for y in start + 1..=start + years {
        let m = sim.seat.as_ref().unwrap().mode();
        if m != reign_mode { reign_mode = m; }
        let defs = levers(m);
        let set = |sim: &mut Sim, frac: f64| { for (k, d) in defs.iter().enumerate() { let v = if frac < 0.5 { d.lo + (d.default - d.lo) * frac * 2.0 } else { d.default + (d.hi - d.default) * (frac - 0.5) * 2.0 }; sim.set_lever(k, v); } };
        let home = sim.seat.as_ref().unwrap().region;
        let unrest = sim.regions[home].unrest;
        match bot {
            Bot::Idle | Bot::Opt0 | Bot::Opt1 => {}
            Bot::Squeeze | Bot::Warlord => { sim.set_lever(0, defs[0].hi); }
            Bot::Reform => { sim.set_lever(0, defs[0].lo); }
            Bot::Rescue => { if unrest > 0.5 { sim.set_lever(0, defs[0].lo); } else { set(&mut sim, 0.5); sim.set_lever(0, defs[0].hi); } }
        }
        // dilemmas
        if let Some(p) = sim.seat.as_ref().unwrap().pending.clone() {
            if p.answer.is_none() && p.year == y - 1 {
                run.dilemmas += 1;
                let n = dilemmas()[p.dilemma].options.len();
                let pick = match bot { Bot::Idle => n - 1, Bot::Reform | Bot::Rescue | Bot::Opt0 => 0, _ => 1.min(n - 1) };
                if sim.answer(pick) { run.opt[pick.min(2)] += 1 } else { run.opt[(n - 1).min(2)] += 1 }
            }
        }
        // laws
        if !matches!(bot, Bot::Idle | Bot::Opt0 | Bot::Opt1) && sim.seat.as_ref().unwrap().bill.is_none() {
            let want = match bot { Bot::Reform | Bot::Rescue => "reform", _ => "reaction" };
            if let Some(&(l, _)) = sim.open_laws().iter().find(|&&(l, done)| !done && laws()[l].kind == want) { sim.propose(l, y); }
        }
        if !matches!(bot, Bot::Idle | Bot::Opt0 | Bot::Opt1) { sim.push_bill(); }
        // war
        if bot == Bot::Warlord {
            let me = sim.player_polity().unwrap();
            if sim.wars_on.is_empty() {
                let mine = sim.military(me);
                if let Some(&t) = sim.neighbours_of(me).iter().find(|&&q| sim.military(q) < 0.8 * mine) { if sim.player_declare(t, y) { run.wars += 1; } }
            } else if sim.peace_open(0, y)[1] { sim.make_peace(0, 1, y); }
        } else if !sim.wars_on.is_empty() && sim.peace_open(0, y)[0] { sim.make_peace(0, 0, y); }
        sim.step(y);
        let s = sim.seat.as_ref().unwrap();
        if s.reigns.len() > run.reigns { if run.first_reign == 0 { run.first_reign = y - start; } run.reigns = s.reigns.len(); }
        if run.reigns == 1 { run.peak = run.peak.max(s.line.last().map(|p| p.1).unwrap_or(0.0)); run.laws = s.enacted.len(); }
    }
    if run.first_reign == 0 { run.first_reign = years; }
    let me = sim.player_polity().unwrap();
    run.regions_delta = sim.regions.iter().filter(|r| r.polity == me).count() as i32 - regions0;
    run.end_mode = sim.seat.as_ref().unwrap().mode();
    Some(run)
}

fn main() {
    let seeds: Vec<u64> = (1..=24).collect();
    println!("{:<12} {:<9} {:>3} | {:>10} {:>8} {:>7} {:>6} {:>5} {:>7} {:>5}", "mode", "bot", "n", "1st reign", "peak", "reigns", "dil/10y", "laws", "regions", "wars");
    for (mode, start) in [(Mode::Tributary, 0), (Mode::Capitalist, 120), (Mode::Directorate, 160), (Mode::Communal, 160)] {
        if let Some(only) = std::env::args().nth(1) { if only != mode.name() { continue; } }
        for bot in [Bot::Idle, Bot::Opt0, Bot::Opt1, Bot::Squeeze, Bot::Reform, Bot::Rescue, Bot::Warlord] {
            let runs: Vec<Run> = seeds.iter().filter_map(|&s| play(s, start, mode, bot, 100)).collect();
            if runs.is_empty() { continue; }
            let n = runs.len() as f64;
            let avg = |f: &dyn Fn(&Run) -> f64| runs.iter().map(|r| f(r)).sum::<f64>() / n;
            let mut fr: Vec<i32> = runs.iter().map(|r| r.first_reign).collect(); fr.sort();
            println!("{:<12} {:<9} {:>3} | {:>4} ({:>2}-{:>3}) {:>8.0} {:>7.1} {:>6.1} {:>5.1} {:>+7.1} {:>5.1}",
                mode.name(), format!("{:?}", bot), runs.len(), fr[fr.len() / 2], fr[0], fr[fr.len() - 1], avg(&|r| r.peak), avg(&|r| r.reigns as f64), avg(&|r| r.dilemmas as f64) / 10.0, avg(&|r| r.laws as f64), avg(&|r| r.regions_delta as f64), avg(&|r| r.wars as f64));
        }
    }
}
