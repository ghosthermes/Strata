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

/// The lever only a Central bank gives (bank law 2).
pub const DISCOUNT: &str = "Discount rate";

pub fn levers(mode: Mode) -> Vec<LeverDef> {
    match mode {
        Mode::Tributary => vec![
            lv("Tribute", 0.05, 0.35, 0.14, 1.0, "Share of the harvest you take from the villages. Raise it and the granary fills faster, but more villagers go short."),
            lv("Retainers", 0.0, 0.9, 0.3, 1.0, "Share of what you take that pays armed men. Raise it and strikes and risings are easier to put down, but the granary fills slower."),
            lv("Relief", 0.0, 0.5, 0.25, -1.0, "Share of what you take that goes back to the villages: all of it in a famine, seven tenths of it in other years. Raise it and fewer go short, but the granary fills slower."),
        ],
        Mode::Capitalist => vec![
            lv("Wage pressure", 0.0, 1.0, 0.0, 1.0, "How hard you hold wages down. Raise it and profit and building grow, but people go short, strike more, and can buy less of what is made."),
            lv("Reinvestment", 0.1, 0.9, 0.5, -1.0, "Share of profit spent on new tools and machines. Raise it and Capital grows faster, but the treasury fills slower."),
            lv("Security", 0.0, 0.2, 0.08, 1.0, "Share of what is made that pays police and guards. Raise it and strikes and risings are easier to break, but profit falls."),
            // (M7 Capital, item 512: the first of Marx's countertendencies, Capital III ch. 14)
            lv("Pace of work", crate::balance::sheet().pace_low, 1.2, 1.0, 1.0, "How hard people work in a day. Raise it and each makes more for the same wage, but more die at work, tired workers cost more to keep, and fewer are hired."),
            // (item 510, the credit design's decision 4: a Central bank sets what money costs;
            // without one the lever is held at its rest, `lever_bounds`)
            lv(DISCOUNT, 0.005, 0.07, 0.03, -1.0, "What the Central bank charges for a loan, a year. Lower it and the works and your treasury can borrow and build more, and owe more. Raise it for less of both."),
        ],
        Mode::Directorate => vec![
            lv("Quotas", 0.75, 1.3, 1.0, 1.0, "How hard people work. Raise it and output goes up at once, but people tire and get angry. Above the usual setting machines wear out faster and tired workers organise."),
            lv("Security", 0.05, 0.35, 0.16, 1.0, "Share of what is made that pays police and guards. Raise it and people find it harder to organise, but they have less to live on and get angrier."),
            lv("Investment", 0.5, 1.5, 1.0, -1.0, "How much of the surplus buys new tools and machines. Raise it and output grows faster, but officials keep less for themselves."),
        ],
        Mode::Communal => vec![
            lv("Plan investment", 0.0, 0.35, 0.14, 1.0, "Share of what is made that goes into new tools and shared buildings. Raise it and later years make more, but people have less to live on this year."),
            lv("Working hours", 0.7, 1.1, 0.95, 1.0, "How long people work. Raise it and more is made. Lower it and people have more free time, which also counts toward your goal number."),
            lv("Equality", 0.0, 1.0, 0.6, -1.0, "How evenly what is made is shared. Lower it and officials are paid more, and in time they become a group with privileges."),
        ],
        Mode::Collapsed => vec![lv("Take", 0.05, 0.5, 0.2, 1.0, "Share the warband takes from the people who scavenge. Raise it and the hoard grows faster, but more people go short.")],
    }
}

/// The line each ruling power pushes up, and what it means.
pub fn line_name(mode: Mode) -> (&'static str, &'static str) {
    match mode {
        Mode::Tributary => ("Lords' estate", "What the treasury holds, plus the value left in the buildings and works you have raised."),
        Mode::Capitalist => ("Capital", "The tools and machines in your realm for each person, times 100. Money in the treasury does not count toward it."),
        Mode::Directorate => ("Output", "What your realm makes for each person, times 100. Money in the treasury does not count toward it."),
        Mode::Communal => ("Use-value", "What each person has to live on, raised by how much free time they have. Money in the treasury does not count toward it."),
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
    /// Tools a head the realm must have before it can be taken (item 25, 0.67): the forces of
    /// production open it, as they open laws (`laws::Law::tools`). 0 for always open.
    pub tools: f64,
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
                out.push(Decision { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], label: String::new(), cost: 0.0, cooldown: 10, effects: vec![], text: String::new(), tools: 0.0 });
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
                "tools" => d.tools = v.parse().expect("decisions.txt: tools"),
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
    /// The line at the first turn of the year: what this reign was handed. Its aims are multiples of it.
    pub first_line: Option<f64>,
    /// The year each of the three aims was reached.
    pub aims: [Option<i32>; 3],
    /// What the reign cost the ruled: every year adds the realm's hunger and unrest, every blow adds more.
    pub toll: f64,
    pub blows: u32,
    /// People this reign put under the councils' order abroad by war (item 206).
    pub freed: f64,
    /// The programme the ruling class took for this reign (`programme::programmes`), and what
    /// its aims count: years that closed quiet, the run of years with no blow, and the longest.
    /// None: none was taken. The reign is scored on the first, its line, and no rule is bent.
    pub programme: Option<usize>,
    pub quiet: u32,
    pub run: u32,
    pub unbroken: u32,
}

/// The three aims of a reign, as multiples of the line it was handed. Thesis: no victory screen,
/// the world has no end. Counter: then nothing says whether a reign went well, and "line goes up"
/// has no finish to reach for. Synthesis: each ruling class wants its own line higher, so each
/// reign is measured against what it inherited, and history keeps the tally on both sides.
/// The multiples are set from the bots (`AIMS=1 cargo run --release --example playtest all 48`):
/// the first is what a ruler who does nothing reaches in about half of worlds, the second what a
/// steward who also builds reaches in about two thirds, the third what a builder reaches in
/// about a quarter. (Since buildings, 0.12: a line that only governs no longer reaches the
/// second. Since jobs, 0.13, what is built also feeds offices and towns, and the line climbs a
/// tenth slower: the Directorate's third and the councils' second were moved to keep the odds.
/// Under the lords building is paid for out of the line itself, so theirs are unchanged.
/// Since capital's new base, 0.25.0, accumulation out of surplus lets a builder's line rise
/// twentyfold where it rose sixfold: capital's first and third were moved to keep the odds.
/// Since every realm's buildings are counted, 0.26.0, room no longer piles up unordered: the
/// Directorate's line, which had gained most from that, climbs half as fast for a ruler who
/// does nothing, and its three were moved to keep the odds.
/// Since capital's crises come from its contradictions, 0.27.0, a builder's line meets
/// capital's own crashes and peaks at a third to a half of what it did: capital's first and
/// third came back to about where they stood before 0.25.
/// Since a level of building costs three times what it did, 0.28.0, a builder's line climbs
/// slower under the councils (a quarter of builders reached 2.3 times, not 2.6): the councils'
/// second and third were moved to keep the odds, and the Directorate's and capital's nudged.
/// These were read over 144 worlds: over 48 a mean first reign wanders by ten years either
/// way, and capital's steward read 81 years where 144 worlds give 68.
/// Since the ruled organise as they are gathered and the union bonus tapers, 0.30.0, the
/// Directorate's builder climbs a little faster: its second and third were moved.)
/// The lords' line is their treasury, which every seat is handed at 100 and which a ruler may
/// spend to nothing in the first year: their aims are counted from that 100, not from year one.
pub fn aim_tiers(mode: Mode) -> [f64; 3] {
    // a game saved before the reign arc keeps the marks it was played for
    let arc = crate::balance::sheet().reign_arc >= 1.0;
    match mode {
        // (lords: reset at 0.36.0, when their crises began to come from the contradictions and an
        // idle lords' reign fell from 82 years at the median to 25: 5.75 and 8.0 before)
        // (reset with the reign arc, item 821, read over 144 worlds in the hands of the builder who
        // took The granary: 12.0 was reached by none, its upper quarter is 8.7)
        Mode::Tributary | Mode::Collapsed => [4.75, 7.6, if arc { 8.7 } else { 12.0 }],
        // (capital: reset at 0.57.0, item 304. Since Marx's general law, 0.53, and inherited laws,
        // 0.54, a builder's line climbs far less: 5.0 was reached by 31 builders in 100, 11.5 by
        // 17. Read over 144 worlds at 0.57: an idle line's median 1.35, a builder's third
        // percentile 1.65 and its upper quarter 5.9. 1.4, 5.0 and 11.5 before.)
        // (and with the reign arc: since credit, concentration and the second rebalance a builder's
        // line over 144 worlds has its median at 1.03, its upper quarter at 1.29, its tenth at 1.82,
        // and 1.35, 1.7 and 5.9 were reached by 21, 12 and 1 in 100)
        Mode::Capitalist => if arc { [1.05, 1.2, 1.5] } else { [1.35, 1.7, 5.9] },
        // (the Directorate, the same read: 2.55 by 12 builders in 100 and 3.35 by 6; median 1.6, upper quarter 2.04)
        Mode::Directorate => if arc { [1.2, 1.6, 2.05] } else { [1.2, 2.55, 3.35] },
        Mode::Communal => [1.06, 1.65, 2.3],
    }
}

/// The years over which a new hand's training wheels come off.
///
/// Thesis (0.11): the player arrives fresh and the world is already in motion, so a new ruler
/// buys time: five quiet years in which causes stand down, what would break waits, neighbours
/// hold off and few questions come; then everything resumes at once, and the page says so.
/// Counter (Raven, 1 Dec 2026): "I don't like the concept of the five quiet years being
/// announced to the player, and I don't want it to be a hard block on difficulty, it should be
/// a gradient, that gradually allows more undampened historical engine consequences as time
/// goes on. a hidden training wheels period, where good players can capitalize, and new
/// players can learn". A block teaches that nothing matters for five years and then that
/// everything does; and a wall the player is told about is a rule of the game, not a world.
/// Synthesis (0.43): exposure. From the day a new hand sits, a share of what the realm's own
/// history would do to it is let through, and the share grows every year until it is all of
/// it (`Sim::exposure`): the square of the way through `WHEEL_YEARS`, so the first years are
/// nearly as quiet as they were, nothing is ever wholly switched off, and there is no day on
/// which the world changes. Nothing on the page names it. Whatever the player does herself
/// (her levers, her buildings, her wars, her laws) acts at full strength from the first day:
/// that is where a good player gets ahead. Only the first seat of a game gets it; an order
/// overturned gets none.
pub const WHEEL_YEARS: i32 = 10;
/// The share of the trouble budget a new hand starts with (`Sim::budget`), rising to all of it.
pub const GRACE_BUDGET: f64 = 0.25;
/// How fast the wage and employment cycle turns under a new hand on its first day (see the
/// rotor in `produce`), rising to full speed.
pub const GRACE_ROTOR: f64 = 0.25;

pub const AIM_NAMES: [&str; 3] = ["a good reign", "a great reign", "an age of its own"];
/// What each side of the ledger is worth. The rulers' account: a point a year, the aims, works, laws, land.
pub const LEGACY_AIM: [f64; 3] = [15.0, 30.0, 60.0];
pub const LEGACY_WORK: f64 = 3.0;
pub const LEGACY_LAW: f64 = 4.0;
pub const LEGACY_REGION: f64 = 8.0;
/// Under the councils, a thousand more people fed than the reign was handed, and a thousand
/// freed abroad, each count what a fifth of a region does for the other orders (Raven's second
/// gate, item 206: "conquered land does not count in a commune's legacy; count the people it
/// feeds and frees"). Thesis: every ruling class counts its line in land. Counter: a commune
/// that counts provinces is a conquest with assemblies. Synthesis: what the councils answer
/// for is people, so a reign is credited with the people fed past what it was handed (its
/// people less those in want, wherever they came from) and with those it put under the
/// councils abroad, and not with the land.
pub const LEGACY_FED: f64 = 1.6;
/// The toll: a year at a quarter hungry and a quarter restless cancels the year's point.
pub const TOLL_YEAR: f64 = 2.0;
pub const TOLL_BLOW: f64 = 3.0;

impl Reign {
    pub fn open(mode: Mode, from: i32) -> Reign {
        Reign { mode, from, to: None, peak: 0.0, start: None, end: [0.0; 5], built: 0, laws: 0, wars: 0, spent: 0.0, first_line: None, aims: [None; 3], toll: 0.0, blows: 0, freed: 0.0, programme: None, quiet: 0, run: 0, unbroken: 0 }
    }

    /// The line each aim asks for.
    pub fn aim_targets(&self) -> Option<[f64; 3]> {
        let f = self.first_line.filter(|f| *f > 0.0)?;
        let t = aim_tiers(self.mode);
        Some([f * t[0], f * t[1], f * t[2]])
    }

    /// Years ruled so far, counted from the turns of the year this reign has seen.
    pub fn years(&self, now: i32) -> i32 {
        (self.to.unwrap_or(now) - self.from).max(0)
    }

    /// The rulers' side of the ledger.
    pub fn standing(&self, now: i32) -> f64 {
        let gained = self.start.map(|s| (self.end[0] - s[0]).max(0.0)).unwrap_or(0.0);
        let land = if self.mode == Mode::Communal {
            let fed = |x: &[f64; 5]| x[1] * (1.0 - x[3].clamp(0.0, 1.0));
            let more = self.start.map(|s| (fed(&self.end) - fed(&s)).max(0.0)).unwrap_or(0.0);
            LEGACY_FED * (more + self.freed) / 1000.0
        } else {
            LEGACY_REGION * gained
        };
        self.years(now) as f64
            + (0..3).filter(|&k| self.aims[k].is_some()).map(|k| LEGACY_AIM[k]).sum::<f64>()
            + LEGACY_WORK * self.built as f64
            + LEGACY_LAW * self.laws as f64
            + land
    }

    /// What history makes of the reign: the rulers' account less the toll on the ruled.
    pub fn legacy(&self, now: i32) -> f64 {
        self.standing(now) - self.toll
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
    /// What this ruling class has put into buildings and works and still has standing: every
    /// payment under the works heading, less `ESTATE_WEAR` a year. The lords count it in
    /// their line beside the granary.
    pub estate: f64,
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
    /// The realm's construction queue: building levels on order, first come first built.
    pub sites: Vec<crate::plant::Site>,
    /// Building levels raised since the seat was taken, and the last one (region, good).
    pub raised: u32,
    pub last_raised: Option<(usize, usize)>,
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
    /// The customs step on each good (`customs.rs`, item 715): none where she has not set it,
    /// and the law's own full duty stands.
    pub customs: [Option<i8>; crate::goods::N],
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
    /// Those of the laws in force that came by decree, with no bill carried. A decree binds and
    /// angers like any law, but its yearly echo breaks nothing further (see `standing_laws`).
    pub decreed: Vec<usize>,
    /// Laws found on the books when the seat was taken (0.54): carried by the realm's last
    /// rulers, they go on acting on material things only, as they did abroad (`laws::material`).
    pub inherited: Vec<usize>,
    /// The classes' movements over named laws (item 305, slice 2): to see a law made, or to
    /// keep one the table threatens.
    pub leagues: Vec<crate::laws::League>,
    /// The classes taken into the governing bloc beside the order's ruling class (item 305,
    /// slice 3), and the year the bloc last changed.
    pub bloc: Vec<crate::society::ClassKind>,
    pub bloc_since: i32,
    /// Laws promised to the causes that want them, and the year the promise falls due (item 245).
    pub promised: Vec<(usize, i32)>,
    /// Classes that were promised a law and did not get it, and the year they stop holding it against the realm.
    pub broken: Vec<(crate::society::ClassKind, i32)>,
    /// Buy-outs she made: the owner kind bought out, the year, and whether at the cheap price
    /// (item 304: the owners remember it, `Sim::approval`).
    pub taken_from: Vec<(usize, i32, bool)>,
    /// Years of war the realm still carries: one for each year at war, shed at half that pace
    /// in peace. The rally to the flag only comes to a rested people.
    pub weary: f64,
    /// The war whose front has turned against her rulers (W6), until she answers it.
    pub turned: bool,
    /// Realms a peace was made with, and the first year war may be declared on them again.
    pub truce: BTreeMap<usize, i32>,
    /// The state's hand on each good, from a hard levy (-2) through leaving it alone (0) to a
    /// heavy subsidy (+2). See `goods::TAKE` and `goods::SUBSIDY`.
    pub hand: [i8; crate::goods::N],
    /// The production method the realm's buildings work by, one for each building (item 228):
    /// 0 by hand, 1 with tools, 2 powered. Under capital it governs only the realm's own levels.
    pub method: [u8; crate::goods::N],
    /// A province in revolt, waiting on your answer (see the `rising` dilemma).
    pub rising: Option<crate::dilemmas::Rising>,
    /// The order of the seat itself about to fall, waiting on your answer (the `last_*` dilemmas, item 820).
    pub last_act: Option<crate::dilemmas::Rising>,
    /// What the next reign inherits after a last act: (treasury, how hard the blow lands).
    pub handover: Option<(f64, f64)>,
    /// The treasury's book for the year so far, by heading (see `BOOK`). Gains are positive.
    pub book: [f64; BOOK.len()],
    /// The book of the last full year.
    pub booked: [f64; BOOK.len()],
    /// How far the realm is still reeling from what has landed on it (0..1), and the years
    /// since anything did. See `Sim::budget`.
    pub reeling: f64,
    /// Of `earned`, what the realm's own buildings drew this year (item 326).
    pub drew: f64,
    /// Years a new hand's training wheels still have to run (see `WHEEL_YEARS`).
    pub grace: i32,
    pub calm: i32,
    /// Years the treasury's credit stays shut after a default, and how often it defaulted
    /// (item 303, `debt.rs`).
    pub shut: i32,
    pub defaults: u32,
}

/// The headings of the treasury's book, in the order the page lists them.
pub const BOOK: [&str; 13] = ["the realm's take", "tariffs", "stores sold", "works", "acts", "politics", "war", "levies on goods", "subsidies", "claimed from the hoard", "dividends", "interest and default", "foreign trade"];
/// What a year takes off the worth of buildings and works in a lord's reckoning.
pub const ESTATE_WEAR: f64 = 0.03;
pub const B_TAKE: usize = 0;
pub const B_TARIFF: usize = 1;
pub const B_STORES: usize = 2;
pub const B_WORKS: usize = 3;
pub const B_ACTS: usize = 4;
pub const B_POLITICS: usize = 5;
pub const B_WAR: usize = 6;
pub const B_LEVY: usize = 7;
pub const B_SUBSIDY: usize = 8;
pub const B_LEAK: usize = 9;
/// What the realm's own buildings drew under capital (item 326).
pub const B_DIV: usize = 10;
/// Interest paid on the realm's debt, and what a default wrote off (item 303, `debt.rs`).
pub const B_DEBT: usize = 11;
/// What the state's own merchants and works made on foreign trade: the carrying, where that is
/// the state's alone (item 719, `carriers.rs`), and what the realm's own works were paid over
/// the price (item 717, `standing.rs`).
pub const B_CARRY: usize = 12;

impl Seat {
    /// Pay from the treasury and enter it in the book.
    pub fn spend(&mut self, heading: usize, amount: f64) {
        // (a programme that eases works: the treasury pays less for the same stone, item 821)
        let eased = heading == B_WORKS && !self.over && self.reigns.last().and_then(|r| r.bent()).map(|p| p.ease == crate::programme::Ease::Works).unwrap_or(false);
        let paid = if eased { amount * crate::balance::sheet().prog_works } else { amount };
        self.treasury -= paid;
        self.book[heading] -= paid;
        if heading == B_WORKS {
            self.estate += amount;
        }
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

/// How organised a ruling class is once its order has stood a generation: the median over
/// sixteen worlds of 300 years, orders 25 years old or older (the engine thread's probe,
/// `examples/settled`, 2026-12-01). A seat opens with its rulers at least this organised.
/// Thesis: a seat is taken as the world left it. Counter: a young world's lords stand at 0.1
/// to 0.4, and a new hand who eases the villages (which organise to 0.4 to 0.9 in ten years)
/// is thrown out at the first crisis for a weakness no ruler in a settled realm has; the game
/// starts in media res by Raven's rule. Synthesis: the realm she takes is a settled one.
pub fn settled(mode: Mode) -> f64 {
    match mode {
        Mode::Tributary => 0.80,
        Mode::Capitalist | Mode::Directorate => 0.72,
        Mode::Communal => 0.89,
        _ => 0.0,
    }
}

impl Sim {
    /// Set the state's hand on good `g`: -2 a hard levy, -1 a levy, 0 leave it, 1 a subsidy,
    /// 2 a heavy subsidy.
    pub fn set_hand(&mut self, g: usize, level: i32) -> bool {
        match self.seat.as_mut() {
            Some(s) if !s.over && g < crate::goods::N && (-2..=2).contains(&level) => {
                s.hand[g] = level as i8;
                true
            }
            _ => false,
        }
    }

    /// Set the production method of one building across the realm (item 228): 0 by hand, 1
    /// with tools, 2 powered.
    pub fn set_method(&mut self, g: usize, m: i32) -> bool {
        match self.seat.as_mut() {
            Some(s) if !s.over && g < crate::goods::N && (0..=2).contains(&m) => {
                s.method[g] = m as u8;
                true
            }
            _ => false,
        }
    }

    /// Take the seat of power in a region.
    pub fn take_seat(&mut self, region: usize, year: i32) {
        let mode = self.regions[region].mode;
        self.seat = Some(Seat {
            region,
            levers: levers(mode).iter().map(|l| l.default).collect(),
            orders: levers(mode).iter().map(|l| l.default).collect(),
            treasury: 100.0,
            estate: 0.0,
            line: vec![],
            reigns: vec![Reign::open(mode, year)],
            queued: vec![],
            last_used: BTreeMap::new(),
            free_time: 0.0,
            use_value: 1.0,
            acc: (0.0, 0.0, 0.0),
            carry_on: true,
            over: false,
            weary: 0.0,
            turned: false,
            truce: BTreeMap::new(),
            hand: [0; crate::goods::N],
            // (a new seat finds the methods its predecessors worked by)
            method: [crate::plant::method_habit(mode, false); crate::goods::N],
            rising: None,
            last_act: None,
            handover: None,
            book: [0.0; BOOK.len()],
            booked: [0.0; BOOK.len()],
            reeling: 0.0,
            drew: 0.0,
            grace: WHEEL_YEARS,
            calm: 0,
            shut: 0,
            defaults: 0,
            sites: vec![],
            raised: 0,
            last_raised: None,
            pending: None,
            last_dilemma: year,
            dilemma_used: BTreeMap::new(),
            standing: BTreeMap::new(),
            stand_years: crate::dilemmas::STANDS,
            border: BTreeMap::new(),
            customs: [None; crate::goods::N],
            earned: 0.0,
            rate: 0.0,
            paid: 0.0,
            acted: BTreeMap::new(),
            linger: vec![],
            bill: None,
            enacted: vec![],
            decreed: vec![],
            inherited: vec![],
            leagues: vec![],
            bloc: vec![],
            bloc_since: -99,
            promised: vec![],
            broken: vec![],
            taken_from: vec![],
        });
        self.count_plant();
        // the world is in motion: what the last ruler had on order is hers to finish or strike
        let p = self.regions[region].polity;
        // and the laws its rulers carried are on her books (item 305 slice 4); a bill they had
        // on the table dies with their hand
        let inherited: Vec<usize> = std::mem::take(&mut self.polities[p].purse.enacted).into_iter().filter(|&l| crate::laws::laws()[l].modes.contains(&mode) && crate::laws::inherit_on()).collect();
        self.polities[p].purse.bill = None;
        if let Some(s) = self.seat.as_mut() {
            // (and the duties that came with their trade law: item 715)
            if crate::customs::on() && inherited.iter().any(|&l| matches!(crate::laws::laws()[l].trade, Some(1) | Some(3))) {
                s.customs = self.polities[p].purse.customs.map(Some);
            }
            s.enacted = inherited.clone();
            s.inherited = inherited;
        }
        let handed = std::mem::take(&mut self.polities[p].purse.sites);
        if let Some(s) = self.seat.as_mut() {
            s.sites = handed;
        }
        let realm = self.realm();
        if let Some(s) = self.seat.as_mut() {
            s.sites.retain(|x| realm.contains(&x.region));
        }
        // The world is in media res: the ruling class a new hand finds has held its seat for
        // a generation, and is organised as one that has (see `SETTLED`).
        let settled = settled(mode);
        for j in self.realm() {
            let r = &mut self.regions[j];
            if r.mode == mode {
                if let Some(c) = r.ruling() {
                    r.classes[c].org = r.classes[c].org.max(settled);
                }
            }
        }
        // and so do its enemies: a war the last ruler was fighting ends with nothing changing
        // hands and a truce, and the truces he had signed are hers (0.33: other rulers' wars
        // stand for years now, so a seat can be taken in the middle of one)
        self.new_hand_peace(p, year);
        // people wait to see what the new hand will do: every cause in the realm stands down
        let realm = self.realm();
        for c in self.causes.iter_mut().filter(|c| realm.contains(&c.region)) {
            c.rung = 0;
            c.on_rung = 0;
            c.strength *= 0.6;
        }
        // (item 272) the seat is the realm's capital from now on, and the realm is named for
        // its order there at once: a seat taken in a councils' province of a Directorate was
        // still 'Directorate Suya' until the year turned
        self.tidy_polities();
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
        // (the discount rate is a Central bank's to set: under any other bank law it rests)
        if d.name == DISCOUNT && crate::debt::bank_of(&s.enacted) != Some(2) {
            return Some((d.default, d.default, None, None));
        }
        for &l in &s.enacted {
            for b in &crate::laws::laws()[l].binds {
                if b.lever != d.name {
                    continue;
                }
                if b.max && b.value < hi {
                    hi = b.value.max(lo);
                    law_hi = Some(l);
                } else if !b.max {
                    // (item 1007) a law found on the books keeps the lever from going lower than it
                    // stands, and climbs with it to the law's own floor. It does not drag it there:
                    // rulers nobody plays are not held to a law's floors (`rulers::floors_on`), so the
                    // realm jumped to a floor it had never kept in the year a seat was taken.
                    let dragged = crate::balance::sheet().inherited_floors >= 1.0 || !s.inherited.contains(&l);
                    let floor = if dragged { b.value } else { b.value.min(s.levers.get(k).copied().unwrap_or(d.default)) };
                    if floor > lo {
                        lo = floor.min(hi);
                        law_lo = Some(l);
                    }
                }
            }
        }
        // (the reign's programme holds one lever at its usual step, item 821)
        if let Some(pg) = s.reigns.last().filter(|_| !s.over).and_then(|r| r.bent()) {
            if pg.bind.0 == d.name {
                if pg.bind.1 {
                    hi = hi.min(d.default).max(lo);
                } else {
                    lo = lo.max(d.default).min(hi);
                }
            }
        }
        Some((lo, hi, law_lo, law_hi))
    }

    /// Who stands in the way of moving lever `k` up (or down), and how hard: (who, drag 0..1).
    /// A turn that bears on the ruled is dragged by how organised and clear they are; a turn
    /// that eases them is dragged by how organised their rulers are, in the capital
    /// (`class_weights`). Bills are fought by clout across the realm (`clout`, 0.50); levers
    /// come to it with the bloc (item 305, slice 3).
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
        // (a seat taken before a lever was added holds the new lever at its rest)
        if let Some(s) = self.seat.as_mut() {
            let defs = levers(s.mode());
            for d in defs.iter().skip(s.levers.len()) {
                s.levers.push(d.default);
            }
            for d in defs.iter().skip(s.orders.len()) {
                s.orders.push(d.default);
            }
        }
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

    /// Decisions of the player's order: (index, cost, years until available). A wait of -1
    /// means the forces of production have not opened it yet (`decision_open_here`).
    pub fn open_decisions(&self, year: i32) -> Vec<(usize, f64, i32)> {
        let Some(seat) = &self.seat else { return vec![] };
        let mode = self.regions[seat.region].mode;
        decisions()
            .iter()
            .enumerate()
            .filter(|(_, d)| d.modes.contains(&mode))
            .map(|(i, d)| {
                let wait = if !self.decision_open_here(i) { -1 } else { seat.last_used.get(&i).map(|&y| (y + d.cooldown - year).max(0)).unwrap_or(0) };
                (i, d.cost, wait)
            })
            .collect()
    }

    /// Whether the player's realm has the tools a head decision `d` needs (item 25).
    pub fn decision_open_here(&self, d: usize) -> bool {
        let need = decisions()[d].tools;
        need <= 0.0 || self.seat.as_ref().map_or(true, |s| self.tools_a_head(self.regions[s.region].polity) >= need)
    }

    /// Queue a decision for this year. Returns false if it cannot be taken now.
    pub fn decide(&mut self, d: usize, year: i32) -> bool {
        let ok = self.open_decisions(year).iter().any(|&(i, cost, wait)| i == d && wait == 0 && self.seat.as_ref().map(|s| s.funds() >= cost).unwrap_or(false));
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

    /// What the realm's own buildings drew under capital this year, to the treasury by the
    /// same road as the take (paid by the day at last year's pace), and booked apart.
    pub(crate) fn seat_dividend(&mut self, drew: f64) {
        if drew <= 0.0 {
            return;
        }
        let base = self.seat.as_ref().map(|s| self.regions[s.region].output).unwrap_or(1.0);
        if let Some(s) = self.seat.as_mut() {
            let x = 1000.0 * drew / base.max(1.0);
            s.earned += x;
            s.drew += x;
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
            s.book[B_TAKE] += s.earned - s.drew;
            s.book[B_DIV] += s.drew;
            s.drew = 0.0;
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
        self.promises_year(year);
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
            if seat.funds() < def.cost {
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

    /// Is the player's seat still on its training wheels (`WHEEL_YEARS`)?
    pub fn in_grace(&self) -> bool {
        self.seat.as_ref().map(|s| !s.over && s.grace > 0).unwrap_or(false)
    }

    /// Is region `i` under a ruler still on its training wheels?
    pub fn new_hand(&self, i: usize) -> bool {
        self.in_grace() && self.ruled(i)
    }

    /// The share of what the realm's own history would do to the player's seat that is let
    /// through this year, 0 to 1 (`WHEEL_YEARS`): the square of how far through the years the
    /// seat is, read at mid-year. 0.0025 in the first year, a fifth in the fifth, 0.9 in the
    /// tenth, all of it after. 1 where nobody is seated.
    pub fn exposure(&self) -> f64 {
        match self.seat.as_ref() {
            Some(s) if !s.over && s.grace > 0 => {
                let t = ((WHEEL_YEARS - s.grace) as f64 + 0.5) / WHEEL_YEARS as f64;
                (t * t).clamp(0.0, 1.0)
            }
            _ => 1.0,
        }
    }

    /// `exposure` for region `i`: 1 anywhere the player does not rule.
    pub fn exposed(&self, i: usize) -> f64 {
        if self.ruled(i) { self.exposure() } else { 1.0 }
    }


    /// The player's realm has been conquered to its last region. The world goes on without a seat.
    pub fn fall(&mut self, year: i32, realm: &str, by: &str) {
        self.fall_how(year, realm, by, false)
    }

    /// The same, saying whether the realm was taken at the front or gave in (see `Sim::give_in`).
    pub fn fall_how(&mut self, year: i32, realm: &str, by: &str, gave_in: bool) {
        let Some(s) = self.seat.as_mut().filter(|s| !s.over) else { return };
        s.over = true;
        s.pending = None;
        s.rising = None;
        s.last_act = None;
        s.queued.clear();
        s.bill = None;
        let from = s.reigns.first().map(|r| r.from).unwrap_or(year);
        if let Some(last) = s.reigns.last_mut() {
            last.to = Some(year);
        }
        let i = s.region;
        let how = if gave_in { "could carry its war no longer, and gave in to the" } else { "was conquered by the" };
        let text = format!("Year {}: Your realm is gone. The {} {} {}, {} years after you took the seat.", year, realm, how, by, (year - from).max(0));
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
    }

    /// The line by the year's reckoning, for `mode`, over `realm` of `pop` people; `acc` is the
    /// communes' (months, free time, use-value) summed over the year.
    fn line_value(&self, mode: Mode, realm: &[usize], pop: f64, acc: (f64, f64, f64)) -> f64 {
        let seat = self.seat.as_ref().unwrap();
        match mode {
            // Thesis: the lords count what their halls hold. Counter-case: then every mill and
            // road is a loss on the day it is paid for, and the reign that does nothing scores
            // best. Synthesis: a lord counts his estate, the granary and what was raised from it.
            Mode::Tributary | Mode::Collapsed => seat.treasury + seat.estate,
            Mode::Capitalist => {
                realm
                    .iter()
                    .map(|&j| self.regions[j].tools * self.regions[j].pop)
                    .sum::<f64>()
                    / pop
                    * 100.0
            }
            Mode::Directorate => {
                realm.iter().map(|&j| self.regions[j].output).sum::<f64>() / pop * 100.0
            }
            Mode::Communal => {
                let (ft, uv) = if acc.0 > 0.0 {
                    (acc.1 / acc.0, acc.2 / acc.0)
                } else {
                    (0.0, 1.0)
                };
                // (This was capped at three bread-baskets a head, which a mature commune passes: its line then lay flat whatever was done.)
                uv * (1.0 + ft * 2.0) * 100.0
            }
        }
    }
    /// The line as it stands today, read before the year closes (items 452 and 453: a graph
    /// being watched moves by the month). Thesis: the line is reckoned when the year turns.
    /// Counter: a graph that moves once a year shows nothing while it is watched. Synthesis: the
    /// same reckoning, on today's figures; the communes' months so far, or last year's before
    /// the first month is in. A reading only: nothing in the world changes by it.
    pub fn line_now(&self) -> Option<f64> {
        let seat = self.seat.as_ref().filter(|s| !s.over)?;
        let realm = self.realm();
        let pop: f64 = realm
            .iter()
            .map(|&j| self.regions[j].pop)
            .sum::<f64>()
            .max(1.0);
        let acc = if seat.acc.0 > 0.0 {
            seat.acc
        } else {
            (1.0, seat.free_time, seat.use_value)
        };
        Some(self.line_value(self.regions[seat.region].mode, &realm, pop, acc))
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
                "Year {}: Your reign as {} in {} ended after {} years. At its best your goal number, {}, stood at {}. {} now rule{}.",
                year,
                ruler_name(ruled),
                r.name,
                year - seat.reigns.last().map(|x| x.from).unwrap_or(0),
                line.to_lowercase(),
                grouped(peak),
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
                // (820) a last act decides what the next order is handed
                let (purse, blow) = seat.handover.take().unwrap_or((100.0, 1.0));
                seat.treasury = purse;
                seat.estate = 0.0;
                seat.pending = None;
                seat.rising = None;
                seat.last_act = None;
                seat.standing.clear();
                seat.linger.clear();
                seat.bill = None;
                seat.enacted.clear();
                seat.decreed.clear();
                seat.inherited.clear();
                // an order overturned is the heaviest blow there is
                seat.reeling = blow;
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
        // Stone wears slower than grain rots.
        if let Some(s) = self.seat.as_mut() {
            s.estate *= 1.0 - ESTATE_WEAR;
        }
        let realm = self.realm();
        let pop: f64 = realm.iter().map(|&j| self.regions[j].pop).sum::<f64>().max(1.0);
        // where the realm stands this year, for the reign's own record
        let avg = |f: &dyn Fn(&crate::history::Region) -> f64| realm.iter().map(|&j| f(&self.regions[j]) * self.regions[j].pop).sum::<f64>() / pop;
        let stand = [realm.len() as f64, pop, avg(&|r| r.tools), avg(&|r| r.deprivation), avg(&|r| r.unrest)];
        let before = self.seat.as_ref().and_then(|s| s.reigns.last()).filter(|r| r.start.is_some()).map(|r| r.end[0]).unwrap_or(stand[0]);
        let blows = self.reckon_blows(year, before, stand[0]);
        if let Some(r) = self.seat.as_mut().and_then(|s| s.reigns.last_mut()) {
            r.start.get_or_insert(stand);
            r.end = stand;
            r.blows += blows;
            let b = crate::balance::sheet();
            if stand[3] < b.prog_quiet_want && stand[4] < b.prog_quiet_unrest {
                r.quiet += 1;
            }
            r.run = if blows > 0 { 0 } else { r.run + 1 };
            r.unbroken = r.unbroken.max(r.run);
            // as with reeling, no more than two blows count in a year: a slump that takes five provinces is one slump
            r.toll += TOLL_YEAR * (stand[3] + stand[4]) + TOLL_BLOW * blows.min(2) as f64;
        }
        let acc = self.seat.as_ref().unwrap().acc;
        let value = self.line_value(mode, &realm, pop, acc);
        let seat = self.seat.as_mut().unwrap();
        seat.grace = (seat.grace - 1).max(0);
        if acc.0 > 0.0 {
            seat.free_time = acc.1 / acc.0;
            seat.use_value = acc.2 / acc.0;
        }
        seat.acc = (0.0, 0.0, 0.0);
        seat.line.push((year, value));
        let mut reached = vec![];
        if let Some(last) = seat.reigns.last_mut() {
            last.peak = last.peak.max(value);
            last.first_line.get_or_insert(if matches!(mode, Mode::Tributary | Mode::Collapsed) { 100.0 } else { value });
            for k in 0..3 {
                if last.aims[k].is_none() && year > last.from + 1 && last.aim_met(k, value) {
                    last.aims[k] = Some(year);
                    reached.push((k, last.aim_progress(k, value).map(|x| x.1).unwrap_or(0.0)));
                }
            }
        }
        // only the highest aim reached this year is written down
        if let Some(&(k, t)) = reached.last() {
            let (line, _) = line_name(mode);
            let aim = self.seat.as_ref().and_then(|s| s.reigns.last()).map(|r| r.programme_def().aims[k]).unwrap_or(crate::programme::Aim::Line(k));
            let text = format!("Year {}: {}. History will call this {} for {}.", year, crate::programme::aim_words(aim, line, t), AIM_NAMES[k], ruler_name(mode));
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
        }
        self.raise_dilemma(year);
    }
}

/// A figure as the page writes it: whole, with its thousands marked off.
pub(crate) fn grouped(x: f64) -> String {
    let n = format!("{:.0}", x.max(0.0));
    let first = n.len() % 3;
    n.char_indices().fold(String::new(), |mut s, (k, c)| {
        if k > 0 && k % 3 == first {
            s.push(',');
        }
        s.push(c);
        s
    })
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}
