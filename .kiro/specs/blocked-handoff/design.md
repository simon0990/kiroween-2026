# Design Document

## Overview

Blocked handoff adds two append-only event types to the existing Page model: `held` (recipient, required message) and `resolved` (sender, required message). A page allows at most one `held` event. Resolving a hold reopens the same next-action set as a fresh `read`/`clarified` page (acknowledge or callback, up to the existing three-callback limit). Responsibility transfers only on an explicit `acknowledged` event, exactly as today.

All logic lives in the existing DOM-independent `dist/pager.mjs`. The Worker (`server/handoffs.mjs`, `server/index.mjs`) and D1 schema are otherwise unchanged: the same role-bound bearer tokens, the same revision-before-type check, the same `page_json` column holding the serialized Page (now sometimes `version: 2`). The UI (`dist/app.mjs`) adds two buttons, two status labels, and two timeline entries, reusing the existing reply dialog, the existing 180-character cap and hint, and the existing activity list, conflict dialog, and polling loop.


## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[dist/app.mjs] --> Model[dist/pager.mjs]
    end
    UI -- fetch --> API[server/handoffs.mjs]
    API --> Model
    API --> D1[(D1: handoffs)]
```

No new modules and no new endpoints. `applyAction`, `encodePage`, `decodePage`, `classifyImport`, and `reconcilePage` gain two new event types; their signatures are unchanged. `server/handoffs.mjs` is unaffected at the routing level — it already forwards `type`/`message`/`revision` opaquely to `applyAction` and stores whatever `page.events.length` comes back.

## Components and Interfaces

### Pager_Model (`dist/pager.mjs`)

**Transition table.** `NEXT_EVENTS` and `ACTION_ROLES` extend to:

| From status | Allowed next | Role |
|---|---|---|
| `read` | `callback`, `acknowledged`, **`held`** | recipient |
| `clarified` | `callback`, `acknowledged`, **`held`** | recipient |
| **`held`** | **`resolved`** | sender |
| **`resolved`** | `callback`, `acknowledged` | recipient |

`sent`, `callback`, and `acknowledged` gain no new outgoing edges: `held` is only reachable from `read`/`clarified`, and only when no earlier event in the history has type `held` (the one-hold check is a history scan, not a transition-table edge, because the table alone cannot express "at most once ever").

`held` and `resolved` join `isMessageEvent` (`callback`, `clarified`, `held`, `resolved`) so they reuse `requiredText(message, 'message')` — same "Message is required." and same 180-character limit error as today, no new error strings for size/emptiness.

`validateTransition` adds one check after the existing per-type checks: when appending `held`, scan `events` for an existing `type === 'held'`; if found, throw the one-hold-limit error ("This page already has a hold on it." or equivalent — wording follows the existing style of `validateTransition`'s messages). This scan is O(n) over at most 11 events, negligible.

`MAX_EVENTS` becomes `3 + 2 * MAX_CALLBACKS + 2` = 11 (the existing `3 + 2*3` for sent/read/acknowledged plus three callback/clarified pairs, plus 2 for held/resolved). `MAX_CALLBACKS` stays 3; the callback counter (`events.filter(({ type }) => type === 'callback').length`) is unchanged and does not count `held`/`resolved`, so a hold-then-resolve cycle never consumes callback quota (Requirement 3.6).

**Page shape.** `PAGE_FIELDS`/`DETAIL_FIELDS` are unchanged — `held`/`resolved` are ordinary events in the `events` array, not new page-level fields. `version` becomes 1 or 2 depending on content (see Data Models). `validatePage` checks `fields.version === 1 || fields.version === 2` instead of `=== VERSION`, and `validateEvents` rejects a `held`/`resolved` event when the page's resolved version is 1 (see Backward Compatibility below).

**Next-actor derivation.** No new exported function: `pageStatus(page)` already returns `events.at(-1).type`, so it returns `'held'` or `'resolved'` directly. The UI maps those two new statuses to labels and actor lookups the same way it maps the five existing ones.

### Handoff_API (`server/handoffs.mjs`)

No code changes are required for the action path: `actOnHandoff` already passes `body.type` and `body.message` through to `applyAction(current, row.role, body.type, body.message, at)` and lets it throw. `held` and `resolved` fall out of that existing call for free — role mismatch, bad transition, bad message, and the one-hold limit all surface as the existing `problem(400, error.message)` branch. Revision staleness (409) and missing/wrong token (404) are already checked before the action type is read, so they apply unchanged to the two new types (Requirement 6's ordering constraint is already satisfied by the current code at lines handling `body.revision !== row.revision` before `applyAction`).

`createHandoff` calls `decodePage(body.snapshot)`, which already accepts both versions once `decodePage` is extended — no change needed there either. The 20 KiB create-body and 4 KiB action-body limits (`MAX_CREATE_BYTES`, `MAX_ACTION_BYTES`) are unchanged constants; see Size Budget below for why they still hold.

No D1 migration: `page_json` is a TEXT column holding arbitrary JSON (`drizzle/0000_handoffs.sql`), so a version-2 Page serializes into the same column a version-1 Page used. An existing version-1 `Live_Record` loads, decodes, accepts a `held` action, and re-serializes as version 2 in the same row — exactly Requirement 6.9.

### Pager_UI (`dist/app.mjs`)

- `states` gains two entries, `held` and `resolved`, each with `{ screen, title, mark, role }` following the existing shape (`role` is the role of the *actor who produced that event*, used to look up the actor's display name — compare `clarified: { role: 'sender' }` which names the clarifier).
- `actionLabels` gains `held: 'Place on hold'` and `resolved: 'Resolve and request acknowledgment'`.
- `renderActions(status)` gains two branches:
  - `role === 'recipient' && ['read', 'clarified'].includes(status) && !hasHoldEvent(page)` → add `'held'` alongside the existing `acknowledged`/`callback` additions (Requirement 7.2). `hasHoldEvent` is a one-line scan of `page.events`, mirroring the existing callback-count scan already in that function.
  - `role === 'sender' && status === 'held'` → actions = `['resolved']` only (Requirement 7.3).
  - `role === 'recipient' && status === 'held'` → actions = `[]` (Requirement 7.4); `responseCopy` already renders "Waiting for `{actor}`" whenever `role !== nextRole`, so no change there — `nextRole` just needs `held`/`resolved` added to its mapping (see below).
  - `role === 'recipient' && status === 'resolved'` → actions = `['acknowledged']` plus `'callback'` under the existing three-callback guard (Requirement 7.5); this is the same code path `read`/`clarified` use today, so `resolved` is added next to them in the `includes` list rather than duplicating logic.
- `held` and `resolved` both route through `openReply`/`commitAction` exactly like `callback`/`clarified` do today — the dialog, its heading, its field cap, its hint, its Cancel and close controls are all unchanged (Requirement 7.6). `openReply` sets `find('reply-label').textContent` to `'Your reason'` for `held` and `'Your note'` for `resolved` (paralleling the existing `callback`/`clarified` ternary), and `find('send-reply').textContent` to the action label.
- `responseCopy`'s `nextRole` ternary (`status === 'callback' ? 'sender' : 'recipient'`) extends to also map `'held'` → `'sender'` (sender acts next) and `'resolved'` → `'recipient'` (recipient acts next), matching 7.7/7.8's Next_Actor rules. `guidance[status]` gains two entries using the same `[heading, instruction]` shape, with `actor` resolved the same way (`page.sender` when the next actor is the sender, else `page.owner`).
- `activityRows` needs no change: it already renders `info.title` (new for `held`/`resolved`), the actor name from `info.role`, `event.message` as a `textContent` paragraph (already text-only, satisfying 7.13), and the formatted time, generically for any event type present in `states`.
- Status names: `states.held.screen` / `states.resolved.screen` get distinct strings, e.g. `'On hold'` and `'Resolved'`, satisfying 7.10 by construction (different from each other and from `'New page'`, `'Read'`, `'Callback requested'`, `'Clarification received'`, `'Acknowledged'`).
- Overdue badge (`renderClock`) needs no change: it already keys only off `last.type !== 'acknowledged'` vs `=== 'acknowledged'`, so `held`/`resolved` fall into the existing "pending/overdue" branch automatically (Requirement 7.12).
- Layout (7.11): no new DOM regions. The decision, owner, deadline, and `response-heading`/`response-description` (Next_Actor copy) are already always-visible elements; nothing about `held`/`resolved` statuses hides them.
- `importLink`'s role-selection for snapshots (`pageStatus(imported) === 'callback' ? 'sender' : 'recipient'`) and `use-incoming-snapshot`'s equivalent ternary both extend per Requirement 5.14: "select the `sender` role for an open callback and an On_Hold Page, and the `recipient` role for every other status." The ternary becomes `['callback', 'held'].includes(pageStatus(imported)) ? 'sender' : 'recipient'`. This one ternary is shared by both call sites (`importLink` and `use-incoming-snapshot`'s click handler), so it is factored into a small helper (e.g. `roleForStatus(status)`) to avoid duplicating the list.

## Data Models

### Page (JSON, version 1 or 2)

Unchanged shape:

```ts
{
  version: 1 | 2,
  id: string,          // 1-64 chars, [A-Za-z0-9_-]
  decision: string,    // ≤80 trimmed chars
  evidence: string,    // ≤280 trimmed chars
  owner: string,        // ≤40 trimmed chars
  sender: string,        // ≤40 trimmed chars
  dueAt: number,        // integer ms, > first event's at
  events: Event[],      // 1-11 entries, starts with 'sent'
}
```

### Event

```ts
{ type: 'sent'|'read'|'callback'|'clarified'|'acknowledged'|'held'|'resolved', at: number }
// 'callback' | 'clarified' | 'held' | 'resolved' additionally carry:
{ message: string }   // ≤180 trimmed chars, non-empty after trim
```

### Version discriminator

`version` is **derived from content, not chosen by the caller**: `encodePage` sets `version: 1` when `events` contains no `held`/`resolved` event, and `version: 2` otherwise. This is a pure function of the event list, so `applyAction` appending the first `held` event naturally flips a version-1 Page to version 2 in its return value (Requirement 5.9), and no caller ever has to track versions explicitly.

`decodePage`/`validatePage` accept `version` 1 or 2. For a `version: 1` page, `validateEvents` additionally forbids any `held`/`resolved` event in the list (Requirement 5.5) — this is what makes version 1 a strict legacy subset rather than just a different label. A version 2 page must contain a hold event. The validator checks that the declared version matches the event history. This keeps the two versions byte-identical for legacy-only content (Requirement 5.1/5.4) and means version is a derived label, never a second source of truth that could disagree with the event list.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Hold is appended only from read or clarified, without a prior hold

For all valid Pages whose latest event is `read` or `clarified` and whose event list contains no `held` event, and for all non-empty messages at most 180 characters after trimming, and for all action times at or after the latest event's time, applying a `held` action by the `recipient` role appends exactly one `held` event with the trimmed message and the given time, and leaves every earlier event unchanged.

**Validates: Requirements 1.1, 1.8, 4.3**

### Property 2: Hold is rejected outside its legal status, role, timing, or hold count

For all valid Pages and all attempted `held` actions, the action is rejected — and the event list is left unchanged — whenever any of: the latest event's type is not `read` or `clarified`; the actor role is `sender`; the action time precedes the latest event's time; the page already contains a `held` event; or the message is empty, whitespace-only, or exceeds 180 characters after trimming.

**Validates: Requirements 1.2, 1.3, 1.4, 1.5, 1.6, 1.7**

### Property 3: Resolve is appended only from held, and reopens acknowledge/callback

For all valid Pages whose latest event is `held`, and for all non-empty messages at most 180 characters after trimming, and for all action times at or after the latest event's time, applying a `resolved` action by the `sender` role appends exactly one `resolved` event with the trimmed message, and the resulting Page accepts an `acknowledged` action from `recipient` and — whenever fewer than three `callback` events exist in the history — accepts a `callback` action from `recipient`, with no other type accepted.

**Validates: Requirements 2.1, 2.7**

### Property 4: Resolve is rejected outside its legal status, role, or timing

For all valid Pages and all attempted `resolved` actions, the action is rejected — and the event list is left unchanged — whenever any of: the latest event's type is not `held`; the actor role is `recipient`; the action time precedes the latest event's time; or the message is empty, whitespace-only, or exceeds 180 characters after trimming.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**

### Property 5: On-hold pages accept no transition except resolve

For all valid Pages whose latest event is `held`, every action other than a valid `resolved` action (including `acknowledged` and `callback`) is rejected as unavailable at this stage.

**Validates: Requirements 3.1**

### Property 6: Callback rounds after a resolution behave exactly like callback rounds after a read or a clarification

For all valid Pages, and for any sequence of up to three `callback`/`clarified` round trips, the sequence of accepted actors, accepted message bounds, and the point at which the three-callback limit is reached is identical whether the round trips start from a `resolved` event or from a `read`/`clarified` event with the same existing callback count.

**Validates: Requirements 3.4, 3.6**

### Property 7: Hold and resolution events never count toward the callback limit

For all valid Pages containing any number of `held` and `resolved` events interleaved with `callback` events, the number of accepted `callback` events before the three-callback limit is reached depends only on the count of `callback` events in the history, not on the presence or count of `held`/`resolved` events.

**Validates: Requirements 3.6**

### Property 8: Legacy-only histories behave exactly as the current released model

For all event histories composed only of `sent`, `read`, `callback`, `clarified`, and `acknowledged` events, every accept/reject decision made by the extended transition rules, and the resulting Page on acceptance, is identical to the decision and resulting Page the pre-hold released model would produce for the same history and the same action.

**Validates: Requirements 3.7, 5.1, 5.4**

### Property 9: History length and the one-hold limit are enforced together

For all valid Pages at the 11-event History_Limit, every further action is rejected and the history is left unchanged, regardless of action type, role, or validity of its other fields; and for all valid Pages, no accepted sequence of actions ever produces a second `held` event.

**Validates: Requirements 4.1, 4.2, 1.5**

### Property 10: Appending preserves the existing prefix

For all valid Pages and all actions that are accepted, the resulting Page's event list equals the original event list with exactly one new event appended; no earlier event's type, time, or message is altered, reordered, or removed.

**Validates: Requirements 4.3**

### Property 11: Version reflects content, and encode/decode round-trips for both versions

For all valid Pages, `encodePage` produces `version: 1` if and only if the Page's events contain no `held` or `resolved` event, and `version: 2` otherwise; and for all valid Pages of either version, `decodePage(encodePage(page))` produces a Page deeply equal to the original.

**Validates: Requirements 5.2, 5.3, 5.9, 5.10**

### Property 12: A version-1 label is rejected when the content is not legacy-only

For all event histories containing at least one `held` or `resolved` event, a Page object asserting `version: 1` is rejected by `decodePage`/`validatePage`, regardless of whether the rest of the history is otherwise valid.

**Validates: Requirements 5.5**

### Property 13: Only versions 1 and 2 are accepted

For all Page objects whose `version` field is a value other than 1 or 2, `decodePage`/`validatePage` rejects the Page as unsupported.

**Validates: Requirements 5.6**

### Property 14: The longer shared-prefix history wins on import, across hold and resolution events

For all pairs of event histories sharing the same Page id and the same core details, where one history is a proper prefix of the other (the shared prefix and the extension may each include `held`/`resolved` events consistent with the transition rules), reconciling the pair yields the longer history; and for all pairs sharing the same id with any field among decision, evidence, owner, sender, or dueAt differing, reconciliation is rejected as a details change regardless of the presence of `held`/`resolved` events.

**Validates: Requirements 5.11, 5.13**

## Property Reflection

The initial list had overlap that the properties above already consolidate:

- 1.4's "latest-event-not-read/clarified rejects held" and 3.2's "Resolved rejects held" are the same rule (Resolved is one of the five non-read/clarified statuses), folded into Property 2.
- 1.5 ("page already has a hold") appears both as a held-specific rejection (Property 2) and as a general one-hold invariant (Property 9); kept in both because Property 2 is about the single-action boundary and Property 9 is about the invariant holding across arbitrarily long accepted sequences — removing either would leave a gap (Property 2 alone doesn't rule out a bug that allows a second hold via some other code path; Property 9 alone doesn't pin down the single-action rejection message path tested in Requirement 1.5).
- 3.1 ("On_Hold rejects acknowledged and callback") and the "On_Hold rejects held" portion of 3.2 are the same "only resolved is legal while held" rule, merged into Property 5.
- 3.5 ("open callback rejects held and acknowledged") is subsumed by Property 2 (held is already illegal from any non-read/clarified status, and `callback` is a non-read/clarified status) and by the pre-existing open-callback-rejects-acknowledged behavior already covered by the existing `NEXT_EVENTS` table and Property 8's equivalence claim; no new property needed.
- 5.1, 5.3, 5.4, 5.9, and 5.10 (version-1 tagging, decodability of both versions, legacy equivalence, version flip on first hold, and round-trip) collapse into two properties: Property 11 (version-is-a-content-function plus round-trip) and Property 8 (legacy equivalence), since 5.4 is a special case of 8 and 5.9 is a special case of 11.
- 4.1 ("limit to History_Limit and Hold_Limit") is restated as Property 9 combining the boundary rejection (4.2) with the one-hold invariant, rather than as a separate always-true restatement of the two limits.

## Error Handling

No new error vocabulary. `held` and `resolved` reuse the exact `Error` messages `validateTransition`, `requiredText`, and `ACTION_ROLES` already produce for every other action type:

| Condition | Message source | Existing example it matches |
|---|---|---|
| Wrong role | `'This role cannot perform that action.'` | same as `sender` calling `read` today |
| Illegal status for the action | `'That action is unavailable at this stage.'` | same as `callback` after `acknowledged` today |
| Action time before previous event | `'The action time must be at or after the previous action.'` | same as any out-of-order action today |
| Empty/whitespace message | `'Message is required.'` | same as empty `callback` message today |
| Message over 180 trimmed chars | `'Message must be 180 characters or fewer.'` | same as an over-long `clarified` message today |
| Second hold on a page | new, one-hold-specific message (e.g. `'This page already has a hold on it.'`) | no existing analogue — this is the one genuinely new error string |
| Version not 1 or 2 | `'This version of the page is unsupported.'` | same as any non-1 version today |
| `held`/`resolved` present under a `version: 1` label | reuses the existing invalid-history error path (`'The page history is invalid.'` or a transition error, depending on which check fires first) | same as any structurally invalid decoded page today |

`server/handoffs.mjs` needs no new error branches: `actOnHandoff`'s existing `catch (error) { return problem(400, error.message); }` already turns every one of the above into the same 400 response shape used for every other action rejection. Revision staleness (409), missing/invalid-role token (404), and oversize/malformed request bodies (400, independent of the model) are all checked before `applyAction` runs and are completely unaffected by the new types.

## Size Budget

The measured eleven-event fixture uses the maximum field widths, escaped control characters, and 17-character epoch timestamps. It serializes to 12,025 JSON bytes and a 16,034-character snapshot. The create body is 16,068 bytes. A worst-case resolution body is 1,126 bytes. All three fit within the existing limits. One hold and its resolution fit alongside all three callback rounds.

## Backward Compatibility

- Every history made only of `sent`/`read`/`callback`/`clarified`/`acknowledged` events continues to validate, transition, encode as version 1, and decode identically to the pre-hold model (Property 8).
- A version-1 snapshot or Live_Record containing a `held`/`resolved` event is impossible to produce by this design (encode always derives version 2 for such content) and is rejected on decode if encountered anyway (Property 12), so no ambiguity can arise between "old data that happens to look version 1" and "new data mislabeled as version 1."
- No D1 schema change: `page_json` already stores arbitrary Page JSON; a stored version-1 row transparently becomes version 2 in place the first time a `held` action is applied to it (Requirement 6.9), via the existing `UPDATE handoffs SET page_json = ?, revision = ?` statement.
- `classifyImport`/`reconcilePage` extend to the new event types without changing their decision shape (`compatible` / `changed-details` / `conflict`), so the existing conflict dialog in `dist/app.mjs` needs no new states — it already renders arbitrary `activityRows` for both sides of a conflict.

## Testing Strategy

- The Node domain suite checks transition order and roles, message validation, the one-hold and three-callback limits, closed states, canonical version tags, legacy encoding, prefix reconciliation, and the maximum snapshot size.
- The SQLite-backed API suite exercises existing version 1 rows, role tokens, stale and racing writes, request limits, and the full hold and resolution path.
- The browser checks cover the two-role live flow, reload persistence, and the snapshot comparison dialog. The hold and callback routes in the demo use the same live links and role separation.
- The workspace's Kiro Stop hook runs the existing `npm test` command at the end of a Kiro turn.
