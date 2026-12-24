//! Programmes (item 821, approved by Ghosthermes on 2026-12-23).
//!
//! Thesis: a reign is measured by its line against what it was handed, three thresholds of one
//! figure. Counter (the director's play of 23 Dec): the thresholds were hidden in a tooltip,
//! and squeezing to collapse reached them fastest ("the Years of Plenty" at 75% unrest); a
//! ruling class does not want one thing. Synthesis: on taking the seat the ruling class takes
//! one of three programmes, as Crusader Kings 3 offers a lifestyle. A programme sets the reign's
//! three aims and bends one rule while it lasts: one easing, one lever bound at its usual
//! step. The first programme of each order is the line with the old multiples
//! (`player::aim_tiers`). An accession left unanswered takes none: the reign is scored on the
//! line as it always was, and no rule is bent, so a hand that never chooses, a bot and an old
//! save play the game as it was. One in, one deepened: the hidden thresholds go out as programmes
//! come in.
//!
//! Each order has one programme that builds its line, one that settles with the ruled and one
//! that holds or extends the realm. The councils' three are their three troubles: scarcity, the
//! caste, encirclement.
use crate::player::{aim_tiers, grouped, Reign};
use crate::society::Mode;

/// What an aim counts. Every kind is a figure a reign already keeps.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Aim {
    /// The order's line at this multiple of what the reign was handed, in a year that closes
    /// with unrest under `prog_line_unrest`.
    Line(usize),
    /// Laws enacted under this reign.
    Laws(u32),
    /// Years that closed quiet (`prog_quiet_want`, `prog_quiet_unrest`).
    Quiet(u32),
    /// Regions gained over what the reign was handed.
    Land(u32),
    /// The realm's people at this multiple of what the reign was handed.
    People(f64),
    /// The longest run of years on which no blow landed.
    NoBlow(u32),
    /// Under the councils: people fed past what the reign was handed, and people freed abroad.
    Fed(f64),
}

/// What a programme eases.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Ease {
    /// The treasury pays `prog_works` of the price of works and building.
    Works,
    /// A bill that is moving forward moves `prog_bills` times as fast.
    Bills,
    /// `1 - prog_crisis` of the crises that would land on the realm pass it by, and are spent.
    Crisis,
}

#[derive(Clone, Copy, Debug)]
pub struct Programme {
    pub name: &'static str,
    /// What the ruling class says it is for, one line.
    pub says: &'static str,
    pub aims: [Aim; 3],
    pub ease: Ease,
    /// The lever held at its usual step, and whether that step is its ceiling (else its floor).
    pub bind: (&'static str, bool),
}

const LINE: [Aim; 3] = [Aim::Line(0), Aim::Line(1), Aim::Line(2)];
// The marks other than the line's are set from what bot rulers count in a first reign
// (`PROGSTAT=1 BOTS=Idle,Steward,Reform,Conqueror cargo run --release --example playtest all 16`,
// 23 Dec 2026), by the rule the line's multiples were set by: the first within reach of most
// rulers who play that way, the third of about a quarter. Quiet years come to the lords nearly
// every year (an idle lord's median 71 in a reign of 74) and to capital and the Directorate
// hardly ever (medians 1 to 5), so each order counts them on its own scale. A reforming council
// feeds or frees 13,000 at the median; a steward's 3,000.

const LORDS: [Programme; 3] = [
    Programme { name: "The granary", says: "Fill the halls and raise stone from them.", aims: LINE, ease: Ease::Works, bind: ("Relief", true) },
    Programme { name: "The charter", says: "Rule by law and keep the villages quiet.", aims: [Aim::Quiet(30), Aim::Laws(2), Aim::People(1.25)], ease: Ease::Bills, bind: ("Tribute", true) },
    Programme { name: "The sword", says: "Take land and hold it.", aims: [Aim::Land(1), Aim::Land(2), Aim::Land(3)], ease: Ease::Crisis, bind: ("Retainers", false) },
];
const CAPITAL: [Programme; 3] = [
    Programme { name: "The works", says: "Accumulate.", aims: LINE, ease: Ease::Works, bind: ("Reinvestment", false) },
    Programme { name: "The settlement", says: "Buy the peace with law.", aims: [Aim::Quiet(5), Aim::Laws(2), Aim::Quiet(15)], ease: Ease::Bills, bind: ("Security", true) },
    Programme { name: "The flag", says: "Land, hands and buyers abroad.", aims: [Aim::Land(1), Aim::People(1.15), Aim::Land(3)], ease: Ease::Crisis, bind: ("Security", false) },
];
const DIRECTORATE: [Programme; 3] = [
    Programme { name: "The plan", says: "Output, by the plan.", aims: LINE, ease: Ease::Works, bind: ("Investment", false) },
    Programme { name: "The thaw", says: "Loosen the grip by decree and keep the hostels quiet.", aims: [Aim::Laws(2), Aim::Laws(4), Aim::Quiet(5)], ease: Ease::Bills, bind: ("Quotas", true) },
    Programme { name: "The bureaus", says: "Nothing moves that the bureaus have not seen.", aims: [Aim::NoBlow(20), Aim::Land(1), Aim::NoBlow(45)], ease: Ease::Crisis, bind: ("Security", false) },
];
const COUNCILS: [Programme; 3] = [
    Programme { name: "The commons", says: "Against scarcity: more to live on, more time to live.", aims: LINE, ease: Ease::Works, bind: ("Plan investment", false) },
    Programme { name: "The assemblies", says: "Against the caste: the assemblies decide.", aims: [Aim::Laws(2), Aim::Quiet(15), Aim::Quiet(40)], ease: Ease::Bills, bind: ("Equality", false) },
    Programme { name: "The International", says: "Against encirclement: feed more and free more.", aims: [Aim::Fed(3000.0), Aim::Fed(8000.0), Aim::Fed(20000.0)], ease: Ease::Crisis, bind: ("Working hours", false) },
];

/// The three programmes an order offers. The first is its line, and the default.
pub fn programmes(mode: Mode) -> &'static [Programme; 3] {
    match mode {
        Mode::Tributary | Mode::Collapsed => &LORDS,
        Mode::Capitalist => &CAPITAL,
        Mode::Directorate => &DIRECTORATE,
        Mode::Communal => &COUNCILS,
    }
}

impl Reign {
    pub fn programme_def(&self) -> &'static Programme {
        &programmes(self.mode)[self.programme.unwrap_or(0).min(2)]
    }

    /// The programme whose easing and bind are in force: only one that was taken.
    pub fn bent(&self) -> Option<&'static Programme> {
        self.programme.map(|_| self.programme_def())
    }

    /// People fed past what the reign was handed, and freed abroad (as `standing` counts them).
    pub fn fed_more(&self) -> f64 {
        let fed = |x: &[f64; 5]| x[1] * (1.0 - x[3].clamp(0.0, 1.0));
        self.start.map(|s| (fed(&self.end) - fed(&s)).max(0.0)).unwrap_or(0.0) + self.freed
    }

    /// Where aim `k` stands and what it asks: (now, asked). `line` is the order's line this
    /// year. None while the reign's first year has not turned.
    pub fn aim_progress(&self, k: usize, line: f64) -> Option<(f64, f64)> {
        let start = self.start?;
        Some(match self.programme_def().aims[k] {
            Aim::Line(t) => (line, self.first_line.filter(|f| *f > 0.0)? * aim_tiers(self.mode)[t]),
            Aim::Laws(n) => (self.laws as f64, n as f64),
            Aim::Quiet(n) => (self.quiet as f64, n as f64),
            Aim::Land(n) => ((self.end[0] - start[0]).max(0.0), n as f64),
            Aim::People(x) => (self.end[1], start[1] * x),
            Aim::NoBlow(n) => (self.unbroken.max(self.run) as f64, n as f64),
            Aim::Fed(x) => (self.fed_more(), x),
        })
    }

    /// Is aim `k` met this year? A line aim does not count in a year that closes in unrest.
    pub fn aim_met(&self, k: usize, line: f64) -> bool {
        let Some((now, asked)) = self.aim_progress(k, line) else { return false };
        let calm = !matches!(self.programme_def().aims[k], Aim::Line(_)) || self.end[4] < crate::balance::sheet().prog_line_unrest;
        calm && now >= asked
    }
}

/// What reaching an aim is written down as.
pub fn aim_words(aim: Aim, line: &str, asked: f64) -> String {
    match aim {
        Aim::Line(_) => format!("{} reached {}", line, grouped(asked)),
        Aim::Laws(n) => format!("{} laws were enacted", n),
        Aim::Quiet(n) => format!("{} years closed quiet", n),
        Aim::Land(1) => "A region was gained".to_string(),
        Aim::Land(n) => format!("{} regions were gained", n),
        Aim::People(_) => format!("The realm's people passed {}", grouped(asked)),
        Aim::NoBlow(n) => format!("{} years ran with no blow", n),
        Aim::Fed(x) => format!("{} more were fed or freed", grouped(x)),
    }
}

impl crate::history::Sim {
    /// The programme taken for the reign now on the seat, if one was.
    pub fn programme(&self) -> Option<&'static Programme> {
        self.seat.as_ref().filter(|s| !s.over).and_then(|s| s.reigns.last()).and_then(|r| r.bent())
    }

    /// May the reign still take its programme in `year`? Through its first two years: no aim is
    /// counted before the second has turned (`seat_year`).
    pub fn programme_open(&self, year: i32) -> bool {
        self.seat.as_ref().filter(|s| !s.over).and_then(|s| s.reigns.last()).map(|r| year <= r.from + 1).unwrap_or(false)
    }

    /// The ruling class takes programme `k` for the reign.
    pub fn choose_programme(&mut self, k: usize, year: i32) -> bool {
        if k > 2 || !self.programme_open(year) {
            return false;
        }
        self.seat.as_mut().unwrap().reigns.last_mut().unwrap().programme = Some(k);
        true
    }

    /// Is this easing in force on the player's realm?
    pub fn eased(&self, ease: Ease) -> bool {
        self.programme().map(|p| p.ease == ease).unwrap_or(false)
    }
}
