//! People moving between regions (item 418; design approved by Raven on 5 December 2026:
//! https://claude.ai/artifact/1FXBrEhGdvRfSgzNjJ9H6h, Part 1).
//!
//! Thesis (the gravity model, as Victoria 3 draws migration): people drift towards a better
//! standard of living, weighed by distance. Simple, and easy to read on a map.
//!
//! Counter: that is the liberal picture of free individuals choosing. The worker is "free in the
//! double sense" and must follow the means of life (Capital I ch. 6). Peasants are driven off the
//! land (ch. 27) or tied to it (the second serfdom). Owners move capital, not bodies. And
//! arrivals remake the class structure where they land: they swell the reserve army and press
//! wages down (ch. 25). Migration is a front of the class struggle, not an equilibrium.
//!
//! Synthesis: keep the gravity arithmetic (push, pull, distance) for legibility, but make every
//! term a class term and every barrier a relation the engine already holds: hunger read from the
//! class's own income cells, work from capital's employment, land from the region's capacity,
//! the bound villages, realms' borders, the front. Then let the effects run back:
//!
//! - **The order sorts the newcomers.** Class shares in this engine are the order's structure
//!   (`layout`, `shape_jobs`, employment), not a head count, so a mover changes the people a
//!   region has and the order decides what they become: under capital, peasants and commoners
//!   arrive as hands looking for work. Nothing here edits a share.
//! - **The reserve army.** Under capital and the Directorate, those who leave the wage pool are
//!   the unwaged first, and those who arrive come without work: employment `v` is moved by head
//!   count, so the wage rotor (`produce`) presses wages down where they land and up where they
//!   left. That is the step's own brake, and the engine already had it.
//! - **The lords answer flight.** Under the lords, the bound villages rise with the share of
//!   peasants who left, as far as the lords are organised to bind them (Brenner's reading of the
//!   second serfdom), and bound villages hold their peasants at home.
//!
//! The step reads every region first and writes after, so the order of regions changes nothing,
//! and it rolls no dice. People are conserved. `STRATA_MIGRATION=off` keeps the engine as it was
//! before 0.115, bit for bit.

use crate::det::Det;
use crate::history::{Region, Sim};
use crate::society::{ClassKind, Mode};

/// No class loses more than this share of its people in a year, outside war: no map empties.
pub const CAP: f64 = 0.03;
/// The share of a region's working people who flee a front in a year, where there is somewhere
/// to go. (The engine's front is every region on a border between realms at war, not only where
/// the armies meet, so the share is the low end of the design's 5% to 10%, and below it:
/// measured at 0.115.0, 8% sent 3% a year into capital's regions at the hunger ceiling behind
/// the front, and doubled their number.)
pub const REFUGEES: f64 = 0.04;
/// How hard push and pull together move people (calibrated in 0.115.0: see the CHANGELOG).
pub const RATE: f64 = 0.25;
/// The cost of the road: the first tenth of a better income (in log terms) moves no one.
pub const ROAD: f64 = 0.1;
/// Wage workers follow wages even when nothing drives them out: free in the double sense.
pub const BASE_PUSH: f64 = 0.1;
/// A border between realms halves the pull (until the Movement of people laws set it).
pub const OTHER_REALM: f64 = 0.5;
/// The Corvee law binds the villages to the lords' works, and so to the village: it holds this
/// share of the peasants who would leave (item 418, release 2: existing laws gain a say).
pub const CORVEE_HOLD: f64 = 0.5;
/// The Charter of the commons gives the villages back their common fields: a crowded village
/// feels its want of land this much less.
pub const CHARTER_LAND: f64 = 0.5;
/// Papers at the border let out half of those who would go (`laws::Law::border`).
pub const PAPERS_EXIT: f64 = 0.5;

/// What one side of a border lets through by its law, as (out, in): free movement opens both,
/// papers halve the way out (and let in only open hands: `Sim::gate`), closed borders shut both.
/// Custom keeps each side half shut, so that two realms of custom pass `OTHER_REALM` between them.
pub fn border_sides(law: Option<u8>) -> (f64, f64) {
    match law {
        Some(0) => (1.0, 1.0),
        Some(1 | 3) => (PAPERS_EXIT, 1.0),
        Some(2) => (0.0, 0.0),
        _ => (OTHER_REALM.sqrt(), OTHER_REALM.sqrt()),
    }
}
/// A sea link pulls half as hard as a land border.
pub const SEA: f64 = 0.5;
/// Another culture pulls half as hard (until item 26 lets a region hold several).
pub const OTHER_CULTURE: f64 = 0.5;
/// How fast the lords bind the villages against flight: the bound villages rise by this times
/// the share of peasants who left, times the lords' organisation.
pub const BIND_ON_FLIGHT: f64 = 3.0;
/// A flow joins the legends only when it took this share of the region it left...
pub const LEGEND_SHARE: f64 = 0.01;
/// ...and at least this many people.
pub const LEGEND_MIN: f64 = 50.0;
/// A flow told is not told again for this many years.
pub const LEGEND_GAP: i32 = 10;

/// Why people left, for the record and the map.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Why {
    Hunger,
    Work,
    Land,
    Wages,
    War,
}

impl Why {
    pub fn word(self) -> &'static str {
        match self {
            Why::Hunger => "hunger",
            Why::Work => "work",
            Why::Land => "land",
            Why::Wages => "wages",
            Why::War => "war",
        }
    }
}

/// One flow of the last year: people of `class` who left region `from` for region `to`.
#[derive(Clone, Debug)]
pub struct Move {
    pub from: usize,
    pub to: usize,
    pub class: ClassKind,
    pub n: f64,
    pub why: Why,
}

/// Migration on (the default) or off (`STRATA_MIGRATION=off`: the engine as before 0.119, the pithead's smelting with it).
pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_MIGRATION").map(|v| v != "off").unwrap_or(true))
}

/// The share of a class's people who can answer a push at all (before the bound villages).
pub fn mobility(k: ClassKind) -> f64 {
    match k {
        ClassKind::Proletariat | ClassKind::Unwaged | ClassKind::Peasants => 1.0,
        ClassKind::Commoners => 0.5,
        ClassKind::PettyOwners => 0.3,
        ClassKind::Traders => 0.2,
        ClassKind::Lords | ClassKind::Landlords | ClassKind::Capital | ClassKind::Cadre => 0.0,
    }
}

fn owning(k: ClassKind) -> bool {
    matches!(k, ClassKind::Lords | ClassKind::Landlords | ClassKind::Capital | ClassKind::Cadre)
}

fn waged(mode: Mode) -> bool {
    matches!(mode, Mode::Capitalist | Mode::Directorate)
}

fn income(r: &Region, k: ClassKind) -> Option<f64> {
    r.class(k).map(|c| r.classes[c].income)
}

/// What a hand expects to live on in a region under capital or the Directorate: the wage times
/// the chance of work, and relief otherwise (the expected wage of Harris and Todaro's model of
/// the drift to the towns).
fn wage_hope(r: &Region) -> Option<f64> {
    let p = income(r, ClassKind::Proletariat)?;
    let u = income(r, ClassKind::Unwaged).unwrap_or(0.0);
    Some(r.v * p + (1.0 - r.v) * u)
}

/// What a newcomer of class `k` would become in region `r`, as (the class, whether it joins the
/// wage pool, whether it farms). None: the order there takes no such newcomer.
fn arrive_as(r: &Region, k: ClassKind) -> Option<(ClassKind, bool, bool)> {
    if owning(k) {
        return None;
    }
    let small = matches!(k, ClassKind::PettyOwners | ClassKind::Traders);
    let out = match r.mode {
        Mode::Capitalist if small => (ClassKind::PettyOwners, false, false),
        Mode::Capitalist | Mode::Directorate => (ClassKind::Proletariat, true, false),
        Mode::Tributary if small => (ClassKind::Traders, false, false),
        // The lords' land is held, not open: a village takes in a peasant family as its lord
        // wants hands, but a wage worker who comes finds no strip to work and labours by the
        // day. (Measured at 0.115.0, letting hands become peasants: lords' land runs at half its
        // capacity, so every worker "found land", and as many went from capital to the lords as
        // came the other way.)
        Mode::Tributary if matches!(k, ClassKind::Proletariat | ClassKind::Unwaged) => (ClassKind::Unwaged, false, false),
        Mode::Tributary => (ClassKind::Peasants, false, true),
        Mode::Communal => (ClassKind::Commoners, false, true),
        Mode::Collapsed => return None,
    };
    r.class(out.0).map(|_| out)
}

/// What money buys there: an income is read net of the region's want, the share of what people
/// need that its market could not supply this year. Thesis: people follow the money wage.
/// Counter (measured at 0.115.0): capital's regions at the hunger ceiling then drew people in,
/// +0.6% a year, because their wages looked good on paper while the stalls stood empty, and
/// every newcomer emptied them further. Synthesis: real wages, as every worker reckons them.
/// Open hands: room in the buildings that the people already here could not fill, as a share of
/// the people. Thesis: room nobody fills (`Region::vacancy`) is work waiting, and it pulls.
/// Counter, measured on the bite check at 0.115: room stands empty for two reasons, a want of
/// hands or a want of buyers, and while the reserve army waits at home the room is empty for
/// want of buyers, not of hands. Read as the first, a new Mine drew wage workers from every
/// neighbour into a region whose own unwaged were still waiting, and its hunger moved 5% where
/// it had moved 14% to 19%. Synthesis: only room past the region's own unwaged pulls; the
/// reserve army at home is hired first (Capital I, ch. 25: capital draws on the surplus
/// population it already has before it sends for more).
fn open_hands(r: &Region) -> f64 {
    let unwaged: f64 = r.classes.iter().filter(|c| c.kind == ClassKind::Unwaged).map(|c| c.share).sum();
    (r.vacancy() - unwaged).max(0.0)
}

fn real(r: &Region, x: f64) -> f64 {
    x * (1.0 - r.market.want).max(0.05)
}

/// What a newcomer of class `k` expects to live on in `r` (None: not received there).
fn hope_there(r: &Region, k: ClassKind) -> Option<f64> {
    let (as_, pool, _) = arrive_as(r, k)?;
    let x = if pool { wage_hope(r) } else { income(r, as_) }?;
    Some(real(r, x))
}

/// What a person of class `k` lives on where they are now.
fn hope_here(r: &Region, k: ClassKind) -> Option<f64> {
    let x = if waged(r.mode) && matches!(k, ClassKind::Proletariat | ClassKind::Unwaged) { wage_hope(r) } else { income(r, k) }?;
    Some(real(r, x))
}

/// How hard class `c` is pushed to leave region `r` (0 to 1), and the main reason.
fn push(r: &Region, k: ClassKind, hunger: f64, land_felt: f64) -> (f64, Why) {
    let wage_class = matches!(k, ClassKind::Proletariat | ClassKind::Unwaged);
    let work = if wage_class && waged(r.mode) {
        1.0 - r.v
    } else if k == ClassKind::Unwaged {
        0.5
    } else {
        0.0
    };
    let load = r.pop / r.capacity.max(1.0);
    let land = if matches!(k, ClassKind::Peasants | ClassKind::Commoners) { (2.0 * (load - 1.0)).max(0.0) * land_felt } else { 0.0 };
    let base = if wage_class { BASE_PUSH } else { 0.0 };
    let total = (hunger + work + land + base).min(1.0);
    let why = if hunger >= work && hunger >= land && hunger > base {
        Why::Hunger
    } else if work >= land && work > base {
        Why::Work
    } else if land > base {
        Why::Land
    } else {
        Why::Wages
    };
    (total, why)
}

impl Sim {
    /// Regions where a war is being fought this year (on either side of a front).
    fn front_regions(&self) -> Vec<bool> {
        let mut on = vec![false; self.regions.len()];
        for w in &self.wars_on {
            for (a, b) in self.fronts(w) {
                on[a] = true;
                on[b] = true;
            }
        }
        on
    }

    /// The gate between two regions for a mover of class `k` (None: refugees), and whether only
    /// those who come to fill open hands may pass (the papers). Within a realm it is open, unless
    /// residence papers hold its peasants and commoners where they are registered (not refugees:
    /// no register holds people under fire); between realms
    /// at war it is shut; across any other border it is what the home realm lets out times what
    /// the other lets in, by their border laws (`border_sides`).
    fn gate(&self, law: &[Option<u8>], i: usize, j: usize, k: Option<ClassKind>) -> (f64, bool) {
        let (p, q) = (self.regions[i].polity, self.regions[j].polity);
        let at = |x: usize| law.get(x).copied().flatten();
        if p == q {
            let held = at(p) == Some(3) && matches!(k, Some(ClassKind::Peasants | ClassKind::Commoners));
            return (if held { 0.0 } else { 1.0 }, false);
        }
        if self.at_war(p, q) {
            return (0.0, false);
        }
        if at(p).is_none() && at(q).is_none() {
            return (OTHER_REALM, false);
        }
        let (out, _) = border_sides(at(p));
        let (inn, _) = border_sides(at(q));
        (out * inn, matches!(at(q), Some(1 | 3)))
    }

    /// The year's movement of people: see the module's notes. Called once a year, at its end.
    pub(crate) fn migrate_year(&mut self) {
        self.moves.clear();
        for r in self.regions.iter_mut() {
            r.came = 0.0;
            r.went = 0.0;
        }
        if !on() {
            return;
        }
        let n = self.regions.len();
        let front = self.front_regions();
        let ex: Vec<f64> = (0..n).map(|i| self.exposed(i)).collect();
        let law: Vec<Option<u8>> = (0..self.polities.len()).map(|p| self.border_law(p)).collect();
        let mut moves: Vec<Move> = vec![];
        for i in 0..n {
            let r = &self.regions[i];
            if r.pop < 40.0 {
                continue;
            }
            let culture = self.world.regions[i].culture;
            let links = &self.links_of[i];
            let enough = r.enough();
            let bound = if r.mode == Mode::Tributary { r.tri.bound.clamp(0.0, 1.0) } else { 0.0 };
            // the lords' laws on land and labour have their say (release 2)
            let lords = r.mode == Mode::Tributary;
            let corvee = if lords && self.law_stands(r.polity, "corvee") { 1.0 - CORVEE_HOLD } else { 1.0 };
            let land_felt = if lords && self.law_stands(r.polity, "commons_charter") { CHARTER_LAND } else { 1.0 };
            // where people can go at all, and how near it is
            let reach = |j: usize, sea: bool, k: Option<ClassKind>| -> (f64, bool) {
                let rj = &self.regions[j];
                if rj.mode == Mode::Collapsed || rj.pop < 1.0 {
                    return (0.0, false);
                }
                let kin = if self.world.regions[j].culture == culture { 1.0 } else { OTHER_CULTURE };
                let dist = if sea { SEA } else { 1.0 };
                let (g, papers) = self.gate(&law, i, j, k);
                (kin * dist * g, papers)
            };
            if front[i] {
                // refugees: every working class, bound or not, to wherever is not burning
                // (and they go where people are not already going hungry)
                // (behind papers, only where there are open hands for them)
                let ways: Vec<(usize, f64)> = links
                    .iter()
                    .filter(|&&(j, _)| !front[j])
                    .map(|&(j, sea)| {
                        let (w, papers) = reach(j, sea, None);
                        let w = if papers && open_hands(&self.regions[j]) <= 0.0 { 0.0 } else { w };
                        (j, w * (1.0 - self.regions[j].deprivation).max(0.1))
                    })
                    .filter(|w| w.1 > 0.0)
                    .collect();
                let total: f64 = ways.iter().map(|w| w.1).sum();
                if total > 0.0 {
                    for c in r.classes.iter().filter(|c| !owning(c.kind)) {
                        let heads = r.pop * c.share * REFUGEES * ex[i];
                        for &(j, w) in &ways {
                            let m = heads * w / total * ex[j];
                            if m > 0.0 {
                                moves.push(Move { from: i, to: j, class: c.kind, n: m, why: Why::War });
                            }
                        }
                    }
                }
                continue;
            }
            let load_here = r.pop / r.capacity.max(1.0);
            let hands_here = open_hands(r);
            for c in &r.classes {
                let k = c.kind;
                let mob = mobility(k) * if k == ClassKind::Peasants { (1.0 - bound) * corvee } else { 1.0 };
                if mob <= 0.0 || c.share <= 0.0 {
                    continue;
                }
                let (p, why) = push(r, k, c.below(enough), land_felt);
                if p <= 0.0 {
                    continue;
                }
                let Some(here) = hope_here(r, k) else { continue };
                let here = here.max(0.05);
                let mut pulls: Vec<(usize, f64)> = vec![];
                for &(j, sea) in links {
                    let (w, papers) = reach(j, sea, Some(k));
                    if w <= 0.0 {
                        continue;
                    }
                    let rj = &self.regions[j];
                    let Some(there) = hope_there(rj, k) else { continue };
                    let Some((_, pool, farms)) = arrive_as(rj, k) else { continue };
                    let gain = ((there.max(0.05) / here).dln() - ROAD).max(0.0);
                    let hands = if pool { (open_hands(rj) - hands_here).max(0.0) } else { 0.0 };
                    let land = if farms { (load_here - rj.pop / rj.capacity.max(1.0)).max(0.0) } else { 0.0 };
                    // behind papers only those who come to fill open hands get in
                    let raw = if papers { hands } else { gain + hands + land };
                    if raw > 0.0 {
                        pulls.push((j, raw * w));
                    }
                }
                let best = pulls.iter().map(|x| x.1).fold(0.0, f64::max);
                let total: f64 = pulls.iter().map(|x| x.1).sum();
                if best <= 0.0 {
                    continue;
                }
                let share = (RATE * p * best).min(CAP) * mob;
                let heads = r.pop * c.share * share * ex[i];
                for (j, w) in pulls {
                    let m = heads * w / total * ex[j];
                    if m > 0.0 {
                        moves.push(Move { from: i, to: j, class: k, n: m, why });
                    }
                }
            }
        }
        // Write: people, the wage pools' employment, the bound villages.
        let mut out = vec![0.0; n];
        let mut into = vec![0.0; n];
        let mut pool_out = vec![0.0; n];
        let mut pool_in = vec![0.0; n];
        let mut fled = vec![0.0; n];
        for m in &moves {
            out[m.from] += m.n;
            into[m.to] += m.n;
            if waged(self.regions[m.from].mode) && matches!(m.class, ClassKind::Proletariat | ClassKind::Unwaged) {
                pool_out[m.from] += m.n;
            }
            if arrive_as(&self.regions[m.to], m.class).map(|a| a.1).unwrap_or(false) {
                pool_in[m.to] += m.n;
            }
            if m.class == ClassKind::Peasants && self.regions[m.from].mode == Mode::Tributary {
                fled[m.from] += m.n;
            }
        }
        for i in 0..n {
            if out[i] == 0.0 && into[i] == 0.0 {
                continue;
            }
            let r = &mut self.regions[i];
            if waged(r.mode) && (pool_out[i] > 0.0 || pool_in[i] > 0.0) {
                let pool_share: f64 = r.classes.iter().filter(|c| matches!(c.kind, ClassKind::Proletariat | ClassKind::Unwaged)).map(|c| c.share).sum();
                let hands = r.pop * pool_share;
                if hands > 1.0 {
                    let employed = r.v * hands;
                    // the unwaged go first; only past them do hands leave work
                    let left_work = (pool_out[i] - (hands - employed)).max(0.0);
                    let after = (hands - pool_out[i] + pool_in[i]).max(1.0);
                    r.v = ((employed - left_work).max(0.0) / after).clamp(0.45, 0.995);
                }
            }
            if fled[i] > 0.0 {
                let peasants = r.class(ClassKind::Peasants).map(|c| r.classes[c].share * r.pop).unwrap_or(0.0);
                let lords_org = r.class(ClassKind::Lords).map(|c| r.classes[c].org).unwrap_or(0.0);
                if peasants > 0.0 {
                    r.tri.bound = (r.tri.bound + BIND_ON_FLIGHT * fled[i] / peasants * lords_org).min(1.0);
                }
            }
            r.went = out[i];
            r.came = into[i];
            r.pop = (r.pop - out[i] + into[i]).max(20.0);
        }
        self.moves = moves;
    }

    /// The year's largest flows join the legends (item 418, release 3).
    ///
    /// Thesis: a people on the road is history, and the legends are where the page keeps it.
    /// Counter: people move every year in every world, and a legend for each flow would bury
    /// the strikes and the wars under a list of carts. Synthesis: one line a year at most, for
    /// the world's largest flow from one region to another (its classes summed), where it took
    /// at least LEGEND_SHARE of the region it left and was not told in the last LEGEND_GAP years. A record only: nothing in the engine reads it.
    pub(crate) fn migration_legends(&mut self, year: i32) {
        if self.moves.is_empty() {
            return;
        }
        // (from, to, war) summed over the classes, in the order the flows were found
        let mut flows: Vec<(usize, usize, bool, f64, Why, f64)> = vec![];
        for m in &self.moves {
            let war = m.why == Why::War;
            match flows.iter_mut().find(|f| f.0 == m.from && f.1 == m.to && f.2 == war) {
                Some(f) => {
                    f.3 += m.n;
                    if m.n > f.5 {
                        f.4 = m.why;
                        f.5 = m.n;
                    }
                }
                None => flows.push((m.from, m.to, war, m.n, m.why, m.n)),
            }
        }
        let big = |f: &&(usize, usize, bool, f64, Why, f64)| f.3 >= LEGEND_SHARE * (self.regions[f.0].pop + self.regions[f.0].went) && f.3 >= LEGEND_MIN;
        let most = |a: &&(usize, usize, bool, f64, Why, f64), b: &&(usize, usize, bool, f64, Why, f64)| a.3.partial_cmp(&b.3).unwrap_or(std::cmp::Ordering::Equal);
        // one line a year, and none for a flow told in the last LEGEND_GAP years (a war's
        // flight runs year after year down the same road: the first year is the news)
        let Some((from, to, war, n, why, _)) = flows.iter().filter(big).max_by(most).copied() else { return };
        let b = self.regions[to].name.clone();
        let told = self.events.iter().rev().take_while(|e| e.year > year - LEGEND_GAP).any(|e| e.kind == crate::society::EventKind::Migration && e.region == Some(from) && e.text.contains(&b));
        if told {
            return;
        }
        {
            let a = self.regions[from].name.clone();
            let abroad = self.regions[from].polity != self.regions[to].polity;
            let n = (n / 10.0).round() * 10.0;
            let text = if war {
                format!("Year {}: {} people fled the fighting in {} for {}{}.", year, n as i64, a, b, if abroad { ", over the border" } else { "" })
            } else {
                let cause = match why {
                    Why::Hunger => "hunger drove them out",
                    Why::Work => "there was no work at home",
                    Why::Land => "the land at home was full",
                    Why::Wages => "the wages were better there",
                    Why::War => "the war drove them out",
                };
                format!("Year {}: {} people left {} for {}{}: {}.", year, n as i64, a, b, if abroad { ", over the border" } else { "" }, cause)
            };
            self.event(year, Some(from), crate::society::EventKind::Migration, text, vec![]);
        }
    }

    /// Turn the newcomers back (Arrivals at the gates, item 418, release 2): a `share` of those
    /// who came into region `i` from another realm in the last year are sent back where they
    /// came from. People are conserved; the wage pool they joined loses them as it gained them.
    pub(crate) fn turn_back(&mut self, i: usize, share: f64) {
        let p = self.regions[i].polity;
        let back: Vec<(usize, f64)> = self.moves.iter().filter(|m| m.to == i && self.regions[m.from].polity != p).map(|m| (m.from, m.n * share.clamp(0.0, 1.0))).collect();
        for (from, n) in back {
            let n = n.min(self.regions[i].pop - 20.0).max(0.0);
            self.regions[i].pop -= n;
            self.regions[i].came = (self.regions[i].came - n).max(0.0);
            self.regions[from].pop += n;
        }
    }
}
