//! The superstructure, slice 1 (item 429): hegemony read. Consent, hegemony, the fit and
//! compliance of the laws in force, and the hour are computed and shown. Nothing acts yet:
//! every figure here is read from what the engine already holds, and nothing writes back, so a
//! world runs bit for bit as before (the sums say so).
//!
//! Thesis (Victoria 3, Crusader Kings 3): legitimacy is one number, raised by decree.
//! Counter (Gramsci): rule is consent armoured by coercion, and consent is read, not decreed.
//! A class reads its world partly through the ruling creed and partly through its own; how
//! far the two agree on the laws actually in force is how far it consents.
//! Synthesis: consent per class from clarity and the creeds' stances on the laws in force;
//! hegemony as consent over everyone outside the ruling class; the hour from how fettered the
//! forces are and how near a crisis stands. Slice 2 makes hegemony act (collection, the cost
//! of force, compliance); slice 1 only lets the player see it.

use crate::causes::{creed_of, creeds};
use crate::history::Sim;
use crate::laws::laws;
use crate::society::ClassKind;

/// Hegemony under which a region is in organic crisis, when no rival creed holds the reading
/// of half the ruled: the old cannot rule and the new cannot be born.
pub const ORGANIC: f64 = 0.35;
/// The hour's bands: settled under, open over.
pub const STIRRING: f64 = 0.9;
pub const OPEN: f64 = 1.5;
/// The share of the way to a crisis from which the risk counts toward the hour.
pub const RISK_FROM: f64 = 0.5;

/// One class's consent in a region.
#[derive(Clone, Debug)]
pub struct Consent {
    pub kind: ClassKind,
    /// Its share of the region's people.
    pub share: f64,
    /// The share of its reading done through its own creed (0.5 + 0.5 x clarity).
    pub own: f64,
    /// How far the ruling creed agrees with its own on the laws in force, 0 to 1.
    pub agree: f64,
    /// Consent, 0 to 1: (1 - own) + own x agree.
    pub consent: f64,
    /// Its own creed (index into `creeds()`).
    pub creed: usize,
    /// The laws in force on which its creed and the ruling creed stand furthest apart (up to 3).
    pub against: Vec<usize>,
}

/// A region's hegemony read.
#[derive(Clone, Debug)]
pub struct Read {
    /// The ruling creed (None where no creed leads toward the region's order: collapse).
    pub ruling: Option<usize>,
    pub classes: Vec<Consent>,
    /// Consent averaged by people over everyone outside the ruling class.
    pub hegemony: f64,
    /// The hour, 0.5 to 2, and what raised it: layer 2's fetter and the crisis risk's share.
    pub hour: f64,
    pub fetter: f64,
    pub risk: f64,
    /// The largest share of the ruled any rival creed holds the reading of.
    pub rival: f64,
    /// That creed (None where every ruled class holds the ruling creed).
    pub rival_creed: Option<usize>,
    pub organic: bool,
}

/// The hour's name: 0 settled, 1 stirring, 2 open.
pub fn band(hour: f64) -> u8 {
    if hour > OPEN {
        2
    } else if hour >= STIRRING {
        1
    } else {
        0
    }
}

/// How far two creeds agree over a set of laws: 1 - mean |stance gap| / 2 (stances run -1..1),
/// 0.5 where no law in force names a creed. With the laws furthest apart, worst first.
fn agreement(ruling: usize, own: usize, in_force: &[usize], off: &[f64]) -> (f64, Vec<usize>) {
    let mut gaps: Vec<(f64, usize)> = in_force
        .iter()
        .filter(|&&l| !laws()[l].creeds.is_empty())
        .map(|&l| {
            let st = &laws()[l].creeds;
            // (the ruling creed as the realm's congresses have amended it, slice 4)
            let r = (st[ruling] + off.get(l).copied().unwrap_or(0.0)).clamp(-1.0, 1.0);
            ((r - st[own]).abs() / 2.0, l)
        })
        .collect();
    if gaps.is_empty() {
        return (0.5, vec![]);
    }
    let a = 1.0 - gaps.iter().map(|g| g.0).sum::<f64>() / gaps.len() as f64;
    gaps.sort_by(|x, y| y.0.total_cmp(&x.0).then(x.1.cmp(&y.1)));
    (a.clamp(0.0, 1.0), gaps.iter().filter(|g| g.0 > 0.25).take(3).map(|g| g.1).collect())
}

impl Sim {
    /// The laws in force where region `i` is.
    pub fn laws_here(&self, i: usize) -> Vec<usize> {
        (0..laws().len()).filter(|&l| self.law_in_force(i, l)).collect()
    }

    /// Region `i`'s hegemony read (see the module's note).
    pub fn hegemony(&self, i: usize, year: i32) -> Read {
        let r = &self.regions[i];
        let ruling = creeds().iter().position(|c| c.toward == r.mode);
        let in_force = self.laws_here(i);
        let rc = r.ruling();
        let off: &[f64] = self.doctrine(r.polity).filter(|d| d.creed == ruling).map(|d| d.off.as_slice()).unwrap_or(&[]);
        let mut classes = vec![];
        for (n, c) in r.classes.iter().enumerate() {
            if c.share <= 0.0 || Some(n) == rc {
                continue;
            }
            let creed = creed_of(c.kind);
            let own = 0.5 + 0.5 * c.clarity.clamp(0.0, 1.0);
            let (agree, against) = match ruling {
                Some(k) if k == creed => (1.0, vec![]),
                Some(k) => agreement(k, creed, &in_force, off),
                None => (0.0, vec![]),
            };
            let consent_of = |cr: usize, agree: f64| match ruling {
                Some(k) if k == cr => 1.0,
                Some(_) => (1.0 - own) + own * agree,
                None => 0.0,
            };
            let mut consent = consent_of(creed, agree);
            // (the skilled drift: that share of the class reads the ruling creed through the
            // payer's creed, item 476)
            if let (Some((d, pc)), Some(k)) = (self.drift_of(r.polity, r.mode, c.kind), ruling) {
                let pa = if pc == k { 1.0 } else { agreement(k, pc, &in_force, off).0 };
                consent = (1.0 - d) * consent + d * consent_of(pc, pa);
            }
            classes.push(Consent { kind: c.kind, share: c.share, own, agree, consent, creed, against });
        }
        let people: f64 = classes.iter().map(|c| c.share).sum::<f64>();
        let hegemony = if people > 0.0 { classes.iter().map(|c| c.share * c.consent).sum::<f64>() / people } else { 1.0 };
        // A rival creed's hold on the ruled: the reading its classes do through it.
        let mut held = vec![0.0; creeds().len()];
        for c in &classes {
            if Some(c.creed) != ruling {
                held[c.creed] += c.share * c.own;
            }
        }
        let top = (0..held.len()).filter(|&k| held[k] > 0.0).max_by(|&a, &b| held[a].total_cmp(&held[b]).then(b.cmp(&a)));
        let rival = match top {
            Some(k) if people > 0.0 => held[k] / people,
            _ => 0.0,
        };
        let fetter = r.tri.tension[1].clamp(0.0, 1.0);
        // Thesis (the design's starting value): the risk's share of the way to breaking, whole.
        // Counter (measured, examples/hegemony.rs): the engine's realms stand half to three
        // quarters of the way to a crisis in ordinary decades (median 0.55 to 0.89), so read
        // whole it called four regions in five open in every century, and an hour that is always
        // open tells the player nothing about when to spend. Synthesis: a crisis counts toward the
        // hour only past halfway to breaking (RISK_FROM), and in full at the brink.
        let risk = ((self.risk(i, year).near - RISK_FROM) / (1.0 - RISK_FROM)).clamp(0.0, 1.0);
        let hour = (0.5 + 1.5 * fetter.max(risk)).clamp(0.5, 2.0);
        let organic = ruling.is_some() && hegemony < ORGANIC && rival < 0.5;
        Read { ruling, classes, hegemony, hour, fetter, risk, rival, rival_creed: top, organic }
    }

    /// How far the balance of class forces in realm `p` backs law `l`, 0 to 1: one half, plus
    /// half the clout-weighted stances (as a bill is backed). 0.5 for a law that names no creed.
    pub fn fit(&self, p: usize, l: usize) -> f64 {
        if laws()[l].creeds.is_empty() {
            return 0.5;
        }
        let mode = self.regions[self.polities[p].capital_region].mode;
        let s: f64 = self.clout_in(&self.law_realm(p)).iter().map(|c| c.1 * self.stance_at(p, mode, c.0, c.2, l)).sum();
        (0.5 + 0.5 * s).clamp(0.0, 1.0)
    }

    /// A law's compliance in a region of hegemony `h`: 0.3 + 0.7 x (half its fit, half `h`).
    /// Read only in slice 1; slice 2 makes a law's effects on the ruled work at it.
    pub fn compliance(fit: f64, h: f64) -> f64 {
        0.3 + 0.7 * (0.5 * fit + 0.5 * h)
    }
}

// ---------- slice 2 (item 430): intellectuals and apparatuses ----------
//
// Thesis (Victoria 3, Crusader Kings 3): superstructural moves cost an abstract currency,
// Authority or piety, and a state funds institutions as modifiers. Counter (Marx, Gramsci,
// Althusser): mental labour is done by people fed out of the surplus, and ideology exists in
// apparatuses, built, staffed and owned. Synthesis: a realm has a counted stratum of
// intellectuals, its ceiling set by its income; apparatuses stand in its regions at levels,
// staffed by them; the state runs them in a line of five settings; and they act only on the inputs of
// consciousness, scaled by the hour, with propaganda failing on the hungry.

/// The apparatus kinds, in `data/apparatus.txt`'s order.
pub const N_APP: usize = 6;
pub const TEMPLE: usize = 0;
pub const PRESS: usize = 1;
pub const COURTS: usize = 2;
pub const PARTY: usize = 3;
pub const HALL: usize = 4;
pub const FESTIVAL: usize = 5;
/// The most levels an apparatus can stand at in a region.
pub const APP_MAX: u8 = 3;
/// An intellectual post's keep, a year, in treasury units; one post staffs one level.
pub const KEEP: f64 = 3.0;
/// What raising a level costs, times the level it is raised to.
pub const RAISE: f64 = 30.0;
/// The share of a year's income the stratum's keep may come to at most (the ceiling).
pub const CEILING_SHARE: f64 = 0.5;
/// How fast the stratum grows toward its target (a share a year, at least one post), and
/// shrinks when its keep goes unpaid; and how many retire a year, replaced under the ruling creed.
pub const GROW: f64 = 0.10;
pub const SHRINK: f64 = 0.15;
pub const RETIRE: f64 = 0.04;
/// The line's five settings, -2 (Censored) to 2 (Open): what it multiplies information and
/// propaganda by.
pub const LINE_INFO: [f64; 5] = [0.0, 0.5, 1.0, 1.25, 1.5];
pub const LINE_PROP: [f64; 5] = [3.0, 2.0, 1.0, 0.5, 0.0];
pub const LINE_NAMES: [&str; 5] = ["Censored", "Guided", "Customary", "Lenient", "Open"];
/// What the line does to the information the order's own channels carry (the apparatuses'
/// own information takes `LINE_INFO`): news is never wholly stopped, nor wholly free.
pub const LINE_BASE_INFO: [f64; 5] = [0.4, 0.7, 1.0, 1.2, 1.5];

#[derive(Clone, Debug)]
pub struct AppKind {
    pub key: String,
    pub name: String,
    pub modes: Vec<crate::society::Mode>,
    pub info: f64,
    pub propaganda: f64,
    pub org_ruling: f64,
    pub org_ruled: f64,
    pub holiday: f64,
    /// How far a level brings the laws toward full compliance (slice 3: the courts).
    pub comply: f64,
    pub help: String,
}

pub fn apparatus() -> &'static [AppKind] {
    static A: std::sync::OnceLock<Vec<AppKind>> = std::sync::OnceLock::new();
    A.get_or_init(|| {
        let mut out: Vec<AppKind> = vec![];
        for line in include_str!("../data/apparatus.txt").lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
            if line.starts_with('[') {
                out.push(AppKind { key: line.trim_matches(|c| c == '[' || c == ']').into(), name: String::new(), modes: vec![], info: 0.0, propaganda: 0.0, org_ruling: 0.0, org_ruled: 0.0, holiday: 0.0, comply: 0.0, help: String::new() });
                continue;
            }
            let (k, v) = line.split_once('=').expect("apparatus.txt: key = value");
            let (k, v) = (k.trim(), v.trim());
            let a = out.last_mut().expect("apparatus.txt: a value before any [kind]");
            let num = || crate::balance::number(v).unwrap_or_else(|| panic!("apparatus.txt: {k} = {v}"));
            match k {
                "name" => a.name = v.into(),
                "help" => a.help = v.into(),
                "modes" => a.modes = v.split(',').filter(|m| !m.trim().is_empty()).map(|m| crate::society::Mode::from_key(m.trim()).unwrap_or_else(|| panic!("apparatus.txt: no order `{m}`"))).collect(),
                "info" => a.info = num(),
                "propaganda" => a.propaganda = num(),
                "org_ruling" => a.org_ruling = num(),
                "org_ruled" => a.org_ruled = num(),
                "holiday" => a.holiday = num(),
                "comply" => a.comply = num(),
                _ => panic!("apparatus.txt: unknown key `{k}`"),
            }
        }
        assert_eq!(out.len(), N_APP, "apparatus.txt: {N_APP} kinds");
        out
    })
}

/// Superstructure slices 2 and 3 on (the default) or off (`STRATA_SUPER=off`: no
/// intellectuals or apparatuses, the engine as in 0.125).
pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_SUPER").map(|v| v != "off").unwrap_or(true))
}

/// A realm's intellectuals.
#[derive(Clone, Debug, Default)]
pub struct Stratum {
    /// Posts held (one staffs one apparatus level).
    pub n: f64,
    /// What the realm orders: the player's own, or for a realm nobody plays half the ceiling.
    pub target: Option<f64>,
    /// The share of them holding each creed.
    pub creeds: Vec<f64>,
    /// The line the state runs its apparatuses in, -2 (Censored) to 2 (Open). (Thesis, the
    /// design: a line for each apparatus. Counter, measured: an apparatus's own voice is small
    /// beside the order's, so a line on one moved clarity 2 to 4% (rule 295 asks 15%). The
    /// state speaks with one voice until owners split it (slice 5, capital's own press):
    /// synthesis, one line, read on the order's own propaganda as well as the apparatuses'.)
    pub line: i8,
    /// Was their keep paid last year?
    pub paid: bool,
    /// The realm's creed as its congresses have amended it (slice 4, item 432).
    pub doc: crate::doctrine::Doctrine,
    /// The drives it is running: (drive, the last year it runs) (slice 5, item 433).
    pub drives: Vec<(usize, i32)>,
    /// The share of the realm's exploited class that holds the creed of whoever pays its skilled
    /// trades' premium (`trades::payer_creed`), set each year (trades slice T3, item 476).
    pub drift: f64,
}

impl Sim {
    /// Posts realm `p`'s apparatuses need.
    pub fn posts(&self, p: usize) -> f64 {
        // (and one in every region whose offices are held from the centre: item 930, slice 3)
        self.regions.iter().filter(|r| r.polity == p).map(|r| r.app.iter().map(|&l| l as f64).sum::<f64>()).sum::<f64>() + self.appointed(p)
    }

    /// The most intellectuals realm `p`'s income can feed.
    pub fn ceiling(&self, p: usize) -> f64 {
        // (a seat just taken has no month's pace of its own yet: its realm's last pace stands)
        let income = self.income_of(p).max(12.0 * self.polities[p].purse.rate.max(0.0));
        CEILING_SHARE * income / KEEP
    }

    /// How far realm `p`'s apparatuses are staffed, 0 to 1.
    pub fn staffed(&self, p: usize) -> f64 {
        // (a drive holds its posts for its years, on top of the apparatuses')
        let need = self.posts(p) + self.drive_posts(p);
        if need <= 0.0 {
            return 0.0;
        }
        let n = self.intel.get(p).map(|s| s.n).unwrap_or(0.0);
        (n / need).min(1.0)
    }

    /// Can region `i` raise apparatus `k` another level?
    pub fn can_raise(&self, i: usize, k: usize) -> bool {
        let r = &self.regions[i];
        k < N_APP && r.app[k] < APP_MAX && apparatus()[k].modes.contains(&r.mode) && !(Some(k) == app_key("temple") && self.faith_here(i) == Some(2))
    }

    /// The player raises apparatus `k` a level in region `i` of her realm. True if done.
    pub fn raise_apparatus(&mut self, i: usize, k: usize) -> bool {
        if !on() || i >= self.regions.len() || !self.ruled(i) || !self.can_raise(i, k) {
            return false;
        }
        let cost = RAISE * (self.regions[i].app[k] + 1) as f64;
        let Some(s) = self.seat.as_mut() else { return false };
        if s.treasury < cost {
            return false;
        }
        s.treasury -= cost;
        self.regions[i].app[k] += 1;
        true
    }

    /// The player sets the state's line (-2 Censored .. 2 Open).
    pub fn set_line(&mut self, v: i32) -> bool {
        let Some(p) = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity) else { return false };
        if !on() || !(-2..=2).contains(&v) {
            return false;
        }
        self.grow_strata();
        self.intel[p].line = v as i8;
        true
    }

    /// What the state's line multiplies region `i`'s order's own propaganda and information by
    /// (1 and 1 with the superstructure off).
    pub(crate) fn line_of(&self, i: usize) -> (f64, f64) {
        self.line_at(i, self.intel.get(self.regions[i].polity).map(|s| (s.line + 2) as usize).unwrap_or(2))
    }

    /// The same, were the state's line set to `l` (0 Censored .. 4 Open).
    fn line_at(&self, i: usize, l: usize) -> (f64, f64) {
        if !on() {
            return (1.0, 1.0);
        }
        // (slice 5: who may print and who may preach widen or narrow what everyone hears, while
        // the law stands; read live, so a law passed and struck leaves nothing behind)
        let (info, press_prop) = match self.press_here(i) {
            Some(k) => (PRESS_INFO[k as usize], PRESS_PROP[k as usize]),
            None => (1.0, 1.0),
        };
        let prop = press_prop * self.faith_here(i).map(|k| FAITH_PROP[k as usize]).unwrap_or(1.0);
        (LINE_PROP[l] * prop, LINE_BASE_INFO[l] * info)
    }

    /// What each setting of the state's line does in region `i` (item 1100): what it multiplies
    /// news and propaganda by, and how much faster or slower the clarity of the ruled would move
    /// in a year than under the setting in force.
    pub fn line_effects(&self, i: usize) -> Vec<(f64, f64, f64)> {
        let now = self.intel.get(self.regions[i].polity).map(|s| (s.line + 2) as usize).unwrap_or(2);
        let at = |l: usize| self.clarity_under(i, self.heard(i, self.apparatus_with(i, l, None), self.line_at(i, l)));
        let base = at(now);
        (0..5).map(|l| (LINE_BASE_INFO[l], LINE_PROP[l], at(l) - base)).collect()
    }

    /// What one more level of apparatus `k`, once staffed, would do in region `i` (item 1100):
    /// a year's change in the clarity of the ruled, their organisation and the rulers' unity,
    /// the share of output given over to rest, and the changes in what is collected and in what
    /// force costs. Read on the same formulas the year is.
    pub fn level_effects(&self, i: usize, k: usize) -> [f64; 6] {
        let r = &self.regions[i];
        let line = self.intel.get(r.polity).map(|s| (s.line + 2) as usize).unwrap_or(2);
        let (now, then) = (self.apparatus_with(i, line, None), self.apparatus_with(i, line, Some(k)));
        let speech = self.line_at(i, line);
        let org = |c: Option<usize>| c.map(|c| 1.0 - r.classes[c].org).unwrap_or(0.0);
        let more = if k == COURTS { apparatus()[COURTS].comply } else { 0.0 };
        [
            self.clarity_under(i, self.heard(i, then, speech)) - self.clarity_under(i, self.heard(i, now, speech)),
            (then[3] - now[3]) * org(r.exploited()),
            (then[2] - now[2]) * org(r.ruling()),
            then[4] - now[4],
            self.collection_with(i, more) - self.collection_with(i, 0.0),
            self.force_with(i, more) - self.force_with(i, 0.0),
        ]
    }

    /// The player sets how many intellectuals her realm keeps (negative: as many as the
    /// apparatuses need).
    pub fn set_intel_target(&mut self, n: f64) -> bool {
        let Some(p) = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity) else { return false };
        if !on() {
            return false;
        }
        self.grow_strata();
        self.intel[p].target = if n < 0.0 { None } else { Some(n) };
        true
    }

    pub(crate) fn grow_strata(&mut self) {
        let nc = creeds().len();
        while self.intel.len() < self.polities.len() {
            self.intel.push(Stratum { creeds: vec![0.0; nc], paid: true, ..Default::default() });
        }
    }

    /// The year's reckoning of the superstructure (before the regions'): the apparatuses every
    /// realm finds, the stratum grown, kept and renewed, and each region's hour for this year.
    pub(crate) fn super_year(&mut self, year: i32) {
        if !on() {
            return;
        }
        let first = self.intel.is_empty();
        self.grow_strata();
        self.doctrine_year(year);
        self.drives_year(year);
        self.owners_year(year);
        self.drift_year();
        if first {
            // What every order inherits is its own voice, the propaganda of its order, already
            // in `consciousness`. (Thesis: a temple in every region, or at every seat, as every
            // parish had one. Counter, measured: on top of the order's own propaganda, a temple
            // at each seat took the councils' revolutions under their bands, tributary to
            // communal 0.25 a century and Directorate to communal 0.75. Synthesis: the order's
            // voice is the inheritance; an apparatus is what a realm raises beyond it.)
            for p in 0..self.polities.len() {
                let cap = self.polities[p].capital_region;
                if let Some(k) = creeds().iter().position(|c| c.toward == self.regions[cap].mode) {
                    self.intel[p].creeds[k] = 1.0;
                }
                self.intel[p].n = self.posts(p);
            }
        }
        for p in 0..self.polities.len() {
            if !self.polities[p].alive {
                continue;
            }
            let need = self.posts(p) + self.drive_posts(p);
            let ceiling = self.ceiling(p);
            let played = self.played(p);
            let want = if played { self.intel[p].target.unwrap_or(need) } else { need.min(0.5 * ceiling) };
            let want = want.min(ceiling).max(0.0);
            // keep: a year's pay for those held, out of the treasury
            let keep = self.intel[p].n * KEEP;
            let paid = if played {
                match self.seat.as_mut() {
                    Some(s) if s.treasury >= keep => {
                        s.treasury -= keep;
                        true
                    }
                    _ => false,
                }
            } else {
                let t = &mut self.polities[p].purse.treasury;
                if *t >= keep {
                    *t -= keep;
                    true
                } else {
                    false
                }
            };
            let st = &mut self.intel[p];
            st.paid = paid;
            if !paid {
                st.n *= 1.0 - SHRINK;
            } else if st.n < want {
                st.n = (st.n + (GROW * st.n).max(1.0)).min(want);
            } else if st.n > want {
                // (a stratum larger than its target is let go as it would be grown: a tenth a year)
                st.n = (st.n - (GROW * st.n).max(1.0)).max(want);
            }
            // retirements, replaced by people trained under the ruling creed
            let cap = self.polities[p].capital_region;
            if let Some(k) = creeds().iter().position(|c| c.toward == self.regions[cap].mode) {
                let st = &mut self.intel[p];
                for x in st.creeds.iter_mut() {
                    *x *= 1.0 - RETIRE;
                }
                st.creeds[k] += RETIRE;
                let tot: f64 = st.creeds.iter().sum();
                if tot > 0.0 {
                    for x in st.creeds.iter_mut() {
                        *x /= tot;
                    }
                }
            }
        }
        let reads: Vec<(f64, f64)> = (0..self.regions.len()).map(|i| { let h = self.hegemony(i, year); (h.hour, h.hegemony) }).collect();
        self.hours = reads.iter().map(|x| x.0).collect();
        self.hegs = reads.iter().map(|x| x.1).collect();
    }

    /// What region `i`'s apparatuses add this year: (information, propaganda, ruling class
    /// organisation, ruled organisation, holiday share). Zero with the superstructure off.
    pub fn apparatus_inputs(&self, i: usize) -> [f64; 5] {
        self.apparatus_with(i, self.intel.get(self.regions[i].polity).map(|s| (s.line + 2) as usize).unwrap_or(2), None)
    }

    /// The same, were the state's line set to `line` (0 to 4) and one more level of apparatus
    /// `more` standing here, fully staffed.
    fn apparatus_with(&self, i: usize, line: usize, more: Option<usize>) -> [f64; 5] {
        if !on() || self.intel.is_empty() {
            return [0.0; 5];
        }
        let r = &self.regions[i];
        let p = r.polity;
        let Some(st) = self.intel.get(p) else { return [0.0; 5] };
        let s = self.staffed(p);
        let h = self.hours.get(i).copied().unwrap_or(1.0);
        let ruling = creeds().iter().position(|c| c.toward == r.mode);
        let faithful = ruling.map(|k| st.creeds.get(k).copied().unwrap_or(0.0)).unwrap_or(0.0);
        let mut out = [0.0; 5];
        for (k, a) in apparatus().iter().enumerate() {
            let lv = r.app[k] as f64 * s + if more == Some(k) { 1.0 } else { 0.0 };
            if lv <= 0.0 {
                continue;
            }
            out[0] += h * lv * a.info * LINE_INFO[line];
            out[1] += h * lv * a.propaganda * LINE_PROP[line] * faithful;
            out[2] += h * lv * a.org_ruling;
            out[3] += h * lv * a.org_ruled;
            out[4] += lv * a.holiday;
        }
        // what others own here (slice 5): their own staff, their own line, the state's line
        // not reaching them; propaganda counts where the owner's creed is the order's own, and
        // the church's consolation at CHURCH_PROP wherever it preaches
        for (o, row) in r.held.iter().enumerate() {
            for (k, a) in apparatus().iter().enumerate() {
                let lv = row[k] as f64;
                if lv <= 0.0 {
                    continue;
                }
                let line = OWN_LINE[o];
                let voice = match o {
                    O_CAPITAL => if r.mode == crate::society::Mode::Capitalist { OWN_REACH } else { 0.0 },
                    O_CHURCH => CHURCH_PROP,
                    _ => 0.0,
                };
                out[0] += h * lv * a.info * LINE_INFO[line];
                out[1] += h * lv * a.propaganda * LINE_PROP[line] * voice;
                if o == O_MOVEMENT {
                    out[3] += h * lv * (a.org_ruled + MOVEMENT_ORG);
                }
                if o == O_CHURCH {
                    out[4] += lv * TITHE;
                }
            }
        }
        if self.faith_here(i) == Some(0) {
            out[4] += STATE_TITHE;
        }
        // the drives running through these apparatuses (slice 5), staffed, by the hour and line
        let [di, dp, dr, dg] = self.drive_inputs(i);
        out[0] += h * s * di * LINE_INFO[line];
        out[1] += h * s * dp * LINE_PROP[line] * faithful;
        out[2] += h * s * dg;
        out[3] += h * s * dr;
        out
    }
}

// ---------- slice 5 (item 433): owners and civil society ----------
//
// Thesis (the design, D4): apparatuses have owners, and the owner sets the line. Counter: the
// player is the zeitgeist of the realm; taking the press out of her hands takes play away.
// Synthesis (Marx, The German Ideology): under capital the means of mental production belong
// to those who own the means of material production, so capital raises presses of its own and
// the church temples of its own, and the movements of the ruled their halls; the player sets
// the line of what the state owns, sees every other owner's, and changes who may own by law
// (The press, Faith and the state, Association).

/// Owners other than the state: capital, the church, the movement of the ruled.
pub const N_OWN: usize = 3;
pub const O_CAPITAL: usize = 0;
pub const O_CHURCH: usize = 1;
pub const O_MOVEMENT: usize = 2;
pub const OWNERS: [&str; N_OWN] = ["capital", "the church", "the movement"];
/// The line each owner keeps (index into LINE_*): capital and the church the customary middle,
/// the movement Open.
pub const OWN_LINE: [usize; N_OWN] = [2, 2, 4];
/// An owner raises a level every so many years while under its ceiling.
pub const OWN_EVERY: i32 = 4;
/// How far a press capital owns reaches beside one the state runs: it sells to those who buy
/// papers, where the state's is read out in every square.
pub const OWN_REACH: f64 = 0.15;
/// What the press law does to all a region hears, by law (licensed, free, state).
pub const PRESS_INFO: [f64; 3] = [0.6, 1.2, 0.45];
/// What the press law does to the order's own voice: licensed papers print what the licence
/// allows, a state press only the state's account.
pub const PRESS_PROP: [f64; 3] = [2.6, 0.8, 2.8];
/// What the faith law does to the order's own preaching (established, tolerated, separated).
pub const FAITH_PROP: [f64; 3] = [3.0, 1.0, 0.7];
/// The church's propaganda, set beside the order's own: consolation more than the order's creed.
pub const CHURCH_PROP: f64 = 0.1;
/// A church temple's tithe, a share of working time given up, by level.
pub const TITHE: f64 = 0.01;
/// An established church's tithe: the share of working time the ruled give up to it.
pub const STATE_TITHE: f64 = 0.025;
/// What a movement's own hall adds to the organisation of the ruled, by level, beside the hall's.
pub const MOVEMENT_ORG: f64 = 0.02;
/// The organisation of the ruled from which their movement raises a hall, and a level more for each.
pub const MOVEMENT_FROM: [f64; 3] = [0.3, 0.5, 0.7];

/// The apparatus kind with this key.
pub fn app_key(key: &str) -> Option<usize> {
    apparatus().iter().position(|a| a.key == key)
}

impl Sim {
    fn law_key_here<T>(&self, i: usize, f: impl Fn(&crate::laws::Law) -> Option<T>) -> Option<T> {
        let all = laws();
        self.laws_here(i).into_iter().find_map(|l| f(&all[l]))
    }
    /// The press law in force in region `i` (0 licensed, 1 free, 2 state).
    pub fn press_here(&self, i: usize) -> Option<u8> {
        self.law_key_here(i, |l| l.press)
    }
    /// The faith law in force in region `i` (0 established, 1 tolerated, 2 separated).
    pub fn faith_here(&self, i: usize) -> Option<u8> {
        self.law_key_here(i, |l| l.faith)
    }
    /// The trusts law in force in region `i` (0 the Anti-trust act, 1 compulsory cartels; item
    /// 514). None: custom.
    pub fn trusts_here(&self, i: usize) -> Option<u8> {
        self.law_key_here(i, |l| l.trusts)
    }
    /// The law on who runs the localities in force in region `i` (0 held from the centre, 1 let
    /// go; item 930). None: custom.
    pub fn local_here(&self, i: usize) -> Option<u8> {
        if crate::balance::sheet().tier_law <= 0.0 {
            return None;
        }
        self.law_key_here(i, |l| l.local)
    }
    /// The land law in force in region `i` (0 landed estates, 1 land value tax, 2 land to the
    /// nation; item 443). None: custom, which under capital is the estates'.
    pub fn land_here(&self, i: usize) -> Option<u8> {
        self.law_key_here(i, |l| l.land)
    }
    /// Is limited liability the law in region `i` (item 511)?
    pub fn limited_here(&self, i: usize) -> bool {
        self.law_key_here(i, |l| if l.limited { Some(()) } else { None }).is_some()
    }
    /// How far the works in region `i` are owned by shares (item 511): all of them under
    /// Limited liability, `debt::CHARTER_SHARE` where only chartered companies have them,
    /// none by custom.
    pub fn shares_here(&self, i: usize) -> f64 {
        self.law_key_here(i, |l| if l.limited { Some(1.0) } else if l.chartered { Some(crate::debt::CHARTER_SHARE) } else { None }).unwrap_or(0.0)
    }
    /// Are the ruled's own halls legal here (1), closed (-1), or left to custom (0)?
    pub fn halls_here(&self, i: usize) -> i8 {
        self.law_key_here(i, |l| if l.halls != 0 { Some(l.halls) } else { None }).unwrap_or(0)
    }

    /// The most each owner may hold of each kind in region `i` under its laws.
    pub fn own_ceiling(&self, i: usize) -> [[u8; N_APP]; N_OWN] {
        let mut c = [[0u8; N_APP]; N_OWN];
        let r = &self.regions[i];
        let (Some(press), Some(temple), Some(hall)) = (app_key("press"), app_key("temple"), app_key("hall")) else { return c };
        if r.mode == crate::society::Mode::Capitalist {
            c[O_CAPITAL][press] = match self.press_here(i) {
                Some(0) => 1,
                Some(1) => 2,
                _ => 0,
            };
            c[O_CHURCH][temple] = match self.faith_here(i) {
                Some(1) => 2,
                Some(2) => 1,
                _ => 0,
            };
        }
        if apparatus()[hall].modes.contains(&r.mode) {
            let org = r.exploited().map(|e| r.classes[e].org).unwrap_or(0.0);
            let legal = self.halls_here(i);
            let top = MOVEMENT_FROM.iter().filter(|&&x| org >= x).count() as u8;
            c[O_MOVEMENT][hall] = match legal {
                -1 => 0,
                1 => top,
                _ => 0,
            };
            if self.press_here(i) == Some(1) {
                c[O_MOVEMENT][press] = top.min(1);
            }
        }
        c
    }

    /// Owners raise what their laws allow, one level every `OWN_EVERY` years; what a law forbids
    /// them is shut (a state press shuts capital's presses, an established church the church's
    /// own temples). Where the state may hold no temple (separation) its temples pass to the church.
    /// (Thesis: the state takes what it forbids others, as nationalisation does. Counter,
    /// measured: realms nobody plays toggle these laws, and every press taken in swelled the
    /// state's posts until capital's realms held clarity at a third of its usual. Synthesis: shut.)
    pub(crate) fn owners_year(&mut self, year: i32) {
        for i in 0..self.regions.len() {
            if !self.regions[i].counted {
                continue;
            }
            let cap = self.own_ceiling(i);
            let separated = self.faith_here(i) == Some(2);
            let temple = app_key("temple");
            let r = &mut self.regions[i];
            for o in 0..N_OWN {
                for k in 0..N_APP {
                    let held = r.held[o][k];
                    if held > cap[o][k] {
                        r.held[o][k] = cap[o][k];
                    } else if held < cap[o][k] && (year + i as i32 + o as i32) % OWN_EVERY == 0 {
                        r.held[o][k] += 1;
                    }
                }
            }
            if separated {
                if let Some(t) = temple {
                    let give = r.app[t].min(cap[O_CHURCH][t].saturating_sub(r.held[O_CHURCH][t]));
                    r.held[O_CHURCH][t] += give;
                    r.app[t] = 0;
                }
            }
        }
        // (Thesis: capital pays for its licences and an established church's tithe is the
        // state's, so both once went to the treasury every year. Counter, measured: paid in every
        // realm that keeps those laws, the money let the realms that did not build catch up with
        // those that did, and the Fuel works, the Mine and the Weaving mill fell under the bite
        // line. Synthesis: the tithe is borne as working time given up (`apparatus_inputs`) and
        // the laws act on clarity once when passed; the treasury takes nothing.)
    }
}

use crate::scriptlets::Effect;

// ---------- slice 3 (item 431): the cost of rule ----------
//
// Thesis (Victoria 3): legitimacy is one number, and low legitimacy makes laws slow.
// Counter (Gramsci): rule is consent armoured by coercion. Force can rule a hostile majority,
// but force is paid for, and one number for both hides the choice. Synthesis: hegemony acts
// only on material things. It sets how much of the take is in fact collected, what the
// soldiers and police cost for the repression they deliver, and how far a law's effects on the
// ruled are obeyed. The law's bind on the ruler's own levers holds in full.

/// Collected = nominal x (COLLECT_FLOOR + (1 - COLLECT_FLOOR) x hegemony).
pub const COLLECT_FLOOR: f64 = 0.85;
/// Force costs (FORCE_TOP - hegemony) of what it would cost bought at the lever's share.
pub const FORCE_TOP: f64 = 1.6;
/// What a law does to the ruled, worked at its compliance (the rulers' own effects in full).
pub const RULED_VARS: [&str; 9] = [
    "w",
    "tribute",
    "unrest",
    "ex.org",
    "ex.clarity",
    "hunger",
    "bound",
    "v",
    "info",
];

impl Sim {
    fn heg_at(&self, i: usize) -> Option<f64> {
        if !on() {
            return None;
        }
        self.hegs.get(i).copied()
    }

    /// Last year's hegemony in region `i` (1 with the superstructure off).
    pub(crate) fn consent_at(&self, i: usize) -> f64 {
        self.heg_at(i).unwrap_or(1.0)
    }

    /// The share of the nominal take region `i` in fact hands over (1 with the superstructure off).
    pub fn collection(&self, i: usize) -> f64 {
        self.collection_with(i, 0.0)
    }

    /// The same with the courts pulling `more` further toward full.
    fn collection_with(&self, i: usize, more: f64) -> f64 {
        self.heg_at(i).map(|h| self.by_courts_with(i, more, COLLECT_FLOOR + (1.0 - COLLECT_FLOOR) * h)).unwrap_or(1.0)
    }

    /// The courts' pull on a share obeyed, `c`, toward full: a level takes `comply` of the gap.
    fn by_courts(&self, i: usize, c: f64) -> f64 {
        self.by_courts_with(i, 0.0, c)
    }

    fn by_courts_with(&self, i: usize, more: f64, c: f64) -> f64 {
        let courts = self.regions[i].app[COURTS] as f64 * self.staffed(self.regions[i].polity) * apparatus()[COURTS].comply + more;
        (c + courts.min(1.0) * (1.0 - c)).clamp(0.0, 1.0)
    }

    /// What a unit of repression costs in region `i` (1 with the superstructure off).
    pub fn force_cost(&self, i: usize) -> f64 {
        self.force_with(i, 0.0)
    }

    fn force_with(&self, i: usize, more: f64) -> f64 {
        // (the courts take a share of the way to what force costs at full consent: a ruling
        // that jails by judgment needs fewer soldiers than one that rules by the soldier alone)
        self.heg_at(i).map(|h| { let floor = FORCE_TOP - 1.0; let f = FORCE_TOP - h; (f - self.by_courts_with(i, more, 0.0) * (f - floor)) * self.force_resisted(i) }).unwrap_or(1.0)
    }

    /// Law `l`'s compliance in region `i`, with the courts' pull toward full (1 when off).
    pub fn compliance_at(&self, i: usize, l: usize) -> f64 {
        self.compliance_fit(i, l, self.fit(self.regions[i].polity, l))
    }

    fn compliance_fit(&self, i: usize, l: usize, fit: f64) -> f64 {
        let Some(h) = self.heg_at(i) else { return 1.0 };
        // (what the courts bring to heel is what the region's own offices left undone too)
        self.by_courts(i, Sim::compliance(fit, h) * self.carried(i, l))
    }

    /// Law `l`'s effects as obeyed in region `i`: what falls on the ruled at its compliance.
    pub(crate) fn obeyed(&self, i: usize, l: usize, fx: &[Effect]) -> Vec<Effect> {
        if self.heg_at(i).is_none() {
            return fx.to_vec();
        }
        let c = self.compliance_at(i, l);
        at(c, fx)
    }

    /// Each law's fit in realm `p` (empty with the superstructure off: nothing is scaled).
    pub(crate) fn fits(&self, p: usize, by_law: &[(usize, Vec<Effect>)]) -> Vec<f64> {
        if !on() || self.hegs.is_empty() {
            return vec![];
        }
        by_law.iter().map(|(l, _)| self.fit(p, *l)).collect()
    }

    /// What the laws in force do again this year in region `i`, each at its compliance there.
    pub(crate) fn standing_obeyed(&self, i: usize, by_law: &[(usize, Vec<Effect>)], fits: &[f64]) -> Vec<Effect> {
        let mut out = vec![];
        for (n, (l, fx)) in by_law.iter().enumerate() {
            match fits.get(n) {
                Some(&f) => out.extend(at(self.compliance_fit(i, *l, f), fx)),
                None => out.extend(fx.iter().cloned()),
            }
        }
        out
    }
}

fn at(c: f64, fx: &[Effect]) -> Vec<Effect> {
    fx.iter().map(|e| Effect { var: e.var.clone(), delta: if RULED_VARS.contains(&e.var.as_str()) { e.delta * c } else { e.delta } }).collect()
}

impl Sim {
    /// Trades slice T3 (item 476): each realm's skilled drift, the realm's skill past its
    /// order's usual (hands-weighted over its regions) times `DRIFT`, at most `DRIFT_MAX`.
    fn drift_year(&mut self) {
        use crate::trades::{tempers, DRIFT, DRIFT_MAX};
        let mut sum = vec![(0.0, 0.0); self.polities.len()];
        for r in &self.regions {
            if !r.counted || r.polity >= sum.len() {
                continue;
            }
            sum[r.polity].0 += r.pop * tempers(r)[2];
            sum[r.polity].1 += r.pop;
        }
        for (p, (s, w)) in sum.into_iter().enumerate() {
            if let Some(st) = self.intel.get_mut(p) {
                st.drift = if w > 0.0 { (DRIFT * s / w).clamp(0.0, DRIFT_MAX) } else { 0.0 };
            }
        }
    }

    /// Realm `p`'s skilled drift for a class of `kind` under `mode`: (share, the payer's creed),
    /// for the order's exploited class only.
    pub fn drift_of(&self, p: usize, mode: crate::society::Mode, kind: crate::society::ClassKind) -> Option<(f64, usize)> {
        let d = self.intel.get(p).map(|s| s.drift).unwrap_or(0.0);
        if d <= 0.0 {
            return None;
        }
        let cap = &self.regions[self.polities[p].capital_region];
        if cap.exploited().map(|c| cap.classes[c].kind) != Some(kind) {
            return None;
        }
        crate::trades::payer_creed(mode).map(|c| (d, c))
    }
}
