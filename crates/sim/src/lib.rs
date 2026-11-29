//! Strata: the Historical Materialism Engine.
//! World gen and history simulation. No rendering dependencies.
pub mod history;
pub mod names;
pub mod rng;
pub mod society;
pub mod world;

pub use history::{simulate, Chronicle};
