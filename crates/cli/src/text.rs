//! Page text as data (item 345). Thesis: the page's words are part of the game's design and
//! should sit where a writer can reach them. Counter: the page is one file that runs with no
//! server, so it cannot read files at run time. Synthesis: the words live in
//! `crates/cli/assets/text/*.txt` and the build turns them into one JSON object, `TEXT`, set into
//! the page. The format is the engine's data format, kept small: `[key]`, then `name = value`.

use crate::figures;

/// The text files, by the name the page reads them under (`TEXT.<name>`).
pub const FILES: &[(&str, &str)] = &[
    ("glossary", include_str!("../assets/text/glossary.txt")),
    ("about", include_str!("../assets/text/about.txt")),
    ("goods", include_str!("../assets/text/goods.txt")),
    ("seats", include_str!("../assets/text/seats.txt")),
    ("help", include_str!("../assets/text/help.txt")),
    ("tutorial", include_str!("../assets/text/tutorial.txt")),
    ("codex", include_str!("../assets/text/codex.txt")),
];

/// The voices of the flavour guide. Every entry names one.
const VOICES: &[&str] = &["Seat", "Engine", "Record"];

pub struct Entry {
    pub key: String,
    pub voice: String,
    pub title: Option<String>,
    pub text: Vec<String>,
    /// The codex's own fields (`EXTRA`), each a list of lines in order. Empty in every other file.
    pub extra: Vec<(&'static str, Vec<String>)>,
}

/// What only a codex entry carries: the part of the book it opens, the sentence, woodcut and three
/// corners it opens on, its numbered steps, what the
/// player can do, the exact rules behind it, the engine's own lists under them (`figures::tables`) and the order they
/// are read for, the pages it is found on, and the entries it leads to.
const EXTRA: &[&str] = &["part", "hook", "plate", "corner", "step", "do", "rule", "order", "table", "page", "see"];

/// One file's entries, in order. Panics with the file and line on anything malformed, so a slip
/// in the words stops the build rather than reaching the page.
pub fn parse(name: &str, src: &str) -> Vec<Entry> {
    let mut out: Vec<Entry> = Vec::new();
    for (i, raw) in src.lines().enumerate() {
        let line = raw.trim();
        let at = || format!("text/{name}.txt line {}", i + 1);
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some(k) = line.strip_prefix('[').and_then(|l| l.strip_suffix(']')) {
            assert!(!k.is_empty() && !k.chars().all(|c| c.is_ascii_digit()), "{}: a key must not be empty or all digits", at());
            assert!(out.iter().all(|e| e.key != k), "{}: key [{k}] is used twice", at());
            out.push(Entry { key: k.to_string(), voice: String::new(), title: None, text: Vec::new(), extra: Vec::new() });
            continue;
        }
        let (field, value) = line.split_once(" = ").unwrap_or_else(|| panic!("{}: expected `name = value`", at()));
        let e = out.last_mut().unwrap_or_else(|| panic!("{}: a field before any [key]", at()));
        match field {
            "voice" => {
                assert!(VOICES.contains(&value), "{}: voice must be one of {VOICES:?}", at());
                e.voice = value.to_string();
            }
            "title" => e.title = Some(value.to_string()),
            "text" => e.text.push(value.to_string()),
            _ => {
                let k = EXTRA.iter().copied().find(|k| name == "codex" && *k == field).unwrap_or_else(|| panic!("{}: unknown field `{field}`", at()));
                match e.extra.iter_mut().find(|x| x.0 == k) {
                    Some(x) => x.1.push(value.to_string()),
                    None => e.extra.push((k, vec![value.to_string()])),
                }
            }
        }
    }
    for e in &out {
        assert!(!e.voice.is_empty(), "text/{name}.txt [{}]: no voice", e.key);
        assert!(!e.text.is_empty(), "text/{name}.txt [{}]: no text", e.key);
    }
    out
}

fn jstr(s: &str) -> String {
    let mut o = String::with_capacity(s.len() + 2);
    o.push('"');
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            // never let the words close the script they sit in
            '<' => o.push_str("\\u003c"),
            '\u{2028}' => o.push_str("\\u2028"),
            '\u{2029}' => o.push_str("\\u2029"),
            c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
            c => o.push(c),
        }
    }
    o.push('"');
    o
}

/// Every file as one JSON object: `{"glossary": {"rotor": {"voice": .., "title": .., "text": [..]}, ..}, ..}`.
pub fn json() -> String {
    let files: Vec<String> = FILES
        .iter()
        .map(|(name, src)| {
            let entries: Vec<String> = parse(name, src)
                .iter()
                .map(|e| {
                    let title = e.title.as_ref().map(|t| format!(",\"title\":{}", jstr(t))).unwrap_or_default();
                    let text: Vec<String> = e.text.iter().map(|t| jstr(t)).collect();
                    let extra: String = e.extra.iter().map(|(k, v)| format!(",\"{k}\":[{}]", v.iter().map(|t| jstr(&if *k == "rule" { figures::fill(t) } else { t.clone() })).collect::<Vec<_>>().join(","))).collect();
                    format!("{}:{{\"voice\":{}{},\"text\":[{}]{}}}", jstr(&e.key), jstr(&e.voice), title, text.join(","), extra)
                })
                .collect();
            format!("{}:{{{}}}", jstr(name), entries.join(","))
        })
        .collect();
    format!("{{{},\"codexTables\":{{{}}}}}", files.join(","), tables())
}

/// The engine's own lists for the codex, `{"works": [[order or -1, name, figures, what it does], ..], ..}`:
/// a law or a building added there is in the codex the same day, in the same words.
fn tables() -> String {
    figures::tables()
        .iter()
        .map(|(name, rows)| {
            let rows: Vec<String> = rows.iter().map(|(m, a, b, c)| format!("[{m},{},{},{}]", jstr(a), jstr(b), jstr(c))).collect();
            format!("{}:[{}]", jstr(name), rows.join(","))
        })
        .collect::<Vec<_>>()
        .join(",")
}

#[cfg(test)]
mod tests {
    #[test]
    fn every_file_parses_and_escapes() {
        let j = super::json();
        assert!(j.starts_with("{\"glossary\":{"));
        assert!(!j.contains('<'), "a < reached the page unescaped");
    }

    /// A codex entry that points at another must point at one that exists, or the reader meets a
    /// door that is not there; and every entry says what it leads to.
    #[test]
    fn the_codex_leads_somewhere() {
        let src = super::FILES.iter().find(|f| f.0 == "codex").unwrap().1;
        let all = super::parse("codex", src);
        let field = |e: &super::Entry, k: &str| e.extra.iter().find(|x| x.0 == k).map(|x| x.1.clone()).unwrap_or_default();
        let tables = crate::figures::tables();
        assert!(!field(&all[0], "part").is_empty(), "the first entry opens the first part");
        for e in &all {
            assert!(e.title.is_some(), "[{}] has no title", e.key);
            let see = field(e, "see").join(", ");
            assert!(!see.is_empty(), "[{}] leads nowhere", e.key);
            for k in see.split(", ") {
                assert!(k != e.key && all.iter().any(|x| x.key == k), "[{}] leads to [{k}], which is not an entry", e.key);
            }
            for d in field(e, "do") {
                assert!(d.contains(": "), "[{}]: `do` is `what: how`: {d}", e.key);
            }
            // (item 1103: every entry opens on a woodcut, one sentence and three corners)
            assert!(field(e, "hook").len() == 1 && field(e, "plate").len() == 1 && field(e, "corner").len() == 3, "[{}] wants a hook, a plate and three corners", e.key);
            for c in field(e, "corner") {
                assert!(c.split(" | ").count() == 3, "[{}]: `corner` is `name | scene {{figures}} | sentence`: {c}", e.key);
            }
            // (Raven, 26 Dec 2026, on the samples: "Go deeper": every entry gets the exact rules)
            assert!(!field(e, "rule").is_empty(), "[{}] has no exact rules", e.key);
            for r in field(e, "rule") {
                let r = crate::figures::fill(&r);
                assert!(r.contains(": ") && !r.contains(['{', '}']), "[{}]: `rule` is `what: figures`: {r}", e.key);
            }
            let order = field(e, "order").first().map(|m| m.parse::<i32>().expect("order = the order's number"));
            for t in field(e, "table").iter().flat_map(|t| t.split(", ")) {
                let rows = &tables.iter().find(|x| x.0 == t).unwrap_or_else(|| panic!("[{}]: no table {t}", e.key)).1;
                assert!(rows.iter().any(|r| r.0 == order.unwrap_or(-1)) || t == "programmes" || order == Some(4), "[{}]: table {t} is empty", e.key);
            }
        }
    }
}
