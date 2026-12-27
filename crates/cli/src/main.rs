//! strata: run the Historical Materialism Engine from the command line.
//!
//!   strata legends [seed] [years]        print the generated history
//!   strata view [seed] [years] [outdir]  write the HTML viewer (default outdir: out)
//!   strata summary [seed] [years]        one line per region at the end
//!   strata play [seed] [years] [--org union|sect|corp|coop|gang] [--region N] [--plain]
//!                                        run an organisation year by year in the terminal
//!   add --org union|sect|corp|coop|gang to any of them to play an organisation by its default policy

mod export;
mod figures;
mod play;
mod text;

use std::fs;
use std::path::PathBuf;
use strata_sim::org::OrgKind;
use strata_sim::{simulate, simulate_with};

const TEMPLATE: &str = include_str!("../assets/viewer.html");
const GAME: &str = include_str!("../assets/game.html");
/// The page in parts (foundation slice, 5 Dec 2026). Thesis: the game is one HTML file, because
/// it must run from anywhere with no server. Counter: one 4,600-line file is hard to read, review
/// and test. Synthesis: the source is kept as a shell (`game.html`) and these parts, each set in
/// at its own `/*PART name*/` line; the scripts are joined into the one script they always were,
/// so they share one scope and their order is their load order. The built page is unchanged.
const PAGE_PARTS: &[(&str, &str)] = &[
    ("style.css", include_str!("../assets/page/style.css")),
    ("01-core.js", include_str!("../assets/page/01-core.js")),
    ("02-saves.js", include_str!("../assets/page/02-saves.js")),
    ("03-menu.js", include_str!("../assets/page/03-menu.js")),
    ("04-data.js", include_str!("../assets/page/04-data.js")),
    ("05-glossary.js", include_str!("../assets/page/05-glossary.js")),
    ("25-icons.js", include_str!("../assets/page/25-icons.js")),
    ("06-story.js", include_str!("../assets/page/06-story.js")),
    ("07-buildings.js", include_str!("../assets/page/07-buildings.js")),
    ("08-playlog.js", include_str!("../assets/page/08-playlog.js")),
    ("09-danger.js", include_str!("../assets/page/09-danger.js")),
    ("10-map.js", include_str!("../assets/page/10-map.js")),
    ("11-shader.js", include_str!("../assets/page/11-shader.js")),
    ("18-ground.js", include_str!("../assets/page/18-ground.js")),
    ("19-living.js", include_str!("../assets/page/19-living.js")),
    ("24-projection.js", include_str!("../assets/page/24-projection.js")),
    ("21-hegemony.js", include_str!("../assets/page/21-hegemony.js")),
    ("26-views.js", include_str!("../assets/page/26-views.js")),
    ("12-politics.js", include_str!("../assets/page/12-politics.js")),
    ("13-war.js", include_str!("../assets/page/13-war.js")),
    ("14-helpers.js", include_str!("../assets/page/14-helpers.js")),
    ("14-panes.js", include_str!("../assets/page/14-panes.js")),
    ("15-realm.js", include_str!("../assets/page/15-realm.js")),
    ("16-region.js", include_str!("../assets/page/16-region.js")),
    ("20-sound.js", include_str!("../assets/page/20-sound.js")),
    ("29-music.js", include_str!("../assets/page/29-music.js")),
    ("17-cards.js", include_str!("../assets/page/17-cards.js")),
    ("27-tutorial.js", include_str!("../assets/page/27-tutorial.js")),
    ("30-market.js", include_str!("../assets/page/30-market.js")),
    ("28-juice.js", include_str!("../assets/page/28-juice.js")),
    ("juice.css", include_str!("../assets/page/juice.css")),
    ("30-gauges.js", include_str!("../assets/page/30-gauges.js")),
    ("31-councils.js", include_str!("../assets/page/31-councils.js")),
    ("32-reign.js", include_str!("../assets/page/32-reign.js")),
    ("reign.css", include_str!("../assets/page/reign.css")),
    ("32-meter.js", include_str!("../assets/page/32-meter.js")),
    ("33-rock.js", include_str!("../assets/page/33-rock.js")),
    ("34-holds.js", include_str!("../assets/page/34-holds.js")),
    ("35-keys.js", include_str!("../assets/page/35-keys.js")),
    ("36-stamps.js", include_str!("../assets/page/36-stamps.js")),
    ("37-squares.js", include_str!("../assets/page/37-squares.js")),
    ("38-maplayer.js", include_str!("../assets/page/38-maplayer.js")),
    ("39-sharpness.js", include_str!("../assets/page/39-sharpness.js")),
    ("36-flows.js", include_str!("../assets/page/36-flows.js")),
    ("40-codex.js", include_str!("../assets/page/40-codex.js")),
    ("41-outcomes.js", include_str!("../assets/page/41-outcomes.js")),
    ("codex.css", include_str!("../assets/page/codex.css")),
    ("gauges.css", include_str!("../assets/page/gauges.css")),
    ("hover.css", include_str!("../assets/page/hover.css")),
    ("figures.css", include_str!("../assets/page/figures.css")),
    ("22-figures.js", include_str!("../assets/page/22-figures.js")),
    ("23-woodblock.js", include_str!("../assets/page/23-woodblock.js")),
    ("23-woodcut.js", include_str!("../assets/page/23-woodcut.js")),
];

/// The page's source, its parts set into the shell. Panics if a part has no place in the shell or
/// the shell names a part that is not listed, so a part can never be silently left out.
fn game_source() -> String {
    let mut page = GAME.to_string();
    for (name, body) in PAGE_PARTS {
        let mark = format!("/*PART {name}*/\n");
        assert_eq!(page.matches(&mark).count(), 1, "game.html must hold {mark:?} once");
        page = page.replacen(&mark, body, 1);
    }
    assert!(!page.contains("/*PART "), "game.html names a part that PAGE_PARTS does not list");
    page
}
const FONT: &[u8] = include_bytes!("../assets/opendyslexic-latin-400-normal.woff2");
/// The faces the game page sets its type in, embedded so the page asks no font server for anything.
/// Each is a woff2 from Fontsource (SIL Open Font License, see assets/fonts/OFL.txt): family, weight,
/// style, the characters it covers, and the file. The symbols file holds the few DotGothic16 shapes the
/// page draws outside Latin (an arrow, squares, triangles, circles, a diamond, a sharp).
const WEBFONTS: &[(&str, &str, &str, &str, &[u8])] = &[
    ("Cinzel", "600", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/cinzel-latin-600-normal.woff2")),
    ("Cinzel", "600", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/cinzel-latin-ext-600-normal.woff2")),
    ("Cinzel", "700", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/cinzel-latin-700-normal.woff2")),
    ("Cinzel", "700", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/cinzel-latin-ext-700-normal.woff2")),
    ("Spectral", "400", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/spectral-latin-400-normal.woff2")),
    ("Spectral", "400", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/spectral-latin-ext-400-normal.woff2")),
    ("Spectral", "600", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/spectral-latin-600-normal.woff2")),
    ("Spectral", "600", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/spectral-latin-ext-600-normal.woff2")),
    ("Spectral", "700", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/spectral-latin-700-normal.woff2")),
    ("Spectral", "700", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/spectral-latin-ext-700-normal.woff2")),
    ("Spectral", "400", "italic", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/spectral-latin-400-italic.woff2")),
    ("Spectral", "400", "italic", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/spectral-latin-ext-400-italic.woff2")),
    ("DotGothic16", "400", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/dotgothic16-latin-400-normal.woff2")),
    ("DotGothic16", "400", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/dotgothic16-latin-ext-400-normal.woff2")),
    ("DotGothic16", "400", "normal", "U+2192,U+25A0-25A1,U+25B2,U+25BC,U+25C6,U+25CB,U+25CF,U+266F", include_bytes!("../assets/fonts/dotgothic16-symbols-400-normal.woff2")),
    ("Atkinson Hyperlegible Mono", "400", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/atkinson-hyperlegible-mono-latin-400-normal.woff2")),
    ("Atkinson Hyperlegible Mono", "400", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/atkinson-hyperlegible-mono-latin-ext-400-normal.woff2")),
    ("Atkinson Hyperlegible Mono", "600", "normal", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", include_bytes!("../assets/fonts/atkinson-hyperlegible-mono-latin-600-normal.woff2")),
    ("Atkinson Hyperlegible Mono", "600", "normal", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", include_bytes!("../assets/fonts/atkinson-hyperlegible-mono-latin-ext-600-normal.woff2")),
];

/// The @font-face rules for WEBFONTS, set where the game's style sheet holds `/*WEBFONTS*/`.
fn webfonts() -> String {
    let mut css = String::new();
    for (family, weight, style, range, data) in WEBFONTS {
        css.push_str(&format!(
            "@font-face {{ font-family: \"{family}\"; src: url(data:font/woff2;base64,{}) format(\"woff2\"); font-weight: {weight}; font-style: {style}; font-display: swap; unicode-range: {range}; }}\n",
            base64(data)
        ));
    }
    css
}

fn base64(data: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut o = String::with_capacity(data.len() * 4 / 3 + 4);
    for c in data.chunks(3) {
        let b = [c[0], *c.get(1).unwrap_or(&0), *c.get(2).unwrap_or(&0)];
        let n = (b[0] as u32) << 16 | (b[1] as u32) << 8 | b[2] as u32;
        for k in 0..4 {
            if k <= c.len() {
                o.push(T[(n >> (18 - 6 * k) & 63) as usize] as char);
            } else {
                o.push('=');
            }
        }
    }
    o
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let (cmd, rest) = match args.first().map(|s| s.as_str()) {
        Some("legends") | Some("view") | Some("summary") | Some("play") => (args[0].clone(), &args[1..]),
        _ => ("legends".to_string(), &args[..]),
    };
    let seed: u64 = rest.first().and_then(|s| s.parse().ok()).unwrap_or(1);
    let years: i32 = rest.get(1).and_then(|s| s.parse().ok()).unwrap_or(300);
    // --org union|sect|corp|coop|gang: a played organisation in the most populous region,
    // run by the default policy (the hook a real player will use).
    let org_kind = args.iter().position(|a| a == "--org").and_then(|p| args.get(p + 1)).map(|k| match k.as_str() {
        "sect" => OrgKind::Sect,
        "corp" => OrgKind::Corp,
        "coop" => OrgKind::Coop,
        "gang" => OrgKind::Gang,
        _ => OrgKind::Union,
    });
    // strata text: the page's words as the page reads them (item 345), for checks and tools.
    if args.first().map(|s| s.as_str()) == Some("text") {
        println!("{}", text::json());
        return;
    }
    // strata game <strata_web.wasm> [out]: the playable page, engine embedded.
    if args.first().map(|s| s.as_str()) == Some("game") {
        let wasm = args.get(1).cloned().unwrap_or_else(|| "target/wasm32-unknown-unknown/release/strata_web.wasm".into());
        let out = PathBuf::from(args.get(2).cloned().unwrap_or_else(|| "out/game".into()));
        let bytes = fs::read(&wasm).expect("read the wasm (cargo build --release -p strata-web --target wasm32-unknown-unknown)");
        // the engine's own fingerprint goes into every save, so a save made on another engine says so
        let engine = format!("{:08x}", bytes.iter().fold(0x811c9dc5u32, |h, b| (h ^ *b as u32).wrapping_mul(0x01000193)));
        let page = game_source().replace("/*WEBFONTS*/\n", &webfonts()).replace("/*FONT*/", &base64(FONT)).replace("/*ENGINE*/", &engine).replace("/*TEXT*/null", &text::json()).replace("/*WASM*/", &base64(&bytes));
        fs::create_dir_all(&out).expect("create output folder");
        fs::write(out.join("index.html"), &page).expect("write game");
        let head = "<!doctype html>\n<html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n";
        fs::write(out.join("strata.html"), format!("{}{}", head, page)).expect("write game");
        println!("wrote {} ({} KB)", out.join("strata.html").display(), page.len() / 1024);
        return;
    }
    if cmd == "play" {
        let region = args.iter().position(|a| a == "--region").and_then(|p| args.get(p + 1)).and_then(|s| s.parse().ok());
        let plain = args.iter().any(|a| a == "--plain");
        let ch = play::run(seed, years, org_kind.unwrap_or(OrgKind::Union), region, plain);
        let out = PathBuf::from("out");
        let json = export::chronicle_json(&ch);
        let page = TEMPLATE.replace("/*FONT*/", &base64(FONT));
        let head = "<!doctype html>\n<html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\"><style>body{margin:0}</style>\n";
        fs::create_dir_all(&out).expect("create output folder");
        let file = out.join(format!("strata-{}-played.html", seed));
        fs::write(&file, format!("{}{}", head, page.replace("/*DATA*/", &format!("window.STRATA={};", json)))).expect("write viewer");
        println!("The full history is in {}", file.display());
        return;
    }
    let ch = match org_kind {
        None => simulate(seed, years),
        Some(kind) => simulate_with(seed, years, |sim, y| {
            if y == 1 {
                let home = (0..sim.regions.len()).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()).unwrap();
                let c = &sim.world.cultures[sim.world.regions[home].culture];
                let mut rng = strata_sim::rng::Rng::new(seed ^ 0x0F6);
                let name = format!("The {} {}", c.word(&mut rng), kind.name());
                sim.found_org(&name, kind, home, y, true);
            }
        }),
    };
    match cmd.as_str() {
        "view" => {
            let out = PathBuf::from(rest.get(2).filter(|a| !a.starts_with("--")).cloned().unwrap_or_else(|| "out".into()));
            let json = export::chronicle_json(&ch);
            let page = TEMPLATE.replace("/*FONT*/", &base64(FONT));
            let head = "<!doctype html>\n<html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\"><style>body{margin:0}</style>\n";
            let single = format!("{}{}", head, page.replace("/*DATA*/", &format!("window.STRATA={};", json)));
            fs::create_dir_all(&out).expect("create output folder");
            let file = out.join(format!("strata-{}.html", seed));
            fs::write(&file, single).expect("write viewer");
            let site = out.join(format!("site-{}", seed));
            fs::create_dir_all(&site).expect("create site folder");
            fs::write(site.join("index.html"), page.replace("/*DATA*/", "")).expect("write index");
            fs::write(site.join("data.json"), &json).expect("write data");
            println!("wrote {} ({} events, {} figures)", file.display(), ch.sim.events.len(), ch.sim.figures.len());
        }
        "summary" => {
            for r in &ch.sim.regions {
                println!(
                    "{:<18} {:<11} pop {:>7.0} tools {:.2} w {:.2} v {:.2} unrest {:.2} | {}",
                    r.name,
                    r.mode.name(),
                    r.pop,
                    r.tools,
                    r.w,
                    r.v,
                    r.unrest,
                    r.insts.iter().filter(|i| i.dissolved.is_none()).map(|i| i.name.clone()).collect::<Vec<_>>().join("; ")
                );
            }
        }
        _ => {
            for e in &ch.sim.events {
                println!("{}", e.text);
            }
        }
    }
}
