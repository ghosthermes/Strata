---
name: strata-ownership
description: Landlords, rent and ownership of buildings in Strata (copy Victoria 3: estates, financial districts, workers invest; polity-built is nationalised); the slices planned and the split with the engine thread
metadata:
  type: project
  modified: 2026-12-01T17:06:43.802Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

The ask (2026-12-01): landlords and rent, copied from Victoria 3. Estates, financial districts and workers each raise money and invest in buildings, as a player or an unplayed realm does. What a polity pays for is usually nationalised; laws, debt defaults and a toggle on each building decide what is private.

**Coordinator's order (same hour):** backlog and roadmap it as M4 work, slice it so every build stays playable, agree the split with the engine thread (thread-ownership (private note)) before coding. It applies to every realm and acts through material things (gate rules, items 289 and 291). A design fork her message and Victoria 3 do not settle goes to the coordinator.

**Split AGREED with the engine thread (2026-12-01):** build thread owns owner shares per building, who raises money and invests, privatise and nationalise (laws, defaults, toggles), pages, releases. Engine thread owns the rent rule (differential over the worst plot of its kind plus an absolute floor set by the landed's hold), its deduction in `produce()` before capital's accumulation, what the triangles read, and lords into landlords.

**Interface agreed:** on `Region`, `owners: [[f64; 4]; plant kinds]`, shares per building kind summing to 1, order state, capital, landed, workers (build thread's field; engine thread only reads). Founding shares by the order in force (lords: landed; capital: capital; Directorate: state; councils: workers); every level a treasury pays for goes to state. Reserved for the engine thread on Region: `rent: f64`, `dividend: [f64; N_OWNERS]`: they compute both, the build thread does not. No wealth stock per class: a class's wealth is its owner shares times `r.book`, derived. Pools are cash waiting to build. Accumulation runs only on the financiers' share; the realm's share clears to the treasury. A default's forced sale prices at `triangles::devalue(r)`. They start the rent rule once slice 1 is on main.

**Slices (backlog items 300 to 304, M4; 299 is the engine thread's calm-villages item):**
1. 300 Owner shares on every building kind in every realm, shown on pages. No behaviour change of its own.
2. 301 Rent and dividends on the Books page (the engine thread's rule).
3. 302 Investment pools: estates, financial districts and workers raise money from what they own and build by the Build rules.
4. 303 Privatise and nationalise: a toggle on each building, laws on who may own what, a default on debt forcing a sale (needs a debt rule first).
5. 304 Balance pass and politics that read ownership.

**Why:** her core purpose is a strict historical-materialist engine; ownership is the relation the classes are defined by. **How to apply:** when in doubt copy Victoria 3's ownership (manor houses, financial districts, worker co-ops, investment pool, economic-system laws). Order on main: 0.33.0 (wars) first, then slice 1 or the lords' switch build, whichever is ready.

**Slice 1 released as 0.35.0 (2026-12-01):** see [strata-ownership-slice1](strata-ownership-slice1.md).
