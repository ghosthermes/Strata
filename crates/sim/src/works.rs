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

pub const KINDS: usize = 7;
pub const GRANARY: usize = 0;
pub const ROAD: usize = 1;
pub const PORT: usize = 2;
pub const WORKSHOP: usize = 3;
pub const SCHOOL: usize = 4;
/// How much faster tools a head grow in a year for each school standing: skill, which a realm
/// that reads passes on. 0.003 until 0.72, when the School fell from 16% to 9% on the bite
/// check once conquerors remade their provinces (the world it is measured in changed: 68 forks
/// where there were 51). At 0.006 it reads 13%: over the push gate of 10%, under Raven's 15%
/// (item 242's list of thin options).
pub const SCHOOL_TOOLS: f64 = 0.006;
pub const FORT: usize = 5;
/// Item 442: clean water and drains, in every order: fewer of those going short die (`births`).
pub const WATERWORKS: usize = 6;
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
    Def { name: "Road", months: 16.0, cost: 4.0, draw: 0.016, effects: "trade over land +25%, more of the gain on it stays here, output +15%", help: "A made road to the neighbours. More goods cross, so shortages here are filled faster, and so are theirs from you. Traders get rich on it; so do armies marching in.", wants: ClassKind::Traders, pays: ClassKind::Peasants },
    Def { name: "Port", months: 22.0, cost: 5.0, draw: 0.020, effects: "trade by sea +40%, more of the gain on it stays here, output +10%, luxuries +, people arrive while there is room, clarity +", help: "Quays, cranes and a customs house. Only on a coast. Sea trade swells and luxuries come in. People there hear how others live.", wants: ClassKind::Traders, pays: ClassKind::Proletariat },
    Def { name: "Workshop quarter", months: 16.0, cost: 5.0, draw: 0.022, effects: "tools and arms +15%, output +12%, organisation +", help: "Sheds, forges and a workforce gathered in one place. Tools and arms are made faster. Those who work side by side organise.", wants: ClassKind::Capital, pays: ClassKind::Proletariat },
    Def { name: "School", months: 22.0, cost: 4.0, draw: 0.008, effects: "data +, tools grow faster, clarity +", help: "Teachers and a roof. Data and skill rise for good, and tools improve a little faster every year. People who can read see more clearly who rules them.", wants: ClassKind::Proletariat, pays: ClassKind::Capital },
    Def { name: "Fort", months: 16.0, cost: 6.0, draw: 0.020, effects: "army +20%, unrest a sixth lower, clarity +", help: "Walls, a garrison, guns pointing both ways. Your army is stronger and the streets are quieter. Those who live under the guns learn whom they guard.", wants: ClassKind::Lords, pays: ClassKind::Peasants },
    Def { name: "Waterworks", months: 18.0, cost: 4.0, draw: 0.012, effects: "deaths among those going short a fifth lower each, people +", help: "Mains, pumps and a drain under the streets. Fewer children die of the water, and fewer of the poor die in a hard year.", wants: ClassKind::Proletariat, pays: ClassKind::Capital },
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
        self.works.iter().filter(|w| w.kind == kind && w.built).count()
    }
}

impl Sim {
    /// Where a work of this kind stands in region `i`. Thesis (until 0.105): any cell of the
    /// region, by a hash, since the engine reads nothing of where. Counter (Raven, 5 Dec 3:50 PM
    /// PT): "ports not being on coasts or rivers is confusing"; the map shows the cell, and a
    /// place that makes no sense reads as a mistake. Synthesis: each kind stands where such a
    /// thing is built. A port on the shore (or, failing a shore, a river) nearest the seat; a
    /// workshop quarter or a school in the seat's town; a granary among the best fields near it;
    /// a road out along the low ground; a fort on the border, on the highest ground there. Still
    /// only a picture: nothing in the engine reads it. Cells already holding a work are passed
    /// over while others will do.
    fn work_cell(&self, i: usize, kind: usize, salt: usize) -> usize {
        let w = &self.world;
        let (ww, hh) = (w.w, w.h);
        let cells: Vec<usize> = w.region.iter().enumerate().filter(|(_, r)| **r == i as i32).map(|(c, _)| c).collect();
        if cells.is_empty() {
            return 0;
        }
        let taken: Vec<usize> = self.regions[i].works.iter().map(|x| x.cell).collect();
        let (sx, sy) = w.regions[i].capital;
        let looped = w.loops();
        let dist = |c: usize| {
            let (x, y) = (c % ww, c / ww);
            let dx = x.abs_diff(sx);
            let dx = if looped { dx.min(ww - dx) } else { dx };
            ((dx * dx + y.abs_diff(sy) * y.abs_diff(sy)) as f64).sqrt()
        };
        // the four cells beside a cell (east and west wrap on a looping map; the poles are left out)
        let beside = |c: usize| {
            let (x, y) = (c % ww, c / ww);
            let mut out = Vec::with_capacity(4);
            if x + 1 < ww { out.push(c + 1) } else if looped { out.push(c + 1 - ww) }
            if x > 0 { out.push(c - 1) } else if looped { out.push(c + ww - 1) }
            if y > 0 { out.push(c - ww) }
            if y + 1 < hh { out.push(c + ww) }
            out
        };
        let shore = |c: usize| beside(c).into_iter().any(|o| w.region[o] < 0);
        let border = |c: usize| beside(c).into_iter().any(|o| w.region[o] >= 0 && w.region[o] != i as i32);
        let elev = |c: usize| w.elev.get(c).copied().unwrap_or(0.0) as f64;
        let fert = |c: usize| w.fert.get(c).copied().unwrap_or(0.0) as f64;
        let river = |c: usize| w.river.get(c).copied().unwrap_or(false);
        // (the candidates a kind may stand on, and how well each suits it: higher is better)
        let (pool, score): (Vec<usize>, Box<dyn Fn(usize) -> f64>) = match kind {
            PORT => {
                let sea: Vec<usize> = cells.iter().copied().filter(|&c| shore(c)).collect();
                let by_river: Vec<usize> = cells.iter().copied().filter(|&c| river(c)).collect();
                (if !sea.is_empty() { sea } else if !by_river.is_empty() { by_river } else { cells.clone() }, Box::new(move |c| -dist(c)))
            }
            WORKSHOP | SCHOOL => (cells.clone(), Box::new(move |c| -dist(c))),
            // waterworks draw from the river nearest the town
            WATERWORKS => (cells.iter().copied().filter(|&c| river(c) || shore(c)).collect(), Box::new(move |c| -dist(c))),
            GRANARY => (cells.clone(), Box::new(move |c| fert(c) - 0.04 * dist(c))),
            ROAD => (cells.iter().copied().filter(|&c| (2.0..=8.0).contains(&dist(c))).collect(), Box::new(move |c| -4.0 * elev(c) - 0.02 * dist(c))),
            _ => (cells.iter().copied().filter(|&c| border(c)).collect(), Box::new(move |c| elev(c) - 0.002 * dist(c))),
        };
        let pool = if pool.is_empty() { cells.clone() } else { pool };
        let mut ranked: Vec<(f64, usize)> = pool.iter().map(|&c| (score(c), c)).collect();
        ranked.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal).then(a.1.cmp(&b.1)));
        let free: Vec<usize> = ranked.iter().map(|x| x.1).filter(|c| !taken.contains(c)).collect();
        let best = if free.is_empty() { ranked.iter().map(|x| x.1).collect() } else { free };
        // one of the few best, so a second of a kind does not stand on the first
        best[(i * 7919 + salt * 104729 + 13) % best.len().min(4)]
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
        let cell = self.work_cell(i, kind, salt);
        self.regions[i].works.push(Work { kind, cell, done: 0.0, built: false, halted: false });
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
        if self.seat.as_ref().map(|s| s.funds() < DEFS[kind].cost).unwrap_or(true) {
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
        match self.regions[i].works.iter_mut().find(|w| w.kind == kind && !w.built) {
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
                let (kind, built, halted) = { let w = &self.regions[i].works[k]; (w.kind, w.built, w.halted) };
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
            let text = format!("Year {}: A {} was finished in {}. {}.", year, d.name.to_lowercase(), self.regions[i].name, cap(d.effects));
            self.event(year, Some(i), crate::society::EventKind::Decision, text, vec![]);
        }
    }

    /// What standing works do over a year, and what other realms decide to build.
    pub(crate) fn works_year(&mut self, _year: i32) {
        for i in 0..self.regions.len() {
            let mine = self.ruled(i);
            let roll = self.chunk_rng.f64();
            let pick3 = (self.chunk_rng.f64() * 3.0) as usize % 3;
            // (a literacy drive teaches as schools do, item 433)
            let taught = self.drive_schools(i);
            let r = &mut self.regions[i];
            let (forts, schools, shops, ports) = (r.level(FORT) as f64, r.level(SCHOOL) as f64 + taught, r.level(WORKSHOP) as f64, r.level(PORT) as f64);
            // Guns over the square keep it quieter, and a full store steadies it, in proportion to
            // the trouble there is: they damp anger, they do not manufacture contentment. (They
            // used to push the mood down by a fixed amount each year, which left every old,
            // well-built region perfectly calm whatever was done to it.)
            let bins = r.level(GRANARY) as f64;
            r.calm = (1.0 - 0.16 * forts).max(0.55) * (1.0 - 0.13 * bins).max(0.61);
            r.tools *= 1.0 + SCHOOL_TOOLS * schools;
            // forges are where tools come from: a realm that houses its toolmakers accumulates faster
            if r.counted {
                r.tools *= 1.0 + crate::plant::FORGE * r.housed_over(TOOLS);
                // and ore is first worked where it is dug: a housed pithead holds its iron at home,
                // as a level that rises and falls with the housed shafts (`plant::SMELT`)
                // (it answers what migration does to a Mine, so it goes with migration: off, the old engine)
                if crate::migration::on() {
                    let smelt = crate::plant::SMELT * r.housed_over(ORE).clamp(0.0, 1.0) * (r.market.alloc[ORE] / crate::plant::SMELT_REF).min(1.0);
                    r.tools *= (1.0 + smelt) / (1.0 + r.smelted);
                    r.smelted = smelt;
                }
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
                        let towns = crate::plant::TOWNS_ORGANISE * r.built_over(Some(crate::goods::GRAIN)).max(0.0);
                        if let Some(t) = r.class(crate::society::ClassKind::Traders) {
                            r.classes[t].org = (r.classes[t].org + towns * (1.0 - r.classes[t].org)).min(0.99);
                        }
                    }
                    Mode::Communal | Mode::Directorate => {
                        let offices = crate::plant::OFFICES_HARDEN * r.built_over(None).max(0.0);
                        if let Some(c) = r.class(crate::society::ClassKind::Cadre) {
                            r.classes[c].org = (r.classes[c].org + offices * (1.0 - r.classes[c].org)).min(0.99);
                        }
                    }
                    _ => {}
                }
            }
            // whoever holds the key to the grain decides who eats: a full store steadies the
            // streets, and binds the people who guard it to each other
            if let Some(k) = r.ruling() {
                r.classes[k].org = (r.classes[k].org + 0.02 * bins * (1.0 - r.classes[k].org)).min(0.99);
            }
            // a port town draws people from inland and from over the water, and news with them
            // (they come while there is room: a port fills a town, it does not conjure a people)
            r.pop *= 1.0 + crate::balance::sheet().port_draws_people * ports * (1.0 - r.pop / (1.2 * r.capacity).max(1.0)).clamp(0.0, 1.0);
            if let Some(e) = r.exploited() {
                let c = &mut r.classes[e];
                // what a school or a port teaches, it teaches those who have not yet seen it
                c.clarity = (c.clarity + 1.2 * (0.008 * forts + 0.006 * schools + 0.006 * ports) * (1.0 - c.clarity)).min(0.99);
                c.org = (c.org + 2.0 * 0.004 * shops * (1.0 - c.org)).min(0.99);
            }
            if mine || r.mode == Mode::Collapsed {
                continue;
            }
            // other realms build what their rulers want, when times are calm enough to spare the hands
            if r.unrest < 0.35 && r.deprivation < 0.35 && r.works.iter().all(|w| w.built) && roll < 0.05 {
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
    c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
}
