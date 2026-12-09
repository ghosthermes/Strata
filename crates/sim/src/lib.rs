//! Strata: the Historical Materialism Engine.
//! World gen and history simulation. No rendering dependencies.
pub mod abroad;
pub mod bite;
pub mod births;
pub mod debt;
pub mod det;
pub mod dilemmas;
pub mod enclosure;
pub mod acts;
pub mod causes;
pub mod goods;
pub mod ground;
pub mod works;
pub mod heuristics;
pub mod history;
pub mod json;
pub mod land;
pub mod laws;
pub mod migration;
pub mod names;
pub mod org;
pub mod owners;
pub mod plant;
pub mod remake;
pub mod player;
pub mod rng;
pub mod rulers;
pub mod scriptlets;
pub mod site;
pub mod skills;
pub mod superstructure;
pub mod society;
pub mod triangles;
pub mod war;
pub mod weather;
pub mod world;

pub use history::{simulate, simulate_with, Chronicle};
