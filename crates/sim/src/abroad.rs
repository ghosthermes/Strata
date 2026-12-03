//! Export of capital (item 40): the ownership table and the rights. Raven tapped "Build it as
//! drafted" on 2 Dec; the engine thread supplies the source (what accumulation cannot place at
//! home, `Purse::surplus_capital`) and pays home what the levels held abroad draw.
//!
//! Thesis (Victoria 3): a country with investment rights in another builds there out of its
//! own investment pool; the buildings are its owners', what they earn is paid home, and a
//! subject grants the rights to its overlord without being asked. Nationalising them is a
//! diplomatic affront.
//! Counter (Lenin, *Imperialism*, ch. 4): the export of capital is not a trade in goods. It is
//! what a ripe capitalism does with the surplus it cannot place at home at the going rate of
//! profit: it builds where labour, land and ore are cheap, and holds what it built. A table of
//! buildings that changes owner on a button says nothing about why capital goes, or what the
//! holding does to the country that hosts it.
//! Synthesis: why capital goes and what it draws is the engine's (its surplus, its rate of
//! profit, the dividend paid home). What it holds is a share of the host's plant, kept level by
//! level like any owner's, standing under the host's law: where the host's order suffers no
//! capital of its own (the lords) foreign capital still stands as a concession, the
//! capitulations of the old empires; where the order suffers none at all (councils, a
//! Directorate) it is taken when the order comes. A host may also seize it outright, with
//! nothing paid, and the realm it belonged to remembers. Same rules in every realm (item 291).

use crate::goods::N;
use crate::history::{Region, Sim};
use crate::owners::{CAPITAL, STATE};
use crate::plant::{Site, DEFS, SITES};
use crate::society::EventKind;
use crate::society::Mode;

/// A grant of investment rights: realm `to` lets the capital of realm `from` build in its land.
#[derive(Clone, Debug, PartialEq)]
pub struct Right {
    pub from: usize,
    pub to: usize,
    pub since: i32,
}

/// The most grants a realm's capital holds at once.
pub const RIGHTS_MAX: usize = 3;
/// A ruler nobody plays seizes what one realm's capital holds in its land once it is this share
/// of all its building levels, unless it is that realm's subject or the weaker of the two.
pub const SEIZE_AT: f64 = 0.35;
/// Years a realm remembers a seizure of its capital, and how much readier it is to declare war
/// on the realm that seized it while it remembers (`history::Sim::ruler_wars`).
pub const SEIZED_YEARS: i32 = 20;
pub const SEIZED_KEEN: f64 = 2.0;
/// How much the rate of profit in a host region counts against how short it is of a good when
/// capital chooses where to build abroad.
pub const PROFIT_PULL: f64 = 2.0;

impl Region {
    /// Nothing of building `g` here is held from abroad any more.
    pub(crate) fn clear_abroad(&mut self, g: usize) {
        for a in self.abroad.iter_mut() {
            a.1[g] = 0.0;
        }
    }

    /// Capital's levels of `g` grew at home: each realm abroad holds `ratio` of the share it held.
    pub(crate) fn dilute_abroad(&mut self, g: usize, ratio: f64) {
        for a in self.abroad.iter_mut() {
            a.1[g] *= ratio.clamp(0.0, 1.0);
        }
    }

    /// Capital's share of `g` was `c0` before some levels passed to it at home (a sale, a
    /// default): what is held from abroad is diluted to match.
    pub(crate) fn capital_grew(&mut self, g: usize, c0: f64) {
        let c1 = self.owners[g][CAPITAL];
        if c1 > c0 + 1e-12 {
            self.dilute_abroad(g, c0 / c1);
        }
    }

    /// A level of `g` capital from realm `q` raised here has just been added to capital's share
    /// (`own_change` diluted the rest): it is `q`'s.
    pub(crate) fn credit_abroad(&mut self, g: usize, q: usize) {
        let cap = self.owners[g][CAPITAL] * self.levels(g);
        if cap <= 1e-9 {
            return;
        }
        let add = (1.0 / cap).min(1.0);
        match self.abroad.iter_mut().find(|a| a.0 == q) {
            Some(a) => a.1[g] += add,
            None => {
                let mut v = [0.0; N];
                v[g] = add;
                self.abroad.push((q, v));
            }
        }
        let all: f64 = self.abroad.iter().map(|a| a.1[g]).sum();
        if all > 1.0 {
            for a in self.abroad.iter_mut() {
                a.1[g] /= all;
            }
        }
    }

    /// The share of capital's levels of `g` held from abroad.
    pub fn foreign(&self, g: usize) -> f64 {
        self.abroad.iter().map(|a| a.1[g]).sum::<f64>().min(1.0)
    }

    /// The levels of building `g` here that realm `q`'s capital holds.
    pub fn held_from(&self, q: usize, g: usize) -> f64 {
        self.abroad
            .iter()
            .find(|a| a.0 == q)
            .map_or(0.0, |a| a.1[g] * self.owners[g][CAPITAL] * self.levels(g))
    }

    /// For each realm whose capital holds buildings here, the share of all building levels here
    /// that it holds. (`owned()` counts them in capital's share: the engine pays this much of
    /// what capital draws here home to each.)
    pub fn owned_abroad(&self) -> Vec<(usize, f64)> {
        let all: f64 = (0..N).map(|g| self.levels(g)).sum();
        if all <= 0.0 || !self.counted {
            return vec![];
        }
        self.abroad
            .iter()
            .map(|a| {
                (
                    a.0,
                    (0..N)
                        .map(|g| a.1[g] * self.owners[g][CAPITAL] * self.levels(g))
                        .sum::<f64>()
                        / all,
                )
            })
            .filter(|a| a.1 > 1e-9)
            .collect()
    }
}

impl Sim {
    /// The engine's hook (item 40): `amount` of what accumulation in realm `p` could not place
    /// at home this year, in the region's output units, as `pool_income` takes them. Waits in
    /// `Purse::surplus_capital` until the year's end puts it in the export fund.
    pub fn export_income(&mut self, p: usize, amount: f64) {
        let base = self.regions[self.polities[p].capital_region]
            .output
            .max(1.0);
        self.polities[p].purse.surplus_capital += 1000.0 * amount / base;
    }

    /// Does the order in region `i` suffer capital from abroad? Under capital, where the laws
    /// let capital own; under the lords, as a concession; under no other order.
    pub fn hosts_foreign(&self, i: usize) -> bool {
        match self.regions[i].mode {
            Mode::Tributary => true,
            Mode::Capitalist => self.may_own_at(i, CAPITAL),
            _ => false,
        }
    }

    /// Realms whose capital in region `i` stands under the order there (see `expropriate`).
    pub(crate) fn shield_at(&self, i: usize) -> Vec<usize> {
        if !self.hosts_foreign(i) {
            return vec![];
        }
        self.regions[i].abroad.iter().map(|a| a.0).collect()
    }

    /// May the capital of realm `from` build in realm `to`: rights granted, or `to` is its
    /// subject, and the two are not at war.
    pub fn may_invest(&self, from: usize, to: usize) -> bool {
        from != to
            && self.polities[from].alive
            && self.polities[to].alive
            && !self.at_war(from, to)
            && (self.overlord_of(to) == Some(from)
                || self.rights.iter().any(|r| r.from == from && r.to == to))
    }

    /// May realm `p`'s capital go abroad at all: its home order lets capital own.
    pub fn exports_capital(&self, p: usize) -> bool {
        let home = self.polities[p].capital_region;
        self.polities[p].alive && self.regions[home].polity == p && self.may_own_at(home, CAPITAL)
    }

    /// Would realm `host`'s rulers grant `from`'s capital investment rights if asked: its order
    /// suffers foreign capital, the two are at peace, its border is not shut to `from`, and it
    /// has not seized `from`'s holdings within memory (nor been seized from).
    pub fn grants(&self, host: usize, from: usize, year: i32) -> bool {
        if host == from
            || !self.polities[host].alive
            || !self.exports_capital(from)
            || self.at_war(host, from)
        {
            return false;
        }
        if !self.hosts_foreign(self.polities[host].capital_region) {
            return false;
        }
        let modes: Vec<Mode> = (0..self.polities.len())
            .map(|p| {
                if self.polities[p].alive {
                    self.polity_mode(p)
                } else {
                    Mode::Collapsed
                }
            })
            .collect();
        if self.stance_toward(host, from, &modes) >= 2 {
            return false;
        }
        let fresh = |a: usize, b: usize| {
            self.polities[a]
                .purse
                .seized_by
                .get(&b)
                .is_some_and(|&y| year - y < SEIZED_YEARS)
        };
        !fresh(from, host)
    }

    /// `from` asks `host` for investment rights; granted if `grants` says so, in every realm
    /// alike. Returns whether they stand.
    pub fn seek_rights(&mut self, from: usize, host: usize, year: i32) -> bool {
        if self.may_invest(from, host) {
            return true;
        }
        if self.rights.iter().filter(|r| r.from == from).count() >= RIGHTS_MAX
            || !self.grants(host, from, year)
        {
            return false;
        }
        self.rights.push(Right {
            from,
            to: host,
            since: year,
        });
        true
    }

    /// `host` grants `from`'s capital investment rights in its land unasked (not offered as a
    /// lever: see `abroad_year`).
    pub fn grant_rights(&mut self, host: usize, from: usize, year: i32) -> bool {
        if host == from
            || !self.exports_capital(from)
            || self.at_war(host, from)
            || self.rights.iter().any(|r| r.from == from && r.to == host)
        {
            return false;
        }
        if self.rights.iter().filter(|r| r.from == from).count() >= RIGHTS_MAX {
            return false;
        }
        self.rights.push(Right {
            from,
            to: host,
            since: year,
        });
        true
    }

    /// `host` revokes the rights it gave `from`: nothing new is built, what stands stays.
    pub fn revoke_rights(&mut self, host: usize, from: usize) -> bool {
        let n = self.rights.len();
        self.rights.retain(|r| !(r.from == from && r.to == host));
        self.rights.len() < n
    }

    /// Levels realm `q`'s capital holds in realm `host`.
    pub fn held_in(&self, q: usize, host: usize) -> f64 {
        self.regions
            .iter()
            .filter(|r| r.polity == host)
            .map(|r| (0..N).map(|g| r.held_from(q, g)).sum::<f64>())
            .sum()
    }

    /// Every realm where `q`'s capital holds buildings, and how many levels.
    pub fn holdings_of(&self, q: usize) -> Vec<(usize, f64)> {
        let mut out: Vec<(usize, f64)> = vec![];
        for r in &self.regions {
            let lv: f64 = (0..N).map(|g| r.held_from(q, g)).sum();
            if lv > 1e-6 {
                match out.iter_mut().find(|x| x.0 == r.polity) {
                    Some(x) => x.1 += lv,
                    None => out.push((r.polity, lv)),
                }
            }
        }
        out
    }

    /// `host` seizes everything `from`'s capital holds in its land: the levels become the
    /// realm's, nothing is paid, the rights end, and `from` remembers. Returns the levels taken.
    pub fn seize(&mut self, host: usize, from: usize, year: i32) -> f64 {
        let mut took = 0.0;
        for i in 0..self.regions.len() {
            let r = &mut self.regions[i];
            if r.polity != host {
                continue;
            }
            let Some(k) = r.abroad.iter().position(|a| a.0 == from) else {
                continue;
            };
            let (_, f) = r.abroad.remove(k);
            for g in 0..N {
                if f[g] <= 0.0 {
                    continue;
                }
                let c0 = r.owners[g][CAPITAL];
                let s = c0 * f[g];
                took += s * r.levels(g);
                r.owners[g][CAPITAL] -= s;
                r.owners[g][STATE] += s;
                let rest = 1.0 - f[g];
                for a in r.abroad.iter_mut() {
                    a.1[g] = if rest > 1e-9 {
                        (a.1[g] / rest).min(1.0)
                    } else {
                        0.0
                    };
                }
            }
        }
        self.revoke_rights(host, from);
        let regions = &self.regions;
        self.polities[from]
            .purse
            .abroad_sites
            .retain(|s| regions[s.region].polity != host);
        if took > 0.0 {
            self.polities[from].purse.seized_by.insert(host, year);
            let text = format!(
                "Year {}: The {} seized what capital from the {} held in its land: {:.0} levels of building, with nothing paid.",
                year, self.polities[host].name, self.polities[from].name, took
            );
            let at = self.polities[host].capital_region;
            self.event(year, Some(at), EventKind::CapitalExport, text, vec![]);
        }
        took
    }

    /// The year of capital abroad, after the owners' year: what the engine set aside goes into
    /// each realm's export fund, rulers nobody plays seek rights where they can and seize what
    /// has grown too large, and each fund orders buildings in the hosts that will have them.
    pub(crate) fn abroad_year(&mut self, year: i32) {
        // what a change of order took this year
        for (i, q, lv) in std::mem::take(&mut self.seized) {
            let host = self.regions[i].polity;
            if lv < 0.05 || q >= self.polities.len() {
                continue;
            }
            let first = self.polities[q].purse.seized_by.get(&host) != Some(&year);
            self.polities[q].purse.seized_by.insert(host, year);
            if first {
                let text = format!(
                    "Year {}: The new order in {} took what capital from the {} held there.",
                    year, self.regions[i].name, self.polities[q].name
                );
                self.event(year, Some(i), EventKind::CapitalExport, text, vec![]);
            }
        }
        // a realm that took the land its capital held is home again; the dead hold nothing
        let alive: Vec<bool> = self.polities.iter().map(|p| p.alive).collect();
        for r in self.regions.iter_mut() {
            let pol = r.polity;
            r.abroad
                .retain(|a| a.0 != pol && alive[a.0] && a.1.iter().any(|&f| f > 1e-9));
        }
        self.rights.retain(|r| alive[r.from] && alive[r.to]);
        let np = self.polities.len();
        for p in 0..np {
            if !self.polities[p].alive {
                continue;
            }
            let exports = self.exports_capital(p);
            {
                let x = &mut self.polities[p].purse;
                let came = std::mem::take(&mut x.surplus_capital);
                x.export_mean = 0.8 * x.export_mean + 0.2 * came;
                x.export_fund += came;
                // (what finds no host in `FUND_YEARS` is spent at home after all)
                x.export_fund = x.export_fund.min(crate::rulers::FUND_YEARS * x.export_mean);
                if !exports {
                    x.export_fund = 0.0;
                    x.abroad_sites.clear();
                    continue;
                }
            }
            let sites: Vec<Site> = std::mem::take(&mut self.polities[p].purse.abroad_sites);
            let kept: Vec<Site> = sites
                .into_iter()
                .filter(|s| self.site_abroad_ok(p, s.region))
                .collect();
            self.polities[p].purse.abroad_sites = kept;
            let cheapest = (0..N)
                .map(|g| crate::plant::price() * DEFS[g].cost * DEFS[g].months)
                .fold(f64::MAX, f64::min);
            if self.polities[p].purse.export_fund < cheapest {
                continue;
            }
            // capital asks the neighbours for rights, one a year, the player's realm's as any
            // other's (item 40: no lever measured 15% on the bite check, so none is offered)
            if !self
                .rights
                .iter()
                .any(|r| r.from == p && self.may_invest(p, r.to))
            {
                for q in self.neighbours_of(p) {
                    if !self.may_invest(p, q) && self.seek_rights(p, q, year) {
                        break;
                    }
                }
            }
            self.place_abroad(p);
        }
        // rulers nobody plays seize what has grown too large in their land
        for host in 0..np {
            if !self.polities[host].alive || self.played(host) {
                continue;
            }
            let all: f64 = self
                .regions
                .iter()
                .filter(|r| r.polity == host)
                .map(|r| (0..N).map(|g| r.levels(g)).sum::<f64>())
                .sum();
            if all <= 0.0 {
                continue;
            }
            let from: Vec<usize> = {
                let mut v: Vec<usize> = self
                    .regions
                    .iter()
                    .filter(|r| r.polity == host)
                    .flat_map(|r| r.abroad.iter().map(|a| a.0))
                    .collect();
                v.sort_unstable();
                v.dedup();
                v
            };
            for q in from {
                if self.overlord_of(host) == Some(q) || self.held_in(q, host) < SEIZE_AT * all {
                    continue;
                }
                if self.military(host) >= self.military(q) {
                    self.seize(host, q, year);
                }
            }
        }
    }

    /// Can realm `p`'s capital keep building in region `i`?
    fn site_abroad_ok(&self, p: usize, i: usize) -> bool {
        let r = &self.regions[i];
        r.polity != p
            && r.counted
            && r.mode != Mode::Collapsed
            && self.may_invest(p, r.polity)
            && self.hosts_foreign(i)
    }

    /// Realm `p`'s capital orders what its fund will pay for abroad, `SITES` at most on order:
    /// in a region of a realm that lets it, the building that region is shortest of, weighed
    /// with the rate of profit there.
    fn place_abroad(&mut self, p: usize) {
        let k = crate::plant::price();
        while self.polities[p].purse.abroad_sites.len() < SITES {
            let x = &self.polities[p].purse;
            let mut best: Option<(f64, usize, usize)> = None;
            for i in 0..self.regions.len() {
                if !self.site_abroad_ok(p, i) {
                    continue;
                }
                let r = &self.regions[i];
                for g in 0..N {
                    if r.housed(g) >= 0.98
                        || x.abroad_sites.iter().any(|s| s.region == i && s.good == g)
                    {
                        continue;
                    }
                    let m = &r.market;
                    let want = m.shortage[g] + 0.5 * (m.price[g] - 1.0).max(0.0);
                    if want < crate::rulers::WANT {
                        continue;
                    }
                    let score = want + PROFIT_PULL * r.profit_rate.max(0.0);
                    if best.map(|b| score > b.0).unwrap_or(true) {
                        best = Some((score, i, g));
                    }
                }
            }
            let Some((_, i, g)) = best else { return };
            let price = k * DEFS[g].cost * DEFS[g].months;
            let x = &mut self.polities[p].purse;
            if x.export_fund < price {
                return;
            }
            x.export_fund -= price;
            x.abroad_sites.push(Site {
                region: i,
                good: g,
                owner: CAPITAL,
                done: 0.0,
            });
        }
    }
}

impl Sim {
    /// Does realm `p` remember `q` seizing its capital (`SEIZED_YEARS`)?
    pub fn wronged_by(&self, p: usize, q: usize, year: i32) -> bool {
        self.polities[p]
            .purse
            .seized_by
            .get(&q)
            .is_some_and(|&y| year - y < SEIZED_YEARS)
    }
}
