---
name: strata-multi-core
description: Multi-core design (items 869-879, 24 Dec): the proposal, steps, why no engine threads, approval state
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

The question (2026-12-23): should the game be made ready for several cores? Thread "Prepare Strata for multiple cores". Items 869 to 879 are its.

Design doc (Claude Doc): (private design page). APPROVED by Ghosthermes on a card, 2026-12-23 (pool 869 + meter lines 872 as first patch after Wuliuan, boundary rule 870 from Drumian, 221 stays Jiangshanian, map worker 871 waits on a meter report after Paibian). Nothing goes into Wuliuan; PRs from this thread merge only after Wuliuan ships.

Proposal: several whole single-threaded engines side by side (workers, memory copied, as 865/866 do), never threads inside one engine. No SharedArrayBuffer, no headers.
- 869 pool: world-making worker becomes a pool of 2-3 helper engines; first jobs forecast rolls and Continue's replay. Page only. First patch after Wuliuan.
- 870 boundary rule: page reads the engine through one frame a beat, writes through one order queue; a page test counts direct `X.` calls outside 04-data.js and fails when the count rises. Binding from Drumian. May add read-only frame fields in crates/web.
- 221 (already in Jiangshanian): live engine + clock in a worker.
- 871 map on an OffscreenCanvas worker: unscheduled, decided by a frame meter report after Paibian.
- 872 meter report prints core count, workers ran, crossOriginIsolated.
- Rules: helpers only compute things to show until 221; every job has a main-core fallback; helper answer == main answer check on the pinned world; cap three helpers.

Why no threads (checked 24 Dec): itch's "SharedArrayBuffer support" box is opt-in, moves the game to html.itch.zone (old saves unreachable), cross-site calls fail by default, Safari needs a separate window (https://itch.io/t/2025776/experimental-sharedarraybuffer-support). Offline file:// is never isolated. claude.ai NOT tested (872 will tell). Engine is ~3% of a second, and float sum order would need pinning.

Facts found: page has ~80 direct engine exports called from ~30 page files (crates/cli/assets/page/), reads via out_ptr/out_len JSON; crates/web is a plain C ABI, no bindgen.

BUILT 23 Dec: 870's test in draft PR 165 (branch claude/project-thread-8wg7lk): tools/page/boundary.js + boundary-budget.json (110 direct calls, 16 parts; 01-core.js and 04-data.js exempt), in tools/gate.sh, decisions.md + state.md entries. HELD until Wuliuan ships: then merge main in, re-pin (`BOUNDARY_PIN=1 node tools/page/boundary.js`), mark ready, merge on green. Next after that: 869 (needs the worker-made-worlds PR of 865/866 on main) and 872 (32-meter.js belongs to the performance thread: tell it first).

JAVASCRIPT (2026-12-23): no rewrite. The engine is already Rust, and browser limits are the same for a Rust page. Costs named: 1.4 MB untyped one-scope page, Steam needs a desktop wrapper (engine could run native with threads there). Possible later: type checks on the page JS.

871 SHELVED (coordinator relay, 23 Dec: Ghosthermes approved the speed design's phase 2 on a card, (private design page), items 890-896): the map on its own core is reopened only if the map's script is over 4 ms a frame on the floor machine after step 896. This supersedes "decided by a meter report after Paibian" above. 869, 870, 872, 221 stand; 890 and 891 share the first patch after Wuliuan with 869 and 872. Design doc updated. Repo decisions.md/state.md on PR 165 still carry the old 871 wording: fix when the branch is re-pinned after Wuliuan.

24 Dec: work moved to thread "Build the multi-core first steps". DRAFT PR 233 (branch claude/project-thread-bh2rhl) REPLACES PR 165 and holds 869, 870 and 872. Hold LIFTED 24 Dec (Ghosthermes wants the first patch in Wuliuan today): PR 233 MERGED 24 Dec (main e5ff212c; 165 closed with it). 869, 870, 872 done; owed: a meter report from itch. Boundary pin 116. tools/page/framed.js tests an itch-like frame (helpers work; policy that refuses workers falls back); the real itch.io frame is not reachable from the container, so a meter report from itch is the proof. Pool in page/14-helpers.js, test tools/page/helpers.js (parts pool, refused, continue), `?nohelp` turns it off. Budget page strips 7.5 s against 20.9 s on 4 cores. 871 shelved in design, memory and repo notes. Next in the design: 221 (Jiangshanian). Merges cleanly with PR 220.
