//! Name generation. Original syllables, mixing a Southeast Asian-inflected
//! register with sprawl slang, so the world reads as ours and no one else's.

use crate::rng::Rng;

const ONSET: &[&str] = &[
    "ka", "ma", "sa", "ta", "ri", "lu", "ba", "da", "ng", "ha", "ve", "zo", "ki", "pa", "su", "te",
    "ra", "mi", "an", "yo", "du", "kel", "sar", "tam", "bel", "kor", "lin", "vas", "hal", "dar",
];
const MID: &[&str] = &[
    "", "", "", "la", "ri", "na", "ka", "ya", "wa", "lo", "ma", "ti", "ru", "an", "en", "is",
];
const CODA: &[&str] = &[
    "n", "k", "r", "s", "t", "ng", "l", "m", "", "", "", "sh", "x", "an", "ok", "ir", "ul", "ay",
];
const PLACE_SUFFIX: &[&str] = &[
    " Reach", " Sprawl", " Flats", " Delta", " Stacks", " Ward", " Basin", " Hollow", " Spur",
    " Coast", " Rise", " Yards", " Marsh", "", "", "", "",
];

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}

pub fn word(rng: &mut Rng) -> String {
    let mut s = String::new();
    s.push_str(ONSET[rng.usize(ONSET.len())]);
    s.push_str(MID[rng.usize(MID.len())]);
    s.push_str(CODA[rng.usize(CODA.len())]);
    if s.len() < 4 {
        s.push_str(ONSET[rng.usize(ONSET.len())]);
    }
    cap(&s)
}

pub fn place(rng: &mut Rng) -> String {
    let w = word(rng);
    format!("{}{}", w, PLACE_SUFFIX[rng.usize(PLACE_SUFFIX.len())])
}

pub fn person(rng: &mut Rng) -> String {
    format!("{} {}", word(rng), word(rng))
}
