//! Doctrine and congresses (superstructure slice 4, item 432).
//!
//! Thesis: a ruling creed is data, the same in every realm that holds it, so the Open Ledger
//! says the same thing in a merchant republic and a mill town. Counter: every ruling order
//! revises its creed to keep the ruled in hand (the poor law, the New Deal, the NEP), and a
//! creed that never bends is a creed that only rules by force. Synthesis: a realm amends its
//! creed at congresses, one law at a time and a half step at a time, and every step taken
//! away from what its own class believes costs that class's approval. Past a whole step of
//! drift the faithful split away under the old creed's name: the realm keeps its amended
//! doctrine, but its own ruling class now reads its laws through the creed as it was.
//!
//! Rule 289 holds: a congress changes stances only. What follows from it (a bill's backing, a
//! law's fit and compliance, the ruled's consent and so what the realm collects and what its
//! force costs) is the engine reading those stances as it always has.
//!
//! Everything here is empty with the superstructure off (`STRATA_SUPER=off`), and a realm that
//! has held no congress reads its creed exactly as before.

use crate::causes::{creed_of, creeds};
use crate::history::Sim;
use crate::laws::laws;
use crate::society::{ClassKind, Mode};
use crate::superstructure::{on, ORGANIC};

/// Years between ordinary congresses (one may be called at once in an organic crisis, or
/// after a change of order).
pub const EVERY: i32 = 5;
/// One step of amendment; an amendment moves a stance by one or two. (Thesis, the design: a
/// quarter step. Counter, measured on the bite check: two quarter-step pairs won the ruled's
/// consent 9.95%, under the gate of 10%. Synthesis: a half step, and the schism line doubled
/// with it, so a creed still splits after the same number of congresses.)
pub const STEP: f64 = 0.5;
/// Amendments at one congress.
pub const AMENDS: usize = 2;
/// Approval a class loses for each step its own creed is moved away from what it believes.
pub const COST: f64 = 0.3;
/// The most a class's approval can fall for amendments still remembered.
pub const COST_MAX: f64 = 0.6;
/// Years an amendment is held against the rulers, fading.
pub const REMEMBER: i32 = 10;
/// Drift past this, and the faithful split away.
pub const SCHISM: f64 = 2.0;
/// Approval the ruling class loses while the memory of the split is fresh.
pub const SPLIT_COST: f64 = 0.2;

/// A realm's doctrine: its ruling creed as amended.
#[derive(Clone, Debug, Default)]
pub struct Doctrine {
    /// The creed amended (the one held by the realm's order); none before the first year.
    pub creed: Option<usize>,
    /// What each law's stance has been moved by, by law.
    pub off: Vec<f64>,
    /// Steps taken away from the creed since the last split, remembered (taking a step back
    /// does not undo it: a congress that turns round twice has still turned).
    pub drift: f64,
    /// The year of the last congress.
    pub last: Option<i32>,
    /// (year, steps away from the creed) at each congress, for approval.
    pub amended: Vec<(i32, f64)>,
    /// The year the faithful split away, if they have.
    pub split: Option<i32>,
    pub schisms: u32,
}

/// The creed held by an order.
pub fn held(mode: Mode) -> Option<usize> {
    creeds().iter().position(|c| c.toward == mode)
}

/// A class's stance on law `l` under doctrine `d` (see `laws::stance_in`, which is this with
/// no doctrine): the held creed's stance moved by its amendments, and a class of the held
/// creed reads it as amended unless the faithful have split away.
pub fn stance(mode: Mode, kind: ClassKind, clarity: f64, l: usize, d: Option<&Doctrine>) -> f64 {
    stance_as(mode, creed_of(kind), clarity, l, d)
}

/// `stance` for a class holding creed `own`.
pub fn stance_as(mode: Mode, own: usize, clarity: f64, l: usize, d: Option<&Doctrine>) -> f64 {
    let st = &laws()[l].creeds;
    if st.is_empty() {
        return f64::NAN;
    }
    let Some(h) = held(mode) else { return st[own] };
    let d = d.filter(|d| d.creed == Some(h));
    let amended = (st[h] + d.and_then(|d| d.off.get(l)).copied().unwrap_or(0.0)).clamp(-1.0, 1.0);
    let own_s = if own == h && d.map(|d| d.split.is_none()).unwrap_or(true) { amended } else { st[own] };
    let k = 0.5 + 0.5 * clarity.clamp(0.0, 1.0);
    k * own_s + (1.0 - k) * amended
}

impl Sim {
    /// Realm `p`'s doctrine, once it has one.
    pub fn doctrine(&self, p: usize) -> Option<&crate::doctrine::Doctrine> {
        if !on() {
            return None;
        }
        self.intel.get(p).map(|s| &s.doc).filter(|d| d.creed.is_some())
    }

    /// A class's stance on law `l` in realm `p`, its doctrine read.
    pub fn stance_at(&self, p: usize, mode: Mode, kind: ClassKind, clarity: f64, l: usize) -> f64 {
        let mut s = stance(mode, kind, clarity, l, self.doctrine(p));
        // (item 443: the landlords take sides on trade by their rent, the corn-law fight)
        if kind == ClassKind::Landlords && crate::triangles::land_rule() && !s.is_nan() {
            if let Some(t) = laws()[l].trade {
                s = (s + crate::triangles::LANDLORDS_TRADE * if t == 0 { -1.0 } else { 1.0 }).clamp(-1.0, 1.0);
            }
        }
        // (item 715: a duty makes friends of whoever owns what it shelters, and the stalls pay)
        if let Some(t) = laws()[l].trade.filter(|_| !s.is_nan()) {
            // (item 718: and whoever lives on a trade that has paid for years keeps the door open)
            let side = self.customs_side(p, mode, kind) - self.open_side(p, mode, kind);
            if side != 0.0 {
                s = (s + if t == 0 { -side } else { side }).clamp(-1.0, 1.0);
            }
        }
        // (item 510, slice 4: capital splits by what it lives on. The more of the surplus goes
        // as interest, the more of the class reads a bank law as money owners do)
        if kind == ClassKind::Capital && mode == Mode::Capitalist && !s.is_nan() {
            if let Some(b) = laws()[l].bank {
                // (and for some years after a bank run it reads them as the works called in do: `debt::PANIC_TURN`)
                s = if self.polities[p].purse.panic > 0 {
                    (s + crate::debt::PANIC_TURN * crate::debt::PANIC_SIDE[b as usize]).clamp(-1.0, 1.0)
                } else {
                    (s + crate::debt::FINANCE_BANK * self.finance_weight(p) * crate::debt::FINANCE_SIDE[b as usize]).clamp(-1.0, 1.0)
                };
            }
        }
        // (one creed per class becomes a mix: the skilled drift's share takes the stance of the
        // creed whoever pays its premium holds, item 476)
        let s = match self.drift_of(p, mode, kind) {
            Some((d, pc)) if !s.is_nan() => (1.0 - d) * s + d * stance_as(mode, pc, clarity, l, self.doctrine(p)),
            _ => s,
        };
        // (item 544: a class whose ends stand far apart leans apart. Its rich end reads the law
        // as the class above it does, by how far the class is split, `gap.rs`)
        if crate::gap::on() && !s.is_nan() {
            if let Some(up) = crate::gap::above(mode, kind) {
                let split = self.split_in(p, kind);
                if split > 0.0 {
                    let t = stance(mode, up, clarity, l, self.doctrine(p));
                    if !t.is_nan() {
                        return s + crate::gap::LEAN_APART * split * (t - s);
                    }
                }
            }
        }
        s
    }

    /// What realm `p`'s held creed now says of law `l` (NaN for a law no creed names).
    pub fn doctrine_stance(&self, p: usize, l: usize) -> f64 {
        let mode = self.regions[self.polities[p].capital_region].mode;
        let (Some(h), false) = (held(mode), laws()[l].creeds.is_empty()) else { return f64::NAN };
        (laws()[l].creeds[h] + self.doctrine(p).and_then(|d| d.off.get(l)).copied().unwrap_or(0.0)).clamp(-1.0, 1.0)
    }

    /// May realm `p` hold a congress in `year`? Every `EVERY` years, and at once in an organic
    /// crisis at its seat or after a change of order.
    pub fn congress_open(&self, p: usize, year: i32) -> bool {
        let Some(d) = self.doctrine(p) else { return false };
        let cap = self.polities[p].capital_region;
        d.last.map(|y| year - y >= EVERY).unwrap_or(true) || self.hegs.get(cap).map(|&h| h < ORGANIC).unwrap_or(false)
    }

    /// Could realm `p` move its creed's stance on law `l` by `step`? The stance it would come
    /// to, if so. A creed's core law cannot be moved against its order.
    pub fn amend_to(&self, p: usize, l: usize, step: f64) -> Option<f64> {
        let mode = self.regions[self.polities[p].capital_region].mode;
        let h = held(mode)?;
        let law = laws().get(l)?;
        if law.creeds.is_empty() || !law.modes.contains(&mode) || ![0.5 * STEP, STEP, 2.0 * STEP].iter().any(|s| (step.abs() - s).abs() < 1e-9) {
            return None;
        }
        let base = law.creeds[h];
        if law.id == creeds()[h].core && step * base < 0.0 {
            return None;
        }
        let now = self.doctrine_stance(p, l);
        let to = (now + step).clamp(-1.0, 1.0);
        ((to - now).abs() > 1e-9).then_some(to)
    }

    /// Realm `p` holds a congress in `year` and passes these amendments (law, step). True if
    /// it sat and passed at least one. Each step away from the creed is counted against the
    /// classes that hold it; past `SCHISM` the faithful split away.
    pub fn hold_congress(&mut self, p: usize, amends: &[(usize, f64)], year: i32) -> bool {
        if !self.congress_open(p, year) || amends.is_empty() || amends.len() > AMENDS {
            return false;
        }
        let mut away = 0.0;
        let mut done = false;
        for &(l, step) in amends {
            let Some(to) = self.amend_to(p, l, step) else { continue };
            let h = self.doctrine(p).and_then(|d| d.creed).unwrap_or(0);
            let base = laws()[l].creeds[h];
            let d = &mut self.intel[p].doc;
            let old = d.off[l];
            let new = to - base;
            away += ((new.abs() - old.abs()) / STEP).max(0.0);
            d.off[l] = new;
            done = true;
        }
        if !done {
            return false;
        }
        let d = &mut self.intel[p].doc;
        d.last = Some(year);
        if away > 0.0 {
            d.amended.push((year, away));
            d.drift += away * STEP;
        }
        if d.drift > SCHISM + 1e-9 {
            d.split = Some(year);
            d.schisms += 1;
            d.drift = 0.0;
        }
        true
    }

    /// The player's congress: up to two amendments, each a law and a step in halves (-2..2).
    pub fn call_congress(&mut self, amends: &[(usize, i32)], year: i32) -> bool {
        let Some(p) = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity) else { return false };
        let a: Vec<(usize, f64)> = amends.iter().filter(|a| a.1 != 0).map(|&(l, q)| (l, q as f64 * STEP)).collect();
        self.hold_congress(p, &a, year)
    }

    /// The amendments that bring realm `p`'s creed nearest to class `kind`'s, worst gap first:
    /// up to `n`, each of `step` toward it.
    pub fn congress_toward(&self, p: usize, kind: ClassKind, n: usize, step: f64) -> Vec<(usize, f64)> {
        let mode = self.regions[self.polities[p].capital_region].mode;
        let theirs = creed_of(kind);
        // (laws in force first: they are what the ruled read the creed by, `agreement`)
        let cap = self.polities[p].capital_region;
        let mut gaps: Vec<(f64, usize, bool)> = (0..laws().len())
            .filter(|&l| !laws()[l].creeds.is_empty() && laws()[l].modes.contains(&mode))
            .map(|l| (laws()[l].creeds[theirs] - self.doctrine_stance(p, l), l, self.law_in_force(cap, l)))
            .filter(|g| g.0.abs() >= step.min(STEP))
            .collect();
        gaps.sort_by(|a, b| b.2.cmp(&a.2).then(b.0.abs().total_cmp(&a.0.abs())).then(a.1.cmp(&b.1)));
        // (each the largest step allowed, no larger than `step`, that the gap has room for)
        let size = |gap: f64| [2.0 * STEP, STEP, 0.5 * STEP].into_iter().filter(|&s| s <= step + 1e-9).find(|&s| s <= gap + 1e-9);
        gaps.into_iter().filter_map(|g| size(g.0.abs()).map(|s| (g.1, s * g.0.signum()))).filter(|a| self.amend_to(p, a.0, a.1).is_some()).take(n).collect()
    }

    /// The doctrine's part of class `kind`'s approval in the player's realm, as of `year`.
    pub(crate) fn doctrine_approval(&self, kind: ClassKind, year: i32) -> Vec<(&'static str, f64)> {
        let Some(p) = self.player_polity() else { return vec![] };
        let Some(d) = self.doctrine(p) else { return vec![] };
        if d.creed != Some(creed_of(kind)) {
            return vec![];
        }
        let mut out = vec![];
        let owed: f64 = d.amended.iter().filter(|a| year - a.0 < REMEMBER).map(|a| COST * a.1 * (1.0 - (year - a.0).max(0) as f64 / REMEMBER as f64)).sum();
        if owed > 0.0 {
            out.push(("its creed amended", -owed.min(COST_MAX)));
        }
        if d.split.map(|y| year - y < REMEMBER).unwrap_or(false) {
            out.push(("the faithful split away", -SPLIT_COST));
        }
        out
    }

    /// The year's doctrine for every realm (in `super_year`, before the hegemony is read):
    /// a new order starts its creed afresh, and a realm nobody plays, its consent failing,
    /// amends toward the strongest class outside its rulers' creed.
    pub(crate) fn doctrine_year(&mut self, year: i32) {
        let nl = laws().len();
        for p in 0..self.polities.len() {
            let mode = self.regions[self.polities[p].capital_region].mode;
            let h = held(mode);
            if self.intel[p].doc.creed != h {
                self.intel[p].doc = Doctrine { creed: h, off: vec![0.0; nl], ..Default::default() };
            }
        }
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || self.played(p) || self.intel[p].doc.creed.is_none() {
                continue;
            }
            // Thesis: an unplayed realm amends whenever a congress is due. Counter: then every
            // creed drifts toward its ruled within a few decades, and no order is itself for
            // long. Synthesis: as Victoria 3's AI enacts a movement's law only when it must, a
            // realm nobody plays amends only when its consent has failed (an organic crisis),
            // and by one step.
            let cap = self.polities[p].capital_region;
            if !self.hegs.get(cap).map(|&x| x < ORGANIC).unwrap_or(false) {
                continue;
            }
            if self.intel[p].doc.last.map(|y| year - y < EVERY).unwrap_or(false) {
                continue;
            }
            let ruling = self.regions[cap].ruling().map(|c| self.regions[cap].classes[c].kind);
            let hc = self.intel[p].doc.creed;
            let Some(kind) = self.clout_in(&self.law_realm(p)).into_iter().map(|c| c.0).find(|&k| Some(k) != ruling && Some(creed_of(k)) != hc) else { continue };
            // (by half a step: the quarter the design drafted, which keeps the world's history where
            // it was measured; a ruler amending only in a crisis moves no faster than that)
            let a = self.congress_toward(p, kind, 1, 0.5 * STEP);
            if !a.is_empty() {
                // (it sits whether or not a crisis allows the ordinary interval: it waited)
                self.hold_congress(p, &a, year);
            }
        }
    }
}
