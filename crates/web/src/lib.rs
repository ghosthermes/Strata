//! Strata in the browser. The engine runs here, in WebAssembly; the page only draws.
//! A plain C ABI: JavaScript calls these functions and reads JSON strings back out of
//! wasm memory with `out_ptr()` and `out_len()`.

mod geo;
use std::cell::RefCell;
use std::fmt::Write;
use strata_sim::history::Sim;
use strata_sim::json::{esc, list, num};
use strata_sim::player::{decisions, levers, line_name, ruler_name};
use strata_sim::society::{ClassKind, ROTOR_NAMES, CELLS};
use strata_sim::world::{fingerprint, generate_gen, regions_of, GEN};

struct Game {
    sim: Sim,
    year: i32,
    /// Months already run of the year after `year`.
    month: usize,
    /// Days already run of that month.
    day: usize,
    sent_events: usize,
    sent_figures: usize,
    /// The map's print, taken once: the world never changes in play, and a generator 2 world
    /// costs milliseconds to print, which every month's autosave asked for at full speed.
    map: u32,
    /// The last eleven years' close, for the trends on the page (item 425): see `Past`.
    past: Past,
}

/// What each region stood at as each of the last years closed, for the trends beside the
/// figures (item 425, after the outside QA report of 5 Dec: "trends would help me understand
/// whether I'm observing recovery, stagnation, or the beginning of another crisis"). Thesis:
/// the page can keep what it has shown. Counter: a player arrives in year 80 or 160 with ten
/// years already lived, and a page that remembers only what it showed starts every trend
/// blank. Synthesis: the history run to the start is sampled as it runs, the days played
/// after it at each year's close, here beside the engine and not in it, so a replayed save
/// rebuilds the same trends and the engine is untouched. Per year: the year, each region's
/// people, tools a head, unrest, the exploited's clarity and organisation, strain and hunger
/// (the frame's own figures), and the seat's treasury once there is a seat.
///
/// A history that opens (item 424, the same report: "let me click the historical events and
/// inspect the economic and social conditions that produced them"). Thesis: the engine writes
/// each legend line, so the engine should keep its figures with it. Counter: the legends are
/// the engine's own record and every save replays them; a field added there is engine state,
/// and the figures are already in hand here as the world runs. Synthesis: kept here too. Each
/// region as the last year closed (`last`), and for each legend line in order, the figures of
/// its region the year before and as the line was written, with the world's means beside them
/// (`notes`, one per legend line, `None` where a line has no region).
#[derive(Clone, Default)]
struct Past {
    years: Vec<(i32, Vec<[f32; 7]>, f32)>,
    last: Vec<[f32; 9]>,
    notes: Vec<Option<[f32; 21]>>,
}
const PAST_YEARS: usize = 11;

/// The seven figures of `sample`, then the region's order and its realm.
fn sample9(sim: &Sim) -> Vec<[f32; 9]> {
    sample(sim)
        .into_iter()
        .zip(sim.regions.iter())
        .map(|(a, r)| [a[0], a[1], a[2], a[3], a[4], a[5], a[6], r.mode.index() as f32, r.polity as f32])
        .collect()
}

/// Notes for the legend lines written since the last call: before (9), as written (9), and the
/// world's means the year before (tools a head, unrest, hunger, by people).
fn note(past: &mut Past, sim: &Sim) {
    if past.notes.len() >= sim.events.len() {
        return;
    }
    let now = sample9(sim);
    let pop: f32 = past.last.iter().map(|b| b[0]).sum::<f32>().max(1.0);
    let mean = |k: usize| past.last.iter().map(|b| b[k] * b[0]).sum::<f32>() / pop;
    let world = [mean(1), mean(2), mean(6)];
    while past.notes.len() < sim.events.len() {
        let e = &sim.events[past.notes.len()];
        past.notes.push(e.region.and_then(|r| {
            let (b, a) = (past.last.get(r)?, now.get(r)?);
            let mut o = [0.0f32; 21];
            o[..9].copy_from_slice(b);
            o[9..18].copy_from_slice(a);
            o[18..].copy_from_slice(&world);
            Some(o)
        }));
    }
}

fn sample(sim: &Sim) -> Vec<[f32; 7]> {
    sim.regions
        .iter()
        .map(|r| {
            let ex = r.exploited();
            [
                r.pop as f32,
                r.tools as f32,
                r.unrest as f32,
                ex.map(|e| r.classes[e].clarity).unwrap_or(0.0) as f32,
                ex.map(|e| r.classes[e].org).unwrap_or(0.0) as f32,
                r.tension as f32,
                r.deprivation as f32,
            ]
        })
        .collect()
}

fn keep(past: &mut Past, year: i32, sim: &Sim) {
    let t = sim.seat.as_ref().map(|s| s.treasury as f32).unwrap_or(f32::NAN);
    past.years.push((year, sample(sim), t));
    if past.years.len() > PAST_YEARS {
        past.years.remove(0);
    }
}

thread_local! {
    static GAME: RefCell<Option<Game>> = const { RefCell::new(None) };
    /// The world of a new game as it stood before anyone took a seat, kept while the player is
    /// still choosing who to play (`reseat`), and let go at the first day played.
    static UNSEATED: RefCell<Option<(Sim, i32, u32, Past)>> = const { RefCell::new(None) };
    static OUT: RefCell<String> = const { RefCell::new(String::new()) };
    /// Forecasts under way: a lever's in slot 0, a works' in slot 1 (`Fore`).
    static FORE: RefCell<[Option<Fore>; 2]> = const { RefCell::new([None, None]) };
}

fn put(s: String) -> *const u8 {
    OUT.with(|o| {
        *o.borrow_mut() = s;
        o.borrow().as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn out_ptr() -> *const u8 {
    OUT.with(|o| o.borrow().as_ptr())
}

#[no_mangle]
pub extern "C" fn out_len() -> usize {
    OUT.with(|o| o.borrow().len())
}

/// The balance sheet as written (`strata_sim::balance`, item 570): `[[name, figure], ...]`.
#[no_mangle]
pub extern "C" fn balance_json() -> *const u8 {
    let rows: Vec<String> = strata_sim::balance::written().iter().map(|(n, v)| format!("[\"{n}\",{v}]")).collect();
    put(format!("[{}]", rows.join(",")))
}

/// Try one figure of the balance sheet for this page load, by its place in `balance_json`.
/// Heard only before the first world is made. 1 if it was taken.
#[no_mangle]
pub extern "C" fn balance_try(index: u32, value: f64) -> u32 {
    strata_sim::balance::try_figure(index as usize, value) as u32
}

/// Start a world. `seat` is a region index whose polity you will rule, or -1 for the
/// most populous region's polity.
#[no_mangle]
pub extern "C" fn new_game(seed: u32, seat: i32) {
    new_game_at(seed, seat, 0)
}

/// Start a world that has already run `start` years on its own, then take the seat.
/// A later start is how you begin as capital, a Directorate or the councils: history
/// has to have produced them first.
#[no_mangle]
pub extern "C" fn new_game_at(seed: u32, seat: i32, start: i32) {
    new_game_gen(seed, seat, start, GEN);
}

/// The generator new worlds come from (`world::GEN`). A save records it.
#[no_mangle]
pub extern "C" fn gen() -> u32 {
    GEN
}

/// The map of the game in hand, as a 32-bit fingerprint of everything the generator made.
/// A save records it beside the history checksum, so a load can tell "same map, other
/// history" from "other map".
#[no_mangle]
pub extern "C" fn map_print() -> u32 {
    GAME.with(|g| g.borrow().as_ref().map(|game| game.map).unwrap_or(0))
}

/// As `new_game_at`, on generator `gen` (item 285): an older save rebuilds the map it was
/// played on. A generator this engine never had falls back to the current one; the page
/// asks `gen` first and says so.
#[no_mangle]
pub extern "C" fn new_game_gen(seed: u32, seat: i32, start: i32, gen: u32) {
    // the old game goes first: a world of the Ground is large, and two at once would double
    // what the page holds (a browser never gives back memory it has taken)
    GAME.with(|g| *g.borrow_mut() = None);
    UNSEATED.with(|u| *u.borrow_mut() = None);
    let world = generate_gen(seed as u64, regions_of(gen), gen).unwrap_or_else(|| generate_gen(seed as u64, regions_of(GEN), GEN).unwrap());
    let map = {
        let h = fingerprint(&world);
        (h ^ (h >> 32)) as u32
    };
    let mut sim = Sim::new(world, seed as u64);
    let mut past = Past { last: sample9(&sim), ..Past::default() };
    note(&mut past, &sim);
    if start < PAST_YEARS as i32 {
        keep(&mut past, 0, &sim);
    }
    run_years(&mut sim, &mut past, 0, start);
    // History up to the start does not depend on who will sit where: keep it, so that choosing
    // another realm is a copy and a seat, not the whole history again (Raven's QA note of
    // 5 Dec 6:36 PM PT: picking a realm froze the page for about ten seconds).
    UNSEATED.with(|u| *u.borrow_mut() = Some((sim.clone(), start, map, past.clone())));
    seat_game(sim, seat, start, map, past);
}

/// The years after `from`, up to and including `to`, of a world nobody is seated in, with the
/// page's record of them (`Past`) kept as they run.
fn run_years(sim: &mut Sim, past: &mut Past, from: i32, to: i32) {
    for y in from + 1..=to {
        sim.step(y);
        note(past, sim);
        past.last = sample9(sim);
        if y > to - PAST_YEARS as i32 {
            keep(past, y, sim);
        }
    }
}

/// Run the unseated world just made on to year `start`, and offer it as a new game there: 1 if
/// done, 0 if there is no unseated world or it already stands past that year, when the caller
/// makes the world whole (item 867, approved by Ghosthermes 2026-12-23). Thesis: a later start
/// is a new game, so it is made from the Severance. Counter: nothing before the seat depends on
/// the year of arrival, so year 160 passes through year 80 exactly as it stood, and making it
/// again pays for the ground and eighty years a second time. Synthesis: the same yearly step,
/// on the same state, from where the world stands. The game that results is the one
/// `new_game_gen` makes at that start, bit for bit (`run_on_is_the_same_world`).
#[no_mangle]
pub extern "C" fn run_on(start: i32) -> i32 {
    if !UNSEATED.with(|u| u.borrow().as_ref().is_some_and(|w| w.1 <= start)) {
        return 0;
    }
    // (as in `new_game_gen`, the old game goes first, so two worlds are held and never three)
    GAME.with(|g| *g.borrow_mut() = None);
    let Some((mut sim, from, map, mut past)) = UNSEATED.with(|u| u.borrow_mut().take()) else { return 0 };
    run_years(&mut sim, &mut past, from, start);
    UNSEATED.with(|u| *u.borrow_mut() = Some((sim.clone(), start, map, past.clone())));
    seat_game(sim, -1, start, map, past);
    1
}

/// Choose another seat in the world just made, without making it again: 1 if done, 0 if there
/// is no unseated world to choose in (a day has been played, or no game was made), when the page
/// falls back to `new_game_gen`. The game that results is the one `new_game_gen` would make with
/// this seat, bit for bit.
#[no_mangle]
pub extern "C" fn reseat(seat: i32) -> i32 {
    let Some((sim, start, map, past)) = UNSEATED.with(|u| u.borrow().as_ref().map(|(s, y, m, p)| (s.clone(), *y, *m, p.clone()))) else { return 0 };
    GAME.with(|g| *g.borrow_mut() = None);
    seat_game(sim, seat, start, map, past);
    1
}

fn seat_game(mut sim: Sim, seat: i32, start: i32, map: u32, past: Past) {
    let home = if seat >= 0 && (seat as usize) < sim.regions.len() {
        seat as usize
    } else {
        // The seat offered first is where a new player starts, so it should be a calm one: the
        // most populous capital whose whole realm the seat screen would call calm (hunger to a
        // quarter, unrest to a fifth, strain to 1.2, by the same measure as the page). Failing
        // that, the most populous region not already on the edge; failing that, any.
        let realm_calm = |i: &usize| {
            let (p, m) = (sim.regions[*i].polity, sim.regions[*i].mode);
            if sim.polities[p].capital_region != *i {
                return false;
            }
            let mine: Vec<&strata_sim::history::Region> = sim.regions.iter().filter(|r| r.polity == p && r.mode == m).collect();
            let pop: f64 = mine.iter().map(|r| r.pop).sum::<f64>().max(1.0);
            let avg = |f: &dyn Fn(&strata_sim::history::Region) -> f64| mine.iter().map(|r| f(r) * r.pop).sum::<f64>() / pop;
            avg(&|r| r.deprivation) <= 0.25 && avg(&|r| r.unrest) <= 0.2 && mine.iter().all(|r| r.tension <= 1.2)
        };
        // (Item 658. The start card called that seat calm and the realm's page then opened on a
        // rupture meter reading Tense or Breaking: in seven of ten worlds tried on 22 Dec. The
        // card's measure is hunger, unrest and strain; the meter reads how near the order's
        // sharpest contradiction stands to its limit. So the seat offered first is also calm by
        // the meter, by the page's own bands (riskLevel in page/14-panes.js), where one is.)
        let meter_calm = |i: &usize| {
            let k = sim.risk(*i, start + 1);
            if strata_sim::triangles::switched(sim.regions[*i].mode) {
                if k.grace > 0 {
                    k.near < 1.0
                } else {
                    k.chance <= 0.0 && k.near < 0.8 && k.ahead.is_none()
                }
            } else if k.grace > 0 {
                k.near < 0.6
            } else {
                k.chance <= 0.0 && k.near < 0.6
            }
        };
        // (Item 720. A save that chose no seat is replayed from the seat its world offered then.
        // Seat -2 asks for the seat as it was offered before item 658, so those games come back
        // as they were. The page records the seat offered in every save made since.)
        let as_before_658 = seat == -2;
        let both_calm = |i: &usize| !as_before_658 && realm_calm(i) && meter_calm(i);
        let calm = |i: &usize| sim.regions[*i].unrest < 0.3 && sim.regions[*i].deprivation < 0.4 && sim.regions[*i].tension < 2.0;
        let by_pop = |a: &usize, b: &usize| sim.regions[*a].pop.partial_cmp(&sim.regions[*b].pop).unwrap();
        (0..sim.regions.len()).filter(both_calm).max_by(by_pop).or_else(|| (0..sim.regions.len()).filter(realm_calm).max_by(by_pop)).or_else(|| (0..sim.regions.len()).filter(calm).max_by(by_pop)).unwrap_or_else(|| (0..sim.regions.len()).max_by(by_pop).unwrap())
    };
    // sit in the capital of that region's polity if it has one of the same mode; else here
    sim.take_seat(home, start + 1);
    // the past is sent too: the player is fresh, the world is not, and the legends say how it got here
    let (ev, fig) = (0, 0);
    GAME.with(|g| *g.borrow_mut() = Some(Game { sim, year: start, month: 0, day: 0, sent_events: ev, sent_figures: fig, map, past }));
}

/// A fingerprint of the world as it stands: the date and every region's people, tools, mood,
/// hunger, mode and ruler, bit for bit. A save carries it, and after the save is replayed the
/// two are compared: equal means history came out the same as the one that was played.
#[no_mangle]
pub extern "C" fn checksum() -> u32 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return 0 };
        let mut h: u32 = 0x811c9dc5;
        let mut eat = |x: u64| {
            for b in x.to_le_bytes() {
                h = (h ^ b as u32).wrapping_mul(0x01000193);
            }
        };
        eat(game.year as u64);
        eat(game.month as u64);
        eat(game.day as u64);
        for r in &game.sim.regions {
            eat(r.pop.to_bits());
            eat(r.tools.to_bits());
            eat(r.unrest.to_bits());
            eat(r.deprivation.to_bits());
            eat(r.mode as u64);
            eat(r.polity as u64);
        }
        eat(game.sim.figures.len() as u64);
        eat(game.sim.causes.len() as u64);
        for w in &game.sim.wars_on {
            eat(w.score.to_bits());
            eat(w.offer.map(|t| t as u64 + 1).unwrap_or(0));
        }
        h
    })
}

/// What a lever setting would do. The game is copied, lever `k` is set to `v` in the copy,
/// and the copy is run `years` on with nothing else changed; where the realm then stands is
/// reported and the copy thrown away. The game itself is not touched. This is done `rolls`
/// times, each copy with its own dice (the same set for every setting asked about in one
/// year, so settings compare fairly): it is how things could go, not what will happen.
#[no_mangle]
pub extern "C" fn forecast(k: u32, v: f64, years: u32, rolls: u32, first: u32) -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        // several copies, each with its own dice: where the survivors stand, and how many fell
        let (mut line, mut unrest, mut held, mut fell) = (0.0, 0.0, 0u32, 0u32);
        // (`first` lets the page ask for one roll at a time, so a slow phone is never held long)
        for roll in first..first + rolls.max(1) {
            let mut f = fore_lever(game, k, v, years, roll);
            fore_days(&mut f, usize::MAX);
            match lever_stands(&f) {
                None => fell += 1,
                Some((l, u)) => {
                    line += l;
                    unrest += u;
                    held += 1;
                }
            }
        }
        let n = held.max(1) as f64;
        put(format!("{{\"line\":{},\"unrest\":{},\"fell\":{},\"rolls\":{}}}", num(line / n, 2), num(unrest / n, 3), fell, rolls.max(1)))
    })
}

/// A forecast under way (item 862). Thesis: a forecast is one call, a copy of the game run years
/// on, so its answer is one moment of the game. Counter: five years of days in one call held the
/// page for a fifth of a second, a hundred times over for one page of levers, and ten years
/// twice over for a works. Synthesis: the copy is kept here between calls and run on a few days
/// at a time (`fore_run`), from the same copy, the same dice and the same days, so the answer is
/// the one call's answer to the last digit; `forecast` and `forecast_works` are now these same
/// steps run without a rest.
struct Fore {
    sim: Sim,
    /// The date the copy was taken, and the days each run lasts.
    start: (i32, usize, usize),
    span: usize,
    year: i32,
    month: usize,
    day: usize,
    /// Days still to run of the run now under way.
    left: usize,
    kind: ForeKind,
}

enum ForeKind {
    /// A lever's setting: `reigns` as the copy was taken, `gone` once the realm fell or the reign ended.
    Lever { reigns: usize, gone: bool },
    /// A works: the copy without the order waits its turn (`base`), on the same dice.
    Works { i: usize, years: u32, now: String, with: Option<String>, base: Option<Sim> },
}

fn fore_lever(game: &Game, k: u32, v: f64, years: u32, roll: u32) -> Fore {
    let mut sim = game.sim.clone();
    sim.set_lever(k as usize, v);
    sim.reroll(game.year as u64 * 16 + roll as u64);
    let reigns = sim.seat.as_ref().map(|s| s.reigns.len()).unwrap_or(0);
    let span = years as usize * strata_sim::goods::MONTHS * strata_sim::goods::DAYS;
    Fore { sim, start: (game.year, game.month, game.day), span, year: game.year, month: game.month, day: game.day, left: span, kind: ForeKind::Lever { reigns, gone: false } }
}

fn fore_works(game: &Game, g: u32, i: usize, m: i32, years: u32, roll: u32) -> Option<Fore> {
    if i >= game.sim.regions.len() {
        return None;
    }
    let copy = |change: bool| -> Option<Sim> {
        let mut sim = game.sim.clone();
        if change {
            if m >= 0 {
                // one building's method, or (g past the goods) every building's
                for k in 0..strata_sim::goods::N {
                    if (g as usize) >= strata_sim::goods::N || k == g as usize {
                        sim.set_method(k, m);
                    }
                }
            } else {
                if !sim.order_building(g as usize, i) {
                    return None;
                }
                let last = sim.seat.as_ref().map(|s| s.sites.len()).unwrap_or(1).saturating_sub(1);
                sim.hurry_site(last);
            }
        }
        sim.reroll(game.year as u64 * 16 + 7 + roll as u64);
        Some(sim)
    };
    let sim = copy(true)?;
    let base = copy(false);
    let span = years as usize * strata_sim::goods::MONTHS * strata_sim::goods::DAYS;
    let kind = ForeKind::Works { i, years, now: works_snapshot(&game.sim, i), with: None, base };
    Some(Fore { sim, start: (game.year, game.month, game.day), span, year: game.year, month: game.month, day: game.day, left: span, kind })
}

/// Run a forecast's copy on by at most `days`. Returns the days still to run (0: it is done).
fn fore_days(f: &mut Fore, mut days: usize) -> usize {
    loop {
        while days > 0 && f.left > 0 {
            f.sim.day(f.year + 1, f.month, f.day);
            days -= 1;
            f.left -= 1;
            f.day += 1;
            if f.day == strata_sim::goods::DAYS {
                f.day = 0;
                f.month += 1;
            }
            if f.month == strata_sim::goods::MONTHS {
                f.month = 0;
                f.year += 1;
            }
            if let ForeKind::Lever { reigns, gone } = &mut f.kind {
                if f.day == 0 && f.sim.seat.as_ref().map(|s| s.over || s.reigns.len() > *reigns).unwrap_or(true) {
                    *gone = true;
                    f.left = 0;
                }
            }
        }
        if f.left > 0 {
            return f.left;
        }
        // the copy with the order has run: the copy without it runs the same days
        match &mut f.kind {
            ForeKind::Works { i, with, base, .. } if with.is_none() => {
                *with = Some(works_snapshot(&f.sim, *i));
                let Some(b) = base.take() else { return 0 };
                f.sim = b;
                (f.year, f.month, f.day) = f.start;
                f.left = f.span;
            }
            _ => return 0,
        }
    }
}

/// Where a lever's copy stands at its end (its line and its unrest), or `None` if the realm fell.
fn lever_stands(f: &Fore) -> Option<(f64, f64)> {
    if let ForeKind::Lever { gone: true, .. } = f.kind {
        return None;
    }
    let sim = &f.sim;
    let realm = sim.realm();
    let pop: f64 = realm.iter().map(|&i| sim.regions[i].pop).sum::<f64>().max(1.0);
    let line = sim.seat.as_ref().and_then(|s| s.line.last().map(|p| p.1)).unwrap_or(0.0);
    Some((line, realm.iter().map(|&i| sim.regions[i].unrest * sim.regions[i].pop).sum::<f64>() / pop))
}

/// A finished forecast's answer, as `forecast` (one roll) and `forecast_works` give it.
fn fore_answer(f: &Fore) -> String {
    match &f.kind {
        ForeKind::Lever { .. } => match lever_stands(f) {
            None => format!("{{\"line\":{},\"unrest\":{},\"fell\":1,\"rolls\":1}}", num(0.0, 2), num(0.0, 3)),
            Some((l, u)) => format!("{{\"line\":{},\"unrest\":{},\"fell\":0,\"rolls\":1}}", num(l, 2), num(u, 3)),
        },
        ForeKind::Works { i, years, now, with, base } => {
            // (the last copy to run is the one without the order, unless it could not be made)
            let (with, base) = match with {
                Some(w) if base.is_none() => (w.clone(), works_snapshot(&f.sim, *i)),
                Some(w) => (w.clone(), "null".into()),
                None => (works_snapshot(&f.sim, *i), "null".into()),
            };
            format!("{{\"now\":{},\"base\":{},\"with\":{},\"years\":{}}}", now, base, with, years)
        }
    }
}

/// Begin one roll of a lever's forecast in slot 0, as `forecast(k, v, years, 1, roll)` would
/// run it. Returns the days to run, or -1 with no game.
#[no_mangle]
pub extern "C" fn fore_begin(k: u32, v: f64, years: u32, roll: u32) -> i32 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return -1 };
        let f = fore_lever(game, k, v, years, roll);
        let left = f.left as i32;
        FORE.with(|s| s.borrow_mut()[0] = Some(f));
        left
    })
}

/// Begin one roll of a works forecast in slot 1, as `forecast_works` would run it. Returns the
/// days to run, or -1 if there is nothing to forecast (no game, or the order cannot be given).
#[no_mangle]
pub extern "C" fn fore_works_begin(g: u32, i: u32, m: i32, years: u32, roll: u32) -> i32 {
    GAME.with(|gm| {
        let gm = gm.borrow();
        let Some(f) = gm.as_ref().and_then(|game| fore_works(game, g, i as usize, m, years, roll)) else {
            FORE.with(|s| s.borrow_mut()[1] = None);
            return -1;
        };
        let left = (f.left * 2) as i32;
        FORE.with(|s| s.borrow_mut()[1] = Some(f));
        left
    })
}

/// Run the forecast in `slot` on by at most `days`. Returns 1 while there is more to run,
/// 0 when it is done, -1 if the slot is empty.
#[no_mangle]
pub extern "C" fn fore_run(slot: u32, days: u32) -> i32 {
    FORE.with(|s| match s.borrow_mut().get_mut(slot as usize).and_then(|f| f.as_mut()) {
        Some(f) => (fore_days(f, days as usize) > 0) as i32,
        None => -1,
    })
}

/// The answer of the finished forecast in `slot`, which is then let go; `null` if it is not done.
#[no_mangle]
pub extern "C" fn fore_end(slot: u32) -> *const u8 {
    let f = FORE.with(|s| s.borrow_mut().get_mut(slot as usize).and_then(|f| f.take()));
    match f {
        Some(f) if f.left == 0 && !matches!(f.kind, ForeKind::Works { with: None, .. }) => put(fore_answer(&f)),
        _ => put("null".into()),
    }
}

/// Where region `i` stands, for the works forecast (item 477): the housed hands of each trade,
/// the region's tempers, the exploited class's organisation and clarity, unrest, hunger, the
/// classes' shares and the skilled drift of its realm.
fn works_snapshot(sim: &Sim, i: usize) -> String {
    let r = &sim.regions[i];
    let ex = r.exploited().map(|c| &r.classes[c]);
    let p = r.polity;
    let drift = sim.drift_of(p, r.mode, ex.map(|c| c.kind).unwrap_or(ClassKind::Peasants));
    format!(
        "{{\"hands\":[{}],\"temp\":[{}],\"org\":{},\"clar\":{},\"unrest\":{},\"hunger\":{},\"cls\":{},\"drift\":{},\"pop\":{}}}",
        (0..strata_sim::goods::N).map(|g| num(r.hands(g) * r.housed(g), 0)).collect::<Vec<_>>().join(","),
        strata_sim::trades::figures(r).iter().map(|x| num(*x, 3)).collect::<Vec<_>>().join(","),
        num(ex.map(|c| c.org).unwrap_or(0.0), 3),
        num(ex.map(|c| c.clarity).unwrap_or(0.0), 3),
        num(r.unrest, 3),
        num(r.deprivation, 3),
        list(r.classes.iter(), |c| format!("[{},{}]", c.kind as u8, num(c.share, 4))),
        drift.map(|(d, c)| format!("[{},{}]", num(d, 3), c)).unwrap_or_else(|| "null".into()),
        num(r.pop, 0)
    )
}

/// What one more level of the building for good `g` in region `i` would do there over `years`
/// (item 477, trades slice T4), or, with `m` 0 to 2, setting building `g`'s method to `m`
/// (every building's, with `g` past the goods).
/// Two copies of the game run on with the same dice, one with the order (put at the front of
/// the queue, so the forecast is of the level itself) and one without; where region `i` stands
/// in each is reported, and both copies are thrown away. The game itself is not touched.
/// Thesis: tell the player what a works will do to the people who work it. Counter: a forecast
/// is one roll of the dice, and the page must not promise what will happen. Synthesis: paired
/// copies on the same dice, so the difference is the works' own; the page calls it a forecast.
#[no_mangle]
pub extern "C" fn forecast_works(g: u32, i: u32, m: i32, years: u32, roll: u32) -> *const u8 {
    GAME.with(|gm| {
        let gm = gm.borrow();
        let Some(mut f) = gm.as_ref().and_then(|game| fore_works(game, g, i as usize, m, years, roll)) else { return put("null".into()) };
        fore_days(&mut f, usize::MAX);
        put(fore_answer(&f))
    })
}

/// Run one day. The thirtieth closes the month and the twelfth month closes the year.
/// Returns the day of the month now reached (0: a month has just closed).
#[no_mangle]
pub extern "C" fn step() -> i32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return -1 };
        // the seat is taken for good once a day is played
        UNSEATED.with(|u| *u.borrow_mut() = None);
        // one day of the year after the last one closed
        game.sim.day(game.year + 1, game.month, game.day);
        note(&mut game.past, &game.sim);
        game.day += 1;
        if game.day == strata_sim::goods::DAYS {
            game.day = 0;
            game.month += 1;
        }
        if game.month == strata_sim::goods::MONTHS {
            game.month = 0;
            game.year += 1;
            let (year, sim) = (game.year, &game.sim);
            keep(&mut game.past, year, sim);
            game.past.last = sample9(sim);
        }
        game.day as i32
    })
}

/// The trends (item 425): `{"y":[years],"r":[[[7 figures] per region] per year],"t":[treasury or null]}`,
/// oldest first. Read once a year by the page, not with every frame.
#[no_mangle]
pub extern "C" fn trend_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let f = |x: f32| if x.is_finite() { format!("{}", (x * 1000.0).round() / 1000.0) } else { "null".into() };
        let years: Vec<String> = game.past.years.iter().map(|p| p.0.to_string()).collect();
        let rows: Vec<String> = game.past.years.iter().map(|p| format!("[{}]", p.1.iter().map(|r| format!("[{}]", r.iter().map(|&x| f(x)).collect::<Vec<_>>().join(","))).collect::<Vec<_>>().join(","))).collect();
        let t: Vec<String> = game.past.years.iter().map(|p| f(p.2)).collect();
        put(format!("{{\"y\":[{}],\"r\":[{}],\"t\":[{}]}}", years.join(","), rows.join(","), t.join(",")))
    })
}

/// A legend line opened (item 424): `[before 9, as written 9, world 3]` for line `k` in the
/// order the legends were written, or `null` where it has no region. The nine: people, tools
/// a head, unrest, the exploited's clarity and organisation, strain, hunger, order, realm.
#[no_mangle]
pub extern "C" fn legend_json(k: i32) -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        match game.past.notes.get(k.max(0) as usize).copied().flatten() {
            Some(o) => put(format!("[{}]", o.iter().map(|x| format!("{}", (x * 1000.0).round() / 1000.0)).collect::<Vec<_>>().join(","))),
            None => put("null".into()),
        }
    })
}

/// The seat's treasury, for the days between readings of the whole world.
#[no_mangle]
pub extern "C" fn treasury() -> f64 {
    GAME.with(|g| g.borrow().as_ref().and_then(|game| game.sim.seat.as_ref().map(|s| s.treasury)).unwrap_or(0.0))
}

/// The seat's line as it stands today (items 452 and 453), or NaN with no seat
#[no_mangle]
pub extern "C" fn line_now() -> f64 {
    GAME.with(|g| {
        g.borrow()
            .as_ref()
            .and_then(|game| game.sim.line_now())
            .unwrap_or(f64::NAN)
    })
}

#[no_mangle]
pub extern "C" fn set_lever(k: u32, v: f64) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            game.sim.set_lever(k as usize, v);
        }
    })
}

/// Order a decision: it is carried out the next day. 1 if accepted.
#[no_mangle]
pub extern "C" fn decide(d: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.decide(d as usize, y) as u32
    })
}

/// Answer the pending dilemma with option `k`. 1 if accepted.
#[no_mangle]
pub extern "C" fn answer(k: u32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.answer(k as usize) as u32).unwrap_or(0))
}

/// The ruling class takes programme `k` for the reign (item 821). 1 if taken.
#[no_mangle]
pub extern "C" fn programme(k: u32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| { let y = game.year + 1; game.sim.choose_programme(k as usize, y) as u32 }).unwrap_or(0))
}

/// Begin work `k` in region `i`. 1 if begun.
#[no_mangle]
pub extern "C" fn build(k: u32, i: u32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.build(k as usize, i as usize) as u32).unwrap_or(0))
}

/// Order one more level of the building for good `g` in region `i`. 1 if it joined the queue.
#[no_mangle]
pub extern "C" fn order_building(g: u32, i: u32) -> u32 {
    GAME.with(|x| x.borrow_mut().as_mut().map(|game| game.sim.order_building(g as usize, i as usize) as u32).unwrap_or(0))
}

/// Sell the realm's levels of the building for good `g` in region `i` to the owners' pools
/// (item 303). 1 if sold.
#[no_mangle]
pub extern "C" fn sell_building(g: u32, i: u32) -> u32 {
    GAME.with(|x| x.borrow_mut().as_mut().map(|game| (game.sim.ruled(i as usize) && game.sim.sell_off(i as usize, g as usize)) as u32).unwrap_or(0))
}

/// Buy out the private owners of the building for good `g` in region `i` (item 303). 1 if done.
#[no_mangle]
pub extern "C" fn buy_building(g: u32, i: u32) -> u32 {
    GAME.with(|x| x.borrow_mut().as_mut().map(|game| { let y = game.year; (game.sim.ruled(i as usize) && game.sim.buy_out(i as usize, g as usize, y)) as u32 }).unwrap_or(0))
}

/// Strike the `k`th order from the construction queue. 1 if struck.
#[no_mangle]
pub extern "C" fn cancel_site(k: u32) -> u32 {
    GAME.with(|x| x.borrow_mut().as_mut().map(|game| game.sim.cancel_site(k as usize) as u32).unwrap_or(0))
}

/// Move the `k`th order to the front of the construction queue. 1 if moved.
#[no_mangle]
pub extern "C" fn hurry_site(k: u32) -> u32 {
    GAME.with(|x| x.borrow_mut().as_mut().map(|game| game.sim.hurry_site(k as usize) as u32).unwrap_or(0))
}

/// Halt or resume the unfinished work `k` in region `i`. 1 if changed.
#[no_mangle]
pub extern "C" fn halt_work(k: u32, i: u32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.halt_work(k as usize, i as usize) as u32).unwrap_or(0))
}

/// Answer cause `id`: 0 concede, 1 buy off its leader, 2 repress. 0 if it could not be tried,
/// 1 if it was done and worked, 2 if it was tried and failed (only buying and repressing can).
#[no_mangle]
pub extern "C" fn answer_cause(id: u32, what: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let now = game.year * 12 + game.month as i32;
        if !game.sim.answer_cause(id, what as usize, game.year + 1, now) {
            return 0;
        }
        match game.sim.last_try {
            Some(t) if what != 0 && t.id == id && t.what == what as usize && !t.ok => 2,
            _ => 1,
        }
    })
}

/// A named person as the page wants them: [name, class, sub, percentile, occupation, born, died or -1, region].
fn fig_json(f: &strata_sim::society::Figure) -> String {
    format!("[{},{},{},{},{},{},{},{}]", esc(&f.name), f.class as u8, f.sub as u8, f.percentile, esc(&f.occupation), f.born, f.died.unwrap_or(-1), f.region)
}

/// Back cause `id` in a neighbouring realm with money. 1 if done.
#[no_mangle]
pub extern "C" fn sponsor_cause(id: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        game.sim.sponsor_cause(id, game.year + 1) as u32
    })
}

/// Trade stance toward neighbour polity `q` alone: 0 open, 1 tariff, 2 closed, 3 follow the general stance.
#[no_mangle]
pub extern "C" fn set_border(q: u32, n: u32) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            if let Some(s) = game.sim.seat.as_mut() {
                if n >= 3 { s.border.remove(&(q as usize)); } else { s.border.insert(q as usize, n as u8); }
            }
        }
    })
}

/// Do small act `k` in region `i`, this month. 1 if done.
#[no_mangle]
pub extern "C" fn act(k: u32, i: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let now = game.year * 12 + game.month as i32;
        game.sim.act(k as usize, i as usize, now) as u32
    })
}

/// How many years a dilemma's answer stands before the realm asks again (0: always ask).
#[no_mangle]
pub extern "C" fn stand_for(years: u32) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            if let Some(s) = game.sim.seat.as_mut() {
                s.stand_years = (years as i32).min(200);
            }
        }
    })
}

/// Put law `l` on the table. 1 if accepted.
#[no_mangle]
pub extern "C" fn propose(l: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.propose(l as usize, y) as u32
    })
}

/// Spend to push the bill this year. 1 if accepted.
/// Take class `kind` (its `as u8` place) into the governing bloc (`on` 1) or let it go (0). 1 if done.
#[no_mangle]
pub extern "C" fn set_bloc(kind: u32, on: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        let Some(&k) = strata_sim::society::CLASS_KINDS.get(kind as usize) else { return 0 };
        game.sim.set_bloc(k, on == 1, y) as u32
    })
}

/// Promise law `l` to the causes that want it (item 245). 1 if done.
#[no_mangle]
pub extern "C" fn promise_law(l: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.promise_law(l as usize, y) as u32
    })
}

/// Put the repeal of an enacted law on the table. 1 if accepted.
#[no_mangle]
pub extern "C" fn propose_repeal(l: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.propose_repeal(l as usize, y) as u32
    })
}

#[no_mangle]
pub extern "C" fn push_bill() -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.push_bill() as u32).unwrap_or(0))
}

#[no_mangle]
pub extern "C" fn withdraw_bill() -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.withdraw_bill(y) as u32
    })
}

/// The war levers (W4): the call-up and who pays, -2..2.
#[no_mangle]
pub extern "C" fn set_call(v: i32) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            game.sim.set_call(v as i8);
        }
    })
}
#[no_mangle]
pub extern "C" fn set_pays(v: i32) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            game.sim.set_pays(v as i8);
        }
    })
}
/// Her side's plan in war `wi` (`war::PLANS`; 255 leaves it to the officers). 1 if taken.
#[no_mangle]
pub extern "C" fn set_war_plan(wi: u32, plan: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        game.sim.set_plan(wi as usize, plan.min(255) as u8) as u32
    })
}

/// Back down in a crisis (W5): 1 if she did.
#[no_mangle]
pub extern "C" fn back_down(wi: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.player_back_down(wi as usize, y) as u32
    })
}

/// Declare war on polity `p`. 1 if accepted.
#[no_mangle]
pub extern "C" fn declare_war(p: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.player_declare(p as usize, y) as u32
    })
}

/// Declare war on polity `p` for the goal `bits` names (`Deal::from_bits`). 1 if accepted.
#[no_mangle]
pub extern "C" fn declare_for(p: u32, bits: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.player_declare_for(p as usize, strata_sim::war::Deal::from_bits(bits), y) as u32
    })
}

/// What naming this goal against polity `p` would add to the player's infamy, in tenths; -1
/// where no war can be declared for it. A question: nothing changes.
#[no_mangle]
pub extern "C" fn goal_cost(p: u32, bits: u32) -> i32 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return -1 };
        let Some(me) = game.sim.player_polity() else { return -1 };
        game.sim.goal_cost(me, p as usize, strata_sim::war::Deal::from_bits(bits)).map(|x| (10.0 * x).round() as i32).unwrap_or(-1)
    })
}

/// Call polity `q` into war `w` on your side. 1 if it joins.
#[no_mangle]
pub extern "C" fn call_ally(w: u32, q: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.call_ally(w as usize, q as usize, y) as u32
    })
}

/// Put a peace to the other side in war `w`. `bits`: 1 the province named, 2 the loser is
/// humbled, 4 the loser pays reparations; 8 means the player offers these (she is the one
/// conceding), otherwise she demands them. No concession at all is a white peace.
/// Would the other side sign this peace today? A question, not an order: nothing changes.
#[no_mangle]
pub extern "C" fn deal_open(w: u32, bits: u32) -> u32 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return 0 };
        game.sim.deal_open(w as usize, bits & 8 == 0, strata_sim::war::Deal::from_bits(bits), game.year + 1) as u32
    })
}

/// Set to remaking region `i` after the player's order (item 167). 1 if begun.
#[no_mangle]
pub extern "C" fn remake(i: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.player_remake(i as usize, y) as u32
    })
}

/// Stop remaking region `i`: what was done is lost. 1 if stopped.
#[no_mangle]
pub extern "C" fn stop_remake(i: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        game.sim.stop_remake(i as usize) as u32
    })
}

/// The player's realm throws off its overlord: free at once, and at war with it.
#[no_mangle]
pub extern "C" fn throw_off() -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.throw_off(y) as u32
    })
}

#[no_mangle]
pub extern "C" fn propose_peace(w: u32, bits: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.propose_peace(w as usize, bits & 8 == 0, strata_sim::war::Deal::from_bits(bits), y) as u32
    })
}

/// Make peace in war `w`: terms 0 white peace, 1 demand a region, 2 cede a region.
#[no_mangle]
pub extern "C" fn make_peace(w: u32, terms: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.make_peace(w as usize, terms as usize, y) as u32
    })
}

/// Answer what the other side put on the table in war `w`: 1 takes it, 0 sends it back.
#[no_mangle]
pub extern "C" fn answer_offer(w: u32, accept: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.answer_offer(w as usize, accept != 0, y) as u32
    })
}

/// An effect in words a player can read: "unrest -15".
/// The goods table for a set of regions: per good [supply, demand, price, shortage, net imports, labour share].
/// A region's buildings, one row a good: levels, hands in the trade, the share of the
/// building's room that is filled, the share of the trade's hands that have room, and what
/// the building does to the trade's yield. The last entry says whether they are counted.
fn plant_json(sim: &Sim, i: usize) -> String {
    let r = &sim.regions[i];
    // who works how: [share of hands housed, empty room as a share of the people, [class, share, usual share]]
    let usual = strata_sim::history::layout_of(r.mode);
    let work = if r.counted { r.wage_share_of_people() } else { 0.0 };
    // (and the region's tempers, items 474-477: [gather, danger, skill, hold], weighted by hands)
    let tf = strata_sim::trades::figures(r);
    let jobs = format!(
        "[{},{},{},{},[{}]]",
        num(r.housed_all(), 3),
        num(r.vacancy(), 3),
        num(work, 3),
        // (landlords are listed only where they are a class: `Region::has_landlords`)
        list(r.classes.iter().filter(|c| c.kind != ClassKind::Landlords || r.has_landlords()), |c| format!("[{},{},{}]", c.kind as u8, num(c.share, 4), num(usual.iter().find(|x| x.0 == c.kind).map(|x| x.1).unwrap_or(c.share), 4))),
        tf.iter().map(|x| num(*x, 2)).collect::<Vec<_>>().join(",")
    );
    format!(
        "[{},{},{},{},{},{}]",
        list(0..strata_sim::goods::N, |g| {
            // (the last entry: who holds its levels, as shares: the realm, capital, the estates, those who work it)
            let own = if r.counted { r.owners[g] } else { strata_sim::owners::founded(r.mode)[g] };
            // (then item 303: the sale of the realm's levels, [buyer, levels, price] or 0, and the
            // price of buying out the private owners: -1 where the law forbids the realm to hold)
            let sale = sim.sale(i, g).map(|(k, l, p)| format!("[{},{},{}]", k, num(l, 2), num(p, 0))).unwrap_or_else(|| "0".into());
            let buy = if !r.counted { 0.0 } else if !sim.may_own_at(i, strata_sim::owners::STATE) { -1.0 } else { sim.buyout(i, g).unwrap_or(0.0) };
            // (and economy of scale, item 228: 1 at or under the usual pace; and what a level is
            // worth here, item 242: `Region::level_worth`; and the law that bars it, item 275,
            // by its label, or "")
            let bar = sim.barred_by(g, i).and_then(|l| strata_sim::laws::laws().get(l)).map(|l| l.label.as_str()).unwrap_or("");
            // (and the most levels the ground holds here, M8 slice 3, `land.rs`: -1 for no limit)
            let cap = r.cap(g);
            let cap = if cap.is_finite() { num(cap.floor().max(0.0), 0) } else { "-1".into() };
            // (and the trade it hires, items 474-477: [name, gather, danger, skill, hold])
            let t = strata_sim::trades::trade_here(r, g);
            let trade = format!("[{},{},{},{},{}]", esc(&t.name), num(t.gather, 2), num(t.danger, 2), num(t.skill, 2), num(strata_sim::trades::hold(r, g), 2));
            format!("[{},{},{},{},{},{},{},{},{},{},{},{},{}]", r.levels(g).floor() as i64, num(r.hands(g), 0), num(r.staffed(g), 2), num(r.housed(g), 2), num(r.plant_yield(g), 2), list(own.iter(), |x| num(*x, 3)), sale, num(buy, 0), num(r.scale(g), 3), num(r.level_worth(g), 3), esc(bar), cap, trade)
        }),
        if r.counted { 1 } else { 0 },
        jobs,
        num(r.struck, 3),
        list(r.owned().iter(), |x| num(*x, 3)),
        // capital here held from abroad (item 40): [[realm, share of all levels here]]
        list(r.owned_abroad().iter(), |(q, x)| format!("[{},{}]", q, num(*x, 3)))
    )
}

fn market_json(rs: &[&strata_sim::history::Region]) -> String {
    use strata_sim::goods::N;
    list(0..N, |g| {
        let (mut s, mut d, mut pv, mut short, mut imp, mut lab, mut w, mut st) = (0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
        for r in rs {
            let m = &r.market;
            s += m.supply[g];
            d += m.demand[g];
            imp += m.imports[g];
            st += m.stock[g];
            pv += m.price[g] * m.demand[g];
            short += m.shortage[g] * m.demand[g];
            lab += m.alloc[g] * r.pop;
            w += r.pop;
        }
        // (the market is reckoned weekly since 0.91: flows are shown a month, store in months)
        let k = strata_sim::goods::TICKS as f64;
        format!("[{},{},{},{},{},{},{}]", num(s * k, 0), num(d * k, 0), num(pv / d.max(1e-6), 2), num(short / d.max(1e-6), 2), num(imp * k, 0), num(lab / w.max(1.0), 3), num(st / (d * k).max(1e-6), 2))
    })
}

/// Why a question is asked (item 1101): the readings that raised it, as [`Sim::raised_by`] has
/// them, in words. A test the question's own text already says (a war, a law, an earlier
/// answer) is left out.
fn because_words(tests: &[(&'static str, bool, f64, f64)]) -> Vec<String> {
    let share = |name: &str, gt: bool, mark: f64, now: f64| format!("{} {:.0}%, {} {:.0}%", name, now * 100.0, if gt { "over" } else { "under" }, mark * 100.0);
    tests
        .iter()
        .filter_map(|&(v, gt, mark, now)| match v {
            "unrest" => Some(share("unrest", gt, mark, now)),
            "clarity" => Some(share("clarity", gt, mark, now)),
            "org" => Some(share("organisation", gt, mark, now)),
            "hunger" => Some(share("want", gt, mark, now)),
            "strain" => Some(format!("strain {:.2}, {} {}", now, if gt { "over" } else { "under" }, mark)),
            "strike" if !gt => Some(match now as i32 {
                i32::MIN..=0 => "a strike here this year".into(),
                1 => "a strike here last year".into(),
                n => format!("a strike here {n} years ago"),
            }),
            _ => None,
        })
        .collect()
}

/// A region's works for the page: [level, months done or -1, halted, why it cannot be begun] for each kind.
fn works_json(sim: &strata_sim::history::Sim, i: usize) -> String {
    let r = &sim.regions[i];
    list(0..strata_sim::works::KINDS, |k| {
        let w = r.works.iter().find(|w| w.kind == k && !w.built);
        format!("[{},{},{},{}]", r.level(k), w.map(|w| num(w.done, 1)).unwrap_or_else(|| "-1".into()), w.map(|w| w.halted).unwrap_or(false), esc(sim.work_blocked(k, i).unwrap_or("")))
    })
}

fn effect_words(var: &str, d: f64) -> String {
    // what an answer does beyond its own region: to the war, the bill, the statute book
    if let Some((verb, id)) = var.split_once(':') {
        let label = strata_sim::laws::laws().iter().find(|l| l.id == id).map(|l| l.label.as_str()).unwrap_or(id);
        return if verb == "enact" { format!("puts the {label} in force by decree") } else { format!("repeals the {label}") };
    }
    if var == "school" {
        return "a school begun in every region of yours without one, and kept so".to_string();
    }
    if var == "bench" {
        return format!("tools grow {} in a thousand faster each year it stands", (d * 1000.0).round());
    }
    if var == "reserves" && strata_sim::war::levers_rule() {
        return format!("the call-up set to General: {} of every hundred hands under arms, the army a quarter stronger", (100.0 * strata_sim::war::CALLUP_UNDER[3] * strata_sim::war::MOBIL_HANDS).round());
    }
    if var == "reserves" {
        return format!("the call-up doubled while the war lasts: {} of every hundred hands under arms, the army a quarter stronger", (200.0 * strata_sim::war::MOBIL_HANDS).round());
    }
    // migration's levers (item 418, release 2)
    if var == "settle" {
        return format!("{} in every hundred farmers of a crowded region sent to the realm's emptiest land", (d * 100.0).round());
    }
    if var == "sendback" {
        return format!("{} in every ten who came from abroad this year sent back", (d * 10.0).round());
    }
    if var == "weary" {
        return format!("war weariness {} yr", format!("{:+.1}", d).replace('-', "−").replace(".0", ""));
    }
    let name = match var {
        "front" => "the front",
        "bill" => "the bill",
        "ex.clarity" => "clarity",
        // (what the ruled can learn of their conditions: item 288)
        "info" => "news",
        "hunger" => "bread prices",
        "ex.org" => "organisation",
        "ruling.org" => "rulers' unity",
        "cadre.org" => "cadre privilege",
        "w" => "wages",
        "v" => "hands at work",
        "capacity" => "land",
        "pop" => "people",
        "militia" => "militia",
        "union" => "union",
        other => other,
    };
    let x = d * 100.0;
    let n = if x.abs() < 1.0 { format!("{:+.1}", x) } else { format!("{:+.0}", x) };
    format!("{} {}", name, n.replace('-', "−"))
}

/// What the demand on her desk asks, in words: (who, how much of what good, what they ask).
fn demand_words(sim: &strata_sim::history::Sim) -> [String; 4] {
    use strata_sim::{accords, dependence::Ask, goods::NAMES};
    let Some(d) = sim.ties.demand else { return ["supplier".into(), "Much".into(), "goods".into(), "for your trade".into()] };
    let goods = accords::words(d.goods);
    let ask = match d.ask {
        Ask::Accord => format!("for a trade agreement on {goods}"),
        Ask::Door => format!("for your border to stand open to their {goods}"),
        Ask::Peace => "for you to end your war as it stands".to_string(),
    };
    [sim.polities[d.by].name.clone(), format!("{:.0}%", 100.0 * d.lean.share), NAMES[d.lean.g].into(), ask]
}

/// What each answer to a supplier's demand does (item 718).
fn press_words(sim: &strata_sim::history::Sim, d: f64) -> String {
    use strata_sim::{accords, dependence::{Ask, HOLDS}};
    let Some(x) = sim.ties.demand else { return "nothing: the demand has lapsed".into() };
    let goods = accords::words(x.goods);
    if d.round() as i32 != 1 {
        return format!("nothing crosses to or from the {} for {HOLDS} years: {:.0}% of your {} stops", sim.polities[x.by].name, 100.0 * x.lean.share, strata_sim::goods::NAMES[x.lean.g]);
    }
    match x.ask {
        Ask::Accord => format!("{goods} cross freely both ways for {} years", accords::TERM),
        Ask::Door => format!("their {goods} come in free of duty for {} years", accords::TERM),
        Ask::Peace => "your war ends, and nobody gains by it".into(),
    }
}

/// (W6) What each answer to the front turning does, with the odds where the answer is a throw.
/// What each answer to a bank run does in region `i`, in the engine's own figures (`debt.rs`).
fn bank_words(sim: &strata_sim::history::Sim, i: usize, d: f64) -> String {
    use strata_sim::debt::{FAIL_HANDS, FAIL_TOOLS, SUSPEND_YEARS};
    let r = &sim.regions[i];
    let loss = sim.run_loss(i).max(1.0);
    let (w, ruin) = (sim.write_off(i) * r.d, sim.ruin(i));
    let shut = sim.terms_of(r.polity).shut;
    match d.round() as i32 {
        2 => format!("the treasury pays the banks {loss:.0} and the works owe that much less; the banks go on lending"),
        3 => format!("the works still owe all of it; no bank lends here for {SUSPEND_YEARS} years; the realm's own credit is shut {SUSPEND_YEARS} years"),
        _ => format!("{loss:.0} of the works' debt is written off at the lenders' loss; {:.0} in 100 more hands out of work; tools −{:.0}%; no bank lends here for {shut} years", 100.0 * ruin * (FAIL_HANDS * w).min(0.12), 100.0 * ruin * (FAIL_TOOLS * w).min(0.12)),
    }
}

/// What an answer to a trust's corner does to concentration here (item 514; playtest fault 666:
/// the card printed the engine's code, "trust +200").
fn trust_words(sim: &strata_sim::history::Sim, i: usize, d: f64) -> String {
    use strata_sim::triangles::{CARTEL_END, CORNER_BOUGHT, CORNER_BROKEN, CORNER_STANDS};
    let c = sim.regions[i].conc;
    let pc = |x: f64| (100.0 * x).round();
    // (the question comes before a cartel stands as well as after: the card says which it ends or heads off)
    let stands = sim.regions[i].inst(strata_sim::society::InstKind::Cartel) > 0.0;
    let ends = if stands { ": the cartel ends" } else { ": no cartel forms" };
    match d.round() as i32 {
        1 => format!("concentration {:.0}% to {:.0}% at once{ends}", pc(c), pc((c * CORNER_BROKEN).min(CARTEL_END * 0.9))),
        // (a cartel ends under `CARTEL_END`: bought out at 45% it stands at 27%, and the card says so)
        2 => format!("concentration {:.0}% to {:.0}% at once{}; what the treasury pays goes to the owners", pc(c), pc(c * CORNER_BOUGHT), if c * CORNER_BOUGHT < CARTEL_END { ends } else { "" }),
        _ => {
            let to = (c + CORNER_STANDS * (1.0 - c)).min(1.0);
            format!("concentration {:.0}% to {:.0}% at once{}", pc(c), pc(to), if !stands && to >= strata_sim::triangles::CARTEL_AT { ": a cartel forms" } else { "" })
        }
    }
}

/// What an answer does to who runs the region (item 930).
fn charter_words(d: f64) -> String {
    use strata_sim::tiers::{LEGAL_LET_GO, SHUT_YEARS};
    match d.round() as i32 {
        1 => format!("may keep {:.0}% of its take by law, for as long as it is yours", 100.0 * LEGAL_LET_GO),
        _ => format!("the ruled lose the local body for {SHUT_YEARS} years"),
    }
}

/// What an answer does to the gap inside a class (item 544): 1 and 3 close it, 2 and 4 part it;
/// 1 and 2 act on the labouring class, 3 and 4 on the middle one.
fn gap_words(sim: &strata_sim::history::Sim, i: usize, d: f64) -> String {
    use strata_sim::gap::{ANSWER_CLOSE, ANSWER_PART};
    let r = &sim.regions[i];
    let kind = d.round() as i32;
    let who = if kind <= 2 { r.exploited() } else { r.classes.iter().position(|c| matches!(strata_sim::history::role(c.kind), strata_sim::history::Role::Middle)) };
    let Some(c) = who else { return "no such class here".to_string() };
    let g = r.classes[c].gap();
    let k = if kind % 2 == 1 { ANSWER_CLOSE } else { ANSWER_PART };
    format!("the gap among the {} of {} ×{:.1} to ×{:.1}", r.classes[c].kind.name(), r.name, g, g.max(1.0).powf(k))
}

/// (820) What each answer to a last act does at the seat `i`, in the engine's own figures.
fn last_words(sim: &strata_sim::history::Sim, i: usize, d: f64, cost: f64) -> String {
    let b = strata_sim::balance::sheet();
    let next = sim.seat.as_ref().and_then(|s| s.last_act.as_ref()).map(|u| strata_sim::player::ruler_name(u.to)).unwrap_or("others");
    let pc = |x: f64| format!("{:.0}%", (100.0 * (1.0 - x)).abs());
    match d.round() as i32 {
        1 => format!(
            "{:.0} in 100 the order holds{}, the organisation of the ruled −{}, no fall for {:.0} years; lost: to {next}, tools −{}, the next order starts with {:.0}",
            100.0 * sim.last_odds(i),
            // (item 1005: why the odds stand low where the people have gone short for years)
            match (100.0 * sim.last_odds_worn(i, 0.0)).round() - (100.0 * sim.last_odds(i)).round() {
                lost if lost >= 1.0 => format!(" (−{lost:.0} for long want)"),
                _ => String::new(),
            },
            pc(b.last_hold_org), b.last_hold_years, pc(b.last_fall_tools), b.last_fall_treasury
        ),
        2 => format!("to {next} on terms: the next order starts with {:.0}; unrest −{}; it reels at {:.0} in 100", sim.last_purse(cost), pc(b.last_bargain_unrest), 100.0 * b.last_bargain_reeling),
        _ => format!("to {next} in peace: the next order starts with 100; unrest −{}; it reels at {:.0} in 100", pc(b.last_aside_unrest), 100.0 * b.last_aside_reeling),
    }
}

fn turn_words(sim: &strata_sim::history::Sim, d: f64) -> String {
    let odds = sim.player_polity().map(|p| sim.turn_odds(p)).unwrap_or(0.5);
    match d.round() as i32 {
        1 => "the war ends: the enemy gets what it asks".to_string(),
        2 => format!("{} in 100 it holds: the war goes on and the soldiers learn who gives the orders; otherwise the regiments march on your capital", (odds * 100.0).round()),
        3 => format!("weariness {} yr", format!("{:+.1}", -strata_sim::war::VOICE_WEARY).replace('-', "−")),
        _ => "the regiments march on your capital, and it passes to the order of those who were sent".to_string(),
    }
}

/// Trade across your borders: 0 open, 1 tariff, 2 closed.
#[no_mangle]
pub extern "C" fn set_trade(n: u32) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            // (since 0.63 trade policy is a law, item 253: kept so old saves replay)
            let _ = (n, game);
        }
    })
}

/// Set the state's hand on a good (0 to 7): -2 a hard levy, -1 a levy, 0 leave it alone,
/// 1 a subsidy, 2 a heavy subsidy.
#[no_mangle]
pub extern "C" fn set_hand(g: i32, level: i32) {
    GAME.with(|gm| {
        if let Some(game) = gm.borrow_mut().as_mut() {
            if g >= 0 {
                game.sim.set_hand(g as usize, level);
            }
        }
    })
}

/// Set the customs step on a good (item 715): -2 a double bounty on what leaves, -1 a bounty, 0
/// leave it, 1 a duty on what comes in, 2 a double duty. 1 if the trade law in force opens it.
#[no_mangle]
pub extern "C" fn set_customs(g: i32, step: i32) -> u32 {
    GAME.with(|gm| gm.borrow_mut().as_mut().map_or(0, |game| (g >= 0 && game.sim.set_customs(g as usize, step)) as u32))
}

/// Sign a trade agreement with realm `q`, naming good `g` (item 716). 1 if they signed.
#[no_mangle]
pub extern "C" fn sign_accord(q: u32, g: u32) -> u32 {
    GAME.with(|gm| {
        gm.borrow_mut().as_mut().map_or(0, |game| {
            let y = game.year + 1;
            game.sim.player_accord(q as usize, g as usize, y) as u32
        })
    })
}

/// Press realm `q`, which leans on this one, on pain of an embargo (item 718): 0 for an agreement,
/// 1 for an open border, 2 for the end of its war. 0 it cannot be asked, 1 it gave way, 2 it refused.
#[no_mangle]
pub extern "C" fn press(q: u32, ask: u32) -> u32 {
    GAME.with(|gm| {
        gm.borrow_mut().as_mut().map_or(0, |game| {
            let (y, now) = (game.year + 1, game.year * 12 + game.month as i32);
            game.sim.player_press(q as usize, ask as usize, y, now)
        })
    })
}

/// Break the agreement with realm `q` before its term: it remembers. 1 if there was one.
#[no_mangle]
pub extern "C" fn break_accord(q: u32) -> u32 {
    GAME.with(|gm| {
        gm.borrow_mut().as_mut().map_or(0, |game| {
            let y = game.year + 1;
            match game.sim.player_polity() {
                Some(me) if (q as usize) < game.sim.polities.len() => game.sim.break_accord(me, q as usize, y) as u32,
                _ => 0,
            }
        })
    })
}

/// Set the production method of one building across the realm (item 228): 0 by hand, 1 with
/// tools, 2 powered. A building of -1 sets every building's.
#[no_mangle]
pub extern "C" fn set_method(g: i32, m: i32) {
    GAME.with(|gm| {
        if let Some(game) = gm.borrow_mut().as_mut() {
            if g >= 0 {
                game.sim.set_method(g as usize, m);
            } else {
                for k in 0..strata_sim::goods::N {
                    game.sim.set_method(k, m);
                }
            }
        }
    })
}

/// Should the reign carry on as the new ruling power after a revolution?
#[no_mangle]
pub extern "C" fn set_carry_on(on: u32) {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            if let Some(s) = game.sim.seat.as_mut() {
                s.carry_on = on != 0;
            }
        }
    })
}

/// Bytes as standard base64.
fn b64(bytes: &[u8]) -> String {
    const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut o = String::with_capacity(bytes.len() * 4 / 3 + 4);
    for c in bytes.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for k in 0..4 {
            o.push(if k <= c.len() { A[(n >> (18 - 6 * k)) as usize & 63] as char } else { '=' });
        }
    }
    o
}

/// One more layer of the ground, for the map's ground modes (M8 slice 2), as base64 of one byte
/// a tile (two for rain): 0 the plate, 1 the plate's setting, 2 the rock, 3 what water a tile
/// can reach, 4 the mean warmth in whole degrees (a signed byte), 5 rain in mm a year (two bytes,
/// low first), 6 the wells (0 to 255), 7 the richest deposit (255 for none), 8 its richness
/// (0 to 255). An empty string for a world without a ground. Sent when a mode first asks, so a
/// player who never opens one never holds it.
#[no_mangle]
pub extern "C" fn ground_layer(k: u32) -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(gr) = g.as_ref().and_then(|game| game.sim.world.ground.as_ref()) else { return put(String::new()) };
        let (ww, wh) = g.as_ref().map_or((0, 0), |game| (game.sim.world.w, game.sim.world.h));
        let n = gr.biome.len();
        let byte = |f: &dyn Fn(usize) -> u8| b64(&(0..n).map(f).collect::<Vec<u8>>());
        let unit = |x: f32| (x as f64 * 255.0).round().clamp(0.0, 255.0) as u8;
        put(match k {
            0 => byte(&|i| gr.plate[i]),
            1 => byte(&|i| gr.setting[i]),
            2 => byte(&|i| gr.rock[i]),
            3 => byte(&|i| gr.water[i]),
            4 => byte(&|i| (gr.tmean[i] as f64).round().clamp(-127.0, 127.0) as i8 as u8),
            5 => b64(&(0..n).flat_map(|i| ((gr.rain_mm[i] as f64).round().clamp(0.0, 65535.0) as u16).to_le_bytes()).collect::<Vec<u8>>()),
            6 => byte(&|i| unit(gr.aquifer[i])),
            7 => byte(&|i| if gr.res[i] < 0 { 255 } else { gr.res[i] as u8 }),
            8 => byte(&|i| unit(gr.rich[i])),
            // where each tile lies on the sphere, three signed bytes (x 127) a tile: the first
            // axis is the pole, as latitude is measured. For the page's day and night (item 397)
            9 => b64(&(0..n).flat_map(|i| strata_sim::ground::tile_point(ww, wh, i % ww, i / ww).map(|c| (c * 127.0).round().clamp(-127.0, 127.0) as i8 as u8)).collect::<Vec<u8>>()),
            // how far each tile's warmest and coldest months stand from its mean, in degrees: the
            // year is a cosine between them (land.rs season_months). For the page's seasons (item 684)
            10 => byte(&|i| (((gr.twarm[i] - gr.tcold[i]) / 2.0) as f64).round().clamp(0.0, 255.0) as u8),
            _ => String::new(),
        })
    })
}

/// The week the engine's weather was last worked out for (-1 for none): the page asks for the
/// weather again only when this changes.
#[no_mangle]
pub extern "C" fn weather_at() -> f64 {
    GAME.with(|g| g.borrow().as_ref().map_or(-1.0, |game| if game.sim.wx.grain.is_empty() { -1.0 } else { game.sim.wx.at as f64 }))
}

/// This week's weather, for the map (item 75, `weather.rs`): the week's first day (counted from
/// year 0's first) and its days; how far each kind reaches, in km; each system as [kind, day formed, days it lives, severity,
/// turn, pattern, its place at the start of each day of the week and at its end, three numbers
/// a place]; each drought or flood building now as [kind, x, y, z, reach in km, depth, how far
/// built, south]; and for each region what it reaps this week against a calm one, how open its
/// roads and sea lanes are, and what its year's harvest has lost to each cause. "null" for a
/// world without weather.
#[no_mangle]
pub extern "C" fn weather_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let wx = &game.sim.wx;
        if wx.grain.is_empty() {
            return put("null".into());
        }
        let pt = |p: &[f64; 3]| format!("{},{},{}", num(p[0], 4), num(p[1], 4), num(p[2], 4));
        let mut o = String::with_capacity(8192);
        let _ = write!(o, "{{\"at\":{},\"first\":{},\"days\":{},\"R\":{},", wx.at, wx.first, wx.days, num(game.sim.climate.rk, 0));
        let _ = write!(o, "\"reach\":{},", list(strata_sim::weather::KINDS.iter(), |k| num(k.reach_km, 0)));
        let _ = write!(o, "\"s\":{},", list(wx.systems.iter(), |s| format!("[{},{},{},{},{},{},[{}]]", s.kind, s.born, s.life, num(s.sev, 2), s.spin, s.seed, s.track.iter().map(pt).collect::<Vec<_>>().join(","))));
        let _ = write!(o, "\"sp\":{},", list(wx.spells.iter(), |s| format!("[{},{},{},{},{},{}]", s.kind, pt(&s.at), num(s.reach * game.sim.climate.rk, 0), num(s.depth, 2), num(s.now, 2), s.south as u8)));
        let _ = write!(o, "\"gr\":{},\"rd\":{},\"ln\":{},", list(wx.grain.iter(), |x| num(*x, 3)), list(wx.roads.iter(), |x| num(*x, 2)), list(wx.lanes.iter(), |x| num(*x, 2)));
        let _ = write!(o, "\"lost\":{}}}", list(wx.lost.iter(), |l| list(l.iter(), |x| num(*x, 3))));
        put(o)
    })
}

/// The last market's trade (item 91), for the caravans on the living map and the Trade chart:
/// each open lane as [region, region, by sea, what crossed it of each good, a month's worth:
/// above nothing from the first to the second, below nothing the other way]; and each region's
/// price and shortage of each good. "null" before a game.
#[no_mangle]
pub extern "C" fn trade_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let sim = &game.sim;
        // (the market is reckoned weekly: a lane's flow is shown a month, as the market page shows it)
        let k = strata_sim::goods::TICKS as f64;
        let mut o = String::with_capacity(16384);
        let _ = write!(o, "{{\"l\":{},", list(sim.carried.iter(), |l| format!("[{},{},{},{}]", l.0, l.1, l.2 as u8, list(l.3.iter(), |q| num(q * k, 1)))));
        let _ = write!(o, "\"p\":{},", list(sim.regions.iter(), |r| list(r.market.price.iter(), |x| num(*x, 3))));
        let _ = write!(o, "\"s\":{}}}", list(sim.regions.iter(), |r| list(r.market.shortage.iter(), |x| num(*x, 2))));
        put(o)
    })
}

/// What a region's market drew of each good this week, by who drew it: the works' methods and
/// the forges of each trade (`in[trade] = [tools, fuel, ore]`), and [homes, the state, the army,
/// new plant, building sites]. The rules are `goods.rs`'s own (`Sim::market`), read here and moving
/// nothing; prices have moved a week since, so these come out a little off the demand the market
/// kept, and `flows_json` scales them to it.
fn drawn(r: &strata_sim::history::Region) -> ([[f64; 3]; strata_sim::goods::N], [[f64; 5]; strata_sim::goods::N]) {
    use strata_sim::goods::*;
    use strata_sim::society::ClassKind;
    let (m, dt) = (&r.market, 1.0 / CALLS as f64);
    let (y, pop) = (r.output.max(1.0), r.pop.max(1.0));
    let cost = |g: usize| m.price[g].max(0.05);
    let parts = if r.counted { r.plant_yields().1 } else { [0.0; N] };
    let mut into: [[f64; 3]; N] = std::array::from_fn(|g| {
        let (t, f) = r.method_inputs(g);
        [t * m.supply[g] * parts[g], f * m.supply[g] * parts[g], 0.0]
    });
    into[TOOLS][2] += 0.30 * m.supply[TOOLS];
    into[TOOLS][1] += 0.20 * m.supply[TOOLS];
    into[ARMS][2] += 0.25 * m.supply[ARMS];
    into[ARMS][1] += 0.10 * m.supply[ARMS];
    let mut to = [[0.0; 5]; N];
    for c in r.classes.iter() {
        let heads = c.share * pop * dt;
        let budget = heads * c.income;
        let mut spent = 0.0;
        for (g, need) in needs(heat(r)) {
            let want = heads * need;
            to[g][0] += want;
            spent += want.min((budget - spent).max(0.0) / cost(g)) * m.price[g];
        }
        let left = (budget - spent).max(0.0);
        let rich = matches!(c.kind, ClassKind::Lords | ClassKind::Capital | ClassKind::Cadre | ClassKind::Traders | ClassKind::PettyOwners | ClassKind::Landlords);
        let split = if rich { [(LUX, 0.55), (DATA, 0.20), (CLOTH, 0.15), (FUEL, 0.10)] } else { [(LUX, 0.35), (DATA, 0.15), (CLOTH, 0.25), (FUEL, 0.25)] };
        for (g, f) in split {
            to[g][0] += left * f / cost(g);
        }
    }
    let state = r.state_share * y * dt;
    for (g, f) in [(ARMS, 0.6), (FUEL, 0.2), (DATA, 0.2)] {
        to[g][1] += state * f / cost(g);
    }
    let army = r.mobilised * y * dt;
    to[ARMS][2] += strata_sim::war::MOBIL_ARMS * army / cost(ARMS);
    if strata_sim::war::fronts_rule() {
        to[FUEL][2] += strata_sim::war::munx(0) * army / cost(FUEL);
        to[ORE][2] += strata_sim::war::munx(1) * army / cost(ORE);
    }
    to[TOOLS][3] += m.invest * dt * 0.7 / cost(TOOLS);
    to[ORE][3] += m.invest * dt * 0.15 / cost(ORE);
    for g in 0..N {
        to[g][4] += m.build[g] / TICKS as f64;
    }
    (into, to)
}

/// Every region's tiers of government (item 930): null where no order stands, else [share of the
/// take kept at home, the share its causes call for, the share the law allows, the provincial
/// government or null in a seat, the local body, [what moves the share: the holders'
/// organisation, the centre's, consent, courts, another speech], what stayed of last year's take in
/// treasury units a month, what force costs here for who holds the offices (1: no more), what they
/// add to the odds of holding the region in a rising]. An office is [holding class,
/// how it stands to the order (0 rulers, 1 others, 2 the ruled), the ruled's share of its seats].
#[no_mangle]
pub extern "C" fn tiers_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let sim = &game.sim;
        let office = |o: &strata_sim::tiers::Office| format!("[{},{},{}]", o.holder as u8, o.stand as u8, num(o.ruled, 3));
        put(list(0..sim.regions.len(), |i| match sim.tiers(i) {
            Some(t) => format!(
                "[{},{},{},{},{},{},{},{},{},{},{}]",
                num(t.kept, 4),
                num(t.target, 4),
                num(t.legal, 4),
                t.province.as_ref().map(office).unwrap_or_else(|| "null".into()),
                office(&t.local),
                list(t.by.iter(), |&x| num(x, 4)),
                num(sim.stayed_monthly(i), 2),
                num(sim.force_resisted(i), 3),
                num(sim.holders_hold(i), 3),
                // (slice 4) a charter held, the years its local body stays shut to the ruled
                sim.chartered(i) as u8,
                sim.shut_years(i)
            ),
            None => "null".into(),
        }))
    })
}

/// Where each good of the player's realm came from and went at the last market, a month's worth
/// (items 525 and 529). Thesis: Victoria 3 lists, for a good, every maker and every buyer.
/// Counter: Strata's buyers are eight kinds, not hundreds, and a list a region long says less than
/// one line. Synthesis: one row a good, and one table of what each trade took to work.
/// {"g": [[made, from abroad, to abroad, works, homes, the state, the army, new plant, sites,
/// not to be had, laid by (below zero: out of store)] a good], "in": [[tools, fuel, ore] a trade]}.
/// What was drawn is what was got: the unmet part of every draw is in "not to be had" alone.
/// "null" before a game.
#[no_mangle]
pub extern "C" fn flows_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let sim = &game.sim;
        let Some(me) = sim.player_polity() else { return put("null".into()) };
        use strata_sim::goods::{FUEL, N, ORE, TOOLS};
        const IN: [usize; 3] = [TOOLS, FUEL, ORE];
        let k = strata_sim::goods::TICKS as f64;
        let mut rows = [[0.0f64; 11]; N];
        let mut took = [[0.0f64; 3]; N];
        for r in sim.regions.iter().filter(|r| r.polity == me) {
            let m = &r.market;
            let (mut into, to) = drawn(r);
            let got: [f64; N] = std::array::from_fn(|g| {
                let all: f64 = to[g].iter().sum::<f64>() + IN.iter().position(|x| *x == g).map_or(0.0, |j| into.iter().map(|t| t[j]).sum());
                if all > 0.0 { m.demand[g] * (1.0 - m.shortage[g]) / all * k } else { 0.0 }
            });
            for t in 0..N {
                for (j, g) in IN.iter().enumerate() {
                    into[t][j] *= got[*g];
                    took[t][j] += into[t][j];
                    rows[*g][3] += into[t][j];
                }
            }
            for g in 0..N {
                let row = &mut rows[g];
                row[0] += m.supply[g] * k;
                row[if m.abroad[g] > 0.0 { 1 } else { 2 }] += m.abroad[g].abs() * k;
                for j in 0..5 {
                    row[4 + j] += to[g][j] * got[g];
                }
                row[9] += m.demand[g] * m.shortage[g] * k;
                row[10] += (m.supply[g] + m.imports[g] - m.demand[g] * (1.0 - m.shortage[g])) * k;
            }
        }
        put(format!("{{\"g\":{},\"in\":{}}}", list(rows.iter(), |r| list(r.iter(), |x| num(*x, 1))), list(took.iter(), |r| list(r.iter(), |x| num(*x, 1)))))
    })
}

/// The world market as a board (items 710 to 714, Victoria 3's world market read over Strata's
/// own). Thesis (Victoria 3 since 1.9): every good has one world price, a realm's own price is
/// read against it, and who makes the most of a good is ranked. Counter: Strata has no world
/// market to buy from: goods cross one border at a time, by the week, and a price is a region's.
/// Synthesis: nothing here moves the world. The world's price of a good is every live region's
/// price weighed by what it asks for; a realm's price likewise over its own regions; and what
/// crossed between the player's realm and each other is summed from the lanes the market kept
/// (`Sim::carried`). Flows are a month's, as the Market page shows them.
/// {"me": realm, "w": [[price, made, asked] a good], "pol": [[realm, [made], [price], [hands at the trade], [asked]]],
/// "x": [[realm, [net into the player's realm, a good]]]}. "null" before a game.
#[no_mangle]
pub extern "C" fn world_market_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let sim = &game.sim;
        use strata_sim::goods::N;
        let k = strata_sim::goods::TICKS as f64;
        let np = sim.polities.len();
        let live = |r: &&strata_sim::history::Region| r.mode != strata_sim::society::Mode::Collapsed && r.market.price[0] > 0.0;
        // per realm: made, asked, price times asked, hands at the trade
        let mut made = vec![[0.0f64; N]; np];
        let mut asked = vec![[0.0f64; N]; np];
        let mut pv = vec![[0.0f64; N]; np];
        let mut hands = vec![[0.0f64; N]; np];
        let mut any = vec![false; np];
        for r in sim.regions.iter().filter(live) {
            let (p, m) = (r.polity, &r.market);
            if p >= np {
                continue;
            }
            any[p] = true;
            for g in 0..N {
                made[p][g] += m.supply[g] * k;
                asked[p][g] += m.demand[g] * k;
                pv[p][g] += m.price[g] * m.demand[g] * k;
                hands[p][g] += m.alloc[g] * r.pop;
            }
        }
        let me = sim.player_polity();
        let mut o = String::with_capacity(8192);
        let _ = write!(o, "{{\"me\":{},", me.map(|p| p as i64).unwrap_or(-1));
        let _ = write!(
            o,
            "\"w\":{},",
            list(0..N, |g| {
                let (s, d, v) = (0..np).fold((0.0, 0.0, 0.0), |a, p| (a.0 + made[p][g], a.1 + asked[p][g], a.2 + pv[p][g]));
                format!("[{},{},{}]", num(v / f64::max(d, 1e-6), 3), num(s, 1), num(d, 1))
            })
        );
        let _ = write!(
            o,
            "\"pol\":{},",
            list((0..np).filter(|p| any[*p]), |p| {
                format!(
                    "[{},{},{},{},{}]",
                    p,
                    list(made[p].iter(), |x| num(*x, 1)),
                    list(0..N, |g| num(pv[p][g] / f64::max(asked[p][g], 1e-6), 3)),
                    list(hands[p].iter(), |x| num(*x, 0)),
                    list(asked[p].iter(), |x| num(*x, 1))
                )
            })
        );
        // what crossed between the player's realm and each other at the last market
        let mut x: Vec<(usize, [f64; N])> = Vec::new();
        if let Some(me) = me {
            for l in sim.carried.iter() {
                let (pa, pb) = (sim.regions[l.0].polity, sim.regions[l.1].polity);
                if pa == pb || (pa != me && pb != me) {
                    continue;
                }
                // (a lane's figure is what went from its first region to its second)
                let (q, sign) = if pb == me { (pa, 1.0) } else { (pb, -1.0) };
                let row = match x.iter().position(|e| e.0 == q) {
                    Some(i) => i,
                    None => {
                        x.push((q, [0.0; N]));
                        x.len() - 1
                    }
                };
                for g in 0..N {
                    x[row].1[g] += sign * l.3[g] * k;
                }
            }
        }
        x.sort_by_key(|e| e.0);
        let _ = write!(o, "\"x\":{}", list(x.iter(), |(q, v)| format!("[{},{}]", q, list(v.iter(), |y| num(*y, 1)))));
        if let Some(me) = me {
            use strata_sim::{accords, customs, goods, history, society::Mode};
            // (what crossed at its price, in the treasury's units, as the engine books a toll)
            let base: f64 = sim.regions.iter().filter(|r| r.polity == me).map(|r| r.output).sum();
            let coin = 1000.0 / base.max(1.0);
            let modes: Vec<Mode> = (0..np).map(|p| if sim.polities[p].alive { sim.polity_mode(p) } else { Mode::Collapsed }).collect();
            // customs by good (715): [lowest and highest step the law opens, the step on each good,
            // what came in and went out of each a year, [the share a duty lets in, one step and
            // two], the toll, [what a bounty widens and pays, one step and two]]
            if customs::on() {
                let law = sim.trade_policy(me, &modes);
                let (lo, hi) = customs::range(law);
                let set: Vec<i8> = (0..N).map(|g| sim.seat.as_ref().and_then(|s| s.customs[g]).unwrap_or(customs::FULL).clamp(lo, hi)).collect();
                let x = &sim.polities[me].purse;
                let b = [customs::bounty(-1), customs::bounty(-2)];
                let _ = write!(o, ",\"cu\":[{},{},{},{},{},[{},{}],{},[{},{},{},{}]]", lo, hi, list(set.iter(), |s| s.to_string()), list(x.came.iter(), |v| num(v * coin, 1)), list(x.went.iter(), |v| num(v * coin, 1)), num(customs::lets_in(1), 3), num(customs::lets_in(2), 3), num(goods::TOLL, 3), num(b[0].0, 2), num(b[0].1, 2), num(b[1].0, 2), num(b[1].1, 2));
            }
            // agreements (716): in force [realm, the goods as bits, until, 0 signed, 1 forced on
            // this realm, 2 forced on theirs]; and on offer, realm by realm: [realm, [[the good
            // named, their answer (`accord_answer`), all it would carry, what more this realm
            // would sell a year, what more it would buy]]]
            if accords::on() {
                let _ = write!(o, ",\"ac\":{}", list(sim.accords.iter().filter(|x| x.a == me || x.b == me), |x| format!("[{},{},{},{}]", if x.a == me { x.b } else { x.a }, x.goods, x.until, if !x.forced { 0 } else if x.b == me { 1 } else { 2 })));
                let year = game.year + 1;
                let offer = |sim: &history::Sim, q: usize| {
                    let gain = sim.door_gain(me, q);
                    list((0..N).filter(|&g| gain[0][g] + gain[1][g] > 0.0), |g| {
                        let goods = sim.accord_goods(g, &gain);
                        let sum = |k: usize| (0..N).filter(|i| goods & (1 << i) != 0).map(|i| gain[k][i]).sum::<f64>();
                        format!("[{},{},{},{},{}]", g, sim.accord_answer(q, me, goods, &gain, year), goods, num(sum(0) * coin, 1), num(sum(1) * coin, 1))
                    })
                };
                let _ = write!(o, ",\"of\":{},\"am\":[{},{}]", list(sim.neighbours_of(me).into_iter().filter(|&q| sim.accord_between(me, q).is_none()), |q| format!("[{},{}]", q, offer(sim, q))), accords::MOST, accords::TERM);
            }
            // who carries (719): each lane to another realm [realm, the end here, the end there, 1 by
            // sea, what the merchants of this end made on it in a year, and of that end, the ports or
            // roads at each, 1 if one more may be begun here]
            if strata_sim::carriers::on() {
                use strata_sim::works::{PORT, ROAD};
                let ours = sim.haul.lanes.iter().filter_map(|(&(a, b, sea), x)| {
                    let (pa, pb) = (sim.regions[a].polity, sim.regions[b].polity);
                    if pa == pb { None } else if pa == me { Some((pb, a, b, sea, x[0], x[1])) } else if pb == me { Some((pa, b, a, sea, x[1], x[0])) } else { None }
                });
                let _ = write!(o, ",\"cy\":{}", list(ours, |(q, i, j, sea, mine, theirs)| {
                    let more = sim.ruled(i) && sim.work_blocked(if sea { PORT } else { ROAD }, i).is_none();
                    format!("[{},{},{},{},{},{},{},{},{}]", q, i, j, sea as u8, num(mine * coin, 2), num(theirs * coin, 2), sim.berths(i, sea), sim.berths(j, sea), more as u8)
                }));
            }
            // standing (717): good by good, what this realm's works were paid over the price in a
            // year and what its people paid others; what it may ask of a buyer that makes none, as a
            // share of the price; and the share of the world's make under which nobody may ask
            if strata_sim::standing::on() {
                use strata_sim::standing::{margin, FLOOR};
                let shares = sim.world_shares()[me];
                let year = |t: &Vec<[f64; N]>| list(0..N, |g| num(t.get(me).map_or(0.0, |x| x[g]) * coin, 2));
                let _ = write!(o, ",\"st\":[{},{},{},{}]", year(&sim.haul.sold), year(&sim.haul.bought), list(0..N, |g| num(margin(shares[g], 0.0, 0.0), 3)), num(FLOOR, 2));
            }
            // dependence (718): the needed goods one side takes a quarter or more of from the other
            // [realm, 0 this realm leans on it or 1 it leans on this one, the good, the share]; the
            // embargoes [realm, until, 1 if it is this realm's own]; whom it may press [realm, the
            // odds, what an agreement and a door would carry as bits, 1 if it has a war to end];
            // and the hours back per hundred sent, with the years running they have been low
            // (below 0) or high (above 0), and the figures the rule reads
            use strata_sim::dependence::{self, Ask};
            if dependence::on() {
                let t = &sim.ties;
                let year = game.year + 1;
                let of = |l: &&dependence::Lean| l.p == me || l.on == me;
                let _ = write!(o, ",\"dp\":{}", list(t.leans.iter().filter(of), |l| format!("[{},{},{},{}]", if l.p == me { l.on } else { l.p }, (l.on == me) as u8, l.g, num(l.share, 3))));
                let _ = write!(o, ",\"em\":{}", list(t.embargoes.iter().filter(|e| e.by == me || e.on == me), |e| format!("[{},{},{}]", if e.by == me { e.on } else { e.by }, e.until, (e.by == me) as u8)));
                let mut whom: Vec<usize> = vec![];
                for l in t.leans.iter().filter(|l| l.on == me) {
                    if !whom.contains(&l.p) && sim.press_free(me, l.p, year) {
                        whom.push(l.p);
                    }
                }
                let _ = write!(o, ",\"pr\":{}", list(whom.iter(), |&q| {
                    let odds = sim.lean(q, me).map_or(0.0, |l| sim.press_odds(&l));
                    format!("[{},{},{},{},{}]", q, num(odds, 3), sim.press_goods(me, q, Ask::Accord), sim.press_goods(me, q, Ask::Door), sim.press_goods(me, q, Ask::Peace))
                }));
                let _ = write!(o, ",\"hx\":[{},{},{},{},{}],\"ph\":[{},{}]", num(t.hours.get(me).copied().unwrap_or(0.0), 0), t.years.get(me).copied().unwrap_or(0), dependence::DRAINS, dependence::FEEDS, dependence::FELT, dependence::HOLDS, dependence::REST);
            }
        }
        o.push('}');
        put(o)
    })
}

/// Who moved between regions in the last year (item 418, release 3), for the walkers on the
/// living map, the region's tooltip and its card: each flow as [from, to, people, why (0 hunger,
/// 1 work, 2 land, 3 wages, 4 war), the class most of them were (its number)], the classes of
/// one reason summed. "null" before a game.
#[no_mangle]
pub extern "C" fn moves_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        use strata_sim::migration::Why;
        let why = |w: Why| match w {
            Why::Hunger => 0,
            Why::Work => 1,
            Why::Land => 2,
            Why::Wages => 3,
            Why::War => 4,
        };
        // (from, to, why, people, the largest class and its people)
        let mut f: Vec<(usize, usize, u8, f64, u8, f64)> = vec![];
        for m in &game.sim.moves {
            let w = why(m.why);
            match f.iter_mut().find(|x| x.0 == m.from && x.1 == m.to && x.2 == w) {
                Some(x) => {
                    x.3 += m.n;
                    if m.n > x.5 {
                        x.4 = m.class as u8;
                        x.5 = m.n;
                    }
                }
                None => f.push((m.from, m.to, w, m.n, m.class as u8, m.n)),
            }
        }
        put(list(f.iter().filter(|x| x.3 >= 0.5), |x| format!("[{},{},{},{},{}]", x.0, x.1, num(x.3, 0), x.2, x.4)))
    })
}

/// Everything the ground knows about one tile, for the tile card under the pointer: where it is,
/// its height or depth, ground, months, rain, water, rock, plate, fertility and deposits, with
/// their names. "null" for a world without a ground.
#[no_mangle]
pub extern "C" fn tile_json(i: u32) -> *const u8 {
    use strata_sim::ground::{tile_point, BIOMES, DEPOSITS, ROCKS, SETTINGS, WATER};
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let w = &game.sim.world;
        let (Some(gr), i) = (w.ground.as_ref(), i as usize) else { return put("null".into()) };
        if i >= gr.biome.len() {
            return put("null".into());
        }
        // where: the pole is the sphere's first axis (as the generator measures latitude)
        let p = tile_point(w.w, w.h, i % w.w, i / w.w);
        let deg = 180.0 / std::f64::consts::PI;
        let lon = p[2].atan2(p[1]) * deg;
        // how much of this tile's plate is land: a continental plate or an oceanic one
        let (mut on, mut all) = (0usize, 0usize);
        for j in 0..gr.plate.len() {
            if gr.plate[j] == gr.plate[i] {
                all += 1;
                if w.elev[j] > 0.0 {
                    on += 1;
                }
            }
        }
        let deps: Vec<&str> = (0..DEPOSITS.len()).filter(|k| gr.deposits[i] & (1 << k) != 0).map(|k| DEPOSITS[k]).collect();
        let mut o = String::with_capacity(400);
        let _ = write!(
            o,
            "{{\"lat\":{},\"lon\":{},\"m\":{},\"biome\":{},\"river\":{},\"cold\":{},\"warm\":{},\"mean\":{},\"rain\":{},\"pet\":{},\"water\":{},\"wells\":{},\"rock\":{},\"plate\":{},\"land\":{},\"setting\":{},\"fert\":{},\"deposits\":{}}}",
            num(gr.lat[i] as f64 * deg, 1),
            num(lon, 1),
            num(w.elev[i] as f64 * 5000.0, 0),
            esc(BIOMES[gr.biome[i] as usize].0),
            gr.river[i],
            num(gr.tcold[i] as f64, 0),
            num(gr.twarm[i] as f64, 0),
            num(gr.tmean[i] as f64, 0),
            num(gr.rain_mm[i] as f64, 0),
            num(gr.pet[i] as f64, 0),
            esc(WATER[gr.water[i] as usize]),
            num(gr.aquifer[i] as f64 * 100.0, 0),
            esc(ROCKS[gr.rock[i] as usize]),
            gr.plate[i],
            num(on as f64 / all.max(1) as f64, 2),
            esc(SETTINGS[gr.setting[i] as usize]),
            num(w.fert[i] as f64 * 100.0, 0),
            list(deps.iter(), |d| esc(d)),
        );
        put(o)
    })
}

/// The map and other things that never change. Call once.
#[no_mangle]
pub extern "C" fn world_json() -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let w = &game.sim.world;
        let mut o = String::from("{");
        #[allow(non_snake_case)]
        let (W, H) = (w.w, w.h);
        let _ = write!(o, "\"seed\":{},\"W\":{},\"H\":{},\"gen\":{},\"loops\":{},", w.seed, W, H, w.gen, w.loops());
        if let Some(g) = &w.ground {
            // Generator 2's map is 113,664 tiles, so each layer goes as one byte a tile, in base64
            // (the page decodes them into typed arrays): the 21 biomes; height in 120ths of a
            // unit (one unit is 5 km) either side of the sea; the river's size and the way its
            // water leaves (size + 4 x direction, 0 where there is none); the region (+1, so the
            // sea is 0); and fertility in 255ths.
            let b = |f: &dyn Fn(usize) -> u8| b64(&(0..W * H).map(f).collect::<Vec<u8>>());
            let _ = write!(o, "\"g21\":\"{}\",", b(&|i| g.biome[i]));
            let _ = write!(o, "\"h8\":\"{}\",", b(&|i| ((w.elev[i] as f64 * 120.0).round().clamp(-127.0, 127.0) as i8) as u8));
            let _ = write!(o, "\"riv\":\"{}\",", b(&|i| if g.rdir[i] >= 0 && g.river[i] > 0 { g.river[i] + 4 * g.rdir[i] as u8 } else { 0 }));
            let _ = write!(o, "\"reg8\":\"{}\",", b(&|i| (w.region[i] + 1) as u8));
            let _ = write!(o, "\"fert8\":\"{}\",", b(&|i| (w.fert[i] as f64 * 255.0).round() as u8));
            let _ = write!(o, "\"lakes\":{},", list(g.lake_salt.iter(), |s| if *s { "1".into() } else { "0".into() }));
            let _ = write!(o, "\"lake8\":\"{}\",", b(&|i| if g.lake[i] < 0 { 0 } else if g.lake_salt[g.lake[i] as usize] { 2 } else { 1 }));
            // the seas, ranges, great rivers and lakes, found and named (item 492)
            let _ = write!(o, "\"geo\":{},", geo::geo_json(w));
        } else {
            let glyphs: String = (0..W * H).map(|i| if w.river[i] && !w.biome[i].is_water() { '~' } else { w.biome[i].glyph() }).collect();
            let _ = write!(o, "\"glyph\":{},", esc(&glyphs));
            let _ = write!(o, "\"biome\":{},", list(0..W * H, |i| (w.biome[i] as u8).to_string()));
            let _ = write!(o, "\"river\":{},", esc(&(0..W * H).map(|i| if w.river[i] { '1' } else { '0' }).collect::<String>()));
            let _ = write!(o, "\"elev\":{},", list(0..W * H, |i| num((w.elev[i] - w.sea) as f64, 2)));
            let _ = write!(o, "\"rain\":{},", list(0..W * H, |i| num(w.rain[i] as f64, 2)));
            let _ = write!(o, "\"minerals\":{},", list(0..W * H, |i| num(w.minerals[i] as f64, 2)));
            let _ = write!(o, "\"region\":{},", list(0..W * H, |i| w.region[i].to_string()));
        }
        let _ = write!(
            o,
            "\"regions\":{},",
            list(w.regions.iter(), |g| format!("{{\"name\":{},\"cul\":{},\"cap\":[{},{}],\"tiles\":{}}}", esc(&g.name), g.culture, g.capital.0, g.capital.1, g.tiles))
        );
        let _ = write!(o, "\"cultures\":{},", list(w.cultures.iter(), |c| esc(&c.name)));
        let _ = write!(o, "\"rotors\":{},", list(ROTOR_NAMES.iter(), |n| esc(n)));
        let _ = write!(o, "\"goods\":{},", list(strata_sim::goods::NAMES.iter(), |n| esc(n)));
        // (item 1146) what realms call themselves, order by order: the page reads a realm's order and its own word from its name
        let _ = write!(o, "\"titles\":{},", list(strata_sim::titles::TITLES.iter(), |m| list(m.iter().flatten(), |t| esc(t))));
        let _ = write!(o, "\"works\":{},", list(strata_sim::works::DEFS.iter(), |d| format!("[{},{},{},{},{},{},{}]", esc(d.name), d.months, num(d.cost, 0), esc(d.effects), esc(d.help), esc(d.wants.name()), esc(d.pays.name()))));
        let _ = write!(o, "\"buildings\":{},", list(strata_sim::plant::DEFS.iter(), |d| format!("[{},{},{},{},{}]", esc(d.name), esc(d.home), d.months, num(d.cost, 1), esc(d.help))));
        {
            use strata_sim::plant::{COTTAGE, HANDS, HOUSED, PIT, QUEUE, SITES};
            let _ = write!(o, "\"plantK\":[{},{},{},{},{},{}],", HANDS, SITES, QUEUE, COTTAGE, HOUSED, HANDS * PIT);
            // the creeds' names, in their order (item 338: from data)
            let _ = write!(o, "\"creeds\":{},", list(strata_sim::causes::creeds().iter(), |c| esc(&c.name)));
            // and what each says (item 358: its `words`, one line on a movement's card and the map's hover)
            let _ = write!(o, "\"creedw\":{},", list(strata_sim::causes::creeds().iter(), |c| esc(&c.words)));
            {
                // the state's hand on goods: what a levy takes, what it pays (elsewhere, under the lords), what a subsidy costs
                use strata_sim::goods::{LEVY_PAYS, LEVY_PAYS_LORDS, SUBSIDY, TAKE};
                let _ = write!(o, "\"handK\":[[{},{}],[{},{}],[{},{}]],", TAKE[1], TAKE[2], LEVY_PAYS, LEVY_PAYS_LORDS, SUBSIDY[1], SUBSIDY[2]);
                // production methods: [name, what a housed hand turns out, tools drawn, fuel drawn] for each
                {
                    use strata_sim::plant::{METHODS, METHOD_IN, METHOD_YIELD};
                    let _ = write!(o, "\"methodK\":{},", list(0..3, |k| format!("[{},{},{},{},{}]", esc(METHODS[k]), METHOD_YIELD[k], METHOD_IN[k].0, METHOD_IN[k].1, strata_sim::plant::METHOD_TOOLS[k])));
                }
                let _ = write!(o, "\"hoard\":{},\"deep\":{},", strata_sim::history::Sim::HOARD, strata_sim::history::Sim::DEEP);
            }
        }
        let _ = write!(o, "\"acts\":{},", list(strata_sim::acts::ACTS.iter(), |a| format!("[{},{},{},{},{}]", esc(a.name), num(a.cost, 0), a.rest, esc(a.effects), esc(a.help))));
        let _ = write!(o, "\"decisions\":{}", list(decisions().iter(), |d| format!("[{},{},{},{},{}]", esc(&d.label), num(d.cost, 0), d.cooldown, list(d.effects.iter(), |e| esc(&effect_words(&e.var, e.delta))), d.tools)));
        o.push('}');
        put(o)
    })
}

/// For the page's own tests only (item 222): the engine faults, as a bug would, so the page's
/// guard can be seen to hold the clock and say so. Not a move in the game.
#[no_mangle]
pub extern "C" fn test_fault() {
    panic!("a test fault");
}

/// For the page's own tests only: the seat's realm falls, as if conquered. Not a move in the
/// game, so it is not recorded in a save.
#[no_mangle]
pub extern "C" fn test_fall() {
    GAME.with(|g| {
        if let Some(game) = g.borrow_mut().as_mut() {
            let year = game.year;
            game.sim.fall(year, "realm", "test");
        }
    });
}

/// For the page's own tests only (item 718): the realm hers takes most from puts a demand to
/// her, and its card is on her desk. Not recorded.
#[no_mangle]
pub extern "C" fn test_demand() -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let year = game.year;
        let card = strata_sim::dilemmas::dilemmas().iter().position(|d| d.id == "pressed");
        if !game.sim.test_demand() {
            return 0;
        }
        match (game.sim.seat.as_mut(), card) {
            (Some(s), Some(dilemma)) => {
                s.pending = Some(strata_sim::dilemmas::Pending { dilemma, region: s.region, year, answer: None, voice: None });
                1
            }
            _ => 0,
        }
    })
}

/// For the page's own tests only (item 718): a region to be seated in with somebody to press
/// (0) or a supplier with a demand to make (1); -1 if this world has none now.
#[no_mangle]
pub extern "C" fn test_lean_seat(kind: u32) -> i32 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return -1 };
        let mut ps: Vec<usize> = game.sim.ties.leans.iter().map(|l| if kind == 0 { l.on } else { l.p }).collect();
        ps.sort_unstable();
        ps.dedup();
        for p in ps {
            let mut sim = game.sim.clone();
            let at = sim.polities[p].capital_region;
            let y = game.year + 1;
            sim.take_seat(at, y);
            let fits = if kind == 0 {
                sim.ties.leans.iter().any(|l| l.on == p && sim.press_free(p, l.p, y) && strata_sim::dependence::ASKS.iter().any(|&a| sim.press_goods(p, l.p, a) != 0))
            } else {
                sim.test_demand()
            };
            if fits && sim.player_polity() == Some(p) {
                return at as i32;
            }
        }
        -1
    })
}

/// For the page's own tests only (item 820): the order of the seat is put in question, with
/// the councils standing ready to follow it (capital where the councils rule). Not recorded.
#[no_mangle]
pub extern "C" fn test_last_act() -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let year = game.year;
        let to = match game.sim.seat.as_ref().map(|s| s.mode()) {
            Some(strata_sim::society::Mode::Communal) => strata_sim::society::Mode::Capitalist,
            _ => strata_sim::society::Mode::Communal,
        };
        game.sim.test_last_act(to, year) as u32
    })
}

#[no_mangle]
pub extern "C" fn test_enact(l: u32) -> u32 {
    // (test hook, item 275: put law `l` in the player's books, as if passed, so a page test
    // can see what it bars; not a choice, so it is not logged)
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        match game.sim.seat.as_mut() {
            Some(s) if (l as usize) < strata_sim::laws::laws().len() && !s.enacted.contains(&(l as usize)) => {
                s.enacted.push(l as usize);
                1
            }
            _ => 0,
        }
    })
}

/// For the page's own tests only: a region of another order, from another realm, passes to
/// the seat's realm as if conquered, keeping its order. Its index, or -1. Not recorded in a save.
#[no_mangle]
pub extern "C" fn test_foreign() -> i32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return -1 };
        let sim = &mut game.sim;
        let Some(me) = sim.player_polity() else { return -1 };
        let mine = sim.polity_mode(me);
        let Some(i) = (0..sim.regions.len()).find(|&i| sim.regions[i].polity != me && sim.regions[i].mode != mine && sim.regions[i].mode != strata_sim::society::Mode::Collapsed && sim.polities[sim.regions[i].polity].capital_region != i) else { return -1 };
        sim.regions[i].polity = me;
        i as i32
    })
}

/// This year's state, the events and figures since the last call, the seat, and the
/// detail of region `sel` (-1 for none).
#[no_mangle]
pub extern "C" fn frame_json(sel: i32) -> *const u8 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return put("null".into()) };
        let sim = &game.sim;
        let mut o = String::from("{");
        let _ = write!(o, "\"y\":{},\"mo\":{},\"d\":{},", game.year, game.month, game.day);
        // every cause: [region, kind, rung, the region it followed or -1, strength, face, creed]
        let _ = write!(o, "\"cz\":{},", list(game.sim.causes.iter(), |c| format!("[{},{},{},{},{},{},{}]", c.region, c.kind.index(), c.rung, c.from.map(|f| f as i32).unwrap_or(-1), num(c.strength, 2), c.face.index(), c.creed)));
        let _ = write!(o, "\"pn\":{},", list(sim.polities.iter(), |p| esc(&p.name)));
        // works standing or going up anywhere: [cell, kind, built, region, share of its months done]
        let _ = write!(
            o,
            "\"wk\":{},",
            list(sim.regions.iter().enumerate().flat_map(|(i, r)| r.works.iter().map(move |w| (i, w))), |(i, w)| format!(
                "[{},{},{},{},{}]",
                w.cell,
                w.kind,
                w.built as u8,
                i,
                if w.built { "1".into() } else { num(w.done / strata_sim::works::DEFS[w.kind].months, 2) }
            ))
        );
        let _ = write!(
            o,
            "\"r\":{},",
            list(sim.regions.iter(), |r| {
                let ex = r.exploited();
                format!(
                    "[{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}]",
                    r.mode.index(),
                    r.polity,
                    num(r.pop, 0),
                    num(r.tools, 2),
                    num(r.unrest, 2),
                    r.principal,
                    num(ex.map(|e| r.classes[e].clarity).unwrap_or(0.0), 2),
                    num(ex.map(|e| r.classes[e].org).unwrap_or(0.0), 2),
                    num(r.ruling_income_share(), 2),
                    num(r.w, 2),
                    num(r.v, 2),
                    list(r.rotors.iter(), |x| num(x.energy, 2)),
                    num(r.resonance, 2),
                    num(r.tension, 2),
                    if sim.ruled(r.id) { 1 } else { 0 },
                    num(r.deprivation, 2),
                    num(r.caste(), 2),
                    num(r.siege, 2),
                    // (the share of its hands out on strike or risen: the map's picket lines)
                    num(r.struck, 2),
                    // (what the region makes, in the engine's own measure: the page reads it as a share of the realm's, item 491)
                    num(r.output, 1),
                    // (the credit triangle, slice 1: the works' debt against a year's output, the
                    // rate they pay on it in 1000, the profit share after interest, the tension)
                    num(if r.mode == strata_sim::society::Mode::Capitalist { r.d } else { 0.0 }, 3),
                    num(r.interest * 1000.0, 0),
                    num(r.profit_share, 3),
                    num(r.tri.credit, 2),
                    // (item 514: the concentration of capital here, 0 to 1; 0 outside capital)
                    num(r.conc, 2)
                )
            })
        );
        // (item 458, the core strip: each region's five triangles as the engine holds them, read only.
        // [tension by layer, the principal layer, which side leads (1 = the ruled), the outlook by layer,
        // the principal among the layers that can break an order: tension times determination, the
        // engine's own weights]; the layers run metabolism, forces and relations, surplus, class power,
        // consciousness)
        let _ = write!(
            o,
            "\"tri\":{},",
            list(sim.regions.iter(), |r| format!(
                "[{},{},{},{},{}]",
                list(r.tri.tension.iter(), |x| num(*x, 2)),
                r.tri.principal,
                list(r.tri.ruled_lead.iter(), |x| (if *x { "1" } else { "0" }).to_string()),
                list(r.tri.outlook.iter(), |x| num(*x, 2)),
                (0..5usize)
                    .filter(|&k| strata_sim::triangles::ANTAGONISTIC[k])
                    .max_by(|&a, &b| (r.tri.tension[a] * strata_sim::triangles::DETERMINATION[a]).partial_cmp(&(r.tri.tension[b] * strata_sim::triangles::DETERMINATION[b])).unwrap_or(std::cmp::Ordering::Equal))
                    .unwrap_or(1)
            ))
        );
        let me = sim.player_polity();
        // the bills on each realm's table, for the debates at its seat (item 63): [seat region,
        // how far it has come (-0.5 defeated .. 1 enacted), how far it moves in a year with the
        // push, pushed, a repeal, the law]
        let _ = write!(o, "\"bl\":{},", {
            let laws = strata_sim::laws::laws();
            let mut v: Vec<String> = Vec::new();
            if let (Some(s), Some(_)) = (sim.seat.as_ref(), me) {
                if let Some(b) = &s.bill {
                    let pace = b.backing + if b.pushed { strata_sim::laws::PUSH * sim.push_reach() } else { 0.0 };
                    v.push(format!("[{},{},{},{},{},{}]", s.region, num(b.progress, 3), num(pace, 3), b.pushed as u8, b.repeal as u8, esc(&laws[b.law].label)));
                }
            }
            for (p, x) in sim.polities.iter().enumerate() {
                if !x.alive || Some(p) == me { continue; }
                if let Some(b) = &x.purse.bill {
                    let pace = b.backing + if b.pushed { strata_sim::laws::PUSH * sim.reach_in(p) } else { 0.0 };
                    v.push(format!("[{},{},{},{},{},{}]", x.capital_region, num(b.progress, 3), num(pace, 3), b.pushed as u8, b.repeal as u8, esc(&laws[b.law].label)));
                }
            }
            format!("[{}]", v.join(","))
        });
        // who might make war on the seat: [polity, chance this year, strength against yours]
        // great questions gathering in the realm: [title, region, what is heard]
        let _ = write!(
            o,
            "\"brew\":{},",
            list(sim.brewing(game.year + 1).iter(), |&(di, i)| {
                let d = &strata_sim::dilemmas::dilemmas()[di];
                format!("[{},{},{}]", esc(&d.title), i, esc(&d.omen.replace("{region}", &sim.regions[i].name)))
            })
        );
        let _ = write!(o, "\"threat\":{},", list(sim.war_threats(game.year + 1).iter(), |t| format!("[{},{},{}]", t.0, num(t.1, 3), num(t.2, 2))));
        let _ = write!(
            o,
            "\"wars\":{},",
            list(sim.wars_on.iter().enumerate(), |(wi, w)| {
                let mine = me.map(|m| if w.a.contains(&m) { 1 } else if w.b.contains(&m) { -1 } else { 0 }).unwrap_or(0);
                let peace = sim.peace_open(wi, game.year + 1);
                let friends: Vec<usize> = (0..sim.polities.len()).filter(|&q| sim.would_join(wi, q)).collect();
                // what the terms name, what the war has cost, each side's will to go on, and any letter from the other camp
                let (take, give) = sim.prizes(wi);
                let reg = |r: Option<usize>| r.map(|x| x as i64).unwrap_or(-1);
                let dead = if mine >= 0 { w.dead } else { (w.dead.1, w.dead.0) };
                let sup = |m: bool| {
                    let s = sim.war_support(wi, m, game.year + 1);
                    // (W3) and by class: [kind, its will, its weight in the side's will, its dead]
                    let a_side = sim.player_polity().map(|p| w.a.contains(&p)).unwrap_or(true) == m;
                    let dead = &w.dead_by[if a_side { 0 } else { 1 }];
                    format!("[{},{},{}]", num(s.now, 0), list(s.causes.iter(), |c| format!("[{},{}]", esc(c.0), num(c.1, 0))), list(s.classes.iter(), |c| format!("[{},{},{},{}]", c.0, num(c.1, 0), num(c.2, 3), num(dead[c.0 as usize], 1))))
                };
                let offer = w.offer.map(|t| format!("[{},{}]", t, (w.offer_left * (strata_sim::goods::MONTHS * strata_sim::goods::DAYS) as f64).ceil().max(1.0) as i64)).unwrap_or("null".into());
                format!(
                    "{{\"goal\":{},\"pre\":{},\"can\":{},\"fold\":[{},{}],\"take\":{},\"give\":{},\"dead\":[{},{}],\"sup\":[{},{}],\"offer\":{},\"a\":{},\"b\":{},\"since\":{},\"age\":{},\"pos\":{},\"score\":{},\"mine\":{},\"fronts\":{},\"peace\":{},\"friends\":{},\"lines\":{},\"battles\":{},\"plan\":[{},{}],\"plans\":{},\"crisis\":{}}}",
                    // what the side that declared named as its goal, in the page's bits
                    w.goal.bits(),
                    // (and the infamy it paid for that, not yet matched by anything taken)
                    num(w.prepaid, 0),
                    // what the new terms could be put on the table at all, for the player: [annex them
                    // whole (a small realm), ask them to be her subject, offer to be theirs, the
                    // regions they hold, the tribute they would pay a year, the tribute she would,
                    // whether their orders differ (regime change), their order, hers, investment
                    // rights for her capital in their land, for theirs in hers; the goods an open door would
                    // carry over their border for her, and over hers for them, as bits (716)]
                    if mine != 0 {
                        let (me, them) = if mine > 0 { (w.a[0], w.b[0]) } else { (w.b[0], w.a[0]) };
                        let pl = sim.player_polity().unwrap_or(me);
                        let held = sim.regions.iter().filter(|r| r.polity == them).count();
                        format!("[{},{},{},{},{},{},{},{},{},{},{},{},{}]", (held <= strata_sim::war::ANNEX_MOST) as u8, (sim.overlord_of(pl).is_none() && sim.overlord_of(them) != Some(pl)) as u8, (me == pl && sim.overlord_of(pl) != Some(them)) as u8, held, num(sim.tribute_of(them), 0), num(sim.tribute_of(pl), 0), sim.orders_differ(pl, them) as u8, sim.polity_mode(them).index(), sim.polity_mode(pl).index(), sim.rights_open(pl, them) as u8, sim.rights_open(them, pl) as u8, if sim.door_open(pl, them) { sim.door_goods(pl, them) } else { 0 }, if sim.door_open(them, pl) { sim.door_goods(them, pl) } else { 0 })
                    } else {
                        "null".to_string()
                    },
                    sim.gives_up(wi, true).map(|g| format!("[{},{}]", g.0, g.1 as u8)).unwrap_or("[-1,0]".into()),
                    sim.gives_up(wi, false).map(|g| format!("[{},{}]", g.0, g.1 as u8)).unwrap_or("[-1,0]".into()),
                    reg(take),
                    reg(give),
                    num(dead.0, 3),
                    num(dead.1, 3),
                    sup(true),
                    sup(false),
                    offer,
                    list(w.a.iter(), |x| x.to_string()),
                    list(w.b.iter(), |x| x.to_string()),
                    w.since,
                    num(w.age, 3),
                    // the player's position at a peace: [what it commands, what she must offer to be heard,
                    // has the war dragged, what they would pay her a year, what she would pay them]
                    if mine != 0 {
                        let (me, them) = if mine > 0 { (w.a[0], w.b[0]) } else { (w.b[0], w.a[0]) };
                        let s = sim.my_score(wi).unwrap_or(0.0);
                        format!("[{},{},{},{},{}]", num(sim.position(wi, mine > 0, game.year + 1), 0), num((-100.0 * s - 15.0).max(0.0), 0), (w.age >= strata_sim::war::DRAGGED) as u8, num(strata_sim::war::REPARATIONS * sim.upkeep_of(them), 0), num(strata_sim::war::REPARATIONS * sim.upkeep_of(me), 0))
                    } else {
                        "null".to_string()
                    },
                    num(w.score, 2),
                    mine,
                    list(sim.fronts(w).iter(), |(x, y)| format!("[{},{}]", x, y)),
                    list(peace.iter(), |x| x.to_string()),
                    list(friends.iter(), |x| x.to_string()),
                    // (W2) each line: [realm on the side that declared, realm on the other, where it stands]
                    list(w.lines.iter(), |l| format!("[{},{},{}]", l.p, l.q, num(l.x, 2))),
                    // the last battles, newest last: [year, p, q, did the side that declared win, dead of each side]
                    list(w.battles.iter().rev().take(12).rev(), |b| format!("[{},{},{},{},{},{}]", b.year, b.p, b.q, b.a_won as u8, num(b.dead.0, 3), num(b.dead.1, 3))),
                    // (W4) each side's plan (255: the officers' own) and months left of a change; the plans hers may take
                    format!("[{},{}]", w.plan[0], num(w.plan_wait[0] * 12.0, 1)),
                    format!("[{},{}]", w.plan[1], num(w.plan_wait[1] * 12.0, 1)),
                    if mine != 0 { list(sim.plans_open(wi).into_iter(), |k| k.to_string()) } else { "[]".to_string() },
                    // (W5) months left of the crisis before the shooting starts (0: fought)
                    num(w.crisis * 12.0, 2)
                )
            })
        );
        let _ = write!(o, "\"weary\":{},\"upkeep\":{},\"held\":{},", num(sim.seat.as_ref().map(|s| s.weary).unwrap_or(0.0), 1), num(sim.war_upkeep(), 0), me.map(|m| sim.regions.iter().filter(|r| r.polity == m).count()).unwrap_or(0));
        // the budget for trouble: how far the realm is reeling, its years of calm, and what both do to the dice
        // (0.43: a new hand's training wheels are not in the frame: nothing on the page names them)
        let _ = write!(o, "\"reeling\":{},\"calm\":{},\"budget\":{},", num(sim.seat.as_ref().map(|s| s.reeling).unwrap_or(0.0), 2), sim.seat.as_ref().map(|s| s.calm).unwrap_or(0), num(sim.budget(), 2));
        // every polity's strength in arms, for the strength view of the map
        // (W2) who holds each region in war: -1 for none
        let _ = write!(o, "\"held_by\":{},", list(sim.regions.iter(), |r| r.held_by.map_or(-1, |h| h as i64).to_string()));
        let _ = write!(o, "\"mil\":{},", list(0..sim.polities.len(), |p| num(sim.military(p), 2)));
        // every region's buildings, whole levels a good, for the map (the living map, item 229)
        let _ = write!(o, "\"lv\":{},", list(sim.regions.iter(), |r| list(0..strata_sim::goods::N, |g| (r.levels(g).floor().max(0.0) as i64).to_string())));
        // every polity's seat, where its strength stands in peace (the living map, item 399): its
        // capital if it still holds it, else the first region it holds, else -1 for a realm gone
        let _ = write!(
            o,
            "\"pseat\":{},",
            list(0..sim.polities.len(), |p| {
                let c = sim.polities[p].capital_region;
                let held = |i: usize| sim.regions[i].polity == p;
                if !sim.polities[p].alive { -1 } else if c < sim.regions.len() && held(c) { c as i64 } else { (0..sim.regions.len()).find(|&i| held(i)).map_or(-1, |i| i as i64) }.to_string()
            })
        );
        // every polity's infamy, and the rule of the league: [where it starts, the chance a year at that mark, what fades a year]
        let _ = write!(o, "\"inf\":{},\"league\":[{},{},{}],", list(0..sim.polities.len(), |p| num(sim.infamy_of(p), 1)), num(strata_sim::war::tune(3), 1), num(strata_sim::war::tune(4), 2), num(strata_sim::war::tune(5), 3));
        // what a war draws while it lasts: [hands under arms, arms bought as a share of output, how far the player's realm is called up, soldiers' pay a year]
        let called = sim.realm().iter().map(|&j| sim.regions[j].mobilised).fold(0.0, f64::max);
        // reparations the player's realm pays or is paid: [from, to, until, a year]; and what each concession weighs
        let me_p = sim.player_polity();
        let _ = write!(o, "\"dues\":{},\"dealw\":[{},{},{},{},{}],", list(sim.dues.iter().filter(|d| Some(d.from) == me_p || Some(d.to) == me_p), |d| format!("[{},{},{},{}]", d.from, d.to, d.until, num(d.yearly, 0))), strata_sim::war::W_PROVINCE, strata_sim::war::W_HUMBLE, strata_sim::war::W_PAY, strata_sim::war::HUMBLED_ORG, strata_sim::war::HUMBLED_TRUCE);
        // the provinces under her flag that keep another order (item 167): [region, how far its
        // remaking has gone or -1, the share of the way it goes a year, whether this week was
        // paid]; and the rule: [what a week of it costs her realm now, the share of what her
        // treasury takes in that it costs (item 377)]
        let _ = write!(o, "\"remk\":{},\"remkc\":{},", list(me_p.into_iter().flat_map(|p| (0..sim.regions.len()).filter(move |&i| sim.regions[i].polity == p && !sim.ruled(i))), |i| {
            let r = sim.remakes.iter().find(|r| r.region == i);
            format!("[{},{},{},{},{}]", i, num(r.map(|r| r.done).unwrap_or(-1.0), 3), num(sim.remake_pace(i), 3), r.map(|r| r.paid as u8).unwrap_or(1), me_p.map(|p| sim.remake_open(p, i) as u8).unwrap_or(0))
        }), format!("[{},{}]", num(me_p.map(|p| sim.remake_cost(p)).unwrap_or(strata_sim::remake::FLOOR), 3), strata_sim::remake::SHARE));
        // every subject realm in the world: [subject, overlord, tribute a year]; and the rule:
        // [what a subject weighs at the table, what annexing weighs, the share of income paid,
        // the most regions a realm annexed whole may hold, arms against the overlord's at which
        // a subject nobody plays throws it off]
        let _ = write!(o, "\"subj\":{},\"subjk\":[{},{},{},{},{},{},{},{}],", list((0..sim.polities.len()).filter_map(|s| sim.overlord_of(s).map(|ov| (s, ov))), |(s, ov)| format!("[{},{},{}]", s, ov, num(sim.tribute_of(s), 0))), strata_sim::war::W_SUBJECT, strata_sim::war::W_ANNEX, strata_sim::war::SUBJECT_TRIBUTE, strata_sim::war::ANNEX_MOST, strata_sim::war::SUBJECT_BREAK, strata_sim::war::W_REGIME, strata_sim::war::W_RIGHTS, strata_sim::war::W_DOOR);
        // (W4) and her levers: [.., call-up -2..2, who pays -2..2, whether the levers are in force]
        let purse = me_p.map(|p| (sim.polities[p].purse.call, sim.polities[p].purse.pays)).unwrap_or((0, 0));
        let _ = write!(o, "\"mobil\":[{},{},{},{},{},{},{}],", strata_sim::war::MOBIL_HANDS, strata_sim::war::MOBIL_ARMS, num(called, 2), num(sim.war_upkeep(), 1), purse.0, purse.1, strata_sim::war::levers_rule() as u8);
        if sim.seat.as_ref().map(|s| !s.over).unwrap_or(false) {
            // the classes of the realm, summed over its regions:
            // [kind, people, income, clarity, organisation, causes, [atomised, aware, reaction, vanguard]]
            // then what it goes short of, its share of the take, [poorest tenth, middle, richest tenth],
            // and what parts or closes its incomes: [cause (`gap::CAUSES`), weight] (above nought widens)
            let realm = sim.realm();
            let mut agg: Vec<(u8, f64, f64, f64, f64, [f64; 4], [f64; 3], [f64; 3], [f64; 14])> = Vec::new();
            // who hands over the realm's take, class by class (item 276): each region's shares
            // weighed by what it turns out
            let (mut take_by, mut take_w) = ([0.0f64; 16], 0.0);
            for &i in &realm {
                let r = &sim.regions[i];
                take_w += r.output;
                for &(k, s) in &r.take_by {
                    take_by[(k as usize).min(15)] += r.output * s;
                }
            }
            for &i in &realm {
                let r = &sim.regions[i];
                // what parts or closes each class's incomes here (item 544, `gap.rs`)
                let wanted = if strata_sim::gap::on() { sim.gap_wanted(i) } else { Vec::new() };
                for c in r.classes.iter().filter(|c| c.kind != ClassKind::Landlords || r.has_landlords()) {
                    let n = r.pop * c.share;
                    let sub = c.sub_split();
                    let k = c.kind as u8;
                    if !agg.iter().any(|a| a.0 == k) {
                        agg.push((k, 0.0, 0.0, 0.0, 0.0, [0.0; 4], [0.0; 3], [0.0; 3], [0.0; 14]));
                    }
                    let a = agg.iter_mut().find(|a| a.0 == k).unwrap();
                    a.1 += n;
                    a.2 += n * c.income;
                    a.3 += n * c.clarity;
                    a.4 += n * c.org;
                    for (x, s) in a.5.iter_mut().zip(sub.iter()) {
                        *x += n * s;
                    }
                    // what a head of the class goes short of: grain, fuel, cloth (item 276)
                    // (cell by cell over the class's incomes: the poorest of a class go short first)
                    let mut cs = [0.0; 3];
                    for v in c.shape.iter() {
                        for (x, s) in cs.iter_mut().zip(strata_sim::goods::short_of(&r.market, v * c.income, strata_sim::goods::heat(r)).iter()) {
                            *x += s / c.shape.len().max(1) as f64;
                        }
                    }
                    for (x, s) in a.6.iter_mut().zip(cs.iter()) {
                        *x += n * s;
                    }
                    // the class's poorest tenth, middle and richest tenth (item 544)
                    for (x, s) in a.7.iter_mut().zip(c.tenths().iter()) {
                        *x += n * s;
                    }
                    if let Some(w) = wanted.iter().find(|w| w.kind == c.kind) {
                        for &(cause, x) in &w.by {
                            a.8[cause.min(13)] += n * x;
                        }
                    }
                }
            }
            // What the owners of the realm's buildings drew last year, in the order of
            // `owners::NAMES`, then the ground rent inside the estates' line, the realm's
            // output, and the regions where landlords are a class.
            let mut div = [0.0; strata_sim::owners::N_OWNERS];
            let mut held = [0.0; strata_sim::owners::N_OWNERS];
            let (mut rent, mut out, mut landed, mut levels) = (0.0, 0.0, 0usize, 0.0);
            // (only where capital is the order: nobody draws a dividend under any other)
            for &i in realm.iter().filter(|&&i| sim.regions[i].mode == strata_sim::society::Mode::Capitalist) {
                let r = &sim.regions[i];
                let lv: f64 = (0..strata_sim::goods::N).map(|g| r.levels(g)).sum();
                let own = r.owned();
                for k in 0..div.len() {
                    div[k] += r.dividend[k];
                    held[k] += own[k] * lv;
                }
                rent += r.rent;
                out += r.output;
                levels += lv;
                landed += r.has_landlords() as usize;
            }
            // production methods (item 228): the realm's for each building, and the method capital's
            // own levels have reached in the seat's region (-1 where capital's law is not the order)
            if let Some(s) = sim.seat.as_ref() {
                let r = &sim.regions[s.region];
                let cap = if r.mode == strata_sim::society::Mode::Capitalist && strata_sim::triangles::law_on() { strata_sim::plant::method_of_prod(r.prod) as i64 } else { -1 };
                // (and the realm's tools a head, which opens the methods: item 25)
                let t = sim.tools_a_head(r.polity);
                // (and under the councils the share of the assemblies' day they work, item 228)
                let _ = write!(o, "\"methods\":[{},{},{},{},{}],", list(s.method.iter(), |m| m.to_string()), cap, strata_sim::plant::method_open(t), num(t, 2), num(r.hours, 3));
            }
            let _ = write!(o, "\"owners\":[{},{},{},{},{}],", list(div.iter(), |x| num(*x, 1)), num(rent, 1), num(out, 0), landed, list(held.iter(), |x| num(x / levels.max(1e-9), 3)));
            let _ = write!(
                o,
                "\"cls\":{},",
                list(agg.iter(), |a| {
                    let n = a.1.max(1e-9);
                    let causes = sim.causes.iter().filter(|c| c.class as u8 == a.0 && realm.contains(&c.region)).count();
                    // how far the class is split by its own gap, and the class its rich end reads laws as (item 544)
                    let (split, up) = match realm.first() {
                        Some(&i0) if strata_sim::gap::on() => {
                            let kind = strata_sim::society::CLASS_KINDS[(a.0 as usize).min(9)];
                            (sim.split_in(sim.regions[i0].polity, kind), strata_sim::gap::above(sim.regions[i0].mode, kind).map(|k| k as i32).unwrap_or(-1))
                        }
                        _ => (0.0, -1),
                    };
                    format!("[{},{},{},{},{},{},{},{},{},{},{},{},{}]", a.0, num(a.1, 0), num(a.2 / n, 2), num(a.3 / n, 2), num(a.4 / n, 2), causes, list(a.5.iter(), |x| num(x / n, 2)), list(a.6.iter(), |x| num(x / n, 2)), num(take_by[(a.0 as usize).min(15)] / take_w.max(1e-9), 2), list(a.7.iter(), |x| num(x / n, 2)), list(a.8.iter().enumerate().filter(|(_, x)| (**x / n).abs() >= 0.02), |(k, x)| format!("[{},{}]", k, num(x / n, 2))), num(split, 2), up)
                })
            );
            // rupture risk for each region of the realm: [region, near, chance, fall, to, grace, feeds, settling, switched, ahead, lords: [balance, ending, bound]]
            let _ = write!(
                o,
                "\"risks\":{},",
                list(sim.realm().iter(), |&i| {
                    let k = sim.risk(i, game.year + 1);
                    // (the last entry: is this an order whose crises come from its contradictions, not from strain?)
                    format!("[{},{},{},{},{},{},{},{},{},{},{},{},{}]", i, num(k.near, 2), num(k.chance, 2), num(k.fall, 2), k.to.index(), k.grace, list(k.feeds.iter(), |f| format!("[{},{}]", esc(f.0), num(f.1, 2))), if k.settling { 1 } else { 0 }, if strata_sim::triangles::switched(sim.regions[i].mode) { 1 } else { 0 }, k.ahead.map(esc).unwrap_or_else(|| "null".to_string()), k.lords.map(|(b, e, bound)| format!("[{},{},{}]", num(b, 2), e, num(bound, 2))).unwrap_or_else(|| "null".to_string()),
                        // under the councils: [the assemblies' weight, the caste's, the market's, how a crisis
                        // would end (0 argued out, 1 the cadre recalled, 2 a Directorate, 3 the market), the ring]
                        k.councils.map(|(a, c, m, e)| format!("[{},{},{},{},{}]", num(a, 2), num(c, 2), num(m, 2), e, num(sim.regions[i].siege, 2))).unwrap_or_else(|| "null".to_string()),
                        // long want (item 1005): the years of it, the years an order is given, and how far they have worn its hold, 0 to 1
                        format!("[{},{},{}]", sim.regions[i].pressure.want_years, strata_sim::history::WANT_BORNE, num(1.0 - 1.0 / (1.0 + sim.regions[i].worn()), 2)))
                })
            );
        }
        if let Some(s) = sim.seat.as_ref().filter(|s| !s.over) {
            // the realm's buildings and its construction queue
            let _ = write!(
                o,
                "\"build\":{{\"at\":{},\"sites\":{},\"raised\":[{},{},{}],\"realm\":{},\"works\":{},\"pools\":{}}},",
                // (sites her builders work at once: it grows with the regions she holds, item 571)
                strata_sim::plant::sites_for(sim.realm().len()),
                // (each order also says why it may not be moving: the pace its region's tools and ore allow, and whether the treasury can meet this week's bill)
                list(s.sites.iter(), |x| {
                    let d = &strata_sim::plant::DEFS[x.good];
                    let m = &sim.regions[x.region].market;
                    let pace = 1.0 - 0.7 * m.shortage[strata_sim::goods::TOOLS].max(m.shortage[strata_sim::goods::ORE]);
                    format!("[{},{},{},{},{},{}]", x.region, x.good, num(x.done, 2), d.months, num(pace, 2), (s.treasury >= strata_sim::plant::price() * d.cost / 4.0) as u8)
                }),
                s.raised,
                s.last_raised.map(|x| x.0 as i32).unwrap_or(-1),
                s.last_raised.map(|x| x.1 as i32).unwrap_or(-1),
                list(sim.realm().into_iter(), |i| format!("[{},{}]", i, plant_json(sim, i))),
                // the works of each region she governs: [region, [[level, months done or -1, halted, why not], ...]]
                list(sim.realm().into_iter().filter(|&i| sim.ruled(i)), |i| format!("[{},{}]", i, works_json(sim, i))),
                // the owners' investment pools in her realm (item 302): [pools by owner, put in last year by owner, levels they raised, [[region, good, owner, months done, months]]]
                {
                    let x = &sim.polities[sim.regions[s.region].polity].purse;
                    format!(
                        "[{},{},{},{}]",
                        list(x.pools.iter(), |v| num(*v, 1)),
                        list(x.pooled.iter(), |v| num(*v, 1)),
                        x.owners_raised,
                        list(x.private.iter(), |q| format!("[{},{},{},{},{}]", q.region, q.good, q.owner, num(q.done, 2), strata_sim::plant::DEFS[q.good].months))
                    )
                }
            );
        }
        if let Some(s) = sim.seat.as_ref() {
            // the treasury's book: last full year, then the year so far
            let _ = write!(o, "\"book\":[{},{}],", list(s.booked.iter(), |x| num(*x, 1)), list(s.book.iter(), |x| num(*x, 1)));
        }
        // what the player's working people have to live on a head, and the rule of alarm:
        // [the lead at which it is full, arms bought at full alarm as a share of output, how much
        // likelier a declaration, the share of trade shut, the chance a year of joining a war]
        let _ = write!(o, "\"living\":{},\"alarmk\":[{},{},{},{},{}],", num(me.map(|m| sim.living_of(m)).unwrap_or(0.0), 2), strata_sim::war::LEAD_FULL, num(strata_sim::history::ARMS_LEVY * strata_sim::war::ALARM_ARMS, 3), strata_sim::war::ALARM_ODDS, strata_sim::war::ALARM_EMBARGO, strata_sim::war::ALARM_JOIN);
        let _ = write!(
            o,
            "\"near\":{},",
            match me {
                None => "[]".to_string(),
                Some(m) => {
                    let mine = sim.military(m).max(1.0);
                    // (the last two: how far its rulers are alarmed by the player's commune, and
                    // what its working people have to live on a head)
                    let commune = sim.polity_mode(m) == strata_sim::society::Mode::Communal;
                    // (and the regions it holds, for the goals a war on it can name)
                    list(sim.neighbours_of(m).iter(), |&q| format!("[{},{},{},{},{},{},{},{}]", q, sim.polity_mode(q).index(), num(sim.military(q) / mine, 2), sim.at_war(m, q), sim.truce_until(q), num(if commune { sim.alarm_toward(q, m) } else { 0.0 }, 2), num(sim.living_of(q), 2), sim.regions.iter().filter(|r| r.polity == q).count()))
                }
            }
        );
        let new_ev = &sim.events[game.sent_events..];
        let _ = write!(
            o,
            "\"ev\":{},",
            list(new_ev.iter(), |e| format!("[{},{},{},{},{}]", e.year, e.region.map(|x| x as i64).unwrap_or(-1), e.kind as u8, esc(&e.text), list(e.cast.iter(), |c| c.to_string())))
        );
        let new_fig = &sim.figures[game.sent_figures..];
        let _ = write!(
            o,
            "\"figs\":{},",
            list(new_fig.iter(), |f| format!(
                "[{},{},{},{},{},{},{},{}]",
                esc(&f.name),
                f.class as u8,
                f.sub as u8,
                f.percentile,
                esc(&f.occupation),
                f.born,
                f.died.unwrap_or(-1),
                f.region
            ))
        );
        // the seat
        if let Some(s) = &sim.seat {
            let mode = s.mode();
            let (ln, ld) = line_name(mode);
            let open = sim.open_decisions(game.year + 1);
            let cl = sim.clout();
            // The class a cause stands on (item 989). One carried over from another order may name a
            // class that order had and this one has not: the exploited class carries it from there.
            let base = |c: &strata_sim::causes::Cause| {
                let r = &sim.regions[c.region];
                r.class(c.class).or_else(|| r.exploited()).map(|k| &r.classes[k])
            };
            // (item 512: the rate of profit and Marx's six countertendencies for a seat under
            // capital, `Sim::profit_reading`; rates and shares in 1000, the pace and the two
            // prices in 100, holdings abroad in levels)
            if let Some(f) = sim.profit_reading(sim.regions[s.region].polity) {
                let _ = write!(o, "\"rate\":[{},{},{},{},{},{},{},{},{}],", num(f[0] * 1000.0, 0), num(f[1] * 1000.0, 0), num(f[2] * 1000.0, 0), num(f[3] * 100.0, 0), num(f[4] * 100.0, 0), num(f[5] * 100.0, 0), num(f[6] * 1000.0, 0), num(f[7], 1), num(f[8] * 1000.0, 0));
            }
            let _ = write!(
                o,
                "\"seat\":{{\"region\":{},\"plots\":[{},{}],\"polity\":{},\"mode\":{},\"ruler\":{},\"line\":{},\"lineHelp\":{},\"treasury\":{},\"funds\":{},\"credit\":{},\"estate\":{},\"levers\":{},\"series\":{},\"reigns\":{},\"decisions\":{},\"queued\":{},\"over\":{},\"pending\":{},\"sides\":{},\"weights\":{},\"clout\":{},\"bloc\":{},\"leagues\":{},\"laws\":{},\"bill\":{},\"overhang\":{},\"market\":{},\"stance\":{},\"hand\":{},\"borders\":{},\"causes\":{},\"abroad\":{},\"sponsor\":{},\"why\":{},\"aims\":{},\"prog\":{},\"legacy\":{},\"capital\":{}}},",
                s.region,
                // the wage workers' own plots in the seat since the lords fell, and years left (item 1098)
                num(sim.regions[s.region].plots, 2),
                (sim.regions[s.region].plots * strata_sim::balance::sheet().plots_years).ceil() as i32,
                sim.regions[s.region].polity,
                mode.index(),
                esc(ruler_name(mode)),
                esc(ln),
                esc(ld),
                num(s.treasury, 0),
                // what may be spent, and the debt: [credit room, the most it may owe, years shut, defaults,
                // interest a year in 1000, the bank law in force (-1 custom, 0 free, 1 chartered, 2 central)]
                num(s.funds(), 0),
                format!("[{},{},{},{},{},{}]", num(s.credit(), 0), num(s.terms().months * s.rate.max(0.0), 0), s.shut, s.defaults, num(s.terms().interest * (1.0 - s.terms().home) * 1000.0, 0), strata_sim::debt::bank_of(&s.enacted).map_or(-1, |b| b as i32)),
                num(s.estate, 0),
                // each lever: name, lowest, highest, what is ordered, help, default; then what is in
                // force, the floor and ceiling the laws allow and the laws that set them, days until
                // the order is in force, and who drags on it (0 nobody, 1 the ruled, 2 the rulers) and how hard
                list(levers(mode).iter().enumerate(), |(k, d)| {
                    let st = sim.lever_state(k).expect("a seat has its levers");
                    format!(
                        "[{},{},{},{},{},{},{},{},{},{},{},{},{},{}]",
                        esc(d.name),
                        num(d.lo, 3),
                        num(d.hi, 3),
                        num(st.order, 3),
                        esc(d.help),
                        num(d.default, 3),
                        num(st.now, 4),
                        num(st.lo, 3),
                        num(st.hi, 3),
                        st.law_lo.map(|l| l as i32).unwrap_or(-1),
                        st.law_hi.map(|l| l as i32).unwrap_or(-1),
                        num(st.days, 0),
                        st.who,
                        num(st.drag, 2)
                    )
                }),
                list(s.line.iter(), |(y, v)| format!("[{},{}]", y, num(*v, 1))),
                list(s.reigns.iter(), |r| format!(
                    "[{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}]",
                    r.mode.index(),
                    r.from,
                    r.to.unwrap_or(-1),
                    num(r.peak, 0),
                    list(r.start.unwrap_or(r.end).iter(), |x| num(*x, 2)),
                    list(r.end.iter(), |x| num(*x, 2)),
                    r.built,
                    r.laws,
                    r.wars,
                    num(r.spent, 0),
                    r.aims.iter().filter(|a| a.is_some()).count(),
                    num(r.standing(game.year), 0),
                    num(r.toll, 0),
                    r.blows,
                    r.programme.map(|k| k as i64).unwrap_or(-1)
                )),
                list(open.iter(), |(i, c, w)| format!("[{},{},{}]", i, num(*c, 0), w)),
                list(s.queued.iter(), |q| q.to_string()),
                s.over,
                match &s.pending {
                    None => "null".to_string(),
                    Some(p) => {
                        let d = &strata_sim::dilemmas::dilemmas()[p.dilemma];
                        let rn = &sim.regions[p.region].name;
                        let asked = demand_words(sim);
                        format!(
                            "{{\"major\":{},\"rising\":{},\"last\":{},\"face\":{},\"stand\":{},\"because\":{},\"title\":{},\"text\":{},\"region\":{},\"answer\":{},\"options\":{}}}",
                            d.major,
                            d.special && s.last_act.is_none(),
                            s.last_act.is_some(),
                            p.voice.map(|f| fig_json(&sim.figures[f])).unwrap_or_else(|| "null".into()),
                            s.stand_years,
                            list(because_words(&sim.raised_by(p.dilemma, p.region, p.year)).iter(), |x| esc(x)),
                            esc(&d.title),
                            esc(&d.text_after(s.standing.get(&p.dilemma).map(|a| a.0)).replace("{region}", rn).replace("{aim}", s.rising.as_ref().map(|u| u.how.as_str()).unwrap_or("the province has risen")).replace("{next}", s.last_act.as_ref().map(|u| strata_sim::player::ruler_name(u.to)).unwrap_or("others")).replace("{by}", &asked[0]).replace("{share}", &asked[1]).replace("{good}", &asked[2]).replace("{ask}", &asked[3])),
                            p.region,
                            p.answer.map(|a| a as i64).unwrap_or(-1),
                            list(d.options.iter(), |o| format!(
                                "[{},{},{},{}]",
                                esc(&o.label),
                                // (carrying the bank costs what the run comes to: fault 667, the card said "free")
                                num(if o.effects.iter().any(|e| e.var == "bank" && e.delta.round() as i32 == 2) { sim.run_loss(p.region).max(1.0).round() } else { o.cost }, 0),
                                list(o.effects.iter().filter(|e| e.var != "charter" || strata_sim::balance::sheet().tier_charter > 0.0), |e| esc(&if e.var == "turn" { turn_words(sim, e.delta) } else if e.var == "bank" { bank_words(sim, p.region, e.delta) } else if e.var == "trust" { trust_words(sim, p.region, e.delta) } else if e.var == "gapfix" { gap_words(sim, p.region, e.delta) } else if e.var == "charter" { charter_words(e.delta) } else if e.var == "press" { press_words(sim, e.delta) } else if e.var == "last" { last_words(sim, p.region, e.delta, o.cost) } else { effect_words(&e.var, e.delta) })),
                                strata_sim::dilemmas::can_pay(o.cost, s.treasury)
                            ))
                        )
                    }
                },
                list(sim.class_sides().iter(), |x| esc(x)),
                list(sim.class_weights().iter(), |x| num(*x, 2)),
                // the classes of the realm by clout (item 305): class, clout, clarity, organisation, own creed, the order's creed, approval, its parts
                list(cl.iter(), |c| format!(
                    "[{},{},{},{},{},{},{},{}]",
                    c.0 as u8,
                    num(c.1, 3),
                    num(c.2, 2),
                    num(c.3, 2),
                    strata_sim::causes::creed_of(c.0),
                    strata_sim::causes::creeds().iter().position(|x| x.toward == mode).map(|x| x as i32).unwrap_or(-1),
                    num(sim.approval(c.0).0, 2),
                    list(sim.approval(c.0).1.iter(), |p| format!("[{},{}]", esc(p.0), num(p.1, 2)))
                )),
                // the bloc: legitimacy, how far a push carries, classes governing (the ruling class first), year it last changed, promises [law, due], broken [class, until], how many govern by the order itself
                format!(
                    "[{},{},{},{},{},{},{}]",
                    num(sim.legitimacy(), 3),
                    num(sim.push_reach(), 2),
                    list(sim.bloc_classes().iter(), |k| (*k as u8).to_string()),
                    s.bloc_since,
                    list(s.promised.iter(), |p| format!("[{},{}]", p.0, p.1)),
                    list(s.broken.iter(), |b| format!("[{},{}]", b.0 as u8, b.1)),
                    sim.bloc_classes().len() - s.bloc.len()
                ),
                // the classes' movements over laws: law, keep, class, strength, since
                list(s.leagues.iter().filter(|g| g.shown), |g| format!("[{},{},{},{},{}]", g.law, g.keep, g.class as u8, num(g.strength, 2), g.since)),
                list(sim.open_laws().iter(), |(i, done)| {
                    let l = &strata_sim::laws::laws()[*i];
                    format!(
                        "[{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}]",
                        i,
                        esc(&l.label),
                        esc(&l.kind),
                        esc(&l.text),
                        list(l.stance.iter(), |x| num(*x, 1)),
                        list(l.effects.iter(), |e| esc(&effect_words(&e.var, e.delta))),
                        num(sim.bill_backing(*i) + sim.causes_behind(*i) + sim.leagues_for(*i), 3),
                        done,
                        // what it holds the levers to: lever, ceiling (true) or floor, setting
                        list(l.binds.iter(), |b| format!("[{},{},{}]", esc(&b.lever), b.max, num(b.value, 3))),
                        s.decreed.contains(i),
                        esc(&l.group),
                        // the law in force that this one would strike from the books
                        sim.rival_in_force(*i).map(|x| x as i64).unwrap_or(-1),
                        // each class's stance on it, in the order of `clout`
                        list(cl.iter(), |c| num(sim.class_stance(c.0, c.2, *i), 2)),
                        // the tools a head it needs, while the realm has fewer (item 25), else 0
                        if sim.law_open_here(*i) { "0".to_string() } else { num(l.tools, 1) },
                        // for the law on the localities (item 930): what it would bring the treasury a month, the posts it takes, their keep a month
                        sim.local_income(*i).map(|(gain, posts)| format!("[{},{},{}]", num(gain, 2), num(posts, 0), num(posts * strata_sim::superstructure::KEEP / 12.0, 2))).unwrap_or_else(|| "null".into())
                    )
                }),
                match &s.bill {
                    None => "null".to_string(),
                    // (842) `rest` and `push`: what moves it in a year without and with a paid push, as the engine's month reckons it
                    Some(b) => {
                        let (rest, push) = sim.bill_pace().unwrap_or((0.0, 0.0));
                        format!("{{\"law\":{},\"since\":{},\"progress\":{},\"pushed\":{},\"left\":{},\"repeal\":{},\"rest\":{},\"push\":{}}}", b.law, b.since, num(b.progress, 3), b.pushed, b.push_left, b.repeal, num(rest, 4), num(push, 4))
                    }
                },
                num(
                    {
                        let pol = sim.regions[s.region].polity;
                        sim.regions.iter().filter(|r| r.polity == pol && r.mode == strata_sim::society::Mode::Capitalist).map(|r| r.pressure.overhang).fold(-1.0, f64::max)
                    },
                    2
                ),
                {
                    let pol = sim.regions[s.region].polity;
                    market_json(&sim.regions.iter().filter(|r| r.polity == pol).collect::<Vec<_>>())
                },
                {
                    // the trade law in force: its stance, or -1 where custom rules (item 253)
                    let modes: Vec<strata_sim::society::Mode> = (0..sim.polities.len()).map(|p| if sim.polities[p].alive { sim.polity_mode(p) } else { strata_sim::society::Mode::Collapsed }).collect();
                    sim.trade_policy(sim.regions[s.region].polity, &modes).map(|x| x as i32).unwrap_or(-1)
                },
                {
                    // the state's hand on each good: [level, what a year of this good is worth to the treasury at a rate of 1]
                    use strata_sim::goods::{CALLS, N};
                    let pol = sim.regions[s.region].polity;
                    let base: f64 = sim.regions.iter().filter(|r| r.polity == pol).map(|r| r.output).sum();
                    list(0..N, |g| {
                        let v: f64 = sim.regions.iter().filter(|r| r.polity == pol).map(|r| r.market.price[g] * r.market.supply[g]).sum();
                        format!("[{},{}]", s.hand[g], num(1000.0 * v * CALLS as f64 / base.max(1.0), 1))
                    })
                },
                {
                    use strata_sim::society::Mode;
                    let me = sim.regions[s.region].polity;
                    let modes: Vec<Mode> = (0..sim.polities.len()).map(|p| if sim.polities[p].alive { sim.polity_mode(p) } else { Mode::Collapsed }).collect();
                    list(sim.neighbours_of(me).iter(), |&q| format!("[{},{},{},{},{},{}]", q, s.border.get(&q).map(|x| *x as i32).unwrap_or(-1), sim.stance_toward(q, me, &modes), modes[q].index(), sim.at_war(me, q), sim.stance_toward(me, q, &modes)))
                },
                list(sim.causes.iter().enumerate().filter(|(_, c)| sim.ruled(c.region)), |(k, c)| format!(
                    "[{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}]",
                    c.id,
                    c.kind.index(),
                    c.region,
                    esc(&c.name),
                    c.leader.map(|f| esc(&sim.figures[f].name)).unwrap_or_else(|| "null".into()),
                    c.rung,
                    num(c.strength, 2),
                    num(c.grievance, 2),
                    num(c.kind.line(), 2),
                    esc(sim.grievance_at(c.kind, c.region)),
                    esc(c.kind.demand_words()),
                    num(sim.buy_cost(c), 0),
                    esc(base(c).map(|b| b.kind).unwrap_or(c.class).name()),
                    c.face.index(),
                    esc(&format!("{}: {}", strata_sim::causes::creeds()[c.creed].name, strata_sim::causes::creeds()[c.creed].words)),
                    c.backer.map(|b| esc(&sim.polities[b].name)).unwrap_or_else(|| "null".into()),
                    c.from.map(|f| f as i32).unwrap_or(-1),
                    c.leader.map(|f| fig_json(&sim.figures[f])).unwrap_or_else(|| "null".into()),
                    // a strike that could become a rising within months
                    // (a chapter behind a movement that has risen needs only half the numbers)
                    (c.rung == 1 && c.rest == 0 && (c.face == strata_sim::causes::Face::Adventurer || c.kind.top_rung() == 2) && (c.strength >= 0.8 * strata_sim::causes::CLIMB[1] || sim.follows(k))) as u8,
                    // the law it wants made, if what it wants is a law
                    strata_sim::causes::law_wanted(c.kind, sim.regions[c.region].mode).map(|l| l as i32).unwrap_or(-1),
                    // the chance that a pension is taken (below zero: the months before one can be offered again) and that repression works
                    if c.spurned > 0 { (-c.spurned).to_string() } else { num(sim.answer_odds(k, 1), 2) },
                    num(sim.answer_odds(k, 2), 2),
                    // the rung its movement stands on, and where this chapter is on the ladder:
                    // 0 with its movement, 1 behind it and about to come out, 2 sitting out
                    sim.body_rung(k),
                    if sim.follows(k) { 1 } else if sim.wide_at(c.kind, c.region) && c.rung < sim.body_rung(k) && !sim.stands(k) { 2 } else { 0 },
                    // what sending soldiers against it costs (item 574)
                    num(sim.repress_cost(c), 0),
                    // the people of its class in its region, whose turnout its strength is (item 989)
                    num(base(c).map(|b| b.share * sim.regions[c.region].pop).unwrap_or(0.0), 0)
                )),
                {
                    // causes across the border, which the player may back
                    let me = sim.regions[s.region].polity;
                    let ns = sim.neighbours_of(me);
                    list(sim.causes.iter().filter(|c| ns.contains(&sim.regions[c.region].polity)), |c| format!(
                        "[{},{},{},{},{},{},{},{},{},{},{},{}]",
                        c.id,
                        c.kind.index(),
                        c.region,
                        esc(&c.name),
                        c.rung,
                        num(c.strength, 2),
                        sim.regions[c.region].polity,
                        c.face.index(),
                        match c.backer { Some(b) if b == me => 1, Some(_) => 2, None => 0 },
                        c.leader.map(|f| esc(&sim.figures[f].name)).unwrap_or_else(|| "null".into()),
                        c.leader.map(|f| fig_json(&sim.figures[f])).unwrap_or_else(|| "null".into()),
                        // its creed, by its place (item 358)
                        c.creed
                    ))
                },
                num(strata_sim::causes::SPONSOR_COST, 0),
                // what made this year's unrest and hunger, region by region of the realm
                list(sim.realm().iter(), |&j| {
                    let r = &sim.regions[j];
                    format!("[{},{},{}]", j, list(r.why_unrest.iter(), |x| num(*x, 3)), list(r.why_hunger.iter(), |x| num(*x, 3)))
                }),
                // this reign's aims: the line it was handed, what each aim asks, and the year each was reached
                match s.reigns.last().and_then(|r| r.aim_targets().map(|t| (r, t))) {
                    Some((r, t)) => format!(
                        "{{\"first\":{},\"at\":{},\"got\":{},\"names\":{},\"worth\":{}}}",
                        num(r.first_line.unwrap_or(0.0), 1),
                        list(t.iter(), |x| num(*x, 1)),
                        list(r.aims.iter(), |a| a.unwrap_or(-1).to_string()),
                        list(strata_sim::player::AIM_NAMES.iter(), |n| esc(n)),
                        list(strata_sim::player::LEGACY_AIM.iter(), |x| num(*x, 0))
                    ),
                    None => "null".to_string(),
                },
                // the reign's programme (item 821): [taken (-1: none), may it still be taken, the
                // three on offer [name, what it says, [aim words], easing 0..2, lever bound, is the
                // bound a ceiling], this reign's aims [words, now, asked, year reached or -1]]
                match s.reigns.last() {
                    Some(r) => {
                        use strata_sim::programme::{programmes, Aim};
                        let (line, _) = strata_sim::player::line_name(r.mode);
                        let tiers = strata_sim::player::aim_tiers(r.mode);
                        let asks = |a: Aim| match a {
                            Aim::Line(t) => format!("{} \u{d7}{}", line, tiers[t]),
                            Aim::Laws(n) => format!("{} laws enacted", n),
                            Aim::Quiet(n) => format!("{} quiet years", n),
                            Aim::Land(1) => "1 region gained".to_string(),
                            Aim::Land(n) => format!("{} regions gained", n),
                            Aim::People(x) => format!("People \u{d7}{}", x),
                            Aim::NoBlow(n) => format!("{} years with no blow", n),
                            Aim::Fed(x) => format!("{:.0} more fed or freed", x),
                        };
                        let now = sim.line_now().unwrap_or(0.0);
                        format!(
                            "[{},{},{},{}]",
                            r.programme.map(|k| k as i64).unwrap_or(-1),
                            sim.programme_open(game.year + 1) as u8,
                            list(programmes(r.mode).iter(), |p| format!("[{},{},{},{},{},{}]", esc(p.name), esc(p.says), list(p.aims.iter(), |a| esc(&asks(*a))), p.ease as u8, esc(p.bind.0), p.bind.1 as u8)),
                            list(0..3usize, |k| {
                                let (have, asked) = r.aim_progress(k, now).unwrap_or((0.0, 0.0));
                                format!("[{},{},{},{}]", esc(&asks(r.programme_def().aims[k])), num(have, 1), num(asked, 1), r.aims[k].unwrap_or(-1))
                            })
                        )
                    }
                    None => "null".to_string(),
                },
                // the ledger across every reign: the rulers' account, the toll, and what is left
                {
                    let now = game.year;
                    let (st, toll): (f64, f64) = s.reigns.iter().fold((0.0, 0.0), |a, r| (a.0 + r.standing(now), a.1 + r.toll));
                    format!("[{},{},{}]", num(st, 0), num(toll, 0), num(st - toll, 0))
                },
                // capital abroad (item 40): [fund, a year's mean, levels raised abroad, sites on
                // order abroad, may it go abroad, most grants, [[realm, may mine build there, may
                // theirs build here, levels mine hold there, levels theirs hold here, would they
                // grant mine rights, do I remember them seizing mine, is it my subject, may theirs go abroad]]]
                {
                    let me = sim.regions[s.region].polity;
                    let x = &sim.polities[me].purse;
                    let year = game.year + 1;
                    let mut qs = sim.neighbours_of(me);
                    for q in sim.holdings_of(me).into_iter().map(|h| h.0).chain(sim.rights.iter().filter(|r| r.to == me || r.from == me).map(|r| if r.to == me { r.from } else { r.to })).chain(sim.regions.iter().filter(|r| r.polity == me).flat_map(|r| r.abroad.iter().map(|a| a.0))).chain(sim.subjects_of(me)) {
                        if q != me && !qs.contains(&q) && sim.polities[q].alive {
                            qs.push(q);
                        }
                    }
                    format!(
                        "[{},{},{},{},{},{},{}]",
                        num(x.export_fund, 0),
                        num(x.export_mean, 0),
                        x.abroad_raised,
                        x.abroad_sites.len(),
                        sim.exports_capital(me) as u8,
                        strata_sim::abroad::RIGHTS_MAX,
                        list(qs.iter(), |&q| format!(
                            "[{},{},{},{},{},{},{},{},{}]",
                            q,
                            sim.may_invest(me, q) as u8,
                            sim.may_invest(q, me) as u8,
                            num(sim.held_in(me, q), 1),
                            num(sim.held_in(q, me), 1),
                            sim.grants(q, me, year) as u8,
                            sim.wronged_by(me, q, year) as u8,
                            (sim.overlord_of(q) == Some(me)) as u8,
                            sim.exports_capital(q) as u8
                        ))
                    )
                }
            );
        }
        // the selected region in detail
        if sel >= 0 && (sel as usize) < sim.regions.len() {
            let i = sel as usize;
            let r = &sim.regions[i];
            let _ = write!(
                o,
                "\"sel\":{{\"i\":{},\"enc\":[{},{},{}],\"learn\":[{},{},{}],\"land\":{},\"theirs\":{},\"plant\":{},\"works\":{},\"acts\":{},\"market\":{},\"living\":{},\"readout\":{},\"strips\":{},\"ds\":{},\"insts\":{},\"vital\":{}}},",
                i,
                // the lords' land enclosed, last year's change and the tenancies bought out (item 439)
                num(r.enclosed, 3),
                num(r.enclosing, 4),
                num(r.tenants, 3),
                // what know-how leaking in from partners multiplies investment by, the tools it
                // learns from, and the engineers' years left (item 440)
                num(sim.learning(i), 3),
                num(sim.frontier(i).0, 2),
                num(r.engineers, 0),
                // what the ground holds and gives here (M8 slice 3): room for farms, fuel works and
                // mines (-1 for no limit), the harvest and the heating against the mean, south of the
                // equator, the growing months and the coldest month
                r.land.as_ref().map_or_else(|| "null".to_string(), |l| {
                    let room = |g: usize| if l.cap[g].is_finite() { format!("{}", l.cap[g].floor() as i64) } else { "-1".to_string() };
                    format!(
                        "[{},{},{},{},{},{},{},{}]",
                        room(strata_sim::goods::GRAIN),
                        room(strata_sim::goods::FUEL),
                        room(strata_sim::goods::ORE),
                        num(l.grain, 2),
                        num(l.heat, 2),
                        l.south as u8,
                        num(l.season, 0),
                        num(l.cold, 0)
                    )
                }),
                // what this region's own rulers hold and have on order here, where they are not the player
                if sim.ruled(i) {
                    "null".to_string()
                } else {
                    let x = &sim.polities[r.polity].purse;
                    // (and the laws in force there, and the bill on its table: item 305 slice 4)
                    format!(
                        "[{},{},{},{},{}]",
                        num(x.treasury, 0),
                        list(x.sites.iter().filter(|s| s.region == i), |s| format!("{}", s.good)),
                        list(x.hand.iter(), |h| h.to_string()),
                        list(x.enacted.iter().filter(|&&l| strata_sim::laws::laws()[l].modes.contains(&r.mode)), |&l| esc(&strata_sim::laws::laws()[l].label)),
                        x.bill.as_ref().map(|b| format!("[{},{}]", esc(&strata_sim::laws::laws()[b.law].label), num(b.progress, 2))).unwrap_or_else(|| "null".to_string())
                    )
                },
                plant_json(sim, i),
                works_json(sim, i),
                if sim.ruled(i) { list(0..strata_sim::acts::ACTS.len(), |k| sim.act_wait(k, i, game.year * 12 + game.month as i32).to_string()) } else { "[]".to_string() },
                market_json(&[r]),
                num(r.market.living_cost, 2),
                esc(&sim.readout(i)),
                list(r.classes.iter().filter(|c| c.kind != ClassKind::Landlords || r.has_landlords()), |c| format!(
                    "[{},{},{},{}]",
                    c.kind as u8,
                    num(c.share, 3),
                    list(c.sub_split().iter(), |x| num(*x, 2)),
                    list(0..CELLS, |k| num(c.cell(k), 2))
                )),
                list(sim.districts(i).iter(), |x| format!(
                    "[{},{},{},{},{},{},{}]",
                    esc(&x.name),
                    esc(&x.kind.glyph().to_string()),
                    num(x.pop, 0),
                    num(x.income, 2),
                    num(x.poor, 2),
                    num(x.unrest, 2),
                    list(x.by_class.iter(), |(k, p)| format!("[{},{}]", *k as u8, num(*p, 0)))
                )),
                list(r.insts.iter().filter(|x| x.dissolved.is_none()), |x| format!("[{},{}]", esc(&x.name), num(x.strength, 2))),
                // births and deaths by class, a year a thousand, and the region's born and dead (item 442)
                format!(
                    "[{},{},{}]",
                    num(r.born_died[0], 0),
                    num(r.born_died[1], 0),
                    list(r.classes.iter().zip(&r.vital).filter(|(c, _)| c.kind != ClassKind::Landlords || r.has_landlords()), |(c, v)| format!("[{},{},{},{}]", esc(c.kind.name()), num(c.share, 3), num(v[0] * 1000.0, 1), num(v[1] * 1000.0, 1)))
                )
            );
        }
        o.pop();
        o.push('}');
        game.sent_events = sim.events.len();
        game.sent_figures = sim.figures.len();
        put(o)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn api_round_trip() {
        new_game(3, -1);
        world_json();
        assert!(out_len() > 1000);
        for _ in 0..30 {
            step();
        }
        set_lever(0, 0.3);
        decide(0);
        step();
        frame_json(0);
        let s = OUT.with(|o| o.borrow().clone());
        assert!(s.contains("\"seat\"") && s.contains("\"sel\""));
        assert!(s.ends_with('}'));
    }

    /// Items 525 and 529: the split of a good's uses is `goods.rs`'s own rule read again, so before
    /// it is scaled it must come near the demand the market kept, or the two have drifted apart.
    #[test]
    fn a_goods_uses_come_to_what_the_market_asked() {
        use strata_sim::goods::{FUEL, N, ORE, TOOLS};
        for (seed, from) in [(3, 80), (7, 160)] {
            new_game_gen(seed, -1, from, 2);
            for _ in 0..20 {
                step();
            }
            GAME.with(|g| {
                let g = g.borrow();
                let sim = &g.as_ref().unwrap().sim;
                let (mut said, mut kept) = ([0.0; N], [0.0; N]);
                for r in sim.regions.iter().filter(|r| r.market.price[0] > 0.0) {
                    let (into, to) = drawn(r);
                    for g in 0..N {
                        said[g] += to[g].iter().sum::<f64>();
                        kept[g] += r.market.demand[g];
                    }
                    for t in into {
                        said[TOOLS] += t[0];
                        said[FUEL] += t[1];
                        said[ORE] += t[2];
                    }
                }
                for g in 0..N {
                    let off = said[g] / kept[g] - 1.0;
                    println!("seed {seed} good {g}: {:+.1}%", off * 100.0);
                    assert!(off.abs() < 0.05, "good {g} in world {seed}: the uses come to {:+.1}% of what was asked", off * 100.0);
                }
            });
        }
    }

    /// All the page can read of a game: the checksum, the map's print, and its world, frame,
    /// trends and legends as sent.
    fn told() -> Vec<String> {
        let out = || OUT.with(|o| o.borrow().clone());
        let mut v = vec![format!("{:08x} {:08x}", checksum(), map_print())];
        world_json();
        v.push(out());
        frame_json(0);
        v.push(out());
        trend_json();
        v.push(out());
        for k in 0..40 {
            legend_json(k);
            v.push(out());
        }
        v
    }

    /// Item 867: a world run on from an earlier start is the world made at the later one, in
    /// every word the page is sent, then after another seat is taken and a season played.
    fn run_on_is_the_same_world(seed: u32, stops: [i32; 3]) {
        let mut whole = Vec::new();
        for at in &stops[1..] {
            new_game_at(seed, -1, *at);
            let first = told();
            assert_eq!(reseat(9), 1);
            (0..90).for_each(|_| {
                step();
            });
            whole.push((first, told()));
        }
        new_game_at(seed, -1, stops[0]);
        for (at, (first, later)) in stops[1..].iter().zip(&whole) {
            assert_eq!(run_on(*at), 1, "world {seed} to {at}");
            assert!(told() == *first, "world {seed} differs at year {at}");
            // (played in a copy of the wait: the seat is taken for good at the first day, so
            // the next hop starts from a world made again)
            assert_eq!(reseat(9), 1);
            (0..90).for_each(|_| {
                step();
            });
            assert!(told() == *later, "world {seed} differs a season after year {at}");
            assert_eq!(run_on(*at + 1), 0, "a world being played is not run on");
            new_game_at(seed, -1, stops[0]);
        }
        // both hops in a row, as the start card makes its eras
        for (at, (first, _)) in stops[1..].iter().zip(&whole) {
            assert_eq!(run_on(*at), 1);
            assert!(told() == *first, "world {seed} differs at year {at}, run on twice");
        }
        assert_eq!(run_on(stops[2] - 1), 0, "a world is not run back");
    }

    // (a world a test, so they run side by side: the game is kept per thread)
    #[test]
    fn run_on_through_the_start_cards_eras() {
        run_on_is_the_same_world(1015, [0, 80, 160]);
    }

    #[test]
    fn run_on_to_the_last_era() {
        run_on_is_the_same_world(7, [80, 160, 240]);
    }

    #[test]
    fn run_on_a_hop_shorter_than_the_trends() {
        run_on_is_the_same_world(6963, [0, 5, 80]);
    }

    #[test]
    fn run_on_no_years_at_all() {
        run_on_is_the_same_world(42, [77, 80, 80]);
    }
}

/// The hegemony read (item 429, superstructure slice 1). For a region `i`: {"h", "ruling" (creed
/// number or null), "hour", "band" (0 settled, 1 stirring, 2 open), "fetter", "risk", "rival",
/// "rc" (the rival creed or null), "organic" (0/1), "classes": [[class, share, own reading,
/// agreement, consent, creed, [laws furthest apart]]], "laws": [[law, fit, compliance, its name,
/// the share those who hold the region's offices carry out (`Sim::carried`)]] over the laws in force}. For `i` < 0, every region as [h, ruling, rival creed, band,
/// organic, the order the ruling creed leads toward, the order the rival's does], for the
/// map's Hegemony view. Read only: nothing here changes the world. "null" before a game.
#[no_mangle]
pub extern "C" fn hegemony_json(i: i32) -> *const u8 {
    GAME.with(|g| {
        let g = g.borrow();
        let Some(game) = g.as_ref() else { return put("null".into()) };
        let sim = &game.sim;
        let year = game.year + 1;
        let opt = |o: Option<usize>| o.map(|k| k.to_string()).unwrap_or_else(|| "null".into());
        if i < 0 {
            return put(list(0..sim.regions.len(), |j| {
                let h = sim.hegemony(j, year);
                let toward = |o: Option<usize>| o.map(|k| strata_sim::causes::creeds()[k].toward.index().to_string()).unwrap_or_else(|| "null".into());
                format!("[{},{},{},{},{},{},{}]", num(h.hegemony, 2), opt(h.ruling), opt(h.rival_creed), strata_sim::superstructure::band(h.hour), h.organic as u8, toward(h.ruling), toward(h.rival_creed))
            }));
        }
        let i = i as usize;
        if i >= sim.regions.len() {
            return put("null".into());
        }
        let h = sim.hegemony(i, year);
        let p = sim.regions[i].polity;
        let laws = sim.laws_here(i);
        // the apparatuses here and the realm's intellectuals (item 430): "app": [[level, can raise,
        // cost of the next level]] by kind; "intel": [held, ceiling, posts, staffed, paid, target
        // or -1, the state's line 0..4, [share by creed]]; null with the superstructure off
        use strata_sim::superstructure as ss;
        let app = if ss::on() && !sim.intel.is_empty() {
            list(0..ss::N_APP, |k| {
                let lv = sim.regions[i].app[k];
                format!("[{},{},{}]", lv, (sim.ruled(i) && sim.can_raise(i, k)) as u8, num(ss::RAISE * (lv + 1) as f64, 0))
            })
        } else {
            "null".into()
        };
        let intel = match sim.intel.get(p) {
            Some(st) if ss::on() => format!(
                "[{},{},{},{},{},{},{},{}]",
                num(st.n, 1),
                num(sim.ceiling(p), 1),
                num(sim.posts(p), 0),
                num(sim.staffed(p), 2),
                st.paid as u8,
                st.target.map(|t| num(t, 0)).unwrap_or_else(|| "-1".into()),
                st.line + 2,
                list(st.creeds.iter(), |&c| num(c, 2))
            ),
            _ => "null".into(),
        };
        let names = if app == "null" { "null".to_string() } else { list(ss::apparatus().iter(), |a| format!("[{},{}]", esc(&a.name), esc(&a.help))) };
        // what the page says each does (item 1100), read on the year's own formulas: "lines" is
        // [news, propaganda, clarity a year against now] for the five settings of the state's line,
        // "does" is [clarity, the ruled's organisation, the rulers' unity, output given to rest,
        // collected, force's cost] for one more staffed level of each kind
        let (lines, does) = if app == "null" {
            ("null".to_string(), "null".to_string())
        } else {
            (
                list(sim.line_effects(i).iter(), |x| format!("[{},{},{}]", num(x.0, 2), num(x.1, 2), num(x.2, 4))),
                list(0..ss::N_APP, |k| list(sim.level_effects(i, k).iter(), |x| num(*x, 4))),
            )
        };
        // the realm's doctrine (item 432): [creed, drift, congress open, split, schisms, last
        // congress or -1, [[law, creed's stance, as amended, core, label]] for the laws its order
        // knows]; null with the superstructure off or before the first year
        let doc = match sim.doctrine(p) {
            Some(d) => {
                let c = d.creed.unwrap_or(0);
                let mode = sim.regions[sim.polities[p].capital_region].mode;
                let ls: Vec<usize> = (0..strata_sim::laws::laws().len()).filter(|&l| !strata_sim::laws::laws()[l].creeds.is_empty() && strata_sim::laws::laws()[l].modes.contains(&mode)).collect();
                format!(
                    "[{},{},{},{},{},{},{}]",
                    c,
                    num(d.drift, 2),
                    sim.congress_open(p, year) as u8,
                    d.split.is_some() as u8,
                    d.schisms,
                    d.last.unwrap_or(-1),
                    list(ls.iter(), |&l| {
                        let law = &strata_sim::laws::laws()[l];
                        format!("[{},{},{},{},{}]", l, num(law.creeds[c], 2), num(sim.doctrine_stance(p, l), 2), (law.id == strata_sim::causes::creeds()[c].core) as u8, esc(&law.label))
                    })
                )
            }
            None => "null".into(),
        };
        // what others own here (slice 5, item 433): [[owner's name, kind, level, the owner's creed]]
        let held = if ss::on() {
            let r = &sim.regions[i];
            let creed_of_owner = |o: usize| -> usize {
                let key = match o {
                    ss::O_CAPITAL => "ledger",
                    ss::O_CHURCH => "covenant",
                    _ => "",
                };
                strata_sim::causes::creed_key(key).unwrap_or_else(|| r.exploited().map(|e| strata_sim::causes::creed_of(r.classes[e].kind)).unwrap_or(0))
            };
            let mut rows = vec![];
            for o in 0..ss::N_OWN {
                for k in 0..ss::N_APP {
                    if r.held[o][k] > 0 {
                        rows.push(format!("[{},{},{},{}]", esc(ss::OWNERS[o]), k, r.held[o][k], creed_of_owner(o)));
                    }
                }
            }
            format!("[{}]", rows.join(","))
        } else {
            "null".into()
        };
        // the drives (item 433): [[name, help, apparatus it runs through, years, posts, cost,
        // why it cannot begin or null, the last year it runs or -1]]; null with the superstructure off
        let drives = if ss::on() && !sim.intel.is_empty() {
            list(strata_sim::drives::drives().iter().enumerate(), |(k, d)| {
                let until = sim.drives_of(p).iter().find(|x| x.0 == k).map(|x| x.1).unwrap_or(-1);
                let why = sim.drive_blocked(p, k).map(esc).unwrap_or_else(|| "null".into());
                format!("[{},{},{},{},{},{},{},{}]", esc(&d.name), esc(&d.help), d.through, d.years, num(d.posts, 0), num(d.cost, 0), why, until)
            })
        } else {
            "null".into()
        };
        // "drift": [the share of the exploited class holding the payer's creed, that creed] or
        // null (trades slice T3, item 476)
        let drift = {
            let r = &sim.regions[i];
            r.exploited()
                .and_then(|c| sim.drift_of(p, r.mode, r.classes[c].kind))
                .map(|(d, c)| format!("[{},{}]", num(d, 3), c))
                .unwrap_or_else(|| "null".into())
        };
        put(format!(
            "{{\"lines\":{},\"does\":{},\"drift\":{},\"held\":{},\"drives\":{},\"doc\":{},\"collect\":{},\"force\":{},\"an\":{},\"app\":{},\"intel\":{},\"h\":{},\"ruling\":{},\"hour\":{},\"band\":{},\"fetter\":{},\"risk\":{},\"rival\":{},\"rc\":{},\"organic\":{},\"classes\":{},\"laws\":{}}}",
            lines,
            does,
            drift,
            held,
            drives,
            doc,
            num(sim.collection(i), 3),
            num(sim.force_cost(i), 3),
            names,
            app,
            intel,
            num(h.hegemony, 3),
            opt(h.ruling),
            num(h.hour, 2),
            strata_sim::superstructure::band(h.hour),
            num(h.fetter, 2),
            num(h.risk, 2),
            num(h.rival, 2),
            opt(h.rival_creed),
            h.organic as u8,
            list(h.classes.iter(), |c| format!("[{},{},{},{},{},{},{}]", c.kind as u8, num(c.share, 3), num(c.own, 2), num(c.agree, 2), num(c.consent, 3), c.creed, list(c.against.iter(), |l| l.to_string()))),
            list(laws.iter(), |&l| {
                let fit = sim.fit(p, l);
                format!("[{},{},{},{},{}]", l, num(fit, 2), num(if ss::on() { sim.compliance_at(i, l) } else { Sim::compliance(fit, h.hegemony) }, 2), esc(&strata_sim::laws::laws()[l].label), num(sim.carried(i, l), 3))
            })
        ))
    })
}

/// Raise apparatus `k` a level in region `i` of the player's realm (item 430). 1 if done.
#[no_mangle]
pub extern "C" fn raise_apparatus(i: u32, k: u32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.raise_apparatus(i as usize, k as usize) as u32).unwrap_or(0))
}

/// Set the state's line: 0 Censored, 1 Guided, 2 Customary, 3 Lenient, 4 Open. 1 if set.
#[no_mangle]
pub extern "C" fn set_line(v: u32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.set_line(v as i32 - 2) as u32).unwrap_or(0))
}

/// Begin drive `k` (item 433). 1 if begun.
#[no_mangle]
pub extern "C" fn start_drive(k: u32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        game.sim.start_drive(k as usize, y) as u32
    })
}

/// Call the congress (item 432): up to two amendments, each a law and a step in quarters
/// (-2..2; law -1 for none). 1 if it sat.
#[no_mangle]
pub extern "C" fn call_congress(l1: i32, q1: i32, l2: i32, q2: i32) -> u32 {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let Some(game) = g.as_mut() else { return 0 };
        let y = game.year + 1;
        let a: Vec<(usize, i32)> = [(l1, q1), (l2, q2)].into_iter().filter(|a| a.0 >= 0 && a.1 != 0).map(|a| (a.0 as usize, a.1.clamp(-2, 2))).collect();
        game.sim.call_congress(&a, y) as u32
    })
}

/// Set how many intellectuals the realm keeps; a negative number keeps as many as its
/// apparatuses need. 1 if set.
#[no_mangle]
pub extern "C" fn set_intel_target(n: i32) -> u32 {
    GAME.with(|g| g.borrow_mut().as_mut().map(|game| game.sim.set_intel_target(n as f64) as u32).unwrap_or(0))
}
