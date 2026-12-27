//! Trade agreements (item 716, the world market's engine layer; Ghosthermes approved the design
//! on 26 Dec 2026).
//!
//! Thesis (Victoria 3): treaties carry articles, and one of them opens a market. Counter: a
//! treaty a ruler signs on a button is free trade without the fight over the law, and the
//! historical open door was mostly forced: Nanking 1842, Kanagawa 1854, Ganghwa 1876.
//! Synthesis: one article, in two forms. Two realms may sign that the goods each of them names
//! cross freely both ways for ten years, whatever their trade laws say; a ruler nobody plays
//! signs when it gains by it, and at home the owners of the trades it opens lose standing and
//! remember who opened them. Or the open door is a concession at a peace table: the loser's
//! border opens to the winner's goods, and the winner's stays as its own law has it.
//!
//! `STRATA_ACCORDS=off` (native only), or `accords = 0` on the balance sheet: no realm signs.
use crate::balance::sheet;
use crate::goods::{needs, CALLS, N, NAMES};
use crate::history::Sim;
use crate::society::{EventKind, Mode};
use crate::works::{PORT, ROAD};

/// The most agreements a realm keeps at once, as with investment rights.
pub const MOST: usize = 3;
/// Years an agreement runs.
pub const TERM: i32 = 10;
/// A ruler this alarmed by a realm signs nothing with it.
pub const ALARMED: f64 = 0.25;
/// What the winner of a war may name at an open door.
pub const DOOR_GOODS: usize = 3;

/// Goods that cross freely between two realms.
#[derive(Clone, Debug, PartialEq)]
pub struct Accord {
    pub a: usize,
    pub b: usize,
    /// The goods, a bit each.
    pub goods: u8,
    pub until: i32,
    /// An open door forced at a peace: only `b`'s border is opened (`a` won).
    pub forced: bool,
}

pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_ACCORDS").map(|x| x != "off").unwrap_or(true) && sheet().accords > 0.0)
}

/// Goods in a set of them, in words.
pub fn words(goods: u8) -> String {
    let l: Vec<&str> = (0..N).filter(|g| goods & (1 << g) != 0).map(|g| NAMES[g]).collect();
    match l.len() {
        0 => "nothing".into(),
        1 => l[0].into(),
        n => format!("{} and {}", l[..n - 1].join(", "), l[n - 1]),
    }
}

impl Sim {
    /// The goods for which realm `p`'s own border stands open to realm `q` by agreement.
    pub fn opened(&self, p: usize, q: usize) -> u8 {
        self.accords.iter().filter(|x| (x.a, x.b) == (q, p) || (!x.forced && (x.a, x.b) == (p, q))).fold(0, |m, x| m | x.goods)
    }

    pub fn accord_between(&self, p: usize, q: usize) -> Option<&Accord> {
        self.accords.iter().find(|x| (x.a, x.b) == (p, q) || (x.a, x.b) == (q, p))
    }

    /// What an open door would add to a year's trade between realms `p` and `q`, good by good:
    /// the price gap on each lane times what more the merchants would carry over it. First what
    /// `p` would sell to `q`, then what `q` would sell to `p`. The market's own rule for what
    /// merchants carry (`goods::ARBITRAGE`), read from last week's prices.
    pub fn door_gain(&self, p: usize, q: usize) -> [[f64; N]; 2] {
        let mut out = [[0.0; N]; 2];
        for a in (0..self.regions.len()).filter(|&a| self.regions[a].polity == p) {
            for &(b, sea) in &self.links_of[a] {
                let (ra, rb) = (&self.regions[a], &self.regions[b]);
                if rb.polity != q || ra.mode == Mode::Collapsed || rb.mode == Mode::Collapsed {
                    continue;
                }
                let built = if sea { 1.2 * (1.0 + 0.2 * (ra.level(PORT) + rb.level(PORT)) as f64) } else { 1.0 + 0.25 * (ra.level(ROAD) + rb.level(ROAD)) as f64 };
                let open = (0.3 * sheet().accord_widens * built).min(0.95);
                let now = self.carried.iter().find(|c| c.2 == sea && ((c.0, c.1) == (a, b) || (c.0, c.1) == (b, a)));
                for g in 0..N {
                    let (pa, pb) = (ra.market.price[g], rb.market.price[g]);
                    let gap = (pb - pa) / (pa + pb).max(1e-6);
                    let past = gap.abs() - crate::goods::ARB_FRICTION;
                    if past <= 0.0 {
                        continue;
                    }
                    let from = if gap > 0.0 { &ra.market } else { &rb.market };
                    let would = (crate::goods::arbitrage() * open * past * 0.5 * (ra.market.supply[g] + rb.market.supply[g])).min(crate::goods::ARB_SHARE * from.supply[g]);
                    let does = now.map_or(0.0, |c| c.3[g] * if (c.0 == a) == (gap > 0.0) { 1.0 } else { -1.0 }).max(0.0);
                    out[(gap < 0.0) as usize][g] += (would - does).max(0.0) * (pb - pa).abs() * CALLS as f64;
                }
            }
        }
        out
    }

    /// What realm `p`'s rulers reckon they gain by an open door for `goods`, `sells` being what
    /// it would sell and `buys` what it would buy (`door_gain`). What is sold dearer abroad is
    /// gain. What comes in cheaper is gain where works are run for use; where they are run for
    /// their owners it is the owners' loss, as far as the rulers are the owners.
    fn door_worth(&self, p: usize, sells: &[f64; N], buys: &[f64; N], goods: u8) -> f64 {
        let mode = self.polity_mode(p);
        let own = |g: usize| {
            if !matches!(mode, Mode::Tributary | Mode::Capitalist) {
                return 0.0;
            }
            let k = crate::owners::founder(mode);
            let (mut held, mut all) = (0.0, 0.0);
            for r in self.regions.iter().filter(|r| r.polity == p) {
                held += r.owners[g][k] * r.levels(g);
                all += r.levels(g);
            }
            if all > 0.0 { held / all } else { 1.0 }
        };
        (0..N).filter(|g| goods & (1 << g) != 0).map(|g| sells[g] + if buys[g] > 0.0 { buys[g] * (1.0 - 2.0 * own(g)) } else { 0.0 }).sum()
    }

    /// Would realm `p`'s rulers gain by an agreement with `q` for `goods`?
    pub(crate) fn accord_gains(&self, p: usize, q: usize, goods: u8) -> bool {
        let gain = self.door_gain(p, q);
        self.door_worth(p, &gain[0], &gain[1], goods) > 0.0
    }

    /// The goods an agreement between `p` and `q` would carry if `p` names `g`: `g`, and the good
    /// that would cross the most the other way, so that each side has one to sell.
    pub fn accord_goods(&self, g: usize, gain: &[[f64; N]; 2]) -> u8 {
        let back = &gain[(gain[0][g] >= gain[1][g]) as usize];
        let other = (0..N).filter(|&k| k != g && back[k] > 0.0).max_by(|&a, &b| back[a].partial_cmp(&back[b]).unwrap());
        (1 << g) | other.map_or(0, |k| 1 << k)
    }

    /// May `p` and `q` sign at all: two living realms at peace, neither the other's subject, no
    /// agreement between them yet, and room for one more on both sides.
    pub fn accord_free(&self, p: usize, q: usize) -> bool {
        let count = |p: usize| self.accords.iter().filter(|x| x.a == p || (x.b == p && !x.forced)).count();
        on() && p != q && self.polities[p].alive && self.polities[q].alive && !self.at_war(p, q) && self.embargoed(p, q).is_none() && self.accord_between(p, q).is_none() && count(p) < MOST && count(q) < MOST
    }

    /// Would realm `q`'s rulers sign with `p` for `goods`? Why not, if they would not: 1 they
    /// cannot sign, 2 they are alarmed by `p`, 3 they remember a seizure or a broken word,
    /// 4 they would not gain (rulers who lean on `p` do not count it: item 718). 0 is yes.
    pub fn accord_answer(&self, q: usize, p: usize, goods: u8, gain: &[[f64; N]; 2], year: i32) -> u8 {
        if !self.accord_free(p, q) {
            1
        } else if self.alarm_toward(q, p) >= ALARMED {
            2
        } else if self.wronged_by(q, p, year) {
            3
        } else if self.lean(q, p).is_none() && self.door_worth(q, &gain[1], &gain[0], goods) <= 0.0 {
            4
        } else {
            0
        }
    }

    fn sign(&mut self, p: usize, q: usize, goods: u8, year: i32) {
        self.accords.push(Accord { a: p, b: q, goods, until: year + TERM, forced: false });
        let text = format!("Year {}: The {} and the {} signed a trade agreement: {} cross freely between them until year {}.", year, self.polities[p].name, self.polities[q].name, words(goods), year + TERM);
        let at = self.polities[p].capital_region;
        self.event(year, Some(at), EventKind::CapitalExport, text, vec![]);
    }

    /// The player signs an agreement with realm `q`, naming good `g`. True if they signed.
    pub fn player_accord(&mut self, q: usize, g: usize, year: i32) -> bool {
        let Some(p) = self.player_polity().filter(|_| g < N && q < self.polities.len()) else { return false };
        if self.seat.as_ref().is_none_or(|s| s.over) || !self.accord_free(p, q) {
            return false;
        }
        let gain = self.door_gain(p, q);
        let goods = self.accord_goods(g, &gain);
        if gain[0][g] + gain[1][g] <= 0.0 || self.accord_answer(q, p, goods, &gain, year) != 0 {
            return false;
        }
        self.sign(p, q, goods, year);
        true
    }

    /// Realm `p` breaks its agreement with `q` before its term. `q` remembers it as it would a
    /// seizure of its capital (`abroad::SEIZED_YEARS`). False if there was none to break.
    pub fn break_accord(&mut self, p: usize, q: usize, year: i32) -> bool {
        let n = self.accords.len();
        self.accords.retain(|x| !((x.a, x.b) == (p, q) || (x.a, x.b) == (q, p)));
        if self.accords.len() == n {
            return false;
        }
        self.polities[q].purse.seized_by.insert(p, year);
        let text = format!("Year {}: The {} broke its trade agreement with the {}, which will remember it.", year, self.polities[p].name, self.polities[q].name);
        let at = self.polities[p].capital_region;
        self.event(year, Some(at), EventKind::CapitalExport, text, vec![]);
        true
    }

    /// The goods the winner of a war would name at an open door: the ones it would sell the
    /// most of over the loser's border, `DOOR_GOODS` at most.
    pub fn door_goods(&self, winner: usize, loser: usize) -> u8 {
        let gain = self.door_gain(winner, loser);
        let mut gs: Vec<usize> = (0..N).filter(|&g| gain[0][g] > 0.0).collect();
        gs.sort_by(|&a, &b| gain[0][b].partial_cmp(&gain[0][a]).unwrap());
        gs.iter().take(DOOR_GOODS).fold(0, |m, g| m | 1 << g)
    }

    /// Can `winner` ask an open door of `loser` at a peace table (`war::W_DOOR`)?
    pub fn door_open(&self, winner: usize, loser: usize) -> bool {
        on() && winner != loser && self.accord_between(winner, loser).is_none() && self.accords.iter().filter(|x| x.a == winner || (x.b == winner && !x.forced)).count() < MOST && self.door_goods(winner, loser) != 0
    }

    /// The loser's border is opened to the winner's goods. Returns what was named, in words.
    pub(crate) fn force_door(&mut self, winner: usize, loser: usize, year: i32) -> String {
        let goods = self.door_goods(winner, loser);
        self.accords.push(Accord { a: winner, b: loser, goods, until: year + TERM, forced: true });
        words(goods)
    }

    /// The year of the agreements: those that have run their term, or whose realms are gone or
    /// at war, end; and each ruler nobody plays signs one where it gains the most, if the other
    /// gains too. (None is put to the player: the Market page shows who would sign.)
    pub(crate) fn accords_year(&mut self, year: i32) {
        let done: Vec<bool> = self.accords.iter().map(|x| x.until <= year || !self.polities[x.a].alive || !self.polities[x.b].alive || self.at_war(x.a, x.b)).collect();
        let mut k = 0;
        self.accords.retain(|_| {
            k += 1;
            !done[k - 1]
        });
        if !on() {
            return;
        }
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || self.played(p) || self.accords.iter().filter(|x| x.a == p || (x.b == p && !x.forced)).count() >= MOST {
                continue;
            }
            let mut best: Option<(f64, usize, u8)> = None;
            for q in self.neighbours_of(p) {
                if self.played(q) || !self.accord_free(p, q) || self.alarm_toward(p, q) >= ALARMED || self.wronged_by(p, q, year) {
                    continue;
                }
                let gain = self.door_gain(p, q);
                let Some(g) = (0..N).filter(|&g| gain[0][g] > 0.0).max_by(|&a, &b| gain[0][a].partial_cmp(&gain[0][b]).unwrap()) else { continue };
                let goods = self.accord_goods(g, &gain);
                let worth = self.door_worth(p, &gain[0], &gain[1], goods);
                if worth > best.map_or(0.0, |b| b.0) && self.accord_answer(q, p, goods, &gain, year) == 0 {
                    best = Some((worth, q, goods));
                }
            }
            if let Some((_, q, goods)) = best {
                self.sign(p, q, goods, year);
            }
        }
    }

    /// What the agreements push each realm to make more of, added to `drives`
    /// (`customs_drive`, in strengths of the state's hand).
    ///
    /// Thesis: a door opened lets more across, and that is all. Counter (measured: alone it moved
    /// a realm 2 to 4 in 100): Portugal's cloth and England's wine did not only cross the sea
    /// more easily after 1703; within a generation each realm had turned its hands to its half
    /// of the bargain. Synthesis: where a buyer is sure for ten years, hands go over to the good
    /// a realm sells under the agreement, in full once it sells `accord_reach` of all it makes
    /// of it to that realm. Behind a forced door only the winner has a buyer to be sure of.
    pub(crate) fn accord_drives(&self, mut drives: Vec<[f64; N]>) -> Vec<[f64; N]> {
        if self.accords.is_empty() {
            return drives;
        }
        let b = sheet();
        let plan = |p: usize| if self.played(p) { b.accord_own_plan } else { b.accord_plan };
        for x in &self.accords {
            // what went from `a` to `b` last week, less what came back
            let mut sold = [0.0; N];
            for (i, j, _, q) in &self.carried {
                let (pi, pj) = (self.regions[*i].polity, self.regions[*j].polity);
                let sign = if (pi, pj) == (x.a, x.b) { 1.0 } else if (pi, pj) == (x.b, x.a) { -1.0 } else { continue };
                for g in 0..N {
                    sold[g] += sign * q[g];
                }
            }
            for g in (0..N).filter(|g| x.goods & (1 << g) != 0) {
                let p = if sold[g] > 0.0 { x.a } else { x.b };
                if sold[g] == 0.0 || (x.forced && p == x.b) {
                    continue;
                }
                let made: f64 = self.regions.iter().filter(|r| r.polity == p).map(|r| r.market.supply[g]).sum();
                // (a plan or an assembly turns a whole trade over to a contract at once; masters
                // follow it one by one)
                let whole = if matches!(self.polity_mode(p), Mode::Communal | Mode::Directorate) { plan(p) } else { 1.0 };
                // (Your state places its orders behind the bargain. Other rulers leave it to their
                // merchants, who turn fewer hands over; with the full draw everywhere, workers left
                // the works for the fields in every realm that signed, and council realms halved.)
                let hand = if self.played(p) { 1.0 } else { b.accord_rulers };
                drives[p][g] += hand * whole * b.accord_draws * (sold[g].abs() / (b.accord_reach * made / whole).max(1e-6)).min(1.0);
            }
        }
        // (two bargains over one good do not draw twice what one can)
        for (p, d) in drives.iter_mut().enumerate() {
            for v in d.iter_mut() {
                *v = v.min(crate::goods::PUSH[2] * plan(p));
            }
        }
        drives
    }

    /// The goods of realm `p` an agreement has opened to a cheaper maker, a bit each.
    pub(crate) fn laid_open(&self, p: usize) -> u8 {
        let price = |p: usize, g: usize| {
            let (mut v, mut n) = (0.0, 0.0);
            for r in self.regions.iter().filter(|r| r.polity == p) {
                v += r.market.price[g] * r.market.demand[g];
                n += r.market.demand[g];
            }
            v / f64::max(n, 1e-9)
        };
        let mut out = 0;
        for x in self.accords.iter().filter(|x| x.b == p || (x.a == p && !x.forced)) {
            let q = if x.a == p { x.b } else { x.a };
            for g in (0..N).filter(|g| x.goods & (1 << g) != 0) {
                if price(q, g) < price(p, g) {
                    out |= 1 << g;
                }
            }
        }
        out
    }
}

/// The share of a household's basket among `goods`.
pub(crate) fn of_basket(goods: u8) -> f64 {
    needs(1.0).iter().filter(|(g, _)| goods & (1 << g) != 0).map(|x| x.1).sum::<f64>() / crate::goods::BASKET
}
