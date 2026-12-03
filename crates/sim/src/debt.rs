//! Debt and default (item 303, its second part).
//!
//! Raven, 1 Dec: "laws, debt defaults, and individual building toggles determine
//! privatization."
//!
//! Thesis (Victoria 3): a treasury that runs dry borrows, up to a credit limit set by what the
//! country earns, and pays interest on what it owes; past the limit it defaults, and a default
//! is a disaster. Until 0.56 a treasury here simply stopped at zero: a war or a subsidy went
//! unpaid and nothing followed.
//! Counter: in Victoria 3 the lenders are nobody. A default costs prestige and a mood penalty
//! that comes from nowhere, and the debt itself is owed to the air. That is a game rule, not a
//! relation, and rule 289 forbids pushing the mood directly.
//! Synthesis: the lenders are a class. A realm borrows from the financiers where capital may
//! own (the realm's own capital, `owners::may_own_at`), and the interest is paid into capital's
//! pool, to build with: public debt is a transfer from the taxed to the owners of money
//! (Capital I ch. 31). Where capital may not own, the lenders are abroad and the interest
//! leaves the realm. A realm that owes more than a year's income defaults, and its creditors
//! take their due in kind: the realm's own buildings, at their written-down worth
//! (`triangles::devalue`), pass to capital (or on the land to the estates) until the debt is
//! met. What no creditor at home may take is repudiated. Either way its credit is shut for
//! `SHUT_YEARS`. So a default is privatisation by force, and its cost is material: the
//! dividends the realm no longer draws, and the clout the owners gain. Same rules in every
//! realm (item 291).

use crate::owners::{CAPITAL, LANDED, STATE};

/// How far a treasury may run into debt: months of its income.
pub const CREDIT_MONTHS: f64 = 12.0;
/// Interest a year on what is owed.
pub const INTEREST: f64 = 0.06;
/// Years a realm's credit stays shut after it defaults.
pub const SHUT_YEARS: i32 = 10;

/// What a treasury with this income may borrow, unless its credit is shut.
pub fn credit(rate: f64, shut: i32) -> f64 {
    if shut > 0 || !debt_on() {
        0.0
    } else {
        CREDIT_MONTHS * rate.max(0.0)
    }
}

/// (`STRATA_DEBT=off`, native only: no borrowing, a treasury stops at zero as before 0.56)
pub fn debt_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| {
        std::env::var("STRATA_DEBT")
            .map(|x| x != "off")
            .unwrap_or(true)
    })
}

impl crate::player::Seat {
    /// What the treasury may borrow now.
    pub fn credit(&self) -> f64 {
        credit(self.rate, self.shut)
    }
    /// What may be spent: the treasury and what it may borrow.
    pub fn funds(&self) -> f64 {
        self.treasury + self.credit()
    }
}

impl crate::rulers::Purse {
    pub fn credit(&self) -> f64 {
        credit(self.rate, self.shut)
    }
    pub fn funds(&self) -> f64 {
        self.treasury + self.credit()
    }
}

impl crate::history::Sim {
    /// The year's interest and defaults, in every realm (see the module's note). Run after
    /// the books are closed.
    pub(crate) fn debt_year(&mut self, year: i32) {
        if !debt_on() {
            return;
        }
        let me = self
            .seat
            .as_ref()
            .filter(|s| !s.over)
            .map(|s| self.regions[s.region].polity);
        for p in 0..self.polities.len() {
            if !self.polities[p].alive {
                continue;
            }
            let played = me == Some(p);
            let home = self.polities[p].capital_region;
            let (treasury, rate, shut) = if played {
                let s = self.seat.as_ref().unwrap();
                (s.treasury, s.rate, s.shut)
            } else {
                let x = &self.polities[p].purse;
                (x.treasury, x.rate, x.shut)
            };
            if shut > 0 {
                if played {
                    self.seat.as_mut().unwrap().shut -= 1;
                } else {
                    self.polities[p].purse.shut -= 1;
                }
            }
            let owed = (-treasury).max(0.0);
            if owed <= 0.0 {
                continue;
            }
            // the interest, to the lenders at home if there are any
            let interest = INTEREST * owed;
            self.pay_debt(p, played, -interest);
            if self.may_own_at(home, CAPITAL) {
                self.polities[p].purse.pools[CAPITAL] += interest;
            }
            let owed = owed + interest;
            if owed <= CREDIT_MONTHS * rate.max(0.0) && shut <= 0 {
                continue;
            }
            // default: the creditors take the realm's works at their written-down worth
            let mut met = 0.0;
            let mut took = 0.0;
            let mut held: Vec<(f64, usize, usize, usize)> = vec![];
            for i in (0..self.regions.len())
                .filter(|&i| self.regions[i].polity == p && self.regions[i].counted)
            {
                for g in 0..crate::goods::N {
                    let r = &self.regions[i];
                    let lv = r.levels(g) * r.owners[g][STATE];
                    if lv < 0.05 {
                        continue;
                    }
                    let to = if self.may_own_at(i, CAPITAL) {
                        CAPITAL
                    } else if self.may_own_at(i, LANDED)
                        && crate::triangles::LAND_GOODS.contains(&g)
                    {
                        LANDED
                    } else {
                        continue;
                    };
                    let worth = crate::plant::price()
                        * crate::plant::DEFS[g].cost
                        * crate::plant::DEFS[g].months
                        * crate::triangles::devalue(r).clamp(0.3, 1.0);
                    held.push((worth, i, g, to));
                }
            }
            held.sort_by(|a, b| b.0.total_cmp(&a.0));
            for (worth, i, g, to) in held {
                if met >= owed {
                    break;
                }
                let r = &mut self.regions[i];
                let lv = r.levels(g) * r.owners[g][STATE];
                let take = lv.min((owed - met) / worth);
                let f = (take / r.levels(g).max(1e-9)).min(r.owners[g][STATE]);
                let c0 = r.owners[g][CAPITAL];
                r.owners[g][STATE] -= f;
                r.owners[g][to] += f;
                r.capital_grew(g, c0);
                met += take * worth;
                took += take;
            }
            // what was met is paid in kind; the rest is repudiated: either way nothing is owed
            self.pay_debt(p, played, owed);
            if played {
                let s = self.seat.as_mut().unwrap();
                s.shut = SHUT_YEARS;
                s.defaults += 1;
            } else {
                let x = &mut self.polities[p].purse;
                x.shut = SHUT_YEARS;
                x.defaults += 1;
            }
            let name = self.polities[p].name.clone();
            let text = if took >= 0.05 {
                format!("Year {year}: {name} defaulted on its debts. Its creditors took {:.0} levels of its works at their written-down worth, and the rest of what it owed was repudiated. Its credit is shut for {SHUT_YEARS} years.", took.max(1.0))
            } else {
                format!("Year {year}: {name} defaulted on its debts and repudiated them. Its credit is shut for {SHUT_YEARS} years.")
            };
            self.event(
                year,
                Some(home),
                crate::society::EventKind::Crisis,
                text,
                vec![],
            );
        }
    }

    /// Into (or, negative, out of) a realm's treasury, booked as interest and default.
    fn pay_debt(&mut self, p: usize, played: bool, amount: f64) {
        if played {
            if let Some(s) = self.seat.as_mut() {
                if amount >= 0.0 {
                    s.gain(crate::player::B_DEBT, amount);
                } else {
                    s.spend(crate::player::B_DEBT, -amount);
                }
            }
        } else {
            self.polities[p].purse.treasury += amount;
        }
    }
}
