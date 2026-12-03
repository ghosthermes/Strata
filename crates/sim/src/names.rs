//! Name generation by culture. Each culture draws its own sound inventory from one of
//! several original phonologies, so neighbouring regions sound related and distant
//! ones sound foreign. Nothing here copies a real language list.

use crate::rng::Rng;

struct Phonology {
    onset: &'static [&'static str],
    mid: &'static [&'static str],
    coda: &'static [&'static str],
    suffix: &'static [&'static str],
}

const FAMILIES: [Phonology; 5] = [
    // open syllables, archipelago register
    Phonology {
        onset: &[
            "ka", "ma", "sa", "ta", "ri", "lu", "ba", "da", "ng", "ha", "pa", "su", "te", "mi",
            "yo", "du", "bu", "ti",
        ],
        mid: &[
            "", "", "la", "ri", "na", "ka", "ya", "wa", "lo", "ma", "ti", "an",
        ],
        coda: &["n", "k", "ng", "", "", "an", "ay", "ok", "ir", "ul", "s"],
        suffix: &[" Reach", " Delta", " Coast", " Basin", " Marsh", "", "", ""],
    },
    // hard clusters, sprawl slang
    Phonology {
        onset: &[
            "kr", "vor", "zd", "dra", "kel", "sar", "tam", "brak", "gor", "stra", "vek", "hax",
            "rus", "dok",
        ],
        mid: &["", "", "", "e", "o", "ra", "ik", "us"],
        coda: &["x", "k", "t", "sk", "rd", "", "", "z", "nt", "rk"],
        suffix: &[" Stacks", " Yards", " Sprawl", " Ward", " Spur", "", ""],
    },
    // soft vowels, highland register
    Phonology {
        onset: &[
            "li", "ae", "ou", "ve", "si", "el", "an", "yo", "ilu", "ma", "ne", "lo", "sae",
        ],
        mid: &["", "a", "e", "ri", "ly", "va", "en", "is"],
        coda: &["", "", "l", "n", "th", "s", "re", "ien"],
        suffix: &[" Rise", " Hollow", " Vale", " Fall", "", "", ""],
    },
    // long syllables, river register
    Phonology {
        onset: &[
            "haa", "dar", "mor", "bel", "lin", "vas", "hal", "kor", "ram", "sul", "taar", "zan",
        ],
        mid: &["", "", "a", "u", "ab", "im", "ar"],
        coda: &["", "m", "d", "ab", "an", "ul", "esh", "ir"],
        suffix: &[" Flats", " Ford", " Banks", " Basin", "", "", ""],
    },
    // clipped, machine-age register
    Phonology {
        onset: &[
            "ok", "ix", "un", "ab", "ze", "qu", "ty", "ry", "jo", "ce", "ny",
        ],
        mid: &["", "", "o", "e", "a"],
        coda: &["", "o", "n", "t", "x", "en", "ia"],
        suffix: &[" Grid", " Block", " Line", " Node", "", ""],
    },
];

#[derive(Clone, Debug)]
pub struct Culture {
    pub name: String,
    pub family: usize,
    onset: Vec<&'static str>,
    mid: Vec<&'static str>,
    coda: Vec<&'static str>,
    suffix: Vec<&'static str>,
    /// Family name first, as many sprawl cultures write it.
    pub surname_first: bool,
}

fn pick(rng: &mut Rng, from: &[&'static str], keep: f64) -> Vec<&'static str> {
    let mut v: Vec<&'static str> = from.iter().cloned().filter(|_| rng.chance(keep)).collect();
    if v.len() < 3 {
        v = from.to_vec();
    }
    v
}

impl Culture {
    pub fn new(rng: &mut Rng, family: usize) -> Self {
        let f = &FAMILIES[family % FAMILIES.len()];
        let mut c = Culture {
            name: String::new(),
            family,
            onset: pick(rng, f.onset, 0.65),
            mid: pick(rng, f.mid, 0.75),
            coda: pick(rng, f.coda, 0.7),
            suffix: f.suffix.to_vec(),
            surname_first: rng.chance(0.4),
        };
        c.name = c.word(rng);
        c
    }

    pub fn word(&self, rng: &mut Rng) -> String {
        let mut s = String::new();
        let mut parts = vec![
            self.onset[rng.usize(self.onset.len())],
            self.mid[rng.usize(self.mid.len())],
            self.coda[rng.usize(self.coda.len())],
        ];
        if parts.concat().trim_matches('-').len() < 4 {
            parts.push(self.onset[rng.usize(self.onset.len())]);
        }
        for p in parts {
            // never stack two consonant clusters: a vowel goes between them
            let ends_c = s
                .chars()
                .last()
                .map(|c| !is_vowel(c) && c != '-')
                .unwrap_or(false);
            let starts_c = p
                .chars()
                .next()
                .map(|c| !is_vowel(c) && c != '-')
                .unwrap_or(false);
            let cluster = s.chars().rev().take(2).filter(|c| !is_vowel(*c)).count()
                + p.chars().take(2).filter(|c| !is_vowel(*c)).count();
            if ends_c && starts_c && cluster > 2 {
                s.push(self.vowel(rng));
            }
            s.push_str(p);
        }
        cap(&mend(s.trim_matches('-')))
    }

    fn vowel(&self, rng: &mut Rng) -> char {
        const V: [char; 5] = ['a', 'e', 'i', 'o', 'u'];
        V[(self.family + rng.usize(3)) % 5]
    }

    pub fn place(&self, rng: &mut Rng) -> String {
        format!(
            "{}{}",
            self.word(rng),
            self.suffix[rng.usize(self.suffix.len())]
        )
    }

    pub fn person(&self, rng: &mut Rng) -> String {
        format!("{} {}", self.word(rng), self.word(rng))
    }
}

/// Syllables thrown together now and then spell a word nobody wants on a map. Such a word has
/// its last vowel moved on by one until it is clear. No dice are rolled, so every other name
/// in the world stays as it was.
fn mend(word: &str) -> String {
    const WHOLE: [&str; 22] = [
        "anal", "anus", "arse", "ass", "cum", "tit", "tits", "sex", "fag", "homo", "poo", "poop",
        "pee", "wank", "dong", "dick", "cock", "crap", "coon", "spic", "turd", "nob",
    ];
    const PART: [&str; 11] = [
        "fuck", "shit", "cunt", "nigg", "rape", "nazi", "whore", "slut", "penis", "vagin", "bitch",
    ];
    const NEXT: [(char, char); 6] = [
        ('a', 'e'),
        ('e', 'i'),
        ('i', 'o'),
        ('o', 'u'),
        ('u', 'a'),
        ('y', 'e'),
    ];
    let mut w: Vec<char> = word.to_lowercase().chars().collect();
    for _ in 0..6 {
        let s: String = w.iter().collect();
        if !WHOLE.contains(&s.as_str()) && !PART.iter().any(|p| s.contains(p)) {
            break;
        }
        match w.iter().rposition(|c| is_vowel(*c)) {
            Some(i) => {
                w[i] = NEXT
                    .iter()
                    .find(|n| n.0 == w[i])
                    .map(|n| n.1)
                    .unwrap_or('e')
            }
            None => break,
        }
    }
    w.iter().collect()
}

fn is_vowel(c: char) -> bool {
    matches!(c, 'a' | 'e' | 'i' | 'o' | 'u' | 'y')
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}

/// A culture-free word, for things that belong to no one place.
pub fn word(rng: &mut Rng) -> String {
    Culture::new(rng, 0).word(rng)
}

#[cfg(test)]
mod tests {
    use super::mend;

    #[test]
    fn unfortunate_words_are_mended_and_others_left_alone() {
        assert_eq!(mend("anal"), "anel");
        assert_eq!(mend("ass"), "ess");
        assert_eq!(mend("miloay"), "miloay");
        assert_eq!(mend("analyth"), "analyth");
        assert!(!mend("ashit").contains("shit"));
    }
}
