# /live Page Architecture

**Updated:** 2026-12-31

The `/live` page displays real-time Warframe world state data: fissures, invasions, bounties, weekly missions, etc. It is the primary motivation for this fork's existence. This document covers the fork's module delegation strategy, how scripts are loaded and communicate, and how cards manage their own update lifecycles.

## Module Delegation

The fork's modifications to the live page are kept in dedicated files under `src/live/` rather than added directly to `live.ts`. This has several benefits:

1. **Testability.** Delegated modules can be imported and tested with Vitest (unit/jsdom), which is fast and covers the majority of scenarios. Code that remains in `live.ts` can only be tested with Playwright E2E tests, which are slower and better reserved for behavioural/interaction testing. Following the testing pyramid, Vitest is strongly preferred where possible.

2. **Easier merge conflict resolution.** Every line we change in `live.ts` is a potential merge conflict when pulling upstream updates. Keeping our changes minimal — typically a single guard clause or a short mutation loop per feature — means conflicts are rare and easy to resolve.

3. **Avoid growing a God file.** Upstream `live.ts` is about 1800 lines. The fork has actually reduced that count by several hundred lines by extracting the heavily modified sections into separate modules, making the remaining file easier to navigate.

4. **Strict linting for fork code.** Upstream uses a minimal `tsconfig.json` with most checks disabled. Fork files are covered by a separate `tsconfig.lint.json` in strict mode, catching type errors and enforcing consistent style — without having to fix pre-existing upstream violations first.

## Data Flow Overview

```text
live.php loads
    ↓
live.ts starts polling via src/live/world-state.ts → worldState global
    ↓
live.ts calls update functions (e.g. updateFissures(), updateWeekly())
    ↓
fork modules in src/live/ render specific cards using worldState
    ↓
timers schedule re-renders at each item's expiry time
```

`src/live/world-state.ts` fetches the world state and stores it on `globalThis.worldState` before calling the update functions supplied by `live.ts`. Fork modules treat the snapshot as a read-only input. A fixed one-minute poll also runs while the tab is hidden so notifications can detect new content. A separate timer checks the wall clock every second and triggers a fetch after a gap of at least 15 seconds so the page can update promptly after system sleep. Requests use the front proxy's one-minute cache. Each fetch dispatches a `worldstate-updated` event.

## Script Loading

The fork's TypeScript modules are compiled by esbuild into a single bundle: `typestripped/src-bundle.js`. This bundle is loaded by `components/commonjs.html`, which `live.php` includes **before** `live.js`, so all fork globals are available when `live.ts` starts executing.

Upstream scripts (`live.js`, `common.js`) are loaded without `type="module"`, so they cannot use ES6 `import` or `export`. Instead:

- Fork modules put entry points on `window` at module load time so non-module scripts such as `live.ts` can call them
- `live.ts` calls those functions by name; no existence checks are needed because the bundle always loads first
- Fork modules use ES `import` to call each other, but some existing modules also use `window` for shared helpers and rendering functions

## Expiry-Triggered Re-renders

Upstream schedules re-renders centrally. It keeps a handful of `window.refresh_*_at` globals (`refresh_fissures_at`, `refresh_weekly_at`, …), and a shared loop in `live.ts` checks them every 500 ms and calls the matching update function by name. A separate loop rewrites every countdown badge in the document every 100 ms.

The fork deliberately inverts this: each card schedules its own re-renders. `src/timer-registry.ts` knows nothing about cards. A module passes its own update function to `scheduleAt(expiry, ...)`, and its scheduling state stays private in module scope rather than on `window`. Badges register with the same 250 ms tick, which only visits what was registered and only touches the DOM when a badge's text changes. This avoids several problems with the global timers:

- **Each card shapes its own scheduling state.** Each upstream global holds one timestamp, so code with several expiries keeps the earliest by hand (`setFissuresExpiry()`, `setWorldStateExpiry()`), and a slot must be cleared or moved forward after it fires, or the loop calls the update function again on every check. In the fork, `fissures.ts` keeps one cancel function for the next refresh and `invasions.ts` keeps a `Map` of cancel functions.
- **Cards don't share a schedule.** Upstream's sorties, Archon Hunt, Darvo's deal, Baro, alerts and Archimedea all fold their expiries into the one `refresh_world_state_at` slot through `setWorldStateExpiry()`, and when it fires, `updateWorldState()` re-fetches and re-renders all of them. A fork card's schedule belongs to that card alone.
- **Callbacks can be cancelled one at a time.** `scheduleAt` returns a cancel function; upstream can only clear a whole slot.
- **New timers don't need a central branch.** Upstream needs a new `Window` property and a new branch in the shared loop, both on upstream lines (see [Module Delegation](#module-delegation), reason 2). A card's initial entry point may still need to be called from `live.ts`.
- **Unit-testable.** The upstream loop can only be exercised by Playwright. `timer-registry.ts` has its own unit tests, and card modules test their scheduling with Vitest's fake timers.

Several cards need to re-render when their content expires, without waiting for the next world state fetch (which occurs every minute). The pattern is:

1. After rendering, compute the expiry time of each active item
2. Register a callback with `scheduleAt(expiry, ...)`
3. The callback calls the same update function again

`scheduleAt` is deliberately not a `setTimeout`, which the fork used before. Browsers count a timeout's delay in time awake, so after the device sleeps it fires late by the length of the sleep. Comparing `Date.now()` on every tick has no such gap.

**Deduplication** is important: the update function may be called multiple times before an item expires (e.g. on filter changes with `shouldForceRender = true`). Each module handles this differently. For example:

- `fissures.ts` cancels the previous callback when its data changes or a forced update runs, and schedules only the earliest refresh across all three cards. Presentation-only redraws do not reschedule. [Conflicting fissures](fissure-conflicts.md) trigger a refresh at expiry so another fissure can become playable immediately. Ordinary expiries allow 60 seconds for the expired badge to remain visible. A routine poll skips the rebuild if ordinary expiries are the only change.
- `weekly.ts`: bare `scheduleAt`; repeated updates, including language redraws, can register multiple callbacks. Notifications require a changed weekly expiry, so same-week redraws stay silent.
- `bounty-checkboxes.ts`: `dailyResetTimer ||= scheduleAt(...)` — memoized via `||=`
- `calendar-seasons.ts`: bare `scheduleAt`; only one active season at a time

**Stale data retry**: Some modules (e.g. `weekly.ts`, `calendar-seasons.ts`, `circuit.ts`) retry in 5 seconds with `setTimeout` when worldState doesn't yet have the expected data, rather than rendering an empty state.

### Render Skipping

Some modules track the data they're concerned about from the last render. If the world state hasn't meaningfully changed since the last render, the re-render is skipped. The `shouldForceRender` parameter bypasses this; it exists primarily for card filters, so that when the user updates their display settings the card re-renders immediately rather than waiting for the next significant world state change. Fissure filters and language changes instead call `renderFissures()` directly, redrawing existing data without running notification detection. Other cards, such as invasions and Archimedea, do not skip unchanged renders.

## Filter Integration Points

`live.ts` and fork card renderers call filter functions during rendering; the fork registers shared helpers on `globalThis` before `live.ts` runs, so they are transparently picked up. The integration points are intentionally minimal — typically a single guard clause or a mutation loop on the items array — to keep the diff against upstream small.

## Globals from Upstream

Fork modules depend on globals provided by `live.ts` and `common.js`. The globals exposed by `live.ts` are listed at the bottom of that file.
