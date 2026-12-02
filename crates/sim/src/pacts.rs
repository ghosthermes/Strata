//! Defensive pacts (item 40, first slice): diplomacy short of war, after Victoria 3.
//!
//! Thesis: a realm stands alone until a war is declared on it; then only its overlord, its
//! subjects and whoever a commune alarms come in. Counter: no state waits to be attacked to
//! look for friends. Most of what diplomacy is, short of war, is two weaker realms agreeing
//! to stand together against a stronger third, so that the third counts both before it
//! declares (the Triple Entente, the Little Entente, the Warsaw Pact). Synthesis: a pact
//! between two neighbours with a common threat. Whoever declares on one meets both, and every
//! ruler weighing a war counts the other's arms as it counts an overlord's (`shield_of`).
//! The price is the obligation: a realm in a pact is called into its partner's defence, and
//! goes. One rule for every realm: other rulers make pacts on the same terms the player can
//! offer one, and keep them the same way.
//!
//! Material only (rule 289): a pact moves armies and wars, never a mood by decree.
use crate::history::Sim;
use crate::society::Mode;

/// Two realms bound to defend each other, since `since`.
#[derive(Clone, Debug)]
pub struct Pact {
    pub a: usize,
    pub b: usize,
    pub since: i32,
}

/// The most pacts a realm keeps at once: each one is an obligation to go to war.
pub const PACT_MAX: usize = 2;
/// What the player pays to send envoys and sign (the same as calling an ally into a war).
pub const PACT_COST: f64 = 40.0;
/// A threat is a neighbour of both with this much of the accepting realm's arms or more.
pub const THREAT: f64 = 0.8;
/// The chance a year that a threatened realm nobody plays seeks a pact, if one is to be had.
/// (At 0.25 pacts all but ended conquest: 22 realms stood at year 80 where 15 had, the
/// largest holding 2 regions. At 0.05, 20 stand and the table keeps its bands.)
pub const SEEK: f64 = 0.05;

impl Sim {
    /// The realms `p` is bound to defend, and that are bound to defend it.
    pub fn pact_partners(&self, p: usize) -> Vec<usize> {
        self.pacts.iter().filter_map(|x| if x.a == p { Some(x.b) } else if x.b == p { Some(x.a) } else { None }).collect()
    }

    pub fn in_pact(&self, p: usize, q: usize) -> bool {
        self.pacts.iter().any(|x| (x.a == p && x.b == q) || (x.a == q && x.b == p))
    }

    /// What stands beside `pb` if it is attacked by `pa`: its subjects, its overlord and its
    /// pact partners that are free to come, as `declare_for` brings them in.
    pub fn shield_of(&self, pa: usize, pb: usize, mil: &[f64]) -> f64 {
        let busy = |q: usize| self.wars_on.iter().any(|w| w.a.contains(&q) || w.b.contains(&q));
        let mut by: Vec<usize> = self.subjects_of(pb).into_iter().chain(self.overlord_of(pb)).collect();
        let partners: Vec<usize> = self.pact_partners(pb).into_iter().filter(|&q| q != pa && !busy(q) && !by.contains(&q)).collect();
        by.extend(partners);
        by.into_iter().filter(|&q| q != pa).map(|q| mil[q]).sum()
    }

    /// The neighbours of both `p` and `q` that `q` has reason to fear: as strong as
    /// `THREAT` of `q`'s own arms, and neither's partner, subject or overlord.
    pub fn common_threats(&self, p: usize, q: usize, mil: &[f64]) -> Vec<usize> {
        let (np, nq) = (self.neighbours_of(p), self.neighbours_of(q));
        np.into_iter()
            .filter(|t| nq.contains(t) && *t != p && *t != q && self.polities[*t].alive)
            .filter(|&t| !self.in_pact(t, p) && !self.in_pact(t, q) && self.overlord_of(t) != Some(q) && self.overlord_of(q) != Some(t) && self.overlord_of(t) != Some(p) && self.overlord_of(p) != Some(t))
            .filter(|&t| mil[t] >= THREAT * mil[q])
            .collect()
    }

    /// Would `q` sign a pact `p` offers? Both free to (alive, neighbours, at peace with each
    /// other and out of any truce, neither the other's subject or overlord, neither at
    /// `PACT_MAX`), not already bound, a threat to both on their borders, and orders that
    /// do not shut their borders on each other (a commune and an owning order do not stand
    /// together: `goods::rulers_stance` 2).
    pub fn pact_open(&self, p: usize, q: usize, year: i32, mil: &[f64]) -> bool {
        if p == q || !self.polities[p].alive || !self.polities[q].alive || self.in_pact(p, q) {
            return false;
        }
        if !self.neighbours_of(p).contains(&q) || self.at_war(p, q) || self.truce_between(p, q) > year {
            return false;
        }
        if self.overlord_of(p).is_some() || self.overlord_of(q).is_some() || self.overlord_of(p) == Some(q) || self.overlord_of(q) == Some(p) {
            return false;
        }
        if self.pact_partners(p).len() >= PACT_MAX || self.pact_partners(q).len() >= PACT_MAX {
            return false;
        }
        let (mp, mq) = (self.polity_mode(p), self.polity_mode(q));
        if mp == Mode::Collapsed || mq == Mode::Collapsed || crate::goods::rulers_stance(mq, mp) == 2 || crate::goods::rulers_stance(mp, mq) == 2 {
            return false;
        }
        !self.common_threats(p, q, mil).is_empty()
    }

    /// The player offers `q` a defensive pact. Signed if `pact_open`, for `PACT_COST`.
    pub fn propose_pact(&mut self, q: usize, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        if self.seat.as_ref().map(|s| s.funds() < PACT_COST).unwrap_or(true) {
            return false;
        }
        let mil = self.raw_mil();
        if !self.pact_open(me, q, year, &mil) {
            return false;
        }
        self.seat.as_mut().unwrap().spend(crate::player::B_WAR, PACT_COST);
        self.sign_pact(me, q, year);
        true
    }

    /// Would `q` sign a pact the player offers today (for the page)?
    pub fn pact_open_for_player(&self, q: usize, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        self.pact_open(me, q, year, &self.raw_mil())
    }

    /// The player ends her pact with `q`. Nothing is paid; her word is worth less for it in
    /// the only currency rulers keep: the truce-breaker's infamy (`Purse::infamy`), a tenth
    /// of what a province's war goal costs.
    pub fn end_pact(&mut self, q: usize, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        if !self.in_pact(me, q) {
            return false;
        }
        self.pacts.retain(|x| !((x.a == me && x.b == q) || (x.a == q && x.b == me)));
        self.polities[me].purse.infamy += 0.1 * crate::war::W_PROVINCE;
        let text = format!("Year {}: The {} ended its pact with the {}.", year, self.polities[me].name, self.polities[q].name);
        let cap = self.polities[me].capital_region;
        self.event(year, Some(cap), crate::society::EventKind::War, text, vec![]);
        true
    }

    fn sign_pact(&mut self, p: usize, q: usize, year: i32) {
        self.pacts.push(Pact { a: p, b: q, since: year });
        let text = format!("Year {}: The {} and the {} signed a pact to defend each other.", year, self.polities[p].name, self.polities[q].name);
        let cap = self.polities[p].capital_region;
        self.event(year, Some(cap), crate::society::EventKind::War, text, vec![]);
    }

    /// Once a year: pacts lapse where they cannot stand (a partner gone, at war with the
    /// other, made a subject, or turned to an order that shuts its border on the other's),
    /// and threatened realms nobody plays seek a partner on the terms the player has.
    pub(crate) fn step_pacts(&mut self, year: i32) {
        let keep: Vec<bool> = self
            .pacts
            .iter()
            .map(|x| {
                let (mp, mq) = (self.polity_mode(x.a), self.polity_mode(x.b));
                self.polities[x.a].alive && self.polities[x.b].alive && !self.at_war(x.a, x.b) && self.overlord_of(x.a).is_none() && self.overlord_of(x.b).is_none() && mp != Mode::Collapsed && mq != Mode::Collapsed && crate::goods::rulers_stance(mp, mq) < 2 && crate::goods::rulers_stance(mq, mp) < 2
            })
            .collect();
        let mut k = 0;
        self.pacts.retain(|_| {
            k += 1;
            keep[k - 1]
        });
        let me = self.player_polity();
        let mil = self.raw_mil();
        for p in 0..self.polities.len() {
            if Some(p) == me || !self.polities[p].alive || self.pact_partners(p).len() >= PACT_MAX {
                continue;
            }
            // threatened: a neighbour strong enough to declare on it (`war::tune(0)`)
            let ns = self.neighbours_of(p);
            if !ns.iter().any(|&t| mil[t] > crate::war::tune(0) * mil[p] && !self.in_pact(t, p)) {
                continue;
            }
            if !self.rng.chance(SEEK) {
                continue;
            }
            // the strongest neighbour that would sign, and that it would sign for
            let best = ns.into_iter().filter(|&q| Some(q) != me && self.pact_open(p, q, year, &mil) && self.pact_open(q, p, year, &mil)).max_by(|&a, &b| mil[a].partial_cmp(&mil[b]).unwrap());
            if let Some(q) = best {
                self.sign_pact(p, q, year);
            }
        }
    }
}
