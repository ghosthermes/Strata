# Running Strata alone

For Ghosthermes, on Windows, without an AI assistant. Each job below stands on its own: find the
job, do its steps in order, stop.

**Checked 30 December 2026, against 0.210.0.** The build, the quick checks, the small-fix
checks, packaging, going back to 0.209.0, log reading and the balance commands were run on Linux that
day. The two-hour check, and the commands that delete logs or push to itch, were not run. The Windows, itch.io, GitHub and Cloudflare clicks were checked
against those sites' own pages, but nobody has walked them on your computer or signed in to your
accounts. *(untried)* marks the ones where the documentation did not settle it.

**The one thing to know first: there are two lines of code.**

- **The live game** is 0.210.0 (Wuliuan). Its source is commit `c629b70`.
- **`main`** holds that same released page in `docs/index.html`, but its source is ahead: it has the
  unreleased Drumian Update in it. A build made on `main` is not the live game.

So a small fix starts from the live line (job 3), never from `main`.

| I want to | Job |
| --- | --- |
| Set up my computer, once | [0](#0-set-up-once) |
| Build the game and open it | [1](#1-build-the-game) |
| Know a change is safe | [2](#2-run-the-checks-that-matter) |
| Fix the live game, or ship Drumian | [3](#3-cut-a-version) |
| Put it on itch.io | [4](#4-push-to-itchio) |
| Take a bad release back | [5](#5-undo-a-bad-release) |
| Read what players did | [6](#6-read-the-play-logs) |
| Look after the log receiver | [7](#7-look-after-the-log-receiver) |
| Delete a player's logs | [8](#8-a-player-asks-for-their-logs-to-be-deleted) |
| Change a balance figure | [9](#9-change-a-balance-figure-safely) |
| Keep what lives on claude.ai | [10](#10-what-lives-on-claudeai-and-how-to-keep-it) |
| Find a secret | [11](#11-where-the-secrets-are) |

Three things you can do with **no setup at all**, from a browser:

- Push the last released build to itch.io: job 4, way A.
- Take a release back: job 5.
- Shut the play logs off: job 7, "Turn it off".

## 0. Set up, once

About 30 minutes, mostly waiting. Every command in this guide is typed in the **Ubuntu** window
this job gives you, so they match what GitHub's checks run. It needs Windows 11, or Windows 10
version 2004 or later. *(untried on your computer)*

1. Open PowerShell as administrator and run `wsl --install`. Restart when it asks. Open
   **Ubuntu** from the Start menu. The first time, it asks for a user name and password of your
   choosing.
2. In Ubuntu, paste these one block at a time:

   ```
   sudo apt update && sudo apt install -y build-essential git zip unzip curl
   curl https://sh.rustup.rs -sSf | sh -s -- -y && . "$HOME/.cargo/env"
   rustup target add wasm32-unknown-unknown
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
   ```

3. Get the game. Keep it in Ubuntu's own home folder, not under `/mnt/c`, or builds crawl.

   ```
   cd ~ && git clone https://github.com/ghosthermes/Strata.git && cd Strata
   ```

4. For the checks in job 2, which play the page in a browser:

   ```
   npm install --no-save --no-package-lock playwright@1
   npx playwright install --with-deps chromium
   ```

5. To push changes back to GitHub, sign git in once: install the GitHub CLI (`sudo apt install -y gh`),
   then `gh auth login` and follow its prompts.

6. Make the branch that small fixes are cut from, once:

   ```
   git checkout -b wuliuan c629b70 && git push -u origin wuliuan
   git checkout main
   ```

From now on, start every session with `cd ~/Strata && git pull`, and know which line you are on:
`git branch --show-current`.

## 1. Build the game

```
cargo build --release -p strata-web --target wasm32-unknown-unknown
cargo run --release --bin strata -- game
explorer.exe out/game
```

The first build takes a few minutes; later ones about one. **Rebuild after every change of branch**,
both `cargo` lines, or the page carries the other line's engine. The last line opens the folder in
Windows. Double-click `strata.html`. That one file is the whole game.

`docs/index.html` is a different thing: it is the **last released** build, and it is what goes to
itch.io. Building does not touch it. Job 3 does.

## 2. Run the checks that matter

Pick by what you changed.

| I changed | Run | Takes |
| --- | --- | --- |
| Words or page files only (`crates/cli/assets`) | `sh tools/gate.sh quick` | about 15 minutes |
| A figure in `balance.txt` | job 9 | 30 seconds to 10 minutes |
| Anything under `crates/sim` | `sh tools/gate.sh` | about two hours on four cores |
| Any game text | `python3 docs/voice-scan.py --strict` | seconds |

`gate.sh` prints one line per check, `pass` or `FAIL`, and keeps each check's full output in
`out/gate/<check>.log`. Open the log of a failing check and read its last 30 lines:
`tail -30 out/gate/bite.log`.

What the four checks mean:

- **page**: the built page opens every screen and plays 40 years without stalling.
- **same-engine**: the browser engine and the test engine tell the same history.
- **test**: every unit test.
- **bite**: every option in the game changes some outcome by at least 10%. This is the slow one
  and the one a balance change most often breaks.

For a small fix you do not need all of it. Build the page, then run the few that catch the worst
breakage: `for t in smoke core comfort; do node tools/page/$t.js; done`, plus the test named after
the page you touched, if `tools/page/` has one.

The cheaper way to run all four is to let GitHub do it: push a branch, open a pull request, and
the checks run there: about 10 minutes, or about 30 if you touched `crates/sim`. GitHub's rule is
that public repositories do not pay for these runs; if they ever refuse to start, look at
[billing](https://github.com/settings/billing). Changes that touch only `.md` files, `docs/`, `release/` or
`changes/` run nothing, on purpose.

**Run checks with nothing else busy.** Several page checks watch a clock for a second and fail on a
loaded computer. If one fails, run it again alone, `node tools/page/<name>.js`, before believing it.
The voice scan has one known hit, "at the seat" in `17-cards.js`; anything beyond that one is new.

If a check fails twice and you cannot see why, do not ship. Take the change back with
`git checkout -- .` (uncommitted) or `git revert <commit>` (committed).

## 3. Cut a version

### A small fix to the live game

This is the one you will use. It stays on the `wuliuan` branch from start to finish, so nothing
unfinished can slip in.

1. `git checkout wuliuan && git pull`
2. Make the fix. To bring one over from `main`: `git cherry-pick <commit>`. If git reports a
   conflict and you are not sure, `git cherry-pick --abort` and leave it out.
3. Pick the number: the next is **0.211.0**, then 0.212.0. Put it in two places:
   `VERSION = "..."` in `crates/cli/assets/page/01-core.js`, and the `Version` line in `README.md`.
4. `CHANGELOG.md`: add `## 0.211.0` at the top with what changed, in a line or two.
5. Build (job 1), copy the build over the released one, and check it:

   ```
   cp out/game/strata.html docs/index.html
   for t in smoke core comfort; do node tools/page/$t.js; done
   sh release/itch/package.sh
   ```

   The copy is `strata.html`, not the `index.html` beside it.
6. Open `docs/index.html` in your browser and load a save you care about. Use Save in the itch
   game to get its code.
7. `git add -A && git commit -m "0.211.0: what changed" && git push`
8. Push to itch from this branch: job 4, choosing **`wuliuan`** in the branch box.

Keep fixes here to words, pages and faults. A change under `crates/sim` can make old saves play
out differently, and then this is no longer a small fix.

If the fix is not on `main` yet, put it there too, so Drumian has it:
`git checkout main && git cherry-pick <commit of the fix>`. Bring over the fix alone, not the
version commit.

### Ship Drumian (0.300.0)

*(untried: no Update has been shipped this way without Claude)* Set aside a weekend. Nothing forces
this; the live game is complete without it.

1. On `main`, with GitHub's checks green, play it for an evening first.
2. Decide about saves. Open several saves from the live game in the new build. If any opens with the
   "came back changed" card, the live build must travel with the new one:
   `cp docs/index.html release/itch/legacy/0.210.0.html`, **before** step 4 overwrites that file.
   The package carries only the newest file in that folder, so games from before Wuliuan then lose
   their way back.
3. Number 0.300.0 in the two places above. In `CHANGELOG.md` add `## 0.300.0 "Drumian"`, move the
   text of every file in `changes/` under it, and delete those files. Add its line to
   `crates/cli/assets/text/about.txt`.
4. Build, copy, check with the full `sh tools/gate.sh` (two hours), and package, as above.
5. Commit, push, and run the itch workflow from `main`.
6. The rest of the ship list (cover, title-menu bed, devlog) is in `docs/PROCESS.md`, "Shipping an
   Update".

From then on the live line is `main`'s commit. Make the next fix branch from it, as in job 0 step 6.

Numbers never reach 1.0 until the 1.0 goals are met. After either kind of release, write one line in
`docs/memory/state.md`.

## 4. Push to itch.io

The page is https://blacklotusreforged.itch.io/strata. What goes up is always `docs/index.html`
on the branch you pick, so cut the version first (job 3). The store page changes only for named Updates, never patches.

### Way A: the workflow (no setup, last used 28 December)

1. Open https://github.com/ghosthermes/Strata/actions/workflows/itch.yml
2. Press **Run workflow**. In the branch box pick the line you released: `wuliuan` for a small fix,
   `main` for an Update. Leave **channels** on `both`.
3. First time, or when unsure: tick **dry run**, press the green button, and read the log. It
   says what it would push and changes nothing.
4. Run again without dry run. It takes under a minute.
5. Open the store page in a private window and check the version in the game's menu.

If the run fails at "Check the page and the key are set", the itch key has gone: see job 11.

The browser tick survives later pushes. But an old upload left beside the new one can keep the page
on the old game, as on 17 December. If that happens: on the page's
[Edit game](https://itch.io/dashboard) screen, tick "This file will be played in the browser" on
the new `html` upload, delete the old uploads, save.

### Way B: by hand (when the workflow will not run)

1. `sh release/itch/package.sh`. It refuses to package a page whose version does not match or
   that would reach the network. It writes two files into `out/itch/`.
2. `explorer.exe out/itch`
3. On itch: [Dashboard](https://itch.io/dashboard), Strata, **Edit game**, Uploads.
4. Upload `strata-web-<version>.zip`. Tick "This file will be played in the browser" on it.
5. Upload `strata-offline-<version>.html`.
6. Delete the two older uploads. Save, and check the page in a private window.

Do not zip `docs/index.html` yourself. The package also carries `legacy/0.155.html`, which opens
games begun before Wuliuan. With no Ubuntu, use way A.

### When it is a named Update

Also: a new cover (630x500) and store shots, a devlog post titled with the Update's name, and the
store text from `release/itch/PAGE.md` if it changed. If the build changes what the play log
sends, paste the Privacy section from `PAGE.md` into the store page in the same sitting.

## 5. Undo a bad release

Players' saves are safe either way: a save is a list of choices, kept in their browser, and an
older build replays it and says so if history comes out differently.

Every released build is in git:

| Version | Commit | Went live |
| --- | --- | --- |
| 0.210.0 | `c629b70` | 28 Dec |
| 0.209.0 | `ee1ed27` | 27 Dec |
| 0.208.0 | `9417df8` | 27 Dec |
| 0.207.0 | `ef494b9` | 27 Dec |
| 0.203.0 | `f97b2a9` | 26 Dec |

For later ones: `git log --format='%h %ad %s' --date=short -- docs/index.html | head`

Everything from 0.202.0 to 0.210.0 plays the same saves, so any of these is safe to go back to.
Do not go back past 0.201.0: games begun since would no longer open properly.

**The surest way** (Ubuntu). For 0.209.0:

```
git checkout -b rollback ee1ed27
sh release/itch/package.sh
git push -u origin rollback
```

Then run the [itch workflow](https://github.com/ghosthermes/Strata/actions/workflows/itch.yml) with
`rollback` in the branch box. Or take the two files in `out/itch/` and use job 4 way B. Then
`git checkout main`.

**From a browser, no setup** *(untried)*:

1. Open the good commit: `https://github.com/ghosthermes/Strata/tree/ee1ed27`.
2. Click the box at the top left that names the commit, type `rollback`, and choose the
   "Create branch" line.
3. Run the itch workflow with `rollback` in the branch box.

Afterwards, put the fault right on the live line (`git checkout wuliuan`, then
`git revert <the bad commit>`), and cut the next number (job 3). Delete the `rollback` branch when
the fix is live. Never rewrite history on `main` or `wuliuan`.

## 6. Read the play logs

Only the copy played in the browser on itch.io sends logs, and only if the player left them on.
You need the read key (job 11).

```
export STRATA_LOG_KEY=<the key>
node tools/playlog-read.js --remote --since 2026-12-29 --limit 500
node tools/playlog-read.js --remote --players
node tools/playlog-read.js --remote <run id>
```

The first lists games, newest first, 500 at most, so move `--since` forward as they pile up: id,
browser number, version, seed, era, the year reached, lines, first and last time heard from. The
second counts browsers and how many came back on another day (15 of 297 by 30 December). The third
prints one game: a header, then a line of figures a year.

How to read a list quickly:

- **0 or 1 lines**: the player never started the clock or left at once. From 25 to 27 December, 15 of
  305 games never started it and 89 more ended inside the first year.
- **`PERF` lines**: frames a second, and the graphics card.
- **A high year in a few minutes**: played at speed 5.
- `ERR` lines are faults the page raised. "ResizeObserver loop" is harmless; anything else is
  worth an item.
- A run you do not see is a player who turned logs off. Refusals are invisible.

A player can also send a log by hand, from the game's menu, "Copy my play log". It reads the same
way, with no key: `node tools/playlog-read.js STRATALOG1.xxxx`.

A log is a stranger's data. The reader only prints it. Never paste a log into something that
runs it.

## 7. Look after the log receiver

The receiver is one Cloudflare Worker named `strata-playlog` and one D1 database of the same
name, in the Cloudflare account that owns `blr-guardbot.workers.dev`. Both sit inside the free
plan. Its code is `tools/playlog-worker/`, and `tools/playlog-worker/README.md` has the deploy
steps. Dashboard: https://dash.cloudflare.com

**Is it alive?** This should print `401` (it is up, and you sent no key):

```
curl -s -o /dev/null -w "%{http_code}\n" https://strata-playlog.blr-guardbot.workers.dev/runs
```

**Monthly, two minutes:** in the dashboard open the D1 database `strata-playlog` and look at its
size. The [free plan](https://developers.cloudflare.com/d1/platform/limits/) stops one database at
500 MB. It was under 1 MB on 20 December. If it ever nears the limit, open its **Console** and clear
old games: `DELETE FROM runs WHERE upd < '2027-01-01';`

**Turn it off** (from the dashboard, no setup): **Workers & Pages**, `strata-playlog`, **Settings**,
**Variables and Secrets**. Set `LOGS` to `off` and press **Deploy**. The game gets a 410 and stops
sending. Also set `LOGS = "off"` in `tools/playlog-worker/wrangler.toml`, because the next
`wrangler deploy` puts back whatever that file says.

**One update is waiting, and can wait forever.** The live receiver does not yet count which
instrument sets are played (item 808), so `/sets` answers 404 and the game keeps its own order. The
steps are in `tools/playlog-worker/README.md`, "Update a receiver deployed before item 808".

**Before any `wrangler deploy`:** the `wrangler.toml` in the repository carries a placeholder
for `database_id`. Put the real id in your local copy first (the dashboard shows it on the D1
database's page) and do not commit it. Deploying with the placeholder cuts the Worker off from
its database. Never recreate the database: that deletes every log.

**If the receiver dies and you do not want to fix it:** nothing breaks for players. The game
tries one POST a minute, fails quietly, and plays on.

**If the address ever changes:** change `PLOG_URL` in `crates/cli/assets/page/08-playlog.js`,
the default in `tools/playlog-read.js`, and the address in `tools/page/itchlog.js`, then cut a
version.

## 8. A player asks for their logs to be deleted

Do it within a few days and tell them when it is done.

1. Ask for the **number** shown when the mouse rests on "send play logs" in the game's menu. It covers
   every game from that browser. It is gone once they turn logs off; then ask for the game's **seed
   and the date** they played.
2. With seed and date only, find the run:
   `node tools/playlog-read.js --remote --since <the date> --limit 500` and match the seed.
3. Delete, with the key set as in job 6. By number:

   ```
   curl -s -X DELETE -H "authorization: Bearer $STRATA_LOG_KEY" https://strata-playlog.blr-guardbot.workers.dev/player/<number>
   ```

   Or one game:

   ```
   curl -s -X DELETE -H "authorization: Bearer $STRATA_LOG_KEY" https://strata-playlog.blr-guardbot.workers.dev/run/<run id>
   ```

4. Check it is gone: `node tools/playlog-read.js --remote <run id>` should say "answered 404".
5. Reply: "Your play log has been deleted. Turning logs off in the game's menu stops new ones."

Without the key, from the dashboard: open the D1 database, **Console**, paste
`DELETE FROM runs WHERE pid = '<number>';` (or `WHERE id = '<run id>'`) and press **Execute**.

If you cannot match a run to the person, say so honestly: the logs hold no name, email or
address, so a game can only be found by what they tell you about it.

## 9. Change a balance figure safely

**On which line?** Rebalance on `main`, for Drumian. A new figure changes how saved games play out, so
it does not go into a small fix of the live game.

Figures tuned for play live in one file, `crates/sim/data/balance.txt`, one name and one number
each, with a comment saying what it does. Changing a figure never changes the engine's rules.
Rules change only through an approved design.

1. **Try it without changing anything** (30 seconds):

   ```
   STRATA_BALANCE="custom_years_down=8" cargo run --release --example table
   ```

   Read the last line. It counts figures outside their bands, marked `!`. Run it once without
   `STRATA_BALANCE` first, so you know the count you started from. Your change should not raise it.
2. **Feel it in the browser:** open the built page and add
   `#world=7&era=160&balance=custom_years_down:8` to its address. Note the colon here, not `=`.
3. **Read what a game is like** (about 6 minutes):

   ```
   STRATA_BALANCE="custom_years_down=8" FEEL=1 YEARS=250 BOTS=Idle,Builder cargo run --release --example playtest all 24
   ```

4. **Write it in.** Edit the number in `balance.txt`, and put the old number in the comment as
   `(was 12: why)`.
5. **Keep the recorded games honest.** Add the figure's **old** value to
   `tools/page/recorded-balance.js`. Three page tests replay real games and need the old world.
6. **Check thin options before the long gate** (about 5 minutes for two options):

   ```
   ONLY='Closed borders|Weaving mill' cargo run --release --example bite
   ```

   Many options sit at 10 to 13%, just over the bar, so any figure that moves the world can tip
   one under. If the full bite gate fails, it names the options; rerun just those with `ONLY=`.
7. Run `sh tools/gate.sh`, or push a pull request and let GitHub run it.
8. See whether the unplayed world moved:
   `cargo run -q --release --example table | diff - tools/table-pinned.txt`. No output means
   it did not. If it moved and you meant it to, re-pin with
   `cargo run -q --release --example table > tools/table-pinned.txt` and say so in the changelog.

Three traps, each paid for once already:

- Do not edit a number inside `laws.txt` or `dilemmas.txt` to rebalance. Move it to the sheet as
  `@name` instead, or the recorded-game tests lose their wars.
- Do not move the half-second day. It is a setting you chose on 30 November. It was speed 3 until
  item 655 and is speed 2 since, so that a game starts at a year in 72 seconds.
- Change one figure at a time. Two at once and you cannot tell which one broke bite.

## 10. What lives on claude.ai, and how to keep it

Assume anything at a `claude.ai/artifact/...` address may stop opening when the subscription
ends. The game itself does not depend on it.

| Thing | Lives on claude.ai? | The copy that survives |
| --- | --- | --- |
| The game's code and every released build | No | GitHub, and your clone |
| The public game | No | itch.io |
| Process, rules, state, decisions | No | `docs/PROCESS.md`, `docs/memory/` |
| The claude.ai playable build and preview | Yes | `docs/index.html` is the same game |
| Play logs from the claude.ai build | Yes | None. The itch logs are at Cloudflare |
| The backlog sheet | Yes | Export it: see below |
| The hub and every design doc it lists | Yes | Pages up to 21 December were copied to Markdown and are kept privately, listed in `docs/memory/pages.md`. Later ones: see below |
| The flavour guide and its Never list | Yes | `docs/voice-never.txt` and `docs/voice-scan.py` hold the rules that gate text |
| Promo images and old itch packages | Yes (project files) | Download the folder: see below |
| Project memory (who decided what, when) | Yes | `docs/memory/decisions.md` holds the settled ones. The engine and rules notes, cleaned, are in `docs/memory/notes/`; the rest were copied to a private folder on 26 December |

To keep copies, while you still can, in this order. About half an hour.

1. **[The backlog](https://claude.ai/artifact/RmkxWJxJY7TDRPokvwPc7d)**: export it as a spreadsheet.
   It changes daily, so a December copy is already old. It is the only full list of open items.
2. **[The hub](https://claude.ai/artifact/9AymSvcrS6rmUm78n4qj4M)**: open each row dated 22 December
   or later and download it, or Print, Save as PDF. Start with the Plan layer,
   then the designs marked for Drumian.
3. **Project files**, in the project's Library: `strata/release` (the supporter pack and how it is
   made), `strata/promo` and `strata/brand`.
4. Keep the copies outside the repository. The repository is public, and some of these notes are not
   for strangers.

**Working with another assistant later:** `CLAUDE.md` is also linked as `AGENTS.md` and
`GEMINI.md`, so most coding assistants read the same standing rules when opened in the
repository. Point any of them at this file and at `docs/memory/state.md` first.

## 11. Where the secrets are

No secret is written in this repository, and none should be.

| Secret | What it opens | Where it is kept | If lost |
| --- | --- | --- | --- |
| `BUTLER_API_KEY` | Pushing to itch.io | GitHub: [Settings, Secrets and variables, Actions](https://github.com/ghosthermes/Strata/settings/secrets/actions) | Make a new one at https://itch.io/user/settings/api-keys and paste it over the old secret |
| `ITCH_GAME` (not secret) | Which itch page | Same GitHub page, Variables tab | It is `blacklotusreforged/strata` |
| `READ_KEY` | Reading and deleting play logs | Cloudflare, as a secret on the `strata-playlog` Worker. Cloudflare never shows it again. A copy named `STRATA_LOG_KEY` sits in the claude.ai project's environment | Set a new one: below |
| Cloudflare sign-in | The receiver | Your own account | Cloudflare's account recovery |
| itch.io and GitHub sign-ins | Everything else | Your own accounts | Their account recovery |

**Get a read key you hold yourself.** Do this before access ends: the copy in the claude.ai project
may be the only readable one. A new key breaks nothing in the game, since only readers use it. No
setup needed:

1. In your password manager, make a new password: 48 characters, letters and digits only. Save it as
   "Strata play log key".
2. Open https://dash.cloudflare.com, **Workers & Pages**, `strata-playlog`, **Settings**,
   **Variables and Secrets**.
3. Edit `READ_KEY`, paste the new password as its value, type **Secret**, and press **Deploy**.
   *(untried: if there is no edit button, add a secret with the same name.)*
4. Test it with the first command in job 6. "answered 401" means the key does not match.
5. While Claude is still here, put the same key in the project's environment as `STRATA_LOG_KEY`, or
   Claude can no longer read the logs.

Keep keys in a password manager. Never in a file inside the repository, a commit message, an
issue, or a chat.
