# Requirements Document

## Introduction

Blocked handoff lets the incoming owner put a handoff on hold after reading it, or after a callback answer, when the incoming owner cannot yet accept responsibility. Example from the synthetic checkout incident: Jordan Lee reads Maya Chen's page, finds the checkout error-rate dashboard unavailable, and places the page on hold with that reason. Maya resolves the hold with a note that requests acknowledgment again. Jordan then acknowledges or asks a callback.

The feature adds two event types, `held` (recipient role) and `resolved` (sender role), each with a required message. Each page allows at most one hold. Responsibility transfers only when the incoming owner explicitly acknowledges. Live links, D1 columns, role-bound tokens, and the revision check are unchanged.

### Existing behavior

Version 1 pages support up to three callback rounds and nine events. The new hold and resolution add two events while preserving the three callback rounds, the snapshot token limit of 16,384 characters, and the existing API body limits. Live revisions are still the event count. The receiver's explicit acknowledgment is the only event that closes the handoff.

## Glossary

- **Pager_Model**: The DOM-independent transition, validation, and snapshot logic in `dist/pager.mjs`.
- **Handoff_API**: The same-origin Worker endpoints in `server/handoffs.mjs` backed by D1.
- **Pager_UI**: The browser interface in `dist/app.mjs` and `dist/index.html`.
- **Page**: One decision, evidence, sender, incoming owner, deadline, and append-only event history.
- **Incoming_Owner**: The person named as owner on the Page, acting through the `recipient` role.
- **Outgoing_Sender**: The person named as sender on the Page, acting through the `sender` role.
- **Hold_Event**: An event of type `held` with a required message, recorded by the `recipient` role.
- **Resolution_Event**: An event of type `resolved` with a required message, recorded by the `sender` role.
- **Hold_Reason**: The message of a Hold_Event.
- **Resolution_Note**: The message of a Resolution_Event.
- **Message_Limit**: 180 characters after trimming, the existing message cap.
- **On_Hold**: The status of a Page whose latest event is a Hold_Event.
- **Resolved**: The status of a Page whose latest event is a Resolution_Event.
- **Legacy_Event**: An event of type `sent`, `read`, `callback`, `clarified`, or `acknowledged`.
- **Hold_Limit**: One Hold_Event per Page.
- **History_Limit**: 11 events per Page.
- **Next_Actor**: The person who can perform the next action, derived from the latest event.
- **Revision**: The event count of a live handoff.
- **Snapshot**: A base64url token that encodes one Page version.
- **Snapshot_Limit**: 16,384 characters per Snapshot.
- **Live_Record**: A D1 row with the Page JSON, the Revision, and the digests of one sender token and one recipient token.
- **Worst_Case_Page**: A Page with 11 events and the following fields at their caps. The decision is 80 characters, the evidence 280, the owner 40, the sender 40, the ID 64, and all 8 messages 180 characters each. Every character in the decision, evidence, owner, sender, and messages is U+0001, which `JSON.stringify` expands to six characters (`\u0001`) and which trimming does not remove. Every event time is `-8640000000000000` and the deadline is `-8639999999999999`, so each time is 17 characters.

## Requirements

### Requirement 1: Place a handoff on hold

**User Story:** As the Incoming_Owner, I want to place a read or clarified page on hold with a reason, so that the outgoing shift knows what blocks me without my accepting responsibility.

#### Acceptance Criteria

1. WHEN the `recipient` role submits a `held` action on a Page whose latest event is `read` or `clarified` and that has no Hold_Event, THE Pager_Model SHALL append a Hold_Event with the trimmed Hold_Reason and the action time.
2. IF the Hold_Reason is empty or whitespace only, THEN THE Pager_Model SHALL reject the action with the message "Message is required." and leave the history unchanged.
3. IF the Hold_Reason is longer than the Message_Limit after trimming, THEN THE Pager_Model SHALL reject the action with the 180 character limit error and leave the history unchanged.
4. IF the latest event is `sent`, `callback`, `held`, `resolved`, or `acknowledged`, THEN THE Pager_Model SHALL reject a `held` action as unavailable at this stage.
5. IF the Page already has a Hold_Event, THEN THE Pager_Model SHALL reject a `held` action with an error that states the one-hold limit.
6. IF the action time is earlier than the latest event time, THEN THE Pager_Model SHALL reject the `held` action.
7. IF the `sender` role submits a `held` action, THEN THE Pager_Model SHALL reject the action with the existing role error.
8. WHEN a Hold_Event is appended, THE Pager_Model SHALL leave the decision, evidence, owner, sender, and deadline unchanged and record no acknowledgment.

### Requirement 2: Resolve a hold

**User Story:** As the Outgoing_Sender, I want to resolve a hold with one note that requests acknowledgment again, so that the Incoming_Owner can proceed.

#### Acceptance Criteria

1. WHEN the `sender` role submits a `resolved` action on a Page whose latest event is `held`, THE Pager_Model SHALL append a Resolution_Event with the trimmed Resolution_Note and the action time.
2. IF the Resolution_Note is empty or whitespace only, THEN THE Pager_Model SHALL reject the action with the message "Message is required." and leave the history unchanged.
3. IF the Resolution_Note is longer than the Message_Limit after trimming, THEN THE Pager_Model SHALL reject the action with the 180 character limit error and leave the history unchanged.
4. IF the latest event is not `held`, THEN THE Pager_Model SHALL reject a `resolved` action as unavailable at this stage.
5. IF the `recipient` role submits a `resolved` action, THEN THE Pager_Model SHALL reject the action with the existing role error.
6. IF the action time is earlier than the latest event time, THEN THE Pager_Model SHALL reject the `resolved` action.
7. WHEN a Resolution_Event is appended, THE Pager_Model SHALL make `acknowledged` and, while fewer than three `callback` events exist, `callback` the only available next actions, both for the `recipient` role.

### Requirement 3: Keep responsibility with explicit acknowledgment

**User Story:** As the outgoing shift, I want responsibility to transfer only on explicit acknowledgment, so that a hold or a resolution never counts as acceptance.

#### Acceptance Criteria

1. WHILE a Page is On_Hold, THE Pager_Model SHALL reject `acknowledged` and `callback` actions as unavailable at this stage.
2. WHILE a Page is Resolved, THE Pager_Model SHALL reject a `held` action as unavailable at this stage.
3. WHEN the `recipient` role submits `acknowledged` on a Resolved Page, THE Pager_Model SHALL append an `acknowledged` event and treat the Page as closed.
4. WHEN a `callback` action follows a Resolution_Event, THE Pager_Model SHALL require a `clarified` event from the `sender` role before accepting `acknowledged`, as for any other callback.
5. IF a Page is an open callback, THEN THE Pager_Model SHALL reject `held` and `acknowledged` actions until a `clarified` event is recorded.
6. THE Pager_Model SHALL count only `callback` events toward the three-callback limit.
7. THE Pager_Model SHALL accept and reject every history made only of Legacy_Events exactly as the current Pager_Model does.

### Requirement 4: Bound the history and the encoded size

**User Story:** As an operator, I want holds to fit the existing transport limits, so that links and live requests keep working at the maximum history.

#### Acceptance Criteria

1. THE Pager_Model SHALL limit a Page to the History_Limit of 11 events and to the Hold_Limit of one Hold_Event.
2. IF an action would exceed the History_Limit, THEN THE Pager_Model SHALL reject the action with a descriptive error and leave the history unchanged.
3. THE Pager_Model SHALL append events without truncating or rewriting existing events.
4. WHEN a Page has a Hold_Event, THE Pager_Model SHALL keep room for the remaining three callback rounds and the acknowledgment within the History_Limit.
5. THE Pager_Model SHALL encode the Worst_Case_Page into a Snapshot of at most the Snapshot_Limit.
6. THE Handoff_API SHALL accept a create request whose snapshot field is the encoded Worst_Case_Page, with a JSON body of at most 20 KiB.
7. THE Handoff_API SHALL accept a `held` action and a `resolved` action with a 180 character U+0001 message, with a JSON body of at most 4 KiB.
8. IF an encoded Page exceeds the Snapshot_Limit, THEN THE Pager_Model SHALL reject the encode with an error.

### Requirement 5: Version snapshots without breaking old links

**User Story:** As an existing user, I want old links and live handoffs to keep working, so that adding holds does not break work in progress.

#### Acceptance Criteria

1. WHEN a Page has only Legacy_Events, THE Pager_Model SHALL encode a Snapshot with version 1 that the previous release can decode.
2. WHEN a Page has a Hold_Event or a Resolution_Event, THE Pager_Model SHALL encode a Snapshot with version 2.
3. THE Pager_Model SHALL decode Snapshots with version 1 and with version 2.
4. WHEN the Pager_Model decodes a version 1 Snapshot of only Legacy_Events, THE Pager_Model SHALL produce the same Page as the current Pager_Model.
5. IF a version 1 Snapshot contains a `held` or `resolved` event, THEN THE Pager_Model SHALL reject the Snapshot.
6. IF a Snapshot has a version other than 1 or 2, THEN THE Pager_Model SHALL reject the Snapshot as unsupported.
7. IF an event has an unknown type, a `held` or `resolved` event without a trimmed non-empty message, or a field that its type does not allow, THEN THE Pager_Model SHALL reject the Snapshot.
8. IF an event order is rejected by the transition rules, including a second `held`, a `resolved` without a preceding `held`, or an `acknowledged` after `held`, THEN THE Pager_Model SHALL reject the Snapshot.
9. WHEN the Pager_Model appends a Hold_Event to a version 1 Page, THE Pager_Model SHALL return a version 2 Page.
10. FOR ALL valid Pages, decoding the encoded Snapshot SHALL produce a Page equal to the original (round-trip property).
11. WHEN a Snapshot shares a history prefix with a local Page of the same ID, THE Pager_Model SHALL keep the longer history including Hold_Events and Resolution_Events.
12. IF a Snapshot of the same ID has a divergent history, THEN THE Pager_UI SHALL show both timelines and let the user choose one, as for other divergent histories.
13. IF a Snapshot of the same ID changes the decision, evidence, owner, sender, or deadline, THEN THE Pager_Model SHALL reject the Snapshot as a change to the original handoff details.
14. WHEN a Snapshot opens a Page, THE Pager_UI SHALL select the `sender` role for an open callback and an On_Hold Page, and the `recipient` role for every other status.

### Requirement 6: Share holds through live handoffs

**User Story:** As a participant in a live handoff, I want both browsers to see the hold and its resolution, so that the handoff stays in step across the shift change.

#### Acceptance Criteria

1. WHEN the `recipient` token submits a valid `held` action with the current Revision, THE Handoff_API SHALL store the updated version 2 Page, set the Revision to the new event count, and respond with status 200, the Page, and the role `recipient`.
2. WHEN the `sender` token submits a valid `resolved` action with the current Revision, THE Handoff_API SHALL store the updated Page, set the Revision to the new event count, and respond with status 200, the Page, and the role `sender`.
3. IF the `sender` token submits `held`, or the `recipient` token submits `resolved`, with the current Revision, THEN THE Handoff_API SHALL respond with status 400 and leave the Live_Record unchanged.
4. IF an action carries a Revision that differs from the stored Revision, THEN THE Handoff_API SHALL respond with status 409 and leave the Live_Record unchanged.
5. WHEN two actions target the same Revision, THE Handoff_API SHALL commit the first valid action and respond with status 409 to the other.
6. IF a request lacks a valid bearer token for the handoff, THEN THE Handoff_API SHALL respond with status 404.
7. IF a `held` or `resolved` action has an empty or too long message, THEN THE Handoff_API SHALL respond with status 400 and leave the Live_Record unchanged.
8. WHEN a participant requests a live handoff after a hold or resolution, THE Handoff_API SHALL return the same Page, with the Hold_Event and Resolution_Event intact.
9. THE Handoff_API SHALL load every existing Live_Record and accept a `held` action on a version 1 Live_Record at `read` or `clarified`, with no D1 migration.
10. WHEN a hold or resolution is stored, THE Pager_UI of the other participant SHALL show the new status, Next_Actor, and event within the existing 2.5 second polling interval or on window focus.

### Requirement 7: Show status, actions, and history

**User Story:** As either participant, I want the page to show who acts next and to list the hold and its resolution, so that I know what to do without asking.

#### Acceptance Criteria

1. THE Pager_UI SHALL label the new action buttons exactly "Place on hold" and "Resolve and request acknowledgment" and keep every existing status name and action label.
2. WHILE the role is `recipient`, the latest event is `read` or `clarified`, and the Page has no Hold_Event, THE Pager_UI SHALL offer "Place on hold" next to the existing "Acknowledge" and "Request callback" actions.
3. WHILE the role is `sender` and a Page is On_Hold, THE Pager_UI SHALL offer "Resolve and request acknowledgment" and no other action.
4. WHILE the role is `recipient` and a Page is On_Hold, THE Pager_UI SHALL offer no action and SHALL show Waiting for the Outgoing_Sender by name.
5. WHILE a Page is Resolved, THE Pager_UI SHALL offer the `recipient` role "Acknowledge" and, while fewer than three callbacks exist, "Request callback", and no "Place on hold".
6. WHEN the user selects "Place on hold" or "Resolve and request acknowledgment", THE Pager_UI SHALL open the existing message dialog with the action label as heading, the existing 180 character field cap and hint, a Cancel control, and a close control that dismisses the dialog without submitting.
7. WHILE a Page is On_Hold, THE Pager_UI SHALL show the Outgoing_Sender by name as Next_Actor and the Hold_Reason as the latest message.
8. WHILE a Page is Resolved, THE Pager_UI SHALL show the Incoming_Owner by name as Next_Actor and the Resolution_Note as the latest message.
9. THE Pager_UI SHALL list each Hold_Event and Resolution_Event in the existing activity timeline with a title distinct from every Legacy_Event title, the actor name, the message, and the time.
10. THE Pager_UI SHALL show a status name for On_Hold and one for Resolved that differ from each other and from the existing status names.
11. THE Pager_UI SHALL keep the decision, incoming owner, deadline, and Next_Actor visible on desktop and mobile layouts while a Page is On_Hold or Resolved.
12. WHILE a Page is On_Hold or Resolved and the deadline has passed, THE Pager_UI SHALL show the existing Overdue badge and keep the available actions.
13. THE Pager_UI SHALL render the Hold_Reason and the Resolution_Note as text.
14. WHEN the user marks a Page as read, THE Pager_UI SHALL record only a read receipt and require a separate "Acknowledge" action to transfer responsibility.

### Requirement 8: Demonstrate with the synthetic checkout incident

**User Story:** As a reviewer, I want to try holds without sign-in or an API key, so that I can verify the flow quickly.

#### Acceptance Criteria

1. THE Pager_UI SHALL support the hold and resolve flow through role switching in one browser on the seeded checkout page, with no sign-in or API key.
2. WHEN the solo demo reloads, THE Pager_UI SHALL restore an On_Hold or Resolved Page with its events and the selected role from the stored Snapshot.
3. THE README and DEMO documents SHALL describe the hold flow with Jordan Lee as Incoming_Owner and Maya Chen as Outgoing_Sender, using the checkout error-rate dashboard as the blocker.
4. WHEN a tester follows the two-profile flow below after `npm run dev`, THE Pager_UI and THE Handoff_API SHALL show the results listed for each step.

#### Two-profile manual flow

1. Profile A selects Outgoing shift, creates a live link, and opens the invite in profile B as Jordan. Both show the same page and the role names.
2. Profile B selects Mark as read, then "Place on hold", and opens the dialog. Cancel and the close control dismiss it without an event. The required field blocks an empty submission. A whitespace-only reason shows "Message is required." Submitting a reason adds the hold.
3. Profile A shows On_Hold, the reason, and Maya as Next_Actor on the next poll or when the tab regains focus. Profile A offers only "Resolve and request acknowledgment". Profile B offers no action.
4. Profile A resolves with a note. Profile B shows Resolved, the note, Jordan as Next_Actor, "Acknowledge", and "Request callback", and no "Place on hold".
5. Both profiles reload and show the same events. Profile B acknowledges, and both show the closed handoff with hold and resolution rows in the timeline.

## Acceptance cases

The `npm test` suite covers these cases.

1. A hold at `read`, a hold at `clarified`, and a hold after three callbacks are accepted. A hold at `sent`, `callback`, `held`, `resolved`, or `acknowledged` is rejected. A second hold is rejected.
2. `acknowledged` or `callback` while On_Hold is rejected. `acknowledged` and `callback` after `resolved` are accepted. The longest history has 11 events and a 12th is rejected.
3. A Page of Legacy_Events encodes as version 1 and matches the output of the current release for the same Page. A Page with `held` encodes as version 2. A version 1 Snapshot containing `held` is rejected. A version 3 Snapshot is rejected.
4. The encoded Worst_Case_Page is at most 16,384 characters. A create request body for it is at most 20 KiB. A resolve action body with a 180 character U+0001 message is at most 4 KiB.
5. Through the API, a stale Revision returns 409, a wrong-role action at the current Revision returns 400, a missing or wrong bearer token returns 404, and each leaves the Live_Record unchanged. A valid hold and resolution each update the Revision to the event count.
6. A Live_Record stored with a version 1 Page at `read` accepts a `held` action and then stores a version 2 Page.
