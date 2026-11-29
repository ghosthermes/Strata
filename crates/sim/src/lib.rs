//! Strata: the Historical Materialism Engine.
//! World gen and history simulation. No rendering dependencies.
pub mod heuristics;
pub mod history;
pub mod names;
pub mod org;
pub mod rng;
pub mod scriptlets;
pub mod site;
pub mod society;
pub mod world;

pub use history::{simulate, simulate_with, Chronicle};
