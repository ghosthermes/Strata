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
/// How each kind is named in data (`owns = realm -` in laws.txt), so a kind the expansions add
/// is named in the laws without code.
pub const KEYS: [&str; N_OWNERS] = ["realm", "capital", "estates", "workers"];
pub fn key(s: &str) -> Option<usize> {
    KEYS.iter().position(|k| *k == s)
}

/// What a law says of an owner (item 303): it may hold buildings, it may not, or (the realm
/// only) it buys out at a cheaper price than the owners' books.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Own {
    May,
    MayNot,
    Cheap,
    /// What the realm's treasury builds is this owner's (`owns = workers builds`): the realm
    /// raises works and hands them to those who work them, as a co-operative law does.
    Builds,
}
/// What a buy-out pays under a law that lets the realm buy cheap, against the owners' books.
pub const CHEAP: f64 = 0.5;
/// Years the owners remember a buy-out, and what it costs the ruler in their approval: paid in
/// full, and paid at the cheap price (item 304).
pub const REMEMBER: i32 = 5;
pub const BOUGHT_OUT: f64 = 0.1;
pub const BOUGHT_CHEAP: f64 = 0.3;

/// The class that holds what owner `k` holds under an order (as `Sim::clout` reads it).
pub fn holder(mode: Mode, k: usize) -> Option<crate::society::ClassKind> {
    use crate::society::ClassKind as C;
    match k {
        CAPITAL => Some(C::Capital),
        LANDED => Some(if mode == Mode::Tributary {
            C::Lords
        } else {
            C::Landlords
        }),
        WORKERS => Some(if mode == Mode::Communal {
            C::Commoners
        } else {
            C::Proletariat
        }),
        _ => None,
    }
}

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
        let mut held: [f64; N_OWNERS] =
            std::array::from_fn(|j| self.owners[g][j] * before.max(0.0));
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
        let cap_before = self.owners[g][CAPITAL];
        self.owners[g] = if all > 1e-9 {
            std::array::from_fn(|j| held[j] / all)
        } else {
            // (nothing standing: the next level raised will be the founder's)
            std::array::from_fn(|j| if j == founder(self.mode) { 1.0 } else { 0.0 })
        };
        // (capital added here is at home: what is held from abroad is a smaller share of
        // capital's levels; what wears out wears out of every owner alike: `abroad.rs`)
        if all <= 1e-9 {
            self.clear_abroad(g);
        } else if k == CAPITAL && d > 0.0 {
            let (c0, c1) = (
                cap_before * before.max(0.0),
                self.owners[g][CAPITAL] * after,
            );
            self.dilute_abroad(g, if c1 > 1e-12 { c0 / c1 } else { 0.0 });
        }
    }

    /// The order here does not suffer some owners: what they held passes to the owner the
    /// order founds. Run every time the buildings are counted, so it bites in the year the
    /// order changes and does nothing in any other. Returns the share of all building levels
    /// here that changed hands.
    ///
    /// Capital held from a realm in `shield` (one whose investment rights here stand and are
    /// honoured: `Sim::shield_at`) is left standing where the order does not suffer capital of
    /// its own: a concession. What is taken from other realms' capital is added to `seized`
    /// as (realm, levels).
    pub(crate) fn expropriate(
        &mut self,
        allowed: [bool; N_OWNERS],
        shield: &[usize],
        seized: &mut Vec<(usize, f64)>,
    ) -> f64 {
        let (mode, to) = (self.mode, founder(self.mode));
        let (mut moved, mut all) = (0.0, 0.0);
        for g in 0..N {
            let lv = self.levels(g);
            all += lv;
            for k in 0..N_OWNERS {
                if !may_own(mode, k) && !allowed[k] && self.owners[g][k] > 0.0 {
                    let keep = if k == CAPITAL {
                        self.abroad
                            .iter()
                            .filter(|a| shield.contains(&a.0))
                            .map(|a| a.1[g])
                            .sum::<f64>()
                            .min(1.0)
                    } else {
                        0.0
                    };
                    let take = self.owners[g][k] * (1.0 - keep);
                    if k == CAPITAL {
                        for a in self.abroad.iter_mut() {
                            if shield.contains(&a.0) {
                                a.1[g] = if keep > 0.0 { a.1[g] / keep } else { 0.0 };
                            } else if a.1[g] > 0.0 {
                                let lost = a.1[g] * self.owners[g][CAPITAL] * lv;
                                match seized.iter_mut().find(|x| x.0 == a.0) {
                                    Some(x) => x.1 += lost,
                                    None => seized.push((a.0, lost)),
                                }
                                a.1[g] = 0.0;
                            }
                        }
                    }
                    moved += take * lv;
                    self.owners[g][to] += take;
                    self.owners[g][k] -= take;
                }
            }
        }
        if all > 0.0 {
            moved / all
        } else {
            0.0
        }
    }

    /// The share of all building levels here that each kind of owner holds.
    pub fn owned(&self) -> [f64; N_OWNERS] {
        let all: f64 = (0..N).map(|g| self.levels(g)).sum();
        if all <= 0.0 || !self.counted {
            return std::array::from_fn(|k| if k == founder(self.mode) { 1.0 } else { 0.0 });
        }
        std::array::from_fn(|k| {
            (0..N)
                .map(|g| self.owners[g][k] * self.levels(g))
                .sum::<f64>()
                / all
        })
    }
}

/// (`STRATA_DIV=off`, native only: what the realm's own buildings draw under capital stays at
/// capital's table, as before 0.46)
pub fn realm_paid() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| {
        std::env::var("STRATA_DIV")
            .map(|x| x != "off")
            .unwrap_or(true)
    })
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
    *K.get_or_init(|| {
        std::env::var("STRATA_POOL")
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(POOL)
    })
}

/// (`STRATA_POOLS=off`, native only: no owner keeps a pool, as before 0.47)
pub fn pools_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| {
        std::env::var("STRATA_POOLS")
            .map(|x| x != "off")
            .unwrap_or(true)
    })
}

/// Selling and taking (item 303, the fourth slice of ownership).
///
/// Raven, 1 Dec: "laws, debt defaults, and individual building toggles determine
/// privatization."
///
/// Thesis (Victoria 3): a government nationalises a building by paying its owners, and
/// privatises one by selling it to the investment pools; its economic-system law says whether it
/// may hold anything at all (laissez-faire may not) and on what terms it takes.
/// Counter: in this engine a change of ownership that is only a purchase changes nothing that
/// matters. The plant runs as before, the same hands work it; the money only goes round.
/// Synthesis: what changes hands is what each owner draws. A level the realm holds pays its
/// dividend to the treasury (item 326) and gives no clout to capital; a level capital holds is
/// capital's profit and capital's weight when a bill is fought (`Sim::clout`). So a sale is
/// cash now against a dividend for ever and a stronger class of owners, and a buy-out is the
/// reverse; the compensation goes into the owners' pool and builds elsewhere. Same rules in
/// every realm (item 291): a ruler nobody plays sells a building a year when its treasury is
/// under its reserve, and under a law that lets the realm buy cheap buys one a year when its
/// treasury is full.
impl crate::history::Sim {
    /// What the laws in force where region `i` is say of owner `k`.
    fn own_laws(&self, i: usize, k: usize) -> Vec<Own> {
        let all = crate::laws::laws();
        (0..all.len())
            .filter(|&l| !all[l].owns.is_empty() && self.law_in_force(i, l))
            .flat_map(|l| all[l].owns.iter().filter(|o| o.0 == k).map(|o| o.1))
            .collect()
    }

    /// May owner `k` hold buildings in region `i`: the order's rule (`may_own`) as the laws in
    /// force there change it.
    pub fn may_own_at(&self, i: usize, k: usize) -> bool {
        let mut v = may_own(self.regions[i].mode, k);
        for o in self.own_laws(i, k) {
            match o {
                Own::May | Own::Builds => v = true,
                Own::MayNot => v = false,
                Own::Cheap => {}
            }
        }
        v
    }

    /// The owners a law in force in region `i` lets hold buildings beyond what the order
    /// suffers (a co-operative law under capital). A change of order still takes by the order's
    /// rule; a law that forbids (laissez-faire) sells rather than takes, so it is not read here.
    pub fn law_allows(&self, i: usize) -> [bool; N_OWNERS] {
        std::array::from_fn(|k| {
            self.own_laws(i, k)
                .iter()
                .any(|o| matches!(o, Own::May | Own::Builds))
        })
    }

    /// Whose a level the realm's treasury pays for in region `i` will be: the realm's, unless a
    /// law in force there hands what it builds to another owner who may hold it.
    pub fn builds_for(&self, i: usize) -> usize {
        let all = crate::laws::laws();
        (0..all.len())
            .filter(|&l| !all[l].owns.is_empty() && self.law_in_force(i, l))
            .flat_map(|l| {
                all[l]
                    .owns
                    .iter()
                    .filter(|o| o.1 == Own::Builds)
                    .map(|o| o.0)
            })
            .find(|&k| self.may_own_at(i, k))
            .unwrap_or(STATE)
    }

    /// What a level of building `g` in region `i` is worth: what it would cost new, as written
    /// on the owners' books (`Region::book`, written down by a crash).
    pub fn level_worth(&self, i: usize, g: usize) -> f64 {
        crate::plant::price()
            * crate::plant::DEFS[g].cost
            * crate::plant::DEFS[g].months
            * self.regions[i].book.clamp(0.3, 1.0)
    }

    /// What buying out the private owners of building `g` in region `i` would cost the realm,
    /// if it may.
    pub fn buyout(&self, i: usize, g: usize) -> Option<f64> {
        let r = &self.regions[i];
        if !r.counted || !self.may_own_at(i, STATE) {
            return None;
        }
        let private = r.levels(g) * (1.0 - r.owners[g][STATE]);
        if private < 0.05 {
            return None;
        }
        let cheap = if self.own_laws(i, STATE).contains(&Own::Cheap) {
            CHEAP
        } else {
            1.0
        };
        Some(private * self.level_worth(i, g) * cheap)
    }

    /// Selling the realm's levels of building `g` in region `i`: to which owner, how many levels
    /// its pool can pay for, and the price. The owner with the fullest pool that may hold it buys.
    pub fn sale(&self, i: usize, g: usize) -> Option<(usize, f64, f64)> {
        let r = &self.regions[i];
        if !r.counted || r.mode == Mode::Collapsed {
            return None;
        }
        let mine = r.levels(g) * r.owners[g][STATE];
        if mine < 0.05 {
            return None;
        }
        let pools = &self.polities[r.polity].purse.pools;
        let buyer = (0..N_OWNERS)
            .filter(|&k| {
                k != STATE
                    && pools[k] > 0.0
                    && self.may_own_at(i, k)
                    && (k != LANDED || crate::triangles::LAND_GOODS.contains(&g))
            })
            .max_by(|a, b| pools[*a].total_cmp(&pools[*b]))?;
        let worth = self.level_worth(i, g);
        let levels = mine.min(pools[buyer] / worth);
        if levels < 0.05 {
            return None;
        }
        Some((buyer, levels, levels * worth))
    }

    /// The realm buys out the private owners of building `g` in region `i`, paying from its
    /// treasury into their pools. False if it may not or cannot pay.
    pub fn buy_out(&mut self, i: usize, g: usize, year: i32) -> bool {
        let Some(cost) = self.buyout(i, g) else {
            return false;
        };
        let cheap = self.own_laws(i, STATE).contains(&Own::Cheap);
        let p = self.regions[i].polity;
        if self.ruled(i) {
            let Some(s) = self.seat.as_mut() else {
                return false;
            };
            if s.funds() < cost {
                return false;
            }
            s.spend(crate::player::B_WORKS, cost);
        } else {
            let x = &mut self.polities[p].purse;
            if x.funds() < cost {
                return false;
            }
            x.treasury -= cost;
        }
        let held = self.regions[i].owners[g];
        if self.ruled(i) {
            if let Some(s) = self.seat.as_mut() {
                for k in (0..N_OWNERS).filter(|&k| k != STATE && held[k] > 0.01) {
                    s.taken_from.push((k, year, cheap));
                }
            }
        }
        let private: f64 = (0..N_OWNERS).filter(|&k| k != STATE).map(|k| held[k]).sum();
        // (what capital from abroad held is paid to that realm's capital, to be placed again)
        let foreign: Vec<(usize, f64)> = self.regions[i]
            .abroad
            .iter()
            .map(|a| (a.0, a.1[g]))
            .filter(|a| a.1 > 0.0)
            .collect();
        let home_cap = 1.0 - foreign.iter().map(|a| a.1).sum::<f64>().min(1.0);
        for k in (0..N_OWNERS).filter(|&k| k != STATE) {
            let paid = cost * held[k] / private.max(1e-9);
            if k == CAPITAL {
                self.polities[p].purse.pools[k] += paid * home_cap;
                for &(q, f) in &foreign {
                    self.polities[q].purse.export_fund += paid * f;
                }
            } else {
                self.polities[p].purse.pools[k] += paid;
            }
        }
        self.regions[i].owners[g] = std::array::from_fn(|k| if k == STATE { 1.0 } else { 0.0 });
        self.regions[i].clear_abroad(g);
        self.polities[p].purse.taken += 1;
        true
    }

    /// The realm sells what it holds of building `g` in region `i`, as far as a pool can pay.
    pub fn sell_off(&mut self, i: usize, g: usize) -> bool {
        let Some((buyer, levels, price)) = self.sale(i, g) else {
            return false;
        };
        let p = self.regions[i].polity;
        self.polities[p].purse.pools[buyer] -= price;
        if self.ruled(i) {
            let Some(s) = self.seat.as_mut() else {
                return false;
            };
            s.gain(crate::player::B_WORKS, price);
            s.estate = (s.estate - price).max(0.0);
        } else {
            self.polities[p].purse.treasury += price;
        }
        let r = &mut self.regions[i];
        let f = (levels / r.levels(g).max(1e-9)).min(r.owners[g][STATE]);
        let c0 = r.owners[g][CAPITAL];
        r.owners[g][STATE] -= f;
        r.owners[g][buyer] += f;
        r.capital_grew(g, c0);
        self.polities[p].purse.sold += 1;
        true
    }

    /// The year's selling and taking in every realm (see the impl's note). A realm whose law
    /// forbids it to hold works sells one building a year, the player's too; a ruler nobody
    /// plays also sells one when its treasury is under its reserve, and buys one out when the
    /// law lets it buy cheap and its treasury is over the hoard.
    pub(crate) fn owners_law_year(&mut self, year: i32) {
        if !sales_on() {
            return;
        }
        for p in 0..self.polities.len() {
            if !self.polities[p].alive {
                continue;
            }
            let home = self.polities[p].capital_region;
            let played = self.played(p);
            let realm: Vec<usize> = (0..self.regions.len())
                .filter(|&i| self.regions[i].polity == p && self.regions[i].counted)
                .collect();
            if realm.is_empty() {
                continue;
            }
            let x = &self.polities[p].purse;
            let short = !played && x.treasury < crate::rulers::RESERVE_MONTHS * x.rate.max(0.0);
            let full = !played && x.treasury > Self::HOARD;
            if !self.may_own_at(home, STATE) || short {
                // the largest holding a pool can pay for
                let best = realm
                    .iter()
                    .flat_map(|&i| (0..N).map(move |g| (i, g)))
                    .filter_map(|(i, g)| self.sale(i, g).map(|d| (d.2, i, g)))
                    .max_by(|a, b| a.0.total_cmp(&b.0));
                if let Some((_, i, g)) = best {
                    self.sell_off(i, g);
                }
            } else if full && self.own_laws(home, STATE).contains(&Own::Cheap) {
                let cash = self.polities[p].purse.treasury - Self::HOARD;
                let best = realm
                    .iter()
                    .flat_map(|&i| (0..N).map(move |g| (i, g)))
                    .filter_map(|(i, g)| {
                        self.buyout(i, g).filter(|&c| c <= cash).map(|c| (c, i, g))
                    })
                    .max_by(|a, b| a.0.total_cmp(&b.0));
                if let Some((_, i, g)) = best {
                    self.buy_out(i, g, year);
                }
            }
        }
    }
}

/// (`STRATA_SALES=off`, native only: nobody sells or buys out buildings, as before 0.55)
pub fn sales_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| {
        std::env::var("STRATA_SALES")
            .map(|x| x != "off")
            .unwrap_or(true)
    })
}
