//! Tiers of government (item 930): who holds each region's offices, and what they keep.
//!
//! Design approved by Ghosthermes on 2026-12-24 (https://claude.ai/artifact/7VpmVGXw41uMwRPy35WiJC).
//!
//! Thesis: give every province a vote on the realm's laws. Counter-case, measured on sixteen
//! worlds: a province's classes would reject a law the realm backs 2% of the time under capital,
//! 8% under the councils and never under the Directorate, so the vote would change nothing.
//! Synthesis: a tier's say comes from what it holds. Every region under an order has a local
//! body, and every region but the seat a provincial government too. Each belongs to the class
//! strong enough there to hold it, and between them they keep back part of the take.
//!
//! SLICE 2, made real: what is kept leaves the treasury and is spent where it was collected
//! (`Sim::keep_home`). An owning class takes its office's part as income, the ruled share it as
//! food and relief, and the holders are the better organised for it. The realm's laws, its force
//! and its hold on a province follow whoever has the offices. Every effect stands on the balance
//! sheet (`tier_*`), and with all of them at nought a world runs bit for bit as it did before.

use crate::history::{role, Role, Sim};
use crate::laws::{CLOUT_MEANS, CLOUT_PROPERTY};
use crate::society::{ClassKind, Mode};

/// A local body counts property and means at this much of what the centre does: it rests more on
/// the people who live there. (At a quarter the ruled held 39% of capital's local bodies and 80%
/// of the Directorate's; at a half, 2% and 22%.)
pub const LOCAL_PROPERTY: f64 = 0.5;
/// The share of the seats at which the ruled hold an office.
pub const MAJORITY: f64 = 0.5;

/// The share of the take the law lets a region keep: while no law speaks of it, where offices are
/// held from the centre, and where they are let go (laws.txt, "Who runs the localities").
pub const LEGAL_CUSTOM: f64 = 0.15;
pub const LEGAL_HELD: f64 = 0.05;
pub const LEGAL_LET_GO: f64 = 0.3;
/// The intellectuals it takes to hold one region's offices from the centre.
pub const APPOINTED: f64 = 1.0;
/// How far the holders' organisation, less the centre's reach, moves the share from the law's.
pub const PULL: f64 = 0.6;
pub const KEPT_MIN: f64 = 0.02;
pub const KEPT_MAX: f64 = 0.5;
/// How far the share moves toward what its causes call for, a year.
pub const KEPT_RATE: f64 = 0.1;

/// The centre's reach: its rulers' organisation, consent here, a level of courts, and a people
/// of another speech than the seat's.
pub const REACH_ORG: f64 = 0.5;
pub const REACH_CONSENT: f64 = 0.5;
pub const REACH_COURTS: f64 = 0.1;
pub const REACH_FOREIGN: f64 = -0.15;

/// What a province that holds a charter takes with it when it leaves: this much of a militia, and
/// a year of what its offices kept.
pub const CHARTER_GUARD: f64 = 0.3;
/// The years a local body the centre has dissolved stays shut to the ruled.
pub const SHUT_YEARS: u8 = 10;

/// How an office's holders stand to the order the region lives under.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Stand {
    /// The class the order belongs to: under the councils, the commoners.
    Rulers,
    /// Another class that owns or directs: landlords, petty owners, the councils' cadre.
    Others,
    /// The class the order lives on.
    Ruled,
}

/// One office in one region.
#[derive(Clone, Copy, Debug)]
pub struct Office {
    pub holder: ClassKind,
    pub stand: Stand,
    /// The holders' organisation, 0 to 1.
    pub org: f64,
    /// The share of its seats the ruled have.
    pub ruled: f64,
}

/// What a region keeps, and why.
#[derive(Clone, Copy, Debug)]
pub struct Tiers {
    /// None in the seat, which the centre governs itself.
    pub province: Option<Office>,
    pub local: Office,
    /// The share kept now, the share its causes call for, and the share the law allows.
    pub kept: f64,
    pub target: f64,
    pub legal: f64,
    /// What moves the target from the law's share, in shares of the take: the holders'
    /// organisation, the centre's, consent, the courts, another speech.
    pub by: [f64; 5],
}

/// Is a class one the order lives on, or one it has no work for?
fn below(k: ClassKind) -> bool {
    matches!(role(k), Role::Exploited | Role::Unwaged)
}

/// Who holds an office, by its class clout (`Sim::clout_weighed`).
fn office(mode: Mode, clout: &[(ClassKind, f64, f64, f64)], shut: bool) -> Option<Office> {
    let ruled: f64 = clout.iter().filter(|c| below(c.0)).map(|c| c.1).sum();
    // (the clout list is sorted, strongest first)
    let own = clout.iter().find(|c| !below(c.0));
    let working = clout.iter().find(|c| role(c.0) == Role::Exploited);
    let c = if ruled > MAJORITY && !shut { working.or(own) } else { own.or(working) }?;
    let stand = match (mode, c.0) {
        (Mode::Communal, ClassKind::Commoners) => Stand::Rulers,
        (Mode::Communal, _) => Stand::Others,
        (Mode::Tributary, ClassKind::Lords) | (Mode::Capitalist, ClassKind::Capital) | (Mode::Directorate, ClassKind::Cadre) => Stand::Rulers,
        (_, k) if below(k) => Stand::Ruled,
        _ => Stand::Others,
    };
    Some(Office { holder: c.0, stand, org: c.3, ruled })
}

impl Sim {
    /// The offices of region `i` as the year found them: a province's two, or the seat's local
    /// body. Each has half a say; in the seat the centre itself has the other half.
    fn offices_at(&self, i: usize) -> impl Iterator<Item = &Office> {
        self.offices.get(i).into_iter().flatten()
    }

    /// Takes what region `i`'s offices keep out of `inflow`, its handing-over to the treasury,
    /// spends it there, and returns the rest. What is kept plus what is returned is what was
    /// collected: nothing is made and nothing is lost.
    pub(crate) fn keep_home(&mut self, i: usize, inflow: f64) -> f64 {
        let b = crate::balance::sheet();
        self.stayed.resize(self.regions.len(), 0.0);
        self.stayed[i] = 0.0;
        if b.tier_keeps <= 0.0 || inflow <= 0.0 {
            return inflow;
        }
        let holders: Vec<Office> = self.offices_at(i).copied().collect();
        let part = b.tier_keeps * self.kept.get(i).copied().unwrap_or(0.0) * inflow / holders.len().max(1) as f64;
        let r = &mut self.regions[i];
        let (pop, made) = (r.pop.max(1.0), r.output.max(1.0));
        let mut stayed = 0.0;
        for o in holders {
            // (an order may have changed since the year's offices were read: a class that is gone
            // holds nothing, and its part goes to the centre)
            let Some(k) = r.class(o.holder) else { continue };
            // who shares it, a head alike. The ruled: food and relief, for those who find no work too.
            // Capital and the landlords, wherever the landlords live on no rent: they eat at one
            // table (`Region::has_landlords`). Any other class has its own.
            let one_table = !(r.has_landlords() && r.dividend[crate::owners::LANDED] > 0.0);
            let owners = |k: ClassKind| matches!(k, ClassKind::Capital | ClassKind::Landlords);
            let shares = |k: ClassKind| if o.stand == Stand::Ruled { below(k) } else { k == o.holder || one_table && owners(k) && owners(o.holder) };
            let heads: f64 = r.classes.iter().filter(|c| shares(c.kind)).map(|c| c.share).sum();
            if heads <= 0.0 {
                continue;
            }
            r.classes.iter_mut().filter(|c| shares(c.kind)).for_each(|c| c.income += part / (pop * heads));
            stayed += part;
            let c = &mut r.classes[k];
            c.org = (c.org + b.tier_org * part / made * (1.0 - c.org)).clamp(0.01, 0.99);
        }
        self.stayed[i] = stayed;
        inflow - stayed
    }

    /// How far law `l` is carried out in region `i` by those who hold its offices, 0 to 1: less
    /// where another class than the rulers holds one and the law is against its creed.
    pub fn carried(&self, i: usize, l: usize) -> f64 {
        let defies = crate::balance::sheet().tier_defies;
        if defies <= 0.0 {
            return 1.0;
        }
        let r = &self.regions[i];
        let against: f64 = self
            .offices_at(i)
            .filter(|o| o.stand != Stand::Rulers)
            .filter_map(|o| {
                let s = self.stance_at(r.polity, r.mode, o.holder, r.classes[r.class(o.holder)?].clarity, l);
                // (a law no creed speaks of has no stance, and nobody defies it)
                (s < 0.0).then_some(-s / 2.0)
            })
            .sum();
        (1.0 - defies * against).clamp(0.0, 1.0)
    }

    /// What the holders add to the price of force in region `i`: where the ruled have an office,
    /// soldiers are lodged, fed and shown the way by nobody.
    pub fn force_resisted(&self, i: usize) -> f64 {
        1.0 + crate::balance::sheet().tier_force * self.offices_at(i).filter(|o| o.stand == Stand::Ruled).count() as f64 / 2.0
    }

    /// What the holders add to the realm's odds of holding province `i` in a rising: for it where
    /// the rulers have the offices, against it where another class has.
    pub fn holders_hold(&self, i: usize) -> f64 {
        crate::balance::sheet().tier_hold * self.offices_at(i).map(|o| if o.stand == Stand::Rulers { 0.5 } else { -0.5 }).sum::<f64>()
    }

    /// Region `i`'s tiers of government, or none where no order stands.
    pub fn tiers(&self, i: usize) -> Option<Tiers> {
        let r = &self.regions[i];
        if r.mode == Mode::Collapsed || r.pop <= 0.0 {
            return None;
        }
        let p = r.polity;
        let cap = self.capital_of(p);
        let local = office(r.mode, &self.clout_weighed(&[i], CLOUT_PROPERTY * LOCAL_PROPERTY, CLOUT_MEANS * LOCAL_PROPERTY), self.shut_years(i) > 0)?;
        let province = if i == cap { None } else { office(r.mode, &self.clout_in(&[i]), false) };
        // (two offices share what a province keeps, and pull on it alike)
        let org = province.map(|o| (o.org + local.org) / 2.0).unwrap_or(local.org);
        let c = &self.regions[cap];
        let centre = c.ruling().map(|k| c.classes[k].org).unwrap_or(0.0);
        let courts = r.app[crate::superstructure::COURTS] as f64 * self.staffed(p);
        let foreign = self.world.regions[i].culture != self.world.regions[cap].culture;
        let by = [
            PULL * org,
            -PULL * REACH_ORG * centre,
            -PULL * REACH_CONSENT * self.consent_at(i),
            -PULL * REACH_COURTS * courts,
            if foreign { -PULL * REACH_FOREIGN } else { 0.0 },
        ];
        let legal = self.legal_share(i);
        let target = (legal + by.iter().sum::<f64>()).clamp(KEPT_MIN, KEPT_MAX);
        let kept = self.kept.get(i).copied().filter(|&k| k > 0.0).unwrap_or(target);
        Some(Tiers { province, local, kept, target, legal, by })
    }

    /// The share of the take the law in force lets region `i` keep. Offices are held from the
    /// centre as far as it has the people to send.
    pub fn legal_share(&self, i: usize) -> f64 {
        if self.chartered(i) {
            return LEGAL_LET_GO;
        }
        match self.local_here(i) {
            Some(0) => LEGAL_CUSTOM + (LEGAL_HELD - LEGAL_CUSTOM) * self.staffed(self.regions[i].polity),
            Some(_) => LEGAL_LET_GO,
            None => LEGAL_CUSTOM,
        }
    }

    /// Does region `i` hold a charter of the realm it is in? It keeps the share of those let go,
    /// whatever the realm's law, until it leaves (slice 4).
    pub fn chartered(&self, i: usize) -> bool {
        self.charters.get(i).is_some_and(|&p| p == Some(self.regions[i].polity))
    }

    /// The years the local body of region `i` stays shut to the ruled.
    pub fn shut_years(&self, i: usize) -> u8 {
        self.shut.get(i).copied().unwrap_or(0)
    }

    /// Have the ruled the local body of region `i`, with no charter for it yet?
    pub fn two_powers(&self, i: usize) -> bool {
        crate::balance::sheet().tier_charter > 0.0 && !self.chartered(i) && self.offices.get(i).and_then(|o| o.last()).is_some_and(|o| o.stand == Stand::Ruled)
    }

    /// An answer on region `i`'s offices (`dilemmas.txt`, rising and two_powers): 1 gives it a
    /// charter, 2 dissolves its local body and puts the centre's own people in it.
    pub(crate) fn charter_answer(&mut self, i: usize, k: u8) {
        if crate::balance::sheet().tier_charter <= 0.0 {
            return;
        }
        let n = self.regions.len();
        if k == 1 {
            self.charters.resize(n, None);
            self.charters[i] = Some(self.regions[i].polity);
        } else {
            self.shut.resize(n, 0);
            self.shut[i] = SHUT_YEARS;
        }
    }

    /// What a chartered province takes out of the realm it leaves, a year of what its
    /// offices kept. Read before it goes, and in the units of the realm it founds, whose seat it is.
    pub(crate) fn charter_purse(&self, i: usize) -> Option<f64> {
        self.chartered(i).then(|| 1000.0 * self.stayed(i) / self.regions[i].output.max(1.0))
    }

    /// What law `l` would bring the player's treasury a month once every region keeps what its
    /// causes then call for, against what they call for now, and the posts it takes. None for a
    /// law on another question. (On last year's take, with every post filled; what the law's other
    /// effects do to the take is not in it.)
    pub fn local_income(&self, l: usize) -> Option<(f64, f64)> {
        let centre = crate::laws::laws()[l].local? == 0;
        let realm: Vec<usize> = (0..self.regions.len()).filter(|&i| self.ruled(i)).collect();
        let gain = realm
            .iter()
            // (a charter stands whatever the realm's law)
            .filter(|&&i| !self.chartered(i))
            .filter_map(|&i| {
                let t = self.tiers(i)?;
                let new = (if centre { LEGAL_HELD } else { LEGAL_LET_GO } + t.by.iter().sum::<f64>()).clamp(KEPT_MIN, KEPT_MAX);
                Some(self.stayed_monthly(i) * (t.target - new) / t.kept.max(KEPT_MIN))
            })
            .sum();
        Some((gain, if centre { APPOINTED * realm.len() as f64 } else { 0.0 }))
    }

    /// The posts realm `p` fills to hold its regions' offices from the centre.
    pub fn appointed(&self, p: usize) -> f64 {
        if crate::balance::sheet().tier_law <= 0.0 {
            return 0.0;
        }
        APPOINTED * (0..self.regions.len()).filter(|&i| self.regions[i].polity == p && self.local_here(i) == Some(0)).count() as f64
    }

    /// What region `i` kept of last year's take, a month, in its realm's treasury units.
    pub fn stayed_monthly(&self, i: usize) -> f64 {
        let seat = self.capital_of(self.regions[i].polity);
        1000.0 * self.stayed(i) / self.regions[seat].output.max(1.0) / crate::goods::MONTHS as f64
    }

    /// What region `i` kept of last year's take, in output units.
    pub fn stayed(&self, i: usize) -> f64 {
        self.stayed.get(i).copied().unwrap_or(0.0)
    }

    /// The part of `stayed` that went to the offices class `k` holds.
    pub fn stayed_with(&self, i: usize, k: ClassKind) -> f64 {
        let n = self.offices_at(i).count().max(1) as f64;
        self.stayed(i) * self.offices_at(i).filter(|o| o.holder == k).count() as f64 / n
    }

    /// A year of the kept shares, and the offices that keep them. A region that has just come under an order starts at what its
    /// causes call for.
    pub(crate) fn tiers_year(&mut self) {
        let now: Vec<Option<Tiers>> = (0..self.regions.len()).map(|i| self.tiers(i)).collect();
        self.kept = now.iter().map(|t| t.map(|t| t.kept + KEPT_RATE * (t.target - t.kept)).unwrap_or(0.0)).collect();
        self.offices = now.iter().map(|t| t.map(|t| t.province.into_iter().chain([t.local]).collect()).unwrap_or_default()).collect();
        self.shut.iter_mut().for_each(|y| *y = y.saturating_sub(1));
        // whoever would hold an office the centre fills has nothing to gather round, unless they
        // are the rulers themselves
        let held = crate::balance::sheet().tier_held_org;
        if held > 0.0 {
            for i in 0..self.regions.len() {
                if self.local_here(i) != Some(0) {
                    continue;
                }
                let sent = self.staffed(self.regions[i].polity);
                let holders: Vec<Office> = self.offices_at(i).filter(|o| o.stand != Stand::Rulers).copied().collect();
                for o in &holders {
                    if let Some(k) = self.regions[i].class(o.holder) {
                        let c = &mut self.regions[i].classes[k];
                        c.org = (c.org * (1.0 - held * sent / holders.len() as f64)).max(0.01);
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::society::InstKind;
    use crate::world::{generate_gen, regions_of, PINNED};

    fn world(seed: u64, years: i32) -> Sim {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=years {
            sim.step(y);
        }
        sim
    }

    /// Every region under an order has a local body; only the seat lacks a provincial
    /// government; the share stays inside its bounds and is the law's share plus its causes.
    #[test]
    fn every_order_has_its_tiers() {
        let (mut seats, mut provinces) = (0, 0);
        for seed in [3, 5] {
            let sim = world(seed, 160);
            for i in 0..sim.regions.len() {
                let Some(t) = sim.tiers(i) else {
                    assert_eq!(sim.regions[i].mode, Mode::Collapsed);
                    continue;
                };
                let seat = sim.capital_of(sim.regions[i].polity) == i;
                assert_eq!(t.province.is_none(), seat, "region {i}");
                if seat { seats += 1 } else { provinces += 1 }
                assert!((KEPT_MIN..=KEPT_MAX).contains(&t.kept) && (KEPT_MIN..=KEPT_MAX).contains(&t.target));
                let sum = (t.legal + t.by.iter().sum::<f64>()).clamp(KEPT_MIN, KEPT_MAX);
                assert!((sum - t.target).abs() < 1e-12);
                for o in t.province.iter().chain([&t.local]) {
                    assert!((0.0..=1.0).contains(&o.ruled));
                    assert_eq!(o.ruled > MAJORITY, matches!(role(o.holder), Role::Exploited), "region {i}: {o:?}");
                }
            }
        }
        assert!(seats > 0 && provinces > 0, "{seats} seats, {provinces} provinces: the worlds show both");
    }

    /// Each cause moves the share the way the design says.
    #[test]
    fn each_cause_moves_it_its_own_way() {
        let mut sim = world(3, 160);
        let i = (0..sim.regions.len()).find(|&i| sim.tiers(i).map(|t| t.province.is_some() && t.target > KEPT_MIN + 0.05 && t.target < KEPT_MAX - 0.15).unwrap_or(false)).expect("a province with room to move");
        let cap = sim.capital_of(sim.regions[i].polity);
        let was = sim.tiers(i).unwrap();
        let read = |sim: &Sim| sim.tiers(i).unwrap().target;

        let k = sim.regions[cap].ruling().unwrap();
        let org = sim.regions[cap].classes[k].org;
        sim.regions[cap].classes[k].org = org * 0.8;
        assert!(read(&sim) > was.target, "rulers who pull apart at the seat reach less far");
        sim.regions[cap].classes[k].org = org;

        let h = sim.hegs[i];
        sim.hegs[i] = h * 0.8;
        assert!(read(&sim) > was.target, "a region that consents less keeps more");
        sim.hegs[i] = h;

        // (every class here at once, so that the holders stay the holders)
        let mut looser = sim.clone();
        looser.regions[i].classes.iter_mut().for_each(|c| c.org *= 0.8);
        assert!(read(&looser) < was.target, "holders who pull apart keep less");

        let mut courts = sim.clone();
        courts.regions[i].app[crate::superstructure::COURTS] = 2;
        let p = courts.regions[i].polity;
        courts.intel[p].n = 100.0;
        assert!(read(&courts) < was.target, "courts carry the centre further");
        assert_eq!(read(&sim), was.target);

        let foreign = |sim: &Sim| sim.world.regions[i].culture != sim.world.regions[cap].culture;
        assert_eq!(was.by[4] > 0.0, foreign(&sim), "another speech keeps more, the same speech is no cause");
    }

    /// The share goes a tenth of the way a year, and never past.
    #[test]
    fn it_moves_a_tenth_of_the_way() {
        let mut sim = world(3, 80);
        let i = (0..sim.regions.len()).find(|&i| sim.tiers(i).is_some()).unwrap();
        let target = sim.tiers(i).unwrap().target;
        sim.kept[i] = KEPT_MAX;
        sim.tiers_year();
        assert!((sim.kept[i] - (KEPT_MAX + KEPT_RATE * (target - KEPT_MAX))).abs() < 1e-12);
        sim.kept[i] = 0.0;
        sim.tiers_year();
        assert_eq!(sim.kept[i], target, "a new order starts at what its causes call for");
    }

    /// A province of the realm at year 160, whose holders the tests set by hand.
    fn province(sim: &Sim, mode: Mode) -> usize {
        (0..sim.regions.len()).find(|&i| sim.regions[i].mode == mode && sim.tiers(i).is_some_and(|t| t.province.is_some())).expect("a province under this order")
    }

    fn held_by(stand: Stand, holder: ClassKind) -> Vec<Office> {
        vec![Office { holder, stand, org: 0.5, ruled: 0.5 }; 2]
    }

    /// What reaches the treasury and what the classes get is what was collected, whoever holds
    /// the offices, and a class that is gone keeps nothing.
    #[test]
    fn what_is_kept_is_spent_here_and_nothing_is_lost() {
        let sim = world(3, 160);
        let i = province(&sim, Mode::Capitalist);
        let table = |s: &Sim| s.regions[i].classes.iter().map(|c| c.income * c.share).sum::<f64>() * s.regions[i].pop;
        let take = 0.04 * sim.regions[i].output;
        for (stand, holder) in [(Stand::Rulers, ClassKind::Capital), (Stand::Others, ClassKind::PettyOwners), (Stand::Ruled, ClassKind::Proletariat), (Stand::Others, ClassKind::Cadre)] {
            let mut s = sim.clone();
            // (room to organise: a class at its ceiling gains nothing)
            s.regions[i].classes.iter_mut().for_each(|c| c.org = c.org.min(0.5));
            s.kept[i] = 0.3;
            s.offices[i] = held_by(stand, holder);
            let (org, was) = (s.regions[i].class(holder).map(|k| s.regions[i].classes[k].org), table(&s));
            let paid = s.keep_home(i, take);
            assert!((paid + s.stayed(i) - take).abs() < 1e-9 * take, "{holder:?}: the two parts make the whole");
            assert!((table(&s) - was - s.stayed(i)).abs() < 1e-6 * take, "{holder:?}: what stays is eaten here");
            match org {
                Some(o) => {
                    assert!((s.stayed(i) - 0.3 * take).abs() < 1e-9 * take);
                    assert!(s.regions[i].classes[s.regions[i].class(holder).unwrap()].org > o, "{holder:?} is the better organised");
                }
                None => assert_eq!(s.stayed(i), 0.0, "no such class, nothing kept"),
            }
        }
    }

    /// The law on who runs the localities moves the share its own way in every order, and only the
    /// answer that holds them from the centre takes posts to fill (slice 3).
    #[test]
    fn the_law_moves_the_share() {
        let sim = world(3, 160);
        let mut seen = 0;
        for l in 0..crate::laws::laws().len() {
            let law = &crate::laws::laws()[l];
            let Some(way) = law.local else { continue };
            assert_eq!(law.modes.len(), 1, "{}", law.id);
            let Some(p) = (0..sim.polities.len()).find(|&p| sim.polities[p].alive && sim.regions[sim.polities[p].capital_region].mode == law.modes[0]) else { continue };
            let i = sim.polities[p].capital_region;
            let with = |on: bool| {
                let mut s = sim.clone();
                s.polities[p].purse.enacted.retain(|&x| crate::laws::laws()[x].local.is_none());
                if on {
                    s.polities[p].purse.enacted.push(l);
                }
                s.intel[p].n = 1000.0;
                s
            };
            let (custom, law_on) = (with(false), with(true));
            assert_eq!(custom.legal_share(i), LEGAL_CUSTOM);
            assert!((law_on.legal_share(i) - if way == 0 { LEGAL_HELD } else { LEGAL_LET_GO }).abs() < 1e-12, "{}", law.id);
            assert_eq!(law_on.posts(p) > custom.posts(p), way == 0, "{}: posts are for those sent", law.id);
            if way == 0 {
                let mut none = with(true);
                none.intel[p].n = 0.0;
                assert_eq!(none.legal_share(i), LEGAL_CUSTOM, "with nobody to send, custom holds");
            }
            seen += 1;
        }
        assert!(seen >= 6, "{seen} answers read");
        assert_eq!(crate::laws::laws().iter().filter(|l| l.local.is_some()).count(), 8);
    }

    /// The realm's hold, its force and its laws follow whoever has the offices.
    #[test]
    fn the_centres_orders_follow_the_holder() {
        let sim = world(3, 160);
        let i = province(&sim, Mode::Capitalist);
        let with = |stand, holder| {
            let mut s = sim.clone();
            s.offices[i] = held_by(stand, holder);
            s
        };
        let own = with(Stand::Rulers, ClassKind::Capital);
        let theirs = with(Stand::Others, ClassKind::PettyOwners);
        let ruled = with(Stand::Ruled, ClassKind::Proletariat);
        assert!(own.holders_hold(i) > 0.0 && theirs.holders_hold(i) < 0.0 && ruled.holders_hold(i) < 0.0);
        assert!(own.force_cost(i) == theirs.force_cost(i) && ruled.force_cost(i) > own.force_cost(i));
        let laws = 0..crate::laws::laws().len();
        assert!(laws.clone().all(|l| own.carried(i, l) == 1.0), "the rulers carry out their own laws");
        let p = sim.regions[i].polity;
        for l in laws {
            let k = sim.regions[i].class(ClassKind::Proletariat).unwrap();
            let s = sim.stance_at(p, Mode::Capitalist, ClassKind::Proletariat, sim.regions[i].classes[k].clarity, l);
            assert_eq!(ruled.carried(i, l) < 1.0, s < 0.0, "a law is left undone where its holders are against it, and only there");
            assert!(ruled.compliance_at(i, l) <= own.compliance_at(i, l));
        }
    }

    /// A charter outlasts the realm's law, and goes when the province does, with its chest and its
    /// guard (slice 4).
    #[test]
    fn a_charter_lasts_until_the_province_leaves() {
        let mut sim = world(3, 160);
        let i = province(&sim, Mode::Capitalist);
        let p = sim.regions[i].polity;
        let held = crate::laws::laws().iter().position(|l| l.id == "prefects").unwrap();
        sim.polities[p].purse.enacted.retain(|&x| crate::laws::laws()[x].local.is_none());
        sim.polities[p].purse.enacted.push(held);
        sim.intel[p].n = 1000.0;
        assert_eq!(sim.legal_share(i), LEGAL_HELD);
        let guard = |s: &Sim| s.regions[i].inst(InstKind::Militia);
        let plain = {
            let mut s = sim.clone();
            s.transition(i, Mode::Communal, "Revolution", "the test's", 161);
            assert_ne!(s.regions[i].polity, p);
            s
        };
        sim.charter_answer(i, 1);
        assert_eq!(sim.legal_share(i), LEGAL_LET_GO, "whatever the law");
        assert!(sim.stayed(i) > 0.0);
        let chest = 1000.0 * sim.stayed(i) / sim.regions[i].output;
        sim.transition(i, Mode::Communal, "Revolution", "the test's", 161);
        let q = sim.regions[i].polity;
        assert_ne!(q, p);
        assert!(!sim.chartered(i), "it was the old realm's charter");
        assert!((sim.polities[q].purse.treasury - plain.polities[q].purse.treasury - chest).abs() < 1e-9, "a year's keep goes with it");
        assert!(guard(&sim) > guard(&plain), "and its guard");
    }

    /// A dissolved local body passes to the order's own people and stays shut to the ruled for
    /// `SHUT_YEARS`; the question is asked only where they hold it with no charter (slice 4).
    #[test]
    fn a_dissolved_body_is_shut_to_the_ruled() {
        let clout = [(ClassKind::Proletariat, 0.6, 0.0, 0.0), (ClassKind::Capital, 0.4, 0.0, 0.0)];
        assert_eq!(office(Mode::Capitalist, &clout, false).unwrap().stand, Stand::Ruled);
        assert_eq!(office(Mode::Capitalist, &clout, true).unwrap().stand, Stand::Rulers);

        let mut sim = world(3, 160);
        let i = province(&sim, Mode::Capitalist);
        assert!(!sim.two_powers(i) || sim.offices[i].last().unwrap().stand == Stand::Ruled);
        sim.offices[i] = held_by(Stand::Ruled, ClassKind::Proletariat);
        assert!(sim.two_powers(i));
        let mut known = sim.clone();
        known.charter_answer(i, 1);
        assert!(!known.two_powers(i), "a charter settles it");
        sim.charter_answer(i, 2);
        for left in (0..SHUT_YEARS).rev() {
            assert_ne!(sim.tiers(i).unwrap().local.stand, Stand::Ruled);
            sim.tiers_year();
            assert_eq!(sim.shut_years(i), left);
        }
    }

    /// In a running world every region's books close: a share stays wherever there is a take and
    /// an order to keep it, and the seat's treasury is the poorer for it.
    #[test]
    fn a_running_world_keeps_its_share() {
        let sim = world(5, 120);
        let kept = (0..sim.regions.len()).filter(|&i| sim.stayed(i) > 0.0).count();
        let ordered = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode != Mode::Collapsed).count();
        assert!(kept * 10 >= ordered * 9, "{kept} of {ordered} regions kept something");
        assert!((0..sim.regions.len()).all(|i| sim.stayed(i) <= KEPT_MAX * sim.regions[i].output));
    }
}
