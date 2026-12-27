//! Customs by good (item 715, the world market's engine layer; Ghosthermes approved the design
//! on 26 Dec 2026).
//!
//! Thesis (Victoria 3): tariffs and subventions are set good by good, and the trade law caps
//! how far they go. Counter: eight goods times two directions is a form to fill in, and a duty
//! with no class behind it is only a number. Synthesis: one setting for each good, five steps on
//! one axis, from a double bounty on what leaves to a double duty on what comes in, because a
//! realm seldom wants both for one good. The trade law says which steps are open: Protectionism
//! the duties, Mercantilism the duties and the bounties, every other law and custom none. A law
//! starts with the full duty on every good, which is what it meant before this; the choice is
//! which trades to let go. Whoever owns the sheltered works gains by a duty and whoever buys
//! the good pays for it, and both remember it when the law is fought over.
//!
//! A light duty is the one that pays: it lets twice as much in and takes the same cut of it. A
//! full one shelters. The old quarrel between the treasury's tariff and the works' tariff is
//! that choice.
//!
//! `STRATA_TARIFFS=off` (native only), or `customs_by_good = 0` on the balance sheet: one
//! setting for all eight goods, as before.
use crate::balance::sheet;
use crate::goods::N;
use crate::history::Sim;
use crate::owners::{CAPITAL, N_OWNERS};
use crate::society::{ClassKind, Mode};

/// The steps, -2 to 2, as the page names them.
pub const STEPS: [&str; 5] = ["Double bounty", "Bounty", "Leave", "Duty", "Double duty"];
/// The step a law starts every good on.
pub const FULL: i8 = 2;
/// How much more another good must bring in before a ruler moves the duty to it.
const SWITCH: f64 = 1.5;

/// What a realm's customs house does to each good this month, and who feels it.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Customs {
    /// The step in force on each good: 0 wherever no law keeps a customs house.
    pub set: [i8; N],
    /// The share of what each kind of owner holds that stands behind a duty.
    pub held: [f64; N_OWNERS],
    /// How much of the basket pays a duty, 0 to 1.
    pub dear: f64,
    /// The goods an agreement has opened to a cheaper maker (`accords.rs`), a bit each, and the
    /// share of what each kind of owner holds that makes them.
    pub exposed: u8,
    pub rivalled: [f64; N_OWNERS],
}

pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_TARIFFS").map(|x| x != "off").unwrap_or(true) && sheet().customs_by_good > 0.0)
}

/// The steps a trade law opens, lowest and highest.
pub fn range(law: Option<u8>) -> (i8, i8) {
    match law {
        Some(1) => (0, 2),
        Some(3) => (-2, 2),
        _ => (0, 0),
    }
}

/// How much of a good a duty lets through.
pub fn lets_in(step: i8) -> f64 {
    match step {
        2 => crate::goods::TARIFF_OPEN,
        1 => sheet().duty_lets_in,
        _ => 1.0,
    }
}

/// How far a duty shelters the works that make the good: 1 in full.
pub fn shelters(step: i8) -> f64 {
    match step {
        2 => 1.0,
        1 => 0.5,
        _ => 0.0,
    }
}

/// How much more of a good a bounty carries out, and what of its value the treasury pays.
pub fn bounty(step: i8) -> (f64, f64) {
    let b = sheet();
    match step {
        -1 => (1.0 + 0.5 * b.bounty_widens, 0.5 * b.bounty_pays),
        -2 => (1.0 + b.bounty_widens, b.bounty_pays),
        _ => (1.0, 0.0),
    }
}

impl Sim {
    /// Set the player's customs step for good `g`. False where the law in force does not open it.
    pub fn set_customs(&mut self, g: usize, step: i32) -> bool {
        let Some(p) = self.player_polity() else { return false };
        let modes: Vec<Mode> = (0..self.polities.len()).map(|p| if self.polities[p].alive { self.polity_mode(p) } else { Mode::Collapsed }).collect();
        let (lo, hi) = range(self.trade_policy(p, &modes));
        match self.seat.as_mut() {
            Some(s) if on() && !s.over && g < N && lo < hi && (lo as i32..=hi as i32).contains(&step) => {
                s.customs[g] = Some(step as i8);
                true
            }
            _ => false,
        }
    }

    /// The steps in force in realm `p` under trade law `law`: the player's own, or the ruler's
    /// habit: the full duty on what the realm imports most, and the rest left alone. (Capital
    /// wants every door open and keeps no customs by custom; where its classes have carried a
    /// trade law all the same, the law is kept, by the same habit.)
    pub(crate) fn customs_of(&self, p: usize, law: Option<u8>) -> [i8; N] {
        let (lo, hi) = range(law);
        if lo == hi {
            return [0; N];
        }
        if let Some(s) = self.seat.as_ref().filter(|s| self.regions[s.region].polity == p) {
            return s.customs.map(|x| x.unwrap_or(FULL).clamp(lo, hi));
        }
        let mut set = [0; N];
        let x = &self.polities[p].purse;
        // (what would come in with no duty on it, so that a duty does not argue against itself)
        let want = |g: usize| x.came[g] / lets_in(x.customs[g]);
        let top = (0..N).fold(None, |b: Option<usize>, g| if want(g) > b.map_or(1e-9, want) { Some(g) } else { b });
        let now = (0..N).find(|&g| x.customs[g] > 0);
        let g = match (now, top) {
            (Some(n), Some(t)) if want(t) < SWITCH * want(n) => Some(n),
            (_, Some(t)) => Some(t),
            (n, None) => n,
        };
        if let Some(g) = g {
            set[g] = FULL;
        }
        set
    }

    /// What the customs steps push realm `p` to make more of, as strengths of the state's hand
    /// (`goods::PUSH`).
    ///
    /// Thesis: a duty shelters what it is laid on, so eight duties shelter eight trades. Counter:
    /// each trade buys from the others, and a duty on everything raises what every works pays
    /// for its ore and fuel and bread as much as what it sells for; no trade gains on another,
    /// and no hand has a reason to move. Synthesis: what draws hands is how far a good's duty
    /// stands above the realm's usual one. The blanket law shelters the works and steers
    /// nothing; one duty among open doors steers. And only as far as there is a trade to keep
    /// out, in full where a quarter of what is used would come from abroad (as `SHELTER_DEAR`).
    /// A bounty draws hands the same way, as far as the good is sold abroad.
    pub(crate) fn customs_drive(&self, p: usize, set: [i8; N], broke: bool) -> [f64; N] {
        let (mut used, mut made, mut hands, mut all) = ([0.0; N], [0.0; N], [0.0; N], 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            let m = &r.market;
            for g in 0..N {
                used[g] += m.demand[g] * m.price[g] * crate::goods::CALLS as f64;
                made[g] += m.supply[g] * m.price[g] * crate::goods::CALLS as f64;
                hands[g] += m.alloc[g] * r.pop;
            }
            all += r.pop;
        }
        let usual = (0..N).map(|g| hands[g] * shelters(set[g])).sum::<f64>() / all.max(1.0);
        let x = &self.polities[p].purse;
        let b = sheet();
        std::array::from_fn(|g| {
            let share = |v: f64, of: f64| (4.0 * v / of.max(1e-6)).min(1.0);
            if set[g] > 0 {
                b.duty_draws * (shelters(set[g]) - usual).max(0.0) * share(x.came[g] / lets_in(x.customs[g]), used[g])
            } else if set[g] < 0 && !broke {
                b.bounty_draws * -0.5 * set[g] as f64 * share(x.went[g], made[g])
            } else {
                0.0
            }
        })
    }

    /// Who stands behind the duties realm `p` keeps, and how dear they make its basket.
    pub(crate) fn customs_felt(&self, p: usize, set: [i8; N]) -> Customs {
        let mut c = Customs { set, ..Default::default() };
        if !self.accords.is_empty() {
            c.exposed = self.laid_open(p);
        }
        if c.exposed == 0 && set.iter().all(|s| *s <= 0) {
            return c;
        }
        let mut rival = [0.0; N_OWNERS];
        let (mut all, mut behind) = ([0.0; N_OWNERS], [0.0; N_OWNERS]);
        let (mut dear, mut pop) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            for g in 0..N {
                let lv = r.levels(g);
                for k in 0..N_OWNERS {
                    let x = r.owners[g][k] * lv;
                    all[k] += x;
                    behind[k] += x * shelters(set[g]);
                    if c.exposed & (1 << g) != 0 {
                        rival[k] += x;
                    }
                }
            }
            dear += r.pop * (4.0 * r.abroad_need(&set.map(shelters))).min(1.0);
            pop += r.pop;
        }
        c.held = std::array::from_fn(|k| if all[k] > 1e-9 { behind[k] / all[k] } else { 0.0 });
        c.rivalled = std::array::from_fn(|k| if all[k] > 1e-9 { rival[k] / all[k] } else { 0.0 });
        c.dear = if pop > 0.0 { dear / pop } else { 0.0 };
        c
    }

    /// How the duties in force in realm `p` move class `kind` on a trade law: owners by how much
    /// of what they hold is sheltered, or laid open by an agreement, everyone else against, by what the duties cost at the
    /// stalls. The sign is for a law that keeps the duties.
    pub fn customs_side(&self, p: usize, mode: Mode, kind: ClassKind) -> f64 {
        let Some(c) = self.customs.get(p).filter(|c| c.exposed != 0 || c.set.iter().any(|s| *s > 0)) else { return 0.0 };
        let side = match (0..N_OWNERS).find(|&k| crate::owners::holder(mode, k) == Some(kind)) {
            Some(k) => (c.held[k] + c.rivalled[k]).min(1.0),
            None => -c.dear,
        };
        sheet().customs_side * side
    }
}

impl crate::history::Region {
    /// The share of a household's basket here that comes from abroad, each good counted by `w`.
    pub(crate) fn abroad_need(&self, w: &[f64; N]) -> f64 {
        let m = &self.market;
        crate::goods::needs(crate::goods::heat(self)).iter().map(|(g, need)| need * (m.abroad[*g].max(0.0) / m.demand[*g].max(1e-6)).min(1.0) * w[*g]).sum::<f64>() / crate::goods::BASKET
    }

    /// What the duties on each good add to its owners' weight here (`Sim::clout_weighed`): the
    /// share of the buildings each kind of owner holds, counted by the shelter on each. Capital
    /// held from abroad gives no class here its weight. A good laid open by an agreement takes
    /// as much as a full duty gives.
    pub(crate) fn sheltered_by_owner(&self, set: &[i8; N], exposed: u8) -> [f64; N_OWNERS] {
        let all: f64 = (0..N).map(|g| self.levels(g)).sum();
        if all <= 0.0 || !self.counted {
            return [0.0; N_OWNERS];
        }
        std::array::from_fn(|k| {
            (0..N)
                .map(|g| {
                    let home = if k == CAPITAL { 1.0 - self.abroad.iter().map(|a| a.1[g]).sum::<f64>().min(1.0) } else { 1.0 };
                    self.owners[g][k] * home * self.levels(g) * (shelters(set[g]) - if exposed & (1 << g) != 0 { 1.0 } else { 0.0 })
                })
                .sum::<f64>()
                / all
        })
    }
}
