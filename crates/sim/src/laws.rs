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
    /// ruling, exploited, middle: -1 against .. +1 for
    pub stance: [f64; 3],
    pub effects: Vec<Effect>,
    pub text: String,
    pub done: String,
}

/// A law on the table.
#[derive(Clone, Debug)]
pub struct Bill {
    pub law: usize,
    pub since: i32,
    /// -0.5 (defeated) .. 1.0 (enacted)
    pub progress: f64,
    /// last year's movement, before pushing
    pub backing: f64,
    pub pushed: bool,
}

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
                out.push(Law { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], label: String::new(), kind: "reform".into(), stance: [0.0; 3], effects: vec![], text: String::new(), done: String::new() });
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
                "stance" => {
                    let p: Vec<f64> = v.split_whitespace().map(|x| x.parse().expect("laws.txt: stance")).collect();
                    assert!(p.len() == 3, "laws.txt: stance needs three numbers");
                    d.stance = [p[0], p[1], p[2]];
                }
                "effects" => d.effects = effects(v),
                "text" => d.text = v.into(),
                "done" => d.done = v.into(),
                _ => panic!("laws.txt: unknown key {k}"),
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
        [ru, ex, 0.2]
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

    /// Laws open to the seat's mode: (index, enacted).
    pub fn open_laws(&self) -> Vec<(usize, bool)> {
        let Some(s) = &self.seat else { return vec![] };
        let mode = s.mode();
        laws().iter().enumerate().filter(|(_, l)| l.modes.contains(&mode)).map(|(i, _)| (i, s.enacted.contains(&i))).collect()
    }

    pub fn propose(&mut self, l: usize, year: i32) -> bool {
        let ok = self.open_laws().iter().any(|&(i, done)| i == l && !done);
        let Some(s) = self.seat.as_mut() else { return false };
        if !ok || s.bill.is_some() || s.treasury < PROPOSE_COST {
            return false;
        }
        s.spend(crate::player::B_POLITICS, PROPOSE_COST);
        s.bill = Some(Bill { law: l, since: year, progress: 0.0, backing: 0.0, pushed: false });
        let i = s.region;
        let text = format!("Year {}: {} put the {} before {}.", year, cap(ruler_name(s.mode())), laws()[l].label, self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// Spend to push the bill this year.
    pub fn push_bill(&mut self) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        match s.bill.as_mut() {
            Some(b) if !b.pushed && s.treasury >= PUSH_COST => {
                b.pushed = true;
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
        let text = format!("Year {}: The {} was withdrawn at {}.", year, laws()[b.law].label, self.regions[i].name);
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
            for e in &laws()[l].effects {
                if matches!(e.var.as_str(), "unrest" | "ex.org" | "ex.clarity" | "ruling.org" | "cadre.org" | "w" | "tribute") {
                    part.push(Effect { var: e.var.clone(), delta: e.delta * STANDING });
                }
            }
        }
        for j in self.realm() {
            self.chunk_apply(j, None, &part);
        }
    }

    /// One year of the fight over the bill (start of year).
    pub(crate) fn step_bill(&mut self, year: i32) {
        let Some(bill) = self.seat.as_ref().and_then(|s| s.bill.clone()) else { return };
        let law = &laws()[bill.law];
        let backing = self.bill_backing(bill.law);
        let progress = bill.progress + backing + if bill.pushed { PUSH } else { 0.0 };
        let i = self.seat.as_ref().unwrap().region;
        // the fight itself: whoever is against it reacts while it is on the table
        for j in self.realm() {
            let r = &mut self.regions[j];
            if law.stance[1] < 0.0 {
                r.sway(-0.025 * law.stance[1]);
                if let Some(e) = r.exploited() {
                    r.classes[e].clarity = (r.classes[e].clarity - 0.012 * law.stance[1]).min(0.99);
                }
            }
            if law.stance[0] < 0.0 {
                if let Some(c) = r.ruling() {
                    r.classes[c].org = (r.classes[c].org + 0.012 * law.stance[0]).max(0.01);
                }
            }
        }
        if progress >= 1.0 {
            for j in self.realm() {
                for (var, kind, why) in [("militia", InstKind::Militia, "under the new law"), ("union", InstKind::Union, "under the new law")] {
                    if law.effects.iter().any(|e| e.var == var && e.delta > 0.0) && !self.regions[j].has(kind) {
                        self.found_public(j, kind, year, why.into());
                    }
                }
                self.chunk_apply(j, None, &law.effects);
            }
            let text = format!("Year {}: {}", year, law.done.replace("{region}", &self.regions[i].name));
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
            let s = self.seat.as_mut().unwrap();
            s.enacted.push(bill.law);
            if let Some(r) = s.reigns.last_mut() {
                r.laws += 1;
            }
            s.bill = None;
        } else if progress <= -0.5 {
            let sides = self.class_sides();
            let who = if law.stance[0] < law.stance[1] { &sides[0] } else { &sides[1] };
            let text = format!("Year {}: The {} was defeated at {}. {} would not have it.", year, law.label, self.regions[i].name, cap(who));
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
            self.seat.as_mut().unwrap().bill = None;
        } else if let Some(b) = self.seat.as_mut().unwrap().bill.as_mut() {
            b.progress = progress;
            b.backing = backing;
            b.pushed = false;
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
