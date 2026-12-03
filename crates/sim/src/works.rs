//! Works: what a realm builds and keeps.
//!
//! Thesis: a treasury with nothing to build is a score, not an economy.
//! Counter: a build menu with flat bonuses is a shop; nobody is helped or hurt by it.
//! Synthesis: a work takes months, eats tools, ore and fuel out of the same market that
//! feeds people, stalls when they run short, sits at a place on the map, and is wanted
//! by one class and paid for by another. That last pair is what causes will read later.

use crate::goods::{FUEL, MONTHS, ORE, TOOLS};
use crate::history::Sim;
use crate::society::{ClassKind, Mode};

pub const KINDS: usize = 6;
pub const GRANARY: usize = 0;
pub const ROAD: usize = 1;
pub const PORT: usize = 2;
pub const WORKSHOP: usize = 3;
pub const SCHOOL: usize = 4;
pub const FORT: usize = 5;
pub const MAX_LEVEL: usize = 3;

pub struct Def {
    pub name: &'static str,
    pub months: f64,
    /// Treasury a month while building.
    pub cost: f64,
    /// Share of the region's monthly output it draws as tools, ore and fuel while building.
    pub draw: f64,
    pub effects: &'static str,
    pub help: &'static str,
    pub wants: ClassKind,
    pub pays: ClassKind,
}

pub const DEFS: [Def; KINDS] = [
    Def { name: "Granary", months: 10.0, cost: 3.0, draw: 0.010, effects: "grain keeps twice as long, stores hold more, shortages hurt far less, unrest an eighth lower, rulers' grip +", help: "Stone bins and a guard on the door. Harvest surplus is kept instead of rotting, so a lean spring or a bad year is eaten out of store. Whoever holds the key decides who eats.", wants: ClassKind::Peasants, pays: ClassKind::Lords },
    Def { name: "Road", months: 16.0, cost: 4.0, draw: 0.016, effects: "trade over land +25%, output +15%", help: "A made road to the neighbours. More goods cross, so shortages here are filled faster, and so are theirs from you. Traders get rich on it; so do armies marching in.", wants: ClassKind::Traders, pays: ClassKind::Peasants },
    Def { name: "Port", months: 22.0, cost: 5.0, draw: 0.020, effects: "trade by sea +40%, output +10%, luxuries +, people arrive while there is room, clarity +", help: "Quays, cranes and a customs house. Only on a coast. Sea trade swells and luxuries come in. A port town thinks about the world, not about you.", wants: ClassKind::Traders, pays: ClassKind::Proletariat },
    Def { name: "Workshop quarter", months: 16.0, cost: 5.0, draw: 0.022, effects: "tools and arms +15%, output +12%, organisation +", help: "Sheds, forges and a workforce gathered in one place. Tools and arms are made faster. People gathered in one place also talk to each other.", wants: ClassKind::Capital, pays: ClassKind::Proletariat },
    Def { name: "School", months: 22.0, cost: 4.0, draw: 0.008, effects: "data +, tools grow faster, clarity +", help: "Teachers and a roof. Data and skill rise for good, and tools improve a little faster every year. People who can read, read everything.", wants: ClassKind::Proletariat, pays: ClassKind::Capital },
    Def { name: "Fort", months: 16.0, cost: 6.0, draw: 0.020, effects: "army +20%, unrest a sixth lower, clarity +", help: "Walls, a garrison, guns pointing both ways. Your army is stronger and the streets are quieter. Nobody living under the guns forgets who they point at.", wants: ClassKind::Lords, pays: ClassKind::Peasants },
];

#[derive(Clone, Debug)]
pub struct Work {
    pub kind: usize,
    /// Where it stands: a cell of the map inside its region.
    pub cell: usize,
    /// Months of work done; finished at the kind's `months`.
    pub done: f64,
    pub built: bool,
    /// Halted by its owner (keeps what was done).
    pub halted: bool,
}

impl crate::history::Region {
    /// Finished works of a kind here.
    pub fn level(&self, kind: usize) -> usize {
        self.works
            .iter()
            .filter(|w| w.kind == kind && w.built)
            .count()
    }
}

impl Sim {
    fn work_cell(&self, i: usize, salt: usize) -> usize {
        let cells: Vec<usize> = self
            .world
            .region
            .iter()
            .enumerate()
            .filter(|(_, r)| **r == i as i32)
            .map(|(c, _)| c)
            .collect();
        if cells.is_empty() {
            return 0;
        }
        cells[(i * 7919 + salt * 104729 + 13) % cells.len()]
    }

    /// Why this work cannot be started here, if it cannot.
    pub fn work_blocked(&self, kind: usize, i: usize) -> Option<&'static str> {
        let r = &self.regions[i];
        if kind >= KINDS {
            return Some("no such work");
        }
        if r.mode == Mode::Collapsed {
            return Some("nothing can be built in a collapsed region");
        }
        if kind == PORT && !r.coastal {
            return Some("needs a coast");
        }
        if r.works.iter().any(|w| w.kind == kind && !w.built) {
            return Some("one is already being built");
        }
        if r.works.iter().filter(|w| !w.built).count() >= 2 {
            return Some("two works are already under way here");
        }
        if r.level(kind) >= MAX_LEVEL {
            return Some("as many as this region can use");
        }
        None
    }

    fn start_work(&mut self, kind: usize, i: usize) {
        let salt = self.regions[i].works.len() * KINDS + kind;
        let cell = self.work_cell(i, salt);
        self.regions[i].works.push(Work {
            kind,
            cell,
            done: 0.0,
            built: false,
            halted: false,
        });
    }

    /// A school begun by a schooling law (see `Sim::schools_by_law`).
    pub(crate) fn start_school(&mut self, i: usize) {
        self.start_work(SCHOOL, i);
    }

    /// The player orders a work begun in a region they rule.
    pub fn build(&mut self, kind: usize, i: usize) -> bool {
        if i >= self.regions.len() || !self.ruled(i) || self.work_blocked(kind, i).is_some() {
            return false;
        }
        if self
            .seat
            .as_ref()
            .map(|s| s.funds() < DEFS[kind].cost)
            .unwrap_or(true)
        {
            return false;
        }
        self.start_work(kind, i);
        true
    }

    /// Halt or resume the unfinished work of a kind in a region the player rules.
    pub fn halt_work(&mut self, kind: usize, i: usize) -> bool {
        if i >= self.regions.len() || !self.ruled(i) {
            return false;
        }
        match self.regions[i]
            .works
            .iter_mut()
            .find(|w| w.kind == kind && !w.built)
        {
            Some(w) => {
                w.halted = !w.halted;
                true
            }
            None => false,
        }
    }

    /// A month of building everywhere: pay, draw goods, lay stone.
    /// A week on the building sites: a quarter of the month's bill and a quarter of its progress.
    pub(crate) fn works_week(&mut self, year: i32) {
        const WEEKS: f64 = 4.0;
        // the realm's building sites draw on the same markets
        let sites = self.sites_week();
        let mut done: Vec<(usize, usize)> = vec![];
        for i in 0..self.regions.len() {
            let mine = self.ruled(i);
            let mut draw = sites[i];
            let n = self.regions[i].works.len();
            for k in 0..n {
                let (kind, built, halted) = {
                    let w = &self.regions[i].works[k];
                    (w.kind, w.built, w.halted)
                };
                if built || halted {
                    continue;
                }
                let d = &DEFS[kind];
                // the player's treasury pays for the player's works; other realms pay out of their own surplus
                if mine {
                    let s = self.seat.as_mut().unwrap();
                    if s.funds() < d.cost / WEEKS {
                        continue;
                    }
                    s.spend(crate::player::B_WORKS, d.cost / WEEKS);
                } else if crate::rulers::paid() {
                    let x = &mut self.polities[self.regions[i].polity].purse;
                    if x.funds() < d.cost / WEEKS {
                        continue;
                    }
                    x.treasury -= d.cost / WEEKS;
                }
                let r = &mut self.regions[i];
                let want = d.draw * r.output / MONTHS as f64;
                draw[TOOLS] += 0.5 * want;
                draw[ORE] += 0.3 * want;
                draw[FUEL] += 0.2 * want;
                // short of tools or ore, the site stands half idle
                let pace = 1.0 - 0.7 * r.market.shortage[TOOLS].max(r.market.shortage[ORE]);
                let w = &mut r.works[k];
                w.done += pace / WEEKS;
                if w.done >= d.months {
                    w.built = true;
                    done.push((i, kind));
                }
            }
            self.regions[i].market.build = draw;
        }
        for (i, kind) in done {
            let d = &DEFS[kind];
            if kind == SCHOOL {
                self.regions[i].info_base = (self.regions[i].info_base + 0.12).min(1.5);
            }
            if self.ruled(i) {
                if let Some(r) = self.seat.as_mut().and_then(|s| s.reigns.last_mut()) {
                    r.built += 1;
                }
            }
            let text = format!(
                "Year {}: A {} was finished in {}. {}.",
                year,
                d.name.to_lowercase(),
                self.regions[i].name,
                cap(d.effects)
            );
            self.event(
                year,
                Some(i),
                crate::society::EventKind::Decision,
                text,
                vec![],
            );
        }
    }

    /// What standing works do over a year, and what other realms decide to build.
    pub(crate) fn works_year(&mut self, _year: i32) {
        for i in 0..self.regions.len() {
            let mine = self.ruled(i);
            let roll = self.chunk_rng.f64();
            let pick3 = (self.chunk_rng.f64() * 3.0) as usize % 3;
            let r = &mut self.regions[i];
            let (forts, schools, shops, ports) = (
                r.level(FORT) as f64,
                r.level(SCHOOL) as f64,
                r.level(WORKSHOP) as f64,
                r.level(PORT) as f64,
            );
            // Guns over the square keep it quieter, and a full store steadies it, in proportion to
            // the trouble there is: they damp anger, they do not manufacture contentment. (They
            // used to push the mood down by a fixed amount each year, which left every old,
            // well-built region perfectly calm whatever was done to it.)
            let bins = r.level(GRANARY) as f64;
            r.calm = (1.0 - 0.16 * forts).max(0.55) * (1.0 - 0.13 * bins).max(0.61);
            r.tools *= 1.0 + 0.003 * schools;
            // forges are where tools come from: a realm that houses its toolmakers accumulates faster
            if r.counted {
                r.tools *= 1.0 + crate::plant::FORGE * r.housed_over(TOOLS);
                // people gathered under one roof find each other: what the ruler builds organises the ruled
                let gathered = crate::plant::GATHERED * r.built_over(None).max(0.0);
                if let Some(e) = r.exploited() {
                    let c = &mut r.classes[e];
                    c.org = (c.org + gathered * (1.0 - c.org)).min(0.99);
                }
                // Success breeds its own threats. Thesis: what the ruler builds is the ruler's
                // gain. Counter: every building is also somebody's footing, and it is never
                // only the ruler's. Synthesis: the class a building enlarges also learns to
                // act as one. Towns organise the traders who will not need lords; a larger
                // plant gives the cadre that runs it reasons to answer to itself.
                match r.mode {
                    Mode::Tributary => {
                        let towns = crate::plant::TOWNS_ORGANISE
                            * r.built_over(Some(crate::goods::GRAIN)).max(0.0);
                        if let Some(t) = r.class(crate::society::ClassKind::Traders) {
                            r.classes[t].org =
                                (r.classes[t].org + towns * (1.0 - r.classes[t].org)).min(0.99);
                        }
                    }
                    Mode::Communal | Mode::Directorate => {
                        let offices = crate::plant::OFFICES_HARDEN * r.built_over(None).max(0.0);
                        if let Some(c) = r.class(crate::society::ClassKind::Cadre) {
                            r.classes[c].org =
                                (r.classes[c].org + offices * (1.0 - r.classes[c].org)).min(0.99);
                        }
                    }
                    _ => {}
                }
            }
            // whoever holds the key to the grain decides who eats: a full store steadies the
            // streets, and binds the people who guard it to each other
            if let Some(k) = r.ruling() {
                r.classes[k].org =
                    (r.classes[k].org + 0.02 * bins * (1.0 - r.classes[k].org)).min(0.99);
            }
            // a port town draws people from inland and from over the water, and news with them
            // (they come while there is room: a port fills a town, it does not conjure a people)
            r.pop *=
                1.0 + 0.03 * ports * (1.0 - r.pop / (1.2 * r.capacity).max(1.0)).clamp(0.0, 1.0);
            if let Some(e) = r.exploited() {
                let c = &mut r.classes[e];
                // what a school or a port teaches, it teaches those who have not yet seen it
                c.clarity = (c.clarity
                    + 1.2 * (0.008 * forts + 0.006 * schools + 0.004 * ports) * (1.0 - c.clarity))
                    .min(0.99);
                c.org = (c.org + 2.0 * 0.004 * shops * (1.0 - c.org)).min(0.99);
            }
            if mine || r.mode == Mode::Collapsed {
                continue;
            }
            // other realms build what their rulers want, when times are calm enough to spare the hands
            if r.unrest < 0.35
                && r.deprivation < 0.35
                && r.works.iter().all(|w| w.built)
                && roll < 0.05
            {
                let wish: [usize; 3] = match r.mode {
                    Mode::Tributary => [FORT, GRANARY, ROAD],
                    Mode::Capitalist => [ROAD, WORKSHOP, PORT],
                    Mode::Directorate => [WORKSHOP, SCHOOL, FORT],
                    _ => [GRANARY, SCHOOL, ROAD],
                };
                let pick = wish[pick3];
                if self.work_blocked(pick, i).is_none() && self.regions[i].level(pick) < 2 {
                    self.start_work(pick, i);
                }
            }
        }
    }
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    c.next()
        .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
        .unwrap_or_default()
}
