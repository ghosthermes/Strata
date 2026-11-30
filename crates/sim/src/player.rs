//! The player's seat: the ruling power of one region, Paradox style.
//!
//! The contradiction this file settles. A game wants a line that goes up. Marx says the
//! line every ruling class pushes up is its own form of surplus: the lords' granary,
//! capital, the Directorate's output. Pushing it up deepens the contradictions that
//! overthrow that class. So in Strata the line is always the ruling class's line, and
//! the levers that raise it (more tribute, lower wages, longer shifts) are the same ones
//! that feed deprivation, clarity, organisation, and in the end the crisis.
//!
//! Under the councils the line is different in kind: use-values per head and free time,
//! not accumulated surplus. Its contradiction is investment against consumption and the
//! cadre's pull toward privilege.
//!
//! When your region passes to a new mode, your reign ends. By default you go on as the
//! new ruling power (the councils after a revolution, the Directorate after a coup),
//! with a new line. History does not stop because you lost.

use crate::history::Sim;
use crate::scriptlets::{effects, Effect};
use crate::society::{EventKind, InstKind, Mode};
use std::collections::BTreeMap;
use std::sync::OnceLock;

#[derive(Clone, Debug)]
pub struct LeverDef {
    pub name: &'static str,
    pub lo: f64,
    pub hi: f64,
    pub default: f64,
    pub help: &'static str,
    /// Whom a turn of this lever presses: +1 if raising it bears on the ruled, -1 if lowering it does.
    pub press: f64,
}

const fn lv(name: &'static str, lo: f64, hi: f64, default: f64, press: f64, help: &'static str) -> LeverDef {
    LeverDef { name, lo, hi, default, help, press }
}

/// A lever is not a switch. An order moves what is in force a little each day: the whole
/// range of a lever takes this many days to cross when nobody stands in the way.
pub const TURN_DAYS: f64 = 360.0;
/// And it takes this much longer, at the most, against a class that is fully organised.
pub const TURN_RESIST: f64 = 2.0;

/// Where a lever stands: what is in force, what was ordered, what the laws allow, and how
/// long the turn will take against whoever resists it.
#[derive(Clone, Debug)]
pub struct LeverState {
    pub now: f64,
    pub order: f64,
    pub lo: f64,
    pub hi: f64,
    /// The laws that set the floor and the ceiling, if any do.
    pub law_lo: Option<usize>,
    pub law_hi: Option<usize>,
    /// Days until what was ordered is in force (0: it is).
    pub days: f64,
    /// 0 nobody, 1 the ruled, 2 the rulers; and how hard they drag (0..1).
    pub who: u8,
    pub drag: f64,
}

pub fn levers(mode: Mode) -> Vec<LeverDef> {
    match mode {
        Mode::Tributary => vec![
            lv("Tribute", 0.05, 0.35, 0.14, 1.0, "Share of the harvest taken from the villages. Fills the granary; hunger follows."),
            lv("Retainers", 0.0, 0.9, 0.3, 1.0, "Share of the take spent on armed men. Repression rises; the granary fills slower."),
            lv("Relief", 0.0, 0.5, 0.25, -1.0, "Share of the take handed back in hard years. Softens famine; costs the granary."),
        ],
        Mode::Capitalist => vec![
            lv("Wage pressure", 0.0, 1.0, 0.0, 1.0, "Push wages down. Profits and investment rise; strikes and clarity follow, and a squeeze on demand."),
            lv("Reinvestment", 0.1, 0.9, 0.5, -1.0, "Share of profit put back into the works. Capital grows; the owners' coffers fill slower."),
            lv("Security", 0.0, 0.2, 0.08, 1.0, "Share of output spent on police and contractors. Repression rises; profits fall."),
        ],
        Mode::Directorate => vec![
            lv("Quotas", 0.75, 1.3, 1.0, 1.0, "How hard the shifts run. Output rises at once; exhaustion and anger build, and above the norm the plant wears out and the worn-out organise."),
            lv("Security", 0.05, 0.35, 0.16, 1.0, "Share of output for the enforcement bureaus."),
            lv("Investment", 0.5, 1.5, 1.0, -1.0, "How much of the surplus goes into new plant rather than the cadre's pockets."),
        ],
        Mode::Communal => vec![
            lv("Plan investment", 0.0, 0.35, 0.14, 1.0, "Share of output set aside for new tools and commons. The future against the present."),
            lv("Working hours", 0.7, 1.1, 0.95, 1.0, "How long the councils work. Fewer hours means more free time and less output."),
            lv("Equality", 0.0, 1.0, 0.6, -1.0, "How evenly the product is shared. Low equality pays the cadre more, and the cadre grows apart."),
        ],
        Mode::Collapsed => vec![lv("Take", 0.05, 0.5, 0.2, 1.0, "What the warband takes from the scavengers.")],
    }
}

/// The line each ruling power pushes up, and what it means.
pub fn line_name(mode: Mode) -> (&'static str, &'static str) {
    match mode {
        Mode::Tributary => ("Lords' granary", "Stored surplus in the lords' halls."),
        Mode::Capitalist => ("Capital", "Means of production per head, owned by capital."),
        Mode::Directorate => ("Output", "What the region produces per head under the Directorate."),
        Mode::Communal => ("Use-value", "What each person has to live on, multiplied by their free time."),
        Mode::Collapsed => ("Hoard", "What the warband has stashed."),
    }
}

pub fn ruler_name(mode: Mode) -> &'static str {
    match mode {
        Mode::Tributary => "the lords",
        Mode::Capitalist => "capital",
        Mode::Directorate => "the Directorate",
        Mode::Communal => "the councils",
        Mode::Collapsed => "the warband",
    }
}

#[derive(Clone, Debug)]
pub struct Decision {
    pub id: String,
    pub modes: Vec<Mode>,
    pub label: String,
    pub cost: f64,
    pub cooldown: i32,
    pub effects: Vec<Effect>,
    pub text: String,
}

const SOURCE: &str = include_str!("../data/decisions.txt");

pub fn decisions() -> &'static [Decision] {
    static D: OnceLock<Vec<Decision>> = OnceLock::new();
    D.get_or_init(|| {
        let mut out: Vec<Decision> = vec![];
        for line in SOURCE.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if line.starts_with('[') {
                out.push(Decision { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], label: String::new(), cost: 0.0, cooldown: 10, effects: vec![], text: String::new() });
                continue;
            }
            let (k, v) = line.split_once('=').expect("decisions.txt: bad line");
            let (k, v) = (k.trim(), v.trim());
            let d = out.last_mut().expect("decisions.txt: key before [id]");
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
                "cost" => d.cost = v.parse().expect("decisions.txt: cost"),
                "cooldown" => d.cooldown = v.parse().expect("decisions.txt: cooldown"),
                "effects" => d.effects = effects(v),
                "text" => d.text = v.into(),
                _ => panic!("decisions.txt: unknown key {k}"),
            }
        }
        out
    })
}

#[derive(Clone, Debug)]
pub struct Reign {
    pub mode: Mode,
    pub from: i32,
    pub to: Option<i32>,
    pub peak: f64,
    /// Where the realm stood at the first and the last turn of the year under this reign:
    /// regions, people, tools a head, hunger, unrest.
    pub start: Option<[f64; 5]>,
    pub end: [f64; 5],
    /// Works finished, laws enacted and wars declared under this reign, and treasury paid out.
    pub built: u32,
    pub laws: u32,
    pub wars: u32,
    pub spent: f64,
}

impl Reign {
    pub fn open(mode: Mode, from: i32) -> Reign {
        Reign { mode, from, to: None, peak: 0.0, start: None, end: [0.0; 5], built: 0, laws: 0, wars: 0, spent: 0.0 }
    }
}

#[derive(Clone, Debug)]
pub struct Seat {
    /// The seat of power: your polity's capital region. You rule every region of
    /// that polity that shares the capital's mode of production.
    pub region: usize,
    /// What is in force on each lever. It follows `orders` day by day (see `lever_day`).
    pub levers: Vec<f64>,
    /// What the ruler has ordered for each lever.
    pub orders: Vec<f64>,
    /// The ruling class's coffers, in thousandths of a year's output. Decisions cost this.
    pub treasury: f64,
    /// (year, value of this reign's line)
    pub line: Vec<(i32, f64)>,
    pub reigns: Vec<Reign>,
    pub queued: Vec<usize>,
    pub last_used: BTreeMap<usize, i32>,
    /// Communal free time this year (0..0.4), averaged over your communal regions.
    pub free_time: f64,
    /// Communal consumption per head this year, averaged by population.
    pub use_value: f64,
    acc: (f64, f64, f64),
    /// Continue as the new ruling power after a transition (true), or stop.
    pub carry_on: bool,
    pub over: bool,
    /// A dilemma raised at the end of last year, waiting for an answer.
    pub pending: Option<crate::dilemmas::Pending>,
    pub last_dilemma: i32,
    pub dilemma_used: BTreeMap<usize, i32>,
    /// How each dilemma was last answered, and when: the answer stands as policy for a while.
    pub standing: BTreeMap<usize, (usize, i32)>,
    /// Years an answer stands before the realm asks again (0: ask every time).
    pub stand_years: i32,
    /// Trade stance toward one neighbour, where it differs from the general one.
    pub border: BTreeMap<usize, u8>,
    /// Income reckoned for the year now closing; what is paid each month; what has been paid this year.
    pub earned: f64,
    pub rate: f64,
    pub paid: f64,
    /// When each small act was last used in each region, in months since year 0.
    pub acted: BTreeMap<(usize, usize), i32>,
    /// What past answers are still doing: (region, effects, years left).
    pub linger: Vec<(usize, Vec<crate::scriptlets::Effect>, i32)>,
    /// The law on the table, if any, and the laws this reign has enacted.
    pub bill: Option<crate::laws::Bill>,
    pub enacted: Vec<usize>,
    /// Trade across your borders: 0 open, 1 tariff (less trade, and the treasury takes a cut), 2 closed.
    pub trade_stance: u8,
    /// Years of war the realm still carries: one for each year at war, shed at half that pace
    /// in peace. The rally to the flag only comes to a rested people.
    pub weary: f64,
    /// Realms a peace was made with, and the first year war may be declared on them again.
    pub truce: BTreeMap<usize, i32>,
    /// A good your realm is told to make more of, whatever the price says.
    pub priority: Option<usize>,
    /// A province in revolt, waiting on your answer (see the `rising` dilemma).
    pub rising: Option<crate::dilemmas::Rising>,
    /// The treasury's book for the year so far, by heading (see `BOOK`). Gains are positive.
    pub book: [f64; BOOK.len()],
    /// The book of the last full year.
    pub booked: [f64; BOOK.len()],
    /// How far the realm is still reeling from what has landed on it (0..1), and the years
    /// since anything did. See `Sim::budget`.
    pub reeling: f64,
    pub calm: i32,
}

/// The headings of the treasury's book, in the order the page lists them.
pub const BOOK: [&str; 8] = ["the realm's take", "tariffs", "stores sold", "works", "acts", "politics", "war", "claimed from the hoard"];
pub const B_TAKE: usize = 0;
pub const B_TARIFF: usize = 1;
pub const B_STORES: usize = 2;
pub const B_WORKS: usize = 3;
pub const B_ACTS: usize = 4;
pub const B_POLITICS: usize = 5;
pub const B_WAR: usize = 6;
pub const B_LEAK: usize = 7;

impl Seat {
    /// Pay from the treasury and enter it in the book.
    pub fn spend(&mut self, heading: usize, amount: f64) {
        self.treasury -= amount;
        self.book[heading] -= amount;
    }
    /// Take into the treasury and enter it in the book.
    pub fn gain(&mut self, heading: usize, amount: f64) {
        self.treasury += amount;
        self.book[heading] += amount;
    }
    pub fn mode(&self) -> Mode {
        self.reigns.last().map(|r| r.mode).unwrap_or(Mode::Tributary)
    }
}

impl Sim {
    /// Take the seat of power in a region.
    pub fn take_seat(&mut self, region: usize, year: i32) {
        let mode = self.regions[region].mode;
        self.seat = Some(Seat {
            region,
            levers: levers(mode).iter().map(|l| l.default).collect(),
            orders: levers(mode).iter().map(|l| l.default).collect(),
            treasury: 100.0,
            line: vec![],
            reigns: vec![Reign::open(mode, year)],
            queued: vec![],
            last_used: BTreeMap::new(),
            free_time: 0.0,
            use_value: 1.0,
            acc: (0.0, 0.0, 0.0),
            carry_on: true,
            over: false,
            trade_stance: 0,
            weary: 0.0,
            truce: BTreeMap::new(),
            priority: None,
            rising: None,
            book: [0.0; BOOK.len()],
            booked: [0.0; BOOK.len()],
            reeling: 0.0,
            calm: 0,
            pending: None,
            last_dilemma: year,
            dilemma_used: BTreeMap::new(),
            standing: BTreeMap::new(),
            stand_years: crate::dilemmas::STANDS,
            border: BTreeMap::new(),
            earned: 0.0,
            rate: 0.0,
            paid: 0.0,
            acted: BTreeMap::new(),
            linger: vec![],
            bill: None,
            enacted: vec![],
        });
    }

    /// Order a lever to a new setting. The order is taken at once; what is in force follows
    /// it day by day (see `lever_day`). An order the laws forbid is cut back to what they allow.
    pub fn set_lever(&mut self, k: usize, v: f64) {
        let Some((lo, hi, _, _)) = self.lever_bounds(k) else { return };
        if let Some(x) = self.seat.as_mut().and_then(|s| s.orders.get_mut(k)) {
            *x = v.clamp(lo, hi);
        }
    }

    /// What the laws in force allow lever `k`: floor, ceiling, and the laws that set them.
    pub fn lever_bounds(&self, k: usize) -> Option<(f64, f64, Option<usize>, Option<usize>)> {
        let s = self.seat.as_ref()?;
        let defs = levers(s.mode());
        let d = defs.get(k)?;
        let (mut lo, mut hi, mut law_lo, mut law_hi) = (d.lo, d.hi, None, None);
        for &l in &s.enacted {
            for b in &crate::laws::laws()[l].binds {
                if b.lever != d.name {
                    continue;
                }
                if b.max && b.value < hi {
                    hi = b.value.max(lo);
                    law_hi = Some(l);
                } else if !b.max && b.value > lo {
                    lo = b.value.min(hi);
                    law_lo = Some(l);
                }
            }
        }
        Some((lo, hi, law_lo, law_hi))
    }

    /// Who stands in the way of moving lever `k` up (or down), and how hard: (who, drag 0..1).
    /// A turn that bears on the ruled is dragged by how organised and clear they are; a turn
    /// that eases them is dragged by how organised their rulers are. The numbers are the same
    /// ones a bill meets in the capital (`class_weights`).
    pub fn lever_drag(&self, k: usize, up: bool) -> (u8, f64) {
        let Some(s) = &self.seat else { return (0, 0.0) };
        let defs = levers(s.mode());
        let Some(d) = defs.get(k) else { return (0, 0.0) };
        let w = self.class_weights();
        if (d.press > 0.0) == up {
            (1, w[1].clamp(0.0, 1.0))
        } else {
            (2, w[0].clamp(0.0, 1.0))
        }
    }

    pub fn lever_state(&self, k: usize) -> Option<LeverState> {
        let s = self.seat.as_ref()?;
        let (lo, hi, law_lo, law_hi) = self.lever_bounds(k)?;
        let d = &levers(s.mode())[k];
        let (now, order) = (s.levers[k], s.orders[k].clamp(lo, hi));
        let gap = order - now;
        let (who, drag) = if gap.abs() < 1e-9 { (0, 0.0) } else { self.lever_drag(k, gap > 0.0) };
        let days = gap.abs() / (d.hi - d.lo).max(1e-9) * TURN_DAYS * (1.0 + TURN_RESIST * drag);
        Some(LeverState { now, order, lo, hi, law_lo, law_hi, days, who, drag })
    }

    /// One day of turning the levers: what is in force moves toward what was ordered.
    pub(crate) fn lever_day(&mut self) {
        let n = match &self.seat {
            Some(s) if !s.over => s.levers.len(),
            _ => return,
        };
        for k in 0..n {
            let Some(st) = self.lever_state(k) else { continue };
            let s = self.seat.as_mut().unwrap();
            s.orders[k] = st.order;
            if st.days <= 1.0 {
                s.levers[k] = st.order;
            } else {
                s.levers[k] += (st.order - st.now) / st.days;
            }
        }
    }

    /// Decisions open to the player now: (index, cost, years until available).
    pub fn open_decisions(&self, year: i32) -> Vec<(usize, f64, i32)> {
        let Some(seat) = &self.seat else { return vec![] };
        let mode = self.regions[seat.region].mode;
        decisions()
            .iter()
            .enumerate()
            .filter(|(_, d)| d.modes.contains(&mode))
            .map(|(i, d)| {
                let wait = seat.last_used.get(&i).map(|&y| (y + d.cooldown - year).max(0)).unwrap_or(0);
                (i, d.cost, wait)
            })
            .collect()
    }

    /// Queue a decision for this year. Returns false if it cannot be taken now.
    pub fn decide(&mut self, d: usize, year: i32) -> bool {
        let ok = self.open_decisions(year).iter().any(|&(i, cost, wait)| i == d && wait == 0 && self.seat.as_ref().map(|s| s.treasury >= cost).unwrap_or(false));
        if ok {
            if let Some(s) = self.seat.as_mut() {
                if !s.queued.contains(&d) {
                    s.queued.push(d);
                }
            }
        }
        ok
    }

    /// Does the player rule region `i`? (Same polity as the seat, same mode as the reign.)
    pub fn ruled(&self, i: usize) -> bool {
        match &self.seat {
            Some(s) if !s.over => {
                self.regions[i].polity == self.regions[s.region].polity && self.regions[i].mode == s.mode()
            }
            _ => false,
        }
    }

    /// Regions the player rules now.
    pub fn realm(&self) -> Vec<usize> {
        (0..self.regions.len()).filter(|&i| self.ruled(i)).collect()
    }

    /// The player's levers for region `i`, if the player rules it.
    pub(crate) fn seat_levers(&self, i: usize) -> Option<Vec<f64>> {
        if self.ruled(i) { self.seat.as_ref().map(|s| s.levers.clone()) } else { None }
    }

    /// Income to the treasury, in thousandths of the seat region's yearly output, so
    /// that costs stay comparable as the realm grows.
    pub(crate) fn seat_income(&mut self, _i: usize, inflow: f64, _output: f64) {
        let base = self.seat.as_ref().map(|s| self.regions[s.region].output).unwrap_or(1.0);
        if let Some(s) = self.seat.as_mut() {
            // the year's income is reckoned here, and paid month by month (see `seat_day`)
            s.earned += 1000.0 * inflow / base.max(1.0);
        }
    }

        /// What a treasury can hold before it starts to leak (see `seat_day`).
    pub const HOARD: f64 = 300.0;
    /// How far above the reserve a hoard sits when its leak has doubled.
    pub const DEEP: f64 = 1200.0;

    /// Income arrives monthly at last year's pace; when the year closes, the difference
    /// between what was earned and what was paid is settled.
    /// The treasury's day. Income is paid by the day, at a three hundred and sixtieth of what
    /// last year brought in; when the year closes the books are settled against what this year
    /// really earned.
    pub(crate) fn seat_day(&mut self, closing: bool) {
        let Some(s) = self.seat.as_mut() else { return };
        let daily = s.rate / crate::goods::DAYS as f64;
        s.treasury += daily;
        s.paid += daily;
        if closing {
            s.treasury += s.earned - s.paid;
            s.book[B_TAKE] += s.earned;
            // Idle money does not keep. Whatever sits above a working reserve finds claimants:
            // courtiers, shareholders, bureaus, committees. A twelfth of the excess goes each
            // year, and a larger share the deeper the hoard: the claimants multiply with what
            // there is to claim, so a realm of many provinces cannot bank its way out of
            // politics. (The lords' granary is their line, and has its own rot.)
            if s.treasury > Self::HOARD && s.mode() != Mode::Tributary {
                let over = s.treasury - Self::HOARD;
                let share = ((1.0 + over / Self::DEEP) / 12.0).min(0.5);
                s.spend(B_LEAK, over * share);
            }
            let out: f64 = s.book.iter().take(B_LEAK).filter(|x| **x < 0.0).map(|x| -x).sum();
            if let Some(r) = s.reigns.last_mut() {
                r.spent += out;
            }
            s.booked = s.book;
            s.book = [0.0; BOOK.len()];
            s.rate = s.earned / crate::goods::MONTHS as f64;
            s.earned = 0.0;
            s.paid = 0.0;
        }
    }

    pub(crate) fn seat_communal(&mut self, i: usize, free_time: f64, per_head: f64) {
        let pop = self.regions[i].pop;
        if let Some(s) = self.seat.as_mut() {
            s.acc.0 += pop;
            s.acc.1 += pop * free_time;
            s.acc.2 += pop * per_head;
        }
    }

    /// Apply queued decisions (before the year runs).
    pub(crate) fn seat_decisions(&mut self, year: i32) {
        self.resolve_dilemma(year);
        self.standing_laws();
        self.seat_orders(year);
    }

    /// The ruler's orders are carried out the day after they are given: an answer to a
    /// question, and the decisions ordered. (A question left unanswered is settled when the
    /// year closes; see `resolve_dilemma`.)
    pub(crate) fn seat_orders(&mut self, year: i32) {
        if self.seat.as_ref().map(|s| s.pending.as_ref().map(|p| p.answer.is_some()).unwrap_or(false)).unwrap_or(false) {
            self.answer_now(year);
        }
        let Some(seat) = self.seat.as_mut() else { return };
        if seat.queued.is_empty() {
            return;
        }
        let queued = std::mem::take(&mut seat.queued);
        let i = seat.region;
        for d in queued {
            let def = &decisions()[d];
            let seat = self.seat.as_mut().unwrap();
            if seat.treasury < def.cost {
                continue;
            }
            seat.spend(B_POLITICS, def.cost);
            seat.last_used.insert(d, year);
            // a decision holds across the realm
            for j in self.realm() {
                // an effect on a militia that does not exist founds one
                if def.effects.iter().any(|e| e.var == "militia" && e.delta > 0.0) && !self.regions[j].has(InstKind::Militia) {
                    self.found_public(j, InstKind::Militia, year, "on the orders of the ruling power".into());
                }
                self.chunk_apply(j, None, &def.effects);
                // a decision holds, like an answer: it keeps pushing for some years
                if let Some(seat) = self.seat.as_mut() {
                    seat.linger.push((j, def.effects.clone(), crate::dilemmas::LINGER_YEARS));
                }
            }
            let text = format!("Year {}: {}", year, def.text.replace("{region}", &self.regions[i].name));
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
        }
    }

    /// The player's realm has been conquered to its last region. The world goes on without a seat.
    pub fn fall(&mut self, year: i32, realm: &str, by: &str) {
        let Some(s) = self.seat.as_mut().filter(|s| !s.over) else { return };
        s.over = true;
        s.pending = None;
        s.rising = None;
        s.queued.clear();
        s.bill = None;
        let from = s.reigns.first().map(|r| r.from).unwrap_or(year);
        if let Some(last) = s.reigns.last_mut() {
            last.to = Some(year);
        }
        let i = s.region;
        let text = format!("Year {}: Your realm is gone. The {} was conquered by the {}, {} years after you took the seat.", year, realm, by, (year - from).max(0));
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
    }

    /// End of year: record the line, and notice if the reign has ended.
    pub(crate) fn seat_year(&mut self, year: i32) {
        let Some(seat) = &self.seat else { return };
        if seat.over {
            return;
        }
        let i = seat.region;
        let r = &self.regions[i];
        let mode = r.mode;
        let ruled = seat.mode();
        if mode != ruled {
            let peak = seat.reigns.last().map(|x| x.peak).unwrap_or(0.0);
            let (line, _) = line_name(ruled);
            let text = format!(
                "Year {}: Your reign as {} in {} ended after {} years. Your best {} was {:.0}. {} now rule{}.",
                year,
                ruler_name(ruled),
                r.name,
                year - seat.reigns.last().map(|x| x.from).unwrap_or(0),
                line.to_lowercase(),
                peak,
                cap(ruler_name(mode)),
                if matches!(mode, Mode::Communal) || ruler_name(mode).ends_with('s') { "" } else { "s" }
            );
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
            let seat = self.seat.as_mut().unwrap();
            if let Some(last) = seat.reigns.last_mut() {
                last.to = Some(year);
            }
            if seat.carry_on {
                seat.reigns.push(Reign::open(mode, year));
                seat.levers = levers(mode).iter().map(|l| l.default).collect();
                seat.orders = seat.levers.clone();
                seat.line.clear();
                seat.treasury = 100.0;
                seat.pending = None;
                seat.rising = None;
                seat.standing.clear();
                seat.linger.clear();
                seat.bill = None;
                seat.enacted.clear();
                // an order overturned is the heaviest blow there is
                seat.reeling = 1.0;
                seat.calm = 0;
            } else {
                seat.over = true;
            }
            return;
        }
        // A granary is not capital: grain rots and the lords' households eat. Without
        // this the tributary line climbs forever on its own; with it the line levels off
        // where intake meets waste, and only a harder squeeze or new land lifts it.
        if matches!(mode, Mode::Tributary | Mode::Collapsed) {
            if let Some(s) = self.seat.as_mut() {
                let rot = s.treasury * 0.05;
                s.spend(B_LEAK, rot);
            }
        }
        let realm = self.realm();
        let pop: f64 = realm.iter().map(|&j| self.regions[j].pop).sum::<f64>().max(1.0);
        // where the realm stands this year, for the reign's own record
        let avg = |f: &dyn Fn(&crate::history::Region) -> f64| realm.iter().map(|&j| f(&self.regions[j]) * self.regions[j].pop).sum::<f64>() / pop;
        let stand = [realm.len() as f64, pop, avg(&|r| r.tools), avg(&|r| r.deprivation), avg(&|r| r.unrest)];
        let before = self.seat.as_ref().and_then(|s| s.reigns.last()).filter(|r| r.start.is_some()).map(|r| r.end[0]).unwrap_or(stand[0]);
        self.reckon_blows(year, before, stand[0]);
        if let Some(r) = self.seat.as_mut().and_then(|s| s.reigns.last_mut()) {
            r.start.get_or_insert(stand);
            r.end = stand;
        }
        let seat = self.seat.as_ref().unwrap();
        let acc = seat.acc;
        let value = match mode {
            Mode::Tributary | Mode::Collapsed => seat.treasury,
            Mode::Capitalist => realm.iter().map(|&j| self.regions[j].tools * self.regions[j].pop).sum::<f64>() / pop * 100.0,
            Mode::Directorate => realm.iter().map(|&j| self.regions[j].output).sum::<f64>() / pop * 100.0,
            Mode::Communal => {
                let (ft, uv) = if acc.0 > 0.0 { (acc.1 / acc.0, acc.2 / acc.0) } else { (0.0, 1.0) };
                // (This was capped at three bread-baskets a head, which a mature commune passes: its line then lay flat whatever was done.)
                uv * (1.0 + ft * 2.0) * 100.0
            }
        };
        let seat = self.seat.as_mut().unwrap();
        if acc.0 > 0.0 {
            seat.free_time = acc.1 / acc.0;
            seat.use_value = acc.2 / acc.0;
        }
        seat.acc = (0.0, 0.0, 0.0);
        seat.line.push((year, value));
        if let Some(last) = seat.reigns.last_mut() {
            last.peak = last.peak.max(value);
        }
        self.raise_dilemma(year);
    }
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}
