# Decision Pager requirements

## Context

The incoming on-call engineer needs the decision that governs the next action at shift change. An incident thread can bury the current decision, its evidence, and the person who owns the next check. A one-message page with an explicit callback gives both shifts a short exchange they can complete.

## R1. Create a page

1. When the outgoing shift writes a page, the app shall require one decision (80 characters), evidence (280), sender, named incoming owner, and a future reply deadline.
2. When the page is created, the app shall show the decision, evidence, sender, owner, and deadline and add a timestamped send event.

## R2. Read and respond

1. When the incoming shift marks a new page as read, the app shall record a read receipt and keep the handoff open.
2. When the incoming shift requests a callback on a read or clarified page, the app shall record a question of up to 180 characters and wait for the outgoing shift.
3. While a callback is open, the app shall prevent acknowledgment. When the outgoing shift answers, the app shall record the clarification and reopen acknowledgment for the incoming shift.
4. When the incoming shift acknowledges a read or clarified page, the app shall record the time and close the handoff. It shall distinguish an on-time closure from a late closure.
5. If the deadline passes while the page is open, the app shall display Overdue and preserve the available response actions.

## R3. Reproduce the handoff

1. When the app is opened with no saved or shared page, the app shall load a synthetic checkout case and show the incoming shift.
2. When the user refreshes the same browser, the app shall restore the active page and the selected role if local storage is enabled.
3. When the user opens a valid snapshot link, the app shall load the encoded page and select the shift that can act next. The app shall retain a newer local revision when both histories share a prefix. For divergent histories with identical page details, the app shall show both timelines and let the operator choose which one to open. It shall reject snapshots that change the immutable details of the same page.
4. The app shall support completing the synthetic case both through role switching in one browser and through a live invitation opened in a second browser.

## R4. Share a live handoff

1. The creator shall receive an invitation that keeps working through questions, clarifications, and acknowledgment. Each link shall grant the holder a single role.
2. Both live views shall show subsequent changes and continue to load the same handoff after a refresh.
3. Each view shall name the person who needs to act, the action due, and who acknowledged the decision.
4. When simultaneous actions target the same revision, the app shall accept only the first valid update and refresh stale views.
