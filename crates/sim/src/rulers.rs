//! Rulers: what the realms nobody plays do with what they take.
//!
//! Thesis (0.12 to 0.26): only the player keeps a treasury. Every other realm builds its works
//! "out of its own surplus", for nothing, and orders no building past the usual pace.
//! Counter: then the player is the only ruler in the world who has to choose, and the only one
//! who can change what a realm makes. A realm next door never grows a town or a plant of its
//! own, so nothing it does can be read off the map, traded with, envied or taken.
//! Synthesis (Victoria 3's rulers, who run the same economy the player does): every realm
//! keeps a treasury fed by the same take the player's is, pays for its works out of it, and
//! orders buildings from it by a plain habit: build what the realm is short of, lean toward
//! what its order has always wanted, and keep a reserve. No ruler here is clever. The point
//! is that the same money buys the same things at the same prices on both sides of a border.
//!
//! 0.32: every ruler also lays the player's hand on goods, at the player's price
//! (`Sim::ruler_hand`; item 238).
//!
//! 0.33: every ruler fights its wars by the player's rule and pays for them from this purse
//! (`war.rs`; item 28), and every realm, hers too, keeps its infamy here.
//!
//! Still the player's alone: levers, laws, acts, and answers to causes with odds.
//! (Item 291, second half, in slices.)

use crate::goods::{ARMS, GRAIN, MONTHS, N, TOOLS};
use crate::history::Sim;
use crate::plant::{Site, DEFS, SITES};
use crate::society::Mode;

/// A realm's treasury and its building sites, in the player's own units: thousandths of the
/// capital region's yearly output.
#[derive(Clone, Debug, Default)]
pub struct Purse {
    pub treasury: f64,
    /// Reckoned this year so far, and what of it has been paid in day by day.
    pub earned: f64,
    pub paid: f64,
    /// What a month brings in, at last year's pace.
    pub rate: f64,
    /// Buildings on order, worked `SITES` at a time, as the player's are.
    pub sites: Vec<Site>,
    /// Levels raised since the realm was founded.
    pub raised: u32,
    /// What the ruler has set aside for building and not yet committed (see `BUILD_SHARE`).
    pub fund: f64,
    /// The ruler's hand on each good, as the player's is (`Seat::hand`): -2 a hard levy to
    /// +2 a heavy subsidy. Set each month by habit (see `Sim::ruler_hand`).
    pub hand: [i8; N],
    /// Years of war the realm has not yet slept off, as `Seat::weary` is the player's.
    pub weary: f64,
    /// The customs steps in force (`customs.rs`, item 715), and the value of each good that came
    /// in over this realm's borders and went out, a year at the pace of the last twelve months.
    pub customs: [i8; N],
    pub came: [f64; N],
    pub went: [f64; N],
    /// Realms a peace was made with, and the first year war may be declared on them again.
    pub truce: std::collections::BTreeMap<usize, i32>,
    /// Infamy, after Victoria 3: one for every province taken by war, fading with the years
    /// (`war::FADES`). The player's realm keeps its own here too. See `war::LEAGUE_AT`.
    pub infamy: f64,
    /// The realm this one is a subject of, if any (0.41, `war::SUBJECT_TRIBUTE`). Read it
    /// through `Sim::overlord_of`, which knows whether that realm still stands.
    pub overlord: Option<usize>,
    /// The war levers (war slice W4): call-up and who pays, -2..2, 0 steady (`war::CALLUP`,
    /// `war::PAYS`). The player's realm keeps hers here too.
    pub call: i8,
    pub pays: i8,
    /// Each kind of owner's investment pool in this realm (item 302, `owners::POOL`), in the
    /// same units as the treasury, and what each put in last year and this year so far.
    pub pools: [f64; crate::owners::N_OWNERS],
    pub pooled: [f64; crate::owners::N_OWNERS],
    pub pooling: [f64; crate::owners::N_OWNERS],
    /// What the owners have on order with their own money: theirs when it stands.
    pub private: Vec<Site>,
    /// Building levels the owners have raised here out of their pools.
    pub owners_raised: u32,
    /// Buildings this realm has sold to the owners' pools, and bought out of private hands
    /// (item 303, `owners::sell_off`, `owners::buy_out`).
    pub sold: u32,
    pub taken: u32,
    /// What it had in hand the last time it declared a war (the rule is read that day).
    pub declared_with: f64,
    /// Years its credit stays shut after a default, and how often it defaulted (`debt.rs`).
    pub shut: i32,
    pub defaults: u32,
    /// Years left of the panic a bank run leaves behind (`debt::PANIC_YEARS`): while it lasts,
    /// capital reads the bank laws as the works that were called in do.
    pub panic: i32,
    /// The laws in force in this realm while nobody plays it, and the bill on its table
    /// (item 305 slice 4: other realms pass laws by the player's rules, `laws::realm_laws_year`).
    pub enacted: Vec<usize>,
    pub bill: Option<crate::laws::Bill>,
    /// The year its rulers may table another bill after one was defeated.
    pub bill_after: i32,
    /// Export of capital (item 40, `abroad.rs`). What the engine finds this year's accumulation
    /// cannot place at home, in treasury units: added to region by region in `produce`
    /// (`Sim::export_income`), taken into `export_fund` and set back to nothing at the year's end.
    pub surplus_capital: f64,
    /// What is waiting to be placed abroad, and a running mean of what came in a year.
    pub export_fund: f64,
    pub export_mean: f64,
    /// Buildings its capital has on order abroad, and the levels it has raised there.
    pub abroad_sites: Vec<Site>,
    pub abroad_raised: u32,
    /// Realms that seized what its capital held there, and the year they did.
    pub seized_by: std::collections::BTreeMap<usize, i32>,
}

impl Purse {
    /// What a realm has in hand on the day it is founded: what a player finds on taking a seat.
    pub fn founded() -> Purse {
        Purse { treasury: START, ..Default::default() }
    }
}

/// A new realm's treasury, the same as a new hand's (`Sim::take_seat`).
pub const START: f64 = 100.0;

/// What a ruler keeps in hand before ordering anything: a season's income. (Thesis: spend
/// what comes in. Counter: a site that stops for want of pay has cost money and built
/// nothing. Synthesis: order only what can be paid for to the end, with a reserve over.)
pub const RESERVE_MONTHS: f64 = 3.0;
/// The share of a year's income a ruler nobody plays sets aside for building (Victoria 3's
/// construction budget). Thesis: let them spend what they have. Counter, measured: these
/// treasuries pay for no army, no pension and no act, so they sit at 600 to 900 and every
/// realm is built out in two generations, whatever a level costs. Synthesis: until other
/// rulers carry the player's other costs, they build out of a fixed share of what comes in,
/// about a thirtieth: a level every few years, so that a realm nobody plays stands a tenth
/// past the usual by year 160 and a quarter by year 300. A stand-in, and labelled so.
pub const BUILD_SHARE: f64 = 0.03;
/// The building fund never holds more than this many years of its share.
pub const FUND_YEARS: f64 = 5.0;
/// How short or dear a good must be before a ruler builds for it (see `Sim::rulers_year`).
pub const WANT: f64 = 0.12;
/// What an order's own taste adds to that reckoning for the good it has always pushed.
pub const TASTE: f64 = 0.10;

/// (switches while the slice is tuned, native runs only: rulers order nothing, works cost nothing)
/// The surplus layer's tension at which rulers nobody plays step the pace and the wage
/// pressure up a setting, and the tension under which they step them back.
pub const PRESS_AT: f64 = 1.0;
pub const EASE_AT: f64 = 1.0;
/// Do a law's floors on a lever hold rulers nobody plays, as its ceilings do? Off: measured on
/// eight worlds, Free trade in labour's floor on wage pressure alone kept nine capitalist
/// regions in ten under pressure and tripled tools a head. It waits for the calibration pass
/// (`STRATA_FLOORS=on` to measure).
pub fn floors_on() -> bool {
    std::env::var("STRATA_FLOORS").map(|v| v == "on").unwrap_or(false)
}
/// Do rulers nobody plays use the pace of work and wage pressure each year? Built and tested,
/// and OFF until the calibration pass that re-pins the unplayed world (`STRATA_PRESS=on` to
/// measure, `cargo run --release --example press`). Measured on eight worlds, years 60 to 200:
/// pressing in 19 capitalist region-years in 100, at a mean pace of 1.02 and wage pressure of
/// 0.05, they dodge most profit-squeeze crises (7.2 a century down to 1.8), so profit's share
/// goes from 0.23 to 0.34 and tools a head from 29 to 79. The answer works too well without a
/// cost that comes due: that cost is the calibration pass's to find.
pub fn press_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_PRESS").map(|v| v == "on").unwrap_or(false))
}

pub fn builds() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_RULERS_IDLE").is_err())
}
pub fn share() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_SHARE").ok().and_then(|x| x.parse().ok()).unwrap_or(BUILD_SHARE))
}
/// (`STRATA_HANDS=off`, native only: other rulers push one favoured good for nothing, as before 0.32)
pub fn hands() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_HANDS").map(|x| x != "off").unwrap_or(true))
}
pub fn paid() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_WORKS_FREE").is_err())
}

impl Sim {
    /// Is polity `p` the player's while she sits? Its ruler is then the player.
    pub(crate) fn played(&self, p: usize) -> bool {
        self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity) == Some(p)
    }

    /// Income to a realm's treasury from region `i`, by the rule the player's follows.
    pub(crate) fn purse_income(&mut self, i: usize, inflow: f64) {
        let p = self.regions[i].polity;
        let base = self.regions[self.polities[p].capital_region].output.max(1.0);
        self.polities[p].purse.earned += 1000.0 * inflow / base;
    }

    /// What owner `k` puts into its investment pool in realm `p` (item 302), in that realm's
    /// treasury units. The pool is kept where the owner is at home, which is today always the
    /// realm the region belongs to; a share held from abroad (foreign investment, the
    /// expansions) credits its home realm here instead.
    pub(crate) fn pool_income(&mut self, p: usize, k: usize, amount: f64) {
        let base = self.regions[self.polities[p].capital_region].output.max(1.0);
        let x = &mut self.polities[p].purse;
        x.pools[k] += 1000.0 * amount / base;
        x.pooling[k] += 1000.0 * amount / base;
    }

    /// The owners' year (item 302, Victoria 3's private construction): each kind of owner with
    /// a pool orders one level at a time, `SITES` at most on order, of whatever its realm is
    /// short of or pays dear for, where the order in force lets it own; the estates only on
    /// the land (farms, fuel works, mines). Paid for out of the pool when ordered. In every
    /// realm, the player's too: the owners in her realm build as they do everywhere else.
    /// An owner the order no longer suffers loses its pool with its buildings.
    pub(crate) fn pools_year(&mut self) {
        use crate::owners::{may_own, N_OWNERS, STATE};
        let k = crate::plant::price();
        let bars = self.bars();
        let crown = self.crown_only();
        for p in 0..self.polities.len() {
            if !self.polities[p].alive {
                continue;
            }
            let mode = self.regions[self.polities[p].capital_region].mode;
            {
                let regions = &self.regions;
                let x = &mut self.polities[p].purse;
                x.private.retain(|s| regions[s.region].polity == p && regions[s.region].counted && may_own(regions[s.region].mode, s.owner) && regions[s.region].mode != Mode::Collapsed);
                x.pooled = x.pooling;
                x.pooling = [0.0; N_OWNERS];
                // (a pool holds at most `FUND_YEARS` of what was put in last year: what owners
                // find nothing to build with is eaten after all)
                for o in 0..N_OWNERS {
                    x.pools[o] = x.pools[o].min(FUND_YEARS * x.pooled[o]);
                }
                for o in 0..N_OWNERS {
                    if !may_own(mode, o) {
                        x.pools[o] = 0.0;
                    }
                }
            }
            if mode == Mode::Collapsed {
                continue;
            }
            for o in (0..N_OWNERS).filter(|&o| o != STATE) {
                let x = &self.polities[p].purse;
                if x.pools[o] <= 0.0 || x.private.iter().filter(|s| s.owner == o).count() >= SITES {
                    continue;
                }
                let mut best: Option<(f64, usize, usize)> = None;
                for i in (0..self.regions.len()).filter(|&i| self.regions[i].polity == p) {
                    let r = &self.regions[i];
                    if !r.counted || !self.may_own_at(i, o) {
                        continue;
                    }
                    for g in 0..N {
                        if o == crate::owners::LANDED && !crate::triangles::LAND_GOODS.contains(&g) {
                            continue;
                        }
                        if r.housed(g) >= 0.98 || r.full(g) || (bars[i] | crown[i]) & (1 << g) != 0 || x.private.iter().any(|s| s.region == i && s.good == g) {
                            continue;
                        }
                        let m = &r.market;
                        let want = m.shortage[g] + 0.5 * (m.price[g] - 1.0).max(0.0);
                        if want >= WANT && best.map(|b| want > b.0).unwrap_or(true) {
                            best = Some((want, i, g));
                        }
                    }
                }
                let Some((_, i, g)) = best else { continue };
                let price = k * DEFS[g].cost * DEFS[g].months;
                let x = &mut self.polities[p].purse;
                if x.pools[o] >= price {
                    x.pools[o] -= price;
                    x.private.push(Site { region: i, good: g, owner: o, done: 0.0 });
                }
            }
        }
    }

    /// The treasuries' day, as `seat_day` is the player's: paid by the day at last year's
    /// pace, settled when the year closes, and leaking above the same reserve.
    pub(crate) fn purse_day(&mut self, closing: bool) {
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || self.played(p) {
                continue;
            }
            let lords = self.regions[self.polities[p].capital_region].mode == Mode::Tributary;
            let x = &mut self.polities[p].purse;
            let daily = x.rate / crate::goods::DAYS as f64;
            x.treasury += daily;
            x.paid += daily;
            if closing {
                x.treasury += x.earned - x.paid;
                if x.treasury > Sim::HOARD && !lords {
                    let over = x.treasury - Sim::HOARD;
                    x.treasury -= over * ((1.0 + over / Sim::DEEP) / 12.0).min(0.5);
                }
                // (a treasury may run into debt as far as its credit, `debt.rs`)
                x.treasury = x.treasury.max(-x.credit());
                x.fund = (x.fund + share() * x.earned).min(FUND_YEARS * share() * x.earned.max(0.0)).max(0.0);
                x.rate = x.earned / MONTHS as f64;
                x.earned = 0.0;
                x.paid = 0.0;
            }
        }
    }

    /// A ruler's hand on goods, by habit (item 238; the third slice of item 291).
    ///
    /// Thesis (to 0.31): a ruler nobody plays names one favoured good and pushes it for
    /// nothing, while the player's subsidy does exactly as much and is paid for by the month.
    /// Counter: then the one lever both sides hold is free on one side of every border, and
    /// a realm with an empty treasury arms itself as well as one with a full one.
    /// Synthesis: the favoured good is a subsidy at the first step, on the player's terms
    /// and at the player's price, and it lapses when the treasury is empty. A ruler with
    /// under a season's income in hand lets it lapse sooner and lays a levy on whatever the
    /// realm has most of (the cheapest good that is not bread), as a new hand short of
    /// money would. No ruler pushes harder for being rich: until these treasuries carry an
    /// army, pensions and acts they would all sit at the heavy subsidy, so that waits.
    pub(crate) fn ruler_hand(&self, p: usize, mode: Mode, hungry: bool) -> [i8; N] {
        let mut hand = [0i8; N];
        if !self.polities[p].alive || mode == Mode::Collapsed {
            return hand;
        }
        let x = &self.polities[p].purse;
        if x.treasury < RESERVE_MONTHS * x.rate.max(0.0) {
            let price = |g: usize| self.regions.iter().filter(|r| r.polity == p).map(|r| r.market.price[g]).fold(f64::INFINITY, f64::min);
            if let Some(g) = (0..N).filter(|&g| g != GRAIN && price(g).is_finite()).min_by(|&a, &b| price(a).partial_cmp(&price(b)).unwrap().then(a.cmp(&b))) {
                hand[g] = -1;
            }
        } else if let Some(g) = crate::goods::rulers_priority(mode, hungry) {
            hand[g] = 1;
        }
        hand
    }

    /// Once a year the rulers nobody plays answer a falling rate of profit as a player may
    /// (item 512, slice 3; rule 291): where profit stands past `PRESS_AT` of the way to its floor they step
    /// the pace of work and wage pressure up one setting, and where it has recovered to
    /// `EASE_AT` they step both back toward rest. The laws in force bind them as they bind her.
    pub(crate) fn rulers_press(&mut self) {
        if press_on() {
            self.rulers_press_step();
        }
    }
    /// One year of it, whatever the switch says.
    pub fn rulers_press_step(&mut self) {
        let defs = crate::player::levers(Mode::Capitalist);
        let (wage, pace) = (&defs[0], &defs[3]);
        for i in 0..self.regions.len() {
            let p = self.regions[i].polity;
            if self.regions[i].mode != Mode::Capitalist || !self.polities[p].alive || self.played(p) {
                continue;
            }
            let bound = |d: &crate::player::LeverDef| {
                let (mut lo, mut hi) = (d.lo, d.hi);
                for &l in &self.polities[p].purse.enacted {
                    for b in crate::laws::laws()[l].binds.iter().filter(|b| b.lever == d.name) {
                        if b.max {
                            hi = hi.min(b.value).max(lo);
                        } else if floors_on() {
                            lo = lo.max(b.value).min(hi);
                        }
                    }
                }
                (lo, hi)
            };
            let ((w_lo, w_hi), (p_lo, p_hi)) = (bound(wage), bound(pace));
            // (the profit side of the surplus layer: a wage their own pressure has pushed
            // under the cost of living is no reason to press harder)
            let t = crate::triangles::profit_squeeze(&self.regions[i]);
            let step = if t >= PRESS_AT { 1.0 } else if t < EASE_AT { -1.0 } else { 0.0 };
            let r = &mut self.regions[i];
            // (easing stops at rest: the usual pace, no pressure on the wage)
            // (a setting of the pace is half the way from rest to the top, as the player's buttons
            // have it: how far under rest the lever goes is no part of it)
            let (w_step, p_step) = ((wage.hi - wage.lo) / 4.0, (pace.hi - pace.default) / 2.0);
            let w = if step > 0.0 { r.squeeze + w_step } else if step < 0.0 { (r.squeeze - w_step).max(wage.default) } else { r.squeeze };
            let q = if step > 0.0 { r.pace + p_step } else if step < 0.0 { (r.pace - p_step).max(pace.default.min(r.pace)) } else { r.pace };
            r.squeeze = w.clamp(w_lo, w_hi);
            r.set_pace(q.clamp(p_lo, p_hi));
        }
    }

    /// Once a year every ruler nobody plays looks at what the realm is short of and, with the
    /// money in hand to see it through, orders one building.
    pub(crate) fn rulers_year(&mut self, _year: i32) {
        if !builds() {
            return;
        }
        let bars = self.bars();
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || self.played(p) {
                continue;
            }
            // a site goes with the ground it stands on
            let regions = &self.regions;
            self.polities[p].purse.sites.retain(|x| regions[x.region].polity == p && regions[x.region].mode != Mode::Collapsed);
            let holds = self.regions.iter().filter(|r| r.polity == p).count();
            if self.polities[p].purse.sites.len() >= crate::plant::sites_for(holds) {
                continue;
            }
            let mode = self.regions[self.polities[p].capital_region].mode;
            if mode == Mode::Collapsed {
                continue;
            }
            let realm: Vec<usize> = (0..self.regions.len()).filter(|&i| self.regions[i].polity == p && self.regions[i].mode == mode).collect();
            let hungry = realm.iter().any(|&i| self.regions[i].deprivation > 0.3);
            let taste = crate::goods::rulers_priority(mode, hungry);
            let mut best: Option<(f64, usize, usize)> = None;
            for &i in &realm {
                let r = &self.regions[i];
                for g in 0..N {
                    // nothing more to house, one already on order here, or a law that bars it
                    if r.housed(g) >= 0.98 || r.full(g) || bars[i] & (1 << g) != 0 || self.polities[p].purse.sites.iter().any(|x| x.region == i && x.good == g) {
                        continue;
                    }
                    let m = &r.market;
                    let mut want = m.shortage[g] + 0.5 * (m.price[g] - 1.0).max(0.0);
                    if taste == Some(g) {
                        want += TASTE;
                    }
                    // (bread first where people go short, whoever rules)
                    if g == GRAIN && r.deprivation > 0.3 {
                        want += TASTE;
                    }
                    if want >= WANT && best.map(|b| want > b.0).unwrap_or(true) {
                        best = Some((want, i, g));
                    }
                }
            }
            let Some((_, i, g)) = best else { continue };
            let d = &DEFS[g];
            let k = crate::plant::price();
            let to = self.builds_for(i);
            let x = &mut self.polities[p].purse;
            let owed: f64 = x.sites.iter().map(|s| k * DEFS[s.good].cost * (DEFS[s.good].months - s.done).max(0.0)).sum();
            let price = k * d.cost * d.months;
            if x.fund >= price && x.treasury >= owed + price + RESERVE_MONTHS * x.rate.max(0.0) {
                x.fund -= price;
                x.sites.push(Site { region: i, good: g, owner: to, done: 0.0 });
            }
        }
        let _ = (ARMS, TOOLS);
    }
}
