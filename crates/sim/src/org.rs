//! Organisations: the player's hook into history, and the same machinery for
//! everyone else's organisations.
//!
//! The contradiction this file settles: Marx says people make history, but not
//! under conditions of their own choosing. A game says the player must matter.
//! v0's resolution: an organisation is itself material. It has members drawn
//! from one class in one region, dues paid out of that class's income, and
//! cadre who cost upkeep and can be arrested. Its verbs never set an outcome.
//! They move subjective stats (clarity, organisation), put money where a
//! struggle can use it, or recruit. Whether any of that turns into a won strike,
//! a union, or a revolution is still decided by the rotors and the weighted
//! crisis outcomes, exactly as if no player existed.

use crate::history::Sim;
use crate::society::{ClassKind, EventKind, InstKind, Mode};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum OrgKind {
    /// Workers' or peasants' organisation in the exploited class.
    Union,
    /// A firm or syndicate of owners.
    Corp,
    /// A congregation: organises people, but around a belief that is not their position.
    Sect,
    /// A co-operative of petty owners or workers.
    Coop,
    /// A gang of the unwaged.
    Gang,
}

impl OrgKind {
    pub fn name(self) -> &'static str {
        match self {
            OrgKind::Union => "union",
            OrgKind::Corp => "corp",
            OrgKind::Sect => "sect",
            OrgKind::Coop => "co-op",
            OrgKind::Gang => "gang",
        }
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Verb {
    /// Spread your account of how things are. What that does to a class depends on who you are.
    Agitate,
    /// Build discipline and structure in your class.
    Organise,
    /// Bring more of your class in as members.
    Recruit,
    /// Turn funds into trained organisers.
    Train,
    /// Put funds into this region's strike fund.
    FundStrike(f64),
    /// Owners only: pay for more security, and press wages down.
    Lobby,
    /// Do nothing visible this year; repression has less to find.
    LieLow,
}

#[derive(Clone, Debug)]
pub struct Org {
    pub name: String,
    pub kind: OrgKind,
    pub home: usize,
    pub class: ClassKind,
    /// Fraction of the class in the home region who are members (0..1).
    pub members: f64,
    /// Funds in subsistence units.
    pub funds: f64,
    /// Trained organisers.
    pub cadre: f64,
    pub founded: i32,
    pub dissolved: Option<i32>,
    /// Is a person playing this organisation? (Affects nothing in the sim; it is for the UI.)
    pub player: bool,
    /// Last year's verb and how visible the org was.
    pub last: Option<Verb>,
    pub visibility: f64,
}

/// Which class an organisation of this kind can root itself in, under this mode.
pub fn class_for(kind: OrgKind, mode: Mode) -> ClassKind {
    match (kind, mode) {
        (OrgKind::Corp, Mode::Collapsed) => ClassKind::Lords,
        (_, Mode::Collapsed) => ClassKind::Unwaged,
        (OrgKind::Coop, Mode::Directorate) => ClassKind::Proletariat,
        (OrgKind::Union, Mode::Tributary) => ClassKind::Peasants,
        (OrgKind::Union, Mode::Communal) => ClassKind::Commoners,
        (OrgKind::Union, _) => ClassKind::Proletariat,
        (OrgKind::Corp, Mode::Tributary) => ClassKind::Traders,
        (OrgKind::Corp, Mode::Communal) => ClassKind::Cadre,
        (OrgKind::Corp, _) => ClassKind::Capital,
        (OrgKind::Sect, Mode::Tributary) => ClassKind::Peasants,
        (OrgKind::Sect, Mode::Communal) => ClassKind::Commoners,
        (OrgKind::Sect, _) => ClassKind::Proletariat,
        (OrgKind::Coop, Mode::Capitalist) => ClassKind::PettyOwners,
        (OrgKind::Coop, Mode::Tributary) => ClassKind::Traders,
        (OrgKind::Coop, _) => ClassKind::Commoners,
        (OrgKind::Gang, Mode::Communal) => ClassKind::Commoners,
        (OrgKind::Gang, _) => ClassKind::Unwaged,
    }
}

impl Sim {
    /// Found an organisation in a region. Returns its index.
    pub fn found_org(
        &mut self,
        name: &str,
        kind: OrgKind,
        home: usize,
        year: i32,
        player: bool,
    ) -> usize {
        let class = class_for(kind, self.regions[home].mode);
        let org = Org {
            name: name.to_string(),
            kind,
            home,
            class,
            members: if kind == OrgKind::Corp { 0.15 } else { 0.01 },
            funds: 40.0,
            cadre: 3.0,
            founded: year,
            dissolved: None,
            player,
            last: None,
            visibility: 0.2,
        };
        self.orgs.push(org);
        let text = format!(
            "Year {}: {} was founded in {}, organising the {}.",
            year,
            name,
            self.regions[home].name,
            class.name()
        );
        self.event(year, Some(home), EventKind::Organisation, text, vec![]);
        self.orgs.len() - 1
    }

    /// Give an order for this year. The last order for an org wins.
    pub fn order(&mut self, org: usize, verb: Verb) {
        self.orders.retain(|(o, _)| *o != org);
        self.orders.push((org, verb));
    }

    /// What an organisation with no orders does: a plain policy, also a baseline to play against.
    pub fn policy(&self, o: usize) -> Verb {
        let org = &self.orgs[o];
        let r = &self.regions[org.home];
        let class_org = r.class(org.class).map(|c| r.classes[c].org).unwrap_or(0.0);
        let strike_on = r
            .chunks
            .iter()
            .any(|c| matches!(c, crate::society::Chunk::Strike { .. }));
        // a bigger membership can carry more full-time organisers
        if org.funds > 60.0 && org.cadre < 4.0 + org.members * 40.0 {
            Verb::Train
        } else if org.kind == OrgKind::Union && org.funds > 300.0 && r.strike_fund < 200.0 {
            Verb::FundStrike(org.funds - 150.0)
        } else if strike_on && org.funds > 20.0 && org.kind == OrgKind::Union {
            Verb::FundStrike(org.funds * 0.5)
        } else if r.repression() > 0.6 && org.visibility > 0.5 {
            Verb::LieLow
        } else if org.kind == OrgKind::Corp && org.funds > 30.0 {
            if org.funds > 120.0 {
                Verb::Agitate
            } else {
                Verb::Lobby
            }
        } else if org.members < class_org * 0.8 {
            Verb::Recruit
        } else if class_org < 0.5 {
            Verb::Organise
        } else {
            Verb::Agitate
        }
    }

    pub(crate) fn step_orgs(&mut self, year: i32) {
        let orders = std::mem::take(&mut self.orders);
        for o in 0..self.orgs.len() {
            if self.orgs[o].dissolved.is_some() {
                continue;
            }
            let verb = orders
                .iter()
                .rev()
                .find(|(x, _)| *x == o)
                .map(|(_, v)| *v)
                .unwrap_or_else(|| self.policy(o));
            self.org_year(o, verb, year);
        }
    }

    fn org_year(&mut self, o: usize, verb: Verb, year: i32) {
        let home = self.orgs[o].home;
        // The class may have changed under the org's feet: a revolution remakes the classes.
        let class = class_for(self.orgs[o].kind, self.regions[home].mode);
        if class != self.orgs[o].class {
            let old = self.orgs[o].class;
            self.orgs[o].class = class;
            self.orgs[o].members *= 0.4;
            let text = format!(
                "Year {}: With the {} gone as a class in {}, {} had to rebuild among the {}.",
                year,
                old.name(),
                self.regions[home].name,
                self.orgs[o].name,
                class.name()
            );
            self.event(year, Some(home), EventKind::Organisation, text, vec![]);
        }
        // if the layout lacks that class, root in whoever is exploited here
        let Some(ci) = self.regions[home]
            .class(class)
            .or_else(|| self.regions[home].exploited())
        else {
            return;
        };
        let (pop, share, income, clarity) = {
            let r = &self.regions[home];
            let c = &r.classes[ci];
            (r.pop, c.share, c.income, c.clarity)
        };
        let cadre = self.orgs[o].cadre;
        let reach = cadre.max(0.0).sqrt();
        // 1. Material base: dues in, upkeep out.
        // owners pay their syndicate out of profits; everyone else out of wages
        // members pay less as the treasury fills: no one funds a hoard for long
        let rate = if self.orgs[o].kind == OrgKind::Corp {
            0.08
        } else {
            0.02
        } / (1.0 + self.orgs[o].funds.max(0.0) / 400.0);
        let dues = self.orgs[o].members * share * pop * income.max(0.0) * rate;
        let upkeep = cadre * 1.2 + 2.0;
        self.orgs[o].funds += dues - upkeep;
        // 2. The verb.
        let mut vis = 0.25;
        let mut spend = 0.0;
        match verb {
            Verb::Agitate => {
                spend = 8.0;
                vis = 0.9;
                let r = &mut self.regions[home];
                match self.orgs[o].kind {
                    OrgKind::Union | OrgKind::Coop => {
                        let c = &mut r.classes[ci];
                        c.clarity = (c.clarity + 0.012 * reach * (1.0 - c.clarity)).min(0.99);
                    }
                    OrgKind::Sect => {
                        // mobilises, but around a belief that is not their position
                        let c = &mut r.classes[ci];
                        c.org = (c.org + 0.01 * reach).min(0.99);
                        c.clarity = (c.clarity - 0.008 * reach).max(0.01);
                    }
                    OrgKind::Corp => {
                        if let Some(e) = r.exploited() {
                            let c = &mut r.classes[e];
                            c.clarity = (c.clarity - 0.01 * reach).max(0.01);
                        }
                    }
                    OrgKind::Gang => {
                        r.sway(0.01 * reach);
                    }
                }
            }
            Verb::Organise => {
                spend = 6.0;
                vis = 0.5;
                let c = &mut self.regions[home].classes[ci];
                c.org = (c.org + 0.01 * reach * (1.0 - c.org)).min(0.99);
            }
            Verb::Recruit => {
                spend = 4.0;
                vis = 0.6;
                let m = &mut self.orgs[o].members;
                *m = (*m + 0.006 * reach * (clarity + 0.2)).min(0.95);
            }
            Verb::Train => {
                if self.orgs[o].funds >= 15.0 {
                    spend = 15.0;
                    self.orgs[o].cadre += 1.0;
                }
            }
            Verb::FundStrike(x) => {
                let x = x.max(0.0).min(self.orgs[o].funds.max(0.0));
                spend = x;
                self.regions[home].strike_fund += x;
            }
            Verb::Lobby => {
                if self.orgs[o].kind == OrgKind::Corp {
                    spend = 10.0;
                    vis = 0.3;
                    let r = &mut self.regions[home];
                    if let Some(m) = r
                        .insts
                        .iter_mut()
                        .find(|x| x.kind == InstKind::Militia && x.dissolved.is_none())
                    {
                        m.strength = (m.strength + 0.03).min(3.0);
                    }
                    if matches!(r.mode, Mode::Capitalist | Mode::Directorate) {
                        r.w = (r.w - 0.003).max(0.3);
                    }
                }
            }
            Verb::LieLow => {
                vis = 0.05;
            }
        }
        self.orgs[o].funds -= spend;
        self.orgs[o].last = Some(verb);
        self.orgs[o].visibility = 0.6 * self.orgs[o].visibility + 0.4 * vis;
        // 3. Members slowly lift their class's organisation; without work, membership decays.
        {
            let m = self.orgs[o].members;
            let c = &mut self.regions[home].classes[ci];
            c.org = (c.org + 0.004 * m).min(0.99);
            self.orgs[o].members = m * 0.98;
        }
        // 4. Repression finds what is visible. Owners' organisations are not repressed.
        if self.orgs[o].kind != OrgKind::Corp {
            let rep = self.regions[home].repression();
            let p = rep * self.orgs[o].visibility * 0.35;
            if self.orgs[o].cadre >= 1.0 && self.org_rng.chance(p) {
                let lost = (self.orgs[o].cadre * 0.3).ceil().min(self.orgs[o].cadre);
                self.orgs[o].cadre -= lost;
                let text = format!(
                    "Year {}: {} organisers of {} were arrested in {}.",
                    year, lost as i64, self.orgs[o].name, self.regions[home].name
                );
                self.event(year, Some(home), EventKind::Organisation, text, vec![]);
            }
        }
        // 5. In debt, organisers are let go before the organisation itself folds.
        if self.orgs[o].funds < 0.0 && self.orgs[o].cadre >= 2.0 {
            self.orgs[o].cadre -= 1.0;
        }
        // An organisation with no money and no organisers is gone.
        if self.orgs[o].funds < -20.0 || (self.orgs[o].cadre < 1.0 && self.orgs[o].members < 0.005)
        {
            self.orgs[o].dissolved = Some(year);
            let text = format!(
                "Year {}: {} ran out of money and people, and dissolved.",
                year, self.orgs[o].name
            );
            self.event(year, Some(home), EventKind::Organisation, text, vec![]);
        }
    }
}
