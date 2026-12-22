//! Page text as data (item 345). Thesis: the page's words are part of the game's design and
//! should sit where a writer can reach them. Counter: the page is one file that runs with no
//! server, so it cannot read files at run time. Synthesis: the words live in
//! `crates/cli/assets/text/*.txt` and the build turns them into one JSON object, `TEXT`, set into
//! the page. The format is the engine's data format, kept small: `[key]`, then `name = value`.

/// The text files, by the name the page reads them under (`TEXT.<name>`).
pub const FILES: &[(&str, &str)] = &[
    ("glossary", include_str!("../assets/text/glossary.txt")),
    ("about", include_str!("../assets/text/about.txt")),
    ("goods", include_str!("../assets/text/goods.txt")),
    ("seats", include_str!("../assets/text/seats.txt")),
    ("help", include_str!("../assets/text/help.txt")),
    ("tutorial", include_str!("../assets/text/tutorial.txt")),
];

/// The voices of the flavour guide. Every entry names one.
const VOICES: &[&str] = &["Seat", "Engine", "Record"];

pub struct Entry {
    pub key: String,
    pub voice: String,
    pub title: Option<String>,
    pub text: Vec<String>,
}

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
            out.push(Entry { key: k.to_string(), voice: String::new(), title: None, text: Vec::new() });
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
            _ => panic!("{}: unknown field `{field}`", at()),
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
                    format!("{}:{{\"voice\":{}{},\"text\":[{}]}}", jstr(&e.key), jstr(&e.voice), title, text.join(","))
                })
                .collect();
            format!("{}:{{{}}}", jstr(name), entries.join(","))
        })
        .collect();
    format!("{{{}}}", files.join(","))
}

#[cfg(test)]
mod tests {
    #[test]
    fn every_file_parses_and_escapes() {
        let j = super::json();
        assert!(j.starts_with("{\"glossary\":{"));
        assert!(!j.contains('<'), "a < reached the page unescaped");
    }
}
