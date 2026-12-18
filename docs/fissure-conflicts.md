# Void Fissure conflicts

**Observed on December 18, 2026.** This document describes how Void Fissures behaved after the Tau update, as conflicts are common on both Fornax and Perita.

When several Void Fissures are active on the same node and one started later than all the others, **the newest fissure is playable**. This holds both across Normal and Steel Path and within a single mode. A newer fissure can expire first, giving an older one another turn.

## Reading the cards

| Icon | What it means | What happens next |
| --- | --- | --- |
| ℹ️ | This fissure is playable and overrides at least one other fissure. | Usually, no other fissure remains active when this one expires. If any do, the most recently activated one takes over. |
| ⏳ | This fissure is temporarily unavailable. | The tooltip gives its expected playable window, assuming no new conflicts. |
| ❌ | This fissure will expire without becoming playable again. | It has no remaining playable window. |

The badge always counts down to **that row's own expiry**. For ⏳, hover over or focus the icon to find out when play can resume. The two unavailable states dim the mission details to 50% opacity. The tier heading and icon stay at full opacity.

## Which fissures compete?

The cards group active Normal and Steel Path fissures by the world state's `Node` identifier. Two nodes can share a display name without conflicting. A fissure is active from `Activation` up to, but excluding, `Expiry`.

**Railjack Void Storms are shared across modes.** When a Void Storm is active on a node, the same storm is available on both Normal and Steel Path. The two modes therefore cannot override each other for that storm. The cards list it once under Void Storms and exclude it from this conflict check.

Fissures on the same node share a tier across Normal and Steel Path. Each card has its own tier filters, which apply after conflict resolution. Hiding Meso on the Steel Path card, for example, cannot make a blocked Normal Meso fissure playable.

A lone fissure has no conflict icon.

### Equal activation times need in-game verification

The most recent example was recorded before the Tau update. The world state at `Time = 1796129435` (December 1, 2026 at 12:50:35 UTC) records Normal and Steel Path Omnia fissures on `SolNode717` with the same `Activation` timestamp of `1796124542466`.

When the latest activations tie, the cards leave the entire group unmarked. As soon as one expires, the cards check the remaining fissures again. **Whether both fissures are playable is unknown.** The next time this happens, try launching each mode while both fissures are active and record whether both launch or one overrides the other.

If two older fissures started together, neither delays the other's predicted return. Both use the same potential start time, but each keeps its own expiry. A fissure that started before both must outlast both to return.

## When can an older fissure return?

Find the **latest expiry among all active fissures that started after it**. This is the earliest time the older fissure can return. If its own expiry is strictly later, it gets ⏳. Otherwise it gets ❌. The cards recalculate when a conflicting fissure expires.

For example, at 12:12 these three Meso fissures share a node.

| Mode | Activated | Expires | Status at 12:12 | Remaining playable window |
| --- | --- | --- | --- | --- |
| Steel Path | 12:10 | 12:20 | ℹ️ Playable | 12:12–12:20 |
| Normal | 12:05 | 12:30 | ⏳ Waiting | 12:20–12:30 |
| Normal | 12:00 | 12:45 | ⏳ Waiting | 12:30–12:45 |

At 12:20, the Steel Path fissure expires and the newer Normal fissure takes over. The older Normal fissure must wait until 12:30. If it also expired at 12:30, it would show ❌ from the outset because it would never regain the node.

## Tooltip wording

The examples below use the exact English wording. Either mode can be Normal or Steel Path. For mixed groups, the tooltip lists each overridden mode once, in order of most recent activation first. When activations tie, the tooltip lists Normal first for consistency. The cards use only activation times to determine priority.

### ℹ️ Playable

| Fissures overridden by the winner | Example |
| --- | --- |
| One in the opposite mode | This fissure has overridden the Normal fissure on this node. |
| One in the same mode | This fissure has overridden the other Normal fissure on this node. |
| Several, all in the opposite mode | This fissure has overridden the Normal fissures on this node. |
| Several, all in the same mode | This fissure has overridden the other Normal fissures on this node. |
| Several across both modes | This fissure has overridden the other Normal and Steel Path fissures on this node. |

### ❌ No remaining playable window

The qualifier depends on whether any other fissure shares the winner's mode. In a mixed group, all ❌ rows use the same description of the winner.

| Group | Example |
| --- | --- |
| Only the winner is in its mode | This fissure has been overridden by the Steel Path fissure on this node. |
| Two fissures in the same mode | This fissure has been overridden by the other Normal fissure on this node. |
| Three or more fissures, at least one sharing the winner's mode | This fissure has been overridden by the newest Normal fissure on this node. |

### ⏳ Temporarily unavailable

| What determines the return time | Example |
| --- | --- |
| The current winner's expiry | Available again from 12:20:00 PM to 12:30:00 PM (~10 minutes), after the newer Steel Path fissure expires. |
| Another newer fissure outlasts the current winner | Available again from 12:30:00 PM to 12:45:00 PM (~15 minutes), after all newer fissures on this node have expired. |

Both times use the player's local clock. If the window crosses midnight, the end also includes the date. The duration covers only the playable window. Below one minute it rounds to the nearest second, with a minimum of one second, as in `(1 second)` or `(45 seconds)`. At one minute or more it rounds to the nearest minute and adds a tilde, as in `(~1 minute)` or `(~15 minutes)`.

## Related code

- [Fissure rendering and conflict resolution](../src/live/fissures.ts)
- [Unit tests for conflict rules and tooltip wording](../src/live/fissures.test.ts)
- [Playwright tests for tooltips and expiry transitions](../e2e/live/fissure.spec.ts)
- [Live page expiry scheduling](live-page-architecture.md#expiry-triggered-re-renders)
