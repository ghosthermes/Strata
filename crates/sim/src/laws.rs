//! Laws: policy the ruling power tries to pass.
//!
//! Thesis: the player wants agency over the shape of the state, as in Victoria.
//! Counter: in a materialist sim a law is not a switch; the state is a relation of class
//! forces, and paper that no class will enforce is only paper.
//! Synthesis: a law is a bill. Each year it moves by the organised weight of the classes
//! for it minus those against (the same clarity and organisation numbers everything else
//! reads), plus what the player spends pushing it. The fight itself moves the numbers:
//! a class resisting a bill grows angrier or less united while it is on the table. So a
//! bill can be used to reform, to react, or to sharpen a contradiction on purpose.
//!
//! A law that has passed is not an event either. Thesis: enacting it should change the
//! numbers, once. Counter: then it is a decision with a slower button, and nothing about
//! the realm is different afterwards. Synthesis: a law in force binds the ruler's own hand.
//! It sets a floor or a ceiling on a lever (`bind`), for as long as it stands, and it can
//! only be taken off the books the way it was put on: by a bill, against whoever it serves.
//!
//! Laws stand in groups. Thesis: each law is its own switch, on or off. Counter (Victoria 3's):
//! a realm never has no rule on who works how long or who bears arms; it has custom until it
//! has a law, and two laws that answer the same question cannot both stand. Synthesis: every
//! law names the question it answers (`group`). One law to a question: the day a rival passes,
//! the law it answers is struck from the books, with all that a repeal undoes.

use crate::history::Sim;
use crate::player::ruler_name;
use crate::scriptlets::{effects, Effect};
use crate::society::{EventKind, InstKind, Mode};
use std::sync::OnceLock;

#[derive(Clone, Debug)]
pub struct Law {
    pub id: String,
    pub modes: Vec<Mode>,
    pub label: String,
    pub kind: String,
    /// The question this law answers. Laws of one group cannot stand together.
    pub group: String,
    /// ruling, exploited, middle: -1 against .. +1 for
    pub stance: [f64; 3],
    pub effects: Vec<Effect>,
    /// What the law holds the ruler's levers to while it stands.
    pub binds: Vec<Bind>,
    pub text: String,
    pub done: String,
}

/// A floor (`max` false) or a ceiling (`max` true) a law sets on a lever.
#[derive(Clone, Debug)]
pub struct Bind {
    pub lever: String,
    pub max: bool,
    pub value: f64,
}

/// A law on the table: to be enacted, or (`repeal`) to be struck from the books.
#[derive(Clone, Debug)]
pub struct Bill {
    pub law: usize,
    pub since: i32,
    /// -0.5 (defeated) .. 1.0 (enacted)
    pub progress: f64,
    /// what the classes move it in a year, before pushing
    pub backing: f64,
    /// the ruler is pushing it, and for how many more months the push is paid
    pub pushed: bool,
    pub push_left: u8,
    pub repeal: bool,
}

/// The share of a law's one-off push on the mood that is undone when it is repealed.
pub const REPEAL: f64 = 0.5;

pub const PROPOSE_COST: f64 = 40.0;
pub const PUSH_COST: f64 = 60.0;
/// What a year's push adds to a bill's progress.
pub const PUSH: f64 = 0.25;
/// The share of a law's effects that is felt again every year it stands.
pub const STANDING: f64 = 0.1;

const SOURCE: &str = include_str!("../data/laws.txt");

pub fn laws() -> &'static [Law] {
    static D: OnceLock<Vec<Law>> = OnceLock::new();
    D.get_or_init(|| {
        let mut out: Vec<Law> = vec![];
        for line in SOURCE.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if line.starts_with('[') {
                out.push(Law { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], label: String::new(), kind: "reform".into(), group: String::new(), stance: [0.0; 3], effects: vec![], binds: vec![], text: String::new(), done: String::new() });
                continue;
            }
            let (k, v) = line.split_once('=').expect("laws.txt: bad line");
            let (k, v) = (k.trim(), v.trim());
            let d = out.last_mut().expect("laws.txt: key before [id]");
            match k {
                "mode" => {
                    d.modes = v
                        .split_whitespace()
                        .map(|m| match m {
                            "tributary" => Mode::Tributary,
                            "capitalist" => Mode::Capitalist,
                            "communal" => Mode::Communal,
                            "directorate" => Mode::Directorate,
                            _ => Mode::Collapsed,
                        })
                        .collect()
                }
                "label" => d.label = v.into(),
                "kind" => d.kind = v.into(),
                "group" => d.group = v.into(),
                "stance" => {
                    let p: Vec<f64> = v.split_whitespace().map(|x| x.parse().expect("laws.txt: stance")).collect();
                    assert!(p.len() == 3, "laws.txt: stance needs three numbers");
                    d.stance = [p[0], p[1], p[2]];
                }
                "effects" => d.effects = effects(v),
                "bind" => {
                    // `bind = Wage pressure max 0.5`: the lever's name, floor or ceiling, the setting
                    let p: Vec<&str> = v.split_whitespace().collect();
                    assert!(p.len() >= 3, "laws.txt: bind needs a lever, max or min, and a number");
                    let max = match p[p.len() - 2] {
                        "max" => true,
                        "min" => false,
                        other => panic!("laws.txt: bind needs max or min, not `{other}`"),
                    };
                    d.binds.push(Bind { lever: p[..p.len() - 2].join(" "), max, value: p[p.len() - 1].parse().expect("laws.txt: bind number") });
                }
                "text" => d.text = v.into(),
                "done" => d.done = v.into(),
                _ => panic!("laws.txt: unknown key {k}"),
            }
        }
        for l in &out {
            for b in &l.binds {
                assert!(l.modes.iter().any(|m| crate::player::levers(*m).iter().any(|d| d.name == b.lever && b.value >= d.lo && b.value <= d.hi)), "laws.txt: {} binds `{}`, which is no lever of its mode or is out of its range", l.id, b.lever);
            }
        }
        out
    })
}

impl Sim {
    /// The weight each side brings to a bill in the capital: (ruling, exploited, middle).
    pub fn class_weights(&self) -> [f64; 3] {
        let Some(s) = &self.seat else { return [0.0; 3] };
        let r = &self.regions[s.region];
        let ru = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3);
        let ex = r.exploited().map(|c| r.classes[c].org * (0.5 + r.classes[c].clarity)).unwrap_or(0.0);
        // The middle counts for what it is: a fifth at its usual size, more where buildings
        // have swollen it (the traders of built-up towns), less where they have thinned it
        // (those on their own account under capital).
        let mid = r
            .by_role(crate::history::Role::Middle)
            .map(|c| {
                let kind = r.classes[c].kind;
                let usual = crate::history::layout_of(r.mode).into_iter().find(|x| x.0 == kind).map(|x| x.1).unwrap_or(r.classes[c].share);
                0.2 * (r.classes[c].share / usual.max(0.01)).clamp(0.25, 2.0)
            })
            .unwrap_or(0.2);
        [ru, ex, mid]
    }

    /// Names of the three sides in the capital, for the page.
    pub fn class_sides(&self) -> [String; 3] {
        let Some(s) = &self.seat else { return [String::new(), String::new(), String::new()] };
        let r = &self.regions[s.region];
        [r.ruling().map(|c| format!("the {}", r.classes[c].kind.name())).unwrap_or_else(|| ruler_name(s.mode()).to_string()), r.exploited().map(|c| format!("the {}", r.classes[c].kind.name())).unwrap_or_else(|| "the people".into()), "the middle layers".to_string()]
    }

    /// How far a bill for law `l` would move in a year without pushing.
    pub fn bill_backing(&self, l: usize) -> f64 {
        let w = self.class_weights();
        let st = laws()[l].stance;
        0.3 * (st[0] * w[0] + st[1] * w[1] + st[2] * w[2])
    }

    /// How far the bill on the table moves in a year without pushing: a repeal is backed by
    /// whoever was against the law, and resisted by whoever was for it.
    fn table_backing(&self, b: &Bill) -> f64 {
        let x = self.bill_backing(b.law);
        if b.repeal { -x } else { x }
    }

    /// Laws open to the seat's mode: (index, enacted).
    pub fn open_laws(&self) -> Vec<(usize, bool)> {
        let Some(s) = &self.seat else { return vec![] };
        let mode = s.mode();
        laws().iter().enumerate().filter(|(_, l)| l.modes.contains(&mode)).map(|(i, _)| (i, s.enacted.contains(&i))).collect()
    }

    /// The law in force that answers the same question as law `l`, if one does.
    pub fn rival_in_force(&self, l: usize) -> Option<usize> {
        let g = &laws()[l].group;
        if g.is_empty() {
            return None;
        }
        self.seat.as_ref()?.enacted.iter().copied().find(|&x| x != l && &laws()[x].group == g)
    }

    pub fn propose(&mut self, l: usize, year: i32) -> bool {
        let ok = self.open_laws().iter().any(|&(i, done)| i == l && !done);
        let Some(s) = self.seat.as_mut() else { return false };
        if !ok || s.bill.is_some() || s.treasury < PROPOSE_COST {
            return false;
        }
        s.spend(crate::player::B_POLITICS, PROPOSE_COST);
        s.bill = Some(Bill { law: l, since: year, progress: 0.0, backing: 0.0, pushed: false, push_left: 0, repeal: false });
        let i = s.region;
        let text = format!("Year {}: {} put the {} before {}.", year, cap(ruler_name(s.mode())), laws()[l].label, self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// Put the repeal of a law in force on the table. It is a bill like any other, and the
    /// classes line up the other way round.
    pub fn propose_repeal(&mut self, l: usize, year: i32) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        if !s.enacted.contains(&l) || s.bill.is_some() || s.treasury < PROPOSE_COST {
            return false;
        }
        s.spend(crate::player::B_POLITICS, PROPOSE_COST);
        s.bill = Some(Bill { law: l, since: year, progress: 0.0, backing: 0.0, pushed: false, push_left: 0, repeal: true });
        let i = s.region;
        let text = format!("Year {}: {} moved to repeal the {} at {}.", year, cap(ruler_name(s.mode())), laws()[l].label, self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// Spend to push the bill for the next twelve months.
    pub fn push_bill(&mut self) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        match s.bill.as_mut() {
            Some(b) if !b.pushed && s.treasury >= PUSH_COST => {
                b.pushed = true;
                b.push_left = crate::goods::MONTHS as u8;
                s.spend(crate::player::B_POLITICS, PUSH_COST);
                true
            }
            _ => false,
        }
    }

    pub fn withdraw_bill(&mut self, year: i32) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        let Some(b) = s.bill.take() else { return false };
        let i = s.region;
let text = format!("Year {}: The {}{} was withdrawn at {}.", year, if b.repeal { "repeal of the " } else { "" }, laws()[b.law].label, self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// A law is not an event. Each year it stands, a tenth of what it did when it passed is
    /// done again to the things that have a level of their own to return to: the mood, how
    /// organised and how clear each side is, the wage share, the tribute. What a law built
    /// or broke once (tools, land, militias, unions) is not built or broken again.
    pub(crate) fn standing_laws(&mut self) {
        let Some(s) = &self.seat else { return };
        if s.over || s.enacted.is_empty() {
            return;
        }
        let mut part: Vec<Effect> = vec![];
        for &l in &s.enacted {
            // Thesis: a law in force keeps working every year. Counter: then a decree signed in a
            // war, which cost no fight in the capital, is the cheapest law there is, and war pays
            // for itself (measured: the wartime strike ban gave capital at war nine more years).
            // Synthesis: a decree holds by the ruler's word alone. It did its work the day it was
            // signed and it binds the levers, but year on year it only teaches and angers: what
            // would go on breaking the ruled or steadying the rulers needs a law carried.
            let decree = s.decreed.contains(&l);
            for e in &laws()[l].effects {
                let for_rulers = match e.var.as_str() {
                    "ex.org" | "ex.clarity" | "unrest" => e.delta < 0.0,
                    "ruling.org" | "cadre.org" | "tribute" => e.delta > 0.0,
                    "w" => e.delta < 0.0,
                    _ => false,
                };
                if decree && for_rulers {
                    continue;
                }
                if matches!(e.var.as_str(), "unrest" | "ex.org" | "ex.clarity" | "ruling.org" | "cadre.org" | "w" | "tribute") {
                    part.push(Effect { var: e.var.clone(), delta: e.delta * STANDING });
                }
            }
        }
        // A trade taught at the bench or in the institutes: skill is added every year the law
        // stands, where a school adds it for as long as the school stands. Not for a decree's
        // lack of a fight: teaching is work done, whoever signed for it.
        let bench: f64 = s.enacted.iter().flat_map(|&l| laws()[l].effects.iter()).filter(|e| e.var == "bench").map(|e| e.delta).sum();
        for j in self.realm() {
            self.chunk_apply(j, None, &part);
            if bench != 0.0 && self.ruled(j) {
                self.regions[j].tools *= 1.0 + bench;
            }
        }
        self.schools_by_law();
    }

    /// A schooling law in force (an effect `school`) keeps a school in every district: one is
    /// begun wherever the realm has none and none is rising, as soon as the builders have room
    /// (see `work_blocked`), and paid month by month from the treasury like any work. Called
    /// when the law passes and each year it stands, so a province that joins the realm gets
    /// its school too. This is what the law does: nothing is pushed on anyone's mood.
    pub(crate) fn schools_by_law(&mut self) {
        let Some(s) = &self.seat else { return };
        if s.over || !s.enacted.iter().any(|&l| laws()[l].effects.iter().any(|e| e.var == "school")) {
            return;
        }
        for j in self.realm() {
            let r = &self.regions[j];
            if self.ruled(j) && !r.works.iter().any(|w| w.kind == crate::works::SCHOOL) && self.work_blocked(crate::works::SCHOOL, j).is_none() {
                self.start_school(j);
            }
        }
    }

    /// Put a law in force: what its passing does is done across the realm, and from now on it
    /// binds the levers. `decree`: it did not come by a bill but by the ruler's word.
    pub(crate) fn enact_law(&mut self, l: usize, year: i32, decree: bool) {
        let Some(s) = &self.seat else { return };
        if s.enacted.contains(&l) {
            return;
        }
        // one law to a question: the law this one answers goes off the books first
        if let Some(old) = self.rival_in_force(l) {
            self.strike_law(old, year);
        }
        let Some(s) = &self.seat else { return };
        let i = s.region;
        let law = &laws()[l];
        for j in self.realm() {
            for (var, kind, why) in [("militia", InstKind::Militia, "under the new law"), ("union", InstKind::Union, "under the new law")] {
                if law.effects.iter().any(|e| e.var == var && e.delta > 0.0) && !self.regions[j].has(kind) {
                    self.found_public(j, kind, year, why.into());
                }
            }
            self.chunk_apply(j, None, &law.effects);
        }
        self.schools_by_law();
        let text = format!("Year {}: {}{}", year, law.done.replace("{region}", &self.regions[i].name), if decree { " It came by decree, without a bill." } else { "" });
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        let s = self.seat.as_mut().unwrap();
        s.enacted.push(l);
        if decree {
            s.decreed.push(l);
        }
        // a law carried against resistance is to the rulers' credit; a decree signed in a war is not
        if !decree {
            if let Some(r) = s.reigns.last_mut() {
                r.laws += 1;
            }
        }
        // a bill for the same law has nothing left to do
        if s.bill.as_ref().map(|b| b.law == l && !b.repeal).unwrap_or(false) {
            s.bill = None;
        }
    }

    /// Take a law off the books: its hold on the levers ends with it, the yearly echo stops,
    /// and half of what its passing did to the mood and to each side is undone. What it built
    /// or broke stays built or broken.
    pub(crate) fn strike_law(&mut self, l: usize, year: i32) {
        let Some(s) = &self.seat else { return };
        if !s.enacted.contains(&l) {
            return;
        }
        let i = s.region;
        let law = &laws()[l];
        let back: Vec<Effect> = law.effects.iter().filter(|e| matches!(e.var.as_str(), "unrest" | "ex.org" | "ex.clarity" | "ruling.org" | "cadre.org" | "w" | "tribute")).map(|e| Effect { var: e.var.clone(), delta: -e.delta * REPEAL }).collect();
        for j in self.realm() {
            self.chunk_apply(j, None, &back);
        }
        let text = format!("Year {}: The {} was repealed at {}.", year, law.label, self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        let s = self.seat.as_mut().unwrap();
        s.enacted.retain(|&x| x != l);
        s.decreed.retain(|&x| x != l);
        if s.bill.as_ref().map(|b| b.law == l && b.repeal).unwrap_or(false) {
            s.bill = None;
        }
    }

    /// One month of the fight over the bill: a twelfth of what the classes and the ruler's
    /// push move it in a year. It passes, or is thrown out, in the month it gets there.
    pub(crate) fn step_bill(&mut self, year: i32) {
        let Some(bill) = self.seat.as_ref().filter(|s| !s.over).and_then(|s| s.bill.clone()) else { return };
        let part = 1.0 / crate::goods::MONTHS as f64;
        let law = &laws()[bill.law];
        // (a cause that wants this law pushes it; one that wanted the law now up for repeal resists)
        let behind = self.causes_behind(bill.law) * if bill.repeal { -1.0 } else { 1.0 };
        let backing = self.table_backing(&bill) + behind;
        let progress = bill.progress + part * (backing + if bill.pushed { PUSH } else { 0.0 });
        let i = self.seat.as_ref().unwrap().region;
        // a repeal turns every side round
        let turn = if bill.repeal { -1.0 } else { 1.0 };
        let stance = [law.stance[0] * turn, law.stance[1] * turn, law.stance[2] * turn];
        // the fight itself: whoever is against it reacts while it is on the table
        for j in self.realm() {
            let r = &mut self.regions[j];
            if stance[1] < 0.0 {
                r.sway(-0.025 * part * stance[1]);
                if let Some(e) = r.exploited() {
                    r.classes[e].clarity = (r.classes[e].clarity - 0.012 * part * stance[1]).min(0.99);
                }
            }
            if stance[0] < 0.0 {
                if let Some(c) = r.ruling() {
                    r.classes[c].org = (r.classes[c].org + 0.012 * part * stance[0]).max(0.01);
                }
            }
        }
        if progress >= 1.0 && bill.repeal {
            self.strike_law(bill.law, year);
            self.seat.as_mut().unwrap().bill = None;
        } else if progress >= 1.0 {
            self.enact_law(bill.law, year, false);
            self.seat.as_mut().unwrap().bill = None;
        } else if progress <= -0.5 {
            let sides = self.class_sides();
            let who = if stance[0] < stance[1] { &sides[0] } else { &sides[1] };
            let text = format!("Year {}: The {}{} was defeated at {}. {} would not have it.", year, if bill.repeal { "repeal of the " } else { "" }, law.label, self.regions[i].name, cap(who));
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
            self.seat.as_mut().unwrap().bill = None;
        } else if let Some(b) = self.seat.as_mut().unwrap().bill.as_mut() {
            b.progress = progress;
            b.backing = backing;
            if b.pushed {
                b.push_left = b.push_left.saturating_sub(1);
                b.pushed = b.push_left > 0;
            }
        }
    }
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}
