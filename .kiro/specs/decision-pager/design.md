# Decision Pager design

## Interaction

The pager shows the decision and current status first. Evidence sits below the device. Next to it, the reply deadline and role-specific response help the operator decide what to do. The activity history records who did what and when, including questions and clarifications. Narrow screens stack the same regions in reading order.

## State transitions

```mermaid
stateDiagram-v2
    [*] --> Sent
    Sent --> Read: Incoming shift marks as read
    Read --> Callback: Incoming shift asks
    Callback --> Clarified: Outgoing shift answers
    Clarified --> Callback: Incoming shift asks again
    Read --> Acknowledged: Incoming shift accepts
    Clarified --> Acknowledged: Incoming shift accepts
    Acknowledged --> [*]
```

The page is a versioned record with immutable core details and an append-only activity list. The transition rules live in `dist/pager.mjs`. Timestamps use Unix milliseconds and are displayed in the browser’s time zone. Overdue is derived from the deadline while open. Questions and answers may repeat for up to three rounds, which keeps the URL payload bounded.

## Storage and transfer

The app serves static HTML, CSS, and modules. The active page is cached in `localStorage`. Share links carry a base64url snapshot in the URL fragment. Recipients pass the most recent URL back after an action. The fragment can be read by anyone with the link, and display roles are labels in a simulation. Use synthetic details only.

On import, validate the version, fields, bounds, and event order before rendering. Use text nodes for imported content. Keep a later local revision if it includes the shared history, and surface a conflict when two revisions disagree.
