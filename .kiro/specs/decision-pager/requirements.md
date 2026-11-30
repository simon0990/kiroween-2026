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
3. When the user opens a valid handoff link, the app shall load the encoded page and direct the recipient to the shift that can act next. The app shall retain a newer local revision of the same page and reject divergent histories with an explanation.
4. The app shall support completing the synthetic case both through role switching in one browser and by passing refreshed snapshot links between browser profiles.
