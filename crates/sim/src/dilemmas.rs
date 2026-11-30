//! Dilemmas: the realm asks the ruling power a question, CK3 style.
//!
//! Thesis: a ruling class that only sets dials is not playing; the line climbs on its own.
//! Counter: a game that fires events on a timer is a script, not a history.
//! Synthesis: dilemmas are raised by the material state of one of your regions (the same
//! numbers the rotors read), each option is a material nudge, and silence is an option
//! too: the last one, applied when the year turns.

use crate::history::{Role, Sim};
use crate::scriptlets::{effects, Effect};
use crate::society::{EventKind, InstKind, Mode, Sub};
use std::sync::OnceLock;

#[derive(Clone, Debug)]
pub struct Choice {
    pub label: String,
    pub cost: f64,
    pub effects: Vec<Effect>,
    pub text: String,
}

#[derive(Clone, Debug)]
pub struct Dilemma {
    pub id: String,
    pub modes: Vec<Mode>,
    pub when: Vec<(String, bool, f64)>,
    pub cooldown: i32,
    /// A major political question stops the clock; the rest wait at the edge until the year closes.
    pub major: bool,
    /// Raised by an event in the world, not by a reading of the realm's state.
    pub special: bool,
    pub title: String,
    pub text: String,
    pub options: Vec<Choice>,
    /// Who brings the question: which class of the region, and where they stand in it.
    pub voice: (Role, Sub),
    /// What the realm hears while the question is still gathering. Empty: it comes unannounced.
    pub omen: String,
}

/// A dilemma waiting for an answer.
#[derive(Clone, Debug)]
pub struct Pending {
    pub dilemma: usize,
    pub region: usize,
    pub year: i32,
    pub answer: Option<usize>,
    /// The named person who brings it, if the region has someone of that class.
    pub voice: Option<usize>,
}

/// A province that has risen to break away and take a new ruling order.
#[derive(Clone, Debug)]
pub struct Rising {
    pub region: usize,
    pub to: Mode,
    pub label: String,
    pub how: String,
}

/// The dilemma a rising raises.
pub fn rising_dilemma() -> usize {
    dilemmas().iter().position(|d| d.id == "rising").expect("dilemmas.txt: no [rising]")
}

/// Years an answer stands as policy before the realm asks again, unless the player says otherwise.
pub const STANDS: i32 = 20;
/// The share of a choice's push that keeps being applied each year afterwards, and for how many years.
pub const LINGER: f64 = 0.25;
pub const LINGER_YEARS: i32 = 4;

const SOURCE: &str = include_str!("../data/dilemmas.txt");

fn mode(m: &str) -> Mode {
    match m {
        "tributary" => Mode::Tributary,
        "capitalist" => Mode::Capitalist,
        "communal" => Mode::Communal,
        "directorate" => Mode::Directorate,
        _ => Mode::Collapsed,
    }
}

pub fn dilemmas() -> &'static [Dilemma] {
    static D: OnceLock<Vec<Dilemma>> = OnceLock::new();
    D.get_or_init(|| {
        let mut out: Vec<Dilemma> = vec![];
        for line in SOURCE.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if line.starts_with('[') {
                out.push(Dilemma { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], when: vec![], cooldown: 10, major: false, special: false, voice: (Role::Exploited, Sub::Aware), omen: String::new(), title: String::new(), text: String::new(), options: vec![] });
                continue;
            }
            let (k, v) = line.split_once('=').expect("dilemmas.txt: bad line");
            let (k, v) = (k.trim(), v.trim());
            let d = out.last_mut().expect("dilemmas.txt: key before [id]");
            match k {
                "mode" => d.modes = v.split_whitespace().map(mode).collect(),
                "when" => {
                    d.when = v
                        .split(',')
                        .map(|t| {
                            let t = t.trim();
                            let (gt, (a, b)) = if let Some(p) = t.split_once('>') { (true, p) } else { (false, t.split_once('<').expect("dilemmas.txt: when needs > or <")) };
                            (a.trim().to_string(), gt, b.trim().parse().expect("dilemmas.txt: when number"))
                        })
                        .collect()
                }
                "major" => d.major = v == "yes",
                "special" => d.special = v == "yes",
                "cooldown" => d.cooldown = v.parse().expect("dilemmas.txt: cooldown"),
                "voice" => {
                    let (r, s) = v.split_once(' ').expect("dilemmas.txt: voice needs a class and a stand");
                    d.voice = (
                        match r {
                            "ex" => Role::Exploited,
                            "ruling" => Role::Ruling,
                            "mid" => Role::Middle,
                            other => panic!("dilemmas.txt: unknown voice class `{other}`"),
                        },
                        match s.trim() {
                            "vanguard" => Sub::Vanguard,
                            "aware" => Sub::Aware,
                            "reaction" => Sub::Reaction,
                            "atomised" => Sub::Atomised,
                            other => panic!("dilemmas.txt: unknown voice stand `{other}`"),
                        },
                    );
                }
                "omen" => d.omen = v.into(),
                "title" => d.title = v.into(),
                "text" => d.text = v.into(),
                "option" => {
                    let p: Vec<&str> = v.split('|').map(|s| s.trim()).collect();
                    assert!(p.len() == 4, "dilemmas.txt: option needs label | cost | effects | text");
                    d.options.push(Choice { label: p[0].into(), cost: p[1].parse().expect("dilemmas.txt: cost"), effects: effects(p[2]), text: p[3].into() });
                }
                _ => panic!("dilemmas.txt: unknown key {k}"),
            }
        }
        for d in &out {
            assert!(d.options.len() >= 2, "dilemma {} needs two options", d.id);
            assert!(d.options.last().unwrap().cost <= 0.0, "dilemma {}: the default (last) option must be affordable", d.id);
        }
        out
    })
}

impl Sim {
    fn dilemma_var(&self, i: usize, var: &str, year: i32) -> f64 {
        let r = &self.regions[i];
        let ex = r.exploited();
        match var {
            "unrest" => r.unrest,
            "strain" => r.tension,
            "resonance" => r.resonance,
            "clarity" => ex.map(|e| r.classes[e].clarity).unwrap_or(0.0),
            "org" => ex.map(|e| r.classes[e].org).unwrap_or(0.0),
            "hunger" => r.deprivation,
            "caste" => r.caste(),
            "siege" => r.siege,
            "strike" => if r.pressure.last_strike > 0 { (year - r.pressure.last_strike) as f64 } else { 999.0 },
            "treasury" => self.seat.as_ref().map(|s| s.treasury).unwrap_or(0.0),
            other => panic!("dilemmas.txt: unknown variable `{other}`"),
        }
    }

    /// Great questions whose tests hold, or nearly hold, somewhere in the realm and that would
    /// be asked rather than answered by a standing answer: what the realm can hear coming.
    /// One region for each, the one nearest to it.
    pub fn brewing(&self, year: i32) -> Vec<(usize, usize)> {
        let Some(s) = &self.seat else { return vec![] };
        if s.over || s.pending.is_some() {
            return vec![];
        }
        let mode = s.mode();
        let realm = self.realm();
        let mut out = vec![];
        for (di, d) in dilemmas().iter().enumerate() {
            if d.special || !d.major || d.omen.is_empty() || !d.modes.contains(&mode) {
                continue;
            }
            if s.dilemma_used.get(&di).map(|&y| year - y < d.cooldown).unwrap_or(false) || s.standing.get(&di).map(|&(_, y)| year - y < s.stand_years).unwrap_or(false) {
                continue;
            }
            let mut best: Option<(usize, f64)> = None;
            for &i in &realm {
                // how near the furthest test is to holding: 1 or more means it holds
                let near = d
                    .when
                    .iter()
                    .map(|(v, gt, x)| {
                        let a = self.dilemma_var(i, v, year);
                        if *gt {
                            a / x.max(1e-9)
                        } else if a < *x {
                            1.0
                        } else {
                            0.0
                        }
                    })
                    .fold(f64::INFINITY, f64::min);
                if near >= 0.8 && best.map(|b| near > b.1).unwrap_or(true) {
                    best = Some((i, near));
                }
            }
            if let Some((i, _)) = best {
                out.push((di, i));
            }
        }
        out
    }

    /// Answer the pending dilemma (carried out the next day; see `seat_orders`).
    pub fn answer(&mut self, k: usize) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        let treasury = s.treasury;
        let Some(p) = s.pending.as_mut() else { return false };
        let d = &dilemmas()[p.dilemma];
        match d.options.get(k) {
            Some(o) if o.cost <= treasury => {
                p.answer = Some(k);
                true
            }
            _ => false,
        }
    }

    /// Carry out the answer given to the pending dilemma.
    pub(crate) fn answer_now(&mut self, year: i32) {
        let Some(p) = self.seat.as_mut().and_then(|s| s.pending.take()) else { return };
        let d = &dilemmas()[p.dilemma];
        let k = p.answer.unwrap_or(d.options.len() - 1);
        self.apply_choice(p.dilemma, k, p.region, year, false, p.voice);
    }

    /// When the year closes: a question still unanswered is settled by its last option, and
    /// what past answers are still doing is done again.
    pub(crate) fn resolve_dilemma(&mut self, year: i32) {
        let Some(p) = self.seat.as_mut().and_then(|s| s.pending.take()) else {
            self.linger(year);
            return;
        };
        let d = &dilemmas()[p.dilemma];
        let k = p.answer.unwrap_or(d.options.len() - 1);
        self.apply_choice(p.dilemma, k, p.region, year, false, p.voice);
        self.linger(year);
    }

    /// A choice holds. Organisation, clarity and the rest are pulled back each year toward what
    /// conditions make them, so a single push fades and the choice was decoration. So a choice
    /// keeps pushing: a quarter of its push each year for four years, on top of the push at the
    /// time. Policy is a standing pressure, not an event. (The mood has its own memory: `temper`.)
    pub(crate) fn linger(&mut self, _year: i32) {
        let Some(s) = self.seat.as_mut() else { return };
        let mut due = std::mem::take(&mut s.linger);
        for (i, fx, left) in due.iter_mut() {
            let part: Vec<Effect> = fx.iter().filter(|e| e.var != "militia" && e.var != "union").map(|e| Effect { var: e.var.clone(), delta: e.delta * LINGER }).collect();
            self.chunk_apply(*i, None, &part);
            *left -= 1;
        }
        due.retain(|l| l.2 > 0);
        if let Some(s) = self.seat.as_mut() {
            due.append(&mut s.linger);
            s.linger = due;
        }
    }

    /// A named person of region `i` to bring a question: the class in that role there, at that stand.
    fn voice(&mut self, i: usize, role: Role, sub: Sub, year: i32) -> Option<usize> {
        let class = self.regions[i].by_role(role).or(self.regions[i].exploited()).map(|c| self.regions[i].classes[c].kind)?;
        Some(self.figure(i, class, sub, year))
    }

    fn apply_choice(&mut self, di: usize, k: usize, i: usize, year: i32, standing: bool, voice: Option<usize>) {
        let d = &dilemmas()[di];
        let o = &d.options[k];
        if let Some(s) = self.seat.as_mut() {
            s.spend(crate::player::B_POLITICS, o.cost);
            s.standing.insert(di, (k, if standing { s.standing[&di].1 } else { year }));
            s.linger.push((i, o.effects.clone(), LINGER_YEARS));
        }
        if o.effects.iter().any(|e| e.var == "militia" && e.delta > 0.0) && !self.regions[i].has(InstKind::Militia) {
            self.found_public(i, InstKind::Militia, year, "on the orders of the ruling power".into());
        }
        if o.effects.iter().any(|e| e.var == "union" && e.delta > 0.0) && !self.regions[i].has(InstKind::Union) {
            self.found_public(i, InstKind::Union, year, "recognised by the owners".into());
        }
        self.chunk_apply(i, None, &o.effects);
        if d.special {
            // a rising: the last answer lets the province go, any other keeps it for some years
            match self.seat.as_mut().and_then(|s| s.rising.take()) {
                Some(up) if k + 1 == d.options.len() => {
                    self.transition(up.region, up.to, &up.label, &up.how, year);
                    return;
                }
                _ => self.regions[i].pressure.quelled_until = year + 6,
            }
        }
        let text = format!("Year {}: {}{}", year, if standing { format!("{} again. Your answer stands: {}. ", d.title, o.label) } else { String::new() }, o.text.replace("{region}", &self.regions[i].name));
        // the answer is remembered against the name of whoever brought the question
        self.event(year, Some(i), EventKind::Decision, text, voice.into_iter().collect());
    }

    /// A province of the player's realm has risen. The break waits on the player's answer;
    /// an answer that still stands from last time is given without asking.
    pub(crate) fn raise_rising(&mut self, i: usize, to: Mode, label: String, how: String, year: i32) {
        let di = rising_dilemma();
        let Some(s) = self.seat.as_mut() else { return };
        s.rising = Some(Rising { region: i, to, label, how });
        s.dilemma_used.insert(di, year);
        if let Some(&(k, y)) = s.standing.get(&di) {
            if year - y < s.stand_years && dilemmas()[di].options[k].cost <= s.treasury {
                self.apply_choice(di, k, i, year, true, None);
                return;
            }
        }
        s.last_dilemma = year;
        // the face of a rising is one of the order it means to bring
        let (role, sub) = match to {
            Mode::Communal => (Role::Exploited, Sub::Vanguard),
            Mode::Capitalist => (Role::Middle, Sub::Vanguard),
            _ => (Role::Ruling, Sub::Reaction),
        };
        let voice = self.voice(i, role, sub, year);
        if let Some(s) = self.seat.as_mut() {
            s.pending = Some(Pending { dilemma: di, region: i, year, answer: None, voice });
        }
    }

    /// Perhaps raise a dilemma from the state of the realm (end of year).
    pub(crate) fn raise_dilemma(&mut self, year: i32) {
        let Some(s) = &self.seat else { return };
        if s.over || s.pending.is_some() || year - s.last_dilemma < 3 {
            return;
        }
        let mode = s.mode();
        let realm = self.realm();
        let mut open: Vec<(usize, usize)> = vec![];
        for (di, d) in dilemmas().iter().enumerate() {
            if d.special || !d.modes.contains(&mode) {
                continue;
            }
            if s.dilemma_used.get(&di).map(|&y| year - y < d.cooldown).unwrap_or(false) {
                continue;
            }
            for &i in &realm {
                if d.when.iter().all(|(v, gt, x)| {
                    let a = self.dilemma_var(i, v, year);
                    if *gt { a > *x } else { a < *x }
                }) {
                    open.push((di, i));
                }
            }
        }
        if open.is_empty() || !self.chunk_rng.chance(0.45) {
            return;
        }
        let (di, i) = open[(self.chunk_rng.f64() * open.len() as f64) as usize % open.len()];
        let s = self.seat.as_mut().unwrap();
        s.dilemma_used.insert(di, year);
        // the same question within twenty years gets the same answer, without asking,
        // as long as the treasury can still pay for it
        if let Some(&(k, y)) = s.standing.get(&di) {
            if year - y < s.stand_years && dilemmas()[di].options[k].cost <= s.treasury {
                self.apply_choice(di, k, i, year, true, None);
                return;
            }
        }
        s.last_dilemma = year;
        let (role, sub) = dilemmas()[di].voice;
        let voice = self.voice(i, role, sub, year);
        if let Some(s) = self.seat.as_mut() {
            s.pending = Some(Pending { dilemma: di, region: i, year, answer: None, voice });
        }
    }
}
