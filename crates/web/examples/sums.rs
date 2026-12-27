//! Prints the world checksum year by year for a few worlds, from the native build of the same
//! code the browser runs. `tools/same-engine.js` prints the same from the wasm; the two must match.
//! One world for each year a game can start in, because the later ones have more going on.
fn main() {
    for (seed, start) in [(11u32, 0), (77, 80), (4242, 160), (909, 240)] {
        strata_web::new_game_at(seed, -1, start);
        println!("{seed} map {:08x}", strata_web::map_print());
        println!("{seed} {start} {:08x}", strata_web::checksum());
        for y in 1..=40 {
            for _ in 0..360 {
                strata_web::step();
            }
            println!("{seed} {} {:08x}", start + y, strata_web::checksum());
        }
    }
}
