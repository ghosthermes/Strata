//! The first playable loop: run one organisation, year by year, in the terminal.
//! Gruvbox colours and bionic reading by default (`--plain` turns both off).

use std::io::{self, BufRead, Write};
use strata_sim::history::Sim;
use strata_sim::org::{OrgKind, Verb};
use strata_sim::society::{EventKind, Mode};
use strata_sim::{simulate_with, Chronicle};

struct Style {
    plain: bool,
}

impl Style {
    fn c(&self, rgb: (u8, u8, u8), s: &str) -> String {
        if self.plain {
            s.to_string()
        } else {
            format!("\x1b[38;2;{};{};{}m{}\x1b[0m", rgb.0, rgb.1, rgb.2, s)
        }
    }
    /// Bionic reading: the first part of each word in bold.
    fn read(&self, s: &str) -> String {
        if self.plain {
            return s.to_string();
        }
        let mut out = String::new();
        let mut word = String::new();
        let flush = |w: &mut String, out: &mut String| {
            if !w.is_empty() {
                let n = w.chars().count();
                let k = if n <= 3 {
                    1
                } else {
                    (n as f64 * 0.45).ceil() as usize
                };
                let head: String = w.chars().take(k).collect();
                let tail: String = w.chars().skip(k).collect();
                out.push_str(&format!("\x1b[1m{}\x1b[22m{}", head, tail));
                w.clear();
            }
        };
        for ch in s.chars() {
            if ch.is_alphabetic() {
                word.push(ch);
            } else {
                flush(&mut word, &mut out);
                out.push(ch);
            }
        }
        flush(&mut word, &mut out);
        out
    }
}

const DIM: (u8, u8, u8) = (0xa8, 0x99, 0x84);
const YELLOW: (u8, u8, u8) = (0xfa, 0xbd, 0x2f);
const ORANGE: (u8, u8, u8) = (0xfe, 0x80, 0x19);
const GREEN: (u8, u8, u8) = (0xb8, 0xbb, 0x26);
const RED: (u8, u8, u8) = (0xfb, 0x49, 0x34);
const AQUA: (u8, u8, u8) = (0x8e, 0xc0, 0x7c);

fn bar(x: f64, width: usize) -> String {
    let n = (x.clamp(0.0, 1.0) * width as f64).round() as usize;
    format!("{}{}", "█".repeat(n), "·".repeat(width - n))
}

fn status(sim: &Sim, o: usize, year: i32, st: &Style) {
    let org = &sim.orgs[o];
    let r = &sim.regions[org.home];
    let ci = r.class(org.class);
    let (clar, corg, share) = ci
        .map(|c| (r.classes[c].clarity, r.classes[c].org, r.classes[c].share))
        .unwrap_or((0.0, 0.0, 0.0));
    println!();
    println!(
        "{}",
        st.c(
            ORANGE,
            &format!("══ Year {} ══ {} in {}", year, org.name, r.name)
        )
    );
    println!(
        "{}",
        st.c(
            DIM,
            &format!(
                "{} relations, {} · {} speech",
                r.mode.name(),
                sim.polities[r.polity].name,
                sim.world.cultures[sim.world.regions[org.home].culture].name
            )
        )
    );
    println!(
        "  members   {} {:>4.1}% of the {} ({:.0}% of people)",
        st.c(GREEN, &bar(org.members, 20)),
        org.members * 100.0,
        org.class.name(),
        share * 100.0
    );
    println!(
        "  organisers {:<3.0} funds {:<7.0} visibility {}",
        org.cadre,
        org.funds,
        st.c(
            if org.visibility > 0.5 { RED } else { DIM },
            &format!("{:.2}", org.visibility)
        )
    );
    println!(
        "  {} clarity      {} {:.2}",
        org.class.name(),
        st.c(AQUA, &bar(clar, 20)),
        clar
    );
    println!(
        "  {} organisation {} {:.2}",
        org.class.name(),
        st.c(AQUA, &bar(corg, 20)),
        corg
    );
    println!(
        "  unrest {:.0}%  repression {:.0}%  strike fund {:.0}",
        r.unrest * 100.0,
        r.repression() * 100.0,
        r.strike_fund
    );
    println!("  {}", st.read(&sim.readout(org.home)));
    let ds = sim.districts(org.home);
    let line: Vec<String> = ds
        .iter()
        .map(|d| {
            let col = if d.poor > 0.5 {
                RED
            } else if d.poor > 0.2 {
                ORANGE
            } else {
                AQUA
            };
            st.c(
                col,
                &format!(
                    "{} {} {:.0}% poor",
                    d.kind.glyph(),
                    &d.name[4..],
                    d.poor * 100.0
                ),
            )
        })
        .collect();
    println!("  capital: {}", line.join(st.c(DIM, " · ").as_str()));
    let news: Vec<&strata_sim::society::Event> = sim
        .events
        .iter()
        .rev()
        .take_while(|e| e.year >= year - 1)
        .filter(|e| e.region == Some(org.home) || e.kind == EventKind::Epoch)
        .collect();
    for e in news.iter().rev() {
        let t = e.text.splitn(2, ": ").nth(1).unwrap_or(&e.text);
        println!("  {} {}", st.c(YELLOW, "›"), st.read(t));
    }
}

fn help(kind: OrgKind, st: &Style) {
    let lobby = if kind == OrgKind::Corp {
        "  [b] lobby"
    } else {
        ""
    };
    println!(
        "{}",
        st.c(DIM, &format!("  [a] agitate  [o] organise  [r] recruit  [t] train an organiser  [f] fund the strike fund  [l] lie low{}  [n] next 5 years on policy  [q] quit", lobby))
    );
}

pub fn run(seed: u64, years: i32, kind: OrgKind, region: Option<usize>, plain: bool) -> Chronicle {
    let st = Style { plain };
    let stdin = io::stdin();
    let mut lines = stdin.lock().lines();
    let mut auto_until = 0;
    let mut quit = false;
    let mut over = false;
    let ch = simulate_with(seed, years, |sim, y| {
        if y == 1 {
            let home = region.unwrap_or_else(|| {
                (0..sim.regions.len())
                    .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
                    .unwrap()
            });
            let c = &sim.world.cultures[sim.world.regions[home].culture];
            let mut rng = strata_sim::rng::Rng::new(seed ^ 0x0F6);
            let name = format!("The {} {}", c.word(&mut rng), kind.name());
            sim.found_org(&name, kind, home, y, true);
            println!(
                "{}",
                st.c(ORANGE, "STRATA · the Historical Materialism Engine")
            );
            println!(
                "{}",
                st.read(&format!(
                    "You run {}, a {} in {}. Your verbs move consciousness, organisation, money and members. Whether that becomes history is up to the conditions.",
                    name,
                    kind.name(),
                    sim.regions[home].name
                ))
            );
            help(kind, &st);
        }
        if quit || over {
            return;
        }
        if sim.orgs[0].dissolved.is_some() {
            println!(
                "{}",
                st.c(
                    RED,
                    &format!(
                        "{} is gone. The world goes on without it.",
                        sim.orgs[0].name
                    )
                )
            );
            over = true;
            return;
        }
        if y < auto_until {
            return;
        }
        status(sim, 0, y, &st);
        loop {
            print!("{} ", st.c(YELLOW, "›"));
            let _ = io::stdout().flush();
            let Some(Ok(line)) = lines.next() else {
                quit = true;
                return;
            };
            let funds = sim.orgs[0].funds;
            let v = match line.trim() {
                "a" => Verb::Agitate,
                "o" => Verb::Organise,
                "r" => Verb::Recruit,
                "t" => Verb::Train,
                "f" => Verb::FundStrike((funds * 0.5).max(0.0)),
                "l" => Verb::LieLow,
                "b" if kind == OrgKind::Corp => Verb::Lobby,
                "n" => {
                    auto_until = y + 5;
                    return;
                }
                "q" => {
                    quit = true;
                    println!("{}", st.c(DIM, "You step away. Your organisation runs on its own policy, and the rest of history plays out."));
                    return;
                }
                _ => {
                    help(kind, &st);
                    continue;
                }
            };
            sim.order(0, v);
            return;
        }
    });
    // epilogue
    let org = &ch.sim.orgs[0];
    let r = &ch.sim.regions[org.home];
    println!();
    println!("{}", st.c(ORANGE, "══ Epilogue ══"));
    let deeds = ch
        .sim
        .events
        .iter()
        .filter(|e| e.text.contains(&org.name))
        .count();
    let won = ch
        .sim
        .events
        .iter()
        .filter(|e| {
            e.region == Some(org.home)
                && e.year >= org.founded
                && matches!(e.kind, EventKind::StrikeWon | EventKind::Revolt)
        })
        .count();
    let fed = ch
        .sim
        .events
        .iter()
        .filter(|e| e.region == Some(org.home) && e.text.contains("kept the"))
        .count();
    println!(
        "{}",
        st.read(&format!(
            "{} {}. In {}, {} strikes or revolts were won while it existed, {} of them on funds it had put aside. It appears in the legends {} times. {} ended under {} relations.",
            org.name,
            match org.dissolved {
                Some(y) => format!("dissolved in year {}", y),
                None => "outlived the run".to_string(),
            },
            r.name,
            won,
            fed,
            deeds,
            r.name,
            r.mode.name()
        ))
    );
    if r.mode == Mode::Communal && org.kind == OrgKind::Union {
        println!("{}", st.c(GREEN, &st.read("The councils hold the means of production here. You did not make that happen alone, and it would not have happened the same way without you.")));
    }
    ch
}
