//! Capital's surplus triangle, alone, outside the game.
//!
//! Approved design (2026-12-01): a triangle is two aspects in struggle and the mediation
//! their struggle passes through. Here the aspects are necessary labour (the wage share)
//! and surplus labour (its complement): two shares of one working day, so one rises only
//! as the other falls. The mediation is employment, the reserve army (Capital I ch. 25).
//! The ground it turns around is the plant: machines per worker rise, so the triangle
//! should spiral, not circle. Every quantity is hours of labour, people or machines.
//!
//! Run: cargo run --release -- [years] > run.csv

struct World {
    year: i32,
    /// people who must sell their labour-power
    people: f64,
    /// machines in place (use-values, not value)
    machines: f64,
    /// machines one worker is set to work with by the current technique
    technique: f64,
    /// value of the capital advanced, in hours of past labour
    capital: f64,
    /// necessary labour as a share of the working day (the wage share)
    wage: f64,
    /// share of last year's product that found a buyer
    sold: f64,
    /// hours of labour a new machine costs
    price: f64,
    last_crisis: i32,
    low_years: u32,
}

// Constants, each a material claim, not a balance knob.
const MACHINE_HOURS: f64 = 3.0; // hours of past labour in one machine at the start
const POP_GROWTH: f64 = 0.006; // people who must work for a wage, a year
const WEAR: f64 = 0.04; // machines and their value worn out a year (about 25 years of life)
const ALPHA: f64 = 0.5; // how much more a worker turns out with more machines
const CHEAPEN: f64 = 0.6; // how far rising productivity cheapens new machines (Capital III ch. 14, sec. 4)
const MECH_BASE: f64 = 0.005; // technique rises this much a year anyway (competition)
const MECH_WAGE: f64 = 0.15; // and faster when labour is dear (Capital I ch. 15)
const WAGE_PIVOT: f64 = 0.65;
const FULL: f64 = 0.9; // employment at which wages hold still
const BARGAIN: f64 = 6.0; // set so the cycle runs about ten years, Marx's decennial cycle (Capital I ch. 25)
// Subsistence at the start: seven tenths of the going wage share, the engine's own social
// measure of enough (want is measured against what the realm produces).
const SUBSISTENCE: f64 = 0.7 * START_WAGE;
const START_WAGE: f64 = 0.66;
// The one judgement left: how much of productivity's rise becomes customary need. It sets
// how long the counter-tendencies last before the cycle stalls (about two centuries here),
// so it is a pacing choice for Raven's taste, not a fact.
const MORAL: f64 = 0.8;
const R_LOW: f64 = 0.02; // below this rate of profit, owners stop investing
const R_HIGH: f64 = 0.12; // above this, they invest nearly all they can
const OWNERS_EAT: f64 = 0.25; // share of surplus the owners consume
const FLOOR_YEARS: u32 = 2; // years below the floor before the order breaks into crisis
const GLUT: f64 = 0.12; // the other limit: an eighth of the product finds no buyer (overproduction)
// The triangle's limit, derived, not chosen: the rate of profit at which even reinvesting
// everything the owners do not eat cannot replace worn plant and equip the new workers.
// Below it capital cannot reproduce itself on its own scale.
const R_FLOOR: f64 = (WEAR + POP_GROWTH) / (1.0 - OWNERS_EAT);

struct Year {
    employment: f64,
    rate: f64,
    composition: f64,
    idle: f64,
    tension: f64,
    crisis: bool,
}

impl World {
    fn new() -> Self {
        World { year: 0, people: 1000.0, machines: 880.0, technique: 1.0, capital: 2640.0, wage: START_WAGE, sold: 1.0, price: MACHINE_HOURS, last_crisis: -10, low_years: 0 }
    }

    fn step(&mut self) -> Year {
        self.year += 1;
        // The ground: technique rises, faster where labour is dear.
        let mech = MECH_BASE + MECH_WAGE * (self.wage - WAGE_PIVOT).max(0.0);
        self.technique *= 1.0 + mech;
        let productivity = self.technique.powf(ALPHA);
        // Jobs: what the machines can staff, at the share of plant that can sell its product.
        let jobs = self.machines / self.technique;
        let hired = (jobs * self.sold).min(self.people);
        let employment = hired / self.people;
        // The two aspects: one working day split into necessary and surplus labour.
        let necessary = self.wage * hired;
        let surplus = (1.0 - self.wage) * hired;
        let rate = surplus / self.capital.max(1.0);
        // Owners invest by how well capital pays.
        let will = ((rate - R_LOW) / (R_HIGH - R_LOW)).clamp(0.0, 1.0 - OWNERS_EAT);
        let invest = will * surplus;
        let eaten = OWNERS_EAT * surplus;
        // What is made but not bought: surplus neither invested nor eaten finds no buyer.
        let unsold = (surplus - invest - eaten).max(0.0);
        let product = necessary + surplus + WEAR * self.capital;
        self.sold = (1.0 - unsold / product.max(1.0)).clamp(0.5, 1.0);
        // Accumulation. New machines cost what they cost today, and productivity cheapens
        // them, which also cheapens the machines already in place (Capital III ch. 14 sec. 4).
        let price = MACHINE_HOURS / productivity.powf(CHEAPEN / ALPHA);
        self.capital *= price / self.price;
        self.price = price;
        self.capital += invest - WEAR * self.capital;
        self.machines += invest / price - WEAR * self.machines;
        // The mediation: the reserve army disciplines the wage, with a lag (Capital I ch. 25).
        self.wage += self.wage * BARGAIN * (employment - FULL) * 0.5;
        // The floor is a real wage, not a share: what workers need to reproduce themselves,
        // which has a historical and moral element (Capital I ch. 6) and so rises with
        // productivity, but more slowly than it. The relative wage can fall while the real
        // wage rises (Wage Labour and Capital), but not without limit.
        let floor = SUBSISTENCE / productivity.powf(1.0 - MORAL);
        self.wage = self.wage.clamp(floor, 0.95);
        self.people *= 1.0 + POP_GROWTH;
        // The limit and the rupture: below the floor long enough, capital is devalued
        // (Capital III ch. 15): plant written off, firms broken, wages pushed down.
        let tension = ((R_HIGH - rate) / (R_HIGH - R_FLOOR)).clamp(0.0, 1.5);
        self.low_years = if rate < R_FLOOR || 1.0 - self.sold > GLUT { self.low_years + 1 } else { 0 };
        let crisis = self.low_years >= FLOOR_YEARS && self.year - self.last_crisis >= 4;
        if crisis {
            self.capital *= 0.65;
            self.machines *= 0.95;
            self.wage *= 0.94;
            // the crash clears the unsold stocks: the glut is destroyed, not sold
            self.sold = 1.0;
            self.last_crisis = self.year;
            self.low_years = 0;
        }
        let composition = self.capital / necessary.max(1.0);
        Year { employment, rate, composition, idle: 1.0 - self.sold, tension, crisis }
    }
}

fn main() {
    let years: i32 = std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(300);
    let mut w = World::new();
    println!("year,wage_share,employment,profit_rate,technique,composition,idle,tension,crisis");
    for _ in 0..years {
        let y = w.step();
        println!(
            "{},{:.4},{:.4},{:.4},{:.4},{:.3},{:.4},{:.3},{}",
            w.year, w.wage, y.employment, y.rate, w.technique, y.composition, y.idle, y.tension, y.crisis as u8
        );
    }
}
