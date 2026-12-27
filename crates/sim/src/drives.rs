//! Drives (superstructure slice 5, item 433): one-off campaigns through the apparatuses.
//!
//! Thesis (Victoria 3's decrees): a campaign is a button with an effect for some years.
//! Counter: a campaign that needs nothing but money is the old direct mood push in a new coat
//! (item 288), and rule 289 forbids it. Synthesis: a drive runs only where its apparatus stands,
//! by that apparatus's level, as staffed as the realm's intellectuals allow and as loud as the
//! hour makes it; it holds posts for its years, so a realm that runs one has fewer people left
//! for its standing apparatuses; and it adds only to the rates the apparatuses already set
//! (information, propaganda, the ruled's organising). Data in `drives.txt`.

use crate::history::Sim;
use crate::society::Mode;
use crate::superstructure::{apparatus, on};

#[derive(Clone, Debug)]
pub struct Drive {
    pub key: String,
    pub name: String,
    pub modes: Vec<Mode>,
    /// The apparatus it runs through (index in `apparatus()`).
    pub through: usize,
    pub years: i32,
    /// Intellectuals it holds while it runs.
    pub posts: f64,
    pub cost: f64,
    pub info: f64,
    pub propaganda: f64,
    pub org_ruled: f64,
    /// The ruling class's organising it adds a level (negative: rectification breaks the cadre's ranks).
    pub org_ruling: f64,
    /// Schools' worth of skill it adds a level (the literacy drive: tools a head grow faster).
    pub skill: f64,
    /// Only while the realm is at war.
    pub war: bool,
    pub help: String,
}

pub fn drives() -> &'static [Drive] {
    static D: std::sync::OnceLock<Vec<Drive>> = std::sync::OnceLock::new();
    D.get_or_init(|| {
        let mut out: Vec<Drive> = vec![];
        for line in include_str!("../data/drives.txt").lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
            if line.starts_with('[') {
                out.push(Drive { key: line.trim_matches(|c| c == '[' || c == ']').into(), name: String::new(), modes: vec![], through: 0, years: 1, posts: 0.0, cost: 0.0, info: 0.0, propaganda: 0.0, org_ruled: 0.0, org_ruling: 0.0, skill: 0.0, war: false, help: String::new() });
                continue;
            }
            let (k, v) = line.split_once('=').expect("drives.txt: key = value");
            let (k, v) = (k.trim(), v.trim());
            let d = out.last_mut().expect("drives.txt: a value before any [drive]");
            let num = || crate::balance::number(v).unwrap_or_else(|| panic!("drives.txt: {k} = {v}"));
            match k {
                "name" => d.name = v.into(),
                "help" => d.help = v.into(),
                "modes" => d.modes = v.split(',').map(|m| Mode::from_key(m.trim()).unwrap_or_else(|| panic!("drives.txt: no order `{m}`"))).collect(),
                "through" => d.through = apparatus().iter().position(|a| a.key == v).unwrap_or_else(|| panic!("drives.txt: no apparatus `{v}`")),
                "years" => d.years = num() as i32,
                "posts" => d.posts = num(),
                "cost" => d.cost = num(),
                "info" => d.info = num(),
                "propaganda" => d.propaganda = num(),
                "org_ruled" => d.org_ruled = num(),
                "skill" => d.skill = num(),
                "org_ruling" => d.org_ruling = num(),
                "war" => d.war = v == "yes",
                _ => panic!("drives.txt: unknown key `{k}`"),
            }
        }
        out
    })
}

impl Sim {
    /// Is realm `p` at war with anyone?
    pub fn in_any_war(&self, p: usize) -> bool {
        self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p))
    }

    /// The drives realm `p` is running: (drive, the last year it runs).
    pub fn drives_of(&self, p: usize) -> &[(usize, i32)] {
        self.intel.get(p).map(|s| s.drives.as_slice()).unwrap_or(&[])
    }

    /// Posts realm `p`'s running drives hold.
    pub fn drive_posts(&self, p: usize) -> f64 {
        self.drives_of(p).iter().map(|&(k, _)| drives()[k].posts).sum()
    }

    /// Why realm `p` cannot begin drive `k` now, or None if it can (ignoring the cost).
    pub fn drive_blocked(&self, p: usize, k: usize) -> Option<&'static str> {
        let d = drives().get(k)?;
        let mode = self.regions[self.polities[p].capital_region].mode;
        if !on() || !d.modes.contains(&mode) {
            return Some("not under this order");
        }
        if self.drives_of(p).iter().any(|x| x.0 == k) {
            return Some("already running");
        }
        if d.war && !self.in_any_war(p) {
            return Some("only at war");
        }
        if !self.regions.iter().any(|r| r.polity == p && r.app[d.through] > 0) {
            return Some("raise the institution it uses first");
        }
        None
    }

    /// Realm `p` begins drive `k` in `year`, paying from `treasury`. True if begun.
    fn begin_drive(&mut self, p: usize, k: usize, year: i32) -> bool {
        if self.drive_blocked(p, k).is_some() {
            return false;
        }
        let d = &drives()[k];
        // (a realm born this year has no stratum until the year's end: give it one now)
        self.grow_strata();
        self.intel[p].drives.push((k, year + d.years - 1));
        true
    }

    /// The player begins drive `k`. True if begun.
    pub fn start_drive(&mut self, k: usize, year: i32) -> bool {
        let Some(p) = self.player_polity() else { return false };
        let Some(d) = drives().get(k) else { return false };
        if self.seat.as_ref().map(|s| s.over || s.treasury < d.cost).unwrap_or(true) || self.drive_blocked(p, k).is_some() {
            return false;
        }
        self.seat.as_mut().unwrap().treasury -= d.cost;
        self.begin_drive(p, k, year)
    }

    /// The year's drives (in `super_year`): those run out are ended, and a realm nobody plays
    /// begins one when the hour opens at its seat, if its treasury allows (item 291: the same
    /// rules for every realm). A war bulletin ends with the war.
    pub(crate) fn drives_year(&mut self, year: i32) {
        for p in 0..self.polities.len().min(self.intel.len()) {
            let war = self.in_any_war(p);
            self.intel[p].drives.retain(|&(k, until)| until >= year && (!drives()[k].war || war));
        }
        for p in 0..self.polities.len().min(self.intel.len()) {
            if !self.polities[p].alive || self.played(p) || !self.intel[p].drives.is_empty() {
                continue;
            }
            let cap = self.polities[p].capital_region;
            if self.hours.get(cap).map(|&h| crate::superstructure::band(h) < 2).unwrap_or(true) {
                continue;
            }
            // the first it can run and pay for: the creed preached before the ruled are taught
            let pick = [1usize, 3, 2, 0].into_iter().filter(|&k| k < drives().len()).find(|&k| self.drive_blocked(p, k).is_none() && self.polities[p].purse.treasury >= drives()[k].cost);
            if let Some(k) = pick {
                self.polities[p].purse.treasury -= drives()[k].cost;
                self.begin_drive(p, k, year);
            }
        }
    }

    /// Schools' worth of skill the drives running in region `i` add, staffed.
    pub(crate) fn drive_schools(&self, i: usize) -> f64 {
        if !on() {
            return 0.0;
        }
        let r = &self.regions[i];
        let s: f64 = self.drives_of(r.polity).iter().map(|&(k, _)| r.app[drives()[k].through] as f64 * drives()[k].skill).sum();
        if s > 0.0 { s * self.staffed(r.polity) } else { 0.0 }
    }

    /// What realm `p`'s drives add in region `i`: (information, propaganda, the ruled's
    /// organising, the rulers' organising), before the hour, the staffing and the line, which
    /// the caller applies.
    pub(crate) fn drive_inputs(&self, i: usize) -> [f64; 4] {
        let r = &self.regions[i];
        let mut out = [0.0; 4];
        for &(k, _) in self.drives_of(r.polity) {
            let d = &drives()[k];
            let lv = r.app[d.through] as f64;
            out[0] += lv * d.info;
            out[1] += lv * d.propaganda;
            out[2] += lv * d.org_ruled;
            out[3] += lv * d.org_ruling;
        }
        out
    }
}
