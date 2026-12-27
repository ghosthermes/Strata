//! Does it bite? A check on the game, separate from balance.
//!
//! Thesis: a lever, an act, a building or an answer is a feature once it is in the panel.
//! Counter: a button that changes nothing the player can see is a decoration, and a game
//! made of decorations plays itself. That is the commonest way a generated game goes flat.
//! Synthesis: every option the player has must move some outcome of the world by a tenth
//! or more against leaving it alone. Money spent does not count as an outcome: an option
//! that only costs has no teeth.
//!
//! How it is measured: one idle game is walked through sixty years in each of sixteen worlds (eight until 0.29.0: with capital's idle games shorter, eight left 16 forks and buildings read anywhere from 8 to 28% between one build and the next).
//! Along the way the world is copied, one copy takes the option and the other does not, and
//! the two are compared over the years that follow, in the place the option is about. So
//! both copies share everything up to the moment of choice, and what differs afterwards is
//! the option's doing.
//!
//! - A decision or an answer to a dilemma is one moment: five years are compared.
//! - A lever, a stance, an act, a public work or an answer to a cause is something a ruler
//!   keeps doing: the copy keeps doing it for ten years, and those ten are compared.
//! - Moods and conditions are compared as averages over the window. People and tools are
//!   stocks, so they are compared as they stand when the window closes.
//!
//! An earlier version played whole sixty-year games with and without each option and compared
//! the ends. History is chaotic, so a small real effect was amplified into a different map and
//! options passed or failed by luck. Paired windows measure the effect before chaos takes over.
//!
//! This says nothing about whether an option is too strong or too weak. That is balance.

use crate::acts::ACTS;
use crate::causes::Face;
use crate::dilemmas::dilemmas;
use crate::history::Sim;
use crate::player::{decisions, levers};
use crate::society::Mode;
use crate::works::{DEFS, KINDS};
use crate::world::generate;

pub const WORLDS: [u64; 16] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
pub const YEARS: i32 = 60;
/// An option bites if it moves some outcome by this share of what it would have been.
pub const BITE: f64 = 0.10;
/// Options held to `PIT_BITE` instead of `BITE` until war (slice W2) gives coal and ore new
/// uses. Raven's card, 2026-12-09 4:35 PM PT: "Let pits sit at 8-10% until war". Thesis: every
/// option offered moves something by a tenth. Counter, measured over ten levers and four CI
/// runs at 0.134-0.135: once colliers and miners gather, strike and die (trades T2), what a pit
/// digs and what its town costs nearly cancel, and both read 7-13% across world sets, at
/// random. Synthesis: that near-cancelling is the trades design working; the pits are judged
/// at 7.5% until war's levies and arsenals draw on them, then return to `BITE`.
/// (0.137, war slice W2: armies now burn coal and ore, `war::MUNITIONS`. Measured on both world
/// sets across five settings of the burn, the pits read 6% to 16% at random, no better on the
/// whole, so they stay here until the war slices are done: W3's levy takes hands from each
/// trade, W4 who pays for the war.)
pub const PIT_EXEMPT: [&str; 2] = ["building: Fuel works", "building: Mine"];
pub const PIT_BITE: f64 = 0.075;
/// Years compared after a single choice, and while something is kept up.
const ONCE: i32 = 5;
const HELD: i32 = 10;
/// A fork is made this often along the idle game.
const EVERY: i32 = 10;

const N: usize = 15;
/// The last, consent (of the ruled, the exploited class), counts only for a congress
/// (Raven, card, 2026-12-09: a congress is measured by the consent it wins; what consent then
/// does to bread and unrest is the third slice's, measured there).
/// The last three count only for the war's levers (W4, as the approved war design measures
/// them: how long the war lasts, the land held, where it stands).
pub const OUTCOMES: [&str; N] = ["unrest", "hunger", "people", "tools", "organisation", "clarity", "the rulers' grip", "causes risen", "output a head", "the wage share", "the army", "consent", "months at war", "land held", "the war score"];
/// Below this an outcome is too close to nothing for a share of it to mean anything.
const FLOOR: [f64; N] = [0.03, 0.03, 1.0, 0.2, 0.03, 0.03, 0.03, 0.1, 0.05, 0.05, 1.0, 0.03, 0.1, 0.3, 0.2];

#[derive(Clone, Debug, PartialEq)]
pub enum Opt {
    Lever(usize, bool),
    Hand(usize, i8),
    Method(u8),
    Act(usize),
    Work(usize),
    /// A building, kept on order: whenever the builders are free, one more level at the seat.
    Building(usize),
    Decision(usize),
    Dilemma(usize, usize),
    Cause(usize),
    Sponsor,
    /// A law, proposed and pushed every year until it is enacted.
    Law(usize),
    /// A class taken into the governing bloc (item 305, slice 3), by its place in `ClassKind`.
    Bloc(u8),
    /// Every law a cause of the realm wants, promised to it (item 245).
    Promise,
    /// A province of another order in the realm, remade after the realm's own (item 167).
    Remake,
    /// An apparatus kind, raised a level at the seat whenever the treasury allows (item 430).
    Apparatus(usize),
    /// The state's line set to one setting, -2 Censored to 2 Open (item 430).
    Line(i8),
    /// A congress called, its two amendments a half step each toward the creed of the realm's
    /// ruled (1) or of the class with most clout outside the rulers' creed (0) (item 432).
    Congress(u8),
    /// A drive begun (item 433), its apparatus standing at the seat in both copies.
    Drive(usize),
    /// A war lever (item 471): 0 the call-up, 1 who pays (both -2..2), 2 the plan (`war::PLANS`),
    /// set in a war both copies are in.
    War(u8, i8),
    /// A customs step (item 715): a duty on what the realm imports most, a bounty on what it
    /// exports most, under a trade law both copies have, every other good let be.
    Customs(i8),
    /// A trade agreement signed over the realm's widest gap, with whoever would sign (item 716).
    Accord,
    /// An open door taken at a peace instead of reparations (item 716).
    Door,
    /// A realm that leans on this one pressed (item 718): to open its trade, or to end the war it is fighting.
    Press(bool),
    /// The works that make at home the good the realm leans hardest on another for (item 718).
    Cure,
    /// A port (`true`) at the realm's end of its busiest sea lane to another realm, or a road at
    /// the busiest border it has by land (item 719).
    Berth(bool),
    /// The good in which the realm is nearest to out-making a neighbour, subsidised hard (`false`),
    /// or a mine where the realm makes near a tenth of the world's ore (`true`) (item 717).
    Rung(bool),
}

#[derive(Clone, Debug)]
pub struct Row {
    /// Every outcome summed over the forks, with the option and without (for `WHY=1`).
    pub with: [f64; N],
    pub without: [f64; N],
    pub name: String,
    pub mode: Mode,
    /// How many times the option was actually used, over all forks.
    pub uses: u32,
    /// How many forks it was measured in.
    pub forks: u32,
    /// The outcome that moved most, and by what share of what it was without the option.
    pub best: usize,
    pub moved: f64,
    pub bites: bool,
}

fn start_of(mode: Mode) -> i32 {
    match mode {
        Mode::Tributary => 20,
        Mode::Capitalist => 120,
        _ => 160,
    }
}

fn seat_for(sim: &Sim, mode: Mode) -> Option<usize> {
    (0..sim.regions.len())
        .filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i)
        .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap().then(b.cmp(&a)))
}

/// Keep an option up for one month, the way a player who had settled on it would.
fn keep_up(sim: &mut Sim, opt: &Opt, site: usize, y: i32, m: usize) -> u32 {
    let Some(seat) = sim.seat.as_ref() else { return 0 };
    let (mode, now) = (seat.mode(), y * 12 + m as i32);
    let mut uses = 0;
    match opt {
        Opt::Lever(k, hi) => {
            if let Some(d) = levers(mode).get(*k) {
                sim.set_lever(*k, if *hi { d.hi } else { d.lo });
                uses += (m == 0) as u32;
            }
        }
        Opt::Hand(g, level) => {
            sim.seat.as_mut().unwrap().hand[*g] = *level;
            uses += (m == 0) as u32;
        }
        Opt::Method(k) => {
            sim.seat.as_mut().unwrap().method = [*k; crate::goods::N];
            uses += (m == 0) as u32;
        }
        Opt::Act(k) => {
            if sim.act_wait(*k, site, now) == 0 && sim.act(*k, site, now) {
                uses += 1;
            }
        }
        Opt::Work(k) => {
            if sim.build(*k, site) {
                uses += 1;
            }
        }
        Opt::Building(g) => {
            if sim.seat.as_ref().map(|s| s.sites.len() < crate::plant::SITES).unwrap_or(false) && sim.order_building(*g, site) {
                uses += 1;
            }
        }
        Opt::Apparatus(k) => {
            if sim.raise_apparatus(site, *k) {
                uses += 1;
            }
        }
        Opt::Line(v) => {
            sim.set_line(*v as i32);
            uses += (m == 0) as u32;
        }
        Opt::Cause(what) => {
            let ids: Vec<u32> = sim.causes.iter().filter(|c| sim.ruled(c.region) && (*what != 1 || (c.leader.is_some() && c.face != Face::Zealot))).map(|c| c.id).collect();
            for id in ids {
                if sim.answer_cause(id, *what, y, now) {
                    uses += 1;
                }
            }
        }
        Opt::Sponsor => {
            if let Some(me) = sim.player_polity() {
                let ns = sim.neighbours_of(me);
                let ids: Vec<u32> = sim.causes.iter().filter(|c| c.backer.is_none() && ns.contains(&sim.regions[c.region].polity)).map(|c| c.id).collect();
                for id in ids {
                    if sim.sponsor_cause(id, y) {
                        uses += 1;
                    }
                }
            }
        }
        Opt::Law(l) => {
            // put on the table and pushed every year, with the money found for it: the question
            // is whether the law can be passed at all, and what it does once it stands
            if m == 0 {
                let done = sim.seat.as_ref().map(|s| s.enacted.contains(l)).unwrap_or(true);
                if done {
                    // counted for each year it stands
                    uses += 1;
                } else {
                    if let Some(s) = sim.seat.as_mut() {
                        s.treasury += crate::laws::PROPOSE_COST + crate::laws::PUSH_COST;
                    }
                    if sim.seat.as_ref().map(|s| s.bill.is_none()).unwrap_or(false) {
                        sim.propose(*l, y);
                    }
                    sim.push_bill();
                }
            }
        }
        Opt::Bloc(k) => {
            if let Some(&kind) = crate::society::CLASS_KINDS.get(*k as usize) {
                if sim.set_bloc(kind, true, y) {
                    uses += 1;
                }
                // (counted for each year it is in the bloc)
                uses += (m == 0 && sim.seat.as_ref().map(|s| s.bloc.contains(&kind)).unwrap_or(false)) as u32;
            }
        }
        Opt::Promise => {
            let mode = sim.seat.as_ref().map(|s| s.mode());
            let ls: Vec<usize> = sim.causes.iter().filter(|c| sim.ruled(c.region)).filter_map(|c| mode.and_then(|m| crate::causes::law_wanted(c.kind, m))).collect();
            for l in ls {
                if sim.promise_law(l, y) {
                    uses += 1;
                }
            }
        }
        Opt::Decision(_) | Opt::Dilemma(..) | Opt::Remake | Opt::Congress(_) | Opt::Drive(_) | Opt::War(..) | Opt::Customs(_) | Opt::Accord | Opt::Door | Opt::Press(_) | Opt::Cure | Opt::Berth(_) | Opt::Rung(_) => {}
    }
    uses
}

/// One copy of the world: `first` is done at the moment of the fork, `held` is kept up every
/// month after, and the outcomes are averaged over `span` years in the regions `at`.
fn window(from: &Sim, year: i32, span: i32, at: &[usize], first: &dyn Fn(&mut Sim), held: Option<&Opt>) -> ([f64; N], u32) {
    let site = at.first().copied().unwrap_or(0);
    let mut sim = from.clone();
    first(&mut sim);
    let (mut acc, mut n, mut uses) = ([0.0f64; N], 0.0, 0u32);
    let k = at.len().max(1) as f64;
    for y in year..year + span {
        for m in 0..12 {
            if m == 0 {
                // dilemmas that come up along the way are let pass, in every copy alike
                if let Some(p) = sim.seat.as_ref().and_then(|s| s.pending.clone()) {
                    if p.answer.is_none() {
                        sim.answer(dilemmas()[p.dilemma].options.len() - 1);
                    }
                }
            }
            if let Some(opt) = held {
                uses += keep_up(&mut sim, opt, site, y, m);
            }
            sim.month(y, m);
            for &i in at {
                let r = &sim.regions[i];
                let ex = r.exploited();
                acc[0] += r.unrest / k;
                acc[1] += r.deprivation / k;
                // people and tools are stocks: what counts is where they stand when the window closes
                if y == year + span - 1 && m == 11 {
                    acc[2] += r.pop / k;
                    acc[3] += r.tools / k;
                }
                acc[4] += ex.map(|e| r.classes[e].org).unwrap_or(0.0) / k;
                acc[5] += ex.map(|e| r.classes[e].clarity).unwrap_or(0.0) / k;
                acc[6] += r.ruling().map(|e| r.classes[e].org).unwrap_or(0.0) / k;
                acc[8] += r.output / r.pop.max(1.0) / k;
                acc[9] += r.w / k;
                // (the consent of the ruled, read once a year as the hegemony is: twelve months' worth)
                if m == 11 {
                    let ex_kind = ex.map(|e| r.classes[e].kind);
                    let c = sim.hegemony(i, y).classes.iter().find(|c| Some(c.kind) == ex_kind).map(|c| c.consent).unwrap_or(0.0);
                    acc[11] += 12.0 * c / k;
                }
            }
            // what the realm these regions belong to can put in the field
            let me = sim.regions[site].polity;
            acc[10] += sim.military(me);
            // (W4) her wars: whether she is at war, the regions held either way, where it stands for her
            let wars: Vec<&crate::war::War> = sim.wars_on.iter().filter(|w| w.a.contains(&me) || w.b.contains(&me)).collect();
            if !wars.is_empty() {
                acc[12] += 1.0;
                acc[13] += sim.regions.iter().filter(|r| r.held_by.is_some() && (r.held_by == Some(me) || r.polity == me)).count() as f64;
                acc[14] += wars.iter().map(|w| if w.a.contains(&me) { w.score } else { -w.score }).sum::<f64>();
            }
            acc[7] += sim.causes.iter().filter(|c| c.rung >= 1 && at.contains(&c.region)).count() as f64;
            n += 1.0;
        }
    }
    let mut out = acc.map(|v| v / n);
    (out[2], out[3]) = (acc[2], acc[3]);
    (out, uses)
}

/// What one fork read for one option: its place in the mode's list, every outcome with the
/// option and without it, and how often it was used.
struct Fork {
    n: usize,
    with: [f64; N],
    without: [f64; N],
    uses: u32,
}

/// The copy an option is compared with, where several options of one fork share it (item 650).
/// Thesis: each option plays its own copy that leaves the world alone. Counter, at 0.154:
/// every act, work, building and apparatus at the seat played the same ten quiet years again,
/// each line the same temple town, each war lever the same war, each answer to a dilemma the
/// same letting-pass. Synthesis: a copy is played once in a fork and kept under what makes it
/// what it is. The engine tells one history from one world, so every figure is the same to
/// the last bit (`WHY=1` on the example, compared with the table from before).
#[derive(Clone, Copy, PartialEq)]
enum Quiet {
    /// Ten years left alone, read in one place.
    Site(usize),
    /// The seat with its temple, left to speak as it did.
    Line,
    /// The war both copies are in (a people's war or her own), its levers left where they rest.
    War(bool),
    /// A dilemma let pass, the seat given this much (the bits of the sum).
    Dilemma(usize, u64),
    /// A decision not taken, the seat given this much.
    Decision(u64),
}

fn kept(quiets: &mut Vec<(Quiet, [f64; N])>, key: Quiet, play: impl FnOnce() -> [f64; N]) -> [f64; N] {
    if let Some(q) = quiets.iter().find(|q| q.0 == key) {
        return q.1;
    }
    let q = play();
    quiets.push((key, q));
    q
}

/// Every option of one mode, measured as forks along one idle game in one world. The forks come
/// back in the order they were made, so adding them up world by world gives the sums the gate
/// has always judged, whichever world was played first.
fn measure_world(base: &Sim, home: usize, start: i32, mode: Mode, mine: &[&(String, Mode, Opt)]) -> Vec<Fork> {
    let mut forks: Vec<Fork> = vec![];
    let mut add = |n: usize, with: ([f64; N], u32), without: &[f64; N], used: u32| {
        forks.push(Fork { n, with: with.0, without: *without, uses: with.1 + used });
    };
    let nothing = |_: &mut Sim| {};
    {
        let mut sim = base.clone();
        sim.take_seat(home, start + 1);
        // (what the realm's last rulers carried, kept aside for the congress, which amends it)
        let inherited: Vec<usize> = sim.seat.as_ref().map(|s| s.enacted.clone()).unwrap_or_default();
        if let Some(s) = sim.seat.as_mut() {
            s.stand_years = 0;
            // the check is whether a choice matters in ordinary play, not in a new ruler's years of grace
            s.grace = 0;
            // and each option is tried from a seat with nothing on its books (since 0.54 a seat
            // finds the laws its realm's last rulers carried: they bind levers and stand in for
            // the very laws on trial, so the check would read the inheritance, not the option)
            s.enacted.clear();
        }
        for y in start + 1..=start + YEARS {
            if sim.seat.as_ref().map(|s| s.over || s.mode() != mode).unwrap_or(true) {
                break;
            }
            let realm = sim.realm();
            let pending = sim.seat.as_ref().and_then(|s| s.pending.clone()).filter(|p| p.answer.is_none());
            let due = (y - start) % EVERY == 1 && !realm.is_empty();
            // what the realm, and the neighbours, come to if nothing is done: shared by every held option
            let quiet = if due { Some(window(&sim, y, HELD, &realm, &nothing, None).0) } else { None };
            // backing a cause abroad shows where those causes are
            let abroad: Vec<usize> = match sim.player_polity() {
                Some(me) => {
                    let ns = sim.neighbours_of(me);
                    let mut at: Vec<usize> = sim.causes.iter().filter(|c| c.backer.is_none() && ns.contains(&sim.regions[c.region].polity)).map(|c| c.region).collect();
                    at.sort();
                    at.dedup();
                    at
                }
                None => vec![],
            };
            let mut quiet_abroad: Option<[f64; N]> = None;
            let mut quiets: Vec<(Quiet, [f64; N])> = vec![];
            for (n, (_, _, opt)) in mine.iter().enumerate() {
                match opt {
                    Opt::Dilemma(d, k) if dilemmas()[*d].special => {
                        // A rising comes when it comes, too seldom to wait for: every ten years one is
                        // set going in a province of the realm, and each answer is tried against letting it go.
                        let home = sim.seat.as_ref().map(|s| s.region);
                        let Some(&j) = realm.iter().find(|&&j| Some(j) != home).filter(|_| due && pending.is_none()) else { continue };
                        let to = if mode == Mode::Communal { Mode::Capitalist } else { Mode::Communal };
                        let last = dilemmas()[*d].options.len() - 1;
                        let grant = dilemmas()[*d].options[*k].cost.max(0.0);
                        let take = |s: &mut Sim, a: usize| {
                            if let Some(seat) = s.seat.as_mut() {
                                seat.treasury += grant;
                            }
                            s.raise_rising(j, to, "A rising".into(), "the province rose".into(), y);
                            s.answer(a);
                        };
                        let with = window(&sim, y, ONCE, &[j], &|s: &mut Sim| take(s, *k), None);
                        let without = kept(&mut quiets, Quiet::Dilemma(*d, grant.to_bits()), || window(&sim, y, ONCE, &[j], &|s: &mut Sim| take(s, last), None).0);
                        add(n, with, &without, 1);
                    }
                    Opt::Dilemma(d, k) => {
                        // Measured whenever the idle game raises it, against letting it pass (its last
                        // answer). Some come up once in eight worlds, which is no sample at all: so every
                        // ten years, when nothing else is waiting, it is also put to the seat unasked.
                        let raised = pending.as_ref().filter(|p| p.dilemma == *d).map(|p| p.region);
                        let seeded = if raised.is_none() && due && pending.is_none() { sim.seat.as_ref().map(|s| s.region) } else { None };
                        let Some(at) = raised.or(seeded) else { continue };
                        // (a supplier's demand needs a supplier: put by the one the realm takes most from)
                        let press = dilemmas()[*d].id == "pressed";
                        if press && seeded.is_some() && !sim.clone().test_demand() {
                            continue;
                        }
                        let last = dilemmas()[*d].options.len() - 1;
                        // where it cannot be afforded the copies are given the money: the question is what the answer does
                        let grant = dilemmas()[*d].options[*k].cost.max(0.0);
                        let take = |s: &mut Sim, a: usize| {
                            if let Some(seat) = s.seat.as_mut() {
                                seat.treasury += grant;
                                if seeded.is_some() {
                                    if press {
                                        s.test_demand();
                                    }
                                    let Some(seat) = s.seat.as_mut() else { return };
                                    seat.pending = Some(crate::dilemmas::Pending { dilemma: *d, region: at, year: y, answer: None, voice: None });
                                }
                            }
                            s.answer(a);
                        };
                        let with = window(&sim, y, ONCE, &[at], &|s: &mut Sim| take(s, *k), None);
                        let without = kept(&mut quiets, Quiet::Dilemma(*d, grant.to_bits()), || window(&sim, y, ONCE, &[at], &|s: &mut Sim| take(s, last), None).0);
                        add(n, with, &without, 1);
                    }
                    Opt::Decision(d) if due && !sim.decision_open_here(*d) => {}
                    Opt::Decision(d) if due => {
                        let cost = decisions()[*d].cost;
                        let pay = |s: &mut Sim| {
                            if let Some(seat) = s.seat.as_mut() {
                                seat.treasury += cost;
                            }
                        };
                        let with = window(&sim, y, ONCE, &realm, &|s: &mut Sim| { pay(s); s.decide(*d, y); }, None);
                        let without = kept(&mut quiets, Quiet::Decision(cost.to_bits()), || window(&sim, y, ONCE, &realm, &|s: &mut Sim| pay(s), None).0);
                        add(n, with, &without, 1);
                    }
                    Opt::Drive(k) if due => {
                        // (begun once, as a decision is, and measured over its years at the seat;
                        // the apparatus it runs through is given in both copies, as a line is tried
                        // where a temple stands, and the money found for it)
                        let d = &crate::drives::drives()[*k];
                        let Some(p) = sim.player_polity() else { continue };
                        let home = sim.seat.as_ref().map(|s| s.region).unwrap_or(realm[0]);
                        let mut base = sim.clone();
                        if base.regions[home].app[d.through] == 0 {
                            base.regions[home].app[d.through] = 1;
                        }
                        if let Some(s) = base.seat.as_mut() {
                            s.treasury += d.cost;
                        }
                        // (and the intellectuals to staff it: a realm that runs a drive has them)
                        let staff = base.posts(p) + d.posts;
                        if let Some(st) = base.intel.get_mut(p) {
                            st.n = st.n.max(staff);
                            st.target = Some(st.n);
                        }
                        // (a drive for wartime is tried in a war both copies are in, as the war's
                        // levers are: she declares on her weakest neighbour and the shooting starts.
                        // At 0.141 her seats were seldom at war when the drive came due, and it
                        // was tried in one fork in a hundred)
                        if d.war && !base.in_any_war(p) {
                            let mut ns: Vec<usize> = base.neighbours_of(p).into_iter().filter(|&q| !base.at_war(p, q)).collect();
                            ns.sort_by(|&a, &b| base.military(a).total_cmp(&base.military(b)));
                            if !ns.iter().any(|&q| base.player_declare(q, y)) {
                                continue;
                            }
                            for w in base.wars_on.iter_mut().filter(|w| w.a.contains(&p) || w.b.contains(&p)) {
                                w.crisis = 0.0;
                            }
                        }
                        if base.drive_blocked(p, *k).is_some() {
                            continue;
                        }
                        let span = d.years.max(ONCE);
                        let with = window(&base, y, span, &[home], &|s: &mut Sim| { s.start_drive(*k, y); }, None);
                        let without = window(&base, y, span, &[home], &nothing, None);
                        add(n, (with.0, 1), &without.0, 1);
                    }
                    Opt::Congress(to) if due => {
                        // Measured by the consent it wins (Raven, card, 2026-12-09). Thesis: from
                        // the bare seat every other option is tried from. Counter, measured: the
                        // ruled read a creed by the laws in force, and the bare seat has none, so
                        // a congress moved consent 6 to 8% there and 8 to 30% in a realm with its
                        // laws. Synthesis: both copies keep the laws the realm's last rulers
                        // carried, and the congress amends two of them a half step each toward
                        // the class it courts.
                        let Some(p) = sim.player_polity() else { continue };
                        let seat = sim.seat.as_ref().map(|s| s.region).unwrap_or(realm[0]);
                        let r = &sim.regions[seat];
                        let rk = r.ruling().map(|c| r.classes[c].kind);
                        let hc = sim.doctrine(p).and_then(|d| d.creed);
                        let kind = if *to == 1 {
                            r.exploited().map(|c| r.classes[c].kind)
                        } else {
                            sim.clout_in(&sim.law_realm(p)).into_iter().map(|c| c.0).find(|&k| Some(k) != rk && Some(crate::causes::creed_of(k)) != hc)
                        };
                        let Some(kind) = kind else { continue };
                        let mut base = sim.clone();
                        if let Some(s) = base.seat.as_mut() {
                            for &l in &inherited {
                                if !s.enacted.contains(&l) && crate::laws::laws()[l].modes.contains(&mode) {
                                    s.enacted.push(l);
                                }
                            }
                        }
                        let a: Vec<(usize, i32)> = base.congress_toward(p, kind, crate::doctrine::AMENDS, 2.0 * crate::doctrine::STEP).into_iter().map(|a| (a.0, (a.1 / crate::doctrine::STEP).round() as i32)).collect();
                        if a.is_empty() || !base.congress_open(p, y) {
                            continue;
                        }
                        let with = window(&base, y, HELD, &realm, &|s: &mut Sim| { s.call_congress(&a, y); }, None);
                        let without = window(&base, y, HELD, &realm, &nothing, None);
                        add(n, (with.0, 1), &without.0, 1);
                    }
                    Opt::Sponsor if due && !abroad.is_empty() => {
                        // backing a cause abroad shows abroad
                        let q = *quiet_abroad.get_or_insert_with(|| window(&sim, y, HELD, &abroad, &nothing, None).0);
                        let with = window(&sim, y, HELD, &abroad, &nothing, Some(opt));
                        add(n, with, &q, 0);
                    }
                    Opt::Remake if due && pending.is_none() => {
                        // a province of the realm put under another order (the seat's lords conquer
                        // capital's land, every other order the lords'), and remade against left as it is
                        let home = sim.seat.as_ref().map(|s| s.region);
                        let Some(&j) = realm.iter().find(|&&j| Some(j) != home) else { continue };
                        let to = if mode == Mode::Tributary { Mode::Capitalist } else { Mode::Tributary };
                        // (since 0.89 a remaking costs a share of what the treasury takes in, so the
                        // seat carries it from its own books: item 377)
                        let setup = |s: &mut Sim| {
                            s.set_mode(j, to, y);
                        };
                        let with = window(&sim, y, HELD, &[j], &|s: &mut Sim| { setup(s); s.player_remake(j, y); }, None);
                        let without = window(&sim, y, HELD, &[j], &|s: &mut Sim| setup(s), None);
                        add(n, with, &without.0, 1);
                    }
                    Opt::Decision(_) | Opt::Sponsor | Opt::Remake => {}
                    // (a line is the voice of what the state has raised: tried where the seat has a
                    // temple, given in both forks, as a method is tried only where it changes the works)
                    Opt::War(lever, v) if due && pending.is_none() => {
                        // (W4) a war both copies are in: she declares on her weakest neighbour, or
                        // for a people's war (defending only) it declares on her; the lever is set
                        // in one copy, left at its steady place in the other
                        let Some(p) = sim.player_polity() else { continue };
                        let mut ns: Vec<usize> = sim.neighbours_of(p).into_iter().filter(|&q| !sim.at_war(p, q)).collect();
                        ns.sort_by(|&a, &b| sim.military(a).total_cmp(&sim.military(b)));
                        let mut base = sim.clone();
                        let defend = *lever == 2 && *v == 5;
                        let mut went = false;
                        for &q in &ns {
                            let ok = if defend { base.declare_war(q, p, y) } else { base.player_declare(q, y) };
                            if ok {
                                went = true;
                                break;
                            }
                        }
                        let Some(wi) = base.wars_on.iter().rposition(|w| w.a.contains(&p) || w.b.contains(&p)) else { continue };
                        // (0.140: and the shooting starts. A declaration now opens six months of
                        // crisis, half of a year's window in which no plan or bill does anything,
                        // and the plans read 8-9% where they had read 10-35%; the levers are
                        // judged in the fighting, as the war design measures them)
                        base.wars_on[wi].crisis = 0.0;
                        if !went || (*lever == 2 && !base.plans_open(wi).contains(&(*v as u8))) {
                            continue;
                        }
                        let (l, v) = (*lever, *v);
                        let set = move |s: &mut Sim| match l {
                            0 => s.set_call(v),
                            1 => s.set_pays(v),
                            _ => {
                                s.set_plan(wi, v as u8);
                            }
                        };
                        let with = window(&base, y, ONCE, &realm, &set, None);
                        let without = kept(&mut quiets, Quiet::War(defend), || window(&base, y, ONCE, &realm, &nothing, None).0);
                        add(n, (with.0, 1), &without, 1);
                    }
                    Opt::Line(_) if due => {
                        let home = sim.seat.as_ref().map(|s| s.region).unwrap_or(realm[0]);
                        let mut base = sim.clone();
                        if base.regions[home].app.iter().all(|&l| l == 0) {
                            base.regions[home].app[crate::superstructure::TEMPLE] = 1;
                        }
                        let q = kept(&mut quiets, Quiet::Line, || window(&base, y, HELD, &[home], &nothing, None).0);
                        let with = window(&base, y, HELD, &[home], &nothing, Some(opt));
                        add(n, with, &q, 0);
                    }
                    Opt::Act(_) | Opt::Work(_) | Opt::Building(_) | Opt::Apparatus(_) if due => {
                        // done in one place and measured there: the seat, or for a work the first place that can take it (a port wants a coast)
                        let home = sim.seat.as_ref().map(|s| s.region).unwrap_or(realm[0]);
                        let site = match opt {
                            Opt::Work(k) => std::iter::once(home).chain(realm.iter().copied()).find(|&i| sim.clone().build(*k, i)),
                            // (a building is ordered where a level of it is worth most in the realm,
                            // as the Build page orders it: `Region::level_worth`, 0.71; the seat
                            // where all are alike; since 0.99 only where the ground has room for
                            // one more, as the Build page offers it, and nowhere if it has none)
                            Opt::Building(g) => std::iter::once(home).chain(realm.iter().copied()).filter(|&i| !sim.regions[i].full(*g)).fold(None, |b: Option<usize>, i| match b {
                                Some(b) if sim.regions[i].level_worth(*g) <= sim.regions[b].level_worth(*g) + 1e-9 => Some(b),
                                _ => Some(i),
                            }),
                            _ => Some(home),
                        };
                        let Some(site) = site else { continue };
                        let q = kept(&mut quiets, Quiet::Site(site), || window(&sim, y, HELD, &[site], &nothing, None).0);
                        let with = window(&sim, y, HELD, &[site], &nothing, Some(opt));
                        add(n, with, &q, 0);
                    }
                    // (a law the forces of production have not opened is not offered: item 25.
                    // Measured where it is, as backing a cause abroad is where there are causes)
                    Opt::Law(l) if due && !sim.law_open_here(*l) => {}
                    // (nor a method that leaves the works as they are: where the realm's tools a
                    // head have not reached the method it works by, it already works one lower,
                    // and setting that lower one changes nothing. Measured at 0.75: working by
                    // hand under the councils read 9.9%, judged in part on councils below 1.2)
                    Opt::Method(k) if due && {
                        let p = sim.seat.as_ref().map(|s| sim.regions[s.region].polity).unwrap_or(0);
                        let open = crate::plant::method_open(sim.tools_a_head(p));
                        let now = sim.seat.as_ref().map(|s| s.method[0]).unwrap_or(0);
                        (*k).min(open) == now.min(open)
                    } => {}
                    // The discount rate is tried where it can be moved, with a Central bank in
                    // force, and against a copy that has the Central bank too and leaves the rate
                    // at rest: the law's own effect is in both, so only the lever is measured.
                    Opt::Accord if due => {
                        let p = sim.regions[realm[0]].polity;
                        let mut best: Option<(f64, usize, usize)> = None;
                        for q in sim.neighbours_of(p) {
                            let gain = sim.door_gain(p, q);
                            for g in 0..crate::goods::N {
                                let x = gain[0][g] + gain[1][g];
                                if x > best.map_or(0.0, |b| b.0) && sim.accord_answer(q, p, sim.accord_goods(g, &gain), &gain, y) == 0 {
                                    best = Some((x, q, g));
                                }
                            }
                        }
                        let Some((_, q, g)) = best else { continue };
                        let with = window(&sim, y, HELD, &realm, &|s: &mut Sim| { s.player_accord(q, g, y); }, None);
                        add(n, (with.0, 1), quiet.as_ref().unwrap(), 0);
                    }
                    // (tried every other year: few years have somebody to press. A trade pressed for is
                    // measured at home; a war ended, in the realm that was fighting it)
                    Opt::Press(war) if (y - start) % 2 == 1 && !realm.is_empty() => {
                        let p = sim.regions[realm[0]].polity;
                        let asks: &[usize] = if *war { &[2] } else { &[1, 0] };
                        let first = sim.ties.leans.iter().filter(|l| l.on == p && sim.press_free(p, l.p, y)).find_map(|l| asks.iter().copied().find(|&k| sim.press_goods(p, l.p, crate::dependence::ASKS[k]) != 0).map(|k| (l.p, k)));
                        let Some((q, k)) = first else { continue };
                        let at: Vec<usize> = if *war { (0..sim.regions.len()).filter(|&i| sim.regions[i].polity == q).collect() } else { realm.clone() };
                        let with = window(&sim, y, HELD, &at, &|s: &mut Sim| { s.player_press(q, k, y, y * 12); }, None);
                        let without = window(&sim, y, HELD, &at, &nothing, None).0;
                        add(n, (with.0, 1), &without, 0);
                    }
                    Opt::Cure if due => {
                        let p = sim.regions[realm[0]].polity;
                        let Some(l) = sim.ties.leans.iter().find(|l| l.p == p).copied() else { continue };
                        let Some(site) = realm.iter().copied().filter(|&i| !sim.regions[i].full(l.g)).max_by(|&a, &b| sim.regions[a].level_worth(l.g).partial_cmp(&sim.regions[b].level_worth(l.g)).unwrap()) else { continue };
                        let q = kept(&mut quiets, Quiet::Site(site), || window(&sim, y, HELD, &[site], &nothing, None).0);
                        let with = window(&sim, y, HELD, &[site], &nothing, Some(&Opt::Building(l.g)));
                        add(n, with, &q, 0);
                    }
                    Opt::Rung(false) if due => {
                        let (p, shares) = (sim.regions[realm[0]].polity, sim.world_shares());
                        let near = |g: usize| sim.neighbours_of(p).into_iter().map(|q| shares[q][g] / shares[p][g].max(1e-9)).filter(|x| *x > 1.0).fold(f64::INFINITY, f64::min);
                        let Some(g) = (0..crate::goods::N).filter(|&g| shares[p][g] > 0.0 && near(g).is_finite()).min_by(|&a, &b| near(a).partial_cmp(&near(b)).unwrap()) else { continue };
                        let with = window(&sim, y, HELD, &realm, &nothing, Some(&Opt::Hand(g, 2)));
                        add(n, with, quiet.as_ref().unwrap(), 0);
                    }
                    Opt::Rung(true) if due => {
                        let ore = crate::goods::ORE;
                        let share = sim.world_shares()[sim.regions[realm[0]].polity][ore];
                        if !(0.5 * crate::standing::FLOOR..=1.5 * crate::standing::FLOOR).contains(&share) {
                            continue;
                        }
                        let Some(site) = realm.iter().copied().filter(|&i| !sim.regions[i].full(ore)).max_by(|&a, &b| sim.regions[a].level_worth(ore).partial_cmp(&sim.regions[b].level_worth(ore)).unwrap()) else { continue };
                        let q = kept(&mut quiets, Quiet::Site(site), || window(&sim, y, HELD, &[site], &nothing, None).0);
                        let with = window(&sim, y, HELD, &[site], &nothing, Some(&Opt::Building(ore)));
                        add(n, with, &q, 0);
                    }
                    Opt::Berth(sea) if due => {
                        let work = if *sea { crate::works::PORT } else { crate::works::ROAD };
                        let Some(site) = sim.busiest_end(sim.regions[realm[0]].polity, *sea, |i| sim.work_blocked(work, i).is_none()) else { continue };
                        let q = kept(&mut quiets, Quiet::Site(site), || window(&sim, y, HELD, &[site], &nothing, None).0);
                        let with = window(&sim, y, HELD, &[site], &nothing, Some(&Opt::Work(work)));
                        add(n, with, &q, 0);
                    }
                    Opt::Door if due && pending.is_none() => {
                        // (a war the realm has just won, with the neighbour it would sell the most to)
                        let p = sim.regions[realm[0]].polity;
                        let sells = |q: usize| sim.door_gain(p, q)[0].iter().sum::<f64>();
                        let Some(q) = sim.neighbours_of(p).into_iter().filter(|&q| sim.door_open(p, q)).max_by(|&a, &b| sells(a).partial_cmp(&sells(b)).unwrap()) else { continue };
                        let mut base = sim.clone();
                        if !base.declare_war(p, q, y) {
                            continue;
                        }
                        let wi = base.wars_on.len() - 1;
                        base.wars_on[wi].crisis = 0.0;
                        base.wars_on[wi].score = 0.9;
                        let sign = |s: &mut Sim, door: bool| s.settle(wi, Some(true), crate::war::Deal { humble: true, pay: !door, door, ..Default::default() }, y);
                        let with = window(&base, y, HELD, &realm, &|s: &mut Sim| sign(s, true), None);
                        let without = window(&base, y, HELD, &realm, &|s: &mut Sim| sign(s, false), None).0;
                        add(n, (with.0, 1), &without, 1);
                    }
                    Opt::Customs(step) if due => {
                        let (p, step) = (sim.regions[realm[0]].polity, *step);
                        let x = &sim.polities[p].purse;
                        let most = if step > 0 { &x.came } else { &x.went };
                        let Some(g) = (0..crate::goods::N).filter(|&g| most[g] > 0.0).max_by(|&a, &b| most[a].partial_cmp(&most[b]).unwrap()) else { continue };
                        let lawful = |sim: &mut Sim, on: i8| {
                            let law = crate::laws::laws().iter().position(|l| l.trade == Some(if step > 0 { 1 } else { 3 })).expect("a trade law");
                            let s = sim.seat.as_mut().unwrap();
                            s.enacted.retain(|&l| crate::laws::laws()[l].trade.is_none());
                            s.enacted.push(law);
                            s.customs = [Some(0); crate::goods::N];
                            s.customs[g] = Some(on);
                        };
                        let with = window(&sim, y, HELD, &realm, &|s: &mut Sim| lawful(s, step), None);
                        let without = window(&sim, y, HELD, &realm, &|s: &mut Sim| lawful(s, 0), None).0;
                        add(n, (with.0, 1), &without, 1);
                    }
                    Opt::Lever(k, _) if due && levers(mode).get(*k).map_or(false, |d| d.name == crate::player::DISCOUNT) => {
                        let central = |sim: &mut Sim| {
                            let law = crate::laws::laws().iter().position(|l| l.bank == Some(2)).expect("a central bank law");
                            let s = sim.seat.as_mut().unwrap();
                            if !s.enacted.contains(&law) {
                                s.enacted.retain(|&l| crate::laws::laws()[l].bank.is_none());
                                s.enacted.push(law);
                            }
                        };
                        let with = window(&sim, y, HELD, &realm, &central, Some(opt));
                        let rest = window(&sim, y, HELD, &realm, &central, None).0;
                        add(n, with, &rest, 0);
                    }
                    held if due => {
                        let with = window(&sim, y, HELD, &realm, &nothing, Some(held));
                        add(n, with, quiet.as_ref().unwrap(), 0);
                    }
                    _ => {}
                }
            }
            if let Some(p) = pending {
                sim.answer(dilemmas()[p.dilemma].options.len() - 1);
            }
            sim.step(y);
        }
    }
    forks
}

fn row(name: String, mode: Mode, with: [f64; N], without: [f64; N], uses: u32, forks: u32) -> Row {
    let rel = |k: usize| (with[k] - without[k]).abs() / without[k].abs().max(FLOOR[k] * forks.max(1) as f64);
    let war = name.starts_with("call-up") || name.starts_with("who pays") || name.starts_with("war plan");
    let counted: Vec<usize> = (0..N).filter(|&k| k < 11 || (k == 11 && name.starts_with("congress")) || (k >= 12 && war)).collect();
    let best = counted.into_iter().max_by(|&a, &b| rel(a).partial_cmp(&rel(b)).unwrap()).unwrap();
    let bar = if PIT_EXEMPT.contains(&name.as_str()) { PIT_BITE } else { BITE };
    Row { name, mode, uses, forks, best, moved: rel(best), bites: uses > 0 && rel(best) >= bar, with, without }
}

/// Every option the player has, with the mode of the seat it is tried from.
pub fn options() -> Vec<(String, Mode, Opt)> {
    let mut out = vec![];
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate] {
        for (k, d) in levers(mode).iter().enumerate() {
            // a lever that rests at one end has only one direction to be pushed in
            if d.hi > d.default {
                out.push((format!("lever: {} at its highest ({})", d.name, mode.name()), mode, Opt::Lever(k, true)));
            }
            if d.lo < d.default {
                out.push((format!("lever: {} at its lowest ({})", d.name, mode.name()), mode, Opt::Lever(k, false)));
            }
        }
    }
    let cap = Mode::Capitalist;
    for g in 0..crate::goods::N {
        for (level, word) in [(-2, "levy hard"), (-1, "levy"), (1, "subsidise"), (2, "subsidise hard")] {
            out.push((format!("hand on {}: {}", crate::goods::NAMES[g], word), cap, Opt::Hand(g, level)));
        }
    }
    // production methods (item 228): every step away from the order's habit, for every building
    // at once; not under capital, where the method is capital's own (Raven's answer of 2 Dec)
    for mode in [Mode::Tributary, Mode::Communal, Mode::Directorate] {
        let habit = crate::plant::method_habit(mode, false);
        for k in (0..3u8).filter(|&k| k != habit) {
            out.push((format!("methods: {} ({})", crate::plant::METHODS[k as usize].to_lowercase(), mode.name()), mode, Opt::Method(k)));
        }
    }
    for (k, a) in ACTS.iter().enumerate() {
        out.push((format!("act: {}", a.name), cap, Opt::Act(k)));
    }
    for k in 0..KINDS {
        out.push((format!("work: {}", DEFS[k].name), cap, Opt::Work(k)));
    }
    for g in 0..crate::goods::N {
        out.push((format!("building: {}", crate::plant::DEFS[g].name), cap, Opt::Building(g)));
    }
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate] {
        out.push((format!("remake a province ({})", mode.name()), mode, Opt::Remake));
    }
    if crate::superstructure::on() {
        for (k, a) in crate::superstructure::apparatus().iter().enumerate().filter(|(_, a)| !a.modes.is_empty()) {
            // (tried under the first order that can raise it: a hall needs capital or the Directorate)
            let mode = if a.modes.contains(&cap) { cap } else { a.modes[0] };
            out.push((format!("apparatus: {}", a.name), mode, Opt::Apparatus(k)));
        }
        // (at its two ends, as a lever is tried: the middle settings are the way between)
        for v in [-2i8, 2] {
            out.push((format!("line: {}", crate::superstructure::LINE_NAMES[(v + 2) as usize]), cap, Opt::Line(v)));
        }
        out.push(("congress: toward the ruled".into(), cap, Opt::Congress(1)));
        for (k, d) in crate::drives::drives().iter().enumerate() {
            // (tried under the first order that can run it, as an apparatus is)
            let mode = if d.modes.contains(&cap) { cap } else { d.modes[0] };
            out.push((format!("drive: {}", d.name), mode, Opt::Drive(k)));
        }
    }
    for (d, def) in decisions().iter().enumerate() {
        for &mode in &def.modes {
            if mode != Mode::Collapsed {
                out.push((format!("decision: {} ({})", def.label, mode.name()), mode, Opt::Decision(d)));
            }
        }
    }
    for (d, def) in dilemmas().iter().enumerate() {
        // (W6: the front turning is asked only in a war whose front has turned, and its answers
        // are peace, a firing squad or a revolution; it is measured by how often lost wars end
        // in a change of order, `examples/wars.rs`, not in a fork of an idle game at peace)
        if def.id == "front_turns" {
            continue;
        }
        // (820: a last act is asked only when the seat's order is falling, and its answers are a
        // throw, a handover or a peaceful end; measured in `tests/last_act.rs`)
        if def.id.starts_with("last_") {
            continue;
        }
        let Some(&mode) = def.modes.iter().find(|m| **m != Mode::Collapsed) else { continue };
        // a rising needs a realm with provinces, so it is tried from the seats that have them
        let seats = if def.special { vec![Mode::Capitalist, Mode::Directorate] } else { vec![mode] };
        // the last answer is what happens when the dilemma is left alone, so it is the baseline, not an option
        for mode in seats {
            for k in 0..def.options.len() - 1 {
                out.push((format!("dilemma: {} / {} ({})", def.title, def.options[k].label, mode.name()), mode, Opt::Dilemma(d, k)));
            }
        }
    }
    for (l, law) in crate::laws::laws().iter().enumerate() {
        for &mode in &law.modes {
            if mode != Mode::Collapsed {
                out.push((format!("law: {} ({})", law.label, mode.name()), mode, Opt::Law(l)));
            }
        }
    }
    for (w, name) in ["concede", "buy off", "repress"].iter().enumerate() {
        out.push((format!("cause answer: {name}"), cap, Opt::Cause(w)));
    }
    // the war's levers (W4): the call-up's steps and the common plans from capital's seat, who
    // pays from the seats whose classes it falls on, each order's own plan from its own
    if crate::war::levers_rule() {
        for v in [-2i8, -1, 1, 2] {
            out.push((format!("call-up: {}", crate::war::CALLUP[crate::war::step5(v)]), cap, Opt::War(0, v)));
        }
        for (v, mode) in [(-2i8, Mode::Tributary), (-2, Mode::Communal), (-1, cap), (1, cap), (2, cap)] {
            out.push((format!("who pays: {} ({})", crate::war::PAYS[crate::war::step5(v)], mode.name()), mode, Opt::War(1, v)));
        }
        for k in 0..3i8 {
            out.push((format!("war plan: {}", crate::war::PLANS[k as usize]), cap, Opt::War(2, k)));
        }
        for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate] {
            if let Some(k) = crate::war::order_plan(mode) {
                out.push((format!("war plan: {} ({})", crate::war::PLANS[k as usize], mode.name()), mode, Opt::War(2, k as i8)));
            }
        }
    }
    if crate::customs::on() {
        for mode in [Mode::Tributary, cap] {
            for step in [-2i8, 2] {
                out.push((format!("customs: {} ({})", if step > 0 { "double duty on the largest import" } else { "double bounty on the largest export" }, mode.name()), mode, Opt::Customs(step)));
            }
        }
    }
    if crate::accords::on() {
        for mode in [Mode::Tributary, cap, Mode::Communal, Mode::Directorate] {
            out.push((format!("agreement: signed over the widest gap ({})", mode.name()), mode, Opt::Accord));
        }
        for mode in [Mode::Tributary, cap] {
            out.push((format!("peace: an open door instead of reparations ({})", mode.name()), mode, Opt::Door));
        }
    }
    if crate::dependence::on() {
        for mode in [Mode::Tributary, cap, Mode::Communal, Mode::Directorate] {
            out.push((format!("press: trade, of a realm that leans on this one ({})", mode.name()), mode, Opt::Press(false)));
        }
        out.push(("press: the end of a war, of a realm that leans on this one".into(), cap, Opt::Press(true)));
        // (councils and a Directorate build by plan: their works are tried one by one above)
        for mode in [Mode::Tributary, cap] {
            out.push((format!("building: the works for the good it leans on another for ({})", mode.name()), mode, Opt::Cure));
        }
    }
    if crate::carriers::on() {
        for mode in [Mode::Tributary, cap] {
            out.push((format!("work: a Port on the busiest sea lane ({})", mode.name()), mode, Opt::Berth(true)));
            out.push((format!("work: a Road on the busiest border ({})", mode.name()), mode, Opt::Berth(false)));
        }
    }
    if crate::standing::on() {
        for mode in [Mode::Tributary, cap] {
            out.push((format!("hand: the good nearest to a neighbour's share, subsidised hard ({})", mode.name()), mode, Opt::Rung(false)));
        }
        out.push(("building: the Mine, near a tenth of the world's ore".into(), cap, Opt::Rung(true)));
    }
    out.push(("back a cause abroad".into(), cap, Opt::Sponsor));
    out.push(("promise a cause its law".into(), cap, Opt::Promise));
    // the bloc: the order's middle and its largest ruled class, each taken in beside the rulers
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate] {
        for role in [crate::history::Role::Middle, crate::history::Role::Exploited] {
            let lay = crate::history::layout_of(mode);
            // (the traders under the lords hold about 3% of the clout in every world measured:
            // marginal, so never offered a seat)
            if mode == Mode::Tributary && role == crate::history::Role::Middle {
                continue;
            }
            if let Some(k) = lay.iter().filter(|x| crate::history::role(x.0) == role).max_by(|a, b| a.1.partial_cmp(&b.1).unwrap()).map(|x| x.0) {
                // (the commoners govern under the councils from the first day: not offered)
                if crate::laws::founding(mode) != Some(k) {
                    out.push((format!("bloc: the {} taken in ({})", k.name(), mode.name()), mode, Opt::Bloc(k as u8)));
                }
            }
        }
    }
    out
}

/// Run the whole check. Slow: a few thousand short games.
pub fn report() -> Vec<Row> {
    report_of(|_| true)
}

/// Under this an option is measured again on a second set of worlds and judged on both
/// (Raven's rule of 2026-12-01 asks 15% of an option when it is made).
pub const THIN: f64 = 0.15;

/// The same table for the options whose name passes `pick` (for tuning one rule at a time).
///
/// Thesis (to 0.71): sixteen worlds decide. Counter, measured at 0.72: the Mine read 9%, 19%
/// and 13% on three sets of sixteen worlds, and 13%, 12% and 8% with the change of the day
/// (remaking provinces) switched off; the Archive 9%, 18%, 14% against 14%, 17%, 11%. For an option that moves
/// things by about a tenth, sixteen worlds cannot tell it from the line, so a change anywhere
/// in the world flipped one or two such options every release (item 295). Synthesis: an
/// option under `THIN` is tried again on the next sixteen worlds and judged on all its forks
/// together. One that moves things well clear of the line is still judged on sixteen.
pub fn report_of(pick: impl Fn(&str) -> bool) -> Vec<Row> {
    let first = report_from(&pick, 1);
    let thin: Vec<String> = first.iter().filter(|r| r.moved < THIN).map(|r| r.name.clone()).collect();
    if thin.is_empty() || std::env::var("BITE_FROM").is_ok() {
        return first;
    }
    let again = report_from(&|name: &str| thin.iter().any(|t| t == name), 1 + WORLDS.len() as u64);
    first
        .into_iter()
        .map(|r| match again.iter().find(|a| a.name == r.name) {
            Some(a) => {
                let (mut with, mut without) = (r.with, r.without);
                for k in 0..N {
                    with[k] += a.with[k];
                    without[k] += a.without[k];
                }
                row(r.name, r.mode, with, without, r.uses + a.uses, r.forks + a.forks)
            }
            None => r,
        })
        .collect()
}

fn report_from(pick: &dyn Fn(&str) -> bool, from: u64) -> Vec<Row> {
    let opts: Vec<(String, Mode, Opt)> = options().into_iter().filter(|o| pick(&o.0)).collect();
    // (`BITE_FROM=n`, native only: sixteen other worlds, from seed n, alone)
    let from: u64 = std::env::var("BITE_FROM").ok().and_then(|x| x.parse().ok()).unwrap_or(from);
    // One piece of work is one world under one order: its history up to the start, then every
    // option of that order forked along its idle game. (To 0.98 one thread did it all; from
    // 0.99.0 each order had a thread of its own, and the check waited on the slowest order
    // with the other cores idle. Item 650: the pieces are handed to as many threads as the
    // machine has cores, each taking the next when it is free.) The pieces share nothing, and
    // their forks are added up in the old order, order by order and world by world, so the
    // report is the same whatever runs first and however many cores there are.
    let modes = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate];
    let seeds = WORLDS.map(|w| w + from - 1);
    let mine: Vec<Vec<&(String, Mode, Opt)>> = modes.iter().map(|&m| opts.iter().filter(|o| o.1 == m).collect()).collect();
    let pieces: Vec<(usize, u64)> = (0..modes.len()).flat_map(|m| seeds.iter().map(move |&seed| (m, seed))).collect();
    let one = |&(m, seed): &(usize, u64)| -> Option<Vec<Fork>> {
        // (an order none of whose options is picked has nothing to play: the second set of
        // worlds, or one part of the gate)
        if mine[m].is_empty() {
            return None;
        }
        let (mode, start) = (modes[m], start_of(modes[m]));
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            sim.step(y);
        }
        seat_for(&sim, mode).map(|home| measure_world(&sim, home, start, mode, &mine[m]))
    };
    let next = std::sync::atomic::AtomicUsize::new(0);
    let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).min(pieces.len());
    let mut done: Vec<(usize, Option<Vec<Fork>>)> = std::thread::scope(|sc| {
        let hs: Vec<_> = (0..cores)
            .map(|_| {
                sc.spawn(|| {
                    let mut mine = vec![];
                    loop {
                        let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                        let Some(piece) = pieces.get(i) else { break mine };
                        mine.push((i, one(piece)));
                    }
                })
            })
            .collect();
        hs.into_iter().flat_map(|h| h.join().expect("a bite thread")).collect()
    });
    done.sort_by_key(|d| d.0);
    let mut rows = vec![];
    for (m, &mode) in modes.iter().enumerate() {
        // per option: summed outcomes with and without, uses, forks
        let mut sums: Vec<([f64; N], [f64; N], u32, u32)> = vec![([0.0; N], [0.0; N], 0, 0); mine[m].len()];
        let worlds: Vec<&Vec<Fork>> = done.iter().filter(|d| pieces[d.0].0 == m).filter_map(|d| d.1.as_ref()).collect();
        // (an order no world seats has no rows, as it had none before)
        if worlds.is_empty() {
            continue;
        }
        for f in worlds.into_iter().flatten() {
            for j in 0..N {
                sums[f.n].0[j] += f.with[j];
                sums[f.n].1[j] += f.without[j];
            }
            sums[f.n].2 += f.uses;
            sums[f.n].3 += 1;
        }
        rows.extend(mine[m].iter().zip(sums).map(|((name, _, _), (with, without, uses, forks))| row(name.clone(), mode, with, without, uses, forks)));
    }
    rows
}
