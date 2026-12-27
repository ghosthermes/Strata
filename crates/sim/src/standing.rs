//! Standing pays (item 717; approved design, 26 Dec 2026).
//!
//! Thesis (Victoria 3): a realm with more than its share of a trade gets better prices, and what
//! it gains the others lose.
//! Counter: there advantage is bought with building levels and treaties. Here a price over the
//! market's is a transfer of value from buyer to seller, and it has to land on classes.
//! Synthesis: on each lane between two realms, a seller that makes a tenth or more of all the
//! world makes of a good asks more for it, by how far its share stands above the buyer's, and a
//! trust at the works that sell it asks more again. What is paid over goes to whoever owns the
//! buildings that make the good, and to the treasury where the realm does; the buying end pays
//! it in dearer stalls. The two sums are equal. It is settled with the merchants' gain
//! (`carriers.rs`), under the same limit on what a region can lose in a year.
//!
//! `STRATA_STANDING=off` (native only), or `standing_pays = 0` on the balance sheet: a share of
//! the world's make is worth nothing, as before.

use crate::balance::sheet;
use crate::goods::N;
use crate::history::{Region, Sim};
use crate::owners::{CAPITAL, LANDED, STATE, WORKERS};
use crate::society::{ClassKind, Mode};
use std::collections::BTreeMap;

/// The share of the world's make of a good under which a realm has no say in its price.
pub const FLOOR: f64 = 0.1;
/// The most a seller can ask over the price between the two ends, as a share of it.
pub const MOST: f64 = 0.5;

pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_STANDING").map(|x| x != "off").unwrap_or(true) && sheet().standing_pays > 0.0)
}

/// What a seller asks over the price, as a share of it: by the two realms' shares of the world's
/// make, and the hold of the trust at the works that sell.
pub fn margin(seller: f64, buyer: f64, trust: f64) -> f64 {
    if seller < FLOOR {
        return 0.0;
    }
    (sheet().standing_pays * (seller - buyer).max(0.0) * (1.0 + trust)).min(MOST)
}

impl Sim {
    /// Each realm's share of all the world makes of each good, by this week's works.
    pub fn world_shares(&self) -> Vec<[f64; N]> {
        let mut made = vec![[0.0; N]; self.polities.len()];
        let mut all = [0.0; N];
        for r in self.regions.iter().filter(|r| r.mode != Mode::Collapsed) {
            for g in 0..N {
                made[r.polity][g] += r.market.supply[g];
                all[g] += r.market.supply[g];
            }
        }
        for m in made.iter_mut() {
            for g in 0..N {
                m[g] /= all[g].max(1e-9);
            }
        }
        made
    }
}

impl Region {
    /// The year's income from standing goes to those who own the works that sold: `got` by kind
    /// of owner. Returns what of it they plough back.
    pub(crate) fn standing_paid(&self, got: [f64; crate::owners::N_OWNERS], reinvest: f64, incomes: &mut BTreeMap<ClassKind, f64>) -> f64 {
        let pop = self.pop.max(1.0);
        let share = |k: ClassKind| self.class(k).map_or(0.0, |c| self.classes[c].share);
        let mut kept = 0.0;
        for k in [CAPITAL, LANDED, WORKERS] {
            if got[k] <= 0.0 {
                continue;
            }
            // (those who work a thing eat what it brings; owners put part of it back)
            let back = if k == WORKERS { 0.0 } else { reinvest * got[k] };
            kept += back;
            let eaten = got[k] - back;
            // (landlords who are a class in name only eat at capital's table, as with rent)
            let table: Vec<ClassKind> = match crate::owners::holder(self.mode, k) {
                Some(c @ (ClassKind::Capital | ClassKind::Landlords)) if self.mode == Mode::Capitalist && !self.has_landlords() => {
                    let other = if c == ClassKind::Capital { ClassKind::Landlords } else { ClassKind::Capital };
                    vec![c, other]
                }
                Some(c) if share(c) > 0.0 => vec![c],
                _ => self.ruling().map(|c| self.classes[c].kind).into_iter().collect(),
            };
            let heads: f64 = table.iter().map(|&c| share(c)).sum();
            for c in table {
                *incomes.entry(c).or_insert(0.0) += eaten / (pop * heads.max(1e-6));
            }
        }
        kept
    }

    /// Who is paid when the works here sell good `g` over its price, as shares that sum to 1.
    pub(crate) fn sellers(&self, g: usize) -> [f64; crate::owners::N_OWNERS] {
        let mut o = self.owners[g];
        let all: f64 = o.iter().sum();
        if all <= 1e-9 {
            o = [0.0; crate::owners::N_OWNERS];
            o[crate::owners::founder(self.mode)] = 1.0;
        } else {
            o.iter_mut().for_each(|x| *x /= all);
        }
        // (a Directorate's trade is the state's whoever held the works before it)
        if self.mode == Mode::Directorate {
            o = [0.0; crate::owners::N_OWNERS];
            o[STATE] = 1.0;
        }
        o
    }
}
