//! Who owns the buildings (item 300, the first slice of ownership).
//!
//! Raven, 1 Dec: "there's no landlords and rent mechanics? not even in capitalist states? ...
//! we can just copy victoria there, the estates, financial districts, and workers can each
//! raise money and invest in buildings just like the player or the CPU players can as their
//! polities. Just, when polities pay for buildings they're usually nationalized buildings, not
//! privatized, yet."
//!
//! Thesis (Victoria 3): every level of a building is somebody's. The state's, the
//! financiers', the manor's, or the people's who work in it; who may hold what is a matter of
//! law, and what a level earns goes to whoever holds it.
//! Counter: this world's classes are not Victoria 3's pops with a purse each. A class here is
//! a relation, and an order of society is defined by who holds the means of production. A table
//! of owners laid beside that would say nothing the order does not already say.
//! Synthesis: an order of society founds ownership in its own image, and what was founded
//! outlasts the order. Lords found estates, capital founds firms, a Directorate founds state
//! plant, councils found works held by those who work them. A change of order takes from
//! whoever the new order does not suffer, and leaves the rest standing: capital that rises
//! under lords finds the land already owned, and that is where rent comes from.
//!
//! This slice only keeps the shares and shows them. Nothing reads them yet: rent and
//! dividends (the engine design thread's rule), investment by owners, selling and taking
//! come in the slices after it (items 301 to 304).

use crate::goods::N;
use crate::history::Region;
use crate::society::Mode;

/// The kinds of owner. The order is fixed: other code indexes by it. Every table of owners is
/// sized by `N_OWNERS` and every loop runs to it, so a kind the expansions add (a church's
/// lands, a foreign financier) is a new index here, a name, its place in `founder` and
/// `may_own`, and the class it gives clout to (`Sim::clout`, where an unknown kind counts for
/// the ruling class); the investment pools (`Purse::pools`) take it without change.
pub const N_OWNERS: usize = 4;
/// The realm itself: what a treasury paid for.
pub const STATE: usize = 0;
/// Owners of capital: firms and the financiers behind them.
pub const CAPITAL: usize = 1;
/// The landed: lords' estates, and landlords under any later order that leaves them be.
pub const LANDED: usize = 2;
/// Those who work in it: a commune's works, a co-operative.
pub const WORKERS: usize = 3;
pub const NAMES: [&str; N_OWNERS] = ["the realm", "capital", "the estates", "those who work it"];

/// Who the usual pace of building builds for under each order: the owner an order founds.
pub fn founder(mode: Mode) -> usize {
    match mode {
        Mode::Tributary => LANDED,
        Mode::Capitalist => CAPITAL,
        Mode::Directorate => STATE,
        // (where no order holds, whoever works a thing holds it)
        Mode::Communal | Mode::Collapsed => WORKERS,
    }
}

/// May owner `k` hold buildings under this order? What an order does not suffer is taken when
/// the order changes (`Region::expropriate`). Copied from Victoria 3's laws on who may own,
/// with the law being the order itself until there are laws on it (item 303).
/// - Lords: the estates and the crown. Nobody else holds anything worth the name.
/// - Capital: firms, the realm, and the estates it found standing: landlords.
/// - A Directorate: the state alone.
/// - Councils: those who work it, and what the commune itself raised.
/// - No order: whoever works it.
pub fn may_own(mode: Mode, k: usize) -> bool {
    match mode {
        Mode::Tributary => k == LANDED || k == STATE,
        Mode::Capitalist => k != WORKERS,
        Mode::Directorate => k == STATE,
        Mode::Communal => k == WORKERS || k == STATE,
        Mode::Collapsed => k == WORKERS,
    }
}

/// Every level in the founder's hands: how a region's buildings are owned when first counted.
pub fn founded(mode: Mode) -> [[f64; N_OWNERS]; N] {
    let mut o = [[0.0; N_OWNERS]; N];
    for row in o.iter_mut() {
        row[founder(mode)] = 1.0;
    }
    o
}

impl Region {
    /// The building for good `g` goes from `before` levels to `after`. What is added is owner
    /// `k`'s: built for them. What is lost wears out of private hands first, each in
    /// proportion to what it holds, and only then out of the realm's (what a ruler ordered
    /// stands whatever the trade does: see `count_plant`). So as trades rise and fall, old
    /// plant goes and new plant comes, and the new is the founding owner's: under capital the
    /// estates' share of the works shrinks year by year without anyone taking anything.
    pub(crate) fn own_change(&mut self, g: usize, k: usize, before: f64, after: f64) {
        let mut held: [f64; N_OWNERS] = std::array::from_fn(|j| self.owners[g][j] * before.max(0.0));
        let d = after - before;
        if d >= 0.0 {
            held[k] += d;
        } else {
            let mut lose = -d;
            let private: f64 = (0..N_OWNERS).filter(|&j| j != STATE).map(|j| held[j]).sum();
            if private > 0.0 {
                let share = (lose / private).min(1.0);
                for j in (0..N_OWNERS).filter(|&j| j != STATE) {
                    held[j] *= 1.0 - share;
                }
                lose -= private * share;
            }
            held[STATE] = (held[STATE] - lose.max(0.0)).max(0.0);
        }
        let all: f64 = held.iter().sum();
        self.owners[g] = if all > 1e-9 {
            std::array::from_fn(|j| held[j] / all)
        } else {
            // (nothing standing: the next level raised will be the founder's)
            std::array::from_fn(|j| if j == founder(self.mode) { 1.0 } else { 0.0 })
        };
    }

    /// The order here does not suffer some owners: what they held passes to the owner the
    /// order founds. Run every time the buildings are counted, so it bites in the year the
    /// order changes and does nothing in any other. Returns the share of all building levels
    /// here that changed hands.
    pub(crate) fn expropriate(&mut self) -> f64 {
        let (mode, to) = (self.mode, founder(self.mode));
        let (mut moved, mut all) = (0.0, 0.0);
        for g in 0..N {
            let lv = self.levels(g);
            all += lv;
            for k in 0..N_OWNERS {
                if !may_own(mode, k) && self.owners[g][k] > 0.0 {
                    moved += self.owners[g][k] * lv;
                    self.owners[g][to] += self.owners[g][k];
                    self.owners[g][k] = 0.0;
                }
            }
        }
        if all > 0.0 { moved / all } else { 0.0 }
    }

    /// The share of all building levels here that each kind of owner holds.
    pub fn owned(&self) -> [f64; N_OWNERS] {
        let all: f64 = (0..N).map(|g| self.levels(g)).sum();
        if all <= 0.0 || !self.counted {
            return std::array::from_fn(|k| if k == founder(self.mode) { 1.0 } else { 0.0 });
        }
        std::array::from_fn(|k| (0..N).map(|g| self.owners[g][k] * self.levels(g)).sum::<f64>() / all)
    }
}

/// (`STRATA_DIV=off`, native only: what the realm's own buildings draw under capital stays at
/// capital's table, as before 0.46)
pub fn realm_paid() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_DIV").map(|x| x != "off").unwrap_or(true))
}

/// The share of what the owners draw that they put into their investment pool (item 302).
///
/// Thesis (Victoria 3): owners put a share of their dividends into an investment pool, and the
/// pool raises buildings that are theirs, alongside what the state builds; a quarter by default.
/// Counter (Capital, vol. 3, the trinity formula): the landowner consumes his rent, and the
/// capitalist's accumulation is the profit ploughed back, already reckoned in this engine as
/// new plant (`reinvest`, the engine's book). A pool on top of that is accumulation counted twice.
/// Synthesis: what is ploughed back stays the engine's: better tools on the plant there is. The
/// pool is a share of what the owners would have eaten, put by to raise new buildings of their
/// own, so it comes off their table and nothing else. Who has a pool is whoever draws something
/// under the order in force: capital under capital, the lords' estates under the lords. Ground
/// rent under capital is eaten, so landlords keep none; those who work it under the councils hold
/// their works through the commune's own plan, and get a pool when there are laws on who may
/// own (item 303).
pub const POOL: f64 = 0.25;
/// (native runs only: `STRATA_POOL=0.1` for another share while it is tuned)
pub fn pool_share() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_POOL").ok().and_then(|x| x.parse().ok()).unwrap_or(POOL))
}

/// (`STRATA_POOLS=off`, native only: no owner keeps a pool, as before 0.47)
pub fn pools_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_POOLS").map(|x| x != "off").unwrap_or(true))
}
