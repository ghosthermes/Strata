//! War and peace.
//!
//! Thesis: a grand strategy game lets you move armies.
//! Counter: the player here is not a general. She is the zeitgeist of a polity: its
//! economy, its classes, its de-personified leadership. Armies are an outcome of that.
//! Synthesis: the player decides the politics of war (declare, widen, make peace) and the
//! economy fights it. Strength is people, tools, the state's share and how organised a
//! society is. A war is a score that drifts toward the stronger side while both sides pay
//! in lives, treasure and war-weariness, and the losing side's ruled learn who sent them.
//!
//! In v0 only wars that involve the player's polity are fought out over years; the
//! other polities still settle theirs in one stroke (history.rs `wars`). Same struct,
//! so they can move over later.

use crate::det::Det;
use crate::history::Sim;
use crate::society::{ClassKind, EventKind, InstKind, Mode, Sub};

#[derive(Clone, Debug)]
pub struct War {
    /// Polities on each side; index 0 is the one that declared / was declared on.
    pub a: Vec<usize>,
    pub b: Vec<usize>,
    pub since: i32,
    /// -1 (b is winning) .. +1 (a is winning). At either end a region changes hands.
    pub score: f64,
    /// Regions taken so far by each side.
    pub taken: (u32, u32),
}

pub const DECLARE_COST: f64 = 80.0;
pub const CALL_COST: f64 = 50.0;
pub const WAR_UPKEEP: f64 = 12.0;
/// Years a peace holds before either side may declare again.
pub const TRUCE: i32 = 5;

impl Sim {
    pub fn player_polity(&self) -> Option<usize> {
        self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity)
    }

    /// What a polity can put in the field: people, tools, the state's share, organisation.
    pub fn military(&self, p: usize) -> f64 {
        // soldiers who are not paid fight badly: an empty treasury in wartime costs a quarter of the army
        let unpaid = self.seat.as_ref().map(|s| !s.over && s.treasury <= 0.0 && self.regions[s.region].polity == p && self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p))).unwrap_or(false);
        let paid = if unpaid { 0.75 } else { 1.0 };
        paid * self.regions
            .iter()
            .filter(|r| r.polity == p)
            .map(|r| {
                let org_bonus = if r.mode == Mode::Communal { 1.0 + r.classes.iter().map(|c| c.org * c.share).sum::<f64>() } else { 1.0 };
                // an angry rear fights badly
                r.arsenal() * r.pop * (r.state_share * 3.0 + r.arms * crate::history::ARMS_YIELD + 0.05 + 0.2 * r.inst(InstKind::Militia)) * r.tools.sqrt() * org_bonus * (1.0 - 0.5 * r.unrest) * (1.0 - 0.35 * r.market.shortage[crate::goods::ARMS]) * (1.0 + 0.2 * r.level(crate::works::FORT) as f64)
            })
            .sum::<f64>()
    }

    pub fn at_war(&self, p: usize, q: usize) -> bool {
        self.wars_on.iter().any(|w| (w.a.contains(&p) && w.b.contains(&q)) || (w.a.contains(&q) && w.b.contains(&p)))
    }

    pub fn polity_mode(&self, p: usize) -> Mode {
        let cap = self.polities[p].capital_region;
        if self.regions[cap].polity == p {
            return self.regions[cap].mode;
        }
        self.regions.iter().filter(|r| r.polity == p).max_by(|x, y| x.pop.partial_cmp(&y.pop).unwrap()).map(|r| r.mode).unwrap_or(Mode::Collapsed)
    }

    /// Polities that share a border with `p`.
    pub fn neighbours_of(&self, p: usize) -> Vec<usize> {
        let mut out = vec![];
        for r in self.regions.iter().filter(|r| r.polity == p) {
            for &n in &self.world.regions[r.id].neighbours {
                let q = self.regions[n].polity;
                if q != p && !out.contains(&q) {
                    out.push(q);
                }
            }
        }
        out
    }

    /// Where a war is being fought: (region of side a, region of side b) pairs that touch.
    pub fn fronts(&self, w: &War) -> Vec<(usize, usize)> {
        let mut out = vec![];
        for r in self.regions.iter().filter(|r| w.a.contains(&r.polity)) {
            for &n in &self.world.regions[r.id].neighbours {
                if w.b.contains(&self.regions[n].polity) {
                    out.push((r.id, n));
                }
            }
        }
        out
    }

    pub fn declare_war(&mut self, pa: usize, pb: usize, year: i32) -> bool {
        if pa == pb || self.at_war(pa, pb) || !self.polities[pa].alive || !self.polities[pb].alive {
            return false;
        }
        self.wars_on.push(War { a: vec![pa], b: vec![pb], since: year, score: 0.0, taken: (0, 0) });
        let at = self.fronts(self.wars_on.last().unwrap()).first().map(|f| f.1).unwrap_or(self.polities[pb].capital_region);
        // a war has a face: whoever commands for the side that declared it
        let seat = self.regions.iter().position(|r| r.polity == pa).unwrap_or(at);
        let ruler = self.regions[seat].ruling().map(|c| self.regions[seat].classes[c].kind).unwrap_or(ClassKind::Lords);
        let general = self.figure(seat, ruler, Sub::Reaction, year);
        let text = format!("Year {}: The {} declared war on the {}. {} commands for the {}.", year, self.polities[pa].name, self.polities[pb].name, self.figures[general].name, self.polities[pa].name);
        self.event(year, Some(at), EventKind::War, text, vec![general]);
        true
    }

    /// The neighbours that could declare war on the player, by the same test `wars` makes at each
    /// reckoning (every fifth year): (polity, chance of a declaration at the next reckoning, its
    /// strength in arms against the player's).
    /// A neighbour is listed while it is the kind of realm that makes war, even when it is too
    /// weak to try: that is the warning.
    pub fn war_threats(&self, year: i32) -> Vec<(usize, f64, f64)> {
        let Some(me) = self.player_polity() else { return vec![] };
        let mil = self.raw_mil();
        let mut out: Vec<(usize, f64, f64)> = vec![];
        for a in 0..self.regions.len() {
            let pa = self.regions[a].polity;
            if pa == me || !self.aggressive(a) {
                continue;
            }
            let borders = self.world.regions[a].neighbours.iter().filter(|&&b| self.regions[b].polity == me).count();
            if borders == 0 {
                continue;
            }
            let open = mil[pa] > 1.3 * mil[me] && !self.at_war(pa, me) && self.truce_until(pa) <= year && !self.in_grace();
            let ratio = mil[pa] / mil[me].max(1e-9);
            let pairs = if open { borders as i32 } else { 0 };
            match out.iter_mut().find(|t| t.0 == pa) {
                Some(t) => t.1 += pairs as f64,
                None => out.push((pa, pairs as f64, ratio)),
            }
        }
        // each border crossing is one six-in-a-hundred roll at a reckoning
        for t in out.iter_mut() {
            t.1 = 1.0 - 0.94f64.dpowi(t.1 as i32);
        }
        out
    }

    /// The first year the player's realm and `q` may go to war again (0: no truce stands).
    pub fn truce_until(&self, q: usize) -> i32 {
        self.seat.as_ref().and_then(|s| s.truce.get(&q).copied()).unwrap_or(0)
    }

    /// What a year of one war costs the player's treasury: the soldiers of every region she holds.
    pub fn war_upkeep(&self) -> f64 {
        let Some(me) = self.player_polity() else { return 0.0 };
        let held = self.regions.iter().filter(|r| r.polity == me).count() as f64;
        WAR_UPKEEP * (1.0 + 0.5 * (held - 1.0).max(0.0))
    }

    /// The player declares war on a neighbouring polity.
    pub fn player_declare(&mut self, target: usize, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        if !self.neighbours_of(me).contains(&target) || self.at_war(me, target) || self.seat.as_ref().map(|s| s.treasury < DECLARE_COST).unwrap_or(true) || self.truce_until(target) > year {
            return false;
        }
        self.seat.as_mut().unwrap().spend(crate::player::B_WAR, DECLARE_COST);
        if let Some(r) = self.seat.as_mut().and_then(|s| s.reigns.last_mut()) {
            r.wars += 1;
        }
        // those who will do the dying notice
        for j in self.realm() {
            self.regions[j].sway(0.03);
        }
        self.declare_war(me, target, year)
    }

    /// Would polity `q` answer the player's call against the player's enemies in war `wi`?
    pub fn would_join(&self, wi: usize, q: usize) -> bool {
        let Some(me) = self.player_polity() else { return false };
        let Some(w) = self.wars_on.get(wi) else { return false };
        if w.a.contains(&q) || w.b.contains(&q) || !self.polities[q].alive {
            return false;
        }
        let (mine, theirs) = if w.a.contains(&me) { (&w.a, &w.b) } else { (&w.b, &w.a) };
        let _ = mine;
        // it must border the enemy, and either share our mode of production against a
        // different one (solidarity of a kind), or smell a weak neighbour
        let borders = theirs.iter().any(|&e| self.neighbours_of(q).contains(&e));
        if !borders {
            return false;
        }
        let kin = self.polity_mode(q) == self.polity_mode(me) && theirs.iter().any(|&e| self.polity_mode(e) != self.polity_mode(q));
        let enemy: f64 = theirs.iter().map(|&e| self.military(e)).sum();
        kin || self.military(q) > 1.5 * enemy
    }

    /// The player calls polity `q` into war `wi`.
    pub fn call_ally(&mut self, wi: usize, q: usize, year: i32) -> bool {
        if !self.would_join(wi, q) || self.seat.as_ref().map(|s| s.treasury < CALL_COST).unwrap_or(true) {
            return false;
        }
        let me = self.player_polity().unwrap();
        self.seat.as_mut().unwrap().spend(crate::player::B_WAR, CALL_COST);
        let w = &mut self.wars_on[wi];
        if w.a.contains(&me) { w.a.push(q) } else { w.b.push(q) }
        let text = format!("Year {}: The {} joined the war beside the {}.", year, self.polities[q].name, self.polities[me].name);
        let cap = self.polities[q].capital_region;
        self.event(year, Some(cap), EventKind::War, text, vec![]);
        true
    }

    /// The war's score from the player's side (+ is winning), if the player is in it.
    pub fn my_score(&self, wi: usize) -> Option<f64> {
        let me = self.player_polity()?;
        let w = self.wars_on.get(wi)?;
        if w.a.contains(&me) { Some(w.score) } else if w.b.contains(&me) { Some(-w.score) } else { None }
    }

    /// Peace terms the player can get now in war `wi`: 0 white peace, 1 demand a region, 2 cede a region.
    pub fn peace_open(&self, wi: usize, year: i32) -> [bool; 3] {
        let Some(s) = self.my_score(wi) else { return [false; 3] };
        let w = &self.wars_on[wi];
        let me = self.player_polity().unwrap();
        let mine: usize = self.regions.iter().filter(|r| r.polity == me).count();
        // the enemy takes a white peace when it is not winning, or when the war has dragged
        [s >= -0.15 || year - w.since >= 8, s >= 0.5, mine > 1]
    }

    /// Make peace on `terms` (see `peace_open`).
    pub fn make_peace(&mut self, wi: usize, terms: usize, year: i32) -> bool {
        if !self.peace_open(wi, year).get(terms).copied().unwrap_or(false) {
            return false;
        }
        let me = self.player_polity().unwrap();
        let w = self.wars_on[wi].clone();
        let i_am_a = w.a.contains(&me);
        let (winner_is_a, takes) = match terms {
            1 => (i_am_a, true),
            2 => (!i_am_a, true),
            _ => (true, false),
        };
        let mut tail = String::new();
        if takes {
            if let Some((taker, lost)) = self.pick_prize(&w, winner_is_a) {
                let name = self.regions[lost].name.clone();
                self.take_region(taker, lost, year, true);
                tail = format!(" {} passed to the {}.", name, self.polities[self.regions[lost].polity].name);
            }
        }
        let other = if i_am_a { w.b[0] } else { w.a[0] };
        let text = format!("Year {}: The {} and the {} made peace after {} years of war.{}", year, self.polities[me].name, self.polities[other].name, year - w.since, tail);
        let cap = self.seat.as_ref().unwrap().region;
        self.event(year, Some(cap), EventKind::Peace, text, vec![]);
        self.wars_on.remove(wi);
        if let Some(s) = self.seat.as_mut() {
            for &q in if i_am_a { &w.b } else { &w.a } {
                s.truce.insert(q, year + TRUCE);
            }
        }
        // peace is popular
        for j in self.realm() {
            self.regions[j].sway(-0.06);
        }
        true
    }

    /// The front region the winning side would take: the weakest held by the losers that
    /// touches the winners, never a polity's capital while it has anything else.
    fn pick_prize(&self, w: &War, a_wins: bool) -> Option<(usize, usize)> {
        let mut best: Option<(usize, usize, f64)> = None;
        for (ra, rb) in self.fronts(w) {
            let (taker, lost) = if a_wins { (ra, rb) } else { (rb, ra) };
            let lp = self.regions[lost].polity;
            let holdings = self.regions.iter().filter(|r| r.polity == lp).count();
            if holdings > 1 && self.polities[lp].capital_region == lost {
                continue;
            }
            let v = self.regions[lost].pop;
            if best.map(|b| v < b.2).unwrap_or(true) {
                best = Some((taker, lost, v));
            }
        }
        best.map(|b| (b.0, b.1))
    }

    /// Region `lost` passes to the polity that holds `taker`.
    fn take_region(&mut self, taker: usize, lost: usize, year: i32, treaty: bool) {
        let pa = self.regions[taker].polity;
        let pb = self.regions[lost].polity;
        let old = self.polities[pb].name.clone();
        self.regions[lost].polity = pa;
        let (ca, cb) = (self.world.regions[taker].culture, self.world.regions[lost].culture);
        let mut tail = String::new();
        if ca != cb {
            let rb = &mut self.regions[lost];
            rb.sway(0.15);
            if let Some(e) = rb.exploited() {
                rb.classes[e].clarity = (rb.classes[e].clarity - 0.08).max(0.01);
            }
            tail = format!(", putting the {}-speaking people under foreign rule", self.world.cultures[cb].name);
        }
        let ruler = self.regions[taker].ruling().map(|c| self.regions[taker].classes[c].kind).unwrap_or(ClassKind::Lords);
        let general = self.figure(taker, ruler, Sub::Reaction, year);
        let text = format!(
            "Year {}: The {} {} {} from the {}{}. {}, commanded.",
            year,
            self.polities[pa].name,
            if treaty { "was ceded" } else { "took" },
            self.regions[lost].name,
            old,
            tail,
            self.who(general)
        );
        self.event(year, Some(lost), EventKind::Annexation, text, vec![general]);
        // A realm whose capital is taken moves its seat to what it still holds; the player's
        // seat goes with her realm, never with its conqueror. A realm with nothing left is gone.
        let mine = self.seat.as_ref().map(|s| !s.over && s.region == lost).unwrap_or(false);
        let reign = self.seat.as_ref().map(|s| s.mode());
        let left: Vec<usize> = (0..self.regions.len()).filter(|&j| self.regions[j].polity == pb).collect();
        if left.is_empty() {
            self.polities[pb].alive = false;
            if mine {
                let by = self.polities[pa].name.clone();
                self.fall(year, &old, &by);
            }
        } else if self.polities[pb].capital_region == lost || mine {
            let size = |j: &usize| self.regions[*j].pop;
            let to = if mine {
                // her own order's largest region if one is left, else the largest of any
                left.iter().filter(|&&j| Some(self.regions[j].mode) == reign).max_by(|a, b| size(a).partial_cmp(&size(b)).unwrap()).or(left.iter().max_by(|a, b| size(a).partial_cmp(&size(b)).unwrap()))
            } else {
                left.iter().max_by(|a, b| size(a).partial_cmp(&size(b)).unwrap())
            };
            let to = *to.unwrap();
            self.polities[pb].capital_region = to;
            if mine {
                if let Some(s) = self.seat.as_mut() {
                    s.region = to;
                }
            }
            let text = format!("Year {}: With {} lost, the {} moved its seat to {}.", year, self.regions[lost].name, old, self.regions[to].name);
            self.event(year, Some(to), EventKind::Annexation, text, vec![]);
        }
    }

    /// One year of every war.
    pub(crate) fn step_wars(&mut self, year: i32, dt: f64) {
        let me = self.player_polity();
        // wars end when a side is gone or no longer touches the other
        let mut k = 0;
        while k < self.wars_on.len() {
            let w = self.wars_on[k].clone();
            let dead = w.a.iter().all(|&p| !self.polities[p].alive) || w.b.iter().all(|&p| !self.polities[p].alive);
            let stale = self.fronts(&w).is_empty() || year - w.since > 25;
            let orphan = me.map(|m| !w.a.contains(&m) && !w.b.contains(&m)).unwrap_or(true);
            if dead || stale || orphan {
                let how = if dead { "ended, one side being no more" } else { "guttered out" };
                let text = format!("Year {}: The war between the {} and the {} {}.", year, self.polities[w.a[0]].name, self.polities[w.b[0]].name, how);
                let cap = self.polities[w.a[0]].capital_region;
                self.event(year, Some(cap), EventKind::Peace, text, vec![]);
                if let (Some(m), Some(s)) = (me, self.seat.as_mut()) {
                    if w.a.contains(&m) || w.b.contains(&m) {
                        for &q in if w.a.contains(&m) { &w.b } else { &w.a } {
                            s.truce.insert(q, year + TRUCE);
                        }
                    }
                }
                self.wars_on.remove(k);
            } else {
                k += 1;
            }
        }
        // The player's realm carries its wars: a year of weariness for each year at war, shed at
        // half that pace in peace. One war after another finds a people with no cheer left in it.
        let fighting = me.map(|m| self.wars_on.iter().any(|w| w.a.contains(&m) || w.b.contains(&m))).unwrap_or(false);
        if let Some(s) = self.seat.as_mut() {
            s.weary = if fighting { (s.weary + dt).min(20.0) } else { (s.weary - 0.5 * dt).max(0.0) };
        }
        let weary = self.seat.as_ref().map(|s| s.weary).unwrap_or(0.0);
        let upkeep = self.war_upkeep();
        for k in 0..self.wars_on.len() {
            let w = self.wars_on[k].clone();
            let sa: f64 = w.a.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
            let sb: f64 = w.b.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
            let drift = dt * 0.16 * (sa - sb) / (sa + sb) + (self.chunk_rng.f64() - 0.5) * 0.08 * dt.sqrt();
            let mut score = w.score + drift;
            // the cost of it, on both sides: lives at the front, weariness everywhere
            let years = (year - w.since) as f64;
            let fronts = self.fronts(&w);
            for (ra, rb) in &fronts {
                for &i in [ra, rb] {
                    self.regions[i].pop *= 0.997f64.dpow(dt);
                }
            }
            for r in self.regions.iter_mut().filter(|r| w.a.contains(&r.polity) || w.b.contains(&r.polity)) {
                let losing = if w.a.contains(&r.polity) { score < -0.2 } else { score > 0.2 };
                // a short rally, then weariness that grows with the years; the player's realm
                // counts the years of every war it has not yet slept off
                let carried = if Some(r.polity) == me { weary.max(years) } else { years };
                r.sway(dt * if carried < 2.0 { -0.03 } else { 0.02 + 0.006 * carried.min(12.0) });
                if losing {
                    if let Some(e) = r.exploited() {
                        r.classes[e].clarity += 0.024 * dt * (1.0 - r.classes[e].clarity);
                    }
                }
            }
            if let (Some(m), Some(s)) = (me, self.seat.as_mut()) {
                if w.a.contains(&m) || w.b.contains(&m) {
                    let paid = (upkeep * dt).min(s.treasury.max(0.0));
                    s.spend(crate::player::B_WAR, paid);
                }
            }
            // a breakthrough: a region changes hands and the front settles again
            if score.abs() >= 1.0 {
                let a_wins = score > 0.0;
                if let Some((taker, lost)) = self.pick_prize(&w, a_wins) {
                    self.take_region(taker, lost, year, false);
                    if a_wins { self.wars_on[k].taken.0 += 1 } else { self.wars_on[k].taken.1 += 1 }
                }
                score = if a_wins { 0.35 } else { -0.35 };
            }
            self.wars_on[k].score = score;
            // escalation: a side that is losing may find a friend of its own kind
            if self.chunk_rng.chance(0.06 * dt) {
                let (losers_a, losing) = (score < -0.3, score.abs() > 0.3);
                if losing {
                    let (mine, theirs) = if losers_a { (w.a.clone(), w.b.clone()) } else { (w.b.clone(), w.a.clone()) };
                    if me.map(|m| !mine.contains(&m)).unwrap_or(true) {
                        let lm = self.polity_mode(mine[0]);
                        let cand = (0..self.polities.len()).find(|&q| {
                            self.polities[q].alive && !mine.contains(&q) && !theirs.contains(&q) && Some(q) != me && self.polity_mode(q) == lm && theirs.iter().any(|&e| self.neighbours_of(q).contains(&e) && self.polity_mode(e) != lm)
                        });
                        if let Some(q) = cand {
                            if losers_a { self.wars_on[k].a.push(q) } else { self.wars_on[k].b.push(q) }
                            let text = format!("Year {}: The {} entered the war beside the {}.", year, self.polities[q].name, self.polities[mine[0]].name);
                            let cap = self.polities[q].capital_region;
                            self.event(year, Some(cap), EventKind::War, text, vec![]);
                        }
                    }
                }
            }
        }
    }
}
