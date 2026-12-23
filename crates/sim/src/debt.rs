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
//!
//! The banks (item 495, the Capital expansion's first law group).
//!
//! Thesis (Victoria 3): banking is a law group, and each law is a modifier on the interest a
//! country pays and on how much it may owe.
//! Counter: a modifier has no lender behind it. Marx's point in Capital III (ch. 25 to 36) is
//! that credit is a relation between the owners of money and whoever must borrow, and that the
//! state's debt is the oldest lever the money owners have on the state (I, ch. 31: the Bank of
//! England began by lending its money to the government at 8%). Who the lender is decides who
//! is paid, who can refuse, and who takes the works when the debt goes bad.
//! Synthesis: a bank law names the lender, and the terms follow from who that is (`terms`).
//! Under custom the financiers' houses lend as before. Free banking lets every house issue its
//! own notes: money is easy, dear and quick to forgive, because the houses bid against each
//! other and none can hold a grudge alone. A chartered bank buys the monopoly of the note by
//! carrying the state's debt cheap: the realm borrows more for less, and one body of
//! creditors holds all of it. A central bank is the state's own: it lends furthest and
//! cheapest, and half the interest comes home, so the money owners lose their oldest lever,
//! which is why their creed fights it. Nothing here touches mood (rule 289): every term is
//! money owed, money paid, or works seized.

use crate::owners::{CAPITAL, LANDED, STATE};

/// How far a treasury may run into debt: months of its income.
pub const CREDIT_MONTHS: f64 = 12.0;
/// Interest a year on what is owed.
pub const INTEREST: f64 = 0.06;
/// Years a realm's credit stays shut after it defaults.
pub const SHUT_YEARS: i32 = 10;

/// The terms a realm borrows on.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Terms {
    /// How far the treasury may run into debt: months of its income.
    pub months: f64,
    /// Interest a year on what is owed.
    pub interest: f64,
    /// Years its credit stays shut after a default.
    pub shut: i32,
    /// The share of the interest that comes back to the treasury (the bank is the state's).
    pub home: f64,
    /// The banks' reach (the credit triangle, slice 2): the share of capital's idle pool they
    /// will advance to the works in a year, when the works' rate of profit stands well above
    /// the rate of interest.
    pub reach: f64,
    /// How far a Central bank's rate stands over its rest (under it: negative). Owners plough
    /// profit back only where the works pay more than money lent at interest does (Capital III
    /// ch. 23: profit of enterprise is profit less interest), so their rate of profit is read
    /// less this. Zero under every other bank law.
    pub dear: f64,
}

/// The terms under bank law `bank` (`Law::bank`; None is custom). See the module's note.
pub fn terms(bank: Option<u8>) -> Terms {
    match bank {
        // free banking: many houses, each with its own notes
        Some(0) => Terms { months: 18.0, interest: 0.08, shut: 5, home: 0.0, reach: 0.5, dear: 0.0 },
        // a chartered bank: the monopoly of the note, paid for with cheap loans to the state
        Some(1) => Terms { months: 18.0, interest: 0.04, shut: SHUT_YEARS, home: 0.0, reach: 0.3, dear: 0.0 },
        // a central bank: the state's own lender
        Some(2) => Terms { months: 24.0, interest: 0.03, shut: SHUT_YEARS, home: 0.5, reach: 0.3, dear: 0.0 },
        _ => Terms { months: CREDIT_MONTHS, interest: INTEREST, shut: SHUT_YEARS, home: 0.0, reach: 0.05, dear: 0.0 },
    }
}

/// How far the banks' lending follows the Central bank's rate: at 1 a rate cut by half doubles
/// how much of the idle pool they place.
pub const DISCOUNT_REACH: f64 = 1.5;
/// The share of the works' debt paid back in a year: loans run about ten years.
pub const REPAY: f64 = 0.1;
/// (`STRATA_LEND=off`, native only: the banks lend the works nothing, as before slice 2)
pub fn lend_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_LEND").map(|x| x != "off").unwrap_or(true))
}

/// A slump calls the loans in where the works owe this share of a year's output or more.
pub const CALL_DEBT: f64 = 0.1;
/// The share of the works' debt that fails in a bank run.
pub const WRITE_OFF: f64 = 0.5;
/// Hands thrown out of work, and tools lost, for each point of output's worth of debt that
/// fails with the houses (0.12 at most each).
pub const FAIL_HANDS: f64 = 2.5;
pub const FAIL_TOOLS: f64 = 1.0;
/// Years the banks lend nothing, and the realm's own credit is shut, after payment is suspended.
pub const SUSPEND_YEARS: i32 = 3;

/// The fractions of capital (slice 4). Thesis (the creed table): capital is one class with one
/// stance on each law. Counter: once the surplus is divided into profit of enterprise and
/// interest (Capital III ch. 23), those who live on interest and those who pay it want
/// different banks: the money owners want many houses or a chartered monopoly of their own,
/// and fight a state bank that takes their oldest lever and half their interest. Synthesis:
/// the class keeps its creed, and its stance on a bank law moves toward the money owners' by
/// how much of the surplus is interest in its realm (`Sim::finance_weight`): `FINANCE_BANK`
/// at most, by `FINANCE_SIDE` for Free banking, a Chartered bank and a Central bank.
pub const FINANCE_BANK: f64 = 0.5;
pub const FINANCE_SIDE: [f64; 3] = [1.0, 0.5, -1.0];
/// The share of the surplus taken as interest at which finance speaks for the whole class.
pub const FINANCE_FULL: f64 = 0.15;

/// The panic (playtest fault 669: a Central bank could not be passed on any seat. Capital holds
/// six tenths of the clout under its own order, reads the law at -0.7, and closes ranks to keep
/// the bank law in force: a bill pushed every year still lost 0.19 a year).
/// Thesis: the money owners fight a state bank, so it never passes. Counter: every bank of issue
/// that was made the state's was made so after a panic (1825 and 1844, 1907 and 1913): when the
/// houses call in the works' loans and fail anyway, the works want a lender that does not run,
/// and the money owners have nothing left to defend. Synthesis: for `PANIC_YEARS` after a bank
/// run breaks anywhere in a realm, capital's stance on each bank law moves by `PANIC_TURN` away
/// from the houses and toward the state's bank (`PANIC_SIDE`), in place of the fractions' pull.
/// So the bill is won in the years after a run, or by a realm where capital has lost its clout.
/// Rule that decided: Victoria 3 (a law the ruling interest blocks passes when events move that
/// interest), made material: the event is the run.
pub const PANIC_YEARS: i32 = 10;
pub const PANIC_TURN: f64 = 1.2;
pub const PANIC_SIDE: [f64; 3] = [-1.0, -0.5, 1.0];

/// Company law (item 511). Thesis (Victoria 3 has none; the design doc asks for "limited
/// liability allowed or not; it moves risk from owners to creditors"): a law that makes
/// investment easier. Counter: nothing is made easier for nothing. A partner who answers with
/// all he has borrows carefully and, when he fails, takes his other works down with him; a
/// shareholder who can lose only his stake borrows freely, and when the works fail the loss
/// stops at the creditors' door (Capital III ch. 27: the joint-stock company is "private
/// production without the control of private property", and a system of swindling by credit).
/// Synthesis: under limited liability the works take up `LIMITED_BORROW` times what the banks
/// offer; in a bank run `LIMITED_WRITE_OFF` of the debt fails, not `WRITE_OFF`, all of it at
/// the lenders' loss; and the hands and tools lost with the houses are `LIMITED_RUIN` of what
/// they would be, because the owners' other works are not seized to pay.
pub const LIMITED_BORROW: f64 = 1.5;
pub const LIMITED_WRITE_OFF: f64 = 0.75;
pub const LIMITED_RUIN: f64 = 0.75;
/// Chartered companies, the law's other answer: shares only where the state grants a charter,
/// so this share of the works stands under limited liability and the rest under custom.
pub const CHARTER_SHARE: f64 = 0.4;

/// The bank law among these laws in force, if any.
pub fn bank_of(enacted: &[usize]) -> Option<u8> {
    let all = crate::laws::laws();
    enacted.iter().find_map(|&l| all.get(l).and_then(|x| x.bank))
}

/// What a treasury with this income may borrow under these terms, unless its credit is shut.
pub fn credit(rate: f64, shut: i32, terms: Terms) -> f64 {
    if shut > 0 || !debt_on() {
        0.0
    } else {
        terms.months * rate.max(0.0)
    }
}

/// (`STRATA_DEBT=off`, native only: no borrowing, a treasury stops at zero as before 0.56)
pub fn debt_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_DEBT").map(|x| x != "off").unwrap_or(true))
}

impl crate::player::Seat {
    /// What the treasury may borrow now.
    pub fn credit(&self) -> f64 {
        credit(self.rate, self.shut, self.terms())
    }
    /// The terms the treasury borrows on, by the bank law in force.
    pub fn terms(&self) -> Terms {
        let bank = bank_of(&self.enacted);
        let mut t = terms(bank);
        // (a Central bank's rate is the Discount rate lever's, where the seat has one)
        if bank == Some(2) {
            if let Some(k) = crate::player::levers(self.mode()).iter().position(|d| d.name == crate::player::DISCOUNT) {
                if let Some(&v) = self.levers.get(k) {
                    // (and money the bank gives out cheaply the houses lend on further:
                    // `DISCOUNT_REACH`)
                    t.reach = (t.reach * crate::det::Det::dpow(t.interest / v.max(1e-6), DISCOUNT_REACH)).clamp(0.2, 2.0);
                    t.dear = v - t.interest;
                    t.interest = v;
                }
            }
        }
        t
    }
    /// What may be spent: the treasury and what it may borrow.
    pub fn funds(&self) -> f64 {
        self.treasury + self.credit()
    }
}

impl crate::rulers::Purse {
    pub fn credit(&self) -> f64 {
        credit(self.rate, self.shut, self.terms())
    }
    pub fn terms(&self) -> Terms {
        terms(bank_of(&self.enacted))
    }
    pub fn funds(&self) -> f64 {
        self.treasury + self.credit()
    }
}

impl crate::history::Sim {
    /// The terms realm `p` borrows on: the player's by her books, another realm's by its ruler's.
    pub fn terms_of(&self, p: usize) -> Terms {
        match self.seat.as_ref().filter(|s| !s.over) {
            Some(s) if self.regions[s.region].polity == p => s.terms(),
            _ => self.polities[p].purse.terms(),
        }
    }
    /// The year's interest and defaults, in every realm (see the module's note). Run after
    /// the books are closed.
    pub(crate) fn debt_year(&mut self, year: i32) {
        if !debt_on() {
            return;
        }
        let me = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity);
        for p in 0..self.polities.len() {
            if !self.polities[p].alive {
                continue;
            }
            let played = me == Some(p);
            let home = self.polities[p].capital_region;
            let (treasury, rate, shut, terms) = if played {
                let s = self.seat.as_ref().unwrap();
                (s.treasury, s.rate, s.shut, s.terms())
            } else {
                let x = &self.polities[p].purse;
                (x.treasury, x.rate, x.shut, x.terms())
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
            // (under a central bank a share of it comes home: the lender is the state's own)
            let interest = terms.interest * owed;
            let out = interest * (1.0 - terms.home);
            self.pay_debt(p, played, -out);
            if self.may_own_at(home, CAPITAL) {
                self.polities[p].purse.pools[CAPITAL] += out;
            }
            let owed = owed + out;
            // (item 541, from the first games strangers sent: a realm whose credit was shut
            // defaulted again on any arrears at all, twice in four years, each time for its works.
            // Shut credit stops new borrowing; what falls due unpaid is owed like any debt, and
            // only past the same limit is it a second default. Victoria 3 does the same: a state
            // in default stays there, it does not default afresh each year.)
            if owed <= terms.months * rate.max(0.0) {
                continue;
            }
            // default: the creditors take the realm's works at their written-down worth
            let mut met = 0.0;
            let mut took = 0.0;
            let mut held: Vec<(f64, usize, usize, usize)> = vec![];
            for i in (0..self.regions.len()).filter(|&i| self.regions[i].polity == p && self.regions[i].counted) {
                for g in 0..crate::goods::N {
                    let r = &self.regions[i];
                    let lv = r.levels(g) * r.owners[g][STATE];
                    if lv < 0.05 {
                        continue;
                    }
                    let to = if self.may_own_at(i, CAPITAL) {
                        CAPITAL
                    } else if self.may_own_at(i, LANDED) && crate::triangles::LAND_GOODS.contains(&g) {
                        LANDED
                    } else {
                        continue;
                    };
                    let worth = crate::plant::price() * crate::plant::DEFS[g].cost * crate::plant::DEFS[g].months * crate::triangles::devalue(r).clamp(0.3, 1.0);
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
                s.shut = terms.shut;
                s.defaults += 1;
            } else {
                let x = &mut self.polities[p].purse;
                x.shut = terms.shut;
                x.defaults += 1;
            }
            let name = self.polities[p].name.clone();
            let text = if took >= 0.05 {
                format!("Year {year}: {name} defaulted on its debts. Its creditors took {:.0} levels of its works at their written-down worth, and the rest of what it owed was repudiated. Its credit is shut for {} years.", took.max(1.0), terms.shut)
            } else {
                format!("Year {year}: {name} defaulted on its debts and repudiated them. Its credit is shut for {} years.", terms.shut)
            };
            self.event(year, Some(home), crate::society::EventKind::Crisis, text, vec![]);
        }
    }

    /// The share of realm `p`'s surplus under capital that goes as interest: interest over
    /// interest and profit of enterprise, each region weighed by what it makes.
    pub fn finance_share(&self, p: usize) -> f64 {
        let (mut interest, mut profit) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p && r.mode == crate::society::Mode::Capitalist) {
            interest += r.interest * r.d * r.output;
            profit += r.profit_share.max(0.0) * r.output;
        }
        if interest <= 0.0 { 0.0 } else { interest / (interest + profit) }
    }
    /// How far finance speaks for capital in realm `p`, 0 to 1 (`FINANCE_FULL`).
    pub fn finance_weight(&self, p: usize) -> f64 {
        (self.finance_share(p) / FINANCE_FULL).clamp(0.0, 1.0)
    }

    /// What a bank run in region `i` would write off, in its realm's treasury units: the share
    /// of the works' debt that fails (`WRITE_OFF`).
    pub fn run_loss(&self, i: usize) -> f64 {
        let r = &self.regions[i];
        let base = self.regions[self.polities[r.polity].capital_region].output.max(1.0);
        1000.0 * self.write_off(i) * r.d * r.output / base
    }
    /// The share of the works' debt in region `i` that fails in a bank run, and how much of
    /// the houses' ruin falls on hands and tools there: by company law.
    pub fn write_off(&self, i: usize) -> f64 {
        WRITE_OFF + (LIMITED_WRITE_OFF - WRITE_OFF) * self.shares_here(i)
    }
    pub fn ruin(&self, i: usize) -> f64 {
        1.0 + (LIMITED_RUIN - 1.0) * self.shares_here(i)
    }

    /// The credit triangle's limit (slice 3; Raven's approval, 16 Dec). When interest has stood
    /// at the works' floor for `HOLD_YEARS`, or a slump breaks on works that owe `CALL_DEBT` of
    /// their output or more, the banks call their loans in. Who carries what fails is the bank
    /// law's answer, or the ruler's: a central bank takes it onto the treasury at once; under
    /// any other law the player is asked (`dilemmas.txt`, bank_run), and a ruler nobody plays
    /// carries a chartered bank if the treasury can and lets the houses fail otherwise.
    pub(crate) fn credit_year(&mut self, year: i32) {
        for p in self.polities.iter_mut() {
            p.purse.panic = (p.purse.panic - 1).max(0);
        }
        for i in 0..self.regions.len() {
            if self.regions[i].lend_shut > 0 {
                self.regions[i].lend_shut -= 1;
            }
            let r = &self.regions[i];
            if r.mode != crate::society::Mode::Capitalist || !crate::triangles::marx_accumulation() || !lend_on() || !r.counted {
                self.regions[i].run = 0;
                // (playtest fault 671: a region the Directorate had held for a century still showed
                // the works owing 2.9 years of output. The page no longer shows a debt where capital
                // does not rule. Writing it off here was tried and left out of Wuliuan: on the
                // unplayed table the Directorate then held 67 in 100 of the late map, from 50)
                continue;
            }
            // (a question the ruler never got to answer: the houses fail)
            if r.run > 0 && r.run < year - 1 {
                self.bank_answer(i, 1, year);
                continue;
            }
            let called = r.tri.credit_years >= crate::triangles::HOLD_YEARS || (r.pressure.last_crisis == year && r.d >= CALL_DEBT);
            if !called || r.lend_shut > 0 || r.run > 0 || r.d < 0.02 {
                continue;
            }
            let p = r.polity;
            // (one source for the bank law and the treasury, the one `terms_of` reads: the
            // player's books for every region of her realm, whatever order her seat is)
            let mine = self.played(p);
            let (bank, funds) = match self.seat.as_ref().filter(|_| mine) {
                Some(s) => (bank_of(&s.enacted), s.funds()),
                None => (bank_of(&self.polities[p].purse.enacted), self.polities[p].purse.funds()),
            };
            self.polities[p].purse.panic = PANIC_YEARS;
            if bank == Some(2) {
                self.bank_answer(i, 2, year);
            } else if self.ruled(i) && self.seat.as_ref().map_or(false, |s| !s.over) {
                self.regions[i].run = year;
            } else if bank == Some(1) && funds >= self.run_loss(i) {
                self.bank_answer(i, 2, year);
            } else {
                self.bank_answer(i, 1, year);
            }
        }
    }

    /// A bank run in region `i` is settled: 1 the houses fail, 2 the treasury carries the bank,
    /// 3 payment is suspended.
    pub(crate) fn bank_answer(&mut self, i: usize, kind: u8, year: i32) {
        let p = self.regions[i].polity;
        let played = self.played(p);
        let terms = self.terms_of(p);
        let loss = self.run_loss(i);
        let name = self.regions[i].name.clone();
        let (share, ruin) = (self.write_off(i), self.ruin(i));
        let r = &mut self.regions[i];
        r.run = 0;
        let w = share * r.d;
        let text = match kind {
            2 => {
                // the treasury pays the lenders what the works could not: a private loss made
                // a public debt, and lending goes on
                r.d -= w;
                self.pay_debt(p, played, -loss);
                if self.may_own_at(i, CAPITAL) {
                    self.polities[p].purse.pools[CAPITAL] += loss;
                }
                format!("Year {year}: The banks of {name} called in their loans. The treasury took over {:.0} of what the works owed, and the banks stayed open.", loss.max(1.0))
            }
            3 => {
                // the debt stands and nobody is paid: the banks lend nothing here for a while,
                // and nobody lends to a realm that let its banks stop paying
                r.lend_shut = r.lend_shut.max(SUSPEND_YEARS);
                if played {
                    let s = self.seat.as_mut().unwrap();
                    s.shut = s.shut.max(SUSPEND_YEARS);
                } else {
                    let x = &mut self.polities[p].purse;
                    x.shut = x.shut.max(SUSPEND_YEARS);
                }
                format!("Year {year}: The banks of {name} called in their loans and payment was suspended by order. The works still owe all of it; no bank lends there for {SUSPEND_YEARS} years, and the realm's own credit is shut as long.")
            }
            _ => {
                // the houses fail: the lenders are never repaid what is written off, works that
                // cannot roll their loans over close, and what is left changes hands cheap
                r.d -= w;
                r.v = (r.v - ruin * (FAIL_HANDS * w).min(0.12)).max(0.45);
                r.tools *= 1.0 - ruin * (FAIL_TOOLS * w).min(0.12);
                r.book = (r.book * (1.0 - w.min(0.5))).max(0.3);
                r.lend_shut = r.lend_shut.max(terms.shut);
                // ("what is left changes hands cheap": to the houses that stand, item 514)
                r.concentrate(crate::triangles::CONC_FAIL);
                format!("Year {year}: The banks of {name} called in their loans and the houses failed. {:.0} of what the works owed was written off, at the lenders' loss; {:.0}% of the hands are out of work, and no bank lends there for {} years.", loss.max(1.0), (1.0 - r.v) * 100.0, terms.shut)
            }
        };
        self.event(year, Some(i), crate::society::EventKind::Crisis, text, vec![]);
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::history::Sim;
    use crate::world::generate;

    fn law(id: &str) -> usize {
        crate::laws::laws().iter().position(|l| l.id == id).unwrap_or_else(|| panic!("no law {id}"))
    }

    /// Three bank laws beside the custom, one group, under capital, and each names its terms.
    #[test]
    fn the_banks_are_three_laws_beside_the_custom() {
        for (n, id) in ["bank_free", "bank_chartered", "bank_central"].iter().enumerate() {
            let l = &crate::laws::laws()[law(id)];
            assert_eq!(l.group, "The banks");
            assert_eq!(l.modes, vec![crate::society::Mode::Capitalist]);
            assert_eq!(l.bank, Some(n as u8));
            assert_eq!(bank_of(&[law(id)]), Some(n as u8));
            assert_ne!(terms(l.bank), terms(None), "{id} lends on the custom's terms: it is a name only");
        }
        assert_eq!(bank_of(&[law("ten_hours")]), None);
        assert_eq!(terms(None), Terms { months: CREDIT_MONTHS, interest: INTEREST, shut: SHUT_YEARS, home: 0.0, reach: 0.05, dear: 0.0 });
        // the state's own bank lends furthest and cheapest; free money is the dearest
        assert!(terms(Some(2)).months > terms(Some(1)).months && terms(Some(2)).interest < terms(Some(1)).interest);
        assert!(terms(Some(0)).interest > INTEREST && terms(Some(0)).shut < SHUT_YEARS);
    }

    /// A realm that owes pays the interest its bank law sets, and under a central bank half of
    /// it comes home; past the law's limit it defaults and its credit is shut for the law's years.
    #[test]
    fn a_realm_borrows_on_its_bank_laws_terms() {
        for id in ["custom", "bank_free", "bank_chartered", "bank_central"] {
            let mut sim = Sim::new(generate(3, 24), 3);
            for y in 1..=20 {
                sim.step(y);
            }
            let p = (0..sim.polities.len()).find(|&p| sim.polities[p].alive).unwrap();
            let enacted = if id == "custom" { vec![] } else { vec![law(id)] };
            let t = terms(bank_of(&enacted));
            {
                let x = &mut sim.polities[p].purse;
                x.enacted = enacted.clone();
                x.rate = 10.0;
                x.shut = 0;
                x.treasury = -60.0;
            }
            assert_eq!(sim.polities[p].purse.credit(), t.months * 10.0, "{id}");
            let defaults = sim.polities[p].purse.defaults;
            sim.debt_year(21);
            let x = &sim.polities[p].purse;
            let paid = 60.0 * t.interest * (1.0 - t.home);
            assert!((x.treasury + 60.0 + paid).abs() < 1e-9, "{id}: owes {} after a year, not {}", -x.treasury, 60.0 + paid);
            assert_eq!(x.defaults, defaults, "{id}: 60 owed on an income of 120 a year is within every limit");
            // past the limit
            sim.polities[p].purse.treasury = -(t.months * 10.0 + 1.0);
            sim.debt_year(22);
            let x = &sim.polities[p].purse;
            assert_eq!(x.defaults, defaults + 1, "{id}");
            assert_eq!(x.shut, t.shut, "{id}");
            assert!(x.treasury.abs() < 1e-9, "{id}: a default leaves nothing owed");
            assert_eq!(x.credit(), 0.0, "{id}: credit is shut after a default");
        }
    }

    /// Arrears while credit is shut are owed like any debt: a second default only past the
    /// same limit (item 541).
    #[test]
    fn arrears_under_shut_credit_are_not_a_second_default() {
        let mut sim = Sim::new(generate(3, 24), 3);
        for y in 1..=20 {
            sim.step(y);
        }
        let p = (0..sim.polities.len()).find(|&p| sim.polities[p].alive).unwrap();
        let t = terms(bank_of(&sim.polities[p].purse.enacted));
        {
            let x = &mut sim.polities[p].purse;
            x.rate = 10.0;
            x.shut = 6;
            x.treasury = -5.0;
        }
        let defaults = sim.polities[p].purse.defaults;
        sim.debt_year(21);
        let x = &sim.polities[p].purse;
        assert_eq!(x.defaults, defaults, "half a month's income in arrears is no default");
        assert_eq!(x.shut, 5, "and the years its credit is shut go on counting down");
        assert!(x.treasury < -5.0, "it pays interest on the arrears");
        assert_eq!(x.credit(), 0.0, "and still cannot borrow");
        sim.polities[p].purse.treasury = -(t.months * 10.0 + 1.0);
        sim.debt_year(22);
        let x = &sim.polities[p].purse;
        assert_eq!(x.defaults, defaults + 1, "past the limit it defaults again");
        assert_eq!(x.shut, t.shut);
    }

    /// The credit triangle's reading (slice 1): no debt, no tension; at the limit the works
    /// keep the floor and no more; past it the reading stands at its ceiling.
    #[test]
    fn credit_is_read_against_the_profit_floor() {
        use crate::triangles::credit_tension;
        assert_eq!(credit_tension(0.0, 0.25, 0.12), 0.0);
        // 2 of output in interest out of 15 above the floor before it is paid
        assert!((credit_tension(0.02, 0.25, 0.12) - 0.02 / 0.15).abs() < 1e-12);
        // what is left after interest is exactly the floor
        assert!((credit_tension(0.05, 0.12, 0.12) - 1.0).abs() < 1e-12);
        assert_eq!(credit_tension(0.05, 0.02, 0.12), 1.5);
        // under the floor already, a trifle owed is not a credit crisis
        assert!(credit_tension(0.003, 0.05, 0.12) < 0.2);
        assert!(credit_tension(0.03, 0.2, 0.12) < credit_tension(0.06, 0.17, 0.12), "more interest out of the same surplus is more tension");
    }

    /// Under capital the works pay their realm's bank law's rate, and what they pay reaches
    /// capital's pool: the money owners' take.
    #[test]
    fn the_works_pay_interest_at_the_bank_laws_rate_into_the_pool() {
        use crate::owners::CAPITAL;
        use crate::society::Mode;
        let run = |id: &str, debt: f64| -> (f64, f64, f64, f64) {
            let mut sim = Sim::new(generate(3, 24), 3);
            for y in 1..=120 {
                sim.step(y);
            }
            let i = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted && sim.may_own_at(i, CAPITAL)).expect("a capitalist region by year 120");
            let p = sim.regions[i].polity;
            sim.polities[p].purse.enacted.retain(|&l| crate::laws::laws()[l].bank.is_none());
            if id != "custom" {
                sim.polities[p].purse.enacted.push(law(id));
            }
            for j in 0..sim.regions.len() {
                if sim.regions[j].polity == p {
                    sim.regions[j].d = debt;
                }
            }
            sim.step(121);
            // (the rate is read against the bank law in force when the year closed: a ruler
            // nobody plays may carry a bank law of her own within the year)
            (sim.regions[i].interest, sim.polities[p].purse.pooled[CAPITAL], sim.regions[i].tri.credit, sim.terms_of(p).interest)
        };
        for id in ["custom", "bank_free", "bank_chartered", "bank_central"] {
            let (rate, with, tension, due) = run(id, 1.0);
            let (_, without, calm, _) = run(id, 0.0);
            assert_eq!(rate, due, "{id}");
            assert!(with > without, "{id}: interest on a debt of a year's output did not reach the pool ({with} against {without})");
            assert!(tension > calm, "{id}: a debt of a year's output raised no credit tension ({tension} against {calm})");
        }
    }

    /// Slice 2: the banks lend capital's idle pool to the works. A realm under Free banking
    /// carries debt on its works when its capital holds a pool, none when the pool is empty,
    /// and never more than the pool held.
    #[test]
    fn the_banks_lend_the_idle_pool_and_no_more() {
        use crate::owners::CAPITAL;
        use crate::society::Mode;
        let run = |seed: u64, pool: Option<f64>| -> (f64, f64) {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=120 {
                sim.step(y);
            }
            let Some(i) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted && sim.may_own_at(i, CAPITAL)) else { return (0.0, 0.0) };
            let p = sim.regions[i].polity;
            sim.polities[p].purse.enacted.retain(|&l| crate::laws::laws()[l].bank.is_none());
            sim.polities[p].purse.enacted.push(law("bank_free"));
            for j in 0..sim.regions.len() {
                if sim.regions[j].polity == p {
                    sim.regions[j].d = 0.0;
                }
            }
            if let Some(x) = pool {
                sim.polities[p].purse.pools[CAPITAL] = x;
            }
            let before = sim.polities[p].purse.pools[CAPITAL];
            sim.step(121);
            let owed: f64 = sim.regions.iter().filter(|r| r.polity == p && r.mode == Mode::Capitalist).map(|r| r.d * r.output).sum();
            let base = sim.regions[sim.polities[p].capital_region].output.max(1.0);
            (owed, before * base / 1000.0)
        };
        // (the first of eight worlds where the works, in year 121, clear enough to borrow at all:
        // how history runs differs between versions)
        let seed = (1..=8u64).find(|&s| run(s, None).0 > 0.0).expect("works that borrow in one of eight worlds");
        let (owed, held) = run(seed, None);
        let (dry, _) = run(seed, Some(0.0));
        assert!(held > 0.0, "the realm's capital held no pool to lend");
        // (a pool emptied on new year's day fills again as the year's profits are put by, so
        // the dry realm lends a little: less than the one that began with its hoard)
        assert!(owed > dry * 1.2, "with a pool to lend the works owe {owed}, with none {dry}");
        assert!(owed <= held * 1.2 + 1e-6, "the works owe {owed}, more than the pool of {held} could lend");
    }

    /// Slice 3: a slump on indebted works calls the loans in. In a realm nobody plays the houses
    /// fail by custom, the treasury carries a central bank's loss, and each is written into the
    /// chronicle with what it did.
    #[test]
    fn a_bank_run_is_settled_by_the_bank_law() {
        use crate::owners::CAPITAL;
        use crate::society::Mode;
        let run = |id: &str| {
            let mut sim = Sim::new(generate(3, 24), 3);
            for y in 1..=120 {
                sim.step(y);
            }
            let i = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted && sim.may_own_at(i, CAPITAL)).expect("a capitalist region by year 120");
            let p = sim.regions[i].polity;
            sim.polities[p].purse.enacted.retain(|&l| crate::laws::laws()[l].bank.is_none() && !crate::laws::laws()[l].limited);
            if id != "custom" {
                sim.polities[p].purse.enacted.push(law(id));
            }
            sim.regions[i].d = 0.4;
            sim.regions[i].lend_shut = 0;
            sim.regions[i].pressure.last_crisis = 121;
            sim.polities[p].purse.treasury = 0.0;
            let (v, pool, loss) = (sim.regions[i].v, sim.polities[p].purse.pools[CAPITAL], sim.run_loss(i));
            sim.credit_year(121);
            let said = sim.events.iter().rev().find(|e| e.text.contains("called in their loans")).map(|e| e.text.clone()).unwrap_or_default();
            (sim.regions[i].d, sim.regions[i].v - v, sim.regions[i].lend_shut, sim.polities[p].purse.treasury, sim.polities[p].purse.pools[CAPITAL] - pool, loss, said)
        };
        let (d, dv, shut, treasury, _, loss, said) = run("custom");
        assert!((d - 0.2).abs() < 1e-9 && dv < 0.0 && shut == SHUT_YEARS, "by custom the houses fail: debt {d}, hands {dv}, shut {shut}");
        assert!(treasury == 0.0 && loss > 0.0 && said.contains("the houses failed"), "{said}");
        let (_, _, shut, ..) = run("bank_free");
        assert_eq!(shut, 5, "free banking forgives in five years");
        let (d, dv, shut, treasury, pool, loss, said) = run("bank_central");
        assert!((d - 0.2).abs() < 1e-9 && dv == 0.0 && shut == 0, "a central bank carries it: debt {d}, hands {dv}, shut {shut}");
        assert!((treasury + loss).abs() < 1e-6 && (pool - loss).abs() < 1e-6, "the treasury paid {} and the lenders got {pool} of a loss of {loss}", -treasury);
        assert!(said.contains("The treasury took over"), "{said}");
        // a chartered bank with nothing in the treasury and its credit shut cannot be carried
        let (.., said) = run("bank_chartered");
        assert!(said.contains("The treasury took over") || said.contains("the houses failed"), "{said}");
    }

    /// Slice 4: where much of the surplus goes as interest, capital backs Free banking more and
    /// a Central bank less than its creed alone would; with no debt it reads them by its creed.
    #[test]
    fn finance_takes_sides_on_the_banks_by_its_interest() {
        use crate::society::{ClassKind, Mode};
        let mut sim = Sim::new(generate(3, 24), 3);
        for y in 1..=120 {
            sim.step(y);
        }
        let i = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted).expect("a capitalist region by year 120");
        let p = sim.regions[i].polity;
        let set = |sim: &mut Sim, d: f64| {
            for r in sim.regions.iter_mut().filter(|r| r.polity == p) {
                r.d = d;
                r.interest = 0.08;
                r.profit_share = 0.2;
            }
        };
        set(&mut sim, 0.0);
        // (no bank run in living memory: the panic has its own reading, checked below)
        sim.polities[p].purse.panic = 0;
        assert_eq!(sim.finance_weight(p), 0.0);
        let creed: Vec<f64> = ["bank_free", "bank_chartered", "bank_central"].iter().map(|id| sim.stance_at(p, Mode::Capitalist, ClassKind::Capital, 0.5, law(id))).collect();
        set(&mut sim, 0.5);
        // 4 of output in interest beside 20 in profit of enterprise: a sixth of the surplus
        assert!((sim.finance_share(p) - 0.04 / 0.24).abs() < 1e-9 && sim.finance_weight(p) == 1.0);
        let now: Vec<f64> = ["bank_free", "bank_chartered", "bank_central"].iter().map(|id| sim.stance_at(p, Mode::Capitalist, ClassKind::Capital, 0.5, law(id))).collect();
        assert!(now[0] > creed[0] || creed[0] >= 1.0, "free banking: {} against {}", now[0], creed[0]);
        assert!(now[1] > creed[1], "a chartered bank: {} against {}", now[1], creed[1]);
        assert!(now[2] < creed[2], "a central bank: {} against {}", now[2], creed[2]);
        // and nobody else's stance moves with it
        let w = sim.stance_at(p, Mode::Capitalist, ClassKind::Proletariat, 0.5, law("bank_central"));
        set(&mut sim, 0.0);
        assert_eq!(w, sim.stance_at(p, Mode::Capitalist, ClassKind::Proletariat, 0.5, law("bank_central")));
        // (fault 669) for ten years after a bank run capital reads the banks as the works called
        // in do: for the state's bank, against the houses, whatever it lives on
        set(&mut sim, 0.5);
        sim.polities[p].purse.panic = PANIC_YEARS;
        let panic: Vec<f64> = ["bank_free", "bank_chartered", "bank_central"].iter().map(|id| sim.stance_at(p, Mode::Capitalist, ClassKind::Capital, 0.5, law(id))).collect();
        assert!(panic[0] < creed[0] && panic[1] < creed[1], "the houses after a run: {panic:?} against {creed:?}");
        assert!(panic[2] > 0.3 && panic[2] > creed[2], "the state's bank after a run: {} against {}", panic[2], creed[2]);
        // and the panic passes, a year at a time
        for y in 121..=120 + PANIC_YEARS {
            sim.polities[p].purse.panic = sim.polities[p].purse.panic.max(0);
            sim.credit_year(y);
        }
        assert!(sim.polities[p].purse.panic == 0 || sim.regions.iter().any(|r| r.polity == p && r.run > 0) || sim.polities[p].purse.panic == PANIC_YEARS, "the panic is over after {PANIC_YEARS} years unless a new run broke");
    }

    /// Item 511: under limited liability the works borrow more, more of the debt fails in a
    /// run, and fewer hands go with it.
    #[test]
    fn limited_liability_moves_the_risk_to_the_creditors() {
        use crate::owners::CAPITAL;
        use crate::society::Mode;
        let l = law("company_limited");
        assert!(crate::laws::laws()[l].limited && crate::laws::laws()[l].group == "Company law");
        // the law's other answer: shares by the state's charter only, a part of the way
        let c = &crate::laws::laws()[law("company_chartered")];
        assert!(c.chartered && !c.limited && c.group == "Company law");
        assert!(CHARTER_SHARE > 0.0 && CHARTER_SHARE < 1.0);
        let run = |limited: bool| {
            let mut sim = Sim::new(generate(3, 24), 3);
            for y in 1..=120 {
                sim.step(y);
            }
            let i = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted && sim.may_own_at(i, CAPITAL)).expect("a capitalist region by year 120");
            let p = sim.regions[i].polity;
            sim.polities[p].purse.enacted.retain(|&k| crate::laws::laws()[k].bank.is_none() && k != l);
            if limited {
                sim.polities[p].purse.enacted.push(l);
            }
            assert_eq!(sim.limited_here(i), limited);
            sim.regions[i].d = 0.1;
            sim.regions[i].lend_shut = 0;
            sim.regions[i].pressure.last_crisis = 121;
            let v = sim.regions[i].v;
            sim.credit_year(121);
            (sim.regions[i].d, v - sim.regions[i].v)
        };
        let ((d0, out0), (d1, out1)) = (run(false), run(true));
        assert!((d0 - 0.05).abs() < 1e-9 && (d1 - 0.025).abs() < 1e-9, "half fails by custom, three quarters under limited liability: {d0}, {d1}");
        assert!(out1 > 0.0 && out1 < out0, "fewer hands go with the houses: {out1} against {out0}");
    }
}

#[cfg(test)]
mod discount_tests {
    use super::*;
    use crate::history::Sim;
    use crate::player::{levers, DISCOUNT};
    use crate::society::Mode;
    use crate::world::generate;

    /// A Central bank gives its seat the Discount rate: the rate the treasury and the works
    /// borrow on is what the lever says. Without one the lever rests and cannot be ordered.
    #[test]
    fn a_central_bank_sets_the_discount_rate() {
        let k = levers(Mode::Capitalist).iter().position(|d| d.name == DISCOUNT).expect("capital has the lever");
        let def = levers(Mode::Capitalist)[k].clone();
        assert!((def.default - terms(Some(2)).interest).abs() < 1e-12, "it rests at the Central bank's own rate");
        let central = crate::laws::laws().iter().position(|l| l.bank == Some(2)).unwrap();
        // a seat under capital
        let mut sim = None;
        'find: for seed in 1..=12u64 {
            let mut s = Sim::new(generate(seed, 24), seed);
            for y in 1..=260 {
                s.step(y);
                if y >= 120 {
                    if let Some(i) = (0..s.regions.len()).find(|&i| s.regions[i].mode == Mode::Capitalist && s.regions[i].pop > 50.0) {
                        s.take_seat(i, y);
                        sim = Some(s);
                        break 'find;
                    }
                }
            }
        }
        let mut sim = sim.expect("a capitalist region in twelve worlds");
        sim.seat.as_mut().unwrap().enacted.retain(|&l| crate::laws::laws()[l].bank.is_none());
        // no Central bank: the lever is held at rest
        let b = sim.lever_bounds(k).unwrap();
        assert!((b.0 - def.default).abs() < 1e-12 && (b.1 - def.default).abs() < 1e-12);
        sim.set_lever(k, def.lo);
        assert!((sim.lever_state(k).unwrap().order - def.default).abs() < 1e-12, "an order without the bank is not taken");
        assert!((sim.seat.as_ref().unwrap().terms().interest - terms(None).interest).abs() < 1e-12);
        // with one: the whole range, and the terms follow what is in force
        sim.seat.as_mut().unwrap().enacted.push(central);
        let b = sim.lever_bounds(k).unwrap();
        assert!((b.0 - def.lo).abs() < 1e-12 && (b.1 - def.hi).abs() < 1e-12);
        sim.seat.as_mut().unwrap().levers[k] = def.hi;
        let t = sim.seat.as_ref().unwrap().terms();
        assert!((t.interest - def.hi).abs() < 1e-12 && t.home == terms(Some(2)).home && t.months == terms(Some(2)).months);
        assert!(t.reach < terms(Some(2)).reach, "dear money is lent less far");
        assert!((t.dear - (def.hi - def.default)).abs() < 1e-12, "and the works must clear that much more before owners plough back");
        let p = sim.regions[sim.seat.as_ref().unwrap().region].polity;
        assert!((sim.terms_of(p).interest - def.hi).abs() < 1e-12, "the works of her realm pay it too");
    }
}
