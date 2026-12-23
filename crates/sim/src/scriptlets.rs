//! Scriptlets: staged chunks read from `data/chunks.txt`.
//!
//! The sim decides whether and when (each chunk's `when` gates read sim stats); the chunk
//! decides how the event looks and applies small material nudges. Chunks never call one
//! another. They interlock only through the stats they read and write. Every chunk must
//! give a reason and a retirement condition, and the whole layer can be switched off
//! (`Sim::scriptlets_on`) so the emergence tests can check that history still works
//! without it.

use crate::history::Sim;
use crate::rng::Rng;
use crate::society::{EventKind, InstKind, Mode, Sub};
use std::sync::OnceLock;

const SOURCE: &str = include_str!("../data/chunks.txt");
/// Budget: at most this many chunks may start anywhere in the world each year.
pub const STARTS_PER_YEAR: usize = 3;
/// The same chunk cannot recur in a region within this many years.
pub const COOLDOWN: i32 = 15;

#[derive(Clone, Debug)]
pub struct Cond {
    pub var: String,
    pub greater: bool,
    pub value: f64,
}

#[derive(Clone, Debug)]
pub struct Effect {
    pub var: String,
    pub delta: f64,
}

#[derive(Clone, Debug)]
pub struct Stage {
    pub name: String,
    pub gates: Vec<Cond>,
    pub ok_text: String,
    pub fail_text: String,
    pub ok: Vec<Effect>,
    pub fail: Vec<Effect>,
}

#[derive(Clone, Debug)]
pub struct ChunkDef {
    pub id: String,
    pub why: String,
    pub retire: String,
    pub attach: Option<InstKind>,
    pub modes: Vec<Mode>,
    pub when: Vec<Cond>,
    pub chance: f64,
    pub cooldown: i32,
    pub cast_role: String,
    pub cast_sub: Sub,
    pub stages: Vec<Stage>,
}

#[derive(Clone, Debug)]
pub struct Active {
    pub def: usize,
    pub stage: usize,
    pub leader: usize,
    pub inst: Option<usize>,
}

fn inst_kind(s: &str) -> Option<InstKind> {
    Some(match s {
        "union" => InstKind::Union,
        "sect" => InstKind::Sect,
        "council" => InstKind::Council,
        "militia" => InstKind::Militia,
        "ration" => InstKind::RationLaw,
        "cartel" => InstKind::Cartel,
        "guild" => InstKind::CourierGuild,
        _ => return None,
    })
}

fn mode(s: &str) -> Option<Mode> {
    Some(match s {
        "tributary" => Mode::Tributary,
        "capitalist" => Mode::Capitalist,
        "communal" => Mode::Communal,
        "directorate" => Mode::Directorate,
        "collapsed" => Mode::Collapsed,
        _ => return None,
    })
}

fn conds(s: &str) -> Vec<Cond> {
    s.split(',')
        .filter_map(|c| {
            let c = c.trim();
            if c.is_empty() {
                return None;
            }
            let (var, greater, val) = if let Some((a, b)) = c.split_once('>') {
                (a, true, b)
            } else if let Some((a, b)) = c.split_once('<') {
                (a, false, b)
            } else {
                panic!("chunks.txt: bad gate `{c}`");
            };
            Some(Cond { var: var.trim().to_string(), greater, value: val.trim().parse().unwrap_or_else(|_| panic!("chunks.txt: bad number in `{c}`")) })
        })
        .collect()
}

pub(crate) fn effects(s: &str) -> Vec<Effect> {
    s.split(',')
        .filter_map(|e| {
            let e = e.trim();
            if e.is_empty() {
                return None;
            }
            let (var, num) = e.rsplit_once(' ').unwrap_or_else(|| panic!("chunks.txt: bad effect `{e}`"));
            Some(Effect { var: var.trim().to_string(), delta: match num.trim().strip_prefix('@') {
                // (a figure kept on the balance sheet, `data/balance.txt`, named here)
                Some(name) => crate::balance::sheet().named(name).unwrap_or_else(|| panic!("the balance sheet has no `{name}`, named in `{e}`")),
                None => num.trim().parse().unwrap_or_else(|_| panic!("chunks.txt: bad number in `{e}`")),
            } })
        })
        .collect()
}

pub fn parse(src: &str) -> Vec<ChunkDef> {
    let mut out: Vec<ChunkDef> = vec![];
    for line in src.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            out.push(ChunkDef {
                id: line[1..line.len() - 1].to_string(),
                why: String::new(),
                retire: String::new(),
                attach: None,
                modes: vec![],
                when: vec![],
                chance: 0.1,
                cooldown: COOLDOWN,
                cast_role: "ex".into(),
                cast_sub: Sub::Vanguard,
                stages: vec![],
            });
            continue;
        }
        let Some((k, v)) = line.split_once('=') else { panic!("chunks.txt: bad line `{line}`") };
        let (k, v) = (k.trim(), v.trim());
        let d = out.last_mut().expect("chunks.txt: key before any [chunk]");
        match k {
            "why" => d.why = v.into(),
            "retire" => d.retire = v.into(),
            "attach" => d.attach = inst_kind(v),
            "modes" => d.modes = v.split_whitespace().filter_map(mode).collect(),
            "when" => d.when = conds(v),
            "chance" => d.chance = v.parse().expect("chunks.txt: chance"),
            "cooldown" => d.cooldown = v.parse().expect("chunks.txt: cooldown"),
            "cast" => {
                let mut it = v.split_whitespace();
                d.cast_role = it.next().unwrap_or("ex").into();
                d.cast_sub = match it.next().unwrap_or("vanguard") {
                    "aware" => Sub::Aware,
                    "reaction" => Sub::Reaction,
                    "atomised" => Sub::Atomised,
                    _ => Sub::Vanguard,
                };
            }
            "stage" => {
                let p: Vec<&str> = v.split('|').map(|x| x.trim()).collect();
                let get = |i: usize| p.get(i).cloned().unwrap_or("");
                d.stages.push(Stage {
                    name: get(0).into(),
                    gates: conds(get(1)),
                    ok_text: get(2).into(),
                    fail_text: get(3).into(),
                    ok: effects(get(4)),
                    fail: effects(get(5)),
                });
            }
            _ => panic!("chunks.txt: unknown key `{k}`"),
        }
    }
    for d in &out {
        assert!(!d.why.is_empty() && !d.retire.is_empty(), "chunk {} must say why it exists and when to retire it", d.id);
        assert!(!d.stages.is_empty(), "chunk {} has no stages", d.id);
    }
    out
}

pub fn defs() -> &'static [ChunkDef] {
    static DEFS: OnceLock<Vec<ChunkDef>> = OnceLock::new();
    DEFS.get_or_init(|| parse(SOURCE))
}

impl Sim {
    fn chunk_var(&self, i: usize, inst: Option<usize>, var: &str, rng: &mut Rng) -> f64 {
        let r = &self.regions[i];
        let ex = r.exploited();
        let ru = r.ruling();
        match var {
            "roll" => rng.f64(),
            "inst" => inst.map(|k| r.insts[k].strength).unwrap_or(0.0),
            "ex.org" => ex.map(|e| r.classes[e].org).unwrap_or(0.0),
            "ex.clarity" => ex.map(|e| r.classes[e].clarity).unwrap_or(0.0),
            "ruling.org" => ru.map(|e| r.classes[e].org).unwrap_or(0.0),
            "strain" => r.tension,
            "resonance" => r.resonance,
            "unrest" => r.unrest,
            "repression" => r.repression(),
            "famine" => if r.famine { 1.0 } else { 0.0 },
            "w" => r.w,
            "tribute" => r.tribute,
            other => match inst_kind(other) {
                Some(k) => r.inst(k),
                None => panic!("chunks.txt: unknown variable `{other}`"),
            },
        }
    }

    fn chunk_holds(&self, i: usize, inst: Option<usize>, gates: &[Cond], rng: &mut Rng) -> bool {
        gates.iter().all(|g| {
            let x = self.chunk_var(i, inst, &g.var, rng);
            if g.greater { x > g.value } else { x < g.value }
        })
    }

    pub(crate) fn chunk_apply(&mut self, i: usize, inst: Option<usize>, fx: &[Effect]) {
        for f in fx.iter().filter(|f| f.var == "settle") {
            self.send_settlers(i, f.delta);
        }
        for f in fx.iter().filter(|f| f.var == "sendback") {
            self.turn_back(i, f.delta);
        }
        for f in fx.iter().filter(|f| f.var == "enclosed" || f.var == "tenants") {
            self.unenclose(i, &f.var, f.delta);
        }
        let r = &mut self.regions[i];
        for f in fx {
            let ex = r.exploited();
            let ru = r.ruling();
            let clamp01 = |x: f64| x.clamp(0.01, 0.99);
            match f.var.as_str() {
                "ex.org" => if let Some(e) = ex { r.classes[e].org = clamp01(r.classes[e].org + f.delta) },
                "ex.clarity" => if let Some(e) = ex { r.classes[e].clarity = clamp01(r.classes[e].clarity + f.delta) },
                "ruling.org" => if let Some(e) = ru { r.classes[e].org = clamp01(r.classes[e].org + f.delta) },
                "unrest" => r.sway(f.delta),
                // dearer or cheaper bread: it stays in the market's memory of want, as a bad season does
                "hunger" => {
                    r.market.want = (r.market.want + f.delta).clamp(-0.5, 1.0);
                    r.deprivation = (r.deprivation + f.delta).clamp(0.0, 1.0);
                }
                "w" => r.w = (r.w + f.delta).clamp(0.3, 0.97),
                // hands taken on: employment in the wage pool (newcomers set to work, item 418)
                "v" => r.v = (r.v + f.delta).clamp(0.45, 0.995),
                "tribute" => r.tribute = (r.tribute + f.delta).clamp(0.03, 0.4),
                // the villages bound to the soil (`Triangles::bound`), as the lords' courts tie them
                // the foreign engineers' years here (`skills.rs`, item 440)
                "engineers" => r.engineers = r.engineers.max(f.delta * crate::skills::ENGINEERS),
                "bound" => r.tri.bound = (r.tri.bound + f.delta).clamp(0.0, 1.0),
                "inst" => if let Some(k) = inst { r.insts[k].strength = (r.insts[k].strength + f.delta).clamp(0.0, 1.0) },
                "tools" => r.tools *= 1.0 + f.delta,
                "capacity" => r.capacity *= 1.0 + f.delta,
                "pop" => r.pop *= 1.0 + f.delta,
                "cadre.org" => if let Some(c) = r.class(crate::society::ClassKind::Cadre) { r.classes[c].org = clamp01(r.classes[c].org + f.delta) },
                "militia" | "union" | "sect" | "council" => {
                    let kind = inst_kind(&f.var).unwrap();
                    if let Some(x) = r.insts.iter_mut().find(|x| x.kind == kind && x.dissolved.is_none()) {
                        x.strength = (x.strength + f.delta).clamp(0.0, 1.0);
                    }
                }
                // a school in every district is built by the law that orders it (`Sim::schools_by_law`)
                // settlers sent to the realm's open land (`Sim::send_settlers`, done above)
                "settle" | "sendback" | "enclosed" | "tenants" => {}
                "school" => {}
                // a trade taught year on year (`Sim::standing_laws`): nothing happens the day it passes
                "bench" => {}
                // what the ruled can learn of their conditions (item 288: the old pushes on their
                // clarity became this, so a law or an answer teaches through what people can see)
                "info" => r.info_base = (r.info_base + f.delta).clamp(0.05, 1.5),
                other => panic!("chunks.txt: cannot change `{other}`"),
            }
        }
    }

    /// Settle the new lands (item 418, release 2): the realm pays to move a share of region
    /// `i`'s peasants and commoners to the region of the realm, under the same order, with the
    /// most land to spare. Thesis: the state can move people to the land faster than hunger
    /// does. Counter: settlers sent where the land is no better than home only carry their
    /// hunger with them. Synthesis: they go only from a fuller region to an emptier one, and no
    /// further than leaves the two as full as each other. The order there sorts them as it sorts
    /// every newcomer (`migration.rs`).
    pub(crate) fn send_settlers(&mut self, i: usize, share: f64) {
        let (p, mode) = (self.regions[i].polity, self.regions[i].mode);
        if !matches!(mode, crate::society::Mode::Tributary | crate::society::Mode::Communal) || share <= 0.0 {
            return;
        }
        let load = |r: &crate::history::Region| r.pop / r.capacity.max(1.0);
        let Some(j) = (0..self.regions.len())
            .filter(|&j| j != i && self.regions[j].polity == p && self.regions[j].mode == mode)
            .min_by(|&a, &b| load(&self.regions[a]).partial_cmp(&load(&self.regions[b])).unwrap().then(a.cmp(&b)))
        else {
            return;
        };
        let (a, b) = (&self.regions[i], &self.regions[j]);
        if load(a) <= load(b) {
            return;
        }
        let farmers: f64 = a.classes.iter().filter(|c| matches!(c.kind, crate::society::ClassKind::Peasants | crate::society::ClassKind::Commoners)).map(|c| c.share).sum::<f64>() * a.pop;
        let level = (a.pop * b.capacity - b.pop * a.capacity) / (a.capacity + b.capacity).max(1.0);
        let m = (share * farmers).min(level).max(0.0);
        self.regions[i].pop -= m;
        self.regions[j].pop += m;
    }

    fn chunk_text(&self, i: usize, inst: Option<usize>, leader: usize, t: &str) -> String {
        let r = &self.regions[i];
        let inst_name = inst.map(|k| r.insts[k].name.clone()).unwrap_or_default();
        t.replace("{region}", &r.name).replace("{leader}", &self.figures[leader].name).replace("{inst}", &inst_name)
    }

    pub(crate) fn step_scriptlets(&mut self, year: i32) {
        if !self.scriptlets_on {
            return;
        }
        let defs = defs();
        let mut rng = self.chunk_rng.clone();
        // advance running chunks: one stage a year
        for i in 0..self.regions.len() {
            let running = std::mem::take(&mut self.regions[i].data_chunks);
            let mut keep = vec![];
            for mut a in running {
                let d = &defs[a.def];
                // a chunk dies with its institution or its mode
                if !d.modes.contains(&self.regions[i].mode) || a.inst.map(|k| self.regions[i].insts[k].dissolved.is_some()).unwrap_or(false) {
                    continue;
                }
                let st = &d.stages[a.stage];
                let held = self.chunk_holds(i, a.inst, &st.gates, &mut rng);
                let (text, fx) = if held { (&st.ok_text, &st.ok) } else { (&st.fail_text, &st.fail) };
                self.chunk_apply(i, a.inst, fx);
                if !text.is_empty() {
                    let t = format!("Year {}: {}", year, self.chunk_text(i, a.inst, a.leader, text));
                    self.event(year, Some(i), EventKind::Action, t, vec![a.leader]);
                }
                a.stage += 1;
                if held && a.stage < d.stages.len() {
                    keep.push(a);
                }
            }
            self.regions[i].data_chunks = keep;
        }
        // start new ones, within the budget
        let mut started = 0;
        for i in 0..self.regions.len() {
            // (under a new hand what is staged, the purge, the march, the congress, begins by her
            // exposure, and otherwise waits: `player::WHEEL_YEARS`)
            if started >= STARTS_PER_YEAR || !self.regions[i].data_chunks.is_empty() || !self.let_through(i) {
                continue;
            }
            for (di, d) in defs.iter().enumerate() {
                if !d.modes.contains(&self.regions[i].mode) {
                    continue;
                }
                if self.regions[i].chunk_last.get(&di).map(|&y| year - y < d.cooldown).unwrap_or(false) {
                    continue;
                }
                let inst = match d.attach {
                    Some(k) => match self.regions[i].insts.iter().position(|x| x.kind == k && x.dissolved.is_none()) {
                        Some(p) => Some(p),
                        None => continue,
                    },
                    None => None,
                };
                if !self.chunk_holds(i, inst, &d.when, &mut rng) || !rng.chance(d.chance) {
                    continue;
                }
                let r = &self.regions[i];
                let class = match d.cast_role.as_str() {
                    "ruling" => r.ruling().map(|c| r.classes[c].kind),
                    _ => r.exploited().map(|c| r.classes[c].kind),
                };
                let Some(class) = class else { continue };
                let leader = self.figure(i, class, d.cast_sub, year);
                self.regions[i].data_chunks.push(Active { def: di, stage: 0, leader, inst });
                self.regions[i].chunk_last.insert(di, year);
                started += 1;
                break;
            }
        }
        self.chunk_rng = rng;
    }
}
