//! Zoom: world, region, site. The site level splits a region's capital into districts.
//!
//! Spatial nesting rule from the design: at any depth, parents sum their children. In v0
//! a district is a projection, not a simulation: every one of a region's 100-cell class
//! strips is dealt out cell by cell into districts by where that percentile can afford
//! to live and what work it does. So the districts always add back up to the region
//! exactly. v1 can make districts live (rents, policing, organising door to door) while
//! keeping the same sum rule, which is what the tests check.

use crate::history::{Region, Role, Sim};
use crate::society::{ClassKind, Mode, CELLS};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum DistrictKind {
    Heights,
    Keep,
    Market,
    Works,
    Docks,
    Tenements,
    Fields,
    Ruins,
    Commons,
}

impl DistrictKind {
    pub fn name(self) -> &'static str {
        match self {
            DistrictKind::Heights => "the Heights",
            DistrictKind::Keep => "the Keep",
            DistrictKind::Market => "the Market",
            DistrictKind::Works => "the Works",
            DistrictKind::Docks => "the Docks",
            DistrictKind::Tenements => "the Stacks",
            DistrictKind::Fields => "the Fields",
            DistrictKind::Ruins => "the Ruins",
            DistrictKind::Commons => "the Commons",
        }
    }
    pub fn glyph(self) -> char {
        match self {
            DistrictKind::Heights => '▲',
            DistrictKind::Keep => '♜',
            DistrictKind::Market => '$',
            DistrictKind::Works => '#',
            DistrictKind::Docks => '≈',
            DistrictKind::Tenements => '▒',
            DistrictKind::Fields => '"',
            DistrictKind::Ruins => '%',
            DistrictKind::Commons => '○',
        }
    }
}

#[derive(Clone, Debug)]
pub struct District {
    pub kind: DistrictKind,
    pub name: String,
    /// People living here.
    pub pop: f64,
    /// People here by class.
    pub by_class: Vec<(ClassKind, f64)>,
    /// Mean income here, in subsistence units.
    pub income: f64,
    /// Share of residents below subsistence.
    pub poor: f64,
    /// Local unrest: the region's unrest, concentrated where the poor are.
    pub unrest: f64,
}

/// Which districts a region's capital has, from its geography and its mode of production.
pub fn layout(r: &Region, river: bool, coast: bool, ruins: f64) -> Vec<DistrictKind> {
    use DistrictKind::*;
    let mut v = match r.mode {
        Mode::Tributary => vec![Keep, Market, Fields, Fields, Tenements],
        Mode::Capitalist => vec![Heights, Market, Works, Works, Tenements, Tenements],
        Mode::Directorate => vec![Heights, Works, Works, Tenements, Tenements],
        Mode::Communal => vec![Commons, Commons, Works, Fields, Market],
        Mode::Collapsed => vec![Keep, Ruins, Ruins, Tenements],
    };
    if river || coast {
        v.push(Docks);
    }
    if ruins > 0.3 && !v.contains(&Ruins) {
        v.push(Ruins);
    }
    v
}

/// Where a cell lives: by role, by how high its percentile sits, and what is on offer.
fn home(kinds: &[DistrictKind], role: Role, pct: usize, class: ClassKind, cell: usize) -> usize {
    use DistrictKind::*;
    let has = |k: DistrictKind| kinds.iter().position(|&x| x == k);
    let pick = |opts: &[DistrictKind]| -> usize {
        let found: Vec<usize> = opts.iter().filter_map(|&k| has(k)).collect();
        // spread a class over every district of the kinds it can use, by cell
        if found.is_empty() {
            0
        } else {
            let all: Vec<usize> = kinds
                .iter()
                .enumerate()
                .filter(|(_, k)| opts.contains(k))
                .map(|(i, _)| i)
                .collect();
            all[cell % all.len()]
        }
    };
    match (role, class) {
        (Role::Ruling, ClassKind::Lords) => pick(&[Keep]),
        (Role::Ruling, ClassKind::Cadre) => {
            if pct > 60 {
                pick(&[Heights, Commons])
            } else {
                pick(&[Commons, Works, Heights])
            }
        }
        (Role::Ruling, _) => pick(&[Heights]),
        (Role::Middle, _) => {
            if pct > 70 {
                pick(&[Heights, Market])
            } else {
                pick(&[Market, Docks])
            }
        }
        (_, ClassKind::Peasants) => {
            if pct < 15 {
                pick(&[Tenements, Ruins])
            } else {
                pick(&[Fields])
            }
        }
        (_, ClassKind::Commoners) => pick(&[Commons, Works, Fields, Docks]),
        (_, ClassKind::Unwaged) => pick(&[Ruins, Tenements]),
        _ => {
            if pct < 40 {
                pick(&[Tenements, Docks])
            } else {
                pick(&[Works, Tenements, Docks])
            }
        }
    }
}

impl Sim {
    /// The districts of a region's capital, right now.
    pub fn districts(&self, i: usize) -> Vec<District> {
        let r = &self.regions[i];
        let g = &self.world.regions[i];
        let kinds = layout(r, g.river_tiles > 0, g.coast_tiles > 0, g.ruins);
        let n = kinds.len();
        let mut pop = vec![0.0; n];
        let mut inc = vec![0.0; n];
        let mut poor = vec![0.0; n];
        let mut by: Vec<Vec<(ClassKind, f64)>> = vec![vec![]; n];
        for c in &r.classes {
            let per_cell = r.pop * c.share / CELLS as f64;
            let role = crate::history::role(c.kind);
            for k in 0..CELLS {
                let d = home(&kinds, role, k, c.kind, k).min(n - 1);
                let x = c.cell(k);
                pop[d] += per_cell;
                inc[d] += per_cell * x;
                if x < 1.0 {
                    poor[d] += per_cell;
                }
                match by[d].iter_mut().find(|(kk, _)| *kk == c.kind) {
                    Some(e) => e.1 += per_cell,
                    None => by[d].push((c.kind, per_cell)),
                }
            }
        }
        let region_poor: f64 = poor.iter().sum::<f64>() / r.pop.max(1.0);
        const QUAL: [&str; 4] = ["", "Lower ", "Old ", "Far "];
        (0..n)
            .map(|d| {
                let nth = kinds[..d].iter().filter(|&&k| k == kinds[d]).count();
                let base = kinds[d].name();
                let name = if nth == 0 {
                    base.to_string()
                } else {
                    format!("the {}{}", QUAL[nth.min(3)], &base[4..])
                };
                let p = pop[d].max(1e-9);
                let pf = poor[d] / p;
                District {
                    kind: kinds[d],
                    name,
                    pop: pop[d],
                    by_class: by[d].clone(),
                    income: inc[d] / p,
                    poor: pf,
                    unrest: (r.unrest
                        * if region_poor > 0.0 {
                            pf / region_poor
                        } else {
                            1.0
                        })
                    .min(1.0),
                }
            })
            .filter(|d| d.pop > 0.0)
            .collect()
    }
}
