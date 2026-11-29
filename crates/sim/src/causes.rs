//! Causes: people outside the palace who want one thing and organise to get it.
//!
//! Thesis: a lever with no one angry about it is a dial; history needs actors below the state.
//! Counter: actors thrown up by dice are great-man history, and three kinds of actor are
//! three shallow systems.
//! Synthesis: one thing, a cause. It has a base (a class in a region), a grievance (a
//! number the simulation already tracks), a demand (something the game can actually do),
//! a ladder (petition, strike, rising) and a face (a named person). Two rules hold it to
//! the ground: no cause is born without its grievance, and a cause that loses its leader
//! finds another for as long as the grievance lasts.

use crate::goods::{CLOTH, GRAIN, MONTHS, N, TOOLS};
use crate::history::{Region, Sim};
use crate::society::{ClassKind, EventKind, Mode, Sub};
use crate::works::{GRANARY, ROAD, SCHOOL};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Bread,
    Ease,
    FreeTrade,
    Protection,
    Peace,
    School,
    Road,
}

pub const KINDS: [Kind; 7] = [Kind::Bread, Kind::Ease, Kind::FreeTrade, Kind::Protection, Kind::Peace, Kind::School, Kind::Road];
pub const RUNGS: [&str; 3] = ["petition", "strike", "rising"];
/// Strength at which a cause climbs to a strike, and to a rising.
pub const CLIMB: [f64; 2] = [0.35, 0.7];

impl Kind {
    pub fn index(self) -> usize {
        KINDS.iter().position(|k| *k == self).unwrap()
    }
    /// The grievance must pass this for a cause to be born, and stay above 70% of it to keep growing.
    pub fn line(self) -> f64 {
        match self {
            Kind::Bread => 0.5,
            Kind::Ease => 0.40,
            Kind::FreeTrade => 0.30,
            Kind::Protection => 0.40,
            Kind::Peace => 0.50,
            Kind::School => 0.40,
            Kind::Road => 0.45,
        }
    }
    fn title(self, region: &str) -> String {
        match self {
            Kind::Bread => format!("Bread League of {region}"),
            Kind::Ease => format!("{region} Committee of the Squeezed"),
            Kind::FreeTrade => format!("Open Gates Society of {region}"),
            Kind::Protection => format!("Home Goods League of {region}"),
            Kind::Peace => format!("{region} Mothers Against the War"),
            Kind::School => format!("Lamp Society of {region}"),
            Kind::Road => format!("{region} Carters' Road Petition"),
        }
    }
    /// How far up the ladder this kind of cause will go: people strike for a school, they do not storm the palace for one.
    pub fn top_rung(self) -> usize {
        match self {
            Kind::Bread | Kind::Ease | Kind::Peace => 2,
            _ => 1,
        }
    }
    pub fn grievance_words(self) -> &'static str {
        match self {
            Kind::Bread => "hunger and empty grain stalls",
            Kind::Ease => "anger at what is taken, and the cost of living",
            Kind::FreeTrade => "shut or taxed borders while goods run short",
            Kind::Protection => "foreign goods undercutting what is made at home",
            Kind::Peace => "a war that has gone on too long",
            Kind::School => "people who see clearly and have nowhere to learn",
            Kind::Road => "goods that cannot get in or out",
        }
    }
    pub fn demand_words(self) -> &'static str {
        match self {
            Kind::Bread => "grain sent here, or a granary built here",
            Kind::Ease => "your main lever eased a step",
            Kind::FreeTrade => "every border open",
            Kind::Protection => "a tariff on the borders",
            Kind::Peace => "peace",
            Kind::School => "a school built here",
            Kind::Road => "a road built here",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Cause {
    pub id: u32,
    pub kind: Kind,
    pub region: usize,
    pub class: ClassKind,
    pub name: String,
    /// 0 to 1. How many will turn out for it.
    pub strength: f64,
    /// 0 petition, 1 strike, 2 rising.
    pub rung: usize,
    pub born: i32,
    /// Months on the present rung.
    pub on_rung: i32,
    pub leader: Option<usize>,
    /// Months until a new leader comes forward (after one is bought or jailed).
    pub headless: i32,
    /// The grievance when it was last measured.
    pub grievance: f64,
    /// What stood when it was born, to tell whether the demand has since been met.
    mark: f64,
}

impl Sim {
    fn polity_stance(&self, p: usize, modes: &[Mode]) -> f64 {
        let ns = self.neighbours_of(p);
        if ns.is_empty() {
            return 0.0;
        }
        ns.iter().map(|&q| self.stance_toward(p, q, modes) as f64).sum::<f64>() / ns.len() as f64
    }

    fn war_years(&self, p: usize, year: i32) -> Option<f64> {
        self.wars_on.iter().filter(|w| w.a.contains(&p) || w.b.contains(&p)).map(|w| (year - w.since) as f64).fold(None, |a: Option<f64>, y| Some(a.map_or(y, |x| x.max(y))))
    }

    /// The class that would carry a cause of this kind here, if it is present in numbers.
    fn base_of(&self, kind: Kind, r: &Region) -> Option<ClassKind> {
        let has = |k: ClassKind| r.class(k).map(|i| r.classes[i].share > 0.03).unwrap_or(false);
        let ex = r.exploited().map(|e| r.classes[e].kind);
        match kind {
            Kind::Bread | Kind::Ease | Kind::Peace | Kind::School => ex,
            Kind::FreeTrade | Kind::Road => [ClassKind::Traders, ClassKind::Capital, ClassKind::PettyOwners].into_iter().find(|k| has(*k)),
            Kind::Protection => [ClassKind::PettyOwners, ClassKind::Peasants, ClassKind::Proletariat].into_iter().find(|k| has(*k)),
        }
    }

    /// How sharp the grievance behind a kind of cause is in region `i` right now (0 to 1).
    pub fn grievance(&self, kind: Kind, i: usize, year: i32, modes: &[Mode]) -> f64 {
        let r = &self.regions[i];
        if r.mode == Mode::Collapsed {
            return 0.0;
        }
        let m = &r.market;
        let g = match kind {
            Kind::Bread => r.deprivation.max(2.0 * m.shortage[GRAIN]),
            Kind::Ease => {
                if matches!(r.mode, Mode::Communal) {
                    0.0
                } else {
                    0.6 * r.unrest + 0.8 * (m.living_cost - 1.0).clamp(0.0, 0.5)
                }
            }
            Kind::FreeTrade => {
                let shut = self.polity_stance(r.polity, modes) / 2.0;
                let short = (1..N).map(|g| m.shortage[g]).fold(0.0, f64::max);
                if shut <= 0.0 { 0.0 } else { shut * (0.4 + 2.0 * short).min(1.0) }
            }
            Kind::Protection => {
                if self.polity_stance(r.polity, modes) > 0.5 {
                    0.0
                } else {
                    let share = |g: usize| (m.imports[g].max(0.0) / m.demand[g].max(1e-6)).min(1.0);
                    2.0 * share(GRAIN).max(share(CLOTH)).max(share(TOOLS))
                }
            }
            Kind::Peace => match self.war_years(r.polity, year) {
                Some(y) if y >= 2.0 => 0.3 + 0.05 * y.min(8.0) + 0.5 * r.unrest,
                _ => 0.0,
            },
            Kind::School => {
                if r.level(SCHOOL) > 0 || r.mode == Mode::Tributary {
                    0.0
                } else {
                    r.exploited().map(|e| r.classes[e].clarity).unwrap_or(0.0)
                }
            }
            Kind::Road => {
                if r.level(ROAD) > 0 {
                    0.0
                } else {
                    0.3 + 2.0 * m.shortage.iter().sum::<f64>() / N as f64
                }
            }
        };
        g.clamp(0.0, 1.0)
    }

    fn mark_of(&self, kind: Kind, i: usize) -> f64 {
        let r = &self.regions[i];
        match kind {
            Kind::Bread => r.level(GRANARY) as f64 + r.works.iter().filter(|w| w.kind == GRANARY).count() as f64 * 0.01,
            Kind::Ease => match &self.seat {
                Some(s) if self.ruled(i) => s.levers.first().copied().unwrap_or(0.0),
                _ => 0.0,
            },
            Kind::School => r.works.iter().filter(|w| w.kind == SCHOOL).count() as f64,
            Kind::Road => r.works.iter().filter(|w| w.kind == ROAD).count() as f64,
            _ => 0.0,
        }
    }

    /// Has what the cause asked for been done?
    fn demand_met(&self, c: &Cause, year: i32, modes: &[Mode]) -> bool {
        let r = &self.regions[c.region];
        match c.kind {
            Kind::Bread => self.mark_of(c.kind, c.region) > c.mark + 0.005 || c.grievance < 0.5 * c.kind.line(),
            Kind::Ease => self.ruled(c.region) && self.mark_of(c.kind, c.region) < c.mark - 1e-6,
            Kind::FreeTrade => self.polity_stance(r.polity, modes) <= 0.0,
            Kind::Protection => self.polity_stance(r.polity, modes) >= 0.5,
            Kind::Peace => self.war_years(r.polity, year).is_none(),
            Kind::School | Kind::Road => self.mark_of(c.kind, c.region) > c.mark,
        }
    }

    fn cause_event(&mut self, year: i32, i: usize, text: String, cast: Vec<usize>) {
        self.event(year, Some(i), EventKind::Organisation, format!("Year {year}: {text}"), cast);
    }

    /// A month in the life of every cause, and the birth of new ones.
    pub(crate) fn causes_month(&mut self, year: i32, m: usize) {
        let modes: Vec<Mode> = (0..self.polities.len()).map(|p| if self.polities[p].alive { self.polity_mode(p) } else { Mode::Collapsed }).collect();
        let dt = 1.0 / MONTHS as f64;
        // 1. the living
        let mut k = 0;
        while k < self.causes.len() {
            let (kind, i) = (self.causes[k].kind, self.causes[k].region);
            let g = self.grievance(kind, i, year, &modes);
            self.causes[k].grievance = g;
            let mine = self.ruled(i);
            if self.regions[i].mode == Mode::Collapsed {
                self.causes.remove(k);
                continue;
            }
            if self.demand_met(&self.causes[k], year, &modes) {
                let c = self.causes.remove(k);
                let r = &mut self.regions[i];
                r.unrest = (r.unrest - 0.06 * (0.5 + c.strength)).max(0.0);
                if let Some(e) = r.class(c.class) {
                    // they got it by turning out together, and they will remember that
                    r.classes[e].org = (r.classes[e].org + 0.03 * (0.5 + c.strength)).min(0.99);
                }
                if mine || c.rung >= 1 {
                    let name = self.regions[i].name.clone();
                    self.cause_event(year, i, format!("The {} got what it asked for in {}: {}. People there learned that turning out together works.", c.name, name, c.kind.demand_words()), c.leader.into_iter().collect());
                }
                continue;
            }
            let org = self.regions[i].class(self.causes[k].class).map(|e| self.regions[i].classes[e].org).unwrap_or(0.1);
            let line = kind.line();
            let c = &mut self.causes[k];
            if g >= 0.7 * line {
                // it grows with the grievance and with how organised its people already are; slower without a leader
                let lead = if c.leader.is_some() { 1.0 } else { 0.35 };
                c.strength = (c.strength + dt * lead * (0.12 + 0.4 * org) * (g / line).min(2.0)).min(1.0);
            } else {
                c.strength -= dt * 0.45;
            }
            c.on_rung += 1;
            if c.strength <= 0.03 {
                let c = self.causes.remove(k);
                if mine {
                    let name = self.regions[i].name.clone();
                    self.cause_event(year, i, format!("The {} faded in {}. What it was angry about had passed.", c.name, name), vec![]);
                }
                continue;
            }
            // a new face comes forward while the grievance holds
            if c.leader.is_none() {
                c.headless -= 1;
                if c.headless <= 0 && g >= 0.7 * line {
                    let class = c.class;
                    let f = self.figure(i, class, Sub::Aware, year);
                    self.causes[k].leader = Some(f);
                    if mine {
                        let (who, name) = (self.who(f), self.causes[k].name.clone());
                        self.cause_event(year, i, format!("{} took up the {}. The grievance had not gone anywhere, so neither had the cause.", who, name), vec![f]);
                    }
                }
            }
            let c = &mut self.causes[k];
            if c.rung < c.kind.top_rung() && c.strength >= CLIMB[c.rung] && c.on_rung >= 6 {
                c.rung += 1;
                c.on_rung = 0;
                let (rung, name, leader) = (c.rung, c.name.clone(), c.leader);
                if mine || rung == 2 {
                    let rn = self.regions[i].name.clone();
                    let text = if rung == 1 { format!("The {} called a strike in {}. Petitions had not been answered.", name, rn) } else { format!("The {} rose in {}. It began with a petition nobody answered.", name, rn) };
                    self.cause_event(year, i, text, leader.into_iter().collect());
                }
            }
            // a rising cannot stay in the streets for ever: after a year it is spent. It leaves
            // the place angrier and better organised than it found it, and starts again from a petition.
            if self.causes[k].rung == 2 && self.causes[k].on_rung >= 12 {
                let c = &mut self.causes[k];
                c.rung = 0;
                c.on_rung = 0;
                c.strength = (c.strength - 0.5).max(0.06);
                let (name, class) = (c.name.clone(), c.class);
                let r = &mut self.regions[i];
                r.unrest = (r.unrest + 0.06).min(1.0);
                if let Some(e) = r.class(class) {
                    r.classes[e].org = (r.classes[e].org + 0.03).min(0.99);
                }
                if mine {
                    let rn = self.regions[i].name.clone();
                    self.cause_event(year, i, format!("The rising of the {} in {} burned itself out. Nothing it asked for was given, and nobody there has forgotten.", name, rn), vec![]);
                }
            }
            // what a cause on the march does to the place it marches in
            let (rung, class) = (self.causes[k].rung, self.causes[k].class);
            let r = &mut self.regions[i];
            if rung >= 1 {
                r.unrest = (r.unrest + if rung == 2 { 0.010 } else { 0.004 }).min(1.0);
                if let Some(e) = r.class(class) {
                    r.classes[e].org = (r.classes[e].org + if rung == 2 { 0.004 } else { 0.0015 }).min(0.99);
                    if rung == 2 {
                        r.classes[e].clarity = (r.classes[e].clarity + 0.003).min(0.99);
                    }
                }
            }
            k += 1;
        }
        // 2. the newborn: one region in twelve is looked at each month, so births are spread over the year
        for i in 0..self.regions.len() {
            if (i + m) % MONTHS != 0 || self.regions[i].mode == Mode::Collapsed || self.causes.iter().filter(|c| c.region == i).count() >= if self.ruled(i) { 2 } else { 1 } {
                continue;
            }
            // the sharpest grievance here that nobody has yet taken up
            let mut best: Option<(Kind, f64)> = None;
            for kind in KINDS {
                if self.causes.iter().any(|c| c.region == i && c.kind == kind) || self.base_of(kind, &self.regions[i]).is_none() {
                    continue;
                }
                let g = self.grievance(kind, i, year, &modes);
                if g > kind.line() && best.map(|b| g / kind.line() > b.1).unwrap_or(true) {
                    best = Some((kind, g / kind.line()));
                }
            }
            let Some((kind, over)) = best else { continue };
            let class = self.base_of(kind, &self.regions[i]).unwrap();
            let f = self.figure(i, class, Sub::Aware, year);
            let name = kind.title(&self.regions[i].name);
            self.next_cause += 1;
            let c = Cause { id: self.next_cause, kind, region: i, class, name: name.clone(), strength: 0.12, rung: 0, born: year, on_rung: 0, leader: Some(f), headless: 0, grievance: (over * kind.line()).min(1.0), mark: self.mark_of(kind, i) };
            self.causes.push(c);
            if self.ruled(i) {
                let who = self.who(f);
                self.cause_event(year, i, format!("{} founded the {}. It grew out of {}. It wants {}.", who, name, kind.grievance_words(), kind.demand_words()), vec![f]);
            }
        }
    }

    /// What it costs the player to buy off a cause's leader.
    pub fn buy_cost(&self, c: &Cause) -> f64 {
        (10.0 + 40.0 * c.strength).round()
    }

    /// The player answers a cause: 0 concede (do what it asks, where that is one act),
    /// 1 buy off its leader, 2 repress it.
    pub fn answer_cause(&mut self, id: u32, what: usize, year: i32, now: i32) -> bool {
        let Some(k) = self.causes.iter().position(|c| c.id == id) else { return false };
        let (i, kind) = (self.causes[k].region, self.causes[k].kind);
        if !self.ruled(i) {
            return false;
        }
        match what {
            0 => match kind {
                Kind::Bread => {
                    if let Some(s) = self.seat.as_mut() {
                        s.acted.remove(&(0, i));
                    }
                    if self.act(0, i, now) {
                        // carted grain answers the petition for now; the league stands down a step
                        let c = &mut self.causes[k];
                        c.strength = (c.strength - 0.3).max(0.0);
                        true
                    } else {
                        false
                    }
                }
                Kind::Ease => {
                    let Some(s) = self.seat.as_mut() else { return false };
                    let def = &crate::player::levers(s.mode())[0];
                    let step = (def.hi - def.lo) / 4.0;
                    if s.levers[0] <= def.lo + 1e-9 {
                        return false;
                    }
                    s.levers[0] = (s.levers[0] - step).max(def.lo);
                    true
                }
                Kind::FreeTrade => {
                    let Some(s) = self.seat.as_mut() else { return false };
                    s.trade_stance = 0;
                    s.border.clear();
                    true
                }
                Kind::Protection => {
                    let Some(s) = self.seat.as_mut() else { return false };
                    s.trade_stance = 1;
                    s.border.clear();
                    true
                }
                Kind::Peace => false,
                Kind::School => self.build(SCHOOL, i),
                Kind::Road => self.build(ROAD, i),
            },
            1 => {
                let cost = self.buy_cost(&self.causes[k]);
                let Some(s) = self.seat.as_mut() else { return false };
                if s.treasury < cost || self.causes[k].leader.is_none() {
                    return false;
                }
                s.treasury -= cost;
                let c = &mut self.causes[k];
                let f = c.leader.take().unwrap();
                // a bought leader is the rulers' creature now, and will not lead this again
                self.figures[f].sub = Sub::Reaction;
                let c = &mut self.causes[k];
                c.headless = 8;
                c.strength = (c.strength - 0.25).max(0.04);
                if c.rung > 0 {
                    c.rung -= 1;
                    c.on_rung = 0;
                }
                let (who, name) = (self.who(f), self.causes[k].name.clone());
                self.cause_event(year, i, format!("{} left the {} for a post and a pension. The cause lost its voice, not its reason.", who, name), vec![f]);
                true
            }
            2 => {
                let c = &mut self.causes[k];
                let f = c.leader.take();
                c.headless = 10;
                c.strength = (c.strength - 0.3).max(0.04);
                c.rung = 0;
                c.on_rung = 0;
                let (name, class) = (c.name.clone(), c.class);
                let r = &mut self.regions[i];
                r.unrest = (r.unrest + 0.04).min(1.0);
                if let Some(e) = r.class(class) {
                    r.classes[e].clarity = (r.classes[e].clarity + 0.03).min(0.99);
                }
                let text = match f {
                    Some(f) => {
                        self.figures[f].died = Some(year);
                        format!("Security broke up the {} and {} did not come home. Everyone in the district knows why.", name, self.figures[f].name)
                    }
                    None => format!("Security broke up a meeting of the {}. It had no leader to take, so it took the hall.", name),
                };
                self.cause_event(year, i, text, f.into_iter().collect());
                true
            }
            _ => false,
        }
    }

    /// Once a year, other realms answer the causes in their own regions, each after its kind.
    pub(crate) fn causes_year(&mut self, year: i32) {
        for k in 0..self.causes.len() {
            let i = self.causes[k].region;
            if self.ruled(i) || self.causes[k].rung == 0 {
                continue;
            }
            let roll = self.chunk_rng.f64();
            if roll > 0.5 {
                continue;
            }
            let class = self.causes[k].class;
            match self.regions[i].mode {
                // lords and the Directorate send troops
                Mode::Tributary | Mode::Directorate => {
                    let c = &mut self.causes[k];
                    if let Some(f) = c.leader.take() {
                        self.figures[f].died = Some(year);
                    }
                    let c = &mut self.causes[k];
                    c.headless = 10;
                    c.strength = (c.strength - 0.3).max(0.04);
                    c.rung = 0;
                    c.on_rung = 0;
                    let r = &mut self.regions[i];
                    r.unrest = (r.unrest + 0.04).min(1.0);
                    if let Some(e) = r.class(class) {
                        r.classes[e].clarity = (r.classes[e].clarity + 0.03).min(0.99);
                    }
                }
                // capital buys the leader
                Mode::Capitalist => {
                    if let Some(f) = self.causes[k].leader.take() {
                        self.figures[f].sub = Sub::Reaction;
                    }
                    let c = &mut self.causes[k];
                    c.headless = 8;
                    c.strength = (c.strength - 0.25).max(0.04);
                    c.rung -= 1;
                    c.on_rung = 0;
                }
                // the councils argue it out and mostly give way
                _ => {
                    let c = &mut self.causes[k];
                    c.strength = (c.strength - 0.4).max(0.0);
                }
            }
        }
    }
}
