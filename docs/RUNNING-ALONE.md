# Running Strata alone

For Ghosthermes, on Windows, without an AI assistant. Each job below stands on its own: find the
job, do its steps in order, stop.

**Status: draft of 22 December 2026.** The build, table and log commands were run on Linux on that
day. The Windows setup (job 0) and the dashboard clicks on itch.io and Cloudflare are written
from their documentation and have not been walked through yet. A test pass is planned for
30 December, after Wuliuan ships. Steps not yet walked through are marked *(unchecked)*.

| I want to | Job |
| --- | --- |
| Set up my computer, once | [0](#0-set-up-once) |
| Build the game and open it | [1](#1-build-the-game) |
| Know a change is safe | [2](#2-run-the-checks-that-matter) |
| Cut a new version | [3](#3-cut-a-version) |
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
this job gives you, so they match what GitHub's checks run. *(unchecked on Windows)*

1. Open PowerShell as administrator and run `wsl --install`. Restart when it asks. Ubuntu opens
   and asks for a user name and password of your choosing.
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

4. Only if you will run the page tests (job 2):

   ```
   npm install --no-save --no-package-lock playwright@1
   npx playwright install --with-deps chromium
   ```

5. To push changes back to GitHub, sign git in once: install the GitHub CLI (`sudo apt install -y gh`),
   then `gh auth login` and follow its prompts.

From now on, start every session with `cd ~/Strata && git pull`.

## 1. Build the game

```
cargo build --release -p strata-web --target wasm32-unknown-unknown
cargo run --release --bin strata -- game
explorer.exe out/game
```

The first build takes a few minutes; later ones under a minute. The last line opens the folder in
Windows. Double-click `strata.html`. That one file is the whole game.

`docs/index.html` is a different thing: it is the **last released** build, and it is what goes to
itch.io. Building does not touch it. Job 3 does.

## 2. Run the checks that matter

Pick by what you changed.

| I changed | Run | Takes |
| --- | --- | --- |
| Words or page files only (`crates/cli/assets`) | `sh tools/gate.sh quick` | well under an hour *(untimed)* |
| A figure in `balance.txt` | job 9 | 20 seconds to 10 minutes |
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

The cheaper way to run all four is to let GitHub do it: push a branch, open a pull request, and
the checks run there (about three runner hours; see [billing](https://github.com/settings/billing)
for what is left this month). Changes that touch only `.md` files, `docs/`, `release/` or
`changes/` run nothing, on purpose.

If a check fails and you cannot see why, do not ship. Take the change back with
`git checkout -- .` (uncommitted) or `git revert <commit>` (committed).

## 3. Cut a version

A version is five edits and one build. Do this on `main` with the checks green.

1. Pick the number. Fixes raise the last part (0.154.0 to 0.154.1); new things raise the middle
   (0.154.0 to 0.155.0). After 0.199 comes 0.200. Never 1.0 until the 1.0 goals are met.
2. `crates/cli/assets/page/01-core.js`: change `VERSION = "..."`.
3. `README.md`: change the `Version 0.x.y.` line.
4. `CHANGELOG.md`: add `## 0.x.y` at the top with what changed. If there are files in `changes/`,
   move their text under the heading and delete them. A named Update gets its name in the
   heading: `## 0.160.0 "Wuliuan"`.
5. `crates/cli/assets/text/about.txt`: add the version's line, in the manner of the lines there.
6. Build (job 1), then copy the build over the released one and commit:

   ```
   cp out/game/strata.html docs/index.html
   git add -A && git commit -m "0.x.y: what changed" && git push
   ```

   The copy is `strata.html`, not the `index.html` beside it.

7. Update `docs/memory/state.md` with where things stand.

## 4. Push to itch.io

The page is https://blacklotusreforged.itch.io/strata. What goes up is always `docs/index.html`,
so cut the version first (job 3). The store page changes only for named Updates, never patches.

### Way A: the workflow (no setup, needs Actions minutes)

1. Open https://github.com/ghosthermes/Strata/actions/workflows/itch.yml
2. Press **Run workflow**. Leave the branch on `main`.
3. First time, or when unsure: tick **dry run**, press the green button, and read the log. It
   says what it would push and changes nothing.
4. Run again without dry run. It takes a few minutes.
5. Open the store page in a private window and check the version in the game's menu.

If the run fails at "Check the page and the key are set", the itch key has gone: see job 11.

On 17 December a push landed as new uploads beside the old ones. If that happens: on the page's
[Edit game](https://itch.io/dashboard) screen, tick "This file will be played in the browser" on
the new `html` upload, delete the old uploads, save.

### Way B: by hand (when Actions has no minutes)

1. `sh release/itch/package.sh`. It refuses to package a page whose version does not match or
   that would reach the network. It writes two files into `out/itch/`.
2. `explorer.exe out/itch`
3. On itch: [Dashboard](https://itch.io/dashboard), Strata, **Edit game**, Uploads.
4. On the `html` upload choose **Replace** and pick `strata-web-<version>.zip`.
5. On the `offline` upload choose **Replace** and pick `strata-offline-<version>.html`.
6. Save. Replace keeps "played in the browser" ticked. Check the page in a private window.

With no Ubuntu at all: download `docs/index.html` from GitHub ("Download raw file"), keep the name
`index.html`, right-click it, Send to, Compressed folder. That zip is the `html` upload, and a
copy of the same file renamed `strata-offline-<version>.html` is the other. *(unchecked)*

### When it is a named Update

Also: a new cover (630x500) and store shots, a devlog post titled with the Update's name, and the
store text from `release/itch/PAGE.md` if it changed. If the build changes what the play log
sends, paste the Privacy section from `PAGE.md` into the store page in the same sitting.

## 5. Undo a bad release

Players' saves are safe either way: a save is a list of choices, kept in their browser, and an
older build replays it and says so if history comes out differently.

Every released build is in git. List them:

```
git log --format='%h %ad %s' --date=short -- docs/index.html | head
```

Pick the last good one (say `8de6469`, which is 0.154.0).

**From a browser, no setup:** *(unchecked)*

1. Open `https://github.com/ghosthermes/Strata/tree/<that commit>`.
2. Click the branch box at the top left, type `rollback`, and choose "Create branch rollback
   from <commit>".
3. Go to the [itch workflow](https://github.com/ghosthermes/Strata/actions/workflows/itch.yml),
   Run workflow, set **Use workflow from** to `rollback`, run.
4. Delete the `rollback` branch afterwards.

This works for any build from 0.149.1 on. Older commits lack the workflow.

**By hand:** `git checkout <that commit>`, then job 4 way B, then `git checkout main`.

Then fix `main` so the next release is good: `git revert <the bad commit>` (for a merge,
`git revert -m 1 <merge commit>`), cut a patch version (job 3), and push it the normal way.
Never rewrite history on `main`.

## 6. Read the play logs

Only the copy played in the browser on itch.io sends logs, and only if the player left them on.
You need the read key (job 11).

```
export STRATA_LOG_KEY=<the key>
node tools/playlog-read.js --remote --since 2026-12-18 --limit 500
node tools/playlog-read.js --remote <run id>
```

The first lists runs, newest first: id, version, seed, era, the year reached, lines, first and
last time heard from. The second prints one game: a header, then a line of figures a year.

How to read a list quickly:

- **0 or 1 lines**: the player never started the clock or left at once. In December that was
  about four sittings in ten.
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

**Monthly, two minutes:** in the dashboard open the D1 database and look at its size. It was
under 1 MB on 20 December; the free plan allows 5 GB *(unchecked: read the current limit on the
page)*. Then open the Worker and glance at its errors graph.

**Turn it off** (from the dashboard, no setup) *(unchecked)*: Workers, `strata-playlog`,
Settings, Variables: set `LOGS` to `off` and deploy. The game gets a 410 and stops sending. The
same from Ubuntu: set `LOGS = "off"` in `tools/playlog-worker/wrangler.toml`, then
`npx wrangler deploy` from that folder.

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

1. Ask for one of: the **run id**, or the game's **seed and the date** they played. From the
   build that carries the browser number (item 595), also: the number shown when they hover the
   play-log switch in the menu.
2. With seed and date, find the run:
   `node tools/playlog-read.js --remote --since <the date> --limit 500` and match the seed.
3. Delete it (with the key set as in job 6):

   ```
   curl -s -X DELETE -H "authorization: Bearer $STRATA_LOG_KEY" https://strata-playlog.blr-guardbot.workers.dev/run/<run id>
   ```

   For a browser number, once item 595 is live on the receiver:

   ```
   curl -s -X DELETE -H "authorization: Bearer $STRATA_LOG_KEY" https://strata-playlog.blr-guardbot.workers.dev/player/<number>
   ```

4. Check it is gone: `node tools/playlog-read.js --remote <run id>` should answer 404.
5. Reply: "Your play log has been deleted. Turning logs off in the game's menu stops new ones."

Without the key, from the dashboard *(unchecked)*: open the D1 database, Console, and run
`DELETE FROM runs WHERE id = '<run id>';`

If you cannot match a run to the person, say so honestly: the logs hold no name, email or
address, so a run can only be found by what they tell you about it.

## 9. Change a balance figure safely

Figures tuned for play live in one file, `crates/sim/data/balance.txt`, one name and one number
each, with a comment saying what it does. Changing a figure never changes the engine's rules.
Rules change only through an approved design.

1. **Try it without changing anything** (20 seconds):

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
6. **Check thin options before the long gate** (about 4 minutes for two options):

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
| The claude.ai playable build | Yes | `docs/index.html` is the same game |
| Play logs from the claude.ai build | Yes | None. The itch logs are at Cloudflare |
| The backlog sheet | Yes | Export it: see below |
| The hub and every design doc it lists | Yes | Save each: see below |
| The flavour guide and its Never list | Yes | `docs/voice-never.txt` and `docs/voice-scan.py` hold the rules that gate text |
| Promo images and old itch packages | Yes (project files) | Download the folder: see below |
| Project memory (who decided what, when) | Yes | `docs/memory/decisions.md` holds the settled ones. The engine and rules notes, cleaned, are in `docs/memory/notes/`; the rest were copied to a private folder on 26 December |

To keep copies, while you still can:

1. **The hub** (https://claude.ai/artifact/9AymSvcrS6rmUm78n4qj4M) lists every page. Open each
   row that matters and use the page's download or export button, or the browser's
   Print, Save as PDF. Start with the backlog, the Updates plan, and the design docs marked
   current.
2. **The backlog sheet** (https://claude.ai/artifact/RmkxWJxJY7TDRPokvwPc7d): export it as a
   spreadsheet file. It is the only complete list of open items and their permanent IDs.
3. **Project files:** in the project's Library, download `strata/promo`, `strata/brand` and
   `blr/`. The promotion kit's images are also in the repository under `release/promo-kit/`.
4. Put the copies in one folder outside the repository. The repository is public, and some of
   these notes are not for strangers.

If Claude is still here on 30 December, ask it to export all of this into one archive for you.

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

**Get a read key you hold yourself.** Do this before access ends: the copy in the claude.ai
environment may be the only one you can still see. Setting a new key breaks nothing in the game,
since only readers use it. From `tools/playlog-worker/` in Ubuntu: *(unchecked)*

```
npx wrangler login
openssl rand -hex 24
npx wrangler secret put READ_KEY --name strata-playlog
```

The second line prints a new key. Copy it into your password manager, then paste it when the
third line asks. From then on `STRATA_LOG_KEY` in job 6 is that key.

Keep keys in a password manager. Never in a file inside the repository, a commit message, an
issue, or a chat.
