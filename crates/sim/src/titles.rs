//! What a realm calls itself (item 1146).
//!
//! Thesis (to 0.206): a realm is named for its order, one word each ("Combine Veeth"). Counter
//! (Ghosthermes, 27 Dec 2026): that is what the order is from outside. A realm has a name of its own,
//! and realms of one order need not share it. Synthesis: every order has offices and ideals to
//! be named for. A realm run from above takes an office ("Planning Commission of Yotiok"); one
//! whose people hold its creed takes an ideal ("Workers' State of Yotiok"). It keeps its
//! name until its order changes or the way it is run clearly does. The outside name (capitalists,
//! state capitalists) is the page's, in the order's colour. Names move no figure.
use crate::history::{Region, Sim};
use crate::society::Mode;

/// For each order, in `Mode::index`'s order: offices, then ideals. No title stands twice, since
/// the page reads a realm's order from its title.
pub const TITLES: [[[&str; 3]; 2]; 5] = [
    [["Royal Court", "Crown Council", "High Seat"], ["Loyal Estates", "Sworn Houses", "Ancient Realm"]],
    [["Chamber of Commerce", "Board of Trade", "Joint-Stock Company"], ["Free Enterprise", "Open Market", "Liberal Union"]],
    [["Congress of Councils", "Delegates' Assembly", "Council Federation"], ["Associated Producers", "Free Commune", "Working People"]],
    [["Planning Commission", "Central Bureau", "Directorate"], ["People's Directorate", "Workers' State", "National Vanguard"]],
    [["Armed Camp", "Salvage Crew", "Warband"], ["Free Company", "Last Survivors", "Masterless Folk"]],
];

/// How far past the middle a realm's rule must move before it renames itself.
const CLEARLY: f64 = 0.05;

/// The order a realm's name stands for, and whether the name is an office (0) or an ideal (1).
pub fn read(name: &str) -> Option<(Mode, usize, &'static str)> {
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate, Mode::Collapsed] {
        for (side, set) in TITLES[mode.index()].iter().enumerate() {
            for t in set {
                if name.strip_prefix(t).is_some_and(|rest| rest.starts_with(" of ")) {
                    return Some((mode, side, t));
                }
            }
        }
    }
    None
}

fn pick(mode: Mode, side: usize, word: &str) -> &'static str {
    let h = word.bytes().fold(7u32, |h, b| h.wrapping_mul(31).wrapping_add(b as u32));
    TITLES[mode.index()][side][(h >> 3) as usize % 3]
}

pub fn full(title: &str, word: &str) -> String {
    format!("{title} of {word}")
}

/// A name for a realm that has just been founded or has just changed its order: an ideal, since
/// every new order comes in with one.
pub fn founding(mode: Mode, word: &str) -> String {
    full(pick(mode, 1, word), word)
}

impl Sim {
    /// How far the realm seated in region `i` is run from above: over 0, by office; under, by creed.
    /// Force against consent in the orders that rule over somebody; under the councils, how far
    /// the cadre has set into a caste. Measured from the middle of what each order's realms show.
    fn from_above(&self, i: usize) -> f64 {
        let r: &Region = &self.regions[i];
        let force = r.repression() - self.consent_at(i);
        match r.mode {
            Mode::Tributary => force + 0.07,
            Mode::Capitalist => force + 0.17,
            Mode::Communal => r.caste() - 0.10,
            Mode::Directorate => force - 0.15,
            Mode::Collapsed => force - 0.31,
        }
    }

    /// What the realm called `name`, seated in region `cap`, is called this year.
    pub(crate) fn title_for(&self, name: &str, cap: usize, word: &str) -> &'static str {
        let mode = self.regions[cap].mode;
        let above = self.from_above(cap);
        match read(name) {
            Some((m, side, t)) if m == mode && !(side == 1 && above > CLEARLY) && !(side == 0 && above < -CLEARLY) => t,
            Some((m, side, _)) if m == mode => pick(mode, 1 - side, word),
            _ => pick(mode, 1, word),
        }
    }
}
