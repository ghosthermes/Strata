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
    /// About something already under way (a war, a general strike, a decree that outlived
    /// its war): asked as soon as its tests hold, without the wait between questions or the dice.
    pub urgent: bool,
    /// Came with the reign arc: asked only where the sheet's `reign_arc` stands.
    pub arc: bool,
    pub title: String,
    pub text: String,
    pub options: Vec<Choice>,
    /// Who brings the question: which class of the region, and where they stand in it.
    pub voice: (Role, Sub),
    /// What the realm hears while the question is still gathering. Empty: it comes unannounced.
    pub omen: String,
    /// The text when the question returns, written for the answer it was last given under
    /// this reign: (that answer, the text). Item 822. With none for that answer, `text`.
    pub again: Vec<(usize, String)>,
}

impl Dilemma {
    /// The text to ask with, given how the question was last answered under this reign.
    pub fn text_after(&self, last: Option<usize>) -> &str {
        last.and_then(|k| self.again.iter().find(|a| a.0 == k)).map(|a| a.1.as_str()).unwrap_or(&self.text)
    }
}

/// Can an answer that costs `cost` be given from a treasury of `treasury`? A free answer, or
/// one that pays, can always be given, even from a treasury in debt: a question that holds the
/// clock must always leave the ruler a way through it (Raven's soft lock, 6 Dec 2026: every
/// answer greyed out on a realm in debt, the free one too).
pub fn can_pay(cost: f64, treasury: f64) -> bool {
    cost <= 0.0 || cost <= treasury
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
                out.push(Dilemma { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], when: vec![], cooldown: 10, major: false, special: false, urgent: false, arc: false, voice: (Role::Exploited, Sub::Aware), omen: String::new(), again: vec![], title: String::new(), text: String::new(), options: vec![] });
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
                "urgent" => d.urgent = v == "yes",
                "arc" => d.arc = v == "yes",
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
                "again" => {
                    let (k, t) = v.split_once('|').expect("dilemmas.txt: again needs answer | text");
                    d.again.push((k.trim().parse().expect("dilemmas.txt: again answer number"), t.trim().into()));
                }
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
            // what a test or an answer names in another system must exist there
            for (v, _, _) in &d.when {
                match v.split_once(':') {
                    Some(("law", id)) => assert!(crate::laws::laws().iter().any(|l| l.id == id), "dilemma {}: no law `{id}`", d.id),
                    Some(("chunk", id)) => assert!(crate::scriptlets::defs().iter().any(|c| c.id == id), "dilemma {}: no scriptlet `{id}`", d.id),
                    Some(("after", what)) => {
                        let (id, k) = what.split_once('/').unwrap_or_else(|| panic!("dilemma {}: `after:` needs a dilemma and an answer, as in after:union_drive/0", d.id));
                        let k: usize = k.parse().unwrap_or_else(|_| panic!("dilemma {}: `after:{what}` needs the number of an answer", d.id));
                        let of = out.iter().find(|x| x.id == id).unwrap_or_else(|| panic!("dilemma {}: no dilemma `{id}`", d.id));
                        assert!(k < of.options.len(), "dilemma {}: `{id}` has no answer {k}", d.id);
                    }
                    Some((other, _)) => panic!("dilemma {}: unknown test `{other}:`", d.id),
                    None => {}
                }
            }
            for o in &d.options {
                for e in &o.effects {
                    if let Some((verb, id)) = e.var.split_once(':') {
                        assert!(matches!(verb, "enact" | "repeal"), "dilemma {}: unknown effect `{}`", d.id, e.var);
                        assert!(crate::laws::laws().iter().any(|l| l.id == id), "dilemma {}: no law `{id}`", d.id);
                    }
                }
            }
        }
        out
    })
}

/// Effects of an answer that fall on the realm's war, bill or laws, not on a region.
pub fn is_seat_effect(var: &str) -> bool {
    SEAT_EFFECTS.contains(&var) || var.starts_with("enact:") || var.starts_with("repeal:")
}

/// The names the seat reads. (840) No name may also be read by a region (`Sim::chunk_apply`):
/// `turn` once meant both the front turning and newcomers turned back, so turning migrants
/// back in a war ended the war on the enemy's terms. The second is `sendback` now, and the
/// test below holds every name to one reader.
pub const SEAT_EFFECTS: [&str; 11] = ["weary", "bill", "front", "reserves", "turn", "bank", "trust", "gapfix", "last", "charter", "press"];

/// How much of a blow still weighs on the realm a year later, and how much a single blow weighs.
pub const REEL_KEEP: f64 = 0.65;
pub const REEL_BLOW: f64 = 0.4;
// How far a reeling realm is spared new questions, and how far a long calm invites them: the
// balance sheet's `reel_spares`, `calm_from` and `calm_adds`.

impl Sim {
    /// The budget for trouble. Thesis: pace trouble like a storyteller, easing off after a
    /// blow and pressing a realm that is doing well. Counter: then the world is rigged, and a
    /// materialist history has no director. Synthesis: both halves have material grounds, so
    /// they are in the world, shown to the player, and read by the dice like any other figure.
    /// A people that has just risen, starved or buried its dead has spent itself: new questions
    /// come less often to a realm that is reeling. A realm long at peace with itself gathers
    /// claimants: every year of calm past the sixth, more of them come forward. What is
    /// already under way (`urgent`), and everything structural, is not touched.
    pub fn budget(&self) -> f64 {
        let Some(s) = self.seat.as_ref().filter(|_| self.budget_on) else { return 1.0 };
        // (a quarter on a new hand's first day, rising with her exposure: no day it jumps)
        let grace = crate::player::GRACE_BUDGET + (1.0 - crate::player::GRACE_BUDGET) * self.exposure();
        let b = crate::balance::sheet();
        grace * (1.0 - b.reel_spares * s.reeling) * (1.0 + b.calm_adds * (s.calm - b.calm_from as i32).clamp(0, 8) as f64)
    }

    /// When the year closes: what landed on the realm this year, and what it still carries.
    pub(crate) fn reckon_blows(&mut self, year: i32, regions_before: f64, regions_now: f64) -> u32 {
        let Some(s) = &self.seat else { return 0 };
        let pol = self.regions[s.region].polity;
        let mut blows = 0u32;
        for e in self.events.iter().rev().take_while(|e| e.year >= year) {
            let mine = e.region.map(|i| self.regions[i].polity == pol).unwrap_or(false);
            if mine && matches!(e.kind, EventKind::Revolt | EventKind::Massacre | EventKind::Famine | EventKind::Crisis | EventKind::Transition | EventKind::Secession) {
                blows += 1;
            }
        }
        if regions_now < regions_before {
            blows += 1;
        }
        let s = self.seat.as_mut().unwrap();
        s.reeling = (s.reeling * REEL_KEEP + REEL_BLOW * blows.min(2) as f64).min(1.0);
        if s.reeling < 0.05 {
            s.reeling = 0.0;
        }
        s.calm = if blows > 0 { 0 } else { s.calm + 1 };
        blows
    }

    /// The tests that raised dilemma `di` in region `i` and still hold, for the page to say why
    /// it is asked (item 1101): (what is read, above the mark or below it, the mark, its value).
    pub fn raised_by(&self, di: usize, i: usize, year: i32) -> Vec<(&'static str, bool, f64, f64)> {
        dilemmas()[di].when.iter().map(|(v, gt, mark)| (v.as_str(), *gt, *mark, self.dilemma_var(i, v, year))).filter(|&(_, gt, mark, now)| if gt { now > mark } else { now < mark }).collect()
    }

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
            // (W6) the front has turned against her rulers
            "turned" => self.seat.as_ref().map(|s| s.turned as u8 as f64).unwrap_or(0.0),
            // newcomers last year, as a share of the people (`migration.rs`)
            "came" => r.came / r.pop.max(1.0),
            // the land taken into consolidated farms, and how fast it went last year (item 439)
            "enclosed" => r.enclosed,
            "enclosing" => r.enclosing,
            "caste" => r.caste(),
            "siege" => r.siege,
            // (item 784) how far the working people of the best-living council realm on this realm's
            // border out-live its own: 0.2 is a fifth better; 0 with no commune beside it, or none
            // that lives better. The same comparison that alarms an owning realm no one plays.
            "lead" => {
                let mine = self.living_of(r.polity);
                if mine <= 0.0 { 0.0 } else { self.neighbours_of(r.polity).into_iter().filter(|&q| self.polity_mode(q) == Mode::Communal).map(|q| self.living_of(q) / mine - 1.0).fold(0.0, f64::max) }
            }
            // a bank run waits on the ruler here (the credit triangle, slice 3)
            "run" => (r.run > 0) as u8 as f64,
            // the ruled hold the local body here, without a charter (item 930)
            "two_powers" => self.two_powers(i) as u8 as f64,
            // a realm hers leans on has put a demand to her (item 718), asked at the seat
            "pressed" => (self.ties.demand.is_some() && self.seat.as_ref().is_some_and(|s| s.region == i)) as u8 as f64,
            // how much of the plant a few houses hold (item 514)
            "conc" => r.conc,
            // (a cartel standing here: the trust's question is asked of it. By concentration past 0.6 the
            // test held in 0.6 capitalist region-years in 100, and three playtests of some 900 capitalist
            // years never met the card; by a standing cartel with bread short, in 8.4)
            "cartel" => r.inst(crate::society::InstKind::Cartel),
            // how far those who work, and those who work their own, are split by their own gap (item 544)
            // (and the gap itself, richest tenth over poorest: the two questions are asked by it. Asked by
            // the split they held in 1 and 7 capitalist region-years in 100, and a playtest of 330
            // capitalist years never met either; by the gap, in about 10 and 14)
            "gap_labour" => ex.map(|e| r.classes[e].gap()).unwrap_or(0.0),
            "gap_petty" => r.classes.iter().find(|c| matches!(crate::history::role(c.kind), crate::history::Role::Middle)).map(|c| c.gap()).unwrap_or(0.0),
            "split_labour" => ex.map(|e| crate::gap::split(r.classes[e].gap(), crate::history::role(r.classes[e].kind))).unwrap_or(0.0),
            "split_petty" => r.classes.iter().find(|c| matches!(crate::history::role(c.kind), crate::history::Role::Middle)).map(|c| crate::gap::split(c.gap(), crate::history::Role::Middle)).unwrap_or(0.0),
            "strike" => if r.pressure.last_strike > 0 { (year - r.pressure.last_strike) as f64 } else { 999.0 },
            "treasury" => self.seat.as_ref().map(|s| s.treasury).unwrap_or(0.0),
            // what the other systems are doing: war, the law, scriptlets under way, past answers
            "war" => self.player_polity().map(|me| self.wars_on.iter().any(|w| w.a.contains(&me) || w.b.contains(&me)) as u8 as f64).unwrap_or(0.0),
            "weary" => self.seat.as_ref().map(|s| s.weary).unwrap_or(0.0),
            // how badly the worst of the realm's wars is going (0 when none is being lost)
            "losing" => (0..self.wars_on.len()).filter_map(|w| self.my_score(w)).map(|s| -s).fold(0.0, f64::max),
            "bill" => self.seat.as_ref().map(|s| s.bill.is_some() as u8 as f64).unwrap_or(0.0),
            "reeling" => self.seat.as_ref().map(|s| s.reeling).unwrap_or(0.0),
            "calm" => self.seat.as_ref().map(|s| s.calm as f64).unwrap_or(0.0),
            other => match other.split_once(':') {
                Some(("law", id)) => self.seat.as_ref().map(|s| s.enacted.iter().any(|&l| crate::laws::laws()[l].id == id) as u8 as f64).unwrap_or(0.0),
                Some(("chunk", id)) => r.data_chunks.iter().any(|a| crate::scriptlets::defs()[a.def].id == id) as u8 as f64,
                // years since that dilemma was answered that way; 999 if it never was, or was answered otherwise since
                Some(("after", what)) => {
                    let (id, k) = what.split_once('/').unwrap_or((what, "0"));
                    let di = dilemmas().iter().position(|d| d.id == id);
                    match (di, k.parse::<usize>().ok(), &self.seat) {
                        (Some(di), Some(k), Some(s)) => s.standing.get(&di).filter(|a| a.0 == k).map(|a| (year - a.1) as f64).unwrap_or(999.0),
                        _ => 999.0,
                    }
                }
                _ => panic!("dilemmas.txt: unknown variable `{other}`"),
            },
        }
    }

    /// The part of an answer that is not about one region: the war, the bill, the statute book.
    fn seat_effects(&mut self, fx: &[Effect], year: i32) {
        for e in fx {
            match e.var.as_str() {
                // (W6) the answer to the front turning: 1 peace at any price, 2 shoot the
                // ringleaders (a roll), 3 give them a voice, 4 let it run
                "turn" => {
                    self.answer_turn(e.delta.round() as u8, year);
                }
                // (carried out in `apply_choice`, which knows the region)
                "bank" | "trust" | "gapfix" | "last" | "charter" => {}
                "press" => self.press_answer(e.delta.round() as u8 == 1, year),
                "weary" => {
                    if let Some(s) = self.seat.as_mut() {
                        s.weary = (s.weary + e.delta).clamp(0.0, 20.0);
                    }
                }
                "bill" => {
                    if let Some(b) = self.seat.as_mut().and_then(|s| s.bill.as_mut()) {
                        b.progress += e.delta;
                    }
                }
                // the reserves are called: the call-up in every region of the realm goes past
                // its usual measure, and stays there while the war lasts (`step_wars`)
                "reserves" => {
                    // (W4: the answer moves the call-up lever to General, which replaces it)
                    if crate::war::levers_rule() {
                        if let Some(me) = self.player_polity() {
                            let x = &mut self.polities[me].purse.call;
                            *x = (*x).max(1);
                        }
                        continue;
                    }
                    for j in self.realm() {
                        let r = &mut self.regions[j];
                        r.mobilised = (r.mobilised.max(1.0) + e.delta).clamp(0.0, 2.0);
                    }
                }
                // the front of every war the realm is in moves its way (or against it)
                "front" => {
                    if let Some(me) = self.player_polity() {
                        for w in self.wars_on.iter_mut() {
                            let d = if w.a.contains(&me) { e.delta } else if w.b.contains(&me) { -e.delta } else { continue };
                            // (W2: every line of the war moves; the score follows them at the next day's fighting)
                            if crate::war::fronts_rule() {
                                for l in w.lines.iter_mut() {
                                    l.x = (l.x + d).clamp(-0.99, 0.99);
                                }
                            } else {
                                w.score = (w.score + d).clamp(-0.99, 0.99);
                            }
                        }
                    }
                }
                other => {
                    if let Some((verb, id)) = other.split_once(':') {
                        let Some(l) = crate::laws::laws().iter().position(|l| l.id == id) else { continue };
                        match verb {
                            "enact" => self.enact_law(l, year, true),
                            "repeal" => self.strike_law(l, year),
                            _ => {}
                        }
                    }
                }
            }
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
            Some(o) if can_pay(o.cost, treasury) => {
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
        // what the answer does in the region where it was asked, and what it does to the realm's
        // war, bill or statute book
        let (afar, here): (Vec<Effect>, Vec<Effect>) = o.effects.iter().cloned().partition(|e| is_seat_effect(&e.var));
        if let Some(s) = self.seat.as_mut() {
            s.spend(crate::player::B_POLITICS, o.cost);
            s.standing.insert(di, (k, if standing { s.standing[&di].1 } else { year }));
            s.linger.push((i, here.clone(), LINGER_YEARS));
        }
        if here.iter().any(|e| e.var == "militia" && e.delta > 0.0) && !self.regions[i].has(InstKind::Militia) {
            self.found_public(i, InstKind::Militia, year, "on the orders of the ruling power".into());
        }
        if here.iter().any(|e| e.var == "union" && e.delta > 0.0) && !self.regions[i].has(InstKind::Union) {
            self.found_public(i, InstKind::Union, year, "recognised by the owners".into());
        }
        self.chunk_apply(i, None, &here);
        self.seat_effects(&afar, year);
        // the answer to a bank run falls on the region it broke in (`debt.rs`)
        if let Some(e) = afar.iter().find(|e| e.var == "bank") {
            self.bank_answer(i, e.delta.round() as u8, year);
        }
        // and the answer to a trust that has cornered a market (`triangles.rs`, item 514)
        if let Some(e) = afar.iter().find(|e| e.var == "trust") {
            self.trust_answer(i, e.delta.round() as u8, o.cost);
        }
        // and an answer that parts a class's incomes or draws them together (`gap.rs`, item 544)
        if let Some(e) = afar.iter().find(|e| e.var == "gapfix") {
            self.gap_answer(i, e.delta.round() as u8);
        }
        // and an answer on who runs the region: a charter, or its local body dissolved (`tiers.rs`, item 930)
        if let Some(e) = afar.iter().find(|e| e.var == "charter") {
            self.charter_answer(i, e.delta.round() as u8);
        }
        // (820) the last act of an order: fight, bargain or step aside (`last_answer`)
        if let Some(e) = afar.iter().find(|e| e.var == "last") {
            self.last_answer(i, e.delta.round() as u8, year);
            return;
        }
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
            if year - y < s.stand_years && can_pay(dilemmas()[di].options[k].cost, s.treasury) {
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

    /// (820) The dilemma an order's fall raises at the seat, one for each order.
    pub fn last_dilemma(mode: Mode) -> Option<usize> {
        let id = match mode {
            Mode::Tributary => "last_lords",
            Mode::Capitalist => "last_capital",
            Mode::Communal => "last_councils",
            Mode::Directorate => "last_directorate",
            Mode::Collapsed => return None,
        };
        dilemmas().iter().position(|d| d.id == id)
    }

    /// The odds that an order fought for at the seat holds: rulers who pull together and the
    /// force they keep, against the anger in the capital's streets. The page shows the figure.
    pub fn last_odds(&self, i: usize) -> f64 {
        // (item 1005: soldiers and officials who have gone short for a generation do not stand either)
        self.last_odds_worn(i, self.regions[i].worn())
    }
    /// The same odds with long want having worn the order by `worn`: at 0, as they would be had the
    /// people been fed. The page shows what the years of want took.
    pub fn last_odds_worn(&self, i: usize, worn: f64) -> f64 {
        let b = crate::balance::sheet();
        let c = &self.regions[i];
        let org = c.ruling().map(|k| c.classes[k].org).unwrap_or(0.3);
        ((b.last_fight_base + b.last_fight_org * org + b.last_fight_repression * c.repression() - b.last_fight_unrest * c.unrest) / (1.0 + worn)).clamp(0.05, 0.75)
    }

    /// What a bargained handover leaves the next order in its treasury, as things stand, after
    /// an answer that costs `cost` is paid.
    pub fn last_purse(&self, cost: f64) -> f64 {
        let b = crate::balance::sheet();
        let left = self.seat.as_ref().map(|s| (s.treasury - cost).max(0.0)).unwrap_or(0.0);
        100.0 + (left * b.last_bargain_share).min(b.last_bargain_cap)
    }

    /// (820) The order of the player's seat is about to fall to `to`. Thesis: the theory grounds
    /// causes, never endings, so the dice end a reign as they end any order. Counter: forty years
    /// of play then end between two letters, and the ruler, who is "the zeitgeist of her polity,
    /// and its leadership de-personified", has nothing to say at the one moment a ruling class
    /// always says something. Synthesis: the dice still say that the order breaks and what
    /// stands ready to follow it. The ruling class answers within the year: fight (a throw
    /// against its own figures, shown), bargain the handover, or step aside. A question already
    /// waiting gives way, settled as if left alone. Returns false where nothing was raised and
    /// the fall goes ahead at once.
    pub(crate) fn raise_last_act(&mut self, i: usize, to: Mode, label: String, how: String, year: i32) -> bool {
        let Some(di) = Sim::last_dilemma(self.regions[i].mode) else { return false };
        match self.seat.as_ref().and_then(|s| s.pending.as_ref()).map(|p| dilemmas()[p.dilemma].special) {
            // a rising or a last act already waits: this break is not held
            Some(true) => return false,
            Some(false) => self.answer_now(year),
            None => {}
        }
        let voice = self.voice(i, Role::Ruling, Sub::Reaction, year);
        let Some(s) = self.seat.as_mut() else { return false };
        s.last_act = Some(Rising { region: i, to, label, how });
        s.dilemma_used.insert(di, year);
        s.last_dilemma = year;
        s.pending = Some(Pending { dilemma: di, region: i, year, answer: None, voice });
        true
    }

    /// For the tests and the page's own tests: the order of the seat is put in question now, as
    /// a crisis that breaks it would, with `to` standing ready to follow. Not a move in the game.
    pub fn test_last_act(&mut self, to: Mode, year: i32) -> bool {
        let Some(i) = self.seat.as_ref().filter(|s| !s.over).map(|s| s.region) else { return false };
        if self.regions[i].mode == to {
            return false;
        }
        self.raise_last_act(i, to, "A crisis of the order".into(), "the order was overturned".into(), year)
    }

    /// The answer to a last act: 1 fight for the order, 2 bargain the handover, 3 step aside.
    fn last_answer(&mut self, i: usize, k: u8, year: i32) {
        let Some(up) = self.seat.as_mut().and_then(|s| s.last_act.take()) else { return };
        let b = crate::balance::sheet();
        let name = self.regions[i].name.clone();
        let old = crate::player::ruler_name(self.regions[i].mode);
        // (the order may have changed under the question: conquered, or remade from outside)
        if self.regions[i].mode == up.to {
            return;
        }
        match k {
            1 => {
                let odds = self.last_odds(i);
                if self.chunk_rng.chance(odds) {
                    let r = &mut self.regions[i];
                    if let Some(e) = r.exploited() {
                        r.classes[e].org *= b.last_hold_org;
                    }
                    r.unrest = (r.unrest + b.last_hold_unrest).min(1.0);
                    r.pressure.last_crisis = year;
                    r.pressure.quelled_until = year + b.last_hold_years as i32;
                    let text = format!("Year {}: {} in {}. The order of {} was fought for in the streets, and held. The dead were buried at night.", year, up.label, name, old);
                    self.event(year, Some(i), EventKind::Crisis, text, vec![]);
                    return;
                }
                let text = format!("Year {}: The order of {} was fought for in the streets of {}, and lost.", year, old, name);
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
                self.regions[i].tools *= b.last_fall_tools;
                if let Some(s) = self.seat.as_mut() {
                    s.handover = Some((b.last_fall_treasury, 1.0));
                }
            }
            2 => {
                let purse = self.last_purse(0.0);
                self.regions[i].unrest *= b.last_bargain_unrest;
                if let Some(s) = self.seat.as_mut() {
                    s.handover = Some((purse, b.last_bargain_reeling));
                }
                let text = format!("Year {}: The handover at {} was bargained: {} gave up the seat on terms, and the treasury was not emptied on the way out.", year, name, old);
                self.event(year, Some(i), EventKind::Decision, text, vec![]);
            }
            _ => {
                self.regions[i].unrest *= b.last_aside_unrest;
                if let Some(s) = self.seat.as_mut() {
                    s.handover = Some((100.0, b.last_aside_reeling));
                }
                let text = format!("Year {}: At {} {} stepped aside without a shot.", year, name, old);
                self.event(year, Some(i), EventKind::Decision, text, vec![]);
            }
        }
        self.transition(up.region, up.to, &up.label, &up.how, year);
    }

    /// Perhaps raise a dilemma from the state of the realm (end of year).
    pub(crate) fn raise_dilemma(&mut self, year: i32) {
        let Some(s) = &self.seat else { return };
        if s.over || s.pending.is_some() {
            return;
        }
        let mode = s.mode();
        let realm = self.realm();
        let arc = crate::balance::sheet().reign_arc >= 1.0;
        let (mut open, mut urgent): (Vec<(usize, usize)>, Vec<(usize, usize)>) = (vec![], vec![]);
        for (di, d) in dilemmas().iter().enumerate() {
            if d.special || !d.modes.contains(&mode) || (d.arc && !arc) {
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
                    if d.urgent { urgent.push((di, i)) } else { open.push((di, i)) }
                }
            }
        }
        // What is already under way does not wait its turn or on the dice: it is asked now. Every
        // other question keeps three years from the last, and comes by the dice: less often to a
        // realm still reeling from a blow, more often to one long left in peace (see `budget`).
        let (di, i) = if let Some(&first) = urgent.first() {
            first
        } else {
            if open.is_empty() || year - s.last_dilemma < crate::balance::sheet().question_gap as i32 || !self.chunk_rng.chance(crate::balance::sheet().question_chance * self.budget()) {
                return;
            }
            open[(self.chunk_rng.f64() * open.len() as f64) as usize % open.len()]
        };
        let s = self.seat.as_mut().unwrap();
        s.dilemma_used.insert(di, year);
        // the same question within twenty years gets the same answer, without asking,
        // as long as the treasury can still pay for it
        // (never a bank run: what the treasury pays there is the size of the run, not a stated
        // cost, so an answer given once would pay any later sum unasked. Playtest fault 667:
        // "Carry the bank on the treasury" paid 455 three years on with no card)
        let asks_always = dilemmas()[di].options.iter().any(|o| o.effects.iter().any(|e| e.var == "bank" || e.var == "press"));
        if let Some(&(k, y)) = s.standing.get(&di).filter(|_| !asks_always) {
            if year - y < s.stand_years && can_pay(dilemmas()[di].options[k].cost, s.treasury) {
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

#[cfg(test)]
mod effect_name_tests {
    use super::*;
    use crate::history::Sim;
    use crate::world::generate;

    /// (840) An effect's name is read in one place only: what the seat reads, no region reads.
    #[test]
    fn no_effect_name_is_read_twice() {
        std::panic::set_hook(Box::new(|_| {}));
        for name in SEAT_EFFECTS {
            let read_by_a_region = std::panic::catch_unwind(|| {
                let mut sim = Sim::new(generate(3, 24), 3);
                sim.chunk_apply(0, None, &[Effect { var: name.to_string(), delta: 0.0 }]);
            })
            .is_ok();
            assert!(!read_by_a_region, "the effect `{name}` is read by the seat and by a region: rename one");
        }
        let _ = std::panic::take_hook();
        // and the newcomers turned back are a region's matter, whatever the war is doing
        let arrivals = dilemmas().iter().find(|d| d.id == "arrivals").expect("the arrivals question");
        for o in &arrivals.options {
            assert!(o.effects.iter().all(|e| e.var != "turn"), "arrivals: `{}` would answer the front turning", o.label);
        }
        assert!(arrivals.options.iter().any(|o| o.effects.iter().any(|e| e.var == "sendback" && !is_seat_effect(&e.var))));
    }
}
