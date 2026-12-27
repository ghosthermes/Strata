//! Dependence as a weapon (item 718, the world market's engine layer; Ghosthermes approved the
//! design on 26 Dec 2026).
//!
//! Thesis (Victoria 3): an embargo penalises its target by the share of the world's trade the
//! realm that lays it controls. Counter: here an embargo bites by itself, for the goods stop and
//! the shortage does the work. What was missing is that nobody acted on the threat, and that a
//! long drain of labour through trade had no politics. Synthesis: a table of who lives on whom,
//! kept from what crosses, and three things that read it. A realm that takes a quarter or more
//! of its grain, fuel, ore or tools from one other leans on it: its rulers are slower to go to
//! war there and sign what is put before them. The realm it leans on may press it: for an
//! agreement, an open door or the end of a war, on pain of an embargo of five years that costs
//! both sides the trade. And where a realm sends out far more hours of work than come back, those
//! who do the work ask for shelter; where far more come back, those who own the trade defend it.
//!
//! `STRATA_LEANS=off` (native only), or `leans = 0` on the balance sheet: nobody reads the table.
use crate::balance::sheet;
use crate::goods::{CALLS, FUEL, GRAIN, N, NAMES, ORE, TOOLS};
use crate::history::Sim;
use crate::society::{ClassKind, EventKind, Mode};
use std::collections::BTreeMap;

/// The goods a realm cannot do without.
pub const NEEDED: [usize; 4] = [GRAIN, FUEL, ORE, TOOLS];
/// The share of one of them that, taken from one realm, is leaning on it.
pub const LEANS_AT: f64 = 0.25;
/// Years an embargo laid on a refusal holds.
pub const HOLDS: i32 = 5;
/// Years before the same realm may be pressed by the same one again.
pub const REST: i32 = 10;
/// Hours of work back for a hundred sent under which trade drains a realm, and over which it
/// feeds one; and the years it must stay there to be felt.
pub const DRAINS: f64 = 70.0;
pub const FEEDS: f64 = 130.0;
pub const FELT: i32 = 10;
/// The share of a realm's hours that must cross its borders for the balance of them to be read.
const TRADES: f64 = 0.01;

/// What one realm may demand of another that leans on it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ask {
    /// A trade agreement (`accords.rs`).
    Accord,
    /// Its border opened to the presser's goods, as after a lost war.
    Door,
    /// The war it is fighting ended as things stand.
    Peace,
}
pub const ASKS: [Ask; 3] = [Ask::Accord, Ask::Door, Ask::Peace];

/// Realm `p` takes `share` of all it uses of good `g` from realm `on`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lean {
    pub p: usize,
    pub on: usize,
    pub g: usize,
    pub share: f64,
}

/// Realm `by` lets nothing cross between itself and `on` until this year.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Embargo {
    pub by: usize,
    pub on: usize,
    pub until: i32,
}

/// A demand put to the player's realm, waiting for an answer (`dilemmas.txt`, pressed).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Demand {
    pub by: usize,
    pub ask: Ask,
    /// What it would open, as bits (`Sim::press_goods`), as it stood when it was asked.
    pub goods: u8,
    pub lean: Lean,
}

/// Who lives on whom, and what has come of it.
#[derive(Clone, Debug, Default)]
pub struct Ties {
    /// What goes from the first realm to the second in a week, less what comes back, at the pace
    /// of the last twelve months (the realm with the lower number first).
    pub flow: BTreeMap<(usize, usize), [f64; N]>,
    /// The year's table: every share of a needed good at `LEANS_AT` or more, the largest first.
    pub leans: Vec<Lean>,
    pub embargoes: Vec<Embargo>,
    /// The year realm `.0` last pressed realm `.1`.
    pub pressed: BTreeMap<(usize, usize), i32>,
    /// Hours back per hundred sent, realm by realm (0: too little crosses to say), and the years
    /// running it has been under `DRAINS` (below 0) or over `FEEDS` (above 0).
    pub hours: Vec<f64>,
    pub years: Vec<i32>,
    pub demand: Option<Demand>,
}

pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_LEANS").map(|x| x != "off").unwrap_or(true) && sheet().leans > 0.0)
}

impl Sim {
    /// The week's market is done: what crossed between realms goes into the running account.
    pub(crate) fn ties_week(&mut self) {
        if !on() {
            return;
        }
        let keep = 1.0 - 1.0 / CALLS as f64;
        for f in self.ties.flow.values_mut() {
            f.iter_mut().for_each(|x| *x *= keep);
        }
        for (a, b, _, q) in &self.carried {
            let (pa, pb) = (self.regions[*a].polity, self.regions[*b].polity);
            if pa == pb {
                continue;
            }
            let sign = if pa < pb { 1.0 } else { -1.0 };
            let f = self.ties.flow.entry((pa.min(pb), pa.max(pb))).or_default();
            for g in 0..N {
                f[g] += sign * q[g] / CALLS as f64;
            }
        }
    }

    /// What realm `p` takes from realm `q` of good `g` in a week, less what it sends there.
    pub fn takes(&self, p: usize, q: usize, g: usize) -> f64 {
        self.ties.flow.get(&(p.min(q), p.max(q))).map_or(0.0, |f| if q < p { f[g] } else { -f[g] })
    }

    /// The needed good for which realm `p` leans hardest on realm `q`, by the year's table.
    pub fn lean(&self, p: usize, q: usize) -> Option<Lean> {
        self.ties.leans.iter().find(|l| l.p == p && l.on == q).copied()
    }

    /// Does either realm hold an embargo against the other?
    pub fn embargoed(&self, p: usize, q: usize) -> Option<&Embargo> {
        self.ties.embargoes.iter().find(|e| (e.by, e.on) == (p, q) || (e.by, e.on) == (q, p))
    }

    /// How ready realm `p` is to go to war on `q` for its leaning: 1 where it does not lean.
    pub(crate) fn lean_keen(&self, p: usize, q: usize) -> f64 {
        if self.lean(p, q).is_some() { sheet().lean_war } else { 1.0 }
    }

    /// The war realm `q` leads that a demand from `p` would end: none that `p` fights in.
    fn war_to_end(&self, p: usize, q: usize) -> Option<usize> {
        self.wars_on.iter().position(|w| (w.a[0] == q || w.b[0] == q) && !w.a.contains(&p) && !w.b.contains(&p))
    }

    /// The good an agreement demanded of `q` would name: the one `p` gains most by.
    fn press_good(&self, p: usize, q: usize) -> Option<(usize, u8)> {
        let gain = self.door_gain(p, q);
        let g = (0..N).filter(|&g| gain[0][g] > 0.0).max_by(|&a, &b| gain[0][a].partial_cmp(&gain[0][b]).unwrap())?;
        Some((g, self.accord_goods(g, &gain)))
    }

    /// May realm `p` press realm `q` at all: `q` leans on it, the two are at peace with no embargo
    /// between them, neither is the other's subject, and `p` has let it be for `REST` years.
    pub fn press_free(&self, p: usize, q: usize, year: i32) -> bool {
        on() && p != q
            && self.polities[p].alive
            && self.polities[q].alive
            && self.lean(q, p).is_some()
            && !self.at_war(p, q)
            && self.embargoed(p, q).is_none()
            && self.overlord_of(p) != Some(q)
            && self.overlord_of(q) != Some(p)
            && self.ties.pressed.get(&(p, q)).is_none_or(|&y| year - y >= REST)
    }

    /// What realm `p` could demand of `q` for `ask`: the goods, as bits, for an agreement or a
    /// door, and any mark but 0 for a war. 0 is nothing to ask.
    pub fn press_goods(&self, p: usize, q: usize, ask: Ask) -> u8 {
        match ask {
            // (nobody threatens for what would be signed on asking: only rulers alarmed by `p`, or
            // who remember a wrong, have to be pressed for one; the player has not been asked)
            Ask::Accord if self.accord_free(p, q) && (self.played(q) || self.alarm_toward(q, p) >= crate::accords::ALARMED || self.polities[q].purse.seized_by.contains_key(&p)) => self.press_good(p, q).map_or(0, |x| x.1),
            // (a border that already stands open to everything has nothing to be opened)
            Ask::Door if self.door_open(p, q) => {
                let modes: Vec<Mode> = (0..self.polities.len()).map(|p| if self.polities[p].alive { self.polity_mode(p) } else { Mode::Collapsed }).collect();
                // (the whole border, not the three goods of a peace: every one there is something to
                // gain by selling)
                if self.stance_toward(q, p, &modes) > 0 {
                    let gain = self.door_gain(p, q);
                    (0..N).filter(|&g| gain[0][g] > 0.0).fold(0, |m, g| m | 1 << g)
                } else {
                    0
                }
            }
            Ask::Peace => self.war_to_end(p, q).is_some() as u8,
            _ => 0,
        }
    }

    /// The odds that a realm leaning this hard gives way: it weighs what it is asked against the
    /// good it would lose.
    pub fn press_odds(&self, l: &Lean) -> f64 {
        let b = sheet();
        (b.press_base + b.press_lean * l.share).clamp(0.05, 0.95)
    }

    /// Realm `q` gives realm `p` what it asked.
    fn give_way(&mut self, p: usize, q: usize, ask: Ask, goods: u8, year: i32) {
        let l = self.lean(q, p);
        let good = l.map_or("its goods", |l| NAMES[l.g]);
        let why = format!("Year {}: Pressed over its {} by the {}, the {}", year, good, self.polities[p].name, self.polities[q].name);
        let text = match ask {
            Ask::Accord => {
                self.accords.push(crate::accords::Accord { a: p, b: q, goods, until: year + crate::accords::TERM, forced: false });
                format!("{why} signed a trade agreement: {} cross freely between them until year {}.", crate::accords::words(goods), year + crate::accords::TERM)
            }
            Ask::Door => {
                self.accords.push(crate::accords::Accord { a: p, b: q, goods, until: year + crate::accords::TERM, forced: true });
                format!("{why} opened its border to {}, free of duty, until year {}.", crate::accords::words(goods), year + crate::accords::TERM)
            }
            Ask::Peace => {
                let Some(wi) = self.war_to_end(p, q) else { return };
                self.settle(wi, None, crate::war::Deal::default(), year);
                format!("{why} ended its war.")
            }
        };
        let at = self.polities[q].capital_region;
        self.event(year, Some(at), EventKind::CapitalExport, text, vec![]);
    }

    /// Realm `q` refused realm `p`, which shuts its border on it. Any agreement between the two
    /// goes with the trade it was about, and nobody holds that against the other.
    fn refuse(&mut self, p: usize, q: usize, year: i32) {
        self.accords.retain(|x| (x.a, x.b) != (p, q) && (x.a, x.b) != (q, p));
        self.ties.embargoes.push(Embargo { by: p, on: q, until: year + HOLDS });
        let text = format!("Year {}: The {} refused the {}, which lets nothing cross between them until year {}.", year, self.polities[q].name, self.polities[p].name, year + HOLDS);
        let at = self.polities[q].capital_region;
        self.event(year, Some(at), EventKind::CapitalExport, text, vec![]);
    }

    /// The throw for a demand, from the two realms and the month and not from the world's dice, so
    /// that asking moves nothing else.
    fn press_roll(&self, p: usize, q: usize, ask: Ask, now: i32) -> f64 {
        let cap = &self.regions[self.polities[q].capital_region];
        let h = ((p as u64) << 40 ^ (q as u64) << 20 ^ now as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ (ask as u64) << 4 ^ cap.pop.to_bits().rotate_left(17);
        let mut rng = crate::rng::Rng::new(h);
        rng.f64();
        rng.f64()
    }

    /// The player presses realm `q`. 0 it cannot be asked, 1 it gave way, 2 it refused.
    pub fn player_press(&mut self, q: usize, ask: usize, year: i32, now: i32) -> u32 {
        let (Some(p), Some(&ask)) = (self.player_polity(), ASKS.get(ask)) else { return 0 };
        if self.seat.as_ref().is_none_or(|s| s.over) || q >= self.polities.len() || !self.press_free(p, q, year) {
            return 0;
        }
        let (Some(l), goods) = (self.lean(q, p), self.press_goods(p, q, ask)) else { return 0 };
        if goods == 0 {
            return 0;
        }
        self.ties.pressed.insert((p, q), year);
        if self.press_roll(p, q, ask, now) < self.press_odds(&l) {
            self.give_way(p, q, ask, goods, year);
            1
        } else {
            self.refuse(p, q, year);
            2
        }
    }

    /// The player answers the demand put to her: give way, or refuse it.
    pub(crate) fn press_answer(&mut self, yields: bool, year: i32) {
        let (Some(me), Some(d)) = (self.player_polity(), self.ties.demand.take()) else { return };
        if yields { self.give_way(d.by, me, d.ask, d.goods, year) } else { self.refuse(d.by, me, year) }
    }

    /// What rulers nobody plays would demand of a realm leaning on them, if anything: the end of
    /// a war on a realm they live on or have an agreement with, else a border opened to what they
    /// sell, else an agreement, and only one they gain by (`door_worth`).
    fn press_want(&self, p: usize, q: usize) -> Option<Ask> {
        if let Some(w) = self.war_to_end(p, q).map(|wi| &self.wars_on[wi]) {
            let foe = if w.a[0] == q { w.b[0] } else { w.a[0] };
            if self.lean(p, foe).is_some() || self.accord_between(p, foe).is_some() {
                return Some(Ask::Peace);
            }
        }
        [Ask::Door, Ask::Accord].into_iter().find(|&a| self.press_goods(p, q, a) != 0 && (a == Ask::Door || self.accord_gains(p, q, self.press_goods(p, q, a))))
    }

    /// The year's table, the embargoes that have run out, the balance of hours, and the demands
    /// rulers nobody plays make of those who lean on them.
    pub(crate) fn dependence_year(&mut self, year: i32) {
        if !on() {
            return;
        }
        let np = self.polities.len();
        let alive: Vec<bool> = self.polities.iter().map(|p| p.alive).collect();
        self.ties.flow.retain(|k, f| alive[k.0] && alive[k.1] && f.iter().any(|x| x.abs() > 1e-6));
        self.ties.embargoes.retain(|e| e.until > year && alive[e.by] && alive[e.on]);
        self.ties.pressed.retain(|_, y| year - *y < REST);
        let (mut used, mut made, mut hands) = (vec![[0.0; N]; np], vec![[0.0; N]; np], vec![[0.0; N]; np]);
        for r in &self.regions {
            for g in 0..N {
                used[r.polity][g] += r.market.demand[g];
                made[r.polity][g] += r.market.supply[g];
                hands[r.polity][g] += r.market.alloc[g] * r.pop;
            }
        }
        // who leans on whom, and the hours of work in what crossed (a good is worth the hours it
        // took where it was made)
        let (mut out, mut back) = (vec![0.0; np], vec![0.0; np]);
        let mut leans = vec![];
        for (&(a, b), f) in &self.ties.flow {
            for g in 0..N {
                let (from, to, q) = if f[g] > 0.0 { (a, b, f[g]) } else { (b, a, -f[g]) };
                if made[from][g] > 1e-6 {
                    let h = q * hands[from][g] / made[from][g];
                    out[from] += h;
                    back[to] += h;
                }
                let share = (q / used[to][g].max(1e-6)).min(1.0);
                if NEEDED.contains(&g) && share >= LEANS_AT {
                    leans.push(Lean { p: to, on: from, g, share });
                }
            }
        }
        leans.sort_by(|x, y| y.share.partial_cmp(&x.share).unwrap().then((x.p, x.on, x.g).cmp(&(y.p, y.on, y.g))));
        self.ties.leans = leans;
        self.ties.years.resize(np, 0);
        self.ties.hours = (0..np)
            .map(|p| {
                let all: f64 = hands[p].iter().sum();
                if all > 0.0 && out[p] > TRADES * all { 100.0 * back[p] / out[p] } else { 0.0 }
            })
            .collect();
        for p in 0..np {
            let (h, y) = (self.ties.hours[p], &mut self.ties.years[p]);
            *y = if h > 0.0 && h < DRAINS { (*y).min(0) - 1 } else if h > FEEDS { (*y).max(0) + 1 } else { 0 };
        }
        // (a demand waits on her desk until she answers it, or until its ground has gone)
        let me = self.player_polity();
        if self.ties.demand.is_some_and(|d| Some(d.lean.p) != me || !alive[d.by] || self.at_war(d.by, d.lean.p) || self.embargoed(d.by, d.lean.p).is_some()) {
            self.ties.demand = None;
        }
        let odds = sheet().press_rulers;
        for p in 0..np {
            if odds <= 0.0 || !alive[p] || self.played(p) || self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p)) {
                continue;
            }
            // (the one that leans hardest first; one demand a year)
            let Some(l) = self.ties.leans.iter().find(|l| l.on == p && self.press_free(p, l.p, year)).copied() else { continue };
            let q = l.p;
            let Some(ask) = self.press_want(p, q) else { continue };
            let mine = self.played(q);
            if !self.chunk_rng.chance(odds * if mine { self.exposure() } else { 1.0 }) {
                continue;
            }
            if mine {
                if self.ties.demand.is_none() {
                    self.ties.pressed.insert((p, q), year);
                    self.ties.demand = Some(Demand { by: p, ask, goods: self.press_goods(p, q, ask), lean: l });
                }
                continue;
            }
            self.ties.pressed.insert((p, q), year);
            if self.chunk_rng.chance(self.press_odds(&l)) { self.give_way(p, q, ask, self.press_goods(p, q, ask), year) } else { self.refuse(p, q, year) }
        }
    }

    /// Put a demand to the player now, by the realm hers leans on hardest that has something to
    /// ask of it: for the bite check and the tests. Not a move in the game. False if there is none.
    pub fn test_demand(&mut self) -> bool {
        let Some(me) = self.player_polity() else { return false };
        self.ties.demand = self.ties.leans.iter().filter(|l| l.p == me && !self.at_war(me, l.on) && self.embargoed(me, l.on).is_none()).find_map(|&lean| {
            let (ask, goods) = [Ask::Door, Ask::Accord, Ask::Peace].into_iter().map(|a| (a, self.press_goods(lean.on, me, a))).find(|x| x.1 != 0)?;
            Some(Demand { by: lean.on, ask, goods, lean })
        });
        self.ties.demand.is_some()
    }

    /// Region `i`'s grievance over unequal exchange: where its realm has sent out more hours than
    /// come back for `FELT` years, as far as this region's hands work for what is sold abroad.
    pub(crate) fn drained(&self, i: usize) -> f64 {
        let r = &self.regions[i];
        if self.ties.years.get(r.polity).is_none_or(|y| *y > -FELT) {
            return 0.0;
        }
        let m = &r.market;
        let abroad: f64 = (0..N).map(|g| m.alloc[g] * (-m.abroad[g] / m.supply[g].max(1e-6)).clamp(0.0, 1.0)).sum();
        sheet().drain_cause * (abroad / sheet().drain_reach).min(1.0)
    }

    /// How far the owners of class `kind` in realm `p` stand against closing the door, where the
    /// trade has brought more hours in than it sends out for `FELT` years: by how much of what
    /// they own makes goods that are sold abroad.
    pub fn open_side(&self, p: usize, mode: Mode, kind: ClassKind) -> f64 {
        if self.ties.years.get(p).is_none_or(|y| *y < FELT) {
            return 0.0;
        }
        // (the traders live on what crosses, whatever they own)
        if kind == ClassKind::Traders {
            return sheet().open_door;
        }
        let Some(k) = (0..crate::owners::N_OWNERS).find(|&k| crate::owners::holder(mode, k) == Some(kind)) else { return 0.0 };
        let (mut all, mut sold) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            for g in 0..N {
                let x = r.owners[g][k] * r.levels(g);
                all += x;
                sold += x * (-r.market.abroad[g] / r.market.supply[g].max(1e-6)).clamp(0.0, 1.0);
            }
        }
        if all > 0.0 { sheet().open_door * (sold / all / sheet().drain_reach).min(1.0) } else { 0.0 }
    }
}
